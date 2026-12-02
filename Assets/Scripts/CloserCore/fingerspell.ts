/**
 * Turns an English word into an ASL fingerspelling sequence the output layer can
 * play back (Ghost Hands / handshape tiles).
 *
 * Notes encoded here (reviewer should confirm wording):
 * - J and Z are motion letters: the handshape is traced through the air.
 * - Double letters are shown with a small bounce or slide, not by repeating the
 *   handshape statically, so they get extra dwell time and a flag.
 * - Digits and punctuation are not fingerspelled letters; they are marked
 *   unsupported rather than silently dropped.
 */

export interface SpellStep {
  /** Uppercase A–Z, or ' ' for a word break. */
  char: string;
  /** Index of this letter inside its word, 0-based. Word breaks get -1. */
  index: number;
  /** J and Z need movement. */
  motion: boolean;
  /** Same letter as the previous one in the same word (bounce/slide). */
  double: boolean;
  /** Suggested time to hold this step during playback, in ms. */
  dwellMs: number;
}

export interface SpellSequence {
  word: string;
  steps: SpellStep[];
  /** Characters that cannot be fingerspelled as letters (digits, symbols). */
  unsupported: string[];
  totalMs: number;
}

export const MOTION_LETTERS = 'JZ';

export interface SpellTiming {
  letterMs: number;
  motionExtraMs: number;
  doubleExtraMs: number;
  wordBreakMs: number;
}

export const DEFAULT_TIMING: SpellTiming = {
  letterMs: 650,
  motionExtraMs: 350,
  doubleExtraMs: 250,
  wordBreakMs: 500,
};

export function spell(input: string, timing: SpellTiming = DEFAULT_TIMING): SpellSequence {
  const steps: SpellStep[] = [];
  const unsupported: string[] = [];
  let previous = '';
  let indexInWord = 0;
  const text = input.trim();

  for (let i = 0; i < text.length; i++) {
    const raw = text.charAt(i);
    const ch = raw.toUpperCase();

    if (/\s/.test(raw)) {
      if (steps.length > 0 && steps[steps.length - 1].char !== ' ') {
        steps.push({ char: ' ', index: -1, motion: false, double: false, dwellMs: timing.wordBreakMs });
      }
      previous = '';
      indexInWord = 0;
      continue;
    }

    if (ch < 'A' || ch > 'Z') {
      // Apostrophes and hyphens inside names are skipped quietly; others are reported.
      if (raw !== "'" && raw !== '-' && unsupported.indexOf(raw) === -1) {
        unsupported.push(raw);
      }
      continue;
    }

    const motion = MOTION_LETTERS.indexOf(ch) !== -1;
    const double = ch === previous;
    let dwell = timing.letterMs;
    if (motion) dwell += timing.motionExtraMs;
    if (double) dwell += timing.doubleExtraMs;

    steps.push({ char: ch, index: indexInWord, motion, double, dwellMs: dwell });
    previous = ch;
    indexInWord++;
  }

  // Never end on a dangling word break.
  while (steps.length > 0 && steps[steps.length - 1].char === ' ') steps.pop();

  let total = 0;
  for (const s of steps) total += s.dwellMs;

  return { word: text, steps, unsupported, totalMs: total };
}
