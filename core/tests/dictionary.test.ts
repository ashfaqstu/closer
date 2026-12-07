import { describe, expect, it } from 'vitest';
import { PHRASE_BANK } from '../src/data/phraseBank';
import { ASL_LEX, ASL_LEX_COUNT } from '../src/data/aslLex';
import { DICTIONARY_CATEGORY, handLabel, moveLabel, SignDictionary, whereLabel } from '../src/dictionary';
import { contentWords, PhraseResolver } from '../src/phrases';
import { baseForms, canonicalWord } from '../src/wordForms';
import { Conversation } from '../src/conversation';

const dict = new SignDictionary(ASL_LEX);
const resolver = new PhraseResolver(PHRASE_BANK, { allowUnreviewed: true }, dict);

describe('layer 2: word forms and synonyms', () => {
  const known = (w: string) => ['name', 'help', 'go', 'mother', 'bathroom', 'study', 'run', 'make', 'thank you'].indexOf(w) !== -1;
  it('finds base forms', () => {
    expect(baseForms('names')).toContain('name');
    expect(baseForms('studies')).toContain('study');
    expect(baseForms('helping')).toContain('help');
    expect(baseForms('making')).toContain('make');
    expect(baseForms('running')).toContain('run');
    expect(baseForms('went')).toContain('go');
  });
  it('maps to a known word, or nothing', () => {
    expect(canonicalWord('names', known)).toBe('name');
    expect(canonicalWord('helped', known)).toBe('help');
    expect(canonicalWord('mom', known)).toBe('mother');
    expect(canonicalWord('restroom', known)).toBe('bathroom');
    expect(canonicalWord('thanks', known)).toBe('thank you');
    expect(canonicalWord('zorblax', known)).toBeNull();
  });
});

describe('layer 3: ASL-LEX dictionary', () => {
  it('has the generated data', () => {
    expect(ASL_LEX_COUNT).toBeGreaterThan(2000);
    expect(dict.has('coffee')).toBe(true);
    expect(dict.has('water')).toBe(true);
  });
  it('builds a card from the coding, badged as a dictionary draft', () => {
    const c = dict.card('coffee')!;
    expect(c.gloss).toBe('COFFEE');
    expect(c.category).toBe(DICTIONARY_CATEGORY);
    expect(c.review.status).toBe('unreviewed');
    expect(c.parameters.handshape.label).toContain('(S)'); // links to the S picture + wireframe
    expect(c.parameters.movement.label).toContain('Circle');
    expect(c.review.notes).toContain('ASL-LEX');
  });
  it('words the codes plainly', () => {
    expect(handLabel('open_b')).toBe('Flat hand, thumb out');
    expect(whereLabel('Chin', 1)).toBe('At your chin, touching');
    expect(moveLabel('Straight', 1, 's', '')).toBe('Straight line, repeated · both hands');
    expect(handLabel('weird_code')).toBe('weird code hand');
  });
});

describe('resolver: the three layers in order', () => {
  it('layer 1 wins: bank phrases are unchanged', () => {
    const r = resolver.resolve('thank you');
    expect(r.kind === 'phrase' && r.card.id).toBe('thank-you');
    const n = resolver.resolve('My name is Rafi');
    expect(n.kind === 'phrase' && n.name).toBe('Rafi');
  });
  it('layer 2 helps the bank: "goodbye friends" still has no single sign, "thanks!" matches', () => {
    const r = resolver.resolve('Thanks!');
    expect(r.kind === 'phrase' && r.card.id).toBe('thank-you');
  });
  it('layer 3: a single word the bank lacks becomes a dictionary card', () => {
    const r = resolver.resolve('coffee');
    expect(r.kind).toBe('phrase');
    if (r.kind === 'phrase') {
      expect(r.card.gloss).toBe('COFFEE');
      expect(r.unreviewed).toBe(true);
    }
  });
  it('layers 2 + 3: a word form reaches the dictionary ("teachers" → TEACHER)', () => {
    const r = resolver.resolve('teachers');
    expect(r.kind === 'phrase' && r.card.gloss).toBe('TEACHER');
  });
  it('a sentence with several words stays unmatched (the wearer picks), each word signable or not', () => {
    const r = resolver.resolve('I like coffee');
    expect(r.kind).toBe('unmatched');
    expect(resolver.signFor('coffee')!.gloss).toBe('COFFEE');
    expect(resolver.signFor('like')!.gloss).toBe('LIKE');
    expect(resolver.signFor('zorblax')).toBeNull();
    expect(resolver.signFor('help')!.id).toBe('help'); // a one-word bank alias beats the dictionary
  });
  it('without unreviewed drafts allowed, dictionary cards never show', () => {
    const strict = new PhraseResolver(PHRASE_BANK, { allowUnreviewed: false }, dict);
    expect(strict.resolve('coffee').kind).toBe('unmatched');
    expect(strict.signFor('coffee')).toBeNull();
  });
});

describe('more ways to reach a sign (ASL Signbank translations in ASL-LEX)', () => {
  it('extra English words reach the sign, but a sign own word wins', () => {
    expect(resolver.signFor('evening')!.gloss).toBe('EVENING'); // not EVEN
    expect(resolver.signFor('burger')!.gloss).toBe('HAMBURGER');
    expect(resolver.signFor('supper')!.gloss).toBe('DINNER');
    expect(resolver.signFor('forest')!.gloss).toBe('FOREST'); // its own sign, not TREE
    expect(resolver.signFor('teachers')!.gloss).toBe('TEACHER');
    expect(dict.size()).toBeGreaterThan(3000);
  });
  it('dictionary cards carry the hand shape code for drawing', () => {
    expect(dict.card('want')!.parameters.handshape.shape).toBe('5');
  });
});

describe('sentence → words to sign in order', () => {
  it('drops little words and repeats', () => {
    expect(contentWords('I like coffee')).toEqual(['like', 'coffee']);
    expect(contentWords('my friend, my friend Kubo!')).toEqual(['friend', 'kubo']);
    expect(contentWords('how are you')).toEqual(['how', 'you']);
    // a sentence with a pronoun is not one dictionary word: it becomes HOW then YOU
    expect(resolver.resolve('how are you').kind).not.toBe('phrase');
    expect(contentWords('are we there')).toEqual(['we', 'there']);
  });
});

describe('conversation: sign a word from an unmatched sentence', () => {
  it('signWord shows the card; canSign tells the Lens which words have signs', () => {
    const c = new Conversation({ bank: PHRASE_BANK, resolveOptions: { allowUnreviewed: true }, dictionary: dict, now: () => 0 });
    c.command('start');
    c.command('accept_consent');
    c.asr('I like coffee', true);
    expect(c.snapshot().card!.kind).toBe('unmatched');
    expect(c.canSign('coffee')).toBe(true);
    expect(c.canSign('zorblax')).toBe(false);
    expect(c.signWord('coffee').ok).toBe(true);
    const card = c.snapshot().card!;
    expect(card.kind === 'phrase' && card.card.gloss).toBe('COFFEE');
  });
});
