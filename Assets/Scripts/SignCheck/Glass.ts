/**
 * "Liquid glass" surfaces for the sign checker HUD.
 *
 * A smoky translucent body with a diagonal sheen, a rim that is bright at the
 * top-left and fades toward the bottom-right, a thin specular streak near the
 * top edge, and a soft shadow underneath. (Real background blur needs a screen
 * texture shader; this is the look without it.)
 */

import { RoundedRectangle } from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle";
import { additive, child, setLocal } from "../Closer/Look";

export interface GlassOpts {
  radius?: number;
  /** Body tint (RGB) and strength (alpha). */
  tint?: vec4;
  /** Rim width, cm. */
  rim?: number;
  shadow?: boolean;
  /**
   * Minimal look only (see MINIMAL): "clear" = nothing drawn, text floats on the world (default);
   * "button" = faint fill + thin outline, so it reads as pressable; "backdrop" = soft dark fill, no rim, for long text.
   */
  style?: "clear" | "button" | "backdrop";
}

/** Minimal HUD: no glass panels, text and pictures float on the world. Set false for the old liquid-glass look. */
export const MINIMAL = true;

export interface Glass {
  obj: SceneObject;
  body: RoundedRectangle;
  w: number;
  h: number;
  /** Highlight (hover/press) on top of the body. */
  setGlow(c: vec4 | null): void;
}

const c4 = (r: number, g: number, b: number, a: number) => additive(new vec4(r, g, b, a));

export function glass(parent: SceneObject, name: string, w: number, h: number, opts: GlassOpts = {}): Glass {
  const obj = child(parent, name);
  const radius = opts.radius !== undefined ? opts.radius : Math.min(h / 2, 1.6);
  const tint = opts.tint || new vec4(0.1, 0.12, 0.15, 0.42);

  if (MINIMAL) return minimalGlass(obj, name, w, h, radius, opts.style || "clear");

  // No drop shadow by default: it darkened the view behind the panels.
  if (opts.shadow === true) {
    const sh = child(obj, name + "_Shadow");
    setLocal(sh, 0.15, -0.3, -0.08);
    const s = sh.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
    s.size = new vec2(w + 0.5, h + 0.5);
    s.cornerRadius = radius + 0.25;
    s.gradient = true;
    s.setBackgroundGradient({
      type: "Rectangle",
      stop0: { enabled: true, color: c4(0, 0, 0, 0.35), percent: 0 },
      stop1: { enabled: true, color: c4(0, 0, 0, 0.0), percent: 1 },
      stop2: { enabled: false },
      stop3: { enabled: false },
      stop4: { enabled: false },
    });
    s.border = false;
  }

  const bodyObj = child(obj, name + "_Body");
  const body = bodyObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
  body.size = new vec2(w, h);
  body.cornerRadius = radius;
  body.gradient = true;
  body.setBackgroundGradient({
    type: "Linear",
    start: new vec2(-1.1, 1.1),
    end: new vec2(1.1, -1.1),
    stop0: { enabled: true, color: c4(tint.x + 0.14, tint.y + 0.15, tint.z + 0.17, tint.w * 0.9), percent: 0 }, // soft sheen, stays dark
    stop1: { enabled: true, color: c4(tint.x, tint.y, tint.z, tint.w), percent: 0.45 },
    stop2: { enabled: true, color: c4(tint.x + 0.05, tint.y + 0.06, tint.z + 0.07, tint.w * 1.05), percent: 1 },
    stop3: { enabled: false },
    stop4: { enabled: false },
  });
  body.border = true;
  body.borderSize = opts.rim !== undefined ? opts.rim : 0.12;
  body.borderType = "Gradient";
  body.setBorderGradient({
    type: "Linear",
    start: new vec2(-1, 1),
    end: new vec2(1, -1),
    stop0: { enabled: true, color: c4(1, 1, 1, 0.95), percent: 0 },
    stop1: { enabled: true, color: c4(1, 1, 1, 0.22), percent: 0.55 },
    stop2: { enabled: true, color: c4(1, 1, 1, 0.55), percent: 1 },
    stop3: { enabled: false },
    stop4: { enabled: false },
  });

  // Specular streak along the top edge.
  const specObj = child(obj, name + "_Spec");
  // A hairline just inside the top rim: it catches the light without sitting on any text.
  setLocal(specObj, -w * 0.1, h / 2 - 0.14, 0.02);
  const spec = specObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
  spec.size = new vec2(Math.max(0.5, w * 0.5 - h * 0.3), 0.06);
  spec.cornerRadius = 0.03;
  spec.gradient = true;
  spec.setBackgroundGradient({
    type: "Linear",
    start: new vec2(-1, 0),
    end: new vec2(1, 0),
    stop0: { enabled: true, color: c4(1, 1, 1, 0.0), percent: 0 },
    stop1: { enabled: true, color: c4(1, 1, 1, 0.32), percent: 0.35 },
    stop2: { enabled: true, color: c4(1, 1, 1, 0.0), percent: 1 },
    stop3: { enabled: false },
    stop4: { enabled: false },
  });
  spec.border = false;

  // Highlight layer for hover/press (hidden until used).
  const glowObj = child(obj, name + "_Glow");
  setLocal(glowObj, 0, 0, 0.01);
  const glow = glowObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
  glow.size = new vec2(w, h);
  glow.cornerRadius = radius;
  glow.border = false;
  glowObj.enabled = false;

  return {
    obj,
    body,
    w,
    h,
    setGlow(c: vec4 | null) {
      glowObj.enabled = !!c;
      if (c) glow.backgroundColor = additive(c);
    },
  };
}

/** The minimal surface: same shape and API as glass(), but clear, a thin-outlined button, or a soft backdrop. */
function minimalGlass(obj: SceneObject, name: string, w: number, h: number, radius: number, style: "clear" | "button" | "backdrop"): Glass {
  const bodyObj = child(obj, name + "_Body");
  const body = bodyObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
  body.size = new vec2(w, h);
  body.cornerRadius = radius;
  body.gradient = false;
  body.backgroundColor = c4(0, 0, 0, style === "button" ? 0.28 : style === "backdrop" ? 0.45 : 0);
  body.border = style === "button";
  if (style === "button") {
    body.borderSize = 0.06;
    body.borderColor = c4(1, 1, 1, 0.55);
  }
  if (style === "clear") body.enabled = false;

  const glowObj = child(obj, name + "_Glow");
  setLocal(glowObj, 0, 0, 0.01);
  const glow = glowObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
  glow.size = new vec2(w, h);
  glow.cornerRadius = radius;
  glow.border = false;
  glowObj.enabled = false;
  // Keep the glow the body's size when a button is resized.
  const sync = () => {
    glow.size = body.size;
  };

  return {
    obj,
    body,
    w,
    h,
    setGlow(c: vec4 | null) {
      glowObj.enabled = !!c;
      if (c) {
        sync();
        glow.backgroundColor = additive(c);
      }
    },
  };
}
