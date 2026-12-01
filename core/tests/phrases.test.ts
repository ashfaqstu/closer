import { describe, expect, it } from 'vitest';
import { PHRASE_BANK } from '../src/data/phraseBank';
import { extractName, fingerspellCandidates, normalize, PhraseBank, PhraseResolver, score } from '../src/phrases';

const demo = new PhraseResolver(PHRASE_BANK, { allowUnreviewed: true });

describe('normalize', () => {
  it('lowercases, expands contractions, drops punctuation and leading fillers', () => {
    expect(normalize('Um, I\'m SORRY!')).toBe('i am sorry');
    expect(normalize('  Thank   you. ')).toBe('thank you');
  });
});

describe('score', () => {
  it('is 1 for exact matches and high when the phrase is contained', () => {
    expect(score('thank you', 'thank you')).toBe(1);
    expect(score('thank you so much', 'thank you')).toBeGreaterThan(0.8);
  });
  it('stays low when only a common word overlaps', () => {
    expect(score('you are welcome', 'thank you')).toBeLessThan(0.5);
  });
});

describe('PhraseResolver', () => {
  it('matches exact phrases and aliases', () => {
    const r = demo.resolve('Thanks!');
    expect(r.kind).toBe('phrase');
    if (r.kind === 'phrase') expect(r.card.id).toBe('thank-you');
  });

  it('prefers the more specific phrase ("please repeat" over "please")', () => {
    const r = demo.resolve('please repeat');
    expect(r.kind).toBe('phrase');
    if (r.kind === 'phrase') expect(r.card.id).toBe('please-repeat');
  });

  it('finds a phrase inside a longer sentence', () => {
    const r = demo.resolve('hey, can you help me please');
    expect(r.kind).toBe('phrase');
    if (r.kind === 'phrase') expect(r.card.id).toBe('help');
  });

  it('routes "my name is X" to the name card plus a fingerspelled name', () => {
    const r = demo.resolve('Hi, my name is Maria.');
    expect(r.kind).toBe('phrase');
    if (r.kind === 'phrase') {
      expect(r.card.id).toBe('my-name');
      expect(r.name).toBe('Maria');
    }
  });

  it('falls back to fingerspelling a name when no name card exists', () => {
    const bank: PhraseBank = { ...PHRASE_BANK, phrases: PHRASE_BANK.phrases.filter((p) => !p.takesName) };
    const r = new PhraseResolver(bank, { allowUnreviewed: true }).resolve('I am Arif');
    expect(r).toEqual({ kind: 'fingerspell', word: 'Arif', reason: 'name' });
  });

  it('returns unmatched with fingerspelling candidates instead of guessing', () => {
    const r = demo.resolve('The train to Chittagong leaves at nine');
    expect(r.kind).toBe('unmatched');
    if (r.kind === 'unmatched') expect(r.candidates[0]).toBe('Chittagong');
  });

  it('asks the wearer to pick when two cards are too close to call', () => {
    const bank: PhraseBank = {
      version: 1,
      language: 'ASL',
      phrases: ['a', 'b'].map((id) => ({
        ...PHRASE_BANK.phrases[0],
        id,
        english: id === 'a' ? 'see you soon' : 'see you later',
        aliases: [],
        takesName: false,
      })),
    };
    const r = new PhraseResolver(bank, { allowUnreviewed: true, threshold: 0.6 }).resolve('see you');
    expect(r.kind).toBe('ambiguous');
  });

  it('refuses unreviewed cards outside demo mode', () => {
    const live = new PhraseResolver(PHRASE_BANK);
    expect(live.usableCards()).toHaveLength(0);
    expect(live.resolve('thank you').kind).toBe('unmatched');
  });

  it('serves reviewed cards outside demo mode and never rejected ones', () => {
    const bank: PhraseBank = {
      ...PHRASE_BANK,
      phrases: PHRASE_BANK.phrases.map((p) =>
        p.id === 'thank-you'
          ? { ...p, review: { status: 'reviewed' as const, reviewer: 'reviewer-1', date: '2026-12-02' } }
          : p.id === 'sorry'
            ? { ...p, review: { status: 'rejected' as const } }
            : p,
      ),
    };
    const live = new PhraseResolver(bank);
    const r = live.resolve('thank you');
    expect(r.kind).toBe('phrase');
    if (r.kind === 'phrase') expect(r.unreviewed).toBe(false);
    expect(new PhraseResolver(bank, { allowUnreviewed: true }).resolve('sorry').kind).not.toBe('phrase');
  });

  it('returns empty for silence or fillers only', () => {
    expect(demo.resolve('um').kind).toBe('empty');
  });
});

describe('extractName', () => {
  it('needs a capitalized name so "I am fine" is not a name', () => {
    expect(extractName('I am fine')).toBeNull();
    expect(extractName('I am Maria')).toBe('Maria');
    expect(extractName("i'm Rafi, hello")).toBe('Rafi');
  });
});

describe('fingerspellCandidates', () => {
  it('lists mid-sentence capitalized words first, ignoring the first word', () => {
    expect(fingerspellCandidates('Meet me at Dhanmondi near the lake')[0]).toBe('Dhanmondi');
  });
});
