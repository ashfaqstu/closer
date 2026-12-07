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

/** Possible base forms of a word, most likely first (the word itself excluded). */
export function baseForms(word: string): string[] {
  const w = word.toLowerCase();
  const out: string[] = [];
  const add = (s: string) => {
    if (s.length >= 2 && s !== w && out.indexOf(s) === -1) out.push(s);
  };
  if (IRREGULAR[w]) add(IRREGULAR[w]);
  // plurals / 3rd person
  if (w.endsWith('ies') && w.length > 4) add(w.slice(0, -3) + 'y');
  if (w.endsWith('es') && w.length > 3) add(w.slice(0, -2));
  if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) add(w.slice(0, -1));
  // -ing
  if (w.endsWith('ing') && w.length > 5) {
    const stem = w.slice(0, -3);
    add(stem);
    add(stem + 'e');
    if (stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2]) add(stem.slice(0, -1));
  }
  // -ed
  if (w.endsWith('ied') && w.length > 4) add(w.slice(0, -3) + 'y');
  if (w.endsWith('ed') && w.length > 4) {
    const stem = w.slice(0, -2);
    add(stem);
    add(stem + 'e');
    if (stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2]) add(stem.slice(0, -1));
  }
  // -er / -est (comparatives), -ly
  if (w.endsWith('est') && w.length > 5) add(w.slice(0, -3));
  if (w.endsWith('er') && w.length > 4) add(w.slice(0, -2));
  if (w.endsWith('ly') && w.length > 4) add(w.slice(0, -2));
  return out;
}

/**
 * The word as the sign is filed: the word itself if known, else a known
 * synonym, else a known base form (or a base form's synonym). Returns null
 * when nothing known matches.
 */
export function canonicalWord(word: string, known: (w: string) => boolean): string | null {
  const w = word.toLowerCase();
  if (known(w)) return w;
  const syn = SYNONYMS[w];
  if (syn && known(syn)) return syn;
  for (const b of baseForms(w)) {
    if (known(b)) return b;
    const s = SYNONYMS[b];
    if (s && known(s)) return s;
  }
  return null;
}
