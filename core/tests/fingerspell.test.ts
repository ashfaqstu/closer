import { describe, expect, it } from 'vitest';
import { spell } from '../src/fingerspell';

describe('spell', () => {
  it('uppercases letters and indexes them within the word', () => {
    const s = spell('Maya');
    expect(s.steps.map((x) => x.char).join('')).toBe('MAYA');
    expect(s.steps.map((x) => x.index)).toEqual([0, 1, 2, 3]);
  });

  it('flags double letters for a bounce and gives them extra dwell', () => {
    const s = spell('Anna');
    const n2 = s.steps[2];
    expect(n2.char).toBe('N');
    expect(n2.double).toBe(true);
    expect(n2.dwellMs).toBeGreaterThan(s.steps[1].dwellMs);
  });

  it('flags J and Z as motion letters', () => {
    const s = spell('Jaz');
    expect(s.steps[0].motion).toBe(true);
    expect(s.steps[1].motion).toBe(false);
    expect(s.steps[2].motion).toBe(true);
  });

  it('inserts single word breaks and never ends on one', () => {
    const s = spell('  Ana   Li  ');
    expect(s.steps.map((x) => x.char).join('')).toBe('ANA LI');
  });

  it('reports digits and symbols instead of silently dropping them', () => {
    const s = spell('R2-D2!');
    expect(s.steps.map((x) => x.char).join('')).toBe('RD');
    expect(s.unsupported).toEqual(['2', '!']);
  });

  it('skips apostrophes and hyphens inside names without reporting them', () => {
    const s = spell("O'Neil-Smith");
    expect(s.unsupported).toEqual([]);
    expect(s.steps.map((x) => x.char).join('')).toBe('ONEILSMITH');
  });

  it('totals dwell time', () => {
    const s = spell('ab');
    expect(s.totalMs).toBe(s.steps[0].dwellMs + s.steps[1].dwellMs);
  });
});
