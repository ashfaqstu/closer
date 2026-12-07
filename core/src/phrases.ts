/**
 * Phrase resolver: English text -> an approved phrase card, a fingerspelling
 * fallback, or an honest "no match".
 *
 * Three layers, in order: (1) the phrase bank (whole phrases, names, face
 * markers); (2) word forms and synonyms (wordForms.ts: "names" → name,
 * "mom" → mother) so more speech reaches layers 1 and 3; (3) the ASL-LEX
 * dictionary (dictionary.ts) for single words the bank doesn't have.
 * Anything left is offered for fingerspelling.
 *
 * Rules this module enforces (spec §04, §06):
 * - Matching is deterministic. Nothing here generates sign content; it only
 *   chooses among cards that already exist in the phrase bank.
 * - Cards not yet reviewed by a fluent Deaf ASL signer are refused unless the
 *   caller explicitly runs in demo mode, and then they are flagged.
 * - Two close candidates are returned as "ambiguous" so the wearer picks;
 *   the resolver never guesses between them.
 * - Names are fingerspelled, never turned into an invented lexical sign.
 */

import { PathSpec } from './signPath';
import { SignDictionary } from './dictionary';
import { canonicalWord } from './wordForms';

export type ReviewStatus = 'unreviewed' | 'reviewed' | 'rejected';

/** One parameter of a sign, shown as a chip on the sign card. */
export interface SignParameter {
  /** Short label for the chip, e.g. "Flat hand". */
  label: string;
  /** Emoji or glyph shown on the chip. Decorative; label carries meaning. */
  glyph?: string;
  /** Hand shape code (ASL-LEX naming, e.g. "open_b", "5", "s") so the Lens can draw it. */
  shape?: string;
}

export interface PhraseCard {
  id: string;
  /** The English the card stands for. */
  english: string;
  /** Other English ways to say the same thing. */
  aliases: string[];
  /** ASL gloss in capitals, e.g. "THANK-YOU". */
  gloss: string;
  category: string;
  parameters: {
    handshape: SignParameter;
    location: SignParameter;
    movement: SignParameter;
    palm: SignParameter;
    /** Non-manual marker (face/brows/mouth). Carries grammar in ASL. */
    face: SignParameter;
  };
  media: { kind: 'video' | 'animation' | 'none'; src: string | null };
  /** Sign Path: body start point and movement, aimed at the partner when directional. */
  path?: PathSpec;
  review: { status: ReviewStatus; reviewer?: string; date?: string; notes?: string };
  /** If true, the card is followed by a fingerspelled name (e.g. "my name is ..."). */
  takesName?: boolean;
}

export interface PhraseBank {
  version: number;
  language: 'ASL';
  phrases: PhraseCard[];
}

export type Resolution =
  | {
      kind: 'phrase';
      card: PhraseCard;
      confidence: number;
      unreviewed: boolean;
      /** Present when the card takes a name, e.g. "My name is Maria". */
      name?: string;
    }
  | { kind: 'fingerspell'; word: string; reason: 'name' | 'selected' }
  | { kind: 'ambiguous'; options: { card: PhraseCard; confidence: number }[] }
  | { kind: 'unmatched'; text: string; candidates: string[] }
  | { kind: 'empty' };

export interface ResolveOptions {
  /** Minimum score for a match. */
  threshold?: number;
  /** Minimum lead the best match needs over the runner-up. */
  margin?: number;
  /** Allow unreviewed cards (flagged). Only for clearly labelled demos. */
  allowUnreviewed?: boolean;
}

const DEFAULTS = { threshold: 0.75, margin: 0.12, allowUnreviewed: false };

const CONTRACTIONS: [RegExp, string][] = [
  [/\bwhat's\b/g, 'what is'],
  [/\bi'm\b/g, 'i am'],
  [/\bit's\b/g, 'it is'],
  [/\bdon't\b/g, 'do not'],
  [/\bcan't\b/g, 'can not'],
  [/\bcannot\b/g, 'can not'],
  [/\byou're\b/g, 'you are'],
  [/\blet's\b/g, 'let us'],
];

const FILLERS = ['um', 'uh', 'erm', 'hmm', 'okay so', 'so'];

/** Lowercase, expand common contractions, drop punctuation and fillers. */
export function normalize(text: string): string {
  let t = text.toLowerCase().replace(/[’`]/g, "'");
  for (const [re, rep] of CONTRACTIONS) t = t.replace(re, rep);
  t = t.replace(/[^a-z0-9' ]+/g, ' ').replace(/'/g, '');
  let words = t.split(/\s+/).filter((w) => w.length > 0);
  // Remove leading fillers only; "so" in the middle may carry meaning.
  while (words.length > 0 && FILLERS.indexOf(words[0]) !== -1) words = words.slice(1);
  return words.join(' ');
}

function tokens(text: string): string[] {
  return text.length === 0 ? [] : text.split(' ');
}

/**
 * Recall-weighted overlap (F-beta with beta = 2). A phrase fully contained in a
 * longer sentence still scores well; a sentence that only shares "you" with a
 * phrase does not.
 */
export function score(input: string, phrase: string): number {
  const a = tokens(input);
  const b = tokens(phrase);
  if (a.length === 0 || b.length === 0) return 0;
  if (input === phrase) return 1;
  const pool = a.slice();
  let hits = 0;
  for (const w of b) {
    const at = pool.indexOf(w);
    if (at !== -1) {
      hits++;
      pool.splice(at, 1);
    }
  }
  if (hits === 0) return 0;
  const recall = hits / b.length;
  const precision = hits / a.length;
  const beta2 = 4;
  return ((1 + beta2) * precision * recall) / (beta2 * precision + recall);
}

/**
 * Name patterns. ASR capitalizes proper nouns, so we only treat a word as a
 * name when it is capitalized in the raw transcript. "I am fine" is not a name;
 * "I am Maria" is.
 */
const NAME_PATTERNS: RegExp[] = [
  /\bmy name is ([a-z][a-z'-]*)/i,
  /\bcall me ([a-z][a-z'-]*)/i,
  /\bi am ([a-z][a-z'-]*)/i,
  /\bi'm ([a-z][a-z'-]*)/i,
  /\bthis is ([a-z][a-z'-]*)/i,
];

export function extractName(raw: string): string | null {
  for (const re of NAME_PATTERNS) {
    const m = re.exec(raw);
    if (m && m[1]) {
      const name = m[1];
      const first = name.charAt(0);
      // The lead phrase is matched in any case, but the name itself must be
      // capitalized by ASR. "I am fine" stays a sentence; "I am Maria" is a name.
      if (first === first.toUpperCase()) return name;
    }
  }
  return null;
}

export class PhraseResolver {
  private readonly bank: PhraseBank;
  private readonly opts: Required<ResolveOptions>;
  private readonly dict: SignDictionary | null;
  /** Every word used in the bank's phrases and aliases (layer 2 maps onto these). */
  private readonly vocab: { [w: string]: true } = {};

  constructor(bank: PhraseBank, options: ResolveOptions = {}, dictionary: SignDictionary | null = null) {
    this.bank = bank;
    this.dict = dictionary;
    for (const p of bank.phrases) for (const t of [p.english, ...p.aliases]) for (const w of tokens(normalize(t))) this.vocab[w] = true;
    this.opts = {
      threshold: options.threshold !== undefined ? options.threshold : DEFAULTS.threshold,
      margin: options.margin !== undefined ? options.margin : DEFAULTS.margin,
      allowUnreviewed:
        options.allowUnreviewed !== undefined ? options.allowUnreviewed : DEFAULTS.allowUnreviewed,
    };
  }

  /** Cards the resolver is allowed to show under the current options. */
  usableCards(): PhraseCard[] {
    return this.bank.phrases.filter((p) => {
      if (p.review.status === 'rejected') return false;
      if (p.review.status === 'reviewed') return true;
      return this.opts.allowUnreviewed;
    });
  }

  byId(id: string): PhraseCard | undefined {
    for (const p of this.usableCards()) if (p.id === id) return p;
    return undefined;
  }

  /** Layer 2: a word the bank or dictionary knows. */
  private known = (w: string): boolean => !!this.vocab[w] || (!!this.dict && this.dict.has(w));
  /** A bank word or a sign's own English word: tried before extra translations ("teachers" → TEACHER, not FACULTY). */
  private knownOwn = (w: string): boolean => !!this.vocab[w] || (!!this.dict && this.dict.isOwn(w));

  private canonical(w: string): string | null {
    return canonicalWord(w, this.known, this.knownOwn);
  }

  /** Layer 2 over a whole sentence: each unknown word replaced by its known form, if any. */
  canonicalText(text: string): string {
    return tokens(text)
      .map((w) => this.canonical(w) || w)
      .join(' ');
  }

  /** A single word's sign: a one-word bank card first (layer 1), else the dictionary (layer 3). */
  signFor(word: string): PhraseCard | null {
    const w = this.canonical(normalize(word));
    if (!w) return null;
    for (const c of this.usableCards()) {
      if (c.takesName) continue;
      if (normalize(c.english) === w || c.aliases.some((a) => normalize(a) === w)) return c;
    }
    return this.dictionaryCard(w);
  }

  /** Layer 3: the dictionary card for a word or short phrase, when unreviewed drafts may show. */
  private dictionaryCard(text: string): PhraseCard | null {
    if (!this.dict || !this.opts.allowUnreviewed) return null;
    const whole = this.dict.card(text);
    if (whole) return whole;
    // "the coffee" is one word to sign; "how are you" is two (HOW YOU), so pronouns count here too.
    const content = tokens(text).filter((w) => SENTENCE_DROP.indexOf(w) === -1);
    return content.length === 1 ? this.dict.card(content[0]) : null;
  }

  resolve(rawText: string): Resolution {
    const text = normalize(rawText);
    if (text.length === 0) return { kind: 'empty' };
    const canon = this.canonicalText(text);

    const cards = this.usableCards();
    const name = extractName(rawText);

    if (name) {
      const nameCard = cards.filter((c) => c.takesName)[0];
      if (nameCard) {
        return {
          kind: 'phrase',
          card: nameCard,
          confidence: 1,
          unreviewed: nameCard.review.status !== 'reviewed',
          name,
        };
      }
      return { kind: 'fingerspell', word: name, reason: 'name' };
    }

    const scored: { card: PhraseCard; confidence: number }[] = [];
    for (const card of cards) {
      if (card.takesName) continue;
      let best = 0;
      for (const phrase of [card.english, ...card.aliases]) {
        const p = normalize(phrase);
        best = Math.max(best, score(text, p), canon !== text ? score(canon, p) : 0);
      }
      if (best > 0) scored.push({ card, confidence: best });
    }
    scored.sort((x, y) => y.confidence - x.confidence);

    const top = scored[0];
    if (!top || top.confidence < this.opts.threshold) {
      // Layer 3: one word (or a coded multi-word sign) the dictionary has.
      const d = this.dictionaryCard(canon);
      if (d) return { kind: 'phrase', card: d, confidence: 1, unreviewed: true };
      return { kind: 'unmatched', text: rawText.trim(), candidates: fingerspellCandidates(rawText) };
    }

    const second = scored[1];
    if (second && second.confidence >= this.opts.threshold && top.confidence - second.confidence < this.opts.margin) {
      return { kind: 'ambiguous', options: [top, second] };
    }

    return {
      kind: 'phrase',
      card: top.card,
      confidence: top.confidence,
      unreviewed: top.card.review.status !== 'reviewed',
    };
  }
}

/**
 * Words the wearer might want to fingerspell when no card matches: capitalized
 * words first (likely names/places), then longer words. Never auto-selected.
 */
export function fingerspellCandidates(raw: string): string[] {
  const words = raw.split(/[^A-Za-z'-]+/).filter((w) => w.length >= 2);
  const caps: string[] = [];
  const rest: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const isCap = w.charAt(0) === w.charAt(0).toUpperCase();
    // Sentence-initial capitals are not evidence of a name.
    if (isCap && i > 0) {
      if (caps.indexOf(w) === -1) caps.push(w);
    } else if (w.length >= 5 && rest.indexOf(w.toLowerCase()) === -1) {
      rest.push(w.toLowerCase());
    }
  }
  // Then any other word (speech often comes back all lowercase, and short words count too).
  const other: string[] = [];
  for (const w of words) {
    const l = w.toLowerCase();
    if (STOP_WORDS.indexOf(l) !== -1 || rest.indexOf(l) !== -1 || other.indexOf(l) !== -1) continue;
    if (caps.some((c) => c.toLowerCase() === l)) continue;
    other.push(l);
  }
  return caps.concat(rest, other).slice(0, 3);
}

/**
 * The words of a sentence worth signing, in spoken order: little words dropped,
 * repeats removed. "I like coffee" → ["like", "coffee"]. Used to queue one sign
 * (or fingerspelling) per word when no whole phrase matches.
 */
export function contentWords(raw: string): string[] {
  const out: string[] = [];
  for (const w of tokens(normalize(raw))) {
    if (SENTENCE_DROP.indexOf(w) !== -1 || out.indexOf(w) !== -1) continue;
    out.push(w);
  }
  return out;
}

/** Pronouns for other people are real signs in ASL (you point): a sentence keeps them ("how are you" → HOW YOU). I / me / my stay out. */
const PRONOUNS = ['you', 'we', 'he', 'she'];

/** Little words nobody needs fingerspelled. */
const STOP_WORDS = ['a', 'an', 'the', 'is', 'am', 'are', 'i', 'my', 'me', 'to', 'of', 'and', 'it', 'in', 'on', 'you', 'we', 'he', 'she', 'do', 'be', 'so'];

/** What a sentence leaves out when it is signed word by word: the little words, but not the pronouns. */
const SENTENCE_DROP = STOP_WORDS.filter((w) => PRONOUNS.indexOf(w) === -1);
