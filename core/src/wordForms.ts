/**
 * Layer 2 of the sign dictionary: word forms and synonyms.
 *
 * Turns a spoken word into one the phrase bank (layer 1) or the ASL-LEX
 * dictionary (layer 3) knows: "names" → "name", "helping" → "help",
 * "went" → "go", "mom" → "mother", "restroom" → "bathroom".
 *
 * Deterministic and conservative: a form is only used when the result is a
 * word we actually have (the caller passes `known`). Nothing is invented.
 */

/** Everyday words → the word the sign is filed under. Used only when the target is known. */
export const SYNONYMS: Record<string, string> = {
  hi: 'hello',
  hey: 'hello',
  howdy: 'hello',
  thanks: 'thank you',
  thx: 'thank you',
  bye: 'goodbye',
  mom: 'mother',
  mum: 'mother',
  mommy: 'mother',
  mama: 'mother',
  dad: 'father',
  daddy: 'father',
  papa: 'father',
  yeah: 'yes',
  yep: 'yes',
  yup: 'yes',
  nope: 'no',
  nah: 'no',
  ok: 'fine',
  okay: 'fine',
  alright: 'fine',
  restroom: 'bathroom',
  washroom: 'bathroom',
  loo: 'bathroom',
  kid: 'child',
  kids: 'children',
  buddy: 'friend',
  pal: 'friend',
  mate: 'friend',
  house: 'home',
  job: 'work',
  instructor: 'teacher',
  tutor: 'teacher',
  doc: 'doctor',
  auto: 'car',
  tv: 'television',
  telephone: 'phone',
  cellphone: 'phone',
  mobile: 'phone',
  film: 'movie',
  fridge: 'refrigerator',
  pop: 'soda',
  coke: 'soda',
  glad: 'happy',
  unhappy: 'sad',
  big: 'large',
  little: 'small',
  begin: 'start',
  quit: 'stop',
  purchase: 'buy',
  vacation: 'holiday',
};

/** Irregular forms → base word. */
const IRREGULAR: Record<string, string> = {
  went: 'go', gone: 'go', goes: 'go',
  ate: 'eat', eaten: 'eat',
  drank: 'drink', drunk: 'drink',
  saw: 'see', seen: 'see',
  came: 'come',
  made: 'make',
  gave: 'give', given: 'give',
  took: 'take', taken: 'take',
  said: 'say', says: 'say',
  told: 'tell',
  knew: 'know', known: 'know',
  thought: 'think',
  bought: 'buy',
  brought: 'bring',
  felt: 'feel',
  met: 'meet',
  left: 'leave',
  ran: 'run',
  sat: 'sit',
  slept: 'sleep',
  wrote: 'write', written: 'write',
  understood: 'understand',
  taught: 'teach',
  caught: 'catch',
  forgot: 'forget', forgotten: 'forget',
  lost: 'lose',
  won: 'win',
  sang: 'sing', sung: 'sing',
  swam: 'swim',
  drove: 'drive', driven: 'drive',
  rode: 'ride', ridden: 'ride',
  flew: 'fly', flown: 'fly',
  did: 'do', does: 'do', done: 'do',
  had: 'have', has: 'have',
  children: 'child',
  men: 'man',
  women: 'woman',
  people: 'person',
  feet: 'foot',
  teeth: 'tooth',
  mice: 'mouse',
  better: 'good', best: 'good',
  worse: 'bad', worst: 'bad',
};

/**
 * Possible base forms of a word, most likely first (the word itself excluded).
 * `safe` (irregular forms, plurals) rarely change the meaning; `risky` (-ing, -ed,
 * -er, -ly) can ("evening" is not "even"), so they are tried only after the word
 * itself.
 */
export function wordForms(word: string): { safe: string[]; risky: string[] } {
  const w = word.toLowerCase();
  const safe: string[] = [];
  const risky: string[] = [];
  const add = (list: string[], s: string) => {
    if (s.length >= 2 && s !== w && safe.indexOf(s) === -1 && risky.indexOf(s) === -1) list.push(s);
  };
  if (IRREGULAR[w]) add(safe, IRREGULAR[w]);
  // plurals / 3rd person
  if (w.endsWith('ies') && w.length > 4) add(safe, w.slice(0, -3) + 'y');
  if (w.endsWith('es') && w.length > 3) add(safe, w.slice(0, -2));
  if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) add(safe, w.slice(0, -1));
  // -ing
  if (w.endsWith('ing') && w.length > 5) {
    const stem = w.slice(0, -3);
    add(risky, stem);
    add(risky, stem + 'e');
    if (stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2]) add(risky, stem.slice(0, -1));
  }
  // -ed
  if (w.endsWith('ied') && w.length > 4) add(risky, w.slice(0, -3) + 'y');
  if (w.endsWith('ed') && w.length > 4) {
    const stem = w.slice(0, -2);
    add(risky, stem);
    add(risky, stem + 'e');
    if (stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2]) add(risky, stem.slice(0, -1));
  }
  // -er / -est (comparatives), -ly
  if (w.endsWith('est') && w.length > 5) add(risky, w.slice(0, -3));
  if (w.endsWith('er') && w.length > 4) add(risky, w.slice(0, -2));
  if (w.endsWith('ly') && w.length > 4) add(risky, w.slice(0, -2));
  return { safe, risky };
}

/** All base forms, safe first. */
export function baseForms(word: string): string[] {
  const f = wordForms(word);
  return f.safe.concat(f.risky);
}

/**
 * The word as the sign is filed. Order: the word itself (or its synonym) and its
 * safe forms, then the risky forms. Each group is tried with `strong` first (a
 * sign's own word), then `known` (also extra translations). Null when nothing
 * known matches.
 */
export function canonicalWord(word: string, known: (w: string) => boolean, strong: (w: string) => boolean = known): string | null {
  const w = word.toLowerCase();
  const f = wordForms(w);
  const withSyn = (list: string[]) => {
    const out: string[] = [];
    for (const x of list) {
      out.push(x);
      if (SYNONYMS[x]) out.push(SYNONYMS[x]);
    }
    return out;
  };
  const primary = withSyn([w, ...f.safe]);
  const risky = withSyn(f.risky);
  const first = (list: string[], ok: (x: string) => boolean) => {
    for (const x of list) if (ok(x)) return x;
    return null;
  };
  return first(primary, strong) || first(primary, known) || first(risky, strong) || first(risky, known);
}
