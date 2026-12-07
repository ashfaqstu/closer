/**
 * Closer Live: the whole two-way conversation on a camera that sees hands
 * (a phone on the forehead streamed into Lens Studio as a webcam; later the
 * Specs cameras).
 *
 *   Start → consent → YOUR TURN: pick a phrase → reviewed-draft sign card
 *                     (names come with fingerspelling pictures; "Practise" checks
 *                     your own hand letter by letter)
 *                   → THEIR TURN: the partner fingerspells toward the camera →
 *                     live letters go through the no-guess LetterBuffer →
 *                     ⌫ / space / clear / ✓ confirm
 *                   → "Sign it back": the checker coaches you through their name
 *                   → Pause / Stop & clear at any time.
 *
 * All decisions come from the tested core: Conversation (session, consent,
 * turns, letters, thread), LiveLetterFeed (hand features → observations),
 * SignCoach (practice). This component reads the hand and draws.
 *
 * Controls: a ring follows the pinch point. Buttons sit along the top of the
 * view (a forehead camera loses the hand near the bottom). Pinch on a button,
 * or hold the ring on it for a second, to press it.
 *
 * Speech: on your turn the AsrModule listens to the wearer (the core turns the
 * mic on and off). Partial text shows as you speak; the final text picks a card.
 * ASR needs internet and, in Lens Studio, sign-in. When it can't run, the HUD
 * says so and the phrase buttons do the same job.
 */

import {
  CoachState,
  FINGER_NAMES,
  HANDSHAPE_TUNING,
  HandFeatures,
  handFeatures,
  HandJoints,
  P3,
  PinchDetector,
  recognizeLetter,
  SignCoach,
  SUPPORTED_HANDSHAPES,
} from "../CloserCore/handshape";
import { Conversation, Snapshot } from "../CloserCore/conversation";
import { PHRASE_BANK } from "../CloserCore/data/phraseBank";
import { canCheckWord, LIVE_LETTERS, LiveLetterFeed } from "../CloserCore/liveLetters";
import { Earcon, Effect } from "../CloserCore/types";
import { RoundedRectangle } from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle";
import { additive, child, label, setLocal, setTextScale, withAlpha, MINT, AMBER, TEXT } from "../Closer/Look";
import { glass, Glass } from "./Glass";

/** DEV ONLY: start on one screen for layout checks ("" in every commit). */
const DEV_SHOW: string = "";
const PRACTICE_WORDS = ["RAFI", "MAYA"];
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
/** Earcons made offline with build-sfx (Assets/GeneratedSFX). */
const SFX: Partial<Record<Earcon, AudioTrackAsset>> = {
  letter: requireAsset("../../GeneratedSFX/letter_tick.wav") as AudioTrackAsset,
  unclear: requireAsset("../../GeneratedSFX/unclear_down.wav") as AudioTrackAsset,
  word_confirmed: requireAsset("../../GeneratedSFX/confirm_chime.wav") as AudioTrackAsset,
  card_ready: requireAsset("../../GeneratedSFX/card_whoosh.wav") as AudioTrackAsset,
};
/** Phrase buttons on your turn (the voice-free path). The third button changes with context. */
const QUICK: { name: string; text: string; id?: string; say?: string }[] = [
  { name: "SayHello", text: "Hello", id: "hello" },
  { name: "SayName", text: "My name is Rafi", say: "My name is Rafi" },
  { name: "SayThanks", text: "Thank you", id: "thank-you" },
];

const SMOOTH = 0.45; // share of the new joint position used each frame
const DESIGN_W = 24; // HUD is laid out 24 units wide, then scaled to fit the camera's view
const JOINT_NAMES: Record<keyof HandJoints, string[]> = {
  wrist: ["wrist"],
  thumb: ["thumb-0", "thumb-1", "thumb-2", "thumb-3"],
  index: ["index-0", "index-1", "index-2", "index-3"],
  middle: ["mid-0", "mid-1", "mid-2", "mid-3"],
  ring: ["ring-0", "ring-1", "ring-2", "ring-3"],
  pinky: ["pinky-0", "pinky-1", "pinky-2", "pinky-3"],
};
const RED = new vec4(1, 0.45, 0.45, 1);
const GREY = new vec4(0.75, 0.8, 0.85, 1);
const DWELL_S = 1.1; // hold the ring on a button this long to press it
const DWELL_GRACE_S = 0.25; // ring may slip off a button this long without losing the fill
const HIT_PAD_X = 0.15, HIT_PAD_Y = 0.6; // easier hits than the drawn button
const BH = 2.4; // button height
const BIG_X = -5.0, HOLD_Y = -1.2, HOLD_W = 3.8; // practice: big letter and its hold bar, in coach-card units
const MAX_TILES = 10;
const NAME_SLOTS = 6;
const NAME_ROW_Y = -2.95; // sign card: fingerspelling pictures row (card is 9 high)

type Screen = "idle" | "consent" | "you" | "them" | "paused" | "stopped" | "practice";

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
  fill: RoundedRectangle;
  fillObj: SceneObject;
  group: SceneObject;
}

const capFirst = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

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
  convo: Conversation;
  snap: Snapshot;
  state: CoachState | null = null;
  features: HandFeatures | null = null;
  seen: string | null = null;
  screen: Screen = "idle";
  /** Speech: "off" | "starting" | "listening" | "unavailable". */
  speech = "off";
  private speechWhy = "";
  private asrModule: AsrModule | null = null;
  private asrWanted = false;
  /** Feed live letters from hand tracking. Tests turn it off and feed observations themselves. */
  liveInput = true;

  private smooth: Record<string, P3> = {};
  private trackers: { t: ObjectTracking3D; joints: Record<string, SceneObject>; side: string }[] = [];
  /** Which hand is being read: "right", "left" or "". */
  hand = "";
  private feed = new LiveLetterFeed();
  private coach = new SignCoach(600, 200);
  /** Practice overlay: which word, and whether it came from the session (back returns there). */
  private practice: { word: string; free: boolean } | null = null;
  private freeWordIndex = 0;
  // Any hand shape may pinch: a press only counts over a button.
  private pinch = new PinchDetector(HANDSHAPE_TUNING, { anyShape: true });
  private dwellBtn: HudButton | null = null;
  private dwell = 0;
  private dwellAway = 0;
  /** Button already pressed by dwell; the ring must leave it before it can dwell again. */
  private dwellLatched: HudButton | null = null;
  private textSize = 1; // index into TEXT_SIZES
  private readonly TEXT_SIZES = [
    { label: "S", scale: 0.85 },
    { label: "M", scale: 1 },
    { label: "L", scale: 1.2 },
  ];

  private hud: SceneObject;
  private scale = 1;
  private halfH = 20;
  /** HUD y below which a hand counts as signing (above it, it is reaching for buttons). */
  private controlLine = 0;
  private cursor: SceneObject;
  private cursorRing: RoundedRectangle;
  private cursorDot: RoundedRectangle;
  private buttons: HudButton[] = [];
  private btn: Record<string, HudButton> = {};
  private groups: Record<string, SceneObject> = {};
  private audio: AudioComponent | null = null;

  // shared pieces
  private statusText: Text;
  private noticePill: Glass;
  private noticeText: Text;
  private threadText: Text;
  // info panel (idle / consent / paused / stopped)
  private infoPanel: Glass;
  private infoTitle: Text;
  private infoBody: Text;
  // your turn: sign card
  private cardPanel: Glass;
  private cardCaption: Text;
  private cardBadge: Text;
  private cardEnglish: Text;
  private cardGloss: Text;
  private cardParams: Text[] = [];
  private cardFoot: Text;
  private nameImgs: { obj: SceneObject; img: RoundedRectangle; imgObj: SceneObject; letter: Text }[] = [];
  // their turn: live letters
  private spellPanel: Glass;
  private tiles: { letter: Text; conf: Text }[] = [];
  private seeingText: Text;
  private spellHelp: Text;
  // practice
  private practiceRoot: SceneObject;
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
  private textCache = new Map<Text, string>();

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

    // Live letters are real recognition (demo: false). All phrase cards are still
    // drafts awaiting Deaf review, so they may show, always badged UNREVIEWED.
    this.convo = new Conversation({
      bank: PHRASE_BANK,
      demo: false,
      autoTurn: true,
      letterConfig: { supported: LIVE_LETTERS, window: 5, agree: 4 },
      resolveOptions: { allowUnreviewed: true },
      now: () => getTime() * 1000,
    });
    this.snap = this.convo.snapshot();
    this.convo.on((m) => {
      if (m.type === "snapshot") this.snap = m.snapshot;
      else if (m.type === "effect") this.onEffect(m.effect);
      else if (m.type === "result") {
        const e = m.event;
        print(`[Closer] result ${e.mode} ${e.status}${e.isFinal ? " final" : ""}: "${e.outputText || e.inputText}"`);
      }
    });

    this.audio = this.getSceneObject().createComponent("Component.AudioComponent") as AudioComponent;
    try {
      this.asrModule = require("LensStudio:AsrModule") as AsrModule;
    } catch (e) {
      this.asrModule = null;
      this.speechWhy = "no speech module here";
    }
    this.buildHud();
    this.render();
    this.createEvent("UpdateEvent").bind(() => this.tick());
    print(`[SignCheck] ready · Closer Live · readable letters ${LIVE_LETTERS}`);
    if (DEV_SHOW) {
      const ev = this.createEvent("DelayedCallbackEvent");
      ev.bind(() => this.devShow(DEV_SHOW));
      ev.reset(0.5);
    }
  }

  /** DEV ONLY: drive to one screen for a layout screenshot. */
  private devShow(screen: string): void {
    this.liveInput = false;
    let t = getTime() * 1000;
    const feed = (l: string | null, ms: number, vis = true) => {
      for (const end = t + ms; t < end; t += 66)
        this.convo.observeLetter(vis ? { t, handVisible: true, quality: "ok", letter: l, confidence: l ? 0.9 : 0 } : { t, handVisible: false });
    };
    this.press("StartButton");
    if (screen === "consent") return;
    this.press("AgreeButton");
    this.press("SayHello");
    if (screen === "you") return;
    this.press("SayName");
    if (screen === "name") return;
    if (screen === "practice") return void this.press("ContextButton");
    this.press("TurnButton");
    if (screen === "unclear") return void (feed("M", 700), feed(null, 200, false), feed(null, 2000));
    for (const l of ["M", "A", "Y"]) feed(l, 700), feed(null, 200, false);
    if (screen === "them") return;
    feed("A", 700);
    this.press("ConfirmButton");
  }

  /** Speech hook (AsrModule onTranscriptionUpdateEvent) for a signed-in build. */
  asr(text: string, isFinal: boolean): void {
    this.convo.asr(text, isFinal);
  }

  private onEffect(e: Effect): void {
    if (e.type === "play_earcon") this.play(SFX[e.earcon]);
    else if (e.type === "start_mic") this.startSpeech();
    else if (e.type === "stop_mic") this.stopSpeech();
    else if (e.type === "clear_buffers" || e.type === "start_camera" || e.type === "stop_camera") this.feed.reset();
    print(`[Closer] effect ${e.type === "play_earcon" ? "earcon " + e.earcon : e.type}`);
  }

  // ───────── speech (AsrModule) ─────────

  private startSpeech(): void {
    this.asrWanted = true;
    if (!this.asrModule) {
      this.speech = "unavailable";
      print(`[Closer] speech unavailable: ${this.speechWhy}`);
      return;
    }
    try {
      const o = AsrModule.AsrTranscriptionOptions.create();
      o.mode = AsrModule.AsrMode.HighAccuracy;
      o.silenceUntilTerminationMs = 1200;
      o.onTranscriptionUpdateEvent.add((ev: AsrModule.TranscriptionUpdateEvent) => {
        if (!this.asrWanted) return;
        this.speech = "listening";
        if (ev.isFinal) print(`[Closer] heard (final): "${ev.text}"`);
        if (ev.text.trim().length > 0) this.convo.asr(ev.text, ev.isFinal);
      });
      o.onTranscriptionErrorEvent.add((code: AsrModule.AsrStatusCode) => {
        this.speech = "unavailable";
        this.speechWhy =
          code === AsrModule.AsrStatusCode.Unauthenticated
            ? "sign in to Lens Studio"
            : code === AsrModule.AsrStatusCode.NoInternet
              ? "no internet"
              : "speech service error";
        print(`[Closer] speech error ${code}: ${this.speechWhy}`);
      });
      this.asrModule.startTranscribing(o);
      this.speech = "listening";
      print("[Closer] speech: listening");
    } catch (e) {
      this.speech = "unavailable";
      this.speechWhy = "speech could not start here";
      print(`[Closer] speech could not start: ${e}`);
    }
  }

  private stopSpeech(): void {
    this.asrWanted = false;
    if (this.speech === "listening" && this.asrModule) {
      try {
        this.asrModule.stopTranscribing();
      } catch (e) {
        print(`[Closer] speech stop: ${e}`);
      }
    }
    if (this.speech !== "unavailable") this.speech = "off";
  }

  // ───────── per frame ─────────

  private tick(): void {
    const dtMs = getDeltaTime() * 1000;
    const h = this.readHand();
    this.features = h ? handFeatures(h) : null;
    this.seen = this.features ? recognizeLetter(this.features) : null;
    this.logShape();

    const cur = h ? this.cursorLocal(h) : null;
    const reaching = !!cur && cur.y > this.controlLine;

    // Their turn: live letters into the no-guess buffer. A hand up among the
    // buttons is the wearer reaching for a control, not the partner signing.
    const s = this.snap;
    if (this.liveInput && !this.practice && s.phase === "active" && s.mode === "fingerspelling_to_text" && s.capture.camera) {
      const obs = this.feed.sample(reaching ? null : this.features, getTime() * 1000);
      if (obs) this.convo.observeLetter(obs);
    }

    if (this.practice) this.tickPractice(dtMs);

    // Pinch cursor and buttons.
    const p = this.pinch.update(this.features);
    this.cursor.enabled = !!cur;
    let hover: HudButton | null = null;
    if (cur) {
      setLocal(this.cursor, cur.x, cur.y, 0.3);
      hover =
        this.buttons.find(
          (b) =>
            b.group.enabled &&
            b.g.obj.enabled &&
            Math.abs(cur.x - b.x) <= b.w / 2 + HIT_PAD_X &&
            Math.abs(cur.y - b.y) <= b.h / 2 + HIT_PAD_Y,
        ) || null;
      const on = p.down || !!hover;
      this.cursorRing.borderColor = additive(on ? MINT : withAlpha(TEXT, 0.9));
      this.cursorDot.backgroundColor = additive(p.down ? MINT : withAlpha(TEXT, 0.5));
      const sc = p.down ? 0.7 : hover ? 1.25 : 1;
      this.cursor.getTransform().setLocalScale(new vec3(sc, sc, sc));
    }
    if (p.pressed) {
      if (hover) this.pressButton(hover, "pinch");
      else print("[SignCheck] pinch (not on a button)");
    }
    this.updateDwell(hover, dtMs / 1000);
    for (const b of this.buttons) {
      b.flash = Math.max(0, b.flash - dtMs / 1000);
      if (b.flash > 0) b.g.setGlow(withAlpha(MINT, 0.55));
      else if (b === hover) b.g.setGlow(withAlpha(TEXT, 0.25));
      else b.g.setGlow(null);
      const f = b === this.dwellBtn ? Math.min(1, this.dwell / DWELL_S) : 0;
      b.fillObj.enabled = f > 0.02;
      if (f > 0.02) {
        const w = b.w * f;
        b.fill.size = new vec2(w, b.h);
        b.fill.cornerRadius = Math.min(b.h / 2, w / 2);
        setLocal(b.fillObj, -b.w / 2 + w / 2, 0, 0.012);
      }
    }

    this.celebrate = Math.max(0, this.celebrate - dtMs / 1000);
    this.render();
  }

  private tickPractice(dtMs: number): void {
    const prevIndex = this.state ? this.state.index : 0;
    this.state = this.coach.update(this.features, dtMs);
    if (this.state.justMatched) {
      print(`[SignCheck] ✓ ${this.state.word[prevIndex]} (${this.state.word})`);
      this.celebrate = 0.6;
      this.play(this.state.done ? this.doneSound || SFX.word_confirmed : this.matchSound || SFX.letter);
    }
    if (this.state.done && !this.doneLogged) {
      this.doneLogged = true;
      print(`[SignCheck] word done: ${this.state.word}`);
    }
  }

  private pressButton(b: HudButton, how: string): void {
    print(`[SignCheck] ${how} → ${b.name}`);
    b.flash = 0.35;
    this.dwellBtn = null;
    this.dwell = 0;
    this.dwellLatched = b;
    b.onPress();
    this.render();
  }

  /** Hold-to-press: the ring resting on a button fills it, then presses it. */
  private updateDwell(hover: HudButton | null, dt: number): void {
    if (hover !== this.dwellLatched) this.dwellLatched = null;
    // Don't press buttons while the hand is holding a practice letter.
    const holding = !!this.practice && !!this.state && this.state.hold > 0;
    const target = hover && hover !== this.dwellLatched && !holding ? hover : null;
    if (target && target === this.dwellBtn) {
      this.dwell += dt;
      this.dwellAway = 0;
    } else if (target) {
      this.dwellBtn = target;
      this.dwell = dt;
      this.dwellAway = 0;
    } else if (this.dwellBtn) {
      this.dwellAway += dt;
      if (this.dwellAway > DWELL_GRACE_S || holding) {
        this.dwellBtn = null;
        this.dwell = 0;
      }
    }
    if (this.dwellBtn && this.dwell >= DWELL_S) this.pressButton(this.dwellBtn, "hold");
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

  private cmd(c: Parameters<Conversation["command"]>[0]): void {
    const g = this.convo.command(c, "ui");
    if (!g.ok) print(`[Closer] ${c} refused: ${g.reason}`);
  }

  private startPractice(word: string, free: boolean): void {
    this.practice = { word, free };
    this.doneLogged = false;
    this.state = this.coach.start(word);
    print(`[SignCheck] practise ${word}${free ? " (free)" : ""}`);
  }

  private endPractice(): void {
    this.practice = null;
    this.state = null;
  }

  /** Context button on your turn: answer their name, practise yours, or a third phrase. */
  private contextAction(): { text: string; run: () => void } {
    const s = this.snap;
    const last = s.thread.length ? s.thread[s.thread.length - 1] : null;
    if (s.lastConfirmed && last && last.who === "partner" && canCheckWord(s.lastConfirmed)) {
      const w = s.lastConfirmed.toUpperCase();
      return {
        text: `Sign ${w} back`,
        run: () => {
          this.cmd("echo");
          this.startPractice(w, false);
        },
      };
    }
    const c = s.card;
    if (c && c.kind === "phrase" && c.name && canCheckWord(c.name)) {
      const w = c.name.toUpperCase();
      return { text: `Practise ${w}`, run: () => this.startPractice(w, false) };
    }
    if (c && c.kind === "unmatched" && c.candidates.length) {
      const w = c.candidates[0];
      return { text: `Fingerspell ${w.toUpperCase()}`, run: () => this.convo.fingerspellWord(w) };
    }
    if (c && c.kind === "fingerspell" && canCheckWord(c.word)) {
      const w = c.word.toUpperCase();
      return { text: `Practise ${w}`, run: () => this.startPractice(w, false) };
    }
    return { text: "Nice to meet you", run: () => this.convo.choosePhrase("nice-to-meet-you") };
  }

  /** Test hook: press a HUD button by name, as a pinch would. */
  press(name: string): boolean {
    const b = this.btn[name];
    if (!b || !b.group.enabled || !b.g.obj.enabled) return false;
    this.pressButton(b, "test");
    return true;
  }

  // ───────── HUD ─────────

  private buildHud(): void {
    const cam = this.camera.getSceneObject();
    this.hud = child(cam, "SignCheckHUD");
    setLocal(this.hud, 0, 0, -this.hudDistance);

    // Fit a 24-unit-wide layout into whatever the camera sees at this distance.
    const halfH = this.hudDistance * Math.tan(this.camera.fov / 2);
    const halfW = halfH * this.camera.aspect;
    this.scale = Math.min(1.4, (2 * halfW * 0.94) / DESIGN_W);
    this.halfH = halfH / this.scale;
    this.hud.getTransform().setLocalScale(new vec3(this.scale, this.scale, this.scale));
    print(`[SignCheck] view ${(2 * halfW).toFixed(1)} × ${(2 * halfH).toFixed(1)} cm at ${this.hudDistance} cm · HUD scale ${this.scale.toFixed(2)}`);

    const top = this.halfH;
    const statusY = top - 0.55;
    const rowA = top - 1.15 - BH / 2;
    const rowB = rowA - BH - 0.35;
    const contentA = rowA - BH / 2 - 0.5; // top of content when only row A is used
    const contentB = rowB - BH / 2 - 0.5; // top of content under both rows
    this.controlLine = contentB + 0.3;

    // Status line: capture state in words (never colour alone).
    this.statusText = label(this.hud, "StatusLine", "", 0.36, { color: withAlpha(TEXT, 0.85), boxW: 23 });
    setLocal(this.statusText.getSceneObject(), 0, statusY, 0.1);

    // ── button groups ──
    this.row("Idle", rowA, [
      { name: "StartButton", text: "Start", run: () => this.cmd("start") },
      { name: "PractiseButton", text: "Practise letters", run: () => this.startPractice(PRACTICE_WORDS[this.freeWordIndex], true) },
      { name: "TextSizeButton", text: "Text: M", run: () => this.cycleTextSize() },
    ]);
    this.row("Consent", rowA, [
      { name: "AgreeButton", text: "I agree — start", run: () => this.cmd("accept_consent") },
      { name: "DeclineButton", text: "Not now", run: () => this.cmd("decline_consent") },
    ]);
    this.row(
      "Session",
      rowA,
      [
        { name: "TurnButton", text: "Their turn ▶", run: () => this.cmd("switch_direction") },
        { name: "RepeatButton", text: "Repeat", run: () => this.cmd("repeat") },
        { name: "PinButton", text: "Pin", run: () => this.cmd("pin") },
        { name: "PauseButton", text: "Pause", run: () => this.cmd("pause") },
        { name: "StopButton", text: "Stop", run: () => this.cmd("stop") },
      ],
      0.5,
    );
    this.row("You", rowB, [
      ...QUICK.map((q) => ({
        name: q.name,
        text: q.text,
        run: () => {
          // A phrase button stands in for speech; "my name is …" goes through the
          // same resolver speech would use, so the name gets its fingerspelling.
          if (q.say) this.convo.asr(q.say, true);
          else if (q.id) this.convo.choosePhrase(q.id);
        },
      })),
      { name: "ContextButton", text: "", run: () => this.contextAction().run() },
    ]);
    this.row("Them", rowB, [
      { name: "BackspaceButton", text: "⌫ Delete", run: () => this.cmd("backspace") },
      { name: "SpaceButton", text: "Space", run: () => this.cmd("word_break") },
      { name: "ClearButton", text: "Clear", run: () => this.cmd("clear") },
      { name: "ConfirmButton", text: "✓ Confirm", run: () => this.cmd("confirm") },
    ]);
    this.row("Paused", rowA, [
      { name: "ResumeButton", text: "Resume", run: () => this.cmd("resume") },
      { name: "PausedStopButton", text: "Stop & clear", run: () => this.cmd("stop") },
    ]);
    this.row("Stopped", rowA, [
      { name: "RestartButton", text: "Start again", run: () => this.cmd("start") },
      { name: "StoppedPractiseButton", text: "Practise letters", run: () => this.startPractice(PRACTICE_WORDS[this.freeWordIndex], true) },
    ]);
    this.row("Practice", rowA, [
      { name: "BackButton", text: "◀ Back", run: () => this.endPractice() },
      { name: "AgainButton", text: "↺ Again", run: () => this.practice && this.startPractice(this.practice.word, this.practice.free) },
      { name: "SkipButton", text: "Skip ▶", run: () => (this.state = this.coach.skip()) },
      {
        name: "WordButton",
        text: "Next word",
        run: () => {
          this.freeWordIndex = (this.freeWordIndex + 1) % PRACTICE_WORDS.length;
          this.startPractice(PRACTICE_WORDS[this.freeWordIndex], true);
        },
      },
    ]);

    // ── info panel ──
    const infoH = 8;
    this.infoPanel = glass(this.hud, "InfoPanel", 23, infoH, { radius: 1.4 });
    setLocal(this.infoPanel.obj, 0, contentA - infoH / 2, 0);
    this.infoTitle = label(this.infoPanel.obj, "InfoTitle", "", 1.0, { boxW: 21, align: "left" });
    setLocal(this.infoTitle.getSceneObject(), 0, infoH / 2 - 1.3, 0.1);
    this.infoBody = label(this.infoPanel.obj, "InfoBody", "", 0.5, { boxW: 21, boxH: 5, wrap: true, align: "left", color: withAlpha(TEXT, 0.92) });
    setLocal(this.infoBody.getSceneObject(), 0, -0.9, 0.1);

    // ── your turn: sign card ──
    const cardH = 9;
    this.cardPanel = glass(this.hud, "SignCardPanel", 23, cardH, { radius: 1.4 });
    setLocal(this.cardPanel.obj, 0, contentB - cardH / 2, 0);
    const C = (name: string, text: string, cap: number, x: number, y: number, opts = {}) => {
      const t = label(this.cardPanel.obj, name, text, cap, opts);
      setLocal(t.getSceneObject(), x, y, 0.1);
      return t;
    };
    this.cardCaption = C("CardCaption", "YOUR TURN · SIGN THIS", 0.36, -5.5, cardH / 2 - 0.75, { color: withAlpha(TEXT, 0.7), align: "left", boxW: 11 });
    this.cardBadge = C("CardBadge", "", 0.34, 5.5, cardH / 2 - 0.75, { color: AMBER, align: "right", boxW: 11 });
    this.cardEnglish = C("CardEnglish", "", 1.0, 0, cardH / 2 - 2.0, { align: "left", boxW: 21 });
    this.cardGloss = C("CardGloss", "", 0.42, 0, cardH / 2 - 3.1, { align: "left", boxW: 21, color: withAlpha(GREY, 0.95) });
    for (let i = 0; i < 5; i++) {
      const col = i % 2, r = Math.floor(i / 2);
      this.cardParams.push(C("CardParam" + i, "", 0.4, col === 0 ? -5.4 : 5.6, cardH / 2 - 4.1 - r * 0.85, { align: "left", boxW: 10.6 }));
    }
    this.cardFoot = C("CardFoot", "", 0.38, 0, -cardH / 2 + 0.6, { boxW: 21, color: withAlpha(TEXT, 0.7) });
    // Fingerspelled name: small handshape pictures, bottom row.
    for (let i = 0; i < NAME_SLOTS; i++) {
      const o = child(this.cardPanel.obj, "NameLetter" + i);
      setLocal(o, 0, NAME_ROW_Y, 0.08);
      const imgObj = child(o, "Img");
      setLocal(imgObj, 0, 0.25, 0);
      const img = imgObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
      img.size = new vec2(2.1, 2.18);
      img.cornerRadius = 0.3;
      img.useTexture = true;
      img.textureMode = "Stretch";
      img.border = false;
      img.blendMode = 1;
      const l = label(o, "Letter", "", 0.45, { boxW: 2.2 });
      setLocal(l.getSceneObject(), 0, -1.15, 0.02);
      o.enabled = false;
      this.nameImgs.push({ obj: o, img, imgObj, letter: l });
    }

    // ── their turn: live letters ──
    const spellH = 6.6;
    this.spellPanel = glass(this.hud, "SpellPanel", 23, spellH, { radius: 1.4 });
    setLocal(this.spellPanel.obj, 0, contentB - spellH / 2, 0);
    const S = (name: string, text: string, cap: number, x: number, y: number, opts = {}) => {
      const t = label(this.spellPanel.obj, name, text, cap, opts);
      setLocal(t.getSceneObject(), x, y, 0.1);
      return t;
    };
    S("SpellCaption", "THEIR TURN · LIVE FINGERSPELLING", 0.36, -5.5, spellH / 2 - 0.75, { color: withAlpha(TEXT, 0.7), align: "left", boxW: 11 });
    S("SpellBadge", "LIVE · phone camera, not yet Specs", 0.34, 5.5, spellH / 2 - 0.75, { color: MINT, align: "right", boxW: 11 });
    for (let i = 0; i < MAX_TILES; i++) {
      const x = -10.1 + i * 2.25;
      this.tiles.push({
        letter: S("Tile" + i, "", 1.3, x, 0.55, { boxW: 2.2 }),
        conf: S("TileConf" + i, "", 0.32, x, -0.95, { boxW: 2.2, color: withAlpha(GREY, 0.9) }),
      });
    }
    this.seeingText = S("SeeingText", "", 0.4, -5.5, -spellH / 2 + 1.35, { align: "left", boxW: 11, color: withAlpha(GREY, 0.95) });
    this.spellHelp = S("SpellHelp", `Readable: ${SUPPORTED_HANDSHAPES.join(" ")} (static letters)`, 0.34, 5.5, -spellH / 2 + 1.35, {
      align: "right",
      boxW: 11,
      color: withAlpha(GREY, 0.8),
    });
    S("SpellNote", "A letter counts once it is held steady. Unsure? It asks again instead of guessing.", 0.32, 0, -spellH / 2 + 0.55, {
      boxW: 21,
      color: withAlpha(TEXT, 0.6),
    });

    // ── notice + thread (under the content) ──
    this.noticePill = glass(this.hud, "NoticePill", 21, 1.7, { radius: 0.85, shadow: false });
    this.noticeText = label(this.noticePill.obj, "NoticeText", "", 0.5, { boxW: 20.4 });
    setLocal(this.noticeText.getSceneObject(), 0, 0, 0.1);
    this.threadText = label(this.hud, "ThreadText", "", 0.38, { boxW: 22, color: withAlpha(TEXT, 0.8) });

    this.buildPractice(contentA);

    // Pinch cursor (last, so it draws on top).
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

  /** Practice (sign checker): coach card + "looks like" card in one row. */
  private buildPractice(top: number): void {
    this.practiceRoot = child(this.hud, "PracticeRoot");
    const cardW = 15.4, cardH = 10.4, refW = 7.6, gap = 0.5;
    const cardY = top - cardH / 2;
    const cardX = -DESIGN_W / 2 + 0.25 + cardW / 2;
    const card = glass(this.practiceRoot, "CoachCard", cardW, cardH, { radius: 1.4 });
    setLocal(card.obj, cardX, cardY, 0);
    const L = (name: string, text: string, cap: number, x: number, y: number, opts = {}) => {
      const t = label(card.obj, name, text, cap, opts);
      setLocal(t.getSceneObject(), x, y, 0.1);
      return t;
    };
    L("CardCaption", "SIGN THIS LETTER", 0.4, -3.4, cardH / 2 - 1.0, { color: withAlpha(TEXT, 0.7), align: "left", boxW: 7 });
    this.bigLetter = L("BigLetter", "R", 3.2, BIG_X, 1.0, { color: TEXT });
    for (let i = 0; i < 6; i++) this.wordLetters.push(L("WordLetter" + i, "", 0.72, 1.2 + i * 1.15, cardH / 2 - 1.05, {}));
    this.howText = L("HowText", "", 0.48, 2.1, 1.2, { align: "left", boxW: 9.8, boxH: 3.8, wrap: true, color: withAlpha(TEXT, 0.92) });
    for (let i = 0; i < 5; i++) this.checkTexts.push(L("Check" + i, "", 0.52, -6.0 + i * 3.0, -2.4, { align: "center", boxW: 3.0 }));
    this.tipText = L("TipText", "", 0.56, 0, -4.0, { boxW: 14.6, color: AMBER });

    const track = child(card.obj, "HoldTrack");
    setLocal(track, BIG_X, HOLD_Y, 0.05);
    const tr = track.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
    tr.size = new vec2(HOLD_W, 0.35);
    tr.cornerRadius = 0.175;
    tr.backgroundColor = additive(withAlpha(TEXT, 0.18));
    this.holdBarObj = child(card.obj, "HoldBar");
    this.holdBar = this.holdBarObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
    this.holdBar.size = new vec2(HOLD_W, 0.35);
    this.holdBar.cornerRadius = 0.175;
    this.holdBar.backgroundColor = additive(MINT);

    const refH = cardH;
    const ref = glass(this.practiceRoot, "HandRefCard", refW, refH, { radius: 1.2 });
    setLocal(ref.obj, cardX + cardW / 2 + gap + refW / 2, cardY, 0);
    const refCap = label(ref.obj, "HandRefCaption", "LOOKS LIKE", 0.36, { color: withAlpha(TEXT, 0.7), boxW: 7 });
    setLocal(refCap.getSceneObject(), 0.6, refH / 2 - 0.8, 0.1);
    this.refLetter = label(ref.obj, "HandRefLetter", "R", 0.85, { color: TEXT, boxW: 2.5 });
    setLocal(this.refLetter.getSceneObject(), -refW / 2 + 1.0, refH / 2 - 0.95, 0.1);
    this.refImageObj = child(ref.obj, "HandRefImage");
    setLocal(this.refImageObj, 0, -0.25, 0.08);
    this.refImage = this.refImageObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
    this.refImage.size = new vec2(6.6, 6.84); // 247 × 256 px
    this.refImage.cornerRadius = 0.6;
    this.refImage.useTexture = true;
    this.refImage.textureMode = "Stretch";
    this.refImage.border = false;
    this.refImage.blendMode = 1; // Normal: keep the picture's transparent background (Disabled drew it black)
    const refNote = label(ref.obj, "HandRefNote", "as the other person sees it", 0.28, { color: withAlpha(TEXT, 0.6), boxW: 7 });
    setLocal(refNote.getSceneObject(), 0, -refH / 2 + 0.55, 0.1);

    const seeG = glass(this.practiceRoot, "SeePill", 12, 1.8, { radius: 0.9, shadow: false });
    setLocal(seeG.obj, 0, cardY - cardH / 2 - 1.4, 0);
    this.seeText = label(seeG.obj, "SeeText", "", 0.55, { boxW: 11.5 });
    setLocal(this.seeText.getSceneObject(), 0, 0, 0.1);
    this.practiceRoot.enabled = false;
  }

  /** A row of equal buttons centred across the HUD, in its own group. */
  private row(group: string, y: number, specs: { name: string; text: string; run: () => void }[], cap = 0.58): void {
    const g = child(this.hud, group + "Buttons");
    this.groups[group] = g;
    const gap = 0.3;
    const n = specs.length;
    const w = Math.min(7.4, (23 - gap * (n - 1)) / n);
    const x0 = -((w + gap) * (n - 1)) / 2;
    specs.forEach((s, i) => this.addButton(g, s.name, s.text, x0 + i * (w + gap), y, w, BH, s.run, cap));
    g.enabled = false;
  }

  private addButton(group: SceneObject, name: string, text: string, x: number, y: number, w: number, h: number, onPress: () => void, cap: number): void {
    const g = glass(group, name, w, h, { radius: h / 2 });
    setLocal(g.obj, x, y, 0);
    const fillObj = child(g.obj, name + "_Fill");
    const fill = fillObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
    fill.size = new vec2(w, h);
    fill.cornerRadius = h / 2;
    fill.border = false;
    fill.backgroundColor = additive(withAlpha(MINT, 0.45));
    fillObj.enabled = false;
    const t = label(g.obj, name + "Label", text, cap, { boxW: w - 0.4 });
    setLocal(t.getSceneObject(), 0, 0, 0.1);
    const b: HudButton = { name, g, text: t, x, y, w, h, onPress, flash: 0, fill, fillObj, group };
    this.buttons.push(b);
    this.btn[name] = b;
  }

  private cycleTextSize(): void {
    this.textSize = (this.textSize + 1) % this.TEXT_SIZES.length;
    const ts = this.TEXT_SIZES[this.textSize];
    setTextScale(ts.scale);
    this.btn.TextSizeButton.text.text = `Text: ${ts.label}`;
  }

  /** Sets text only when it changed (text layout is not free). */
  private put(t: Text, s: string, color?: vec4): void {
    if (this.textCache.get(t) !== s) {
      t.text = s;
      this.textCache.set(t, s);
    }
    if (color) t.textFill.color = color;
  }

  // ───────── render ─────────

  private screenFor(): Screen {
    if (this.practice) return "practice";
    switch (this.snap.phase) {
      case "consent":
        return "consent";
      case "active":
        return this.snap.mode === "speech_to_sign" ? "you" : "them";
      case "paused":
        return "paused";
      case "stopped":
        return "stopped";
      default:
        return "idle";
    }
  }

  private render(): void {
    const s = this.snap;
    const screen = this.screenFor();
    if (screen !== this.screen) {
      print(`[Closer] screen: ${this.screen} → ${screen}`);
      this.screen = screen;
    }
    const show: Record<string, boolean> = {
      Idle: screen === "idle",
      Consent: screen === "consent",
      Session: screen === "you" || screen === "them",
      You: screen === "you",
      Them: screen === "them",
      Paused: screen === "paused",
      Stopped: screen === "stopped",
      Practice: screen === "practice",
    };
    for (const k of Object.keys(this.groups)) if (this.groups[k].enabled !== show[k]) this.groups[k].enabled = show[k];
    const info = screen === "idle" || screen === "consent" || screen === "paused" || screen === "stopped";
    this.infoPanel.obj.enabled = info;
    this.cardPanel.obj.enabled = screen === "you";
    this.spellPanel.obj.enabled = screen === "them";
    this.practiceRoot.enabled = screen === "practice";

    // Status line.
    let status: string;
    if (screen === "practice") status = "PRACTICE · checks your own hand · nothing is recorded";
    else if (s.phase === "active")
      status =
        `${s.turn === "wearer" ? "YOUR TURN" : "THEIR TURN"} · CAMERA: ${s.capture.camera ? "reading hands" : "off"} · ` +
        `SPEECH: ${this.speechLabel()} · nothing saved`;
    else if (s.phase === "paused") status = "PAUSED · camera off · speech off · nothing saved";
    else status = "ASL only · nothing is recorded · live hand reading on this camera (not yet on Specs)";
    this.put(this.statusText, status);

    if (info) this.renderInfo(screen);
    if (screen === "you") this.renderCard();
    if (screen === "them") this.renderSpell();
    if (screen === "practice") this.renderPractice();

    // Session buttons with changing labels.
    if (show.Session) {
      this.put(this.btn.TurnButton.text, s.mode === "speech_to_sign" ? "Their turn ▶" : "◀ Your turn");
      const last = s.thread.length ? s.thread[s.thread.length - 1] : null;
      this.put(this.btn.PinButton.text, last && last.pinned ? "Unpin" : "Pin");
    }
    if (show.You) this.put(this.btn.ContextButton.text, this.contextAction().text);
    if (show.Practice) this.btn.WordButton.g.obj.enabled = !!this.practice && this.practice.free;

    // Notice + thread, under whichever panel is showing.
    const session = screen === "you" || screen === "them";
    this.noticePill.obj.enabled = session;
    this.threadText.getSceneObject().enabled = session && s.thread.length > 0;
    if (session) {
      const panel = screen === "you" ? this.cardPanel : this.spellPanel;
      const py = panel.obj.getTransform().getLocalPosition().y - panel.h / 2 - 1.25;
      setLocal(this.noticePill.obj, 0, py, 0);
      setLocal(this.threadText.getSceneObject(), 0, py - 1.45, 0.1);
      const n = this.noticeFor(screen);
      this.put(this.noticeText, n.text, n.warn ? AMBER : TEXT);
      const items = s.thread.slice(-3).map((t) => `${t.who === "wearer" ? "You" : "Them"}: ${t.text}${t.pinned ? " (pinned)" : ""}`);
      this.put(this.threadText, "Conversation · " + items.join("  ·  "));
    }
  }

  private speechLabel(): string {
    if (this.snap.turn !== "wearer") return "off on their turn";
    if (this.speech === "listening") return "listening";
    if (this.speech === "unavailable") return `unavailable (${this.speechWhy}), use the phrase buttons`;
    return "off";
  }

  private noticeFor(screen: Screen): { text: string; warn: boolean } {
    const s = this.snap;
    if (s.notice) return { text: s.notice, warn: s.status === "unclear" || /unclear|small|hidden|out of view/i.test(s.notice) };
    if (screen === "you") {
      const last = s.thread.length ? s.thread[s.thread.length - 1] : null;
      if (last && last.who === "partner") return { text: `They spelled ${last.text} (confirmed). Sign it back, or pick what to say next.`, warn: false };
      if (s.transcript && !s.transcript.isFinal) return { text: `Hearing: "${s.transcript.text}"…`, warn: false };
      if (s.card) return { text: "Sign it to them. Then pinch Their turn so they can answer.", warn: false };
      if (this.speech === "listening") return { text: 'Say it out loud, e.g. "Thank you" or "My name is Rafi". Or pick a phrase.', warn: false };
      return { text: `Speech is unavailable (${this.speechWhy}). Pick a phrase button instead.`, warn: true };
    }
    switch (s.spell.state) {
      case "no_hand":
        return { text: "Ask them to fingerspell toward your camera, one letter at a time.", warn: false };
      case "unclear":
        return { text: "Unclear — please repeat", warn: true };
      default:
        return { text: s.spell.letters.length ? "Reading… check the letters, then ✓ Confirm." : "Reading… hold each letter steady for a moment.", warn: false };
    }
  }

  private renderInfo(screen: Screen): void {
    const T: Record<string, [string, string]> = {
      idle: [
        "Closer",
        "A little closer to every conversation. You are hearing; your partner signs ASL. Closer shows a sign card for what you want to say, " +
          "and reads their fingerspelled letters live from this camera. You confirm every word.\n" +
          "ASL only · an aid for short exchanges, not an interpreter.",
      ],
      consent: [
        "Before we start",
        "While the session runs, the camera reads the hands in front of you. Nothing is recorded or saved, and nothing is sent anywhere. " +
          "Tell your partner what Closer does before you begin. Stop clears everything at once.",
      ],
      paused: ["Paused", "Camera reading and speech are off. Resume to carry on, or Stop & clear to end and wipe the session."],
      stopped: ["Stopped", "Session cleared: no letters, cards or conversation were kept. Start again whenever you like."],
    };
    const [title, body] = T[screen];
    this.put(this.infoTitle, title);
    this.put(this.infoBody, body);
  }

  private renderCard(): void {
    const c = this.snap.card;
    let english = "", gloss = "", badge = "", foot = "", caption = "YOUR TURN · SIGN THIS";
    const params: string[] = ["", "", "", "", ""];
    let spellWord = "";
    if (!c) {
      caption = "YOUR TURN";
      english = "What do you want to say?";
      gloss = this.speech === "listening" ? "Just say it — or pick a phrase button above." : "Pick a phrase button above.";
    } else if (c.kind === "phrase") {
      english = capFirst(c.card.english) + (c.name ? " " + c.name.toUpperCase() : "");
      gloss = "ASL gloss: " + c.card.gloss;
      const p = c.card.parameters;
      params[0] = "Hand: " + p.handshape.label;
      params[1] = "Where: " + p.location.label;
      params[2] = "Move: " + p.movement.label;
      params[3] = "Palm: " + p.palm.label;
      params[4] = "Face: " + p.face.label;
      badge = c.unreviewed ? "UNREVIEWED DRAFT · awaiting Deaf review" : "Reviewed";
      if (c.name) spellWord = c.name.toUpperCase();
      else foot = "Reference clip pending review. Follow the five parts above.";
    } else if (c.kind === "fingerspell") {
      english = "Fingerspell " + c.word.toUpperCase();
      gloss = c.reason === "name" ? "Names are fingerspelled, one letter at a time." : "No reviewed sign: fingerspell it.";
      spellWord = c.word.toUpperCase();
    } else if (c.kind === "ambiguous") {
      english = "Which did you mean?";
      gloss = c.options.map((o) => o.english).join("  ·  ");
    } else {
      english = `"${c.text}"`;
      gloss = "No reviewed sign for that yet: pick a phrase, or fingerspell a word.";
    }
    if (this.snap.stale) badge = "OUT OF DATE (connection lost)";
    // Spec §03.1: show the recognized English before (and with) the card.
    const tr = this.snap.transcript;
    if (c && tr && tr.isFinal && c.kind === "phrase") caption = `YOU SAID: "${tr.text}"`.slice(0, 60);
    this.put(this.cardCaption, caption);
    this.put(this.cardBadge, badge);
    this.put(this.cardEnglish, english);
    this.put(this.cardGloss, gloss);
    for (let i = 0; i < 5; i++) this.put(this.cardParams[i], params[i]);
    this.put(this.cardFoot, spellWord ? "" : foot);
    const letters = spellWord.replace(/[^A-Z]/g, "").slice(0, NAME_SLOTS).split("");
    for (let i = 0; i < NAME_SLOTS; i++) {
      const slot = this.nameImgs[i];
      const ch = letters[i];
      slot.obj.enabled = !!ch;
      if (!ch) continue;
      setLocal(slot.obj, (i - (letters.length - 1) / 2) * 2.5, NAME_ROW_Y, 0.08);
      const tex = HAND_TEX[ch];
      slot.imgObj.enabled = !!tex;
      if (tex && slot.img.texture !== tex) slot.img.texture = tex;
      this.put(slot.letter, ch);
    }
  }

  private renderSpell(): void {
    const sp = this.snap.spell;
    const letters = sp.letters.slice(-MAX_TILES);
    const unclear = sp.state === "unclear";
    for (let i = 0; i < MAX_TILES; i++) {
      const t = this.tiles[i];
      const l = letters[i];
      if (l) {
        this.put(t.letter, l.char === " " ? "␣" : l.char, TEXT);
        this.put(t.conf, l.char === " " ? "space" : `${Math.round(l.confidence * 100)}% steady`);
      } else if (i === letters.length && unclear) {
        this.put(t.letter, "?", AMBER);
        this.put(t.conf, "unclear");
      } else if (i === letters.length) {
        this.put(t.letter, "_", withAlpha(GREY, 0.5));
        this.put(t.conf, "");
      } else {
        this.put(t.letter, "");
        this.put(t.conf, "");
      }
    }
    const raw = this.feed.raw;
    this.put(this.seeingText, !this.features ? "No hand in view" : raw ? `Seeing: ${raw} (not yet counted)` : "Seeing a hand · no letter yet");
  }

  private renderPractice(): void {
    const s = this.state;
    if (!s || !this.practice) return;
    for (let i = 0; i < this.wordLetters.length; i++) {
      const t = this.wordLetters[i];
      this.put(t, s.word[i] || "", i < s.index ? MINT : i === s.index ? TEXT : withAlpha(GREY, 0.55));
    }
    if (this.practice.free) this.put(this.btn.WordButton.text, `Word: ${PRACTICE_WORDS[(this.freeWordIndex + 1) % PRACTICE_WORDS.length]}`);

    if (s.done) {
      this.put(this.bigLetter, "✓", MINT);
      this.put(this.howText, this.practice.free ? `You spelled ${s.word}! Try the next word, or Again.` : `You spelled ${s.word}! Pinch ◀ Back to carry on the conversation.`);
      this.put(this.tipText, "Well done", MINT);
      for (const c of this.checkTexts) this.put(c, "");
      this.holdBarObj.enabled = false;
    } else {
      this.put(this.bigLetter, s.target, this.celebrate > 0 ? MINT : TEXT);
      this.put(this.howText, s.how || `No checker for ${s.target} yet.`);
      const checks = s.result ? s.result.checks : [];
      for (let i = 0; i < this.checkTexts.length; i++) {
        const c = checks[i];
        const t = this.checkTexts[i];
        if (!c || !s.handSeen) this.put(t, c ? `${c.part} ·` : "", withAlpha(GREY, 0.6));
        else this.put(t, `${c.part} ${c.ok ? "✓" : "✗"}`, c.ok ? MINT : RED);
      }
      this.put(this.tipText, this.celebrate > 0 ? "✓ Nice!" : s.tip, this.celebrate > 0 || (s.result && s.result.ok) ? MINT : AMBER);
      this.holdBarObj.enabled = s.hold > 0;
      const w = Math.max(0.35, HOLD_W * s.hold);
      this.holdBar.size = new vec2(w, 0.35);
      setLocal(this.holdBarObj, BIG_X - HOLD_W / 2 + w / 2, HOLD_Y, 0.08);
    }

    const refKey = s.done ? "" : s.target;
    if (refKey !== this.refShown) {
      this.refShown = refKey;
      const tex = HAND_TEX[refKey];
      this.refImageObj.enabled = !!tex;
      if (tex) this.refImage.texture = tex;
      this.refLetter.text = refKey || "✓";
    }

    if (!this.features) this.put(this.seeText, "No hand yet · hold it up in front of you");
    else if (this.seen) this.put(this.seeText, `I see: ${this.seen}`);
    else {
      const up = FINGER_NAMES.filter((f) => this.features!.state[f] === "extended").length;
      this.put(this.seeText, `I see a hand · ${up} finger${up === 1 ? "" : "s"} up`);
    }
  }
}
