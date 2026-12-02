/**
 * Sign Path to Partner (the chosen wow).
 *
 * Geometry comes from the tested core: buildSignPath(card.path, headPose,
 * partnerHead). It is rebuilt every frame from the live head pose, so when the
 * wearer walks sideways the start glow stays on their body and the arc still
 * ends at the partner.
 *
 * Visual: soft glow on the start point, a luminous comet along the points,
 * looping twice, then resting as a faint trail until "Got it" or the turn
 * changes. Directional signs add a faint dashed aim line to the partner's chest.
 */

import { RoundedRectangle } from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle";
import { buildSignPath, HeadPose, PathSpec, SignPath, Vec3 } from "../CloserCore/signPath";
import { additive, child, disc, MINT, TEXT, withAlpha } from "./Look";

const TRAIL_DOTS = 17;
const AIM_DOTS = 12;
const LOOPS = 2;

export type PathPhase = "hidden" | "playing" | "resting";

function toVec3(p: Vec3): vec3 {
  return new vec3(p.x, p.y, p.z);
}

export class SignPathView {
  private readonly root: SceneObject;
  private readonly glow: RoundedRectangle;
  private readonly glowHalo: RoundedRectangle;
  private readonly comet: RoundedRectangle;
  private readonly trail: RoundedRectangle[] = [];
  private readonly aim: RoundedRectangle[] = [];
  private spec: PathSpec | null = null;
  private phaseValue: PathPhase = "hidden";
  private elapsed = 0;
  private last: SignPath | null = null;
  reduceMotion = true;

  constructor(host: SceneObject) {
    this.root = child(host, "SignPathDots");
    this.glowHalo = disc(this.root, "PathStartHalo", 5, withAlpha(MINT, 0.18));
    this.glow = disc(this.root, "PathStartGlow", 2.2, withAlpha(MINT, 0.85));
    for (let i = 0; i < TRAIL_DOTS; i++) this.trail.push(disc(this.root, "PathTrail" + i, 0.9, withAlpha(MINT, 0.3)));
    for (let i = 0; i < AIM_DOTS; i++) this.aim.push(disc(this.root, "PathAim" + i, 0.6, withAlpha(TEXT, 0.35)));
    this.comet = disc(this.root, "PathComet", 2.0, withAlpha(TEXT, 0.95));
    this.root.enabled = false;
  }

  get phase(): PathPhase {
    return this.phaseValue;
  }

  /** The most recent path in world space (for tests and logs). */
  get path(): SignPath | null {
    return this.last;
  }

  show(spec: PathSpec): void {
    this.spec = spec;
    this.elapsed = 0;
    this.phaseValue = "playing";
    this.root.enabled = true;
  }

  /** Rest as a faint trail (after two loops). */
  rest(): void {
    if (this.phaseValue === "hidden") return;
    this.phaseValue = "resting";
  }

  hide(): void {
    this.spec = null;
    this.phaseValue = "hidden";
    this.root.enabled = false;
    this.last = null;
  }

  update(dt: number, head: HeadPose, partnerHead: Vec3 | null, cameraRot: quat): void {
    if (!this.spec || this.phaseValue === "hidden") return;
    const path = buildSignPath(this.spec, head, partnerHead, { samples: TRAIL_DOTS - 1 });
    this.last = path;

    // Discs face the wearer.
    const face = (r: RoundedRectangle, p: vec3) => {
      const t = r.getSceneObject().getTransform();
      t.setWorldPosition(p);
      t.setWorldRotation(cameraRot);
    };

    face(this.glow, toVec3(path.start));
    face(this.glowHalo, toVec3(path.start));
    for (let i = 0; i < TRAIL_DOTS; i++) {
      const p = path.points[Math.min(i, path.points.length - 1)];
      face(this.trail[i], toVec3(p));
    }

    // Aim line: spaced dots from the hand's end to the partner's chest.
    const hasAim = !!path.aim;
    for (let i = 0; i < AIM_DOTS; i++) {
      const d = this.aim[i];
      d.getSceneObject().enabled = hasAim;
      if (hasAim && path.aim) {
        const t = (i + 0.5) / AIM_DOTS;
        const a = path.aim.from;
        const b = path.aim.to;
        face(d, new vec3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t));
      }
    }

    const loopS = path.durationMs / 1000;
    if (this.phaseValue === "playing") {
      this.elapsed += dt;
      // Reduce motion: no travelling comet; the trail draws itself once, then rests.
      const total = this.reduceMotion ? loopS : loopS * LOOPS;
      if (this.elapsed >= total) this.rest();
    }

    const playing = this.phaseValue === "playing";
    this.comet.getSceneObject().enabled = playing && !this.reduceMotion;
    if (playing && !this.reduceMotion) {
      const u = (this.elapsed % loopS) / loopS;
      const f = u * (path.points.length - 1);
      const i0 = Math.floor(f);
      const i1 = Math.min(i0 + 1, path.points.length - 1);
      const a = path.points[i0];
      const b = path.points[i1];
      const k = f - i0;
      face(this.comet, new vec3(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k));
    }

    // Trail brightness: bright while playing (or drawing in, with reduce motion), faint at rest.
    const reveal = this.reduceMotion && playing ? Math.min(1, this.elapsed / loopS) : 1;
    for (let i = 0; i < TRAIL_DOTS; i++) {
      const visible = i / (TRAIL_DOTS - 1) <= reveal;
      this.trail[i].getSceneObject().enabled = visible;
      this.trail[i].backgroundColor = additive(withAlpha(MINT, playing ? 0.55 : 0.22));
    }
    this.glow.backgroundColor = additive(withAlpha(MINT, playing ? 0.9 : 0.45));
  }
}
