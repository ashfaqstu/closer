/**
 * Ghost hand: a wireframe of the target handshape, drawn where the wearer
 * holds their hand, plus dots on the wearer's own wrist and five fingertips.
 *
 * The target pose is built from the same rule the checker uses
 * (HANDSHAPE_RULES: which fingers up / folded / bent, where the thumb goes),
 * so every letter A–Z gets one without hand-made data. Poses are 2D, in a
 * "hand frame": wrist at (0,0), fingers pointing up (+y), palm width = 1,
 * index finger on the +x side.
 */

import { RoundedRectangle } from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle";
import { HANDSHAPE_RULES, HandFeatures } from "../CloserCore/handshape";
import { additive, child, setLocal } from "../Closer/Look";

export interface V2 {
  x: number;
  y: number;
}

/** Joint order: wrist, thumb 0-3, index 0-3, middle 0-3, ring 0-3, pinky 0-3 (21 points). */
export const J = { wrist: 0, thumb: 1, index: 5, middle: 9, ring: 13, pinky: 17 };
export const TIPS = [J.thumb + 3, J.index + 3, J.middle + 3, J.ring + 3, J.pinky + 3];
/** Check part names (from the checker) for each tip, in TIPS order. */
export const TIP_PARTS = ["Thumb", "Index", "Middle", "Ring", "Little"];

const BONES: [number, number][] = [
  [0, J.thumb],
  [0, J.index],
  [0, J.pinky],
  [J.index, J.middle],
  [J.middle, J.ring],
  [J.ring, J.pinky],
];
for (const f of [J.thumb, J.index, J.middle, J.ring, J.pinky]) for (let k = 0; k < 3; k++) BONES.push([f + k, f + k + 1]);

type FingerKey = "index" | "middle" | "ring" | "pinky";
const BASE: Record<FingerKey, V2> = {
  index: { x: 0.5, y: 1.0 },
  middle: { x: 0.17, y: 1.06 },
  ring: { x: -0.17, y: 1.02 },
  pinky: { x: -0.5, y: 0.92 },
};
const SEG: Record<FingerKey, number[]> = {
  index: [0.45, 0.28, 0.22],
  middle: [0.5, 0.3, 0.24],
  ring: [0.46, 0.28, 0.22],
  pinky: [0.36, 0.22, 0.18],
};
/** Natural spread, degrees from straight up (+ = toward the index side). */
const SPREAD: Record<FingerKey, number> = { index: 7, middle: 1, ring: -5, pinky: -12 };
/** Letters held at an angle (display only): sideways or pointing down. */
const TURN: Record<string, number> = { G: -90, H: -90, P: -160, Q: -170 };

type F = "u" | "d" | "b"; // up, folded down, bent / curved
interface Shape {
  f: [F, F, F, F]; // index, middle, ring, pinky
  thumb: string;
  pair?: "together" | "spread";
}
/**
 * Hand shapes that are not letters (ASL-LEX names), so every dictionary sign has
 * an outline to follow. Shapes that are letters ("a", "s", "flat_m" → M …) use the
 * letter rules instead.
 */
const SHAPES: Record<string, Shape | string> = {
  "1": { f: ["u", "d", "d", "d"], thumb: "across" },
  "3": { f: ["u", "u", "d", "d"], thumb: "out", pair: "spread" },
  "4": { f: ["u", "u", "u", "u"], thumb: "across", pair: "spread" },
  "5": { f: ["u", "u", "u", "u"], thumb: "out", pair: "spread" },
  "7": { f: ["u", "u", "b", "u"], thumb: "touchRing", pair: "spread" },
  "8": { f: ["u", "b", "u", "u"], thumb: "touchMiddle", pair: "spread" },
  open_b: { f: ["u", "u", "u", "u"], thumb: "out", pair: "together" },
  closed_b: "B",
  B: "B",
  flat_b: { f: ["b", "b", "b", "b"], thumb: "side", pair: "together" },
  curved_5: { f: ["b", "b", "b", "b"], thumb: "apart", pair: "spread" },
  flatspread_5: { f: ["b", "b", "b", "b"], thumb: "out", pair: "spread" },
  stacked_5: { f: ["u", "u", "u", "u"], thumb: "out", pair: "spread" },
  baby_o: { f: ["b", "d", "d", "d"], thumb: "touchIndex" },
  flat_o: { f: ["b", "b", "b", "b"], thumb: "touchIndex", pair: "together" },
  open_8: { f: ["u", "b", "u", "u"], thumb: "out", pair: "spread" },
  bent_1: { f: ["b", "d", "d", "d"], thumb: "across" },
  flat_1: { f: ["b", "d", "d", "d"], thumb: "across" },
  curved_1: { f: ["b", "d", "d", "d"], thumb: "across" },
  bent_v: { f: ["b", "b", "d", "d"], thumb: "across", pair: "spread" },
  curved_v: { f: ["b", "b", "d", "d"], thumb: "across", pair: "spread" },
  flat_v: { f: ["b", "b", "d", "d"], thumb: "across", pair: "spread" },
  curved_l: { f: ["b", "d", "d", "d"], thumb: "out" },
  bent_l: { f: ["b", "d", "d", "d"], thumb: "out" },
  flat_h: { f: ["b", "b", "d", "d"], thumb: "across", pair: "together" },
  curved_h: { f: ["b", "b", "d", "d"], thumb: "across", pair: "together" },
  open_h: { f: ["u", "u", "d", "d"], thumb: "out", pair: "together" },
  horns: { f: ["u", "d", "d", "u"], thumb: "across" },
  flat_horns: { f: ["b", "d", "d", "b"], thumb: "across" },
  ily: { f: ["u", "d", "d", "u"], thumb: "out" },
  flat_ily: { f: ["b", "d", "d", "b"], thumb: "out" },
  curved_4: { f: ["b", "b", "b", "b"], thumb: "across", pair: "together" },
  flat_4: { f: ["b", "b", "b", "b"], thumb: "across", pair: "together" },
  goody_goody: { f: ["b", "d", "d", "d"], thumb: "touchIndex" },
  open_e: "E",
  spread_open_e: "E",
  spread_e: "E",
  closed_e: "E",
  flat_m: "M",
  flat_n: "N",
  open_f: "F",
};

/** Can this target (a letter or an ASL-LEX hand shape code) be drawn? */
export function hasPose(target: string): boolean {
  if (/^[a-zA-Z]$/.test(target)) return !!HANDSHAPE_RULES[target.toUpperCase()];
  const s = SHAPES[target];
  return !!s && (typeof s !== "string" || !!HANDSHAPE_RULES[s]);
}

/** The letter a target stands for (for the checker and the letter picture), or "". */
export function letterOf(target: string): string {
  if (/^[a-zA-Z]$/.test(target)) return target.toUpperCase();
  const s = SHAPES[target];
  return typeof s === "string" ? s : "";
}

const dir = (deg: number): V2 => ({ x: Math.sin((deg * Math.PI) / 180), y: Math.cos((deg * Math.PI) / 180) });
const add = (a: V2, b: V2, k = 1): V2 => ({ x: a.x + b.x * k, y: a.y + b.y * k });
const lerp = (a: V2, b: V2, t: number): V2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

function chain(base: V2, lens: number[], angles: number[]): V2[] {
  const pts = [base];
  let p = base;
  for (let i = 0; i < 3; i++) {
    p = add(p, dir(angles[i]), lens[i]);
    pts.push(p);
  }
  return pts;
}

/** Target pose for a letter or hand shape code (21 points in the hand frame); an open hand when unknown. */
export function ghostPose(target: string): { pts: V2[]; turn: number } {
  const letter = letterOf(target);
  const rule = letter ? HANDSHAPE_RULES[letter] : undefined;
  const shape = !letter ? (SHAPES[target] as Shape | undefined) : undefined;
  const W: Record<F, string> = { u: "up", d: "down", b: "bent" };
  const fingers = rule
    ? rule.fingers
    : shape
      ? { index: W[shape.f[0]], middle: W[shape.f[1]], ring: W[shape.f[2]], pinky: W[shape.f[3]] }
      : { index: "up", middle: "up", ring: "up", pinky: "up" };
  const pair = rule ? rule.pair : shape && shape.pair ? shape.pair : "any";
  const thumbWant = rule ? rule.thumb : shape ? shape.thumb : "apart";
  // Whole-hand spread for shapes like 5 (spread) or flat B (together).
  const spreadK = shape ? (shape.pair === "spread" ? 1.8 : shape.pair === "together" ? 0.25 : 1) : 1;
  const out: Record<FingerKey, V2[]> = {} as Record<FingerKey, V2[]>;
  for (const f of ["index", "middle", "ring", "pinky"] as FingerKey[]) {
    let a = SPREAD[f] * spreadK;
    if (pair === "together" && (f === "index" || f === "middle")) a = f === "index" ? 1 : -1;
    if (pair === "spread" && !shape && (f === "index" || f === "middle")) a = f === "index" ? 13 : -9;
    if (pair === "crossed" && (f === "index" || f === "middle")) a = f === "index" ? -9 : 7;
    const want = (fingers as Record<string, string>)[f];
    const L = SEG[f];
    if (want === "up") out[f] = chain(BASE[f], L, [a, a, a]);
    else if (want === "down") out[f] = chain(BASE[f], [0.13, 0.17, 0.17], [0, 180, 180]); // folded into the palm
    else out[f] = chain(BASE[f], [L[0] * 0.75, L[1] * 0.6, L[2] * 0.7], [a, a + 70, a + 150]); // bent / hooked
  }
  const tb: V2 = { x: 0.42, y: 0.18 };
  let tip: V2;
  switch (thumbWant) {
    case "out":
      tip = { x: 1.15, y: 0.55 };
      break;
    case "side":
      tip = { x: 0.68, y: 0.95 };
      break;
    case "between":
      tip = { x: -0.02, y: 0.85 };
      break;
    case "under":
      tip = { x: -0.38, y: 0.85 };
      break;
    case "touchIndex":
      tip = out.index[3];
      break;
    case "touchMiddle":
      tip = out.middle[3];
      break;
    case "touchRing":
      tip = out.ring[3];
      break;
    case "apart":
      tip = { x: 0.85, y: 0.7 };
      break;
    default:
      tip = { x: 0.02, y: 0.62 }; // across the palm
  }
  const bulge = { x: 0.08, y: 0 };
  const thumb = [tb, add(lerp(tb, tip, 0.38), bulge), add(lerp(tb, tip, 0.72), bulge, 0.6), tip];
  const pts: V2[] = [{ x: 0, y: 0 }, ...thumb, ...out.index, ...out.middle, ...out.ring, ...out.pinky];
  return { pts, turn: (letter && TURN[letter]) || 0 };
}

/** Place hand-frame points in HUD space: rotate, mirror (left hand / back of hand), scale, move. */
export function placePose(pts: V2[], origin: V2, scale: number, mirror: boolean, turnDeg: number): V2[] {
  const t = ((mirror ? -turnDeg : turnDeg) * Math.PI) / 180;
  const ct = Math.cos(t),
    st = Math.sin(t);
  return pts.map((p) => {
    const x = (mirror ? -p.x : p.x) * scale;
    const y = p.y * scale;
    return { x: origin.x + x * ct - y * st, y: origin.y + x * st + y * ct };
  });
}

/**
 * Lay a pose ON the wearer's hand: wrist at their wrist, sized to their palm, turned
 * the way their hand points. The outline then sits where the hand already is, so the
 * only thing left to change is the hand's shape (no "where do I put it?").
 */
export function anchorPose(pts: V2[], mine: V2[], mirror: boolean): V2[] {
  const w = mine[J.wrist];
  const palm = Math.hypot(mine[J.index].x - mine[J.pinky].x, mine[J.index].y - mine[J.pinky].y);
  const u = { x: mine[J.middle].x - w.x, y: mine[J.middle].y - w.y };
  const v = { x: (mirror ? -1 : 1) * BASE.middle.x, y: BASE.middle.y };
  const ang = Math.atan2(u.y, u.x) - Math.atan2(v.y, v.x);
  const k = Math.max(0.3, palm) / Math.hypot(BASE.index.x - BASE.pinky.x, BASE.index.y - BASE.pinky.y);
  const c = Math.cos(ang),
    s = Math.sin(ang);
  return pts.map((p) => {
    const x = (mirror ? -p.x : p.x) * k,
      y = p.y * k;
    return { x: w.x + x * c - y * s, y: w.y + x * s + y * c };
  });
}

export interface PartCheck {
  part: string;
  ok: boolean;
  fix: string;
}

/** Finger-by-finger checks for a non-letter hand shape (letters use the checker's rules). */
export function shapeChecks(f: HandFeatures, code: string): PartCheck[] {
  const sh = SHAPES[code];
  if (!sh || typeof sh === "string") return [];
  const names = ["index", "middle", "ring", "pinky"] as const;
  const parts = ["Index", "Middle", "Ring", "Little"];
  const words = ["index finger", "middle finger", "ring finger", "little finger"];
  return names.map((n, i) => {
    const st = f.state[n];
    const want = sh.f[i];
    if (want === "u") return { part: parts[i], ok: st === "extended", fix: `Straighten your ${words[i]}` };
    if (want === "d") return { part: parts[i], ok: st === "curled", fix: `Fold your ${words[i]} down` };
    return { part: parts[i], ok: st !== "extended", fix: `Bend your ${words[i]}` };
  });
}

/** Which finger (0 thumb … 4 little) a bone belongs to; -1 for the palm. */
const BONE_FINGER: number[] = BONES.map(([a, b]) => {
  if (a === 0) return b === J.thumb ? 0 : -1;
  const fa = Math.floor((a - 1) / 4),
    fb = Math.floor((b - 1) / 4);
  return fa === fb ? fa : -1;
});

/**
 * A drawn hand: bones as rounded bars and joints as dots, coloured per finger.
 * Used for the target outline (thick, see-through white), the wearer's own hand
 * (thin, green / amber per finger) and the small outline in the step pane.
 */
export class HandView {
  readonly root: SceneObject;
  private bones: { obj: SceneObject; r: RoundedRectangle }[] = [];
  private joints: { obj: SceneObject; r: RoundedRectangle }[] = [];

  constructor(parent: SceneObject, name: string, opts: { joints?: number; z?: number } = {}) {
    this.root = child(parent, name);
    setLocal(this.root, 0, 0, opts.z !== undefined ? opts.z : 0.45);
    for (let i = 0; i < BONES.length; i++) {
      const obj = child(this.root, name + "Bone" + i);
      const r = obj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
      r.border = false;
      this.bones.push({ obj, r });
    }
    const js = opts.joints || 0;
    if (js > 0)
      for (let i = 0; i < 21; i++) {
        const obj = child(this.root, name + "Joint" + i);
        const r = obj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
        r.size = new vec2(js, js);
        r.cornerRadius = js / 2;
        r.border = false;
        this.joints.push({ obj, r });
      }
    this.root.enabled = false;
  }

  show(on: boolean): void {
    if (this.root.enabled !== on) this.root.enabled = on;
  }

  /** Draw 21 points; `color(finger)` gives each finger's colour (-1 = palm). */
  set(pts: V2[], thick: number, color: (finger: number) => vec4): void {
    BONES.forEach(([a, b], i) => {
      const p = pts[a],
        q = pts[b];
      const dx = q.x - p.x,
        dy = q.y - p.y;
      const len = Math.max(0.01, Math.hypot(dx, dy)) + thick; // overlap at the joints: one smooth stroke
      const bone = this.bones[i];
      bone.r.size = new vec2(len, thick);
      bone.r.cornerRadius = thick / 2;
      bone.r.backgroundColor = additive(color(BONE_FINGER[i]));
      setLocal(bone.obj, (p.x + q.x) / 2, (p.y + q.y) / 2, 0);
      bone.obj.getTransform().setLocalRotation(quat.fromEulerAngles(0, 0, Math.atan2(dy, dx)));
    });
    this.joints.forEach((j, i) => {
      setLocal(j.obj, pts[i].x, pts[i].y, 0.01);
      const f = i === 0 ? -1 : Math.floor((i - 1) / 4);
      j.r.backgroundColor = additive(color(f));
    });
  }
}
