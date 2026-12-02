/**
 * "Liquid Light" look for Closer, plus small factories for the pieces every
 * view needs: rim-lit panels, world-space labels, glow dots and UIKit buttons.
 *
 * Additive display: black is transparent, so fills stay very dim (5–10 %)
 * and meaning is carried by light rims and light text. Colour is never the
 * only cue: every wearer/partner element also carries a word or icon.
 */

import { Button } from "UIKit.lspkg/Scripts/Components/Button/Button";
import { addContentToElement } from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory";
import { ElementContent } from "UIKit.lspkg/Scripts/Components/Content/ElementContent";
import { RoundedRectangle } from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle";
import { createChildSceneObjectWithParentLayer } from "UIKit.lspkg/Scripts/Utility/SceneUtilities";
import { setTextRect } from "UIKit.lspkg/Scripts/Utility/UIKitUtilities";

// ───────────── palette (brief: "Look") ─────────────
export const TEXT = new vec4(0.961, 0.969, 0.98, 1); // #F5F7FA
export const MINT = new vec4(0.369, 0.949, 0.839, 1); // wearer #5EF2D6
export const AMBER = new vec4(1.0, 0.769, 0.42, 1); // partner #FFC46B
export const AMBER_WARN = new vec4(1.0, 0.68, 0.2, 1); // UNREVIEWED badge
export const COOL_FILL = new vec4(0.45, 0.62, 0.75, 0.08); // 5–10 % cool fill
export const DIM = new vec4(0.6, 0.66, 0.72, 1);

/** Font units per cm of cap height for world-space Text (measured in preview; see BUILD_STORY). */
export let TEXT_UNITS_PER_CM = 35.2; // measured: size 100 → "H" cap 2.842 cm (preview, 2 Dec)
export function setTextCalibration(unitsPerCm: number): void {
  TEXT_UNITS_PER_CM = unitsPerCm;
}

export function withAlpha(c: vec4, a: number): vec4 {
  return new vec4(c.x, c.y, c.z, a);
}

/**
 * The Specs display (and its preview) is additive: a fill adds its RGB to the
 * world, so "10 % amber" must be dim RGB, not just low alpha. Premultiply.
 */
export function additive(c: vec4): vec4 {
  return new vec4(c.x * c.w, c.y * c.w, c.z * c.w, c.w);
}

export function child(parent: SceneObject, name: string): SceneObject {
  return createChildSceneObjectWithParentLayer(name, parent);
}

/** Depth-first search below `root` by exact name. Returns null when missing (callers fail closed). */
export function findDeep(root: SceneObject, name: string): SceneObject | null {
  const n = root.getChildrenCount();
  for (let i = 0; i < n; i++) {
    const c = root.getChild(i);
    if (c.name === name) return c;
    const hit = findDeep(c, name);
    if (hit) return hit;
  }
  return null;
}

export function setLocal(obj: SceneObject, x: number, y: number, z: number): void {
  obj.getTransform().setLocalPosition(new vec3(x, y, z));
}

// ───────────── panels ─────────────

export interface PanelOpts {
  rim?: vec4;
  fill?: vec4;
  radius?: number;
  rimCm?: number;
}

/** A rim-lit Liquid Light surface: very dim fill, 1.5 mm luminous rim. */
export function panel(parent: SceneObject, name: string, w: number, h: number, opts: PanelOpts = {}): RoundedRectangle {
  const obj = child(parent, name);
  const rr = obj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
  rr.size = new vec2(w, h);
  rr.cornerRadius = opts.radius !== undefined ? opts.radius : Math.min(1.2, Math.min(w, h) * 0.3);
  rr.backgroundColor = additive(opts.fill || COOL_FILL);
  rr.border = true;
  rr.borderSize = opts.rimCm !== undefined ? opts.rimCm : 0.15;
  rr.borderColor = additive(opts.rim || withAlpha(TEXT, 0.85));
  const fill = opts.fill || COOL_FILL;
  PANELS.push({ rr, fill });
  if (fillGain !== 1) rr.backgroundColor = additive(withAlpha(fill, Math.min(1, fill.w * fillGain)));
  return rr;
}

/** A filled glow disc (start glow, comet, trail dots, ring segments). Faces +Z of its object. */
export function disc(parent: SceneObject, name: string, diameter: number, color: vec4): RoundedRectangle {
  const obj = child(parent, name);
  const rr = obj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
  rr.size = new vec2(diameter, diameter);
  rr.cornerRadius = diameter / 2;
  rr.backgroundColor = additive(color);
  rr.border = false;
  return rr;
}

// ───────────── text ─────────────

export interface LabelOpts {
  color?: vec4;
  align?: "left" | "center" | "right";
  /** Box the text wraps inside, cm. */
  boxW?: number;
  boxH?: number;
  wrap?: boolean;
}

/** World-space label. `capCm` is the cap height in centimetres. */
export function label(parent: SceneObject, name: string, text: string, capCm: number, opts: LabelOpts = {}): Text {
  const obj = child(parent, name);
  const t = obj.createComponent("Component.Text") as Text;
  t.size = Math.max(1, Math.round(capCm * TEXT_UNITS_PER_CM));
  t.text = text;
  t.textFill.color = opts.color || TEXT;
  t.depthTest = true;
  const align = opts.align || "center";
  t.horizontalAlignment =
    align === "left" ? HorizontalAlignment.Left : align === "right" ? HorizontalAlignment.Right : HorizontalAlignment.Center;
  t.verticalAlignment = VerticalAlignment.Center;
  t.horizontalOverflow = opts.wrap ? HorizontalOverflow.Wrap : HorizontalOverflow.Overflow;
  t.verticalOverflow = VerticalOverflow.Overflow;
  setTextRect(t, obj, opts.boxW || 20, opts.boxH || capCm * 2.2);
  LABELS.push({ t, base: t.size });
  if (textScale !== 1) t.size = Math.round(t.size * textScale);
  return t;
}

const LABELS: { t: Text; base: number }[] = [];
let textScale = 1;

/** Settings → Text S/M/L. Scales every label made with label(). */
export function setTextScale(scale: number): void {
  textScale = scale;
  for (const l of LABELS) if (!isNull(l.t)) l.t.size = Math.round(l.base * scale);
}

const PANELS: { rr: RoundedRectangle; fill: vec4 }[] = [];
let fillGain = 1;

/** Settings → Contrast Dim/Bright. Scales panel fill alpha (rims and text stay bright). */
export function setFillGain(gain: number): void {
  fillGain = gain;
  for (const p of PANELS) if (!isNull(p.rr)) p.rr.backgroundColor = additive(withAlpha(p.fill, Math.min(1, p.fill.w * gain)));
}

export function setColor(t: Text, c: vec4): void {
  t.textFill.color = c;
}

// ───────────── buttons ─────────────

export type ButtonStyle = "Primary" | "Secondary" | "Ghost" | "Prism" | "PrismGhost";

/**
 * A pinchable UIKit Button on its own child object named `name` (LEAF finds it
 * by that name). Hover highlight comes from UIKit's state machine.
 */
export function button(
  parent: SceneObject,
  name: string,
  text: string,
  w: number,
  h: number,
  onTap: () => void,
  style: ButtonStyle = "Secondary",
  textSize = 40,
): Button {
  const obj = child(parent, name);
  const b = obj.createComponent(Button.getTypeName()) as Button;
  b.setVariant({ theme: "System3", shape: "Rectangle", style });
  b.size = new vec3(w, h, 1);
  b.initialize();
  const content = addContentToElement(obj, { text, textSize });
  CONTENT.set(b, content);
  b.onTriggerUp.add(() => onTap());
  return b;
}

const CONTENT = new Map<Button, ElementContent>();

/** Replace a UIKit button's label text. */
export function setButtonText(b: Button, text: string): void {
  const c = CONTENT.get(b);
  if (c && c.text !== text) c.text = text;
}

// ───────────── layout ─────────────

/**
 * Stacks the enabled children of `host` in a column (or row), centred on the
 * host, using each child's declared size. Disabled children take no space.
 */
export function stack(host: SceneObject, items: { obj: SceneObject; w: number; h: number }[], dir: "column" | "row", gap: number): void {
  const live = items.filter((i) => i.obj.enabled);
  let total = 0;
  for (const i of live) total += dir === "column" ? i.h : i.w;
  total += gap * Math.max(0, live.length - 1);
  let cursor = total / 2;
  for (const i of live) {
    const extent = dir === "column" ? i.h : i.w;
    const mid = cursor - extent / 2;
    if (dir === "column") setLocal(i.obj, 0, mid, 0);
    else setLocal(i.obj, -mid, 0, 0);
    cursor -= extent + gap;
  }
}

/** Grid of `cols` columns, row-major, centred on the host. Disabled children take no space. */
export function grid(items: { obj: SceneObject; w: number; h: number }[], cols: number, gapX: number, gapY: number): void {
  const live = items.filter((i) => i.obj.enabled);
  if (live.length === 0) return;
  const cw = Math.max(...live.map((i) => i.w));
  const ch = Math.max(...live.map((i) => i.h));
  const rows = Math.ceil(live.length / cols);
  const usedCols = Math.min(cols, live.length);
  const totalW = usedCols * cw + (usedCols - 1) * gapX;
  const totalH = rows * ch + (rows - 1) * gapY;
  live.forEach((i, k) => {
    const r = Math.floor(k / cols);
    const c = k % cols;
    setLocal(i.obj, -totalW / 2 + cw / 2 + c * (cw + gapX), totalH / 2 - ch / 2 - r * (ch + gapY), 0);
  });
}
