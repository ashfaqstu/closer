/**
 * Handshape checker: is the wearer making the right fingerspelling handshape?
 *
 * Input is one tracked hand as 3D joints (Lens Studio 3D hand tracking on a
 * webcam/phone camera, or Specs hand tracking). Output is plain language: which
 * letter the hand looks like, and for a target letter, which parts are right
 * and what to fix ("Fold your index finger").
 *
 * Only ratios and angles are used, so it works at any hand size, distance or
 * rotation, and from the signer's own point of view (back of the hand).
 * Pure math, no Lens globals: runs in the Lens and in tests unchanged.
 *
 * Coverage: all 26 letters for coaching your own fingerspelling (any word).
 * Reading someone else's letters uses only READABLE letters (A B F I L M R U V W Y),
 * whose shapes the webcam tells apart; the rest look alike to it (E/S/T/N,
 * D/G/Z, K/P/V, H/U) or need motion (J, Z), so they are coached but never read
 * from a partner. Rules are drafts and need review by a fluent signer, like the
 * phrase cards.
 */

export interface P3 {
  x: number;
  y: number;
  z: number;
}

/** Joints per finger, base to tip: [knuckle(0), 1, 2, tip(3)]. Thumb[0] is at the wrist end. */
export interface HandJoints {
  wrist: P3;
  thumb: P3[];
  index: P3[];
  middle: P3[];
  ring: P3[];
  pinky: P3[];
}

export type FingerName = 'index' | 'middle' | 'ring' | 'pinky';
export const FINGER_NAMES: FingerName[] = ['index', 'middle', 'ring', 'pinky'];
export type FingerState = 'extended' | 'curled' | 'half';

export interface HandFeatures {
  /** 1 = straight, about 0.4 = folded into the palm. */
  ext: Record<FingerName, number>;
  state: Record<FingerName, FingerState>;
  thumb: {
    /** Thumb sticks out away from the hand (L, Y). */
    out: boolean;
    /** Thumb rests up against the index side of the fist (A). */
    side: boolean;
    /** Thumb lies across the palm / folded fingers (B, I, R). */
    across: boolean;
    /** Thumb reaches under the fingers to the ring/little side (M). */
    under: boolean;
    /** Thumb tip touches the index tip (F, pinch). */
    touchIndex: boolean;
    /** Where the thumb tip sits along the knuckles: 0 = index side, 1 = little-finger side. */
    along: number;
    /** Thumb tip distance from the index knuckle, in palm widths. */
    reach: number;
  };
  /** Angle between index and middle fingers (degrees). */
  indexMiddleDeg: number;
  /** Index and middle fingers cross over each other (R). */
  crossed: boolean;
  /** Thumb tip to index tip, in palm widths (pinch). */
  pinchGap: number;
  /** Palm width in the input units (cm when tracked). */
  palmWidth: number;
}

/** Tunable thresholds (kept together so they can be adjusted against real tracking). */
export const HANDSHAPE_TUNING = {
  // Tuned on Lens Studio 3D hand tracking (sample "Hand Gestures" clip, 6 Dec):
  // straight fingers read 0.94–0.99, folded 0.49–0.70 (little finger folds least).
  extendedAt: 0.82,
  curledAt: 0.75,
  thumbOutReach: 0.9,
  // Webcam A (palm to camera): thumb at the side reads along 0.0–0.17, flickering to 0.21–0.34.
  thumbSideAlong: 0.32,
  thumbUnderAlong: 0.55,
  // A thumb resting across a fist sits 0.37–0.42 palm widths from the index tip: not a touch.
  touchGap: 0.3,
  spreadDeg: 12,
  crossMargin: 0.05,
  // Webcam pinches read 0.15–0.3 palm widths thumb tip to index tip; a fist's resting thumb 0.37+.
  pinchOn: 0.3,
  pinchOff: 0.45,
};

// ---- small vector helpers (not exported: signPath exports its own) ----
const sub3 = (a: P3, b: P3): P3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot3 = (a: P3, b: P3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const len3 = (a: P3): number => Math.sqrt(dot3(a, a));
const dist3 = (a: P3, b: P3): number => len3(sub3(a, b));
const unit3 = (a: P3): P3 => {
  const l = len3(a) || 1;
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};
const angleDeg = (a: P3, b: P3): number => {
  const c = dot3(unit3(a), unit3(b));
  return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
};

function extension(wrist: P3, j: P3[]): number {
  const path = dist3(wrist, j[0]) + dist3(j[0], j[1]) + dist3(j[1], j[2]) + dist3(j[2], j[3]);
  return path > 0 ? dist3(wrist, j[3]) / path : 0;
}

export function handFeatures(h: HandJoints, t = HANDSHAPE_TUNING): HandFeatures {
  const ext = {} as Record<FingerName, number>;
  const state = {} as Record<FingerName, FingerState>;
  for (const f of FINGER_NAMES) {
    const e = extension(h.wrist, h[f]);
    ext[f] = e;
    state[f] = e >= t.extendedAt ? 'extended' : e <= t.curledAt ? 'curled' : 'half';
  }

  const palmWidth = dist3(h.index[0], h.pinky[0]) || 1;
  const across = unit3(sub3(h.pinky[0], h.index[0])); // index side -> little-finger side
  const alongOf = (p: P3) => dot3(sub3(p, h.index[0]), across) / palmWidth;

  const tip = h.thumb[3];
  const along = alongOf(tip);
  const reach = dist3(tip, h.index[0]) / palmWidth;
  const pinchGap = dist3(tip, h.index[3]) / palmWidth;
  const out = reach >= t.thumbOutReach && along < t.thumbSideAlong;
  const touchIndex = pinchGap <= t.touchGap;
  const side = !out && along < t.thumbSideAlong;
  const acrossPalm = !out && along >= t.thumbSideAlong;
  const under = acrossPalm && along >= t.thumbUnderAlong;

  const indexDir = sub3(h.index[3], h.index[0]);
  const middleDir = sub3(h.middle[3], h.middle[0]);
  const indexMiddleDeg = angleDeg(indexDir, middleDir);
  const crossed = alongOf(h.index[3]) > alongOf(h.middle[3]) - t.crossMargin;

  return {
    ext,
    state,
    thumb: { out, side, across: acrossPalm, under, touchIndex, along, reach },
    indexMiddleDeg,
    crossed,
    pinchGap,
    palmWidth,
  };
}

// ---- letter rules ----

/** One thing the hand must do, with the fix to show when it doesn't. */
export interface Check {
  /** Short name of the part, e.g. "Index", "Thumb". */
  part: string;
  ok: boolean;
  /** What to do when not ok, e.g. "Fold your index finger". */
  fix: string;
}

export interface LetterResult {
  letter: string;
  /** Share of checks passed, 0..1. */
  score: number;
  ok: boolean;
  checks: Check[];
}

const FINGER_WORD: Record<FingerName, string> = {
  index: 'index finger',
  middle: 'middle finger',
  ring: 'ring finger',
  pinky: 'little finger',
};
const PART: Record<FingerName, string> = { index: 'Index', middle: 'Middle', ring: 'Ring', pinky: 'Little' };

type Want = 'up' | 'down' | 'any' | 'notUp';
type ThumbWant = 'out' | 'side' | 'across' | 'between' | 'under' | 'touchIndex' | 'apart' | 'notOut' | 'any';
type Pair = 'crossed' | 'together' | 'spread' | 'any';

interface Rule {
  fingers: Record<FingerName, Want>;
  thumb: ThumbWant;
  pair: Pair;
  /** How to make the shape, in one line. */
  how: string;
  /** Drawn in the air after the shape (J, Z): only the shape is checked. */
  motion?: string;
}

const R = (index: Want, middle: Want, ring: Want, pinky: Want, thumb: ThumbWant, pair: Pair, how: string): Rule => ({
  fingers: { index, middle, ring, pinky },
  thumb,
  pair,
  how,
});

export const HANDSHAPE_RULES: Record<string, Rule> = {
  A: R('down', 'down', 'down', 'down', 'side', 'any', 'Make a fist. Thumb straight up against the side of your index finger.'),
  B: R('up', 'up', 'up', 'up', 'across', 'any', 'Flat hand, four fingers up together. Thumb folded across your palm.'),
  F: R('notUp', 'up', 'up', 'up', 'touchIndex', 'any', 'Touch your index fingertip to your thumb tip. Other three fingers up.'),
  I: R('down', 'down', 'down', 'up', 'notOut', 'any', 'Make a fist and raise only your little finger. Thumb over your fingers.'),
  L: R('up', 'down', 'down', 'down', 'out', 'any', 'Index finger up, thumb out to the side: an L.'),
  M: R('down', 'down', 'down', 'down', 'under', 'any', 'Fold your fingers down over your thumb. Thumb tip peeks out by your little finger.'),
  R: R('up', 'up', 'down', 'down', 'notOut', 'crossed', 'Index and middle fingers up, crossed. Other fingers folded under your thumb.'),
  U: R('up', 'up', 'down', 'down', 'notOut', 'together', 'Index and middle fingers up, side by side. (Sideways, this is H, used in NAME.)'),
  V: R('up', 'up', 'down', 'down', 'notOut', 'spread', 'Index and middle fingers up in a V.'),
  W: R('up', 'up', 'up', 'down', 'notOut', 'any', 'Index, middle and ring fingers up and spread. Thumb holds your little finger.'),
  Y: R('down', 'down', 'down', 'up', 'out', 'any', 'Thumb and little finger out, the other three folded.'),
  // Coached only (see the note at the top): the webcam can't tell these from their look-alikes.
  C: R('notUp', 'notUp', 'notUp', 'notUp', 'apart', 'any', 'Curve all your fingers and your thumb into a C, like holding a cup.'),
  D: R('up', 'notUp', 'notUp', 'notUp', 'notOut', 'any', 'Index finger up. The other fingers curve to touch your thumb tip.'),
  E: R('down', 'down', 'down', 'down', 'across', 'any', 'Bend your fingertips down onto your thumb, tucked across your palm.'),
  G: R('up', 'down', 'down', 'down', 'notOut', 'any', 'Index finger and thumb point sideways, parallel, like a small gap. Others folded.'),
  H: R('up', 'up', 'down', 'down', 'notOut', 'together', 'Index and middle fingers together, pointing sideways.'),
  J: { ...R('down', 'down', 'down', 'up', 'notOut', 'any', 'Make an I (little finger up), then draw a J in the air with it.'), motion: 'Draw a J' },
  K: R('up', 'up', 'down', 'down', 'notOut', 'spread', 'Index up, middle finger out at an angle, thumb tip up between them.'),
  N: R('down', 'down', 'down', 'down', 'between', 'any', 'Fold your fingers over your thumb. Thumb tip between middle and ring fingers.'),
  O: R('notUp', 'notUp', 'notUp', 'notUp', 'touchIndex', 'any', 'Curve all fingertips to meet your thumb tip: an O.'),
  P: R('up', 'up', 'down', 'down', 'notOut', 'spread', 'Make a K and point it down: index forward, middle finger down.'),
  Q: R('up', 'down', 'down', 'down', 'notOut', 'any', 'Make a G and point it down: index and thumb toward the floor.'),
  S: R('down', 'down', 'down', 'down', 'between', 'any', 'Make a fist. Thumb across the front of your fingers.'),
  T: R('down', 'down', 'down', 'down', 'side', 'any', 'Make a fist. Thumb tip tucked between your index and middle fingers.'),
  X: R('notUp', 'down', 'down', 'down', 'across', 'any', 'Make a fist and raise your index finger, bent like a hook.'),
  Z: { ...R('up', 'down', 'down', 'down', 'notOut', 'any', 'Index finger up, then draw a Z in the air with it.'), motion: 'Draw a Z' },
};

/** Letters read from a partner (distinct to the webcam). Every A–Z letter can be coached. */
export const SUPPORTED_HANDSHAPES = ['A', 'B', 'F', 'I', 'L', 'M', 'R', 'U', 'V', 'W', 'Y'];
export const COACH_LETTERS = Object.keys(HANDSHAPE_RULES).sort();

/** The motion to add after the shape (J, Z), or "". */
export function motionOf(letter: string): string {
  return HANDSHAPE_RULES[letter.toUpperCase()]?.motion ?? '';
}

/** One-line instruction for a letter, or "" if unsupported. */
export function howToSign(letter: string): string {
  return HANDSHAPE_RULES[letter.toUpperCase()]?.how ?? '';
}

export function checkLetter(f: HandFeatures, letter: string, t = HANDSHAPE_TUNING): LetterResult {
  const rule = HANDSHAPE_RULES[letter.toUpperCase()];
  if (!rule) return { letter, score: 0, ok: false, checks: [] };
  const checks: Check[] = [];

  for (const name of FINGER_NAMES) {
    const want = rule.fingers[name];
    const s = f.state[name];
    if (want === 'up') checks.push({ part: PART[name], ok: s === 'extended', fix: `Straighten your ${FINGER_WORD[name]}` });
    else if (want === 'down') checks.push({ part: PART[name], ok: s === 'curled', fix: `Fold your ${FINGER_WORD[name]} down` });
    else if (want === 'notUp') checks.push({ part: PART[name], ok: s !== 'extended', fix: `Bend your ${FINGER_WORD[name]}` });
  }

  const th = f.thumb;
  const thumbCheck: Record<Exclude<ThumbWant, 'any'>, Check> = {
    out: { part: 'Thumb', ok: th.out, fix: 'Stick your thumb out to the side' },
    side: { part: 'Thumb', ok: th.side, fix: 'Put your thumb up against the side of your index finger' },
    across: { part: 'Thumb', ok: th.across, fix: 'Fold your thumb across your palm' },
    under: { part: 'Thumb', ok: th.under, fix: 'Tuck your thumb under your fingers, toward your little finger' },
    touchIndex: { part: 'Thumb', ok: th.touchIndex, fix: 'Touch your thumb tip to your index fingertip' },
    between: { part: 'Thumb', ok: th.across && !th.under, fix: 'Thumb across your fingers, not out to the side' },
    apart: { part: 'Thumb', ok: !th.touchIndex && f.pinchGap >= 0.5, fix: 'Open a gap between your thumb and fingers' },
    notOut: { part: 'Thumb', ok: !th.out, fix: 'Bring your thumb in, over your folded fingers' },
  };
  if (rule.thumb !== 'any') checks.push(thumbCheck[rule.thumb]);

  if (rule.pair === 'crossed') checks.push({ part: 'Cross', ok: f.crossed, fix: 'Cross your middle finger over your index finger' });
  if (rule.pair === 'together')
    checks.push({ part: 'Together', ok: !f.crossed && f.indexMiddleDeg < t.spreadDeg, fix: 'Keep index and middle fingers together, not crossed' });
  if (rule.pair === 'spread')
    checks.push({ part: 'Spread', ok: !f.crossed && f.indexMiddleDeg >= t.spreadDeg, fix: 'Spread your index and middle fingers apart' });

  const passed = checks.filter((c) => c.ok).length;
  return { letter: letter.toUpperCase(), score: checks.length ? passed / checks.length : 0, ok: passed === checks.length, checks };
}

/** The letter the hand currently matches fully, or null. If several match, the one with the most checks wins. */
export function recognizeLetter(f: HandFeatures): string | null {
  let best: string | null = null;
  let bestChecks = -1;
  for (const l of SUPPORTED_HANDSHAPES) {
    const r = checkLetter(f, l);
    if (r.ok && r.checks.length > bestChecks) {
      best = l;
      bestChecks = r.checks.length;
    }
  }
  return best;
}

// ---- pinch ----

export interface PinchState {
  down: boolean;
  /** True only on the frame the pinch closes. */
  pressed: boolean;
  /** True only on the frame the pinch opens. */
  released: boolean;
}

/**
 * Thumb-to-index pinch with hysteresis. A pinch with the other three fingers
 * fully straight is the F handshape (or "OK"), not a click, so it is ignored.
 * So is a fist (index folded into the palm): the thumb rests near the index there.
 *
 * `anyShape` drops both guards: use it when a pinch only counts over a button,
 * because a natural pinch often leaves the other fingers up or bends the index.
 */
export interface PinchOptions {
  anyShape?: boolean;
}

export class PinchDetector {
  private isDown = false;
  constructor(
    private readonly t = HANDSHAPE_TUNING,
    private readonly opts: PinchOptions = {},
  ) {}

  update(f: HandFeatures | null): PinchState {
    const was = this.isDown;
    if (!f) this.isDown = false;
    else {
      const fShape = f.state.middle === 'extended' && f.state.ring === 'extended' && f.state.pinky === 'extended';
      const fist = f.state.index === 'curled';
      if (!this.isDown) this.isDown = f.pinchGap <= this.t.pinchOn && (!!this.opts.anyShape || (!fShape && !fist));
      else this.isDown = f.pinchGap < this.t.pinchOff;
    }
    return { down: this.isDown, pressed: this.isDown && !was, released: !this.isDown && was };
  }
}

// ---- coach: walk through a word letter by letter ----

export interface CoachState {
  word: string;
  index: number;
  /** Current target letter, or "" when finished. */
  target: string;
  how: string;
  /** Latest check of the target (null when no hand is seen). */
  result: LetterResult | null;
  /** First failing fix, or a status line. */
  tip: string;
  /** How long the correct shape has been held (ms). */
  heldMs: number;
  /** 0..1 progress of the hold. */
  hold: number;
  /** True on the update where the target letter was accepted. */
  justMatched: boolean;
  done: boolean;
  handSeen: boolean;
}

/**
 * Coaches one word. A letter counts once the right shape is held for
 * `holdMs`, so a hand passing through a shape by accident doesn't count.
 * Short tracking drops and short mismatches (under `graceMs`, e.g. webcam
 * jitter flicking one check for a frame or two) pause the hold instead of
 * resetting it.
 */
export class SignCoach {
  private word = '';
  private i = 0;
  private held = 0;
  private lost = 0;
  private miss = 0;

  constructor(
    private readonly holdMs = 600,
    private readonly graceMs = 200,
  ) {}

  start(word: string): CoachState {
    this.word = word.toUpperCase().replace(/[^A-Z]/g, '');
    this.i = 0;
    this.held = 0;
    this.lost = 0;
    this.miss = 0;
    return this.state(null, false, false);
  }

  /** Skip the current letter (e.g. unsupported or the user gives up). */
  skip(): CoachState {
    if (this.i < this.word.length) this.i++;
    this.held = 0;
    return this.state(null, false, false);
  }

  update(f: HandFeatures | null, dtMs: number): CoachState {
    if (this.i >= this.word.length) return this.state(null, false, !!f);
    const target = this.word[this.i];
    if (!f) {
      this.lost += dtMs;
      if (this.lost > this.graceMs) this.held = 0;
      return this.state(null, false, false);
    }
    this.lost = 0;
    const r = checkLetter(f, target);
    if (!HANDSHAPE_RULES[target]) {
      // Unsupported letter: nothing to check, let the user move on.
      return this.state(r, false, true);
    }
    if (r.ok) {
      this.held += dtMs;
      this.miss = 0;
    } else {
      this.miss += dtMs;
      if (this.miss > this.graceMs) this.held = 0;
    }
    if (this.held >= this.holdMs) {
      this.i++;
      this.held = 0;
      this.miss = 0;
      const s = this.state(r, true, true);
      return s;
    }
    return this.state(r, false, true);
  }

  private state(r: LetterResult | null, justMatched: boolean, handSeen: boolean): CoachState {
    const done = this.i >= this.word.length;
    const target = done ? '' : this.word[this.i];
    let tip: string;
    if (done) tip = 'All letters done';
    else if (!HANDSHAPE_RULES[target]) tip = `No checker for ${target} yet: pinch Skip`;
    else if (!handSeen) tip = 'Hold your hand up in front of you';
    else if (r && r.ok) tip = 'Hold it…';
    else tip = r?.checks.find((c) => !c.ok)?.fix ?? '';
    return {
      word: this.word,
      index: this.i,
      target,
      how: target ? howToSign(target) : '',
      result: r,
      tip,
      heldMs: this.held,
      hold: Math.min(1, this.held / this.holdMs),
      justMatched,
      done,
      handSeen,
    };
  }
}
