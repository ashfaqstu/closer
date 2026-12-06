/**
 * Sign checker: practise fingerspelling with your own hand, seen from your own
 * eyes (a phone camera worn on the forehead, streamed into Lens Studio as a
 * webcam; later the Specs cameras).
 *
 * - 3D hand tracking gives the joints of one hand.
 * - The tested core (CloserCore/handshape) says which handshape it is and what
 *   to fix. This component only draws; it never decides.
 * - A dot follows your pinch point. Pinch over a glass button to press it.
 *
 * Words: R-A-F-I, then M-A-Y-A (the names from the introduction demo).
 */

import {
  CoachState,
  FINGER_NAMES,
  HandFeatures,
  handFeatures,
  HandJoints,
  P3,
  PinchDetector,
  recognizeLetter,
  SignCoach,
} from "../CloserCore/handshape";
import { RoundedRectangle } from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle";
import { additive, child, label, setLocal, withAlpha, MINT, AMBER, TEXT } from "../Closer/Look";
import { glass, Glass } from "./Glass";

const WORDS = ["RAFI", "MAYA"];
/** Line-art reference for each letter (front view, as the other person sees your hand). */
const HAND_TEX: Record<string, Texture> = {
  A: requireAsset("../../SignCheck/Handshapes/Hand_A_247x256.png") as Texture,
  B: requireAsset("../../SignCheck/Handshapes/Hand_B_247x256.png") as Texture,
  F: requireAsset("../../SignCheck/Handshapes/Hand_F_247x256.png") as Texture,
  I: requireAsset("../../SignCheck/Handshapes/Hand_I_247x256.png") as Texture,
  L: requireAsset("../../SignCheck/Handshapes/Hand_L_247x256.png") as Texture,
  M: requireAsset("../../SignCheck/Handshapes/Hand_M_247x256.png") as Texture,
  R: requireAsset("../../SignCheck/Handshapes/Hand_R_247x256.png") as Texture,
  U: requireAsset("../../SignCheck/Handshapes/Hand_U_247x256.png") as Texture,
  V: requireAsset("../../SignCheck/Handshapes/Hand_V_247x256.png") as Texture,
  W: requireAsset("../../SignCheck/Handshapes/Hand_W_247x256.png") as Texture,
  Y: requireAsset("../../SignCheck/Handshapes/Hand_Y_247x256.png") as Texture,
};
const SMOOTH = 0.45; // share of the new joint position used each frame
const DESIGN_W = 24; // HUD is laid out 24 cm wide, then scaled to fit the camera's view
const JOINT_NAMES: Record<keyof HandJoints, string[]> = {
  wrist: ["wrist"],
  thumb: ["thumb-0", "thumb-1", "thumb-2", "thumb-3"],
  index: ["index-0", "index-1", "index-2", "index-3"],
  middle: ["mid-0", "mid-1", "mid-2", "mid-3"],
  ring: ["ring-0", "ring-1", "ring-2", "ring-3"],
  pinky: ["pinky-0", "pinky-1", "pinky-2", "pinky-3"],
};
const PART_LABEL: Record<string, string> = { Index: "Index", Middle: "Middle", Ring: "Ring", Little: "Little", Thumb: "Thumb" };
const RED = new vec4(1, 0.45, 0.45, 1);
const GREY = new vec4(0.75, 0.8, 0.85, 1);

interface HudButton {
  name: string;
  g: Glass;
  text: Text;
  x: number;
  y: number;
  w: number;
  h: number;
  onPress: () => void;
  flash: number;
}

@component
export class SignCheckController extends BaseScriptComponent {
  @input
  camera: Camera;

  /** Right-hand 3D tracker. */
  @input
  handTracker: ObjectTracking3D;

  /** Left-hand 3D tracker (optional). Whichever hand is tracked is used, right first. */
  @input
  @allowUndefined
  handTrackerLeft: ObjectTracking3D;

  @input
  hudDistance: number = 45;

  @input
  @allowUndefined
  matchSound: AudioTrackAsset;

  @input
  @allowUndefined
  doneSound: AudioTrackAsset;

  /** Latest state, for tests and logs. */
  static instance: SignCheckController | null = null;
  state: CoachState | null = null;
  features: HandFeatures | null = null;
  seen: string | null = null;

  private smooth: Record<string, P3> = {};
  private trackers: { t: ObjectTracking3D; joints: Record<string, SceneObject>; side: string }[] = [];
  /** Which hand is being read: "right", "left" or "". */
  hand = "";
  private coach = new SignCoach(600, 200);
  private pinch = new PinchDetector();
  private wordIndex = 0;

  private hud: SceneObject;
  private scale = 1;
  private halfH = 20;
  private cursor: SceneObject;
  private cursorRing: RoundedRectangle;
  private cursorDot: RoundedRectangle;
  private buttons: HudButton[] = [];
  private audio: AudioComponent | null = null;

  // card pieces
  private bigLetter: Text;
  private howText: Text;
  private tipText: Text;
  private seeText: Text;
  private wordLetters: Text[] = [];
  private checkTexts: Text[] = [];
  private holdBar: RoundedRectangle;
  private holdBarObj: SceneObject;
  private refImage: RoundedRectangle;
  private refImageObj: SceneObject;
  private refLetter: Text;
  private refShown = "";
  private celebrate = 0;
  private doneLogged = false;

  onAwake(): void {
    SignCheckController.instance = this;
    const add = (t: ObjectTracking3D, side: string) => {
      if (!t) return;
      const joints: Record<string, SceneObject> = {};
      for (const k of Object.keys(JOINT_NAMES) as (keyof HandJoints)[]) {
        for (const n of JOINT_NAMES[k]) joints[n] = t.createAttachmentPoint(n);
      }
      this.trackers.push({ t, joints, side });
    };
    add(this.handTracker, "right");
    add(this.handTrackerLeft, "left");
    this.buildHud();
    if (this.matchSound || this.doneSound) {
      this.audio = this.getSceneObject().createComponent("Component.AudioComponent") as AudioComponent;
    }
    this.state = this.coach.start(WORDS[this.wordIndex]);
    this.render();
    this.createEvent("UpdateEvent").bind(() => this.tick());
    print(`[SignCheck] ready · word ${WORDS[this.wordIndex]}`);
  }

  // ───────── per frame ─────────

  private tick(): void {
    const dtMs = getDeltaTime() * 1000;
    const h = this.readHand();
    this.features = h ? handFeatures(h) : null;
    this.seen = this.features ? recognizeLetter(this.features) : null;
    this.logShape();

    const prevIndex = this.state ? this.state.index : 0;
    this.state = this.coach.update(this.features, dtMs);
    if (this.state.justMatched) {
      const got = this.state.word[prevIndex];
      print(`[SignCheck] ✓ ${got} (${this.state.word})`);
      this.celebrate = 0.6;
      this.play(this.state.done ? this.doneSound : this.matchSound);
    }
    if (this.state.done && !this.doneLogged) {
      this.doneLogged = true;
      print(`[SignCheck] word done: ${this.state.word}`);
    }

    // Pinch cursor and buttons.
    const p = this.pinch.update(this.features);
    const cur = h ? this.cursorLocal(h) : null;
    this.cursor.enabled = !!cur;
    let hover: HudButton | null = null;
    if (cur) {
      setLocal(this.cursor, cur.x, cur.y, 0.3);
      hover = this.buttons.find((b) => Math.abs(cur.x - b.x) <= b.w / 2 && Math.abs(cur.y - b.y) <= b.h / 2) || null;
      this.cursorRing.borderColor = additive(p.down ? MINT : withAlpha(TEXT, 0.9));
      this.cursorDot.backgroundColor = additive(p.down ? MINT : withAlpha(TEXT, 0.5));
      const s = p.down ? 0.7 : 1;
      this.cursor.getTransform().setLocalScale(new vec3(s, s, s));
    }
    if (p.pressed) {
      if (hover) {
        print(`[SignCheck] pinch → ${hover.name}`);
        hover.flash = 0.35;
        hover.onPress();
      } else print("[SignCheck] pinch (not on a button)");
    }
    for (const b of this.buttons) {
      b.flash = Math.max(0, b.flash - dtMs / 1000);
      if (b.flash > 0) b.g.setGlow(withAlpha(MINT, 0.55));
      else if (b === hover) b.g.setGlow(withAlpha(TEXT, 0.18));
      else b.g.setGlow(null);
    }

    this.celebrate = Math.max(0, this.celebrate - dtMs / 1000);
    this.render();
  }

  private readHand(): HandJoints | null {
    const tr = this.trackers.find((x) => x.t.isTracking());
    const was = this.hand;
    this.hand = tr ? tr.side : "";
    if (this.hand !== was) print(`[SignCheck] hand: ${this.hand || "none"}`);
    if (!tr) {
      this.smooth = {};
      return null;
    }
    if (this.hand !== was) this.smooth = {};
    const out: Partial<HandJoints> = {};
    for (const k of Object.keys(JOINT_NAMES) as (keyof HandJoints)[]) {
      const pts: P3[] = [];
      for (const n of JOINT_NAMES[k]) {
        const w = tr.joints[n].getTransform().getWorldPosition();
        // Light smoothing: webcam joints jitter ~0.1 in extension frame to frame.
        const prev = this.smooth[n];
        const p = prev
          ? { x: prev.x + (w.x - prev.x) * SMOOTH, y: prev.y + (w.y - prev.y) * SMOOTH, z: prev.z + (w.z - prev.z) * SMOOTH }
          : { x: w.x, y: w.y, z: w.z };
        this.smooth[n] = p;
        pts.push(p);
      }
      (out as Record<string, unknown>)[k] = k === "wrist" ? pts[0] : pts;
    }
    const h = out as HandJoints;
    // Joints collapsed onto one point = no real pose this frame (would read as a fist).
    const d = (p: P3, q: P3) => Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2);
    if (d(h.index[0], h.pinky[0]) < 0.3 || d(h.wrist, h.middle[3]) < 0.5) return null;
    return h;
  }

  private lastShape = "";
  /** Logs when the read shape changes (for tuning thresholds against real tracking). */
  private logShape(): void {
    const f = this.features;
    if (!f) {
      if (this.lastShape !== "none") print("[SignCheck] see: no hand");
      this.lastShape = "none";
      return;
    }
    const st = FINGER_NAMES.map((n) => (f.state[n] === "extended" ? "U" : f.state[n] === "curled" ? "d" : "~")).join("");
    const th = f.thumb.out ? "out" : f.thumb.touchIndex ? "touch" : f.thumb.under ? "under" : f.thumb.side ? "side" : "across";
    const key = `${this.seen || "?"}|${st}|${th}`;
    if (key === this.lastShape) return;
    this.lastShape = key;
    const e = FINGER_NAMES.map((n) => f.ext[n].toFixed(2)).join(",");
    print(
      `[SignCheck] see: ${this.seen || "?"} · fingers ${st} (${e}) · thumb ${th} along ${f.thumb.along.toFixed(2)} reach ${f.thumb.reach.toFixed(2)} · ` +
        `i-m ${f.indexMiddleDeg.toFixed(0)}° crossed ${f.crossed} · pinch ${f.pinchGap.toFixed(2)}`,
    );
  }

  /** Pinch point (between thumb tip and index tip), projected onto the HUD plane, in HUD units. */
  private cursorLocal(h: HandJoints): vec2 | null {
    const a = h.thumb[3], b = h.index[3];
    const mid = new vec3((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    const screen = this.camera.worldSpaceToScreenSpace(mid);
    const onPlane = this.camera.screenSpaceToWorldSpace(screen, this.hudDistance);
    const local = this.hud.getTransform().getInvertedWorldTransform().multiplyPoint(onPlane);
    return new vec2(local.x, local.y);
  }

  private play(track: AudioTrackAsset | undefined): void {
    if (!this.audio || !track) return;
    this.audio.audioTrack = track;
    this.audio.play(1);
  }

  // ───────── actions ─────────

  private again(): void {
    this.doneLogged = false;
    this.state = this.coach.start(WORDS[this.wordIndex]);
  }

  private skip(): void {
    this.state = this.coach.skip();
  }

  private nextWord(): void {
    this.wordIndex = (this.wordIndex + 1) % WORDS.length;
    this.again();
    print(`[SignCheck] word ${WORDS[this.wordIndex]}`);
  }

  /** Test hook: press a HUD button by name, as a pinch would. */
  press(name: string): boolean {
    const b = this.buttons.find((x) => x.name === name);
    if (!b) return false;
    b.flash = 0.35;
    b.onPress();
    return true;
  }

  // ───────── HUD ─────────

  private buildHud(): void {
    const cam = this.camera.getSceneObject();
    this.hud = child(cam, "SignCheckHUD");
    setLocal(this.hud, 0, 0, -this.hudDistance);

    // Fit a 24 cm-wide layout into whatever the camera sees at this distance.
    const halfH = this.hudDistance * Math.tan(this.camera.fov / 2);
    const halfW = halfH * this.camera.aspect;
    this.scale = Math.min(1.4, (2 * halfW * 0.94) / DESIGN_W);
    this.halfH = halfH / this.scale;
    this.hud.getTransform().setLocalScale(new vec3(this.scale, this.scale, this.scale));
    print(`[SignCheck] view ${(2 * halfW).toFixed(1)} × ${(2 * halfH).toFixed(1)} cm at ${this.hudDistance} cm · HUD scale ${this.scale.toFixed(2)}`);

    // Coach card at the top.
    const cardW = 23, cardH = 12.5;
    const cardY = this.halfH - cardH / 2 - 0.8;
    const card = glass(this.hud, "CoachCard", cardW, cardH, { radius: 1.6 });
    setLocal(card.obj, 0, cardY, 0);
    const L = (name: string, text: string, cap: number, x: number, y: number, opts = {}) => {
      const t = label(card.obj, name, text, cap, opts);
      setLocal(t.getSceneObject(), x, y, 0.1);
      return t;
    };
    L("CardCaption", "SIGN THIS LETTER", 0.42, -6.2, cardH / 2 - 1.1, { color: withAlpha(TEXT, 0.7), align: "left", boxW: 8 });
    this.bigLetter = L("BigLetter", "R", 3.4, -8.3, 0.9, { color: TEXT });
    for (let i = 0; i < 6; i++) this.wordLetters.push(L("WordLetter" + i, "", 0.75, 1.2 + i * 1.6, cardH / 2 - 1.25, {}));
    this.howText = L("HowText", "", 0.5, 3.2, 1.6, { align: "left", boxW: 13, boxH: 3.2, wrap: true, color: withAlpha(TEXT, 0.92) });
    // Live checks: Index ✓ Middle ✗ …
    for (let i = 0; i < 5; i++) this.checkTexts.push(L("Check" + i, "", 0.45, -9 + i * 4.5, -2.6, { align: "center", boxW: 4.4 }));
    this.tipText = L("TipText", "", 0.62, 0, -4.3, { boxW: 21, color: AMBER });

    // Hold bar under the big letter.
    const track = child(card.obj, "HoldTrack");
    setLocal(track, -8.3, -1.3, 0.05);
    const tr = track.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
    tr.size = new vec2(4, 0.35);
    tr.cornerRadius = 0.175;
    tr.backgroundColor = additive(withAlpha(TEXT, 0.18));
    this.holdBarObj = child(card.obj, "HoldBar");
    this.holdBar = this.holdBarObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
    this.holdBar.size = new vec2(4, 0.35);
    this.holdBar.cornerRadius = 0.175;
    this.holdBar.backgroundColor = additive(MINT);

    // What the camera sees, just under the card.
    const seeG = glass(this.hud, "SeePill", 11, 1.8, { radius: 0.9, shadow: false });
    setLocal(seeG.obj, 5.5, cardY - cardH / 2 - 1.5, 0);

    // Reference card on the left: a picture of the target handshape.
    const refW = 8.4, refH = 10.6;
    const ref = glass(this.hud, "HandRefCard", refW, refH, { radius: 1.2 });
    setLocal(ref.obj, -DESIGN_W / 2 + refW / 2 + 0.3, cardY - cardH / 2 - 1.2 - refH / 2, 0);
    const refCap = label(ref.obj, "HandRefCaption", "LOOKS LIKE", 0.38, { color: withAlpha(TEXT, 0.7), boxW: 8 });
    setLocal(refCap.getSceneObject(), 0, refH / 2 - 0.8, 0.1);
    this.refLetter = label(ref.obj, "HandRefLetter", "R", 0.9, { color: TEXT, boxW: 3 });
    setLocal(this.refLetter.getSceneObject(), -refW / 2 + 1.1, refH / 2 - 1.0, 0.1);
    this.refImageObj = child(ref.obj, "HandRefImage");
    setLocal(this.refImageObj, 0, -0.3, 0.08);
    this.refImage = this.refImageObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
    this.refImage.size = new vec2(7.3, 7.56);
    this.refImage.cornerRadius = 0.6;
    this.refImage.useTexture = true;
    this.refImage.textureMode = "Stretch";
    this.refImage.border = false;
    const refNote = label(ref.obj, "HandRefNote", "as the other person sees it", 0.3, { color: withAlpha(TEXT, 0.6), boxW: 8 });
    setLocal(refNote.getSceneObject(), 0, -refH / 2 + 0.6, 0.1);
    this.seeText = label(seeG.obj, "SeeText", "", 0.55, { boxW: 10.5 });
    setLocal(this.seeText.getSceneObject(), 0, 0, 0.1);

    // Buttons along the bottom of the view.
    const by = -this.halfH + 2.6;
    this.addButton("AgainButton", "↺ Again", -7.6, by, 6.6, 2.8, () => this.again());
    this.addButton("SkipButton", "Skip ▶", 0, by, 6.6, 2.8, () => this.skip());
    this.addButton("WordButton", "Next word", 7.6, by, 6.6, 2.8, () => this.nextWord());

    // Pinch cursor.
    this.cursor = child(this.hud, "PinchCursor");
    const ringObj = child(this.cursor, "CursorRing");
    this.cursorRing = ringObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
    this.cursorRing.size = new vec2(1.3, 1.3);
    this.cursorRing.cornerRadius = 0.65;
    this.cursorRing.backgroundColor = additive(withAlpha(TEXT, 0.08));
    this.cursorRing.border = true;
    this.cursorRing.borderSize = 0.14;
    this.cursorRing.borderColor = additive(TEXT);
    const dotObj = child(this.cursor, "CursorDot");
    setLocal(dotObj, 0, 0, 0.02);
    this.cursorDot = dotObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
    this.cursorDot.size = new vec2(0.4, 0.4);
    this.cursorDot.cornerRadius = 0.2;
    this.cursorDot.backgroundColor = additive(withAlpha(TEXT, 0.5));
    this.cursor.enabled = false;
  }

  private addButton(name: string, text: string, x: number, y: number, w: number, h: number, onPress: () => void): void {
    const g = glass(this.hud, name, w, h, { radius: h / 2 });
    setLocal(g.obj, x, y, 0);
    const t = label(g.obj, name + "Label", text, 0.62, { boxW: w - 0.6 });
    setLocal(t.getSceneObject(), 0, 0, 0.1);
    this.buttons.push({ name, g, text: t, x, y, w, h, onPress, flash: 0 });
  }

  private render(): void {
    const s = this.state;
    if (!s) return;
    // Word progress: done letters mint, current white, rest grey.
    for (let i = 0; i < this.wordLetters.length; i++) {
      const t = this.wordLetters[i];
      const ch = s.word[i] || "";
      t.text = ch;
      t.textFill.color = i < s.index ? MINT : i === s.index ? TEXT : withAlpha(GREY, 0.55);
    }
    const wordBtn = this.buttons.find((b) => b.name === "WordButton");
    if (wordBtn) wordBtn.text.text = `Word: ${WORDS[(this.wordIndex + 1) % WORDS.length]}`;

    if (s.done) {
      this.bigLetter.text = "✓";
      this.bigLetter.textFill.color = MINT;
      this.howText.text = `You spelled ${s.word}! Pinch "Word: ${WORDS[(this.wordIndex + 1) % WORDS.length]}" for the next name, or "Again".`;
      this.tipText.text = "Well done";
      this.tipText.textFill.color = MINT;
      for (const c of this.checkTexts) c.text = "";
      this.holdBarObj.enabled = false;
    } else {
      this.bigLetter.text = s.target;
      this.bigLetter.textFill.color = this.celebrate > 0 ? MINT : TEXT;
      this.howText.text = s.how || `No checker for ${s.target} yet.`;
      const checks = s.result ? s.result.checks : [];
      for (let i = 0; i < this.checkTexts.length; i++) {
        const c = checks[i];
        const t = this.checkTexts[i];
        if (!c || !s.handSeen) {
          t.text = c ? `${PART_LABEL[c.part] || c.part} ·` : "";
          t.textFill.color = withAlpha(GREY, 0.6);
        } else {
          t.text = `${PART_LABEL[c.part] || c.part} ${c.ok ? "✓" : "✗"}`;
          t.textFill.color = c.ok ? MINT : RED;
        }
      }
      this.tipText.text = this.celebrate > 0 ? "✓ Nice!" : s.tip;
      this.tipText.textFill.color = this.celebrate > 0 || (s.result && s.result.ok) ? MINT : AMBER;
      this.holdBarObj.enabled = s.hold > 0;
      const w = Math.max(0.35, 4 * s.hold);
      this.holdBar.size = new vec2(w, 0.35);
      setLocal(this.holdBarObj, -8.3 - 2 + w / 2, -1.3, 0.08);
    }

    const refKey = s.done ? "" : s.target;
    if (refKey !== this.refShown) {
      this.refShown = refKey;
      const tex = HAND_TEX[refKey];
      this.refImageObj.enabled = !!tex;
      if (tex) this.refImage.texture = tex;
      this.refLetter.text = refKey || "✓";
    }

    if (!this.features) this.seeText.text = "No hand yet · hold it up in front of you";
    else if (this.seen) this.seeText.text = `I see: ${this.seen}`;
    else {
      const up = FINGER_NAMES.filter((f) => this.features!.state[f] === "extended").length;
      this.seeText.text = `I see a hand · ${up} finger${up === 1 ? "" : "s"} up`;
    }
  }
}
