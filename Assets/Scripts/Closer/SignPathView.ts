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
 *
 * Drawn as light, not paint: each dot is a small sphere with an additive,
 * no-depth-write material, so the path glows over the sign card (as it would on
 * the additive Specs display) instead of hiding the card's text.
 */

import { buildSignPath, HeadPose, PathSpec, SignPath, Vec3 } from "../CloserCore/signPath";
import { additive, child, MINT, TEXT, withAlpha } from "./Look";

const TRAIL_DOTS = 17;
const AIM_DOTS = 12;
const LOOPS = 2;

export type PathPhase = "hidden" | "playing" | "resting";

class Dot {
  readonly obj: SceneObject;
  private readonly pass: Pass;
  private colour = "";

  constructor(parent: SceneObject, name: string, diameterCm: number, mesh: RenderMesh, material: Material, meshDiameter: number) {
    this.obj = child(parent, name);
    const rmv = this.obj.createComponent("Component.RenderMeshVisual") as RenderMeshVisual;
    rmv.mesh = mesh;
    const mat = material.clone();
    mat.mainPass.blendMode = BlendMode.Add;
    mat.mainPass.depthWrite = false;
    mat.mainPass.depthTest = false; // light: always visible over the console and card
    rmv.mainMaterial = mat;
    this.pass = mat.mainPass;
    const s = diameterCm / meshDiameter;
    this.obj.getTransform().setLocalScale(new vec3(s, s, s));
  }

  at(p: vec3): void {
    this.obj.getTransform().setWorldPosition(p);
  }

  /** Colour as light: additive, so alpha scales brightness. */
  color(c: vec4): void {
    const key = c.toString();
    if (key === this.colour) return;
    this.colour = key;
    this.pass.baseColor = additive(c);
  }

  set visible(v: boolean) {
    this.obj.enabled = v;
  }
}

function toVec3(p: Vec3): vec3 {
  return new vec3(p.x, p.y, p.z);
}

export class SignPathView {
  private readonly root: SceneObject;
  private readonly glow: Dot;
  private readonly glowHalo: Dot;
  private readonly comet: Dot;
  private readonly endGlow: Dot;
  private readonly trail: Dot[] = [];
  private readonly aim: Dot[] = [];
  private spec: PathSpec | null = null;
  private phaseValue: PathPhase = "hidden";
  private elapsed = 0;
  private last: SignPath | null = null;
  reduceMotion = true;

  /** `meshDiameter`: diameter of `mesh` at scale 1, in cm. */
  constructor(host: SceneObject, mesh: RenderMesh, material: Material, meshDiameter: number) {
    this.root = child(host, "SignPathDots");
    const dot = (name: string, d: number, c: vec4) => {
      const x = new Dot(this.root, name, d, mesh, material, meshDiameter);
      x.color(c);
      return x;
    };
    this.glowHalo = dot("PathStartHalo", 3.6, withAlpha(MINT, 0.25));
    this.glow = dot("PathStartGlow", 1.4, withAlpha(MINT, 0.9));
    for (let i = 0; i < TRAIL_DOTS; i++) this.trail.push(dot("PathTrail" + i, 0.85, withAlpha(MINT, 0.6)));
    for (let i = 0; i < AIM_DOTS; i++) this.aim.push(dot("PathAim" + i, 0.6, withAlpha(TEXT, 0.7)));
    this.comet = dot("PathComet", 1.2, withAlpha(TEXT, 1));
    this.endGlow = dot("PathEndGlow", 1.8, withAlpha(MINT, 1)); // where the hand should end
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

  update(dt: number, head: HeadPose, partnerHead: Vec3 | null): void {
    if (!this.spec || this.phaseValue === "hidden") return;
    const path = buildSignPath(this.spec, head, partnerHead, { samples: TRAIL_DOTS - 1 });
    this.last = path;

    this.glow.at(toVec3(path.start));
    this.glowHalo.at(toVec3(path.start));
    this.endGlow.at(toVec3(path.end));
    for (let i = 0; i < TRAIL_DOTS; i++) this.trail[i].at(toVec3(path.points[Math.min(i, path.points.length - 1)]));

    // Aim line: spaced dots from the hand's end to the partner's chest.
    const aim = path.aim;
    for (let i = 0; i < AIM_DOTS; i++) {
      this.aim[i].visible = !!aim;
      if (aim) {
        const t = (i + 0.5) / AIM_DOTS;
        this.aim[i].at(toVec3(aim.from).add(toVec3(aim.to).sub(toVec3(aim.from)).uniformScale(t)));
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
    this.comet.visible = playing && !this.reduceMotion;
    if (playing && !this.reduceMotion) {
      const u = (this.elapsed % loopS) / loopS;
      const f = u * (path.points.length - 1);
      const i0 = Math.floor(f);
      const i1 = Math.min(i0 + 1, path.points.length - 1);
      this.comet.at(vec3.lerp(toVec3(path.points[i0]), toVec3(path.points[i1]), f - i0));
    }

    // Bright while playing (or drawing in, with reduce motion), faint trail at rest.
    const reveal = this.reduceMotion && playing ? Math.min(1, this.elapsed / loopS) : 1;
    for (let i = 0; i < TRAIL_DOTS; i++) {
      this.trail[i].visible = i / (TRAIL_DOTS - 1) <= reveal;
      this.trail[i].color(withAlpha(MINT, playing ? 1 : 0.7));
    }
    this.glow.color(withAlpha(MINT, playing ? 1 : 0.7));
  }
}
