/**
 * CloserController — the one component that owns Closer's Conversation.
 *
 *   pinch (UIKit/InteractionKit) ─┐
 *   quick-phrase chips ───────────┼─► Conversation (tested core) ─► snapshot() ─► views
 *   asr(text, isFinal) hook ──────┤        (decides what is true and final)
 *   Scripted Partner clip ────────┘
 *
 * The UI never decides what is final. It renders snapshots; local state here is
 * presentation only (animation progress, a dismissed card, settings, which
 * demo step the guide is on).
 *
 * Layout: everything the wearer touches lives on ONE console in front of them
 * (55 cm, 21° below eye level, 30 × 18 cm, inside the Specs field of view):
 *
 *   ┌ STEP 3 OF 11 ─────────────────────────────────────────┐   ← guide (the Now pill)
 *   │ Your turn: pick what to say. Try "Thank you".          │
 *   │ [content: start · consent · phrase chips · sign card · │
 *   │  glyph tiles · partner-signs · settings]                │
 *   │ [action row: only the buttons that matter right now]    │
 *   └─────────────────────────────────────────────────────────┘
 *
 * The partner (120 cm), the letters under their chin and the thread (at their
 * side) sit above it, all in the default view. A glowing ring marks the button
 * to press next.
 *
 * Hosts are authored in Scene.scene under this object; this script finds them
 * by name (failing closed if one is missing), places them on the console and
 * attaches UIKit buttons to them.
 */

import { Button } from "UIKit.lspkg/Scripts/Components/Button/Button";
import { RoundedRectangle } from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle";
import { Conversation, ConversationMessage, Snapshot, CardView } from "../CloserCore/conversation";
import { PHRASE_BANK } from "../CloserCore/data/phraseBank";
import { MAYA_WITH_UNCLEAR } from "../CloserCore/data/partnerScripts";
import { HeadPose, Vec3 } from "../CloserCore/signPath";
import { SpellSequence } from "../CloserCore/fingerspell";
import { Command, Effect } from "../CloserCore/types";
import { DEBUG_DRIVE } from "./DebugDrive";
import {
  additive,
  AMBER,
  button,
  child,
  DIM,
  findDeep,
  grid,
  label,
  MINT,
  panel,
  setButtonText,
  setFillGain,
  setLocal,
  setTextScale,
  stack,
  TEXT,
  withAlpha,
} from "./Look";
import { PartnerClipPlayer } from "./PartnerClipPlayer";
import { SignPathView } from "./SignPathView";
import { buildPartnerStandIn, GlyphTilesView, LetterStripView, SignCardView, ThreadView } from "./Views";

/** Quick-phrase chips, in the brief's order. `my-name` is the "My name is…" chip. */
const QUICK_PHRASES: { id: string; text: string }[] = [
  { id: "hello", text: "Hello" },
  { id: "thank-you", text: "Thank you" },
  { id: "my-name", text: "My name is…" },
  { id: "please-repeat", text: "Please repeat" },
  { id: "slow-down", text: "Sign slowly" },
];

const HOSTS = [
  "BodyRig",
  "StartHost",
  "ConsentHost",
  "HandZone",
  "SignCardHost",
  "ParamChipsHost",
  "GotItHost",
  "PhraseHost",
  "LetterControlsHost",
  "ControlsHost",
  "SettingsHost",
  "GlyphHost",
  "PartnerRoot",
  "PartnerHead",
  "PartnerHand",
  "PartnerFigure",
  "LetterStripHost",
  "AskRepeatHost",
  "PartnerSignsHost",
  "ThreadHost",
  "NowPillHost",
  "SignPathHost",
] as const;
type HostName = (typeof HOSTS)[number];

type Item = { obj: SceneObject; w: number; h: number };

/** Console geometry (cm, console-local: x right, y up). */
const CONSOLE = { w: 31.5, h: 18, dist: 55, lowDeg: 21, midDeg: 13 };
const ROW_Y = -6.6; // action row
const BTN_W = 5.8;
const BTN_H = 4.2;
const TOTAL_STEPS = 11;

interface Guide {
  step: number; // 0 = no step number shown
  text: string;
  target: string | null; // button name to ring
  tone: "wearer" | "partner" | "neutral";
}

@component
export class CloserController extends BaseScriptComponent {
  @input
  @hint("The Specs camera (head pose for placement and the Sign Path).")
  camera: SceneObject;

  @input
  @hint("Sphere mesh for Sign Path dots (PathDotSphere).")
  pathDotMesh: RenderMesh;

  @input
  @hint("Unlit material for Sign Path dots (PathGlow); made additive at runtime.")
  pathDotMaterial: Material;

  @input
  @hint("Diameter of pathDotMesh at scale 1, cm.")
  pathDotMeshDiameter: number = 2;

  @input
  @hint("Badge results DEMO and allow UNREVIEWED cards (preview build).")
  demoMode: boolean = true;

  @input
  @hint("Reduce motion: letters fade in, no comet or highlight sweep. On by default (brief).")
  reduceMotionDefault: boolean = true;

  /** The live instance, for LEAF scenarios and the ASR hook. */
  static instance: CloserController | null = null;

  conversation: Conversation;
  partnerClip: PartnerClipPlayer;

  private hosts = {} as Record<HostName, SceneObject>;
  private ready = false;
  private snap: Snapshot | null = null;
  private dirty = true;

  // Views
  private card: SignCardView;
  private path: SignPathView;
  private strip: LetterStripView;
  private glyph: GlyphTilesView;
  private thread: ThreadView;
  private guideStep: Text;
  private guideText: Text;
  private guideFrame: RoundedRectangle;
  private watchHint: SceneObject;
  private hint: { root: SceneObject; frame: RoundedRectangle; target: string | null };

  // Controls
  private btns: { [name: string]: { b: Button; w: number; h: number } } = {};
  private phraseItems: Item[] = [];
  private controlItems: { [name: string]: Item } = {};
  private letterItems: Item[] = [];
  private turnBtn: Button;
  private settingsOpen = false;

  // Presentation-only state
  private shownCard: CardView | null = null;
  private dismissedCard: CardView | null = null;
  private lastEcho: SpellSequence | null = null;
  private glyphFor: "card" | "echo" | null = null;
  private echoDone = false;
  private lastConfirmedSeen: string | null = null;
  private fuse: { root: SceneObject; text: Text; from: vec3; to: vec3 | null; t: number } | null = null;
  private lastTurn = "wearer";
  private settings = { text: "M", contrast: "Dim", height: "Low", reduceMotion: true };
  private readonly earconLog: string[] = [];
  private earconPlayers: { [k: string]: { audio: AudioComponent; where: string } } = {};
  private debugQueue: { when: () => boolean; run: () => void }[] = [];
  /** Console distance (cm); Nearer / Farther buttons change it. */
  private hudDist = CONSOLE.dist;
  private feedback = { text: "", t: 0 };
  private partnerHandShape: SceneObject;
  private partnerSigningTag: SceneObject;
  private anchorsPlaced = false;

  onAwake(): void {
    CloserController.instance = this;
    this.settings.reduceMotion = this.reduceMotionDefault;
    this.conversation = new Conversation({ bank: PHRASE_BANK, demo: this.demoMode, autoTurn: true });
    this.partnerClip = new PartnerClipPlayer(this.conversation);
    this.conversation.on((m) => this.onMessage(m));
    this.createEvent("OnStartEvent").bind(() => this.onStart());
    this.createEvent("UpdateEvent").bind(() => this.onUpdate());
  }

  // ───────────────────────────── public hooks ─────────────────────────────

  /**
   * ASR hook. A real AsrModule adapter calls this with partial/final text;
   * in this build (not signed in) the quick-phrase chips and the DEMO
   * "Say: My name is Rafi" button call it instead.
   */
  asr(text: string, isFinal: boolean): void {
    this.conversation.asr(text, isFinal);
  }

  snapshot(): Snapshot {
    return this.conversation.snapshot();
  }

  /** World-space Sign Path of the current card (null when hidden). */
  currentPath() {
    return this.path ? this.path.path : null;
  }

  pathPhase(): string {
    return this.path ? this.path.phase : "hidden";
  }

  glyphLetters(): string {
    return this.glyph && this.glyph.playing ? this.glyph.stepLetters : "";
  }

  threadTexts(): string[] {
    return this.thread ? this.thread.texts() : [];
  }

  earcons(): string[] {
    return this.earconLog.slice();
  }

  /** The guide line currently shown (for tests). */
  guide(): string {
    return this.guideText ? this.guideText.text : "";
  }

  // ───────────────────────────── build ─────────────────────────────

  private onStart(): void {
    const root = this.getSceneObject();
    for (const name of HOSTS) {
      const h = findDeep(root, name);
      if (!h) {
        print(`[Closer] Missing scene host "${name}" under ${root.name}. Check Scene.scene.`);
        return; // fail closed
      }
      this.hosts[name] = h;
    }
    if (!this.camera) {
      print("[Closer] Camera input not set.");
      return;
    }
    if (!this.pathDotMesh || !this.pathDotMaterial) {
      print("[Closer] Sign Path mesh/material inputs not set.");
      return;
    }

    this.layoutScene();
    this.buildConsole();
    this.buildStartAndConsent();
    this.buildConsoleContent();
    this.buildPartnerZone();
    this.buildFuseChip();
    this.buildHint();
    this.buildHudControls();
    this.path = new SignPathView(this.hosts.SignPathHost, this.pathDotMesh, this.pathDotMaterial, this.pathDotMeshDiameter || 2);
    this.glyph = new GlyphTilesView(this.hosts.GlyphHost);
    this.thread = new ThreadView(this.hosts.ThreadHost);
    this.applySettings();
    this.buildEarcons();
    this.ready = true;
    this.dirty = true;
    this.queueDebugDrive();
    print("[Closer] ready · demo=" + this.demoMode + " · reduceMotion=" + this.settings.reduceMotion);
  }

  /** Put every host where it belongs. All in the default view of a standing wearer. */
  private layoutScene(): void {
    const H = this.hosts;
    const onConsole = (name: HostName, x: number, y: number, z: number) => {
      if (H[name].getParent() !== H.HandZone) H[name].setParent(H.HandZone);
      setLocal(H[name], x, y, z);
      H[name].getTransform().setLocalRotation(quat.quatIdentity());
      H[name].getTransform().setLocalScale(vec3.one());
    };
    onConsole("StartHost", 0, 0, 0.3);
    onConsole("ConsentHost", 0, 0, 0.3);
    onConsole("SignCardHost", 0, 0.1, 0.2);
    onConsole("ParamChipsHost", 0, -2.3, 0.45);
    onConsole("GlyphHost", 0, -1.8, 0.6);
    onConsole("PhraseHost", 0, 0.1, 0.3);
    onConsole("PartnerSignsHost", 0, 0.6, 0.3);
    onConsole("SettingsHost", 0, 0.1, 0.6);
    onConsole("LetterControlsHost", -6.4, ROW_Y, 0.4);
    onConsole("ControlsHost", 0, ROW_Y, 0.4);
    // Got it sits first in the action row.
    if (H.GotItHost.getParent() !== H.ControlsHost) H.GotItHost.setParent(H.ControlsHost);
    H.GotItHost.getTransform().setLocalRotation(quat.quatIdentity());

    // Partner side: letters right under the chin; thread beside them, in view.
    setLocal(H.LetterStripHost, 0, -15.5, 2);
    // Fingerspelling happens beside the face (signer's right), so the hand stays in view above the console.
    setLocal(H.PartnerHand, -15, -7, 1); // their right hand appears on your left
  }

  /**
   * The partner stands 120 cm in front of wherever the wearer is (preview
   * environments start the camera at different places), facing them; the
   * thread sits at the partner's side. Called on the first frame and on Start.
   */
  private placeAroundWearer(): void {
    const cam = this.camera.getTransform();
    const pos = cam.getWorldPosition();
    const f = cam.getWorldRotation().multiplyVec3(new vec3(0, 0, -1));
    const flat = new vec3(f.x, 0, f.z);
    const fwd = flat.length < 1e-4 ? new vec3(0, 0, -1) : flat.normalize();
    const right = fwd.cross(vec3.up()).normalize();
    const facing = quat.lookAt(fwd.uniformScale(-1), vec3.up());
    const partner = this.hosts.PartnerRoot.getTransform();
    partner.setWorldPosition(pos.add(fwd.uniformScale(120)));
    partner.setWorldRotation(facing);
    const thread = this.hosts.ThreadHost.getTransform();
    thread.setWorldPosition(pos.add(fwd.uniformScale(117)).add(right.uniformScale(27)).add(new vec3(0, -1, 0)));
    thread.setWorldRotation(quat.lookAt(fwd.uniformScale(-1).add(right.uniformScale(-0.23)).normalize(), vec3.up()));
    this.anchorsPlaced = true;
  }

  private buildConsole(): void {
    const c = this.hosts.HandZone;
    panel(c, "ConsoleFrame", CONSOLE.w, CONSOLE.h, { rim: withAlpha(TEXT, 0.55), radius: 1.6 });
    // Guide bar = the Now pill: step, what is happening, what to do next.
    const g = child(c, "Guide");
    setLocal(g, 0, 6.8, 0.3);
    this.guideFrame = panel(g, "GuideFrame", CONSOLE.w - 1.2, 3.6, { rim: withAlpha(MINT, 0.9), radius: 1.8, fill: withAlpha(MINT, 0.06) });
    this.guideStep = label(g, "GuideStep", "", 0.42, { color: MINT, align: "left", boxW: 27 });
    setLocal(this.guideStep.getSceneObject(), 0, 1.05, 0.2);
    this.guideText = label(g, "GuideText", "", 0.76, { align: "left", boxW: 27, boxH: 2.2, wrap: true });
    setLocal(this.guideText.getSceneObject(), 0, -0.35, 0.2);
  }

  private reg(name: string, b: Button, w: number, h: number): Button {
    this.btns[name] = { b, w, h };
    return b;
  }

  private mk(parent: SceneObject, name: string, text: string, w: number, h: number, onTap: () => void, style: any, size: number): Button {
    const said = text || name.replace(/Button$/, "");
    const tap = () => {
      this.pressed(said);
      onTap();
    };
    return this.reg(name, button(parent, name, text, w, h, tap, style, size), w, h);
  }

  private buildStartAndConsent(): void {
    const s = this.hosts.StartHost;
    this.mk(s, "StartButton", "Start demo", 12, 5, () => this.cmd("start"), "Primary", 44);
    const sub = label(s, "StartSubtitle", "A hearing person (you) meets a Deaf signer. Partner and speech are simulated.", 0.45, {
      color: DIM,
      boxW: 27,
    });
    setLocal(sub.getSceneObject(), 0, -3.8, 0.2);

    const consent = child(this.hosts.ConsentHost, "ConsentCard");
    const text = label(
      consent,
      "ConsentText",
      "Ask your partner first. Closer listens to you only on your turn and watches their hands only on theirs. Nothing is recorded or saved. An aid for short exchanges, not an interpreter. ASL only.",
      0.5,
      { boxW: 27, boxH: 5, wrap: true },
    );
    setLocal(text.getSceneObject(), 0, 1.6, 0.2);
    const demo = label(consent, "ConsentDemo", "DEMO build: partner and speech are simulated", 0.42, { color: AMBER, boxW: 27 });
    setLocal(demo.getSceneObject(), 0, -2.4, 0.2);
    const row = child(consent, "ConsentButtons");
    setLocal(row, 0, ROW_Y, 0.1);
    const agree = this.mk(row, "AgreeButton", "I agree", 9, BTN_H, () => this.cmd("accept_consent"), "Primary", 34);
    const no = this.mk(row, "DeclineButton", "Not now", 7, BTN_H, () => this.cmd("decline_consent"), "Ghost", 30);
    stack(row, [{ obj: agree.getSceneObject(), w: 9, h: BTN_H }, { obj: no.getSceneObject(), w: 7, h: BTN_H }], "row", 1);
  }

  private buildConsoleContent(): void {
    // Sign card + parameter chips.
    this.card = new SignCardView(this.hosts.SignCardHost, this.hosts.ParamChipsHost);

    // Quick-phrase chips: 3 × 2, the sixth is the DEMO speech stand-in.
    const chips = child(this.hosts.PhraseHost, "PhraseChips");
    for (const q of QUICK_PHRASES) {
      const b = this.mk(chips, "Chip_" + q.id, q.text, 9.2, 3.9, () => this.choosePhrase(q.id), "Secondary", 32);
      this.phraseItems.push({ obj: b.getSceneObject(), w: 9.2, h: 3.9 });
    }
    const say = this.mk(chips, "SayRafiButton", "Say “My name is Rafi”", 9.2, 3.9, () => this.sayDemo(), "Secondary", 26);
    this.phraseItems.push({ obj: say.getSceneObject(), w: 9.2, h: 3.9 });
    grid(this.phraseItems, 3, 0.5, 0.5);
    const demoTag = label(this.hosts.PhraseHost, "SayDemoTag", "DEMO speech", 0.3, { color: AMBER, align: "right", boxW: 9 });
    setLocal(demoTag.getSceneObject(), 9.7, -4.45, 0.3);

    // Partner signs (their turn): the stand-in for a real partner.
    this.mk(this.hosts.PartnerSignsHost, "PartnerSignsButton", "▶ Partner signs (DEMO)", 15, 4.6, () => this.partnerSigns(), "Primary", 36);
    const why = label(this.hosts.PartnerSignsHost, "PartnerSignsWhy", "Plays a recorded reply into the real letter logic", 0.4, { color: DIM, boxW: 27 });
    setLocal(why.getSceneObject(), 0, -3.3, 0.2);
    this.watchHint = child(this.hosts.HandZone, "WatchHint");
    setLocal(this.watchHint, 0, 0.6, 0.3);
    label(this.watchHint, "WatchHintText", "↑  Watch the letters under their chin", 0.7, { color: AMBER, boxW: 28 });
    this.watchHint.enabled = false;

    // Letter controls (their turn): ⌫ · ␣ · ✓ Confirm.
    const lc = this.hosts.LetterControlsHost;
    const del = this.mk(lc, "DeleteLetterButton", "Delete", BTN_W, BTN_H, () => this.cmd("backspace"), "Secondary", 28);
    const sp = this.mk(lc, "SpaceButton", "␣ Space", BTN_W, BTN_H, () => this.cmd("word_break"), "Secondary", 28);
    const ok = this.mk(lc, "ConfirmButton", "✓ Confirm", BTN_W, BTN_H, () => this.cmd("confirm"), "Primary", 30);
    this.letterItems = [del, sp, ok].map((b) => ({ obj: b.getSceneObject(), w: BTN_W, h: BTN_H }));
    stack(lc, this.letterItems, "row", 0.5);

    // Action row: only the buttons that matter right now (see render).
    const cc = this.hosts.ControlsHost;
    this.mk(this.hosts.GotItHost, "GotItButton", "Got it", BTN_W, BTN_H, () => this.gotIt(), "Primary", 32);
    this.turnBtn = this.mk(cc, "TurnToggleButton", "Their turn", BTN_W, BTN_H, () => this.cmd("switch_direction"), "Secondary", 28);
    const back = this.mk(cc, "SignItBackButton", "Sign it back", BTN_W, BTN_H, () => this.cmd("echo"), "Primary", 26);
    const stop = this.mk(cc, "StopButton", "Stop & clear", BTN_W, BTN_H, () => this.stopAndClear(), "Secondary", 26);
    const set = this.mk(cc, "SettingsButton", "Settings", BTN_W, BTN_H, () => this.toggleSettings(), "Secondary", 28);
    const it = (o: SceneObject): Item => ({ obj: o, w: BTN_W, h: BTN_H });
    this.controlItems = {
      gotIt: it(this.hosts.GotItHost),
      back: it(back.getSceneObject()),
      turn: it(this.turnBtn.getSceneObject()),
      stop: it(stop.getSceneObject()),
      settings: it(set.getSceneObject()),
    };

    this.buildSettings();
  }

  private buildSettings(): void {
    const c = this.hosts.SettingsHost;
    const items = [
      this.mk(c, "TextSizeButton", "", 12.5, 3.6, () => this.cycle("text", ["S", "M", "L"]), "Secondary", 28),
      this.mk(c, "ContrastButton", "", 12.5, 3.6, () => this.cycle("contrast", ["Dim", "Bright"]), "Secondary", 28),
      this.mk(c, "CardHeightButton", "", 12.5, 3.6, () => this.cycle("height", ["Low", "Mid"]), "Secondary", 28),
      this.mk(c, "ReduceMotionButton", "", 12.5, 3.6, () => {
        this.settings.reduceMotion = !this.settings.reduceMotion;
        this.applySettings();
      }, "Secondary", 28),
    ].map((b) => ({ obj: b.getSceneObject(), w: 12.5, h: 3.6 }));
    const gridHost = child(c, "SettingsGrid");
    for (const i of items) i.obj.setParent(gridHost);
    setLocal(gridHost, 0, 0.3, 0);
    grid(items, 2, 0.6, 0.6);
    const close = this.mk(c, "SettingsCloseButton", "Done", 8, BTN_H, () => this.toggleSettings(), "Primary", 32);
    setLocal(close.getSceneObject(), 0, ROW_Y - 0.1, 0);
    c.enabled = false;
  }

  private buildPartnerZone(): void {
    buildPartnerStandIn(this.hosts.PartnerFigure);
    const stripT = this.hosts.LetterStripHost.getTransform();
    const handT = this.hosts.PartnerHand.getTransform();
    const handInStrip = handT.getLocalPosition().sub(stripT.getLocalPosition());
    this.strip = new LetterStripView(this.hosts.LetterStripHost, handInStrip);
    this.mk(this.hosts.AskRepeatHost, "AskRepeatButton", "Ask to repeat", 14, 6, () => this.askRepeat(), "Primary", 44);
    // The partner's signing hand: moves while the DEMO clip plays, so you can see who is "talking".
    this.partnerHandShape = child(this.hosts.PartnerHand, "PartnerHandShape");
    panel(this.partnerHandShape, "PartnerHandOutline", 8, 10, { rim: withAlpha(AMBER, 0.9), fill: withAlpha(AMBER, 0.08), radius: 3.5, rimCm: 0.3 });
    this.partnerSigningTag = child(this.hosts.PartnerHand, "PartnerSigningTag");
    setLocal(this.partnerSigningTag, 0, 7.5, 0.3);
    label(this.partnerSigningTag, "PartnerSigningText", "signing…", 1.6, { color: AMBER, boxW: 20 });
    this.partnerSigningTag.enabled = false;
  }

  /** Glowing ring around the button the guide wants pressed next. */
  private buildHint(): void {
    const root = child(this.hosts.NowPillHost, "NextHint");
    const frame = panel(root, "NextHintRing", 6, 4, { rim: withAlpha(MINT, 1), fill: new vec4(0, 0, 0, 0), radius: 1, rimCm: 0.3 });
    root.enabled = false;
    this.hint = { root, frame, target: null };
  }

  /**
   * Spatial earcons from where the thing is, so the wearer keeps eye contact:
   * letter tick + unclear from the partner, whoosh at the console, chime from
   * the thread at the partner's side. Offline sounds from CLAD build-sfx.
   */
  private buildEarcons(): void {
    // requireAsset needs literal paths (they are compile-time dependencies).
    const load = (file: string): AudioTrackAsset => {
      switch (file) {
        case "letter_tick":
          return requireAsset("../../GeneratedSFX/letter_tick.wav") as AudioTrackAsset;
        case "unclear_down":
          return requireAsset("../../GeneratedSFX/unclear_down.wav") as AudioTrackAsset;
        case "confirm_chime":
          return requireAsset("../../GeneratedSFX/confirm_chime.wav") as AudioTrackAsset;
        default:
          return requireAsset("../../GeneratedSFX/card_whoosh.wav") as AudioTrackAsset;
      }
    };
    const specs: [string, string, HostName, string][] = [
      ["letter", "letter_tick", "PartnerHead", "partner"],
      ["unclear", "unclear_down", "PartnerHead", "partner"],
      ["word_confirmed", "confirm_chime", "ThreadHost", "thread"],
      ["card_ready", "card_whoosh", "HandZone", "hands"],
      ["ui_press", "letter_tick", "HandZone", "hands"],
    ];
    for (const [earcon, file, host, where] of specs) {
      try {
        const track = load(file);
        const audio = this.hosts[host].createComponent("Component.AudioComponent") as AudioComponent;
        audio.audioTrack = track;
        audio.volume = 0.8;
        try {
          audio.spatialAudio.enabled = true;
        } catch (e) {
          // Spatial audio unavailable in this runtime: plays non-spatial.
        }
        this.earconPlayers[earcon] = { audio, where };
      } catch (e) {
        print("[Closer] earcon asset missing: " + file + " (" + e + ")");
      }
    }
  }

  private playEarcon(earcon: string): string | null {
    const p = this.earconPlayers[earcon];
    if (!p) return null;
    try {
      p.audio.play(1);
      return p.where;
    } catch (e) {
      return null;
    }
  }

  // ───────────────────────────── actions ─────────────────────────────

  private cmd(c: Command): void {
    if (c === "start") this.placeAroundWearer(); // the partner appears in front of you
    const gate = this.conversation.command(c, "pinch");
    print(`[Closer] pinch ${c} → ${gate.ok ? "ok" : "refused: " + gate.reason}`);
  }

  private choosePhrase(id: string): void {
    const g = this.conversation.choosePhrase(id);
    print(`[Closer] phrase ${id} → ${g.ok ? "card" : g.reason}`);
  }

  /** DEMO stand-in for speaking: goes through the same ASR hook a live AsrModule would use. */
  private sayDemo(): void {
    this.asr("My name is", false);
    this.asr("My name is Rafi", true);
    print("[Closer] DEMO speech → asr('My name is Rafi', final)");
  }

  private partnerSigns(): void {
    const s = this.conversation.snapshot();
    if (s.phase !== "active") {
      print("[Closer] Partner signs ignored: start and agree first");
      return;
    }
    if (s.turn !== "partner") this.cmd("switch_direction");
    this.partnerClip.play(MAYA_WITH_UNCLEAR, getTime() * 1000);
    this.dirty = true;
    print("[Closer] DEMO clip: " + MAYA_WITH_UNCLEAR.title);
  }

  private askRepeat(): void {
    if (this.partnerClip.repeat()) print("[Closer] Ask to repeat → partner repeats the letter (DEMO clip)");
    this.dirty = true;
  }

  private gotIt(): void {
    this.dismissedCard = this.shownCard;
    this.path.hide();
    this.card.fold();
    if (this.glyphFor === "card") this.glyph.stop();
    this.dirty = true;
  }

  private stopAndClear(): void {
    this.partnerClip.stop();
    this.settingsOpen = false;
    this.cmd("stop");
  }

  private toggleSettings(): void {
    this.settingsOpen = !this.settingsOpen;
    this.dirty = true;
  }

  private cycle(key: "text" | "contrast" | "height", values: string[]): void {
    const cur = (this.settings as any)[key];
    (this.settings as any)[key] = values[(values.indexOf(cur) + 1) % values.length];
    this.applySettings();
  }

  private applySettings(): void {
    const s = this.settings;
    setTextScale(s.text === "S" ? 0.85 : s.text === "L" ? 1.25 : 1);
    setFillGain(s.contrast === "Bright" ? 2 : 1);
    // Console height: Low = 21° below eye level, Mid = 13°, at 55 cm.
    const deg = s.height === "Mid" ? CONSOLE.midDeg : CONSOLE.lowDeg;
    const rad = (deg * Math.PI) / 180;
    const t = this.hosts.HandZone.getTransform();
    t.setLocalPosition(new vec3(0, -this.hudDist * Math.sin(rad), -this.hudDist * Math.cos(rad)));
    const p = t.getLocalPosition();
    t.setLocalRotation(quat.lookAt(new vec3(-p.x, -p.y, -p.z).normalize(), vec3.up()));
    const rm = s.reduceMotion;
    if (this.card) this.card.reduceMotion = rm;
    if (this.path) this.path.reduceMotion = rm;
    if (this.strip) this.strip.reduceMotion = rm;
    const b = this.btns;
    if (b.TextSizeButton) {
      setButtonText(b.TextSizeButton.b, "Text size: " + s.text);
      setButtonText(b.ContrastButton.b, "Contrast: " + s.contrast);
      setButtonText(b.CardHeightButton.b, "Console: " + s.height);
      setButtonText(b.ReduceMotionButton.b, "Reduce motion: " + (rm ? "On" : "Off"));
    }
    this.dirty = true;
  }

  // ───────────────────────────── core messages ─────────────────────────────

  private onMessage(m: ConversationMessage): void {
    if (m.type === "snapshot") {
      this.snap = m.snapshot;
      this.dirty = true;
    } else if (m.type === "effect") {
      this.onEffect(m.effect);
    } else if (m.type === "result") {
      const e = m.event;
      print(`[Closer] result ${e.mode} ${e.status} "${e.inputText}"${e.outputText ? " → " + e.outputText : ""} (${e.source})`);
    }
  }

  private onEffect(e: Effect): void {
    switch (e.type) {
      case "start_mic":
        // Not signed in: no AsrModule. The quick-phrase chips + DEMO button feed asr() instead.
        print("[Closer] mic on (ASR hook ready; quick phrases stand in)");
        break;
      case "stop_mic":
        print("[Closer] mic off");
        break;
      case "start_camera":
        print("[Closer] partner camera on (Scripted Partner stands in for preview)");
        break;
      case "stop_camera":
        print("[Closer] partner camera off");
        this.partnerClip.stop();
        break;
      case "clear_buffers":
        this.echoDone = false;
        this.dismissedCard = null;
        break;
      case "play_earcon": {
        this.earconLog.push(e.earcon);
        const played = this.playEarcon(e.earcon);
        print("[Closer] earcon " + e.earcon + (played ? " (played at " + played + ")" : ""));
        break;
      }
    }
  }

  // ───────────────────────────── per-frame ─────────────────────────────

  private headPose(): HeadPose {
    const t = this.camera.getTransform();
    const p = t.getWorldPosition();
    const f = t.getWorldRotation().multiplyVec3(new vec3(0, 0, -1));
    return { position: { x: p.x, y: p.y, z: p.z }, forward: { x: f.x, y: f.y, z: f.z } };
  }

  private partnerHeadPos(): Vec3 {
    const p = this.hosts.PartnerHead.getTransform().getWorldPosition();
    return { x: p.x, y: p.y, z: p.z };
  }

  private followHead(dt: number): void {
    // Body-locked console: follows head position and yaw (not pitch), lazily.
    const cam = this.camera.getTransform();
    const pos = cam.getWorldPosition();
    const fwd = cam.getWorldRotation().multiplyVec3(new vec3(0, 0, -1));
    const flat = new vec3(fwd.x, 0, fwd.z);
    const yawFwd = flat.length < 1e-4 ? new vec3(0, 0, -1) : flat.normalize();
    const rig = this.hosts.BodyRig.getTransform();
    const k = Math.min(1, dt * 6);
    rig.setWorldPosition(vec3.lerp(rig.getWorldPosition(), pos, k));
    const target = quat.lookAt(yawFwd.uniformScale(-1), vec3.up());
    rig.setWorldRotation(quat.slerp(rig.getWorldRotation(), target, k));
  }

  private onUpdate(): void {
    if (!this.ready) return;
    const dt = getDeltaTime();
    if (!this.anchorsPlaced) this.placeAroundWearer();
    this.runDebugDrive();
    this.followHead(dt);
    const clipBefore = this.partnerClip.status;
    this.partnerClip.update(dt);
    if (this.partnerClip.status !== clipBefore) this.dirty = true;
    if (this.dirty) {
      this.dirty = false;
      this.render(this.snap || this.conversation.snapshot());
    }
    const s = this.snap || this.conversation.snapshot();
    this.card.update(dt);
    this.strip.update(dt);
    if (this.glyph.update(dt)) {
      if (this.glyphFor === "echo") this.echoDone = true;
      this.glyphFor = null;
      this.dirty = true;
    }
    this.updateFuse(dt);
    this.path.update(dt, this.headPose(), this.partnerHeadPos());
    if (this.path.phase !== "hidden" && s.turn !== "wearer") this.path.hide();
    this.updateHint();
    this.updatePartnerHand();
    if (this.feedback.t > 0) {
      this.feedback.t -= dt;
      if (this.feedback.t <= 0) this.dirty = true;
    }
  }

  // ───────────────────────────── render from snapshot ─────────────────────────────

  private render(s: Snapshot): void {
    const H = this.hosts;
    const active = s.phase === "active" || s.phase === "paused";
    const wearer = s.turn === "wearer";
    const theirs = active && !wearer;
    const settings = this.settingsOpen && active;

    // Start + consent. Nothing listens or watches before "I agree" (core enforces it).
    H.StartHost.enabled = s.phase === "idle" || s.phase === "stopped";
    H.ConsentHost.enabled = s.phase === "consent";

    // Turn change: card folds back to a dot, path stops.
    if (s.turn !== this.lastTurn) {
      this.lastTurn = s.turn;
      this.card.fold();
      this.path.hide();
      this.shownCard = null;
    }

    // Sign card + path: unfold when a new card resolves.
    if (active && wearer && s.card && s.card !== this.shownCard && s.card !== this.dismissedCard) {
      this.shownCard = s.card;
      this.card.show(s.card, s.source === "demo");
      if (s.card.kind === "phrase" && s.card.card.path) this.path.show(s.card.card.path);
      else this.path.hide();
      const spelling = s.card.kind === "phrase" ? s.card.nameSpelling : s.card.kind === "fingerspell" ? s.card.spelling : undefined;
      if (spelling && spelling.steps.length > 0) {
        this.glyph.play(spelling, "");
        this.glyphFor = "card";
      }
    }
    if (!s.card || !active) {
      if (this.shownCard) this.card.fold();
      this.shownCard = null;
      if (!active) this.path.hide();
    }
    const cardShowing = active && wearer && !!this.shownCard && this.shownCard !== this.dismissedCard;

    // Echo ("Sign it back"): glyph tiles spell the confirmed word.
    if (s.echo && s.echo !== this.lastEcho) {
      this.glyph.play(s.echo, "Sign it back: " + s.echo.word.toUpperCase());
      this.glyphFor = "echo";
    }
    this.lastEcho = s.echo;
    if (!active && this.glyph.playing) {
      this.glyph.stop();
      this.glyphFor = null;
    }
    const echoing = this.glyph.playing && this.glyphFor === "echo";
    this.card.showChips = !(this.glyph.playing && this.glyphFor === "card");
    H.GlyphHost.enabled = this.glyph.playing && !settings;

    // Console content: exactly one thing at a time.
    H.PhraseHost.enabled = active && wearer && !cardShowing && !echoing && !settings;
    const letters = s.spell.letters.length > 0;
    const clip = this.partnerClip.status;
    const showPartnerSigns = theirs && !letters && clip !== "playing" && clip !== "held" && !settings;
    H.PartnerSignsHost.enabled = showPartnerSigns;
    this.watchHint.enabled = theirs && !showPartnerSigns && !settings;
    H.SettingsHost.enabled = settings;

    // Letter strip (partner) + letter controls (console): their turn only.
    H.LetterStripHost.enabled = theirs;
    H.LetterControlsHost.enabled = theirs && !settings;
    const unclear = s.spell.state === "unclear";
    let caption = "";
    if (unclear) caption = "? Unclear — please repeat";
    else if (s.notice && theirs) caption = s.notice;
    this.strip.render(theirs ? s.spell.letters : [], theirs && unclear, caption);

    // Ask to repeat: only beside an unclear tile.
    H.AskRepeatHost.enabled = theirs && unclear && this.strip.unclearIndex >= 0;
    if (H.AskRepeatHost.enabled) {
      const p = this.strip.tilePosition(this.strip.unclearIndex);
      const sp = H.LetterStripHost.getTransform().getLocalPosition();
      setLocal(H.AskRepeatHost, sp.x + p.x + 12, sp.y + p.y, sp.z + 1);
    }

    // Action row: only what matters now.
    const ci = this.controlItems;
    H.ControlsHost.enabled = active && !settings;
    H.GotItHost.enabled = cardShowing;
    ci.turn.obj.enabled = active && !cardShowing && !echoing;
    ci.back.obj.enabled = active && wearer && !cardShowing && !echoing && !!s.lastConfirmed;
    ci.settings.obj.enabled = active && wearer && !cardShowing && !echoing;
    ci.stop.obj.enabled = active;
    setButtonText(this.turnBtn, wearer ? "Their turn" : "Your turn");
    stack(H.ControlsHost, [ci.gotIt, ci.turn, ci.back, ci.settings, ci.stop], "row", 0.5);
    setLocal(H.ControlsHost, theirs ? 9.0 : 0, ROW_Y, 0.4);

    // Thread (stays for the session; wiped by Stop & clear).
    this.thread.render(s.thread);
    if (s.lastConfirmed && s.lastConfirmed !== this.lastConfirmedSeen) this.startFuse(s.lastConfirmed);
    this.lastConfirmedSeen = s.lastConfirmed;
    H.ThreadHost.enabled = s.thread.length > 0;

    this.renderGuide(s, cardShowing, echoing);
  }

  // ───────────────────────────── preview helpers: HUD distance, recenter, feedback ─────────────────────────────

  /**
   * Without glasses, the preview is driven by mouse. These controls sit just
   * above the console: bring it nearer or farther, or recenter everything in
   * front of you after walking around.
   */
  private buildHudControls(): void {
    const row = child(this.hosts.HandZone, "HudControls");
    setLocal(row, 7.5, CONSOLE.h / 2 + 1.9, 0.3);
    const w = 5.6;
    const h = 2.8;
    const items = [
      this.mk(row, "HudNearerButton", "− Nearer", w, h, () => this.moveHud(-7.5), "Secondary", 22),
      this.mk(row, "HudFartherButton", "+ Farther", w, h, () => this.moveHud(7.5), "Secondary", 22),
      this.mk(row, "RecenterButton", "⟲ Recenter", w, h, () => this.recenter(), "Secondary", 22),
    ].map((b) => ({ obj: b.getSceneObject(), w, h }));
    stack(row, items, "row", 0.4);
    const tag = label(row, "HudControlsLabel", "HUD", 0.45, { color: DIM, align: "right", boxW: 4 });
    setLocal(tag.getSceneObject(), -11.2, 0, 0);
  }

  private moveHud(deltaCm: number): void {
    this.hudDist = Math.max(35, Math.min(95, this.hudDist + deltaCm));
    this.applySettings();
    print("[Closer] HUD distance " + this.hudDist + " cm");
  }

  /** Bring the console, partner and thread back in front of you. */
  private recenter(): void {
    const cam = this.camera.getTransform();
    const f = cam.getWorldRotation().multiplyVec3(new vec3(0, 0, -1));
    const flat = new vec3(f.x, 0, f.z);
    const fwd = flat.length < 1e-4 ? new vec3(0, 0, -1) : flat.normalize();
    const rig = this.hosts.BodyRig.getTransform();
    rig.setWorldPosition(cam.getWorldPosition());
    rig.setWorldRotation(quat.lookAt(fwd.uniformScale(-1), vec3.up()));
    this.placeAroundWearer();
  }

  /** Visible + audible confirmation for every pinch. */
  private pressed(what: string): void {
    this.feedback = { text: what, t: 1.6 };
    this.playEarcon("ui_press");
    this.dirty = true;
  }

  private updatePartnerHand(): void {
    if (!this.partnerHandShape) return;
    const signing = this.partnerClip.status === "playing";
    this.partnerSigningTag.enabled = signing;
    const t = getTime();
    const y = signing ? Math.sin(t * 9) * 1.4 : 0;
    const x = signing ? Math.sin(t * 4.5) * 0.8 : 0;
    this.partnerHandShape.getTransform().setLocalPosition(new vec3(x, y, 0.2));
  }

  // ───────────────────────────── guide (Now pill) ─────────────────────────────

  /** What is happening and what to do next, derived from the snapshot. Never decides anything. */
  private computeGuide(s: Snapshot, cardShowing: boolean, echoing: boolean): Guide {
    const wearer = s.turn === "wearer";
    const saidSomething = s.thread.some((t) => t.who === "wearer");
    const saidName = s.thread.some((t) => t.who === "wearer" && t.cardId === "my-name");
    if (this.settingsOpen && s.phase === "active") return { step: 0, text: "Settings. Pinch Done to go back.", target: "SettingsCloseButton", tone: "neutral" };
    switch (s.phase) {
      case "idle":
        return { step: 1, text: "Welcome. You are hearing; the person ahead is Deaf and signs ASL. Pinch Start demo.", target: "StartButton", tone: "neutral" };
      case "stopped":
        return { step: 1, text: "Cleared. Nothing was kept. Pinch Start demo to try again.", target: "StartButton", tone: "neutral" };
      case "consent":
        return { step: 2, text: "Ask your partner first, then pinch I agree. Nothing listens before that.", target: "AgreeButton", tone: "neutral" };
      case "paused":
        return { step: 0, text: "⏸ Paused.", target: null, tone: "neutral" };
    }
    if (!s.online) return { step: 0, text: "⚠ Offline — cards may be stale.", target: null, tone: "neutral" };

    if (wearer) {
      if (cardShowing && this.shownCard) {
        const spells = this.shownCard.kind === "phrase" ? !!this.shownCard.nameSpelling : this.shownCard.kind === "fingerspell";
        if (spells)
          return { step: 6, text: "Sign MY NAME, then fingerspell R-A-F-I with the handshape tiles below. Then pinch Got it.", target: "GotItButton", tone: "wearer" };
        const id = this.shownCard.kind === "phrase" ? this.shownCard.card.id : "";
        if (id === "thank-you")
          return { step: 4, text: "Sign it: follow the glowing dots from your chin up to their chest (the sign goes toward them). Then pinch Got it.", target: "GotItButton", tone: "wearer" };
        return { step: 4, text: "Sign it using the card: handshape, place, movement, palm, face. Then pinch Got it.", target: "GotItButton", tone: "wearer" };
      }
      if (echoing) return { step: 11, text: "Sign her name back: copy each handshape as it lights up.", target: null, tone: "wearer" };
      if (s.lastConfirmed && !this.echoDone)
        return { step: 10, text: `Her name is ${s.lastConfirmed.toUpperCase()} ✓. Pinch Sign it back to sign it to her.`, target: "SignItBackButton", tone: "wearer" };
      if (this.echoDone)
        return { step: 0, text: "That is the whole introduction. Try other phrases, or pinch Stop & clear to start over.", target: "StopButton", tone: "wearer" };
      if (!saidSomething) return { step: 3, text: "Your turn. Pick what to say (a real build would hear you). Try Thank you.", target: "Chip_thank-you", tone: "wearer" };
      if (!saidName) return { step: 5, text: "Introduce yourself: pinch Say “My name is Rafi” (DEMO speech).", target: "SayRafiButton", tone: "wearer" };
      return { step: 7, text: "Now let them answer. Pinch Their turn.", target: "TurnToggleButton", tone: "wearer" };
    }

    // Their turn.
    const clip = this.partnerClip.status;
    if (s.spell.state === "unclear" || clip === "held")
      return { step: 8, text: "One letter was unclear, so nothing was guessed. Pinch Ask to repeat (next to the ?).", target: "AskRepeatButton", tone: "partner" };
    if (clip === "playing") return { step: 8, text: "Watch their hands: letters land under their chin one by one.", target: null, tone: "partner" };
    if (s.spell.letters.length > 0)
      return { step: 9, text: `Check the letters: ${s.spell.text}. Pinch ✓ Confirm (or ⌫ to fix).`, target: "ConfirmButton", tone: "partner" };
    return { step: 8, text: "Their turn. Pinch ▶ Partner signs to play their reply (DEMO).", target: "PartnerSignsButton", tone: "partner" };
  }

  private renderGuide(s: Snapshot, cardShowing: boolean, echoing: boolean): void {
    const g = this.computeGuide(s, cardShowing, echoing);
    const stepLine = g.step > 0 ? `STEP ${g.step} OF ${TOTAL_STEPS} · DEMO` : "DEMO";
    this.guideStep.text = this.feedback.t > 0 ? `✓ You pinched “${this.feedback.text}”   ·   ${stepLine}` : stepLine;
    this.guideText.text = g.text;
    const c = g.tone === "partner" ? AMBER : g.tone === "wearer" ? MINT : TEXT;
    this.guideStep.textFill.color = c;
    this.guideFrame.borderColor = additive(withAlpha(c, 0.9));
    if (g.target !== this.hint.target) {
      this.hint.target = g.target;
      const t = g.target ? this.btns[g.target] : null;
      if (t) this.hint.frame.size = new vec2(t.w + 0.9, t.h + 0.9);
    }
  }

  private updateHint(): void {
    const h = this.hint;
    const t = h.target ? this.btns[h.target] : null;
    const obj = t ? t.b.getSceneObject() : null;
    const on = !!obj && obj.isEnabledInHierarchy;
    h.root.enabled = on;
    if (!on || !obj) return;
    const tr = obj.getTransform();
    const rot = tr.getWorldRotation();
    // Just behind the button, so it frames it without covering the label.
    const towardEye = rot.multiplyVec3(new vec3(0, 0, -0.2));
    h.root.getTransform().setWorldPosition(tr.getWorldPosition().add(towardEye));
    h.root.getTransform().setWorldRotation(rot);
    h.root.getTransform().setWorldScale(tr.getWorldScale());
    const pulse = this.settings.reduceMotion ? 0.85 : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(getTime() * 5));
    h.frame.borderColor = additive(withAlpha(MINT, pulse));
  }

  // ───────────────────────────── fuse (confirm → name chip) ─────────────────────────────

  private buildFuseChip(): void {
    const root = child(this.hosts.NowPillHost, "FuseChip");
    panel(root, "FuseChipFrame", 22, 7.5, { rim: withAlpha(AMBER, 1), fill: withAlpha(AMBER, 0.12), radius: 2 });
    const text = label(root, "FuseChipText", "", 3, { color: AMBER, boxW: 21 });
    setLocal(text.getSceneObject(), 0, 0, 0.3);
    root.enabled = false;
    this.fuse = { root, text, from: vec3.zero(), to: null, t: 1 };
  }

  private startFuse(word: string): void {
    if (!this.fuse) return;
    const strip = this.hosts.LetterStripHost.getTransform();
    this.fuse.from = strip.getWorldPosition();
    this.fuse.to = this.thread.lastRowWorld();
    this.fuse.t = 0;
    this.fuse.text.text = word.toUpperCase() + " ✓";
    this.fuse.root.enabled = true;
    this.fuse.root.getTransform().setWorldRotation(strip.getWorldRotation());
  }

  private updateFuse(dt: number): void {
    const f = this.fuse;
    if (!f || !f.root.enabled) return;
    const dur = 0.9;
    f.t = Math.min(1, f.t + dt / dur);
    const tr = f.root.getTransform();
    if (this.settings.reduceMotion || !f.to) {
      // Reduce motion: the chip holds where the letters were, then fades.
      tr.setWorldPosition(f.from);
      tr.setWorldScale(vec3.one());
    } else {
      // Hold briefly, then glide into the thread and shrink to the thread's chip size.
      const k = Math.max(0, (f.t - 0.35) / 0.65);
      const e = 1 - (1 - k) * (1 - k) * (1 - k);
      tr.setWorldPosition(vec3.lerp(f.from, f.to, e));
      const sc = 1 - 0.4 * e;
      tr.setWorldScale(new vec3(sc, sc, sc));
    }
    f.text.textFill.color = withAlpha(AMBER, f.t < 0.8 ? 1 : (1 - f.t) / 0.2);
    if (f.t >= 1) f.root.enabled = false;
  }

  // ───────────────────────────── development aid ─────────────────────────────

  /** See DebugDrive.ts. Drives the real commands to a named step; no effect when DEBUG_DRIVE is "". */
  private queueDebugDrive(): void {
    const goal = DEBUG_DRIVE;
    if (!goal) return;
    print("[Closer] DEBUG_DRIVE → " + goal);
    const order = ["consent", "chips", "card", "rafi", "their-turn", "unclear", "maya", "confirmed", "echo"];
    const upto = order.indexOf(goal);
    const q = this.debugQueue;
    const snap = () => this.conversation.snapshot();
    const always = () => true;
    if (goal === "settings") {
      q.push({ when: always, run: () => this.cmd("start") }, { when: always, run: () => this.cmd("accept_consent") }, { when: always, run: () => this.toggleSettings() });
      return;
    }
    if (upto >= 0) q.push({ when: always, run: () => this.cmd("start") });
    if (upto >= 1) q.push({ when: always, run: () => this.cmd("accept_consent") });
    if (upto >= 2) q.push({ when: always, run: () => this.choosePhrase("thank-you") });
    if (upto >= 3) q.push({ when: always, run: () => this.gotIt() }, { when: always, run: () => this.sayDemo() });
    if (upto >= 4) q.push({ when: always, run: () => this.gotIt() }, { when: always, run: () => this.cmd("switch_direction") });
    if (upto >= 5) q.push({ when: always, run: () => this.partnerSigns() });
    if (upto >= 6) q.push({ when: () => this.partnerClip.status === "held", run: () => this.askRepeat() });
    if (upto >= 7) q.push({ when: () => snap().spell.text === "MAYA" && this.partnerClip.status === "done", run: () => this.cmd("confirm") });
    if (upto >= 8) q.push({ when: always, run: () => this.cmd("echo") });
  }

  private runDebugDrive(): void {
    const q = this.debugQueue;
    if (q.length === 0) return;
    if (q[0].when()) {
      const next = q.shift()!;
      next.run();
      this.dirty = true;
    }
  }
}
