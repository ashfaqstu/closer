/**
 * Live letters: turns per-frame hand features (from real hand tracking) into
 * LetterObservations for the no-guess LetterBuffer.
 *
 * - Samples at about 15 fps (spec §05: test around 10–15 fps).
 * - The handshape rules give a letter or nothing. Confidence is how steady that
 *   reading has been over the last few samples, so a hand passing through a
 *   shape on its way to another one stays below the buffer's threshold.
 * - Only the letters the rules can check are passed on (see SUPPORTED_HANDSHAPES).
 */

import { HandFeatures, recognizeLetter, SUPPORTED_HANDSHAPES } from './handshape';
import { LetterObservation } from './letterBuffer';

export interface LiveLetterOptions {
  /** Minimum time between samples, ms. */
  intervalMs: number;
  /** Samples used to measure how steady the reading is. */
  history: number;
}

export const DEFAULT_LIVE_LETTERS: LiveLetterOptions = { intervalMs: 66, history: 8 };

/** Letters the live path can read, as a string for LetterBuffer's `supported`. */
export const LIVE_LETTERS = SUPPORTED_HANDSHAPES.join('');

export class LiveLetterFeed {
  private readonly opts: LiveLetterOptions;
  private last = -Infinity;
  private hist: (string | null)[] = [];
  /** Latest raw reading (for a "seeing" hint in the UI); not a committed letter. */
  raw: string | null = null;

  constructor(opts: Partial<LiveLetterOptions> = {}) {
    this.opts = { ...DEFAULT_LIVE_LETTERS, ...opts };
  }

  reset(): void {
    this.last = -Infinity;
    this.hist = [];
    this.raw = null;
  }

  /** Returns an observation when a sample is due, otherwise null. `f` null = no hand. */
  sample(f: HandFeatures | null, t: number): LetterObservation | null {
    if (t - this.last < this.opts.intervalMs) return null;
    this.last = t;
    if (!f) {
      this.hist = [];
      this.raw = null;
      return { t, handVisible: false };
    }
    const raw = recognizeLetter(f);
    this.raw = raw;
    this.hist.push(raw);
    if (this.hist.length > this.opts.history) this.hist.shift();
    if (!raw) return { t, handVisible: true, quality: 'ok', letter: null, confidence: 0 };
    let same = 0;
    for (const h of this.hist) if (h === raw) same++;
    return { t, handVisible: true, quality: 'ok', letter: raw, confidence: same / this.opts.history };
  }
}

/** True when every letter of `word` can be read from a partner (the coach checks all A–Z). */
export function canCheckWord(word: string): boolean {
  const w = word.toUpperCase().replace(/[^A-Z]/g, '');
  if (!w) return false;
  for (const c of w) if (SUPPORTED_HANDSHAPES.indexOf(c) === -1) return false;
  return true;
}
