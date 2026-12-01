import { describe, expect, it } from 'vitest';
import { ANNA_CLEAN, MAYA_WITH_UNCLEAR, SAM_TOO_SMALL } from '../src/data/partnerScripts';
import { LetterBuffer, LetterEvent, LetterObservation } from '../src/letterBuffer';
import { scriptForWord, scriptToObservations } from '../src/scriptedPartner';

function run(buffer: LetterBuffer, obs: LetterObservation[]): LetterEvent[] {
  const all: LetterEvent[] = [];
  for (const o of obs) all.push(...buffer.push(o));
  return all;
}

function frames(letter: string | null, n: number, startT: number, conf = 0.9, fps = 12): LetterObservation[] {
  return Array.from({ length: n }, (_, i) => ({
    t: startT + Math.round((i * 1000) / fps),
    handVisible: true,
    quality: 'ok' as const,
    letter,
    confidence: conf,
  }));
}

describe('LetterBuffer', () => {
  it('commits a letter only after it is stable', () => {
    const b = new LetterBuffer();
    expect(run(b, frames('B', 3, 0)).filter((e) => e.type === 'letter')).toHaveLength(0);
    expect(run(b, frames('B', 1, 300)).filter((e) => e.type === 'letter')).toHaveLength(1);
    expect(b.text()).toBe('B');
  });

  it('never inserts low-confidence guesses', () => {
    const b = new LetterBuffer();
    run(b, frames('C', 30, 0, 0.5));
    expect(b.text()).toBe('');
  });

  it('does not repeat a held letter, but does after a release (double letters)', () => {
    const b = new LetterBuffer();
    run(b, frames('N', 12, 0));
    expect(b.text()).toBe('N');
    run(b, frames(null, 3, 1100, 0.3));
    run(b, frames('N', 6, 1400));
    expect(b.text()).toBe('NN');
  });

  it('reports unclear after a sustained low-confidence stretch, once', () => {
    const b = new LetterBuffer();
    const events = run(b, frames('Q', 30, 0, 0.3));
    expect(events.filter((e) => e.type === 'unclear')).toHaveLength(1);
    expect(b.getState()).toBe('unclear');
  });

  it('treats unsupported motion letters (J, Z) as "not sure" by default', () => {
    const b = new LetterBuffer();
    run(b, frames('J', 10, 0, 0.95));
    expect(b.text()).toBe('');
    const withMotion = new LetterBuffer({ supported: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' });
    run(withMotion, frames('J', 10, 0, 0.95));
    expect(withMotion.text()).toBe('J');
  });

  it('emits guidance for framing problems and hand_lost when the hand leaves', () => {
    const b = new LetterBuffer();
    const e1 = b.push({ t: 0, handVisible: true, quality: 'too_small' });
    expect(e1).toEqual([{ type: 'guidance', quality: 'too_small' }]);
    expect(b.push({ t: 80, handVisible: true, quality: 'too_small' })).toEqual([]);
    const e2 = b.push({ t: 160, handVisible: false });
    expect(e2).toEqual([{ type: 'hand_lost' }]);
  });

  it('supports backspace, word break, clear and confirm', () => {
    const b = new LetterBuffer();
    run(b, scriptToObservations(scriptForWord('AB')));
    expect(b.text()).toBe('AB');
    b.backspace();
    expect(b.text()).toBe('A');
    b.wordBreak();
    b.wordBreak();
    expect(b.text()).toBe('A ');
    expect(b.confirm()).toBe('A');
    expect(b.text()).toBe('');
    expect(b.confirm()).toBeNull();
  });

  it('rejects a config where agree > window', () => {
    expect(() => new LetterBuffer({ window: 3, agree: 4 })).toThrow();
  });
});

describe('scripted partner clips (Preview stand-in)', () => {
  it('ANNA: spells the double letter correctly', () => {
    const b = new LetterBuffer();
    run(b, scriptToObservations(ANNA_CLEAN));
    expect(b.text()).toBe('ANNA');
  });

  it('MAYA: shows unclear, then recovers when the letter is repeated', () => {
    const b = new LetterBuffer();
    const events = run(b, scriptToObservations(MAYA_WITH_UNCLEAR));
    expect(events.some((e) => e.type === 'unclear')).toBe(true);
    expect(b.text()).toBe('MAYA');
  });

  it('SAM: asks for a better position first, then spells', () => {
    const b = new LetterBuffer();
    const events = run(b, scriptToObservations(SAM_TOO_SMALL));
    expect(events[0]).toEqual({ type: 'guidance', quality: 'too_small' });
    expect(b.text()).toBe('SAM');
  });

  it('spells arbitrary words exactly from generated scripts', () => {
    for (const w of ['RAFI', 'BOB', 'LILLY', 'TANVIR']) {
      const b = new LetterBuffer();
      run(b, scriptToObservations(scriptForWord(w)));
      expect(b.text()).toBe(w);
    }
  });
});
