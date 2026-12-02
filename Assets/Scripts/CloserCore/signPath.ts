/**
 * Sign Path: where a sign starts on the wearer's body, and the path it traces
 * through real space, ending toward the actual partner when the sign is
 * directional.
 *
 * Why: many ASL signs carry direction. THANK-YOU, HELP or HELLO move toward the
 * person they are for. A flat card can show a handshape, but it can't show
 * "toward *her*". In AR the path can end at the real partner, so the wearer
 * signs with the right shape, place and direction, and the Deaf partner sees a
 * sign that is actually addressed to them.
 *
 * Conventions match Lens Studio: centimetres, right-handed, +Y up, and the
 * camera looks down -Z. Pure math, no Lens globals, so it runs in the Lens and
 * in tests unchanged.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Where on (or in front of) the signer's body a sign starts. */
export type BodyAnchor = 'forehead' | 'chin' | 'mouth' | 'chest' | 'shoulder' | 'neutral';

/** Movement families used by the seed phrase bank. */
export type MovementKind =
  /** Arc from the anchor out toward the partner (THANK-YOU, HELLO salute). */
  | 'arc_toward'
  /** Small circle on the anchor (PLEASE, SORRY). */
  | 'circle'
  /** Straight lift upward (HELP). */
  | 'lift'
  /** Repeated small up-down (YES). */
  | 'nod'
  /** Short flick upward (UNDERSTAND). */
  | 'flick_up'
  /** From above, arc down into the base palm (AGAIN). */
  | 'arc_into_palm'
  /** Short fold downward (BYE). */
  | 'fold'
  /** Tiny forward close (NO). */
  | 'snap';

export interface PathSpec {
  start: BodyAnchor;
  movement: MovementKind;
  /** The sign is addressed to the partner: aim the path at them. */
  towardPartner: boolean;
  /** Max reach of the hand from the start anchor, cm (default 38). */
  reachCm?: number;
}

export interface HeadPose {
  /** Head / camera position in world space, cm. */
  position: Vec3;
  /** Direction the head faces. Only the horizontal part is used. */
  forward: Vec3;
}

export type Handedness = 'right' | 'left';

export interface SignPathOptions {
  handedness?: Handedness;
  /** Samples along the path. */
  samples?: number;
}

export interface SignPath {
  /** Glow point on the wearer's body where the sign begins. */
  start: Vec3;
  /** Polyline the comet animation follows. */
  points: Vec3[];
  /** Where the hand should end. */
  end: Vec3;
  /** Dashed aim line from the hand's end to the partner, if directional. */
  aim: { from: Vec3; to: Vec3 } | null;
  /** Suggested comet duration, ms. */
  durationMs: number;
}

// ───────────── vector helpers ─────────────

export const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
export const add = (a: Vec3, b: Vec3): Vec3 => v(a.x + b.x, a.y + b.y, a.z + b.z);
export const sub = (a: Vec3, b: Vec3): Vec3 => v(a.x - b.x, a.y - b.y, a.z - b.z);
export const scale = (a: Vec3, s: number): Vec3 => v(a.x * s, a.y * s, a.z * s);
export const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const length = (a: Vec3): number => Math.sqrt(dot(a, a));
export const cross = (a: Vec3, b: Vec3): Vec3 =>
  v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
export function unit(a: Vec3): Vec3 {
  const l = length(a);
  return l < 1e-6 ? v(0, 0, 0) : scale(a, 1 / l);
}
export const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, scale(sub(b, a), t));

const UP = v(0, 1, 0);

/** Horizontal forward and right axes for a head pose. */
export function bodyFrame(head: HeadPose): { forward: Vec3; right: Vec3; up: Vec3 } {
  let f = unit(v(head.forward.x, 0, head.forward.z));
  if (length(f) === 0) f = v(0, 0, -1);
  const right = unit(cross(f, UP));
  return { forward: f, right, up: UP };
}

/**
 * Body anchor offsets from the head, in the head's horizontal frame
 * (cm: right, up, forward). These are typical adult values and should be tuned
 * by a reviewer watching real signers.
 */
const ANCHORS: { [K in BodyAnchor]: [number, number, number] } = {
  forehead: [4, 6, 10],
  mouth: [0, -9, 10],
  chin: [0, -13, 9],
  chest: [0, -38, 14],
  shoulder: [18, -26, 8],
  neutral: [8, -32, 32],
};

export function anchorPoint(head: HeadPose, anchor: BodyAnchor, handedness: Handedness = 'right'): Vec3 {
  const { forward, right, up } = bodyFrame(head);
  const o = ANCHORS[anchor];
  const side = handedness === 'right' ? 1 : -1;
  return add(head.position, add(add(scale(right, o[0] * side), scale(up, o[1])), scale(forward, o[2])));
}

/** A partner's chest is a better target than their head: signs are aimed at the body. */
export function partnerTarget(partnerHead: Vec3): Vec3 {
  return add(partnerHead, v(0, -30, 0));
}

function quadBezier(a: Vec3, c: Vec3, b: Vec3, n: number): Vec3[] {
  const pts: Vec3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push(lerp(lerp(a, c, t), lerp(c, b, t), t));
  }
  return pts;
}

export function buildSignPath(
  spec: PathSpec,
  head: HeadPose,
  partnerHead: Vec3 | null,
  opts: SignPathOptions = {},
): SignPath {
  const hand = opts.handedness || 'right';
  const n = Math.max(4, opts.samples || 16);
  const { forward, right, up } = bodyFrame(head);
  const start = anchorPoint(head, spec.start, hand);
  const reach = spec.reachCm !== undefined ? spec.reachCm : 38;
  const side = hand === 'right' ? 1 : -1;

  let points: Vec3[];
  let aim: SignPath['aim'] = null;
  let durationMs = 900;

  // Direction the sign travels when it is aimed at the partner.
  let toward = forward;
  let target: Vec3 | null = null;
  if (spec.towardPartner && partnerHead) {
    target = partnerTarget(partnerHead);
    const d = unit(sub(target, start));
    if (length(d) > 0) toward = d;
  }

  switch (spec.movement) {
    case 'arc_toward': {
      let dist = reach;
      if (target) dist = Math.min(reach, length(sub(target, start)));
      const end = add(start, scale(toward, dist));
      const control = add(lerp(start, end, 0.5), scale(up, 6));
      points = quadBezier(start, control, end, n);
      durationMs = 800;
      break;
    }
    case 'circle': {
      points = [];
      const r = 4;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        points.push(add(start, add(scale(right, Math.cos(a) * r * side), scale(up, Math.sin(a) * r))));
      }
      durationMs = 1100;
      break;
    }
    case 'lift': {
      const end = add(start, add(scale(up, 15), scale(toward, spec.towardPartner ? 8 : 0)));
      points = quadBezier(start, lerp(start, end, 0.5), end, n);
      durationMs = 700;
      break;
    }
    case 'nod': {
      points = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        points.push(add(start, scale(up, Math.sin(t * Math.PI * 4) * 3)));
      }
      durationMs = 900;
      break;
    }
    case 'flick_up': {
      const end = add(start, scale(up, 8));
      points = quadBezier(start, add(start, scale(up, 4)), end, n);
      durationMs = 400;
      break;
    }
    case 'arc_into_palm': {
      const from = add(start, add(scale(up, 12), scale(forward, -4)));
      const control = add(start, add(scale(up, 16), scale(forward, 6)));
      points = quadBezier(from, control, start, n);
      durationMs = 700;
      break;
    }
    case 'fold': {
      const end = add(start, scale(up, -5));
      points = quadBezier(start, add(start, scale(toward, 2)), end, n);
      durationMs = 600;
      break;
    }
    case 'snap': {
      const end = add(start, scale(toward, 3));
      points = quadBezier(start, lerp(start, end, 0.5), end, n);
      durationMs = 350;
      break;
    }
  }

  const end = points[points.length - 1];
  if (spec.towardPartner && target) {
    aim = { from: end, to: target };
  }

  // For circle/nod, the path returns near the start; the comet loops in place.
  return { start: points[0], points, end, aim, durationMs };
}
