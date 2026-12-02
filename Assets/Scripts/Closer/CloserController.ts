/**
 * CloserController — the one component that owns Closer's Conversation.
 *
 *   pinch (UIKit/InteractionKit) ─┐
 *   quick-phrase chips ───────────┼─► Conversation (tested core) ─► snapshot() ─► views
 *   asr(text, isFinal) hook ──────┤        (decides what is true and final)
 *   Scripted Partner clip ────────┘
 *
 * The UI never decides what is final. It renders snapshots; local state here is
 * presentation only (animation progress, a dismissed card, settings).
 *
 * Hosts are authored in Scene.scene under this object (see BUILD notes in
 * docs/BUILD_STORY.md); this script finds them by name and fails closed if one
 * is missing. UIKit buttons are attached to those hosts at start.
 */

import { Button } from "UIKit.lspkg/Scripts/Components/Button/Button";
import { Conversation, ConversationMessage, Snapshot, CardView } from "../CloserCore/conversation";
import { PHRASE_BANK } from "../CloserCore/data/phraseBank";
import { MAYA_WITH_UNCLEAR } from "../CloserCore/data/partnerScripts";
import { HeadPose, Vec3 } from "../CloserCore/signPath";
import { SpellSequence } from "../CloserCore/fingerspell";
import { Command, Effect } from "../CloserCore/types";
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
  private nowPill: { root: SceneObject; text: Text; frame: any };

  // Controls
  private startBtn: Button;
  private consent: SceneObject;
  private phraseItems: Item[] = [];
  private sayItem: Item;
  private controlItems: Item[] = [];
  private letterItems: Item[] = [];
  private turnBtn: Button;
  private signBackItem: Item;
  private askRepeatBtn: Button;
  private partnerSignsBtn: Button;
  private gotItBtn: Button;
  private settingsOpen = false;
  private settingsBtns: { [k: string]: Button } = {};

  // Presentation-only state
  private shownCard: CardView | null = null;
  private dismissedCard: CardView | null = null;
  private lastEcho: SpellSequence | null = null;
  private lastConfirmedSeen: string | null = null;
  private fuse: { root: SceneObject; text: Text; from: vec3; to: vec3 | null; t: number } | null = null;
  private lastTurn = "wearer";
  private settings = { text: "M", contrast: "Dim", height: "Low", reduceMotion: true };
  private readonly earconLog: string[] = [];
  private earconPlayers: { [k: string]: { audio: AudioComponent; where: string } } = {};

  /**
   * Spatial earcons from where the thing is, so the wearer keeps eye contact:
   * letter tick + unclear from the partner, whoosh at the hands, chime from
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

    this.faceBodyHostsToEye();
    this.buildStartAndConsent();
    this.buildHandZone();
    this.buildPartnerZone();
    this.buildNowPill();
    this.buildFuseChip();
    if (!this.pathDotMesh || !this.pathDotMaterial) {
      print("[Closer] Sign Path mesh/material inputs not set.");
      return;
    }
    this.path = new SignPathView(this.hosts.SignPathHost, this.pathDotMesh, this.pathDotMaterial, this.pathDotMeshDiameter || 2);
    this.glyph = new GlyphTilesView(this.hosts.GlyphHost);
    this.thread = new ThreadView(this.hosts.ThreadHost);
    this.applySettings();
    this.buildEarcons();
    this.ready = true;
    this.dirty = true;
    print("[Closer] ready · demo=" + this.demoMode + " · reduceMotion=" + this.settings.reduceMotion);
  }

  /** Body-rig panels tilt to face the eye point (rig origin). Positions stay as authored. */
  private faceBodyHostsToEye(): void {
    for (const name of ["StartHost", "ConsentHost", "HandZone"] as HostName[]) {
      const t = this.hosts[name].getTransform();
      const p = t.getLocalPosition();
      const toEye = new vec3(-p.x, -p.y, -p.z).normalize();
      t.setLocalRotation(quat.lookAt(toEye, vec3.up()));
    }
    const th = this.hosts.ThreadHost.getTransform();
    const tp = th.getWorldPosition();
    th.setWorldRotation(quat.lookAt(new vec3(-tp.x, 0, -tp.z).normalize(), vec3.up()));
  }

  private buildStartAndConsent(): void {
    this.startBtn = button(this.hosts.StartHost, "StartButton", "Start", 14, 7, () => this.cmd("start"), "Primary", 48);

    const c = this.hosts.ConsentHost;
    this.consent = child(c, "ConsentCard");
    panel(this.consent, "ConsentFrame", 24, 16, { rim: withAlpha(TEXT, 0.9) });
    const body = child(this.consent, "ConsentContent");
    setLocal(body, 0, 0, 0.2);
    const title = label(body, "ConsentTitle", "Before we start", 1.3, { boxW: 22 });
    setLocal(title.getSceneObject(), 0, 5.6, 0);
    const text = label(
      body,
      "ConsentText",
      "Ask your partner first. Closer listens to you only on your turn and watches their hands only on theirs. Nothing is recorded or saved. An aid for short exchanges, not an interpreter. ASL only.",
      0.62,
      { boxW: 21.5, boxH: 6.5, wrap: true },
    );
    setLocal(text.getSceneObject(), 0, 1.2, 0);
    const demo = label(body, "ConsentDemo", "DEMO build: partner and speech are simulated", 0.5, { color: AMBER, boxW: 22 });
    setLocal(demo.getSceneObject(), 0, -2.6, 0);
    const row = child(body, "ConsentButtons");
    setLocal(row, 0, -5.2, 0.1);
    const agree = button(row, "AgreeButton", "I agree", 10, 4.5, () => this.cmd("accept_consent"), "Primary", 42);
    const no = button(row, "DeclineButton", "Not now", 8, 4.5, () => this.cmd("decline_consent"), "Ghost", 36);
    stack(row, [{ obj: agree.getSceneObject(), w: 10, h: 4.5 }, { obj: no.getSceneObject(), w: 8, h: 4.5 }], "row", 1.2);
  }

  /**
   * Hand-zone layout (HandZone-local cm, x right, y up). Sized to sit inside the
   * Specs field of view at 45 cm (about 34 × 27 cm) and inside arm reach:
   * LEAF's IK arm could not reach the far chips when the zone was 55 cm away.
   *
   *   [ sign card      ] [ chip ][ chip ]
   *   [ 5 param chips  ] [ chip ][ chip ]     ← glyph tiles replace the chips
   *                      [ chip ]                while they play
   *                      [ DEMO · Say … ]
   *   [Got it][Their turn][Stop & clear][Settings][Sign it back]
   */
  private layoutHandZone(): void {
    const H = this.hosts;
    setLocal(H.SignCardHost, -7.5, 5.5, 0);
    setLocal(H.ParamChipsHost, -7.5, -2, 0);
    setLocal(H.PhraseHost, 10, 0, 1);
    setLocal(H.LetterControlsHost, 10, 3, 1);
    setLocal(H.ControlsHost, 0, -13, 1);
    setLocal(H.SettingsHost, 0, 0, 3);
    // Glyph tiles live in the hand zone too, slightly nearer, where the chips were.
    if (H.GlyphHost.getParent() !== H.HandZone) H.GlyphHost.setParent(H.HandZone);
    setLocal(H.GlyphHost, 10, 3, 2.5);
    H.GlyphHost.getTransform().setLocalRotation(quat.quatIdentity());
    // Got it sits first in the bottom control row.
    if (H.GotItHost.getParent() !== H.ControlsHost) H.GotItHost.setParent(H.ControlsHost);
    H.GotItHost.getTransform().setLocalRotation(quat.quatIdentity());
  }

  private buildHandZone(): void {
    this.layoutHandZone();
    const CW = 7.2; // control width
    const CH = 5; // ≥ 6 cm at 55 cm, scaled to 45 cm

    // Sign card + parameter chips.
    this.card = new SignCardView(this.hosts.SignCardHost, this.hosts.ParamChipsHost);
    this.gotItBtn = button(this.hosts.GotItHost, "GotItButton", "Got it", CW, CH, () => this.gotIt(), "Primary", 34);

    // Quick-phrase chips (right): 2 × 3 grid plus the DEMO speech button.
    const ph = this.hosts.PhraseHost;
    const chips = child(ph, "PhraseChips");
    setLocal(chips, 0, 2.9, 0);
    for (const q of QUICK_PHRASES) {
      const b = button(chips, "Chip_" + q.id, q.text, 6.5, CH, () => this.choosePhrase(q.id), "Secondary", 30);
      this.phraseItems.push({ obj: b.getSceneObject(), w: 6.5, h: CH });
    }
    grid(this.phraseItems, 2, 0.6, 0.6);
    const say = button(ph, "SayRafiButton", "DEMO · Say “My name is Rafi”", 13.6, 4.5, () => this.sayDemo(), "PrismGhost", 26);
    setLocal(say.getSceneObject(), 0, -8, 0);
    this.sayItem = { obj: say.getSceneObject(), w: 13.6, h: 4.5 };

    // Letter controls (right, their turn only): ⌫ · ␣ · ✓ Confirm.
    const lc = this.hosts.LetterControlsHost;
    const del = button(lc, "DeleteLetterButton", "⌫ Delete", 8, CH, () => this.cmd("backspace"), "Secondary", 32);
    const sp = button(lc, "SpaceButton", "␣ Space", 8, CH, () => this.cmd("word_break"), "Secondary", 32);
    const ok = button(lc, "ConfirmButton", "✓ Confirm", 8, CH, () => this.cmd("confirm"), "Primary", 34);
    this.letterItems = [del, sp, ok].map((b) => ({ obj: b.getSceneObject(), w: 8, h: CH }));
    stack(lc, this.letterItems, "column", 0.6);

    // Bottom control row: Got it · Their/Your turn · Stop & clear · Settings · Sign it back.
    const cc = this.hosts.ControlsHost;
    this.turnBtn = button(cc, "TurnToggleButton", "Their turn", CW, CH, () => this.cmd("switch_direction"), "Secondary", 32);
    const stop = button(cc, "StopButton", "Stop & clear", CW, CH, () => this.stopAndClear(), "Secondary", 28);
    const set = button(cc, "SettingsButton", "Settings", CW, CH, () => this.toggleSettings(), "Ghost", 30);
    const back = button(cc, "SignItBackButton", "Sign it back", CW, CH, () => this.cmd("echo"), "Primary", 28);
    this.signBackItem = { obj: back.getSceneObject(), w: CW, h: CH };
    this.controlItems = [
      { obj: this.hosts.GotItHost, w: CW, h: CH },
      ...[this.turnBtn, stop, set].map((b) => ({ obj: b.getSceneObject(), w: CW, h: CH })),
      this.signBackItem,
    ];

    this.buildSettings();
  }

  private buildSettings(): void {
    const s = this.hosts.SettingsHost;
    panel(s, "SettingsFrame", 22, 17, { rim: withAlpha(TEXT, 0.9), fill: new vec4(0.3, 0.4, 0.5, 0.12) });
    const c = child(s, "SettingsContent");
    setLocal(c, 0, 0, 0.3);
    const title = label(c, "SettingsTitle", "Settings", 1.0, { boxW: 20 });
    setLocal(title.getSceneObject(), 0, 6.8, 0);
    const mk = (name: string, onTap: () => void) => {
      const b = button(c, name, "", 10, 5.5, onTap, "Secondary", 32);
      this.settingsBtns[name] = b;
      return { obj: b.getSceneObject(), w: 10, h: 5.5 };
    };
    const items = [
      mk("TextSizeButton", () => this.cycle("text", ["S", "M", "L"])),
      mk("ContrastButton", () => this.cycle("contrast", ["Dim", "Bright"])),
      mk("CardHeightButton", () => this.cycle("height", ["Low", "Mid"])),
      mk("ReduceMotionButton", () => {
        this.settings.reduceMotion = !this.settings.reduceMotion;
        this.applySettings();
      }),
    ];
    const gridHost = child(c, "SettingsGrid");
    for (const i of items) i.obj.setParent(gridHost);
    setLocal(gridHost, 0, 0.6, 0);
    grid(items, 2, 0.8, 0.8);
    const close = button(c, "SettingsCloseButton", "Done", 9, 4.5, () => this.toggleSettings(), "Primary", 36);
    setLocal(close.getSceneObject(), 0, -6, 0);
    s.enabled = false;
  }

  private buildPartnerZone(): void {
    buildPartnerStandIn(this.hosts.PartnerFigure);
    const stripT = this.hosts.LetterStripHost.getTransform();
    const handT = this.hosts.PartnerHand.getTransform();
    const handInStrip = handT.getLocalPosition().sub(stripT.getLocalPosition());
    this.strip = new LetterStripView(this.hosts.LetterStripHost, handInStrip);

    this.partnerSignsBtn = button(
      this.hosts.PartnerSignsHost,
      "PartnerSignsButton",
      "▶ Partner signs (DEMO clip)",
      22,
      7,
      () => this.partnerSigns(),
      "PrismGhost",
      44,
    );
    this.askRepeatBtn = button(this.hosts.AskRepeatHost, "AskRepeatButton", "Ask to repeat", 14, 7, () => this.askRepeat(), "Primary", 44);
  }

  private buildNowPill(): void {
    const root = child(this.hosts.NowPillHost, "NowPill");
    const frame = panel(root, "NowPillFrame", 12, 2.5, { radius: 1.25, rim: withAlpha(MINT, 0.9) });
    const text = label(root, "NowPillText", "", 0.8, { boxW: 30 });
    setLocal(text.getSceneObject(), 0, 0, 0.2);
    this.nowPill = { root, text, frame };
  }

  // ───────────────────────────── actions ─────────────────────────────

  private cmd(c: Command): void {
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
    print("[Closer] DEMO clip: " + MAYA_WITH_UNCLEAR.title);
  }

  private askRepeat(): void {
    if (this.partnerClip.repeat()) print("[Closer] Ask to repeat → partner repeats the letter (DEMO clip)");
  }

  private gotIt(): void {
    this.dismissedCard = this.shownCard;
    this.path.hide();
    this.card.fold();
    this.dirty = true;
  }

  private stopAndClear(): void {
    this.partnerClip.stop();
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
    // Card height: Low = 22° below eye level, Mid = 12°. 45 cm keeps every control in
    // arm reach (LEAF IK finding at the brief's 55 cm) and the zone inside the field of view.
    const deg = s.height === "Mid" ? 12 : 22;
    const r = 45;
    const rad = (deg * Math.PI) / 180;
    setLocal(this.hosts.HandZone, 0, -r * Math.sin(rad), -r * Math.cos(rad));
    this.faceBodyHostsToEye();
    const rm = s.reduceMotion;
    if (this.card) this.card.reduceMotion = rm;
    if (this.path) this.path.reduceMotion = rm;
    if (this.strip) this.strip.reduceMotion = rm;
    const b = this.settingsBtns;
    if (b.TextSizeButton) {
      setButtonText(b.TextSizeButton, "Text: " + s.text);
      setButtonText(b.ContrastButton, "Contrast: " + s.contrast);
      setButtonText(b.CardHeightButton, "Cards: " + s.height);
      setButtonText(b.ReduceMotionButton, "Reduce motion: " + (rm ? "On" : "Off"));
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
    // Body-locked rig: follows head position and yaw (not pitch), lazily.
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
    this.followHead(dt);
    this.partnerClip.update(dt);
    if (this.dirty) {
      this.dirty = false;
      this.render(this.snap || this.conversation.snapshot());
    }
    const s = this.snap || this.conversation.snapshot();
    this.card.update(dt);
    this.strip.update(dt);
    if (this.glyph.update(dt)) this.dirty = true; // chips return after the tiles finish
    this.updateFuse(dt);
    this.path.update(dt, this.headPose(), this.partnerHeadPos());
    if (this.path.phase !== "hidden" && s.turn !== "wearer") this.path.hide();
  }

  // ───────────────────────────── render from snapshot ─────────────────────────────

  private render(s: Snapshot): void {
    const active = s.phase === "active" || s.phase === "paused";
    const wearer = s.turn === "wearer";

    // Start + consent. Nothing listens or watches before "I agree" (core enforces it).
    this.hosts.StartHost.enabled = s.phase === "idle" || s.phase === "stopped";
    this.hosts.ConsentHost.enabled = s.phase === "consent";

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
      if (spelling && spelling.steps.length > 0) this.glyph.play(spelling, "Fingerspell: " + spelling.word.toUpperCase());
    }
    if (!s.card || !active) {
      if (this.shownCard) this.card.fold();
      this.shownCard = null;
      if (!active) this.path.hide();
    }
    this.hosts.GotItHost.enabled = active && wearer && !!this.shownCard && this.shownCard !== this.dismissedCard;

    // Echo ("Sign it back"): glyph tiles spell the confirmed word.
    if (s.echo && s.echo !== this.lastEcho) {
      this.glyph.play(s.echo, "Sign it back: " + s.echo.word.toUpperCase());
    }
    this.lastEcho = s.echo;
    if (!active && this.glyph.playing) this.glyph.stop();

    // Quick-phrase chips: your turn, hidden while glyph tiles play.
    const showChips = active && wearer && !this.glyph.playing && !this.settingsOpen;
    this.hosts.PhraseHost.enabled = showChips;

    // Letter strip + letter controls: their turn only.
    const theirs = active && !wearer;
    this.hosts.LetterStripHost.enabled = theirs;
    this.hosts.LetterControlsHost.enabled = theirs && !this.settingsOpen;
    const unclear = s.spell.state === "unclear";
    let caption = "";
    if (unclear) caption = "? Unclear — please repeat";
    else if (s.notice && theirs) caption = s.notice;
    this.strip.render(theirs ? s.spell.letters : [], theirs && unclear, caption);

    // Ask to repeat: only beside an unclear tile.
    this.hosts.AskRepeatHost.enabled = theirs && unclear && this.strip.unclearIndex >= 0;
    if (this.hosts.AskRepeatHost.enabled) {
      const p = this.strip.tilePosition(this.strip.unclearIndex);
      const sp = this.hosts.LetterStripHost.getTransform().getLocalPosition();
      setLocal(this.hosts.AskRepeatHost, sp.x + p.x + 11, sp.y + p.y, sp.z + 1);
    }

    // Partner stand-in controls.
    this.hosts.PartnerSignsHost.enabled = active;

    // Controls column.
    this.hosts.ControlsHost.enabled = active && !this.settingsOpen;
    this.signBackItem.obj.enabled = active && wearer && !!s.lastConfirmed;
    setButtonText(this.turnBtn, wearer ? "Their turn" : "Your turn");
    this.controlItems[1].obj.enabled = active;
    stack(this.hosts.ControlsHost, this.controlItems, "row", 0.6);
    this.hosts.SettingsHost.enabled = this.settingsOpen;

    // Thread (stays for the session; wiped by Stop & clear).
    this.thread.render(s.thread);
    // Confirmed name: the letters "fuse" into a chip that docks in the thread.
    if (s.lastConfirmed && s.lastConfirmed !== this.lastConfirmedSeen) this.startFuse(s.lastConfirmed);
    this.lastConfirmedSeen = s.lastConfirmed;
    this.hosts.ThreadHost.enabled = s.thread.length > 0;

    this.renderNowPill(s);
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

  private renderNowPill(s: Snapshot): void {
    let text = "";
    let anchor: SceneObject = this.hosts.HandZone;
    let local = new vec3(0, 12.6, 0.5);
    let scale = 1;
    let color = MINT;
    const wearer = s.turn === "wearer";
    switch (s.phase) {
      case "idle":
      case "stopped":
        text = "Pinch Start to begin";
        anchor = this.hosts.StartHost;
        local = new vec3(0, 6.2, 0.5);
        scale = 80 / 45; // same angular size as at the hands
        color = DIM;
        break;
      case "consent":
        text = "Ask first · then pinch I agree";
        anchor = this.hosts.ConsentHost;
        local = new vec3(0, 10.8, 0.5);
        scale = 80 / 45;
        color = DIM;
        break;
      case "paused":
        text = "⏸ Paused";
        break;
      case "active":
        if (!s.online) text = "⚠ Offline — cards may be stale";
        else if (wearer) text = s.card ? "Mic on · sign it, then Got it" : "Mic on · speak or pick a phrase";
        else {
          text = s.spell.state === "unclear" ? "Unclear · ask them to repeat" : "Watching their hands · ✓ when done";
          anchor = this.hosts.PartnerRoot;
          const sp = this.hosts.LetterStripHost.getTransform().getLocalPosition();
          local = new vec3(sp.x, sp.y + 7.5, sp.z + 0.5);
          scale = 120 / 45;
          color = AMBER;
        }
        break;
    }
    const root = this.nowPill.root;
    const at = anchor.getTransform();
    root.getTransform().setWorldPosition(at.getWorldTransform().multiplyPoint(local));
    root.getTransform().setWorldRotation(at.getWorldRotation());
    root.getTransform().setWorldScale(new vec3(scale, scale, scale));
    this.nowPill.text.text = text;
    // Pill hugs its text: 12 × 2.5 cm minimum (brief), wider for longer states.
    this.nowPill.frame.size = new vec2(Math.max(12, text.length * 0.5 + 2), 2.5);
    this.nowPill.frame.borderColor = additive(withAlpha(color, 0.9));
    root.enabled = text.length > 0;
  }
}
