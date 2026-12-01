/**
 * Letter buffer: turns noisy per-frame letter guesses into a stable word the
 * wearer can review, without ever inserting a guess (spec §04 "No-guess rule").
 *
 * Input: one observation per classified frame (any source: live classifier,
 * recorded clip, or the scripted Preview partner).
 * Output: committed letters, plus honest states: no hand, needs a clearer
 * position, or unclear.
 *
 * Stability rule: a letter is committed when at least `agree` of the last
 * `window` frames show it above `minConfidence`. The same letter can only be
 * committed again after a "release" (a few frames of something else), which is
 * how double letters like the "NN" in ANNA are handled.
 */

import { MOTION_LETTERS } from './fingerspell';

export type FrameQuality = 'ok' | 'too_small' | 'occluded' | 'out_of_view' | 'unstable';

export interface LetterObservation {
  /** Timestamp in ms. Injected so tests and Lens use the same clock logic. */
  t: number;
  handVisible: boolean;
  quality?: FrameQuality;
  /** Top-1 letter from the classifier, uppercase A–Z, or null. */
  letter?: string | null;
  confidence?: number;
}

export type SpellState = 'no_hand' | 'tracking' | 'unclear' | 'guidance';

export interface CommittedLetter {
  char: string;
  confidence: number;
  t: number;
}

export type LetterEvent =
  | { type: 'letter'; letter: CommittedLetter }
  | { type: 'unclear' }
  | { type: 'guidance'; quality: FrameQuality }
  | { type: 'hand_lost' }
  | { type: 'tracking' };

export interface LetterBufferConfig {
  minConfidence: number;
  window: number;
  agree: number;
  releaseFrames: number;
  unclearAfterMs: number;
  /** Letters the current model supports. Others count as "not sure". */
  supported: string;
}

/** Static letters only by default; J and Z are motion letters (spec §03 stretch). */
const STATIC_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  .split('')
  .filter((c) => MOTION_LETTERS.indexOf(c) === -1)
  .join('');

export const DEFAULT_LETTER_CONFIG: LetterBufferConfig = {
  minConfidence: 0.7,
  window: 5,
  agree: 4,
  releaseFrames: 2,
  unclearAfterMs: 1200,
  supported: STATIC_LETTERS,
};

interface WindowEntry {
  letter: string | null;
  confidence: number;
}

export class LetterBuffer {
  private readonly cfg: LetterBufferConfig;
  private letters: CommittedLetter[] = [];
  private win: WindowEntry[] = [];
  private state: SpellState = 'no_hand';
  private lastCommitted: string | null = null;
  private released = true;
  private releaseCount = 0;
  private progressT = 0;
  private lastQuality: FrameQuality = 'ok';

  constructor(config: Partial<LetterBufferConfig> = {}) {
    this.cfg = { ...DEFAULT_LETTER_CONFIG, ...config };
    if (this.cfg.agree > this.cfg.window) throw new Error('agree must be <= window');
  }

  getState(): SpellState {
    return this.state;
  }

  getLetters(): CommittedLetter[] {
    return this.letters.slice();
  }

  /** Current candidate text, including word breaks as spaces. */
  text(): string {
    return this.letters.map((l) => l.char).join('');
  }

  push(obs: LetterObservation): LetterEvent[] {
    const events: LetterEvent[] = [];

    if (!obs.handVisible) {
      if (this.state !== 'no_hand') {
        this.state = 'no_hand';
        events.push({ type: 'hand_lost' });
      }
      this.resetSequence();
      return events;
    }

    const quality = obs.quality || 'ok';
    if (quality !== 'ok') {
      if (this.state !== 'guidance' || this.lastQuality !== quality) {
        this.state = 'guidance';
        this.lastQuality = quality;
        events.push({ type: 'guidance', quality });
      }
      this.resetSequence();
      return events;
    }

    if (this.state === 'no_hand' || this.state === 'guidance') {
      this.state = 'tracking';
      this.lastQuality = 'ok';
      this.progressT = obs.t;
      events.push({ type: 'tracking' });
    }

    const conf = obs.confidence !== undefined ? obs.confidence : 0;
    const raw = obs.letter ? obs.letter.toUpperCase() : null;
    const usable = raw !== null && this.cfg.supported.indexOf(raw) !== -1 && conf >= this.cfg.minConfidence;
    const entry: WindowEntry = { letter: usable ? raw : null, confidence: conf };

    this.win.push(entry);
    if (this.win.length > this.cfg.window) this.win.shift();

    // Release tracking for repeated letters.
    if (this.lastCommitted !== null) {
      if (entry.letter !== this.lastCommitted) {
        this.releaseCount++;
        if (this.releaseCount >= this.cfg.releaseFrames) this.released = true;
      } else {
        this.releaseCount = 0;
      }
    }

    const winner = this.majority();
    if (winner && (winner.letter !== this.lastCommitted || this.released)) {
      const committed: CommittedLetter = { char: winner.letter, confidence: winner.confidence, t: obs.t };
      this.letters.push(committed);
      this.lastCommitted = winner.letter;
      this.released = false;
      this.releaseCount = 0;
      this.win = [];
      this.progressT = obs.t;
      this.state = 'tracking';
      events.push({ type: 'letter', letter: committed });
      return events;
    }

    // Unclear: hand is visible and steady enough, but frames keep coming back
    // low-confidence for too long. Say so instead of guessing.
    if (this.state === 'tracking' && obs.t - this.progressT >= this.cfg.unclearAfterMs) {
      let low = 0;
      for (const e of this.win) if (e.letter === null) low++;
      if (this.win.length >= this.cfg.window && low * 2 >= this.win.length) {
        this.state = 'unclear';
        events.push({ type: 'unclear' });
      }
    }

    return events;
  }

  backspace(): CommittedLetter | null {
    const removed = this.letters.pop() || null;
    this.lastCommitted = null;
    this.released = true;
    return removed;
  }

  wordBreak(): void {
    if (this.letters.length === 0) return;
    if (this.letters[this.letters.length - 1].char === ' ') return;
    this.letters.push({ char: ' ', confidence: 1, t: this.progressT });
    this.lastCommitted = null;
    this.released = true;
  }

  clear(): void {
    this.letters = [];
    this.resetSequence();
    if (this.state === 'unclear') this.state = 'tracking';
  }

  /**
   * Returns the reviewed word and empties the buffer. Only the wearer's
   * explicit confirm makes text final (spec §04 "Only confirmed text is final").
   */
  confirm(): string | null {
    const word = this.text().trim();
    if (word.length === 0) return null;
    this.clear();
    return word;
  }

  /** Mean confidence of the committed letters, or null if empty. */
  meanConfidence(): number | null {
    const real = this.letters.filter((l) => l.char !== ' ');
    if (real.length === 0) return null;
    let sum = 0;
    for (const l of real) sum += l.confidence;
    return sum / real.length;
  }

  private resetSequence(): void {
    this.win = [];
    this.lastCommitted = null;
    this.released = true;
    this.releaseCount = 0;
  }

  private majority(): { letter: string; confidence: number } | null {
    const counts: { [k: string]: { n: number; sum: number } } = {};
    for (const e of this.win) {
      if (e.letter === null) continue;
      const c = counts[e.letter] || { n: 0, sum: 0 };
      c.n++;
      c.sum += e.confidence;
      counts[e.letter] = c;
    }
    let best: { letter: string; confidence: number } | null = null;
    let bestN = 0;
    for (const k in counts) {
      const c = counts[k];
      if (c.n >= this.cfg.agree && c.n > bestN) {
        best = { letter: k, confidence: c.sum / c.n };
        bestN = c.n;
      }
    }
    return best;
  }
}
