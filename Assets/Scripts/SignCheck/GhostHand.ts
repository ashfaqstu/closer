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
import { HANDSHAPE_RULES } from "../CloserCore/handshape";
import { additive, child, setLocal, withAlpha, MINT, AMBER, TEXT } from "../Closer/Look";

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

/** Target pose for a letter (21 points in the hand frame), or an open hand when there is no rule. */
export function ghostPose(letter: string): { pts: V2[]; turn: number } {
  const rule = HANDSHAPE_RULES[letter.toUpperCase()];
  const fingers = rule ? rule.fingers : { index: "up", middle: "up", ring: "up", pinky: "up" };
  const pair = rule ? rule.pair : "any";
  const thumbWant = rule ? rule.thumb : "apart";
  const out: Record<FingerKey, V2[]> = {} as Record<FingerKey, V2[]>;
  for (const f of ["index", "middle", "ring", "pinky"] as FingerKey[]) {
    let a = SPREAD[f];
    if (pair === "together" && (f === "index" || f === "middle")) a = f === "index" ? 1 : -1;
    if (pair === "spread" && (f === "index" || f === "middle")) a = f === "index" ? 13 : -9;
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
    case "apart":
      tip = { x: 0.85, y: 0.7 };
      break;
    default:
      tip = { x: 0.02, y: 0.62 }; // across the palm
  }
  const bulge = { x: 0.08, y: 0 };
  const thumb = [tb, add(lerp(tb, tip, 0.38), bulge), add(lerp(tb, tip, 0.72), bulge, 0.6), tip];
  const pts: V2[] = [{ x: 0, y: 0 }, ...thumb, ...out.index, ...out.middle, ...out.ring, ...out.pinky];
  return { pts, turn: TURN[letter.toUpperCase()] || 0 };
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

interface Dot {
  obj: SceneObject;
  r: RoundedRectangle;
}

function dot(parent: SceneObject, name: string, size: number, ring: boolean): Dot {
  const obj = child(parent, name);
  const r = obj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
  r.size = new vec2(size, size);
  r.cornerRadius = size / 2;
  r.border = ring;
  if (ring) {
    r.borderSize = 0.09;
    r.backgroundColor = additive(withAlpha(TEXT, 0.05));
  }
  return { obj, r };
}

/** The wireframe (target) and the wearer's tracked points. */
export class GhostHandView {
  readonly root: SceneObject;
  private bones: { obj: SceneObject; r: RoundedRectangle }[] = [];
  private joints: Dot[] = [];
  private rings: Dot[] = [];
  private mine: Dot[] = [];

  constructor(parent: SceneObject) {
    this.root = child(parent, "GhostHand");
    setLocal(this.root, 0, 0, 0.45);
    for (let i = 0; i < BONES.length; i++) {
      const obj = child(this.root, "GhostBone" + i);
      const r = obj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
      r.border = false;
      r.backgroundColor = additive(withAlpha(TEXT, 0.55));
      this.bones.push({ obj, r });
    }
    for (let i = 0; i < 21; i++) {
      const d = dot(this.root, "GhostJoint" + i, 0.22, false);
      d.r.backgroundColor = additive(withAlpha(TEXT, 0.7));
      this.joints.push(d);
    }
    for (let i = 0; i < 5; i++) this.rings.push(dot(this.root, "GhostTip" + i, 0.75, true));
    // The wearer's own wrist + five fingertips.
    for (let i = 0; i < 6; i++) {
      const d = dot(this.root, i === 0 ? "MyWrist" : "MyTip" + (i - 1), i === 0 ? 0.45 : 0.38, false);
      setLocal(d.obj, 0, 0, 0.05);
      this.mine.push(d);
    }
    this.root.enabled = false;
  }

  show(on: boolean): void {
    if (this.root.enabled !== on) this.root.enabled = on;
  }

  /** Draw the target pose (HUD points) with each fingertip ring lit when that part is right. */
  setGhost(pts: V2[], tipOk: (boolean | null)[], thick: number): void {
    BONES.forEach(([a, b], i) => {
      const p = pts[a],
        q = pts[b];
      const dx = q.x - p.x,
        dy = q.y - p.y;
      const len = Math.max(0.01, Math.sqrt(dx * dx + dy * dy));
      const bone = this.bones[i];
      bone.r.size = new vec2(len, thick);
      bone.r.cornerRadius = thick / 2;
      setLocal(bone.obj, (p.x + q.x) / 2, (p.y + q.y) / 2, 0);
      bone.obj.getTransform().setLocalRotation(quat.fromEulerAngles(0, 0, Math.atan2(dy, dx)));
    });
    pts.forEach((p, i) => setLocal(this.joints[i].obj, p.x, p.y, 0.01));
    TIPS.forEach((t, i) => {
      const ring = this.rings[i];
      setLocal(ring.obj, pts[t].x, pts[t].y, 0.02);
      const ok = tipOk[i];
      ring.r.borderColor = additive(ok === true ? MINT : ok === false ? AMBER : withAlpha(TEXT, 0.8));
    });
  }

  /** The wearer's wrist and fingertips (HUD points), coloured like the rings; null hides them. */
  setMine(pts: V2[] | null, tipOk: (boolean | null)[]): void {
    for (let i = 0; i < 6; i++) {
      const d = this.mine[i];
      d.obj.enabled = !!pts;
      if (!pts) continue;
      const p = i === 0 ? pts[J.wrist] : pts[TIPS[i - 1]];
      setLocal(d.obj, p.x, p.y, 0.05);
      const ok = i === 0 ? null : tipOk[i - 1];
      d.r.backgroundColor = additive(ok === true ? MINT : ok === false ? AMBER : withAlpha(TEXT, 0.9));
    }
  }
}
