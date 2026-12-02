/**
 * Scripted partner: the Preview stand-in for live fingerspelling recognition.
 *
 * Lens Studio's preview cannot run camera vision on a real person (no camera
 * frames, no partner hand). Instead of faking a result, Closer replays a
 * labelled script through the *same* LetterBuffer the live classifier would
 * feed. Everything downstream (stability, unclear state, confirm, echo) is the
 * real logic; only the frame source is scripted, and the UI shows DEMO.
 */

import { LetterObservation, FrameQuality } from './letterBuffer';

export type ScriptSegment =
  /** Hold a clear letter for n frames at the given confidence. */
  | { letter: string; frames?: number; confidence?: number }
  /** Low-confidence frames: the model is not sure. */
  | { unclear: number }
  /** Hand visible but a framing problem. */
  | { guidance: FrameQuality; frames: number }
  /** Hand leaves the view. */
  | { noHand: number }
  /** Brief release between letters (also how double letters bounce). */
  | { release: number };

export interface PartnerScript {
  id: string;
  title: string;
  /** What the partner means to spell; used by tests and the demo narrator. */
  intended: string;
  fps: number;
  segments: ScriptSegment[];
}

export function scriptToObservations(script: PartnerScript, startT = 0): LetterObservation[] {
  const out: LetterObservation[] = [];
  const dt = 1000 / script.fps;
  let t = startT;
  const step = (o: Omit<LetterObservation, 't'>) => {
    out.push({ t: Math.round(t), ...o });
    t += dt;
  };

  for (const s of script.segments) {
    if ('letter' in s) {
      const n = s.frames !== undefined ? s.frames : 6;
      const c = s.confidence !== undefined ? s.confidence : 0.9;
      for (let i = 0; i < n; i++) step({ handVisible: true, quality: 'ok', letter: s.letter, confidence: c });
    } else if ('unclear' in s) {
      for (let i = 0; i < s.unclear; i++) step({ handVisible: true, quality: 'ok', letter: null, confidence: 0.3 });
    } else if ('guidance' in s) {
      for (let i = 0; i < s.frames; i++) step({ handVisible: true, quality: s.guidance, letter: null, confidence: 0 });
    } else if ('noHand' in s) {
      for (let i = 0; i < s.noHand; i++) step({ handVisible: false });
    } else if ('release' in s) {
      for (let i = 0; i < s.release; i++) step({ handVisible: true, quality: 'ok', letter: null, confidence: 0.4 });
    }
  }
  return out;
}

/** Build a clean script for a word: each letter held, with releases between. */
export function scriptForWord(word: string, fps = 12, holdFrames = 7, releaseFrames = 3): PartnerScript {
  const segments: ScriptSegment[] = [{ noHand: 2 }];
  const letters = word.toUpperCase().replace(/[^A-Z]/g, '');
  for (let i = 0; i < letters.length; i++) {
    segments.push({ letter: letters.charAt(i), frames: holdFrames });
    if (i < letters.length - 1) segments.push({ release: releaseFrames });
  }
  segments.push({ noHand: 2 });
  return { id: `word-${letters.toLowerCase()}`, title: `Spell ${word}`, intended: letters, fps, segments };
}
