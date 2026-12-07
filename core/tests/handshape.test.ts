import { describe, expect, it } from 'vitest';
import {
  checkLetter,
  handFeatures,
  HandJoints,
  howToSign,
  P3,
  PinchDetector,
  recognizeLetter,
  SignCoach,
  SUPPORTED_HANDSHAPES,
} from '../src/handshape';
import { canCheckWord, LIVE_LETTERS, LiveLetterFeed } from '../src/liveLetters';
import { LetterBuffer } from '../src/letterBuffer';

// ---- a synthetic right hand ----
// Palm in the XY plane, fingers point +Y, the palm faces +Z, index on +X.
// Finger joints are built from bend angles, so shapes are physically plausible.

type F = 'up' | 'down' | 'half';
type Thumb = 'out' | 'side' | 'across' | 'under' | 'touch';
interface Spec {
  index: F;
  middle: F;
  ring: F;
  pinky: F;
  thumb: Thumb;
  /** Sideways lean of index / middle fingers, degrees toward the little finger. */
  indexLean?: number;
  middleLean?: number;
}

const v = (x: number, y: number, z: number): P3 => ({ x, y, z });
const add = (a: P3, b: P3) => v(a.x + b.x, a.y + b.y, a.z + b.z);
const mul = (a: P3, s: number) => v(a.x * s, a.y * s, a.z * s);

const KNUCKLE: Record<'index' | 'middle' | 'ring' | 'pinky', P3> = {
  index: v(3, 9, 0),
  middle: v(1, 9.3, 0),
  ring: v(-1, 9, 0),
  pinky: v(-3, 8.4, 0),
};
const SEGS: Record<'index' | 'middle' | 'ring' | 'pinky', number[]> = {
  index: [4.5, 2.8, 2.2],
  middle: [5, 3.1, 2.3],
  ring: [4.6, 2.9, 2.2],
  pinky: [3.6, 2.2, 2],
};

function finger(name: 'index' | 'middle' | 'ring' | 'pinky', state: F, leanDeg = 0): P3[] {
  const bend = state === 'up' ? [4, 4, 3] : state === 'down' ? [80, 90, 80] : [40, 40, 30];
  const lean = (leanDeg * Math.PI) / 180; // toward the little finger = -X
  const pts = [KNUCKLE[name]];
  let a = 0;
  for (let i = 0; i < 3; i++) {
    a += (bend[i] * Math.PI) / 180;
    // bend toward the palm side (+Z), lean sideways in X
    const dir = v(-Math.sin(lean) * Math.cos(a), Math.cos(lean) * Math.cos(a), Math.sin(a));
    pts.push(add(pts[i], mul(dir, SEGS[name][i])));
  }
  return pts;
}

function thumb(kind: Thumb, indexTip: P3): P3[] {
  const base = v(2.5, 2, 0.5);
  switch (kind) {
    case 'out':
      return [base, v(5.5, 3.5, 0.8), v(8, 4.6, 1), v(10.2, 5.6, 1)];
    case 'side':
      return [base, v(3.8, 5, 1.5), v(4, 7.5, 2), v(3.8, 9.5, 2.2)];
    case 'across':
      return [base, v(2, 4, 2), v(0.5, 5.5, 3), v(-0.8, 6.5, 3.2)];
    case 'under':
      return [base, v(1.8, 4.2, 1.6), v(-0.2, 5.8, 1.6), v(-2, 7, 1.5)];
    case 'touch':
      return [base, v(3.5, 4, 1.5), v(3.6, 5.5, 2.5), add(indexTip, v(0.2, 0.3, 0.3))];
  }
}

function hand(s: Spec): HandJoints {
  const index = finger('index', s.index, s.indexLean ?? 0);
  return {
    wrist: v(0, 0, 0),
    thumb: thumb(s.thumb, index[3]),
    index,
    middle: finger('middle', s.middle, s.middleLean ?? 0),
    ring: finger('ring', s.ring),
    pinky: finger('pinky', s.pinky, -6),
  };
}

// Rotate (yaw, pitch, roll in degrees), scale and move a whole hand.
function pose(h: HandJoints, yaw: number, pitch: number, roll: number, scale: number, offset: P3): HandJoints {
  const [cy, sy, cp, sp, cr, sr] = [yaw, yaw, pitch, pitch, roll, roll].map((d, i) =>
    i % 2 ? Math.sin((d * Math.PI) / 180) : Math.cos((d * Math.PI) / 180),
  );
  const tf = (p: P3): P3 => {
    let { x, y, z } = p;
    [x, y] = [x * cr - y * sr, x * sr + y * cr]; // roll about Z
    [y, z] = [y * cp - z * sp, y * sp + z * cp]; // pitch about X
    [x, z] = [x * cy + z * sy, -x * sy + z * cy]; // yaw about Y
    return v(x * scale + offset.x, y * scale + offset.y, z * scale + offset.z);
  };
  const m = (a: P3[]) => a.map(tf);
  return { wrist: tf(h.wrist), thumb: m(h.thumb), index: m(h.index), middle: m(h.middle), ring: m(h.ring), pinky: m(h.pinky) };
}

const SHAPES: Record<string, Spec> = {
  A: { index: 'down', middle: 'down', ring: 'down', pinky: 'down', thumb: 'side' },
  B: { index: 'up', middle: 'up', ring: 'up', pinky: 'up', thumb: 'across' },
  F: { index: 'half', middle: 'up', ring: 'up', pinky: 'up', thumb: 'touch' },
  I: { index: 'down', middle: 'down', ring: 'down', pinky: 'up', thumb: 'across' },
  L: { index: 'up', middle: 'down', ring: 'down', pinky: 'down', thumb: 'out' },
  M: { index: 'down', middle: 'down', ring: 'down', pinky: 'down', thumb: 'under' },
  R: { index: 'up', middle: 'up', ring: 'down', pinky: 'down', thumb: 'across', indexLean: 12, middleLean: -8 },
  U: { index: 'up', middle: 'up', ring: 'down', pinky: 'down', thumb: 'across', indexLean: 3 },
  V: { index: 'up', middle: 'up', ring: 'down', pinky: 'down', thumb: 'across', indexLean: -10, middleLean: 8 },
  W: { index: 'up', middle: 'up', ring: 'up', pinky: 'down', thumb: 'across', indexLean: -10, middleLean: 2 },
  Y: { index: 'down', middle: 'down', ring: 'down', pinky: 'up', thumb: 'out' },
};

const POSES: [number, number, number, number, P3][] = [
  [0, 0, 0, 1, v(0, 0, 0)],
  [180, 0, 0, 1, v(0, 0, 0)], // back of the hand toward the viewer (first person)
  [35, -25, 15, 0.8, v(10, 120, -40)],
  [-60, 40, -30, 1.3, v(-20, 140, -30)],
];

describe('handshape features', () => {
  it('measures straight vs folded fingers', () => {
    const f = handFeatures(hand(SHAPES.B));
    for (const n of ['index', 'middle', 'ring', 'pinky'] as const) expect(f.state[n]).toBe('extended');
    const a = handFeatures(hand(SHAPES.A));
    for (const n of ['index', 'middle', 'ring', 'pinky'] as const) expect(a.state[n]).toBe('curled');
  });

  it('tells thumb positions apart', () => {
    expect(handFeatures(hand(SHAPES.Y)).thumb.out).toBe(true);
    expect(handFeatures(hand(SHAPES.A)).thumb.side).toBe(true);
    expect(handFeatures(hand(SHAPES.I)).thumb.across).toBe(true);
    expect(handFeatures(hand(SHAPES.M)).thumb.under).toBe(true);
    expect(handFeatures(hand(SHAPES.F)).thumb.touchIndex).toBe(true);
  });

  it('sees crossed vs side-by-side vs spread fingers', () => {
    expect(handFeatures(hand(SHAPES.R)).crossed).toBe(true);
    expect(handFeatures(hand(SHAPES.U)).crossed).toBe(false);
    expect(handFeatures(hand(SHAPES.V)).indexMiddleDeg).toBeGreaterThan(12);
  });
});

describe('letters', () => {
  for (const letter of Object.keys(SHAPES)) {
    it(`recognizes ${letter} at any size, distance and rotation (incl. back of hand)`, () => {
      for (const [yaw, pitch, roll, scale, off] of POSES) {
        const f = handFeatures(pose(hand(SHAPES[letter]), yaw, pitch, roll, scale, off));
        expect(checkLetter(f, letter).ok, `${letter} @ yaw ${yaw}`).toBe(true);
        expect(recognizeLetter(f)).toBe(letter);
      }
    });
  }

  it('covers every letter of RAFI and MAYA', () => {
    for (const l of 'RAFIMAY') expect(SUPPORTED_HANDSHAPES).toContain(l);
    for (const l of SUPPORTED_HANDSHAPES) expect(howToSign(l).length).toBeGreaterThan(10);
  });

  it('says what to fix when the shape is wrong', () => {
    // Trying Y, but the thumb is tucked: that is I.
    const r = checkLetter(handFeatures(hand(SHAPES.I)), 'Y');
    expect(r.ok).toBe(false);
    expect(r.checks.filter((c) => !c.ok).map((c) => c.fix)).toEqual(['Stick your thumb out to the side']);
    expect(r.score).toBeCloseTo(4 / 5);

    // Trying A with an open hand: four fingers to fold.
    const open = checkLetter(handFeatures(hand(SHAPES.B)), 'A');
    expect(open.checks.filter((c) => !c.ok).length).toBeGreaterThanOrEqual(4);
    expect(open.checks[0].fix).toBe('Fold your index finger down');
  });

  it('does not confuse A and M (thumb at the side vs under the fingers)', () => {
    expect(checkLetter(handFeatures(hand(SHAPES.M)), 'A').ok).toBe(false);
    expect(checkLetter(handFeatures(hand(SHAPES.A)), 'M').ok).toBe(false);
  });

  it('returns nothing for an unsupported letter', () => {
    const r = checkLetter(handFeatures(hand(SHAPES.A)), '?');
    expect(r.ok).toBe(false);
    expect(r.checks).toEqual([]);
  });
});

describe('pinch', () => {
  const pinchHand = hand({ index: 'half', middle: 'half', ring: 'down', pinky: 'down', thumb: 'touch' });

  it('fires once on close and once on open', () => {
    const p = new PinchDetector();
    const open = handFeatures(hand(SHAPES.B));
    expect(p.update(open).pressed).toBe(false);
    const s1 = p.update(handFeatures(pinchHand));
    expect(s1).toEqual({ down: true, pressed: true, released: false });
    expect(p.update(handFeatures(pinchHand)).pressed).toBe(false);
    const s3 = p.update(open);
    expect(s3.released).toBe(true);
  });

  it('ignores the F handshape (thumb on index, other fingers straight)', () => {
    const p = new PinchDetector();
    expect(p.update(handFeatures(hand(SHAPES.F))).down).toBe(false);
  });

  it('ignores a fist with the thumb resting on the folded index', () => {
    const p = new PinchDetector();
    const fist = hand({ index: 'down', middle: 'down', ring: 'down', pinky: 'down', thumb: 'touch' });
    expect(p.update(handFeatures(fist)).down).toBe(false);
  });

  it('in anyShape mode, counts a pinch with the other fingers straight', () => {
    const p = new PinchDetector(undefined, { anyShape: true });
    expect(p.update(handFeatures(hand(SHAPES.F))).pressed).toBe(true);
  });

  it('releases when the hand is lost', () => {
    const p = new PinchDetector();
    p.update(handFeatures(pinchHand));
    expect(p.update(null).released).toBe(true);
  });
});

describe('sign coach', () => {
  const f = (l: string) => handFeatures(hand(SHAPES[l]));

  it('walks a word letter by letter, needing a short hold', () => {
    const c = new SignCoach(600);
    let s = c.start('Rafi');
    expect(s.target).toBe('R');
    expect(s.how).toMatch(/crossed/);

    s = c.update(f('R'), 300);
    expect(s.justMatched).toBe(false);
    expect(s.hold).toBeCloseTo(0.5);
    s = c.update(f('R'), 300);
    expect(s.justMatched).toBe(true);
    expect(s.target).toBe('A');

    for (const l of 'AFI') {
      c.update(f(l), 300);
      s = c.update(f(l), 300);
      expect(s.justMatched).toBe(true);
    }
    expect(s.done).toBe(true);
    expect(s.tip).toBe('All letters done');
  });

  it('gives the first fix while the shape is wrong, and resets the hold', () => {
    const c = new SignCoach(600);
    c.start('Y');
    c.update(f('Y'), 400);
    // A one-frame mismatch (webcam jitter) pauses the hold…
    let s = c.update(f('I'), 16);
    expect(s.heldMs).toBe(400);
    expect(s.tip).toBe('Stick your thumb out to the side');
    // …a real one (over the 200 ms grace) resets it.
    s = c.update(f('I'), 200);
    expect(s.hold).toBe(0);
  });

  it('survives a short tracking drop but not a long one', () => {
    const c = new SignCoach(600, 200);
    c.start('A');
    c.update(f('A'), 400);
    expect(c.update(null, 100).heldMs).toBe(400);
    expect(c.update(null, 150).heldMs).toBe(0);
    expect(c.update(null, 0).tip).toBe('Hold your hand up in front of you');
  });

  it('lets the user skip a letter', () => {
    const c = new SignCoach();
    let s = c.start('MAQ');
    s = c.skip();
    s = c.skip();
    expect(s.target).toBe('Q');
    expect(c.skip().done).toBe(true);
  });
});

describe('live letters', () => {
  const f = (l: string) => handFeatures(hand(SHAPES[l]));

  it('samples at about 15 fps', () => {
    const feed = new LiveLetterFeed();
    expect(feed.sample(f('A'), 0)).not.toBeNull();
    expect(feed.sample(f('A'), 30)).toBeNull();
    expect(feed.sample(f('A'), 70)).not.toBeNull();
  });

  it('confidence grows as a reading stays steady', () => {
    const feed = new LiveLetterFeed();
    const confs: number[] = [];
    for (let i = 0; i < 8; i++) confs.push(feed.sample(f('Y'), i * 70)!.confidence!);
    expect(confs[0]).toBeLessThan(0.7);
    expect(confs[7]).toBe(1);
  });

  it('spells MAYA into the no-guess buffer, with one commit per held letter', () => {
    const feed = new LiveLetterFeed();
    const buf = new LetterBuffer({ supported: LIVE_LETTERS });
    let t = 0;
    const hold = (l: string | null, ms: number) => {
      for (let end = t + ms; t < end; t += 33) {
        const o = feed.sample(l ? f(l) : null, t);
        if (o) buf.push(o);
      }
    };
    for (const l of ['M', 'A', 'Y', 'A']) {
      hold(l, 1200);
      hold(null, 200); // hand drops briefly between letters
    }
    expect(buf.text()).toBe('MAYA');
  });

  it('reports no hand when the hand is gone', () => {
    const feed = new LiveLetterFeed();
    expect(feed.sample(null, 0)).toEqual({ t: 0, handVisible: false });
  });

  it('knows which words the rules can check', () => {
    expect(canCheckWord('Rafi')).toBe(true);
    expect(canCheckWord('MAYA')).toBe(true);
    expect(canCheckWord('SAM')).toBe(false);
    expect(LIVE_LETTERS.split('').sort().join('')).toBe([...SUPPORTED_HANDSHAPES].sort().join(''));
  });
});

describe('all 26 letters', () => {
  it('every letter A-Z has a coach rule, a how-to line and checks', async () => {
    const { COACH_LETTERS, HANDSHAPE_RULES, motionOf } = await import('../src/handshape');
    expect(COACH_LETTERS.join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
    for (const l of COACH_LETTERS) {
      expect(howToSign(l).length).toBeGreaterThan(10);
      expect(HANDSHAPE_RULES[l]).toBeTruthy();
    }
    expect(motionOf('J')).toMatch(/J/);
    expect(motionOf('Z')).toMatch(/Z/);
    expect(motionOf('A')).toBe('');
  });

  it('the coach walks through any word without getting stuck on "no checker"', () => {
    const c = new SignCoach();
    const s = c.start('quiz');
    expect(s.word).toBe('QUIZ');
    expect(s.tip).not.toMatch(/No checker/);
    expect(s.how.length).toBeGreaterThan(10);
  });

  it('partner reading still uses only the readable letters', () => {
    expect(SUPPORTED_HANDSHAPES.join('')).toBe('ABFILMRUVWY');
  });
});

