/**
 * Closer Live: the whole two-way conversation on a camera that sees hands
 * (a phone on the forehead streamed into Lens Studio as a webcam; later the
 * Specs cameras).
 *
 * Screen layout (frosted glass, mint accent; the middle stays clear):
 *
 *   LEFT panel: how to sign it        TOP pill: what YOU are saying + status
 *    · a whole-word sign (phrase      OPTIONS button (right): point at it to
 *      bank), handshape picture         highlight, pinch to open a ring of
 *    · or one letter at a time          options around it; pinch one to run it
 *      with picture + checker         BOTTOM pill: what THEY are saying
 *
 * Flow: Start → consent → YOUR TURN (say it or pick a phrase → sign guide)
 *       → THEIR TURN (live letters through the no-guess LetterBuffer, confirm)
 *       → "Sign it back" → Pause / Stop & clear at any time.
 *
 * Controls: a ring follows the index fingertip. Pointing only highlights;
 * only a pinch presses.
 *
 * All decisions come from the tested core: Conversation (session, consent,
 * turns, letters, thread), LiveLetterFeed (hand features → observations),
 * SignCoach (letter checker). This component reads the hand and draws.
 *
 * Speech: on your turn either the laptop's offline recognizer (useLaptopSpeech,
 * tools/local-speech) or Snap's AsrModule (needs internet and Lens Studio
 * sign-in) listens to the wearer. When neither runs, the HUD says so and the
 * phrases in Options do the same job.
 */

import {
  CoachState,
  FINGER_NAMES,
  HandFeatures,
  handFeatures,
  HandJoints,
  P3,
  recognizeLetter,
  SignCoach,
  SUPPORTED_HANDSHAPES,
  checkLetter,
} from "../CloserCore/handshape";
import { CardView, Conversation, Snapshot } from "../CloserCore/conversation";
import { PHRASE_BANK } from "../CloserCore/data/phraseBank";
import { ASL_LEX } from "../CloserCore/data/aslLex";
import { DICTIONARY_CATEGORY, SignDictionary } from "../CloserCore/dictionary";
import { contentWords } from "../CloserCore/phrases";
import { LIVE_LETTERS, LiveLetterFeed } from "../CloserCore/liveLetters";
import { Earcon, Effect } from "../CloserCore/types";
import { RoundedRectangle } from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle";
import { additive, child, label, LabelOpts, setLocal, setTextScale, withAlpha, MINT, AMBER, TEXT } from "../Closer/Look";
import { setTextRect } from "UIKit.lspkg/Scripts/Utility/UIKitUtilities";
import { glass, Glass, MINIMAL } from "./Glass";
import { anchorPose, ghostPose, hasPose, HandView, letterOf, PartCheck, placePose, shapeChecks, J, V2 } from "./GhostHand";

/** One tile of the minimal sign strip. */
interface StripTile {
  obj: SceneObject;
  bg: RoundedRectangle;
  pic: RoundedRectangle;
  picObj: SceneObject;
  picShown: string;
  word: Text;
  check: Text;
  shape: HandView;
  shapeShown: string;
}

/** DEV ONLY: start on one screen for layout checks ("" in every commit). */
const DEV_SHOW: string = "";
const PRACTICE_WORDS = ["RAFI", "MAYA"];
/** Line-art reference for each letter (front view, as the other person sees your hand). */
// requireAsset needs literal paths (resolved when the Lens is built).
const HAND_TEX: Record<string, Texture> = {
  A: requireAsset("../../SignCheck/Handshapes/Hand_A_247x256.png") as Texture,
  B: requireAsset("../../SignCheck/Handshapes/Hand_B_247x256.png") as Texture,
  C: requireAsset("../../SignCheck/Handshapes/Hand_C_247x256.png") as Texture,
  D: requireAsset("../../SignCheck/Handshapes/Hand_D_247x256.png") as Texture,
  E: requireAsset("../../SignCheck/Handshapes/Hand_E_247x256.png") as Texture,
  F: requireAsset("../../SignCheck/Handshapes/Hand_F_247x256.png") as Texture,
  G: requireAsset("../../SignCheck/Handshapes/Hand_G_247x256.png") as Texture,
  H: requireAsset("../../SignCheck/Handshapes/Hand_H_247x256.png") as Texture,
  I: requireAsset("../../SignCheck/Handshapes/Hand_I_247x256.png") as Texture,
  J: requireAsset("../../SignCheck/Handshapes/Hand_J_247x256.png") as Texture,
  K: requireAsset("../../SignCheck/Handshapes/Hand_K_247x256.png") as Texture,
  L: requireAsset("../../SignCheck/Handshapes/Hand_L_247x256.png") as Texture,
  M: requireAsset("../../SignCheck/Handshapes/Hand_M_247x256.png") as Texture,
  N: requireAsset("../../SignCheck/Handshapes/Hand_N_247x256.png") as Texture,
  O: requireAsset("../../SignCheck/Handshapes/Hand_O_247x256.png") as Texture,
  P: requireAsset("../../SignCheck/Handshapes/Hand_P_247x256.png") as Texture,
  Q: requireAsset("../../SignCheck/Handshapes/Hand_Q_247x256.png") as Texture,
  R: requireAsset("../../SignCheck/Handshapes/Hand_R_247x256.png") as Texture,
  S: requireAsset("../../SignCheck/Handshapes/Hand_S_247x256.png") as Texture,
  T: requireAsset("../../SignCheck/Handshapes/Hand_T_247x256.png") as Texture,
  U: requireAsset("../../SignCheck/Handshapes/Hand_U_247x256.png") as Texture,
  V: requireAsset("../../SignCheck/Handshapes/Hand_V_247x256.png") as Texture,
  W: requireAsset("../../SignCheck/Handshapes/Hand_W_247x256.png") as Texture,
  X: requireAsset("../../SignCheck/Handshapes/Hand_X_247x256.png") as Texture,
  Y: requireAsset("../../SignCheck/Handshapes/Hand_Y_247x256.png") as Texture,
  Z: requireAsset("../../SignCheck/Handshapes/Hand_Z_247x256.png") as Texture,
};
/** Earcons made offline with build-sfx (Assets/GeneratedSFX). */
const SFX: Partial<Record<Earcon, AudioTrackAsset>> = {
  letter: requireAsset("../../GeneratedSFX/letter_tick.wav") as AudioTrackAsset,
  unclear: requireAsset("../../GeneratedSFX/unclear_down.wav") as AudioTrackAsset,
  word_confirmed: requireAsset("../../GeneratedSFX/confirm_chime.wav") as AudioTrackAsset,
  card_ready: requireAsset("../../GeneratedSFX/card_whoosh.wav") as AudioTrackAsset,
};
/** Phrases on your turn (the voice-free path). */
const QUICK: { name: string; text: string; id?: string; say?: string }[] = [
  { name: "SayHello", text: "Hello", id: "hello" },
  { name: "SayName", text: "My name is Rafi", say: "My name is Rafi" },
  { name: "SayThanks", text: "Thank you", id: "thank-you" },
];
/** Glyph shown in the middle of the knob for each option. */
const ICONS: Record<string, string> = {
  CalibrateButton: "◎",
  StartButton: "▶",
  PractiseButton: "Aa",
  TextSizeButton: "A",
  AgreeButton: "✓",
  DeclineButton: "✕",
  SayHello: "“ ”",
  SayName: "“ ”",
  SayThanks: "“ ”",
  ConfirmButton: "✓",
  BackspaceButton: "«",
  SpaceButton: "_",
  ClearButton: "✕",
  TurnButton: "⇄",
  RepeatButton: "↺",
  PinButton: "+",
  PauseButton: "II",
  StopButton: "■",
  ResumeButton: "▶",
  PausedStopButton: "■",
  RestartButton: "▶",
  StoppedPractiseButton: "Aa",
  BackButton: "◀",
  SkipButton: "»",
  AgainButton: "↺",
  WordButton: "»",
};

const SMOOTH = 0.45; // share of the new joint position used each frame
const JOINT_NAMES: Record<keyof HandJoints, string[]> = {
  wrist: ["wrist"],
  thumb: ["thumb-0", "thumb-1", "thumb-2", "thumb-3"],
  index: ["index-0", "index-1", "index-2", "index-3"],
  middle: ["mid-0", "mid-1", "mid-2", "mid-3"],
  ring: ["ring-0", "ring-1", "ring-2", "ring-3"],
  pinky: ["pinky-0", "pinky-1", "pinky-2", "pinky-3"],
};
const RED = new vec4(1, 0.45, 0.45, 1);
const SOFT = withAlpha(TEXT, 0.78); // secondary text
const FAINT = withAlpha(TEXT, 0.5);
/** Frosted glass, as in the design reference: light, translucent, bright rim. */
const FROST = new vec4(0.07, 0.08, 0.1, 0.5); // smoky dark glass only behind the controls; the rest of the view is clear
const SMOKE = new vec4(0.06, 0.07, 0.09, 0.58); // pop-up, voice panel and option bubbles: a bit darker so text reads on bright rooms
/** The guide hand: a violet glowing outline laid on your hand. */
const VIOLET = new vec4(0.66, 0.56, 1.0, 1);
/** Minimal sign strip: one white tile per step (sign, then letters), floating above the hand. */
const STRIP_TILE = 2.6; // big enough to read the finger positions
const STRIP_GAP = 0.4;
const STRIP_MAX = 6; // fits the view at this size; longer words scroll with you
const STRIP_Y = 3.2; // a little above the middle of the view

// Layout, in HUD units. The view is at least 20 wide and 23 tall (Specs' display is
// a little taller than wide): Options button top middle, instructions in a landscape
// panel along the bottom, speech / letters popping up just above it.
const MIN_HALF_W = 10;
const MIN_HALF_H = 11.5;
const EDGE = 0.6; // margin from the view's edge
const PANEL_H = 9; // bottom panel
const PANEL_MAX_W = 26;
const POP_H = 2.6; // pop-up over the panel
const POP_MAX_W = 18;
const POP_S = 7; // a speech pop-up stays this long after it last changed
const ROWS = 6; // panel rows, two columns
const QUEUE_H = 4.6; // the step pane along the bottom: one step at a time
const STEP_PIC_W = 3.0;
const EXP_W = 7.2; // "show how" button above the queue: pinch to expand the instruction pane
const EXP_H = 1.3;
const VOICE_H = 3.2; // live caption + waveform on your turn
const WAVE_BARS = 32;
const WAVE_STEP_S = 1 / 14; // waveform scroll speed
const VOICE_MAX_W = 14;
const CAL_HOLD_S = 1.5; // hold an open hand still this long to calibrate
const GHOST_DEFAULT = { x: 0, y: -2.2, s: 2.4 }; // before calibration
/** Said on its own, these run a control instead of becoming a sign card. */
const VOICE_TURN = ["finish", "finished", "im done", "i am done", "your turn", "over to you", "over", "their turn", "done talking"];
const VOICE_NEXT = ["next", "next sign", "next letter", "done", "done signing", "skip", "skip letter"];
/** Said while "Heard: …" is up: register it as what to sign, or drop it and listen again. */
const VOICE_CONFIRM = ["sign it", "confirm", "yes sign it", "register", "register it"];
const VOICE_REDO = ["say again", "cancel", "again", "no", "clear", "wrong"];
const HEARD_BTN_H = 1.3;
const HEARD_BTNS = [
  { key: "signit" as const, name: "SignItButton", text: "✓ Sign it", x: -2.0, w: 5.2 },
  { key: "again" as const, name: "AgainButton", text: "Say again", x: 2.9, w: 4.0 },
];
const R_OUT = 2.4; // options button: outer ring
const R_IN = 1.75; // options button: inner disc
const BUB_R = 1.1; // option bubble radius (the ring that opens around the button)
const MAX_BUBBLES = 10;
const MAX_TILES = 10;
const WORD_SLOTS = 8;

// Options button feel: point to highlight, pinch to press. Holding never presses.
/** Point-and-hold buttons (no pinch): hold the index fingertip on a button this long. */
const DWELL_S = 0.75;
/** A whole sign moves on by itself once its hand shape has matched this long (no "next" needed). */
const SIGN_HOLD_S = 2.0;
/** Speech below this confidence is room noise ("the army's one" at 0.02): dropped, never offered to sign. */
const MIN_HEARD_CONF = 0.05; // noise came in at 0.00–0.04; real free speech ("how are you") at ~0.09
/** Their turn: lowering the hand this long after spelling finishes the word (the partner can't see or press buttons). */
const PARTNER_DONE_S = 2.0;
const DOCK_H = 1.7; // button height (≥ 2° of view at arm's length)
const SHEET_COLS = 3;
/** The few buttons always visible per screen (the rest are under "More"). */
const DOCK: Record<string, string[]> = {
  idle: ["StartButton", "PractiseButton"],
  consent: ["AgreeButton", "DeclineButton"],
  you: ["ContextButton", "TurnButton"],
  them: ["ConfirmButton", "ClearButton", "TurnButton"],
  paused: ["ResumeButton", "PausedStopButton"],
  stopped: ["RestartButton", "StoppedPractiseButton"],
  practice: ["SkipButton", "BackButton"],
};
const HOVER_PAD = 0.45; // fingertip counts as on a target within its radius + this
const PINCH_MEMORY_S = 0.6; // a pinch counts for what was under the fingertip this recently (closing the fingers moves it)
const MENU_IDLE_S = 8; // the open ring closes after this long with no hand near it

type Screen = "idle" | "consent" | "you" | "them" | "paused" | "stopped" | "practice";

interface KnobOption {
  name: string;
  text: string;
  run: () => void;
}

/** A whole-word sign from the phrase bank. */
interface SignStep {
  english: string;
  gloss: string;
  badge: string;
  params: { title: string; text: string }[];
  /** Handshape letter named by the bank (e.g. "Flat hand (B)") when we have its picture. */
  pic: string;
  /** What the outline draws: the letter, or an ASL-LEX hand shape code ("5", "open_b"…); "" if none. */
  shape: string;
}

/** What the left panel is teaching: a whole sign, then (optionally) a word letter by letter. */
interface Guide {
  key: string;
  sign: SignStep | null;
  word: string;
  onSign: boolean;
  /** A sign-only guide (no letters after it) the wearer marked as signed. */
  done?: boolean;
}
/** One step in the queue along the bottom: a whole sign, or one letter. */
/** Lower-case words only, for matching spoken commands. */
function norm(text: string): string {
  return text.toLowerCase().replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();
}

/** What the fingertip can be on. */
type Hover = "knob" | "expand" | "signit" | "again" | number;

/** A point-and-hold button. */
interface Pill {
  key: string;
  g: Glass;
  label: Text;
  fill: RoundedRectangle;
  fillObj: SceneObject;
  w: number;
  h: number;
  x: number;
  y: number;
  fire: () => void;
}

interface QStep {
  sign: boolean;
  label: string;
  pic: string;
  /** Outline to draw when there is no picture (hand shape code). */
  shape: string;
}

/** One row of the left panel: icon tile, title, description. */
interface Row {
  icon: string;
  title: string;
  text: string;
  pic?: string;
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

  /** DEV ONLY: open on one screen for a layout screenshot (see devShow); leave empty. */
  @input
  devScreen: string = "";

  @input
  @allowUndefined
  matchSound: AudioTrackAsset;

  @input
  @allowUndefined
  doneSound: AudioTrackAsset;

  /** Nudge the Options button from its spot at the top middle (HUD units; the view is 20+ wide). */
  @input
  optionsOffsetX: number = 0;

  @input
  optionsOffsetY: number = 0;

  /**
   * Allow the laptop's own offline recognizer (run tools/local-speech/start-local-speech.cmd) as a fallback
   * when Snap's ASR can't run (not signed in / offline). Snap's ASR is always tried first. Off before publishing.
   */
  @input
  useLaptopSpeech: boolean = true;

  /**
   * Pinch = thumb tip to index tip closer than this × palm width (raw joints, no smoothing,
   * so it fires on the frame the fingers close). Raise it if pinches are missed.
   */
  @input
  pinchClose: number = 0.45;

  /** The pinch lets go above this × palm width. */
  @input
  pinchOpen: number = 0.65;

  @input
  laptopSpeechUrl: string = "http://localhost:8765/speech";

  /** Latest state, for tests and logs. */
  static instance: SignCheckController | null = null;
  convo: Conversation;
  snap: Snapshot;
  state: CoachState | null = null;
  features: HandFeatures | null = null;
  seen: string | null = null;
  screen: Screen = "idle";
  guide: Guide | null = null;
  /** Speech: "off" | "starting" | "listening" | "unavailable". */
  speech = "off";
  private speechWhy = "";
  private asrModule: AsrModule | null = null;
  private asrWanted = false;
  private internet: InternetModule | null = null;
  private bridge = { inflight: false, last: 0, seq: -1, pseq: -1, fails: 0, blocked: "" };
  private tickErrors: Record<string, number> = {};
  /** Feed live letters from hand tracking. Tests turn it off and feed observations themselves. */
  liveInput = true;

  private smooth: Record<string, P3> = {};
  private trackers: { t: ObjectTracking3D; joints: Record<string, SceneObject>; side: string }[] = [];
  /** Which hand is being read: "right", "left" or "". */
  hand = "";
  private feed = new LiveLetterFeed();
  private coach = new SignCoach(600, 200);
  /** Free practice from the start screen. */
  private practice: { word: string; free: boolean } | null = null;
  private freeWordIndex = 0;
  /** "Sign it back": the partner's confirmed word, coached letter by letter. */
  private echo: string | null = null;
  private guideRun = 0;
  private lastCardKey = "";
  // Any hand shape may pinch: a pinch only selects while on the knob.
  private pinchDown = false;
  /** Latest raw (unsmoothed) thumb/index tips and knuckles, for a lag-free pinch. */
  private raw: { thumb: P3; index: P3; i0: P3; p0: P3 } | null = null;
  private pinchGapRaw = 1;
  // Knob state.
  private menus: Record<string, KnobOption[]> = {};
  private menuOpen = false;
  private menuScreen: Screen | "" = "";
  private menuIdle = 0;
  /** What the fingertip is over: "knob", a bubble index, or null. */
  private hover: Hover | null = null;
  private lastHover: { target: Hover; t: number } | null = null;
  private knobFlash = 0;
  private reach: { x0: number; x1: number; y0: number; y1: number } | null = null;
  private textSize = 1; // index into TEXT_SIZES
  private readonly TEXT_SIZES = [
    { label: "S", scale: 0.85 },
    { label: "M", scale: 1 },
    { label: "L", scale: 1.2 },
  ];

  private hud: SceneObject;
  private halfW = 14.3;
  private halfH = 8;
  private knobX = 0;
  private knobY = 0;
  private cursor: SceneObject;
  private cursorRing: RoundedRectangle;
  private cursorDot: RoundedRectangle;
  private audio: AudioComponent | null = null;
  private textCache = new Map<Text, string>();

  // top corners: status, conversation, notices
  private statusText: Text;
  private threadText: Text;
  private noticeText: Text;
  private knobHint: SceneObject;
  // pop-up over the panel: what someone is saying
  private pop: Glass;
  private popW = 18;
  private popTag: Text;
  private popText: Text;
  private spellRoot: SceneObject;
  private tiles: { letter: Text; conf: Text }[] = [];
  private seeingText: Text;
  private popKey = "";
  private popAt = -100;
  // queue along the bottom
  /** The bottom pane: the current step's picture (left) and what to do now, live (right). */
  private step: {
    root: SceneObject; pic: RoundedRectangle; picObj: SceneObject; picShown: string; big: Text; label: Text;
    progress: Text; todo: Text; live: Text; more: Text; checks: Text[]; holdBar: RoundedRectangle; holdObj: SceneObject; holdX0: number; holdW: number;
  };
  private stepOn = false;
  /** Minimal sign strip: white tiles (picture, or the word when there is none), the sentence, one live hint. */
  private strip: {
    root: SceneObject;
    tiles: StripTile[];
    caption: Text;
  };
  private ghostHalo: HandView;
  /** DEV ONLY: keep the options open for a screenshot. */
  private devHoldMenu = false;
  private stepGhost: HandView;
  private stepGhostShape = "";
  /** A sentence with no whole phrase: one sign (or fingerspelling) per word, in order. */
  private plan: { key: string; words: string[]; i: number; cardKey: string } | null = null;
  /** What the ghost hand worked out this frame, shown as text in the step pane. */
  private ghostInfo: { calibrating: boolean; calPct: number; hand: boolean; moves: string[]; allOk: boolean; match: number; fix: string; checked: boolean } | null = null;
  // "show how" button and the instruction pane it expands (collapsed during a conversation, so it doesn't block the view)
  private expandBtn: Glass;
  private expandLabel: Text;
  private expandY = 0;
  private detailsOpen = false;
  private guidePanelObj: SceneObject;
  private popLowY = 0;
  private popHighY = 0;
  // voice panel: live caption + waveform while it's your turn to speak
  private voice: Glass;
  private voiceTag: Text;
  private voiceCaption: Text;
  private voiceBars: RoundedRectangle[] = [];
  private wave: number[] = [];
  private levelQueue: number[] = [];
  private lvSeen = -1;
  private waveT = 0;
  private voiceOn = false;
  private voiceLowY = 0;
  private voiceY = 0;
  /** Speech waiting for the wearer to confirm (pinch ✓ Sign it / say "sign it") before it becomes a sign. */
  private heard: { text: string; conf: number; at: number } | null = null;
  private partialText = "";
  private partialAt = -1;
  private heardBtns: { key: "signit" | "again"; obj: SceneObject; x: number; w: number; label: Text }[] = [];
  private heardBtnY = 0;
  private voiceHighY = 0;
  private lastPartialAt = -100;
  // ghost hand: target wireframe + your tracked points; calibration of where / how far you sign
  /** The target hand shape, laid on the wearer's own hand. */
  private ghostView: HandView;
  /** The wearer's hand, finger by finger: green = right, amber = change this one. */
  private myHand: HandView;
  // point-and-hold controls
  private dockPills: Pill[] = [];
  private sheetRoot: SceneObject;
  private sheetBg: Glass;
  private sheetPills: Pill[] = [];
  private sheetOpen = false;
  private sheetIdle = 0;
  private heardPills: Pill[] = [];
  private dwell: { key: string; t: number } | null = null;
  /** The control that just fired: the fingertip must leave it before it can fire again. */
  private dwellLock = "";
  private hoverKey = "";
  private dockY = 0;
  private dockW = 18;
  private chipTitle: Text;
  private mine: V2[] | null = null;
  private mirrorHand = false;
  private handDist = 0;
  private cal: { d0: number; x: number; y: number; s: number } | null = null;
  private calHold = 0;
  private calPrev: V2 | null = null;
  private calibrating = false;
  // instruction panel (above the queue)
  private panelTop = 0;
  private panelIW = 18;
  private logo: SceneObject;
  private guideTitle: Text;
  private guideSub: Text;
  private guideBadge: Text;
  private footer: Text;
  private signRoot: SceneObject;
  private rows: { obj: SceneObject; glyph: Text; pic: RoundedRectangle; picObj: SceneObject; title: Text; text: Text }[] = [];
  private letterRoot: SceneObject;
  private wordLetters: Text[] = [];
  private wordX = 0;
  private bigLetter: Text;
  private letterPic: RoundedRectangle;
  private letterPicObj: SceneObject;
  private holdBar: RoundedRectangle;
  private holdBarObj: SceneObject;
  private holdX = 0;
  private holdY = 0;
  private howText: Text;
  private checkTexts: Text[] = [];
  private tipText: Text;
  private picShown = "";
  private celebrate = 0;
  /** How long the whole sign's hand shape has matched without a break. */
  private signHold = 0;
  /** Their turn: how long their hand has been down since they last spelled (they can't press anything). */
  private partnerAway = 0;
  private autoTriedLen = -1;
  private doneLogged = false;
  // knob
  private knobInner: Glass;
  private knobIcon: Text;
  private knobLabel: Text;
  private menuRoot: SceneObject;
  private bubbles: { g: Glass; icon: Text; label: Text; x: number; y: number; opt: KnobOption | null }[] = [];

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
      // Layer 3: whole-word signs from ASL-LEX 2.0 (layer 2, word forms + synonyms, runs inside the resolver).
      dictionary: new SignDictionary(ASL_LEX),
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
    this.createEvent("UpdateEvent").bind(() => {
      // One failing part must never freeze the HUD or pinching: log it (once) and carry on next frame.
      try {
        this.tick();
      } catch (e) {
        const k = String(e);
        this.tickErrors[k] = (this.tickErrors[k] || 0) + 1;
        if (this.tickErrors[k] === 1) print(`[SignCheck] error in update (kept running): ${k}`);
      }
    });
    print(`[SignCheck] ready · Closer Live · readable letters ${LIVE_LETTERS}`);
    const show = DEV_SHOW || this.devScreen;
    if (show) {
      const ev = this.createEvent("DelayedCallbackEvent");
      ev.bind(() => this.devShow(show));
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
    const cal = () => (this.cal = { d0: 40, x: 0, y: -3.4, s: 2.4 });
    if (screen === "idle") return;
    if (screen === "practice") return void (cal(), this.press("PractiseButton"));
    this.press("StartButton");
    if (screen === "consent") return;
    this.press("AgreeButton");
    if (screen === "listen") return;
    if (screen === "menu") {
      this.devHoldMenu = true;
      this.sheetOpen = true;
      return;
    }
    if (screen === "sentence") return void (cal(), this.heardFinal("I like coffee"), this.confirmHeard("dev"));
    if (screen === "outline") return void (cal(), this.convo.signWord("friend"));
    if (screen === "calibrate") return void this.convo.signWord("coffee");
    if (screen === "heard") return void this.heardFinal("I like coffee", 0.42);
    if (screen === "dict") {
      this.cal = { d0: 40, x: 0, y: -3.4, s: 2.4 };
      return void this.convo.signWord("coffee");
    }
    this.press("SayHello");
    if (screen === "you") return;
    this.press("SayName");
    if (screen === "name") return;
    if (screen === "letters") return void this.press("ContextButton");
    if (screen === "ghost") {
      this.cal = { d0: 40, x: 0, y: -3.4, s: 2.4 };
      return void this.press("ContextButton");
    }
    this.press("TurnButton");
    if (screen === "unclear") return void (feed("M", 700), feed(null, 200, false), feed(null, 2000));
    for (const l of ["M", "A", "Y"]) feed(l, 700), feed(null, 200, false);
    if (screen === "them") return;
    feed("A", 700);
    this.press("ConfirmButton");
  }

  /** Speech hook (AsrModule onTranscriptionUpdateEvent) for a signed-in build. */
  asr(text: string, isFinal: boolean): void {
    if (isFinal) this.heardFinal(text);
    else this.heardPartial(text);
    this.syncGuide();
    this.render();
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
    if (this.laptopOn) {
      // Polled from tick(); the first answer only sets the baseline, so nothing said before the mic turned on counts.
      this.speech = "starting";
      this.bridge.seq = -1;
      this.bridge.pseq = -1;
      print(`[Closer] speech: laptop recognizer at ${this.laptopSpeechUrl}`);
      return;
    }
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
        this.lastPartialAt = getTime();
        if (ev.isFinal) print(`[Closer] heard (final): "${ev.text}"`);
        if (!ev.text.trim()) return;
        if (ev.isFinal) this.heardFinal(ev.text, 1);
        else this.heardPartial(ev.text);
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
        this.fallBackToLaptop();
      });
      this.asrModule.startTranscribing(o);
      this.speech = "listening";
      print("[Closer] speech: listening");
    } catch (e) {
      this.speech = "unavailable";
      this.speechWhy = "speech could not start here";
      print(`[Closer] speech could not start: ${e}`);
      this.fallBackToLaptop();
    }
  }

  /**
   * Snap's speech (AsrModule) is far more accurate than the laptop's offline recognizer, so it is tried first.
   * The laptop bridge is only the fallback (useLaptopSpeech = allowed), when Snap's speech can't run here.
   */
  private asrFailed = false;
  private get laptopOn(): boolean {
    return this.useLaptopSpeech && (this.asrFailed || !this.asrModule);
  }

  private fallBackToLaptop(): void {
    if (!this.useLaptopSpeech || this.asrFailed) return;
    this.asrFailed = true;
    print("[Closer] speech: Snap speech unavailable, using the laptop recognizer");
    try {
      if (this.asrModule) this.asrModule.stopTranscribing();
    } catch (e) {
      // it had not started
    }
    if (this.asrWanted) this.startSpeech();
  }

  private stopSpeech(): void {
    this.asrWanted = false;
    if (this.laptopOn) {
      if (this.speech !== "unavailable") this.speech = "off";
      return;
    }
    if (this.speech === "listening" && this.asrModule) {
      try {
        this.asrModule.stopTranscribing();
      } catch (e) {
        print(`[Closer] speech stop: ${e}`);
      }
    }
    if (this.speech !== "unavailable") this.speech = "off";
  }

  /** Laptop speech bridge: poll the local recognizer for new partial / final text. */
  private pollLaptopSpeech(): void {
    const b = this.bridge;
    if (!this.asrWanted || !this.laptopOn || b.blocked || b.inflight || getTime() - b.last < 0.12) return;
    if (!this.internet) {
      try {
        this.internet = require("LensStudio:InternetModule") as InternetModule;
      } catch (e) {
        this.speech = "unavailable";
        this.speechWhy = "no internet module here";
        return;
      }
    }
    b.inflight = true;
    b.last = getTime();
    let req: Promise<Response>;
    try {
      req = this.internet.fetch(this.laptopSpeechUrl, { method: "GET" });
    } catch (e) {
      // Lens Studio refuses http:// unless Experimental APIs are on (Project Settings).
      b.inflight = false;
      b.blocked = /not secure|insecure|Experimental/i.test(String(e))
        ? "turn on Experimental APIs in Project Settings, then restart the preview"
        : "laptop speech could not start here";
      this.speech = "unavailable";
      this.speechWhy = b.blocked;
      print(`[Closer] laptop speech blocked: ${e} → ${b.blocked}`);
      return;
    }
    req
      .then((r) => r.text())
      .then((txt) => {
        b.inflight = false;
        this.onLaptopSpeech(txt);
      })
      .catch((e) => {
        b.inflight = false;
        b.fails++;
        this.speech = "unavailable";
        this.speechWhy = "start tools/local-speech on the laptop";
        if (b.fails === 1 || b.fails % 40 === 0) print(`[Closer] laptop speech not reachable at ${this.laptopSpeechUrl}: ${e}`);
      });
  }

  private onLaptopSpeech(txt: string): void {
    const b = this.bridge;
    let d: { seq: number; text: string; live?: string; conf?: number; pseq: number; partial: string; lvi?: number; levels?: number[] };
    try {
      d = JSON.parse(txt);
    } catch (e) {
      return;
    }
    if (!this.asrWanted) return;
    if (typeof d.lvi === "number" && d.levels) {
      // New mic samples since the last answer go to the waveform.
      if (this.lvSeen >= 0) {
        const fresh = Math.min(d.levels.length, Math.max(0, d.lvi - this.lvSeen));
        for (const v of d.levels.slice(d.levels.length - fresh)) this.levelQueue.push(v);
        if (this.levelQueue.length > 24) this.levelQueue.splice(0, this.levelQueue.length - 24);
      }
      this.lvSeen = d.lvi;
    }
    if (this.speech !== "listening") print("[Closer] speech: listening (laptop)");
    this.speech = "listening";
    b.fails = 0;
    if (b.seq < 0) {
      b.seq = d.seq;
      b.pseq = d.pseq;
      return;
    }
    if (d.seq > b.seq) {
      b.seq = d.seq;
      b.pseq = d.pseq;
      if (d.text.trim()) {
        const conf = typeof d.conf === "number" ? d.conf : 1;
        // Keep what the wearer saw live: the recognizer's final often re-decides to a different, shorter phrase.
        const live = typeof d.live === "string" ? d.live : getTime() - this.partialAt < 3 ? this.partialText : "";
        const said = this.pickSaid(d.text, live);
        print(`[Closer] heard (laptop): final "${d.text}", live "${live}" → "${said}" (confidence ${conf.toFixed(2)})`);
        this.heardFinal(said, said === d.text ? conf : Math.max(conf, 0.5));
      }
    } else if (d.pseq > b.pseq) {
      b.pseq = d.pseq;
      this.heardPartial(d.partial);
    }
  }

  // ───────── per frame ─────────

  private tick(): void {
    const dt = getDeltaTime();
    this.pollLaptopSpeech();
    const h = this.readHand();
    this.features = h ? handFeatures(h) : null;
    this.seen = this.features ? recognizeLetter(this.features) : null;
    this.readMine(h);
    this.logShape();

    const cur = h ? this.toHud(h.index[3]) : null;
    if (cur) this.logReach(cur);
    // A fingertip on a button (or the More sheet open) is the wearer reaching for a control, not signing.
    const reaching = this.sheetOpen || (!!cur && !!this.pillAt(cur));

    // Their turn: live letters into the no-guess buffer.
    const s = this.snap;
    if (this.liveInput && !this.practice && s.phase === "active" && s.mode === "fingerspelling_to_text" && s.capture.camera) {
      const obs = this.feed.sample(reaching ? null : this.features, getTime() * 1000);
      if (obs) this.convo.observeLetter(obs);
    }

    // Your turn / practice: the checker follows your hand through the guide's letters.
    this.syncGuide();
    const screen = this.screenFor();
    if ((screen === "you" || screen === "practice") && this.guide && !this.guide.onSign && this.state && !this.state.done) {
      this.tickCoach(reaching ? null : this.features, dt * 1000);
    }

    // Fingertip cursor: point at a button and hold (no pinch).
    this.updatePinch(); // kept for the pinch log only; it no longer presses anything
    this.updateDock(cur, dt);
    const showCursor = !!cur && (!!this.hoverKey || this.sheetOpen || !this.ghostTarget());
    this.cursor.enabled = showCursor;
    if (cur && showCursor) {
      setLocal(this.cursor, cur.x, cur.y, 0.3);
      const frac = this.dwell ? Math.min(1, this.dwell.t / DWELL_S) : 0;
      const on = !!this.hoverKey;
      this.cursorRing.borderColor = additive(on ? MINT : withAlpha(TEXT, 0.9));
      this.cursorDot.backgroundColor = additive(on ? MINT : withAlpha(TEXT, 0.5));
      const d = 0.38 + 0.8 * frac; // the dot fills the ring while you hold
      this.cursorDot.size = new vec2(d, d);
      this.cursorDot.cornerRadius = d / 2;
      const sc = on ? 1.2 : 1;
      this.cursor.getTransform().setLocalScale(new vec3(sc, sc, sc));
    }

    this.celebrate = Math.max(0, this.celebrate - dt);
    this.render();
    this.updateGhost(dt);
    this.autoAdvanceSign(dt);
    this.autoConfirmPartner(dt);
    this.renderWave(dt);
    this.renderDock();
  }

  /** The whole sign moves on once its shape has matched for SIGN_HOLD_S: the wearer never has to say "next". */
  private autoAdvanceSign(dt: number): void {
    const g = this.guide,
      gi = this.ghostInfo;
    const ok = this.screenFor() === "you" && !!g && !g.done && g.onSign && !!gi && gi.hand && gi.allOk;
    this.signHold = ok ? this.signHold + dt : 0;
    if (this.signHold < SIGN_HOLD_S) return;
    this.signHold = 0;
    this.play(SFX.letter);
    this.celebrate = 0.6;
    print("[SignCheck] sign shape held → next");
    this.toLetters();
  }

  /**
   * Their turn, hands-free: the partner can't see the HUD or press anything, so when they lower their hand
   * for PARTNER_DONE_S after spelling, the letters read so far are confirmed (the wearer can still hold Again).
   */
  private autoConfirmPartner(dt: number): void {
    const sp = this.snap.spell;
    const n = sp ? sp.letters.length : 0;
    const on = this.liveInput && this.screenFor() === "them" && n > 0 && !this.features && n !== this.autoTriedLen;
    this.partnerAway = on ? this.partnerAway + dt : 0;
    if (this.partnerAway < PARTNER_DONE_S) return;
    this.partnerAway = 0;
    this.autoTriedLen = n; // try once per spelling; more letters → may try again
    print(`[SignCheck] partner lowered their hand → confirm (${n} letters)`);
    this.cmd("confirm");
  }

  /** Lag-free pinch on raw joints with hysteresis. Any hand shape counts; it only acts on the options. */
  private updatePinch(): { down: boolean; pressed: boolean } {
    const was = this.pinchDown;
    const r = this.raw;
    if (!r) this.pinchDown = false;
    else {
      const d = (p: P3, q: P3) => Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2);
      const palm = Math.max(1e-3, d(r.i0, r.p0));
      this.pinchGapRaw = d(r.thumb, r.index) / palm;
      this.pinchDown = was ? this.pinchGapRaw < this.pinchOpen : this.pinchGapRaw <= this.pinchClose;
    }
    const pressed = this.pinchDown && !was;
    if (pressed) print(`[SignCheck] pinch (gap ${this.pinchGapRaw.toFixed(2)} of palm width)`);
    return { down: this.pinchDown, pressed };
  }

  /** Logs how far across the view the hand is actually tracked (to place the knob inside it). */
  private logReach(c: vec2): void {
    const r = this.reach;
    if (!r) {
      this.reach = { x0: c.x, x1: c.x, y0: c.y, y1: c.y };
      return;
    }
    const grew = c.x < r.x0 - 0.5 || c.x > r.x1 + 0.5 || c.y < r.y0 - 0.5 || c.y > r.y1 + 0.5;
    if (!grew) return;
    r.x0 = Math.min(r.x0, c.x);
    r.x1 = Math.max(r.x1, c.x);
    r.y0 = Math.min(r.y0, c.y);
    r.y1 = Math.max(r.y1, c.y);
    print(
      `[SignCheck] hand seen x ${r.x0.toFixed(1)}..${r.x1.toFixed(1)}, y ${r.y0.toFixed(1)}..${r.y1.toFixed(1)} ` +
        `(view ±${this.halfW.toFixed(1)} × ±${this.halfH.toFixed(1)}, knob at ${this.knobX.toFixed(1)}, ${this.knobY.toFixed(1)})`,
    );
  }

  private tickCoach(f: HandFeatures | null, dtMs: number): void {
    const prevIndex = this.state ? this.state.index : 0;
    this.state = this.coach.update(f, dtMs);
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

  // ───────── guide (left panel) ─────────

  private cardKey(c: CardView | null): string {
    if (!c) return "";
    switch (c.kind) {
      case "phrase":
        return `phrase:${c.card.id}:${c.name || ""}`;
      case "fingerspell":
        return `spell:${c.word}`;
      case "ambiguous":
        return "ambiguous:" + c.options.map((o) => o.id).join(",");
      default:
        return "unmatched:" + c.text;
    }
  }

  private signStep(c: Extract<CardView, { kind: "phrase" }>): SignStep {
    const p = c.card.parameters;
    const m = /\(([A-Z])\)/.exec(p.handshape.label);
    return {
      english: capFirst(c.card.english) + (c.name ? " " + c.name.toUpperCase() : ""),
      gloss: "ASL: " + c.card.gloss,
      badge:
        c.card.category === DICTIONARY_CATEGORY
          ? "DICTIONARY DRAFT · ASL-LEX 2.0 · awaiting Deaf review"
          : c.unreviewed
            ? "UNREVIEWED DRAFT · awaiting Deaf review"
            : "Reviewed",
      params: [
        { title: "Hand", text: p.handshape.label },
        { title: "Where", text: p.location.label },
        { title: "Move", text: p.movement.label },
        { title: "Palm", text: p.palm.label },
        { title: "Face", text: p.face.label },
      ],
      pic: m && HAND_TEX[m[1]] ? m[1] : p.handshape.shape && HAND_TEX[p.handshape.shape] ? p.handshape.shape : "",
      shape: m ? m[1] : p.handshape.shape && hasPose(p.handshape.shape) ? p.handshape.shape : "",
    };
  }

  /** What the guide should teach now: practice word, the word to sign back, or the current card. */
  private wantedGuide(): Guide | null {
    if (this.practice) return { key: `practice:${this.practice.word}:${this.guideRun}`, sign: null, word: this.practice.word, onSign: false };
    if (this.echo) return { key: `echo:${this.echo}:${this.guideRun}`, sign: null, word: this.echo, onSign: false };
    const c = this.snap.card;
    if (c && c.kind === "phrase") {
      // A whole sign first; a name in it is then fingerspelled.
      return { key: this.cardKey(c), sign: this.signStep(c), word: c.name ? c.name.toUpperCase() : "", onSign: true };
    }
    if (c && c.kind === "fingerspell") return { key: this.cardKey(c), sign: null, word: c.word.toUpperCase(), onSign: false };
    return null;
  }

  /**
   * A sentence with no whole phrase ("I like coffee") becomes a queue: each word is
   * signed when it has a sign (bank / ASL-LEX), else fingerspelled, one after another.
   */
  private syncPlan(): void {
    if (this.screenFor() !== "you") {
      this.plan = null;
      return;
    }
    const c = this.snap.card;
    if (c && c.kind === "unmatched") {
      const key = "plan:" + c.text;
      if (this.plan && this.plan.key === key) return;
      const words = contentWords(c.text);
      if (!words.length) return;
      this.plan = { key, words, i: 0, cardKey: "" };
      print(`[SignCheck] sentence → ${words.map((w) => (this.convo.canSign(w) ? w.toUpperCase() : `spell ${w.toUpperCase()}`)).join(" · ")}`);
      this.startPlanWord();
      return;
    }
    const pl = this.plan;
    if (!pl) return;
    if (this.cardKey(c) !== pl.cardKey) {
      this.plan = null; // something else was chosen
      return;
    }
    const g = this.guide;
    if (g && g.done) {
      if (pl.i + 1 < pl.words.length) {
        pl.i++;
        this.startPlanWord();
      } else this.plan = null;
    }
  }

  private startPlanWord(): void {
    const pl = this.plan;
    if (!pl) return;
    const w = pl.words[pl.i];
    if (this.convo.canSign(w)) this.convo.signWord(w);
    else this.convo.fingerspellWord(w);
    pl.cardKey = this.cardKey(this.snap.card);
  }

  private syncGuide(): void {
    this.syncPlan();
    const ck = this.cardKey(this.snap.card);
    if (ck !== this.lastCardKey) {
      this.lastCardKey = ck;
      this.echo = null; // a new card replaces "sign it back"
    }
    const w = this.wantedGuide();
    if (!w) {
      this.guide = null;
      if (!this.practice) this.state = null;
      return;
    }
    if (this.guide && this.guide.key === w.key) return;
    this.guide = w;
    this.heard = null; // something new to sign: whatever was waiting is replaced
    this.doneLogged = false;
    this.state = w.word && !w.onSign ? this.coach.start(w.word) : null;
    print(`[SignCheck] guide: ${w.sign ? `sign "${w.sign.english}"` : ""}${w.sign && w.word ? " then " : ""}${w.word ? `spell ${w.word}` : ""}`);
  }

  /** From the whole sign on to the name's letters. */
  private toLetters(): void {
    if (!this.guide) return;
    if (!this.guide.word) {
      // A sign with nothing to spell after it: mark it signed.
      this.guide.done = true;
      this.guide.onSign = false;
      print(`[SignCheck] signed: ${this.guide.sign ? this.guide.sign.english : ""}`);
      return;
    }
    this.guide.onSign = false;
    this.doneLogged = false;
    this.state = this.coach.start(this.guide.word);
  }

  /** Test hook: the word the guide is spelling ("" if none). */
  guideWord(): string {
    return this.guide ? this.guide.word : "";
  }

  // ───────── knob ─────────

  /** Options on the knob for the current screen, in knob order. */
  private options(): KnobOption[] {
    const m = this.menus;
    switch (this.screenFor()) {
      case "consent":
        return m.Consent;
      case "you":
        return [
          ...m.You.filter((o) => (!/^SpellButton/.test(o.name) || !!this.candidate(+o.name.slice(-1))) && (o.name !== "CancelButton" || this.signingNow())),
          ...m.Session,
        ];
      case "them":
        return [...m.Them, ...m.Session];
      case "paused":
        return m.Paused;
      case "stopped":
        return m.Stopped;
      case "practice":
        return m.Practice.filter((o) => o.name !== "WordButton" || (!!this.practice && this.practice.free));
      default:
        return m.Idle;
    }
  }

  /** An option's label right now (some change with the conversation). */
  private textOf(o: KnobOption): string {
    const s = this.snap;
    switch (o.name) {
      case "TurnButton":
        return s.mode === "speech_to_sign" ? "Their turn" : "Back";
      case "PinButton": {
        const last = s.thread.length ? s.thread[s.thread.length - 1] : null;
        return last && last.pinned ? "Unpin" : "Pin";
      }
      case "ContextButton":
        return this.contextAction().text;
      case "SpellButton1":
      case "SpellButton2":
        return this.wordAction(this.candidate(+o.name.slice(-1)) || "");
      case "WordButton":
        return `Word: ${PRACTICE_WORDS[(this.freeWordIndex + 1) % PRACTICE_WORDS.length]}`;
      case "TextSizeButton":
        return `Text: ${this.TEXT_SIZES[this.textSize].label}`;
      default:
        return o.text;
    }
  }

  private iconOf(o: KnobOption): string {
    if (o.name === "ContextButton") return this.contextAction().icon;
    if (/^SpellButton/.test(o.name)) return "Aa";
    return ICONS[o.name] || "•";
  }

  /** Test hook: is this option on the knob right now? */
  hasOption(name: string): boolean {
    return this.options().some((o) => o.name === name);
  }

  /** Test hook: an option's current label ("" if it is not on the knob). */
  optionText(name: string): string {
    const o = this.options().find((x) => x.name === name);
    return o ? this.textOf(o) : "";
  }

  // ───────── point-and-hold controls ─────────

  /** A button: frosted pill, label, and a fill that grows while the fingertip holds on it. */
  private makePill(parent: SceneObject, name: string, w: number, h: number, labelCap = 0.46): Pill {
    const g = glass(parent, name, w, h, { radius: h / 2, rim: 0.12, tint: SMOKE, style: "button" });
    const fillObj = child(g.obj, name + "Fill");
    const fill = fillObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
    fill.border = false;
    fill.cornerRadius = h / 2;
    fill.backgroundColor = additive(withAlpha(MINT, 0.35));
    fillObj.enabled = false;
    const label = this.T(g.obj, name + "Label", "", labelCap, { boxW: w - 0.4, boxH: h, wrap: true });
    setLocal(label.getSceneObject(), 0, 0, 0.1);
    g.obj.enabled = false;
    return { key: "", g, label, fill, fillObj, w, h, x: 0, y: 0, fire: () => {} };
  }

  private placePill(p: Pill, x: number, y: number, w: number): void {
    p.x = x;
    p.y = y;
    if (Math.abs(p.w - w) > 0.01) {
      p.w = w;
      p.g.body.size = new vec2(w, p.h);
      setTextRect(p.label, p.label.getSceneObject(), w - 0.4, p.h);
    }
    setLocal(p.g.obj, x, y, 0.4);
  }

  private visiblePills(): Pill[] {
    const all = this.dockPills.concat(this.sheetPills, this.heardPills);
    return all.filter((p) => p.g.obj.enabled && !!p.key);
  }

  private pillAt(c: vec2): Pill | null {
    for (const p of this.visiblePills()) if (Math.abs(c.x - p.x) <= p.w / 2 + 0.25 && Math.abs(c.y - p.y) <= p.h / 2 + 0.25) return p;
    return null;
  }

  /** What the dock shows now: the screen's main buttons, the rest under "More". */
  private dockPlan(): { main: KnobOption[]; more: KnobOption[] } {
    const screen = this.screenFor();
    const opts = this.options();
    let names = DOCK[screen] || [];
    if (screen === "you") {
      // Signing: go on, or Back out of this sign. Listening: hand over, or End. A real next step comes first.
      if (this.signingNow()) names = ["ContextButton", "CancelButton"];
      else if (this.contextAction().fallback) names = ["TurnButton", "StopButton"];
      else names = ["ContextButton", "TurnButton"];
    }
    const main: KnobOption[] = [];
    for (const n of names) {
      const o = opts.find((x) => x.name === n);
      if (o) main.push(o);
    }
    const more = opts.filter((o) => main.indexOf(o) === -1);
    if (screen !== "consent") more.push({ name: "HelpButton", text: "", run: () => this.expandPanel(!this.detailsOpen) });
    return { main, more };
  }

  /** Hover + hold: the fill grows; at DWELL_S the button fires once (move off and back to fire again). */
  private updateDock(cur: vec2 | null, dt: number): void {
    const hit = cur ? this.pillAt(cur) : null;
    if (this.dwellLock && (!hit || hit.key !== this.dwellLock)) this.dwellLock = "";
    const pointing = !!this.features && this.features.state.index === "extended";
    if (hit && hit.key !== this.dwellLock) {
      if (!this.dwell || this.dwell.key !== hit.key) {
        this.dwell = { key: hit.key, t: 0 };
        print(`[SignCheck] pointing at ${hit.key}`);
      }
      if (pointing) this.dwell.t += dt;
      if (this.dwell.t >= DWELL_S) {
        this.dwellLock = hit.key;
        this.dwell = null;
        this.play(SFX.letter);
        print(`[SignCheck] held → ${hit.key}`);
        hit.fire();
      }
    } else this.dwell = null;
    this.hoverKey = hit ? hit.key : "";
    // The More sheet closes by itself when the hand stays away from it.
    if (this.sheetOpen) {
      const near = !!hit && /^sheet:|^more$/.test(hit.key);
      this.sheetIdle = near ? 0 : this.sheetIdle + dt;
      if (this.sheetIdle > MENU_IDLE_S && !this.devHoldMenu) this.sheetOpen = false;
    }
  }

  /** Lay out the dock and the More sheet for this frame (labels change with the conversation). */
  private renderDock(): void {
    const screen = this.screenFor();
    const plan = this.dockPlan();
    const g = this.guide;
    const waiting = !!this.heard && screen === "you" && !(g && !g.done);
    const showDock = !waiting;
    // Dock: main buttons + More, centred in one row above the bottom slot.
    const items: { key: string; text: string; fire: () => void; primary: boolean }[] = plan.main.map((o, i) => ({
      key: "dock:" + o.name,
      text: this.textOf(o),
      fire: () => this.choose(o, "point"),
      primary: i === 0,
    }));
    if (plan.more.length) items.push({ key: "more", text: this.sheetOpen ? "Close" : screen === "you" && !this.signingNow() ? "Phrases ⋯" : "More ⋯", fire: () => ((this.sheetOpen = !this.sheetOpen), (this.sheetIdle = 0)), primary: false });
    const gap = 0.35;
    const moreW = 3.4;
    // Sit right on top of whatever fills the bottom slot; on the bottom edge when it is empty.
    const slotUsed = (this.stepOn && !MINIMAL) || this.voiceOn || this.pop.obj.enabled;
    const dockY = slotUsed ? this.dockY : -this.halfH + EDGE + DOCK_H / 2;
    const n = items.length;
    const mainN = n - (plan.more.length ? 1 : 0);
    const mainW = mainN ? Math.min(6.6, (this.dockW - gap * (n - 1) - (plan.more.length ? moreW : 0)) / mainN) : 0;
    const total = mainW * mainN + (plan.more.length ? moreW : 0) + gap * (n - 1);
    let x = -total / 2;
    for (let i = 0; i < this.dockPills.length; i++) {
      const p = this.dockPills[i];
      const it = items[i];
      const on = showDock && !!it;
      this.show(p.g.obj, on);
      if (!on) {
        p.key = "";
        continue;
      }
      const w = it.key === "more" ? moreW : mainW;
      this.placePill(p, x + w / 2, dockY, w);
      x += w + gap;
      p.key = it.key;
      p.fire = it.fire;
      this.put(p.label, it.text, it.primary ? MINT : TEXT);
    }
    // More sheet: a grid under the turn chip.
    this.show(this.sheetRoot, this.sheetOpen);
    const sw = this.dockW;
    const cw = (sw - 0.6 - gap * (SHEET_COLS - 1)) / SHEET_COLS;
    const rows = Math.ceil(plan.more.length / SHEET_COLS);
    const top = this.halfH - EDGE - 2.6;
    const sheetH = rows * (DOCK_H + gap) + 0.4;
    if (this.sheetOpen) {
      this.sheetBg.body.size = new vec2(sw, sheetH);
      setLocal(this.sheetBg.obj, 0, top - sheetH / 2, 0.2);
    }
    for (let i = 0; i < this.sheetPills.length; i++) {
      const p = this.sheetPills[i];
      const o = plan.more[i];
      const on = this.sheetOpen && !!o;
      this.show(p.g.obj, on);
      if (!on || !o) {
        p.key = "";
        continue;
      }
      const col = i % SHEET_COLS,
        row = Math.floor(i / SHEET_COLS);
      this.placePill(p, -sw / 2 + 0.3 + cw / 2 + col * (cw + gap), top - 0.2 - DOCK_H / 2 - row * (DOCK_H + gap), cw);
      p.key = "sheet:" + o.name;
      p.fire = () => {
        this.sheetOpen = false;
        this.choose(o, "point");
      };
      this.put(p.label, o.name === "HelpButton" ? (this.detailsOpen ? "Hide help" : "Show help") : this.textOf(o));
    }
    // Hold progress + hover glow on every visible button.
    for (const p of this.dockPills.concat(this.sheetPills, this.heardPills)) {
      if (!p.g.obj.enabled) continue;
      const frac = this.dwell && this.dwell.key === p.key ? Math.min(1, this.dwell.t / DWELL_S) : 0;
      p.fillObj.enabled = frac > 0;
      if (frac > 0) {
        const fw = Math.max(p.h, p.w * frac);
        p.fill.size = new vec2(fw, p.h);
        setLocal(p.fillObj, -p.w / 2 + fw / 2, 0, 0.03);
      }
      p.g.setGlow(this.hoverKey === p.key ? withAlpha(MINT, 0.22) : null);
    }
  }

  private choose(o: KnobOption, how: string): void {
    print(`[SignCheck] ${how} → ${o.name}`);
    o.run();
    this.syncGuide();
    this.render();
  }

  // ───────── hand ─────────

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
    const rawPts: Record<string, P3> = {};
    for (const k of Object.keys(JOINT_NAMES) as (keyof HandJoints)[]) {
      const pts: P3[] = [];
      for (const n of JOINT_NAMES[k]) {
        const w = tr.joints[n].getTransform().getWorldPosition();
        rawPts[n] = { x: w.x, y: w.y, z: w.z };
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
    if (d(h.index[0], h.pinky[0]) < 0.3 || d(h.wrist, h.middle[3]) < 0.5) {
      this.raw = null;
      return null;
    }
    this.raw = { thumb: rawPts["thumb-3"], index: rawPts["index-3"], i0: rawPts["index-0"], p0: rawPts["pinky-0"] };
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

  /** A hand point projected onto the HUD plane, in HUD units (x right, y up). */
  private toHud(pt: P3): vec2 {
    const screen = this.camera.worldSpaceToScreenSpace(new vec3(pt.x, pt.y, pt.z));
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
    this.guideRun++;
    print(`[SignCheck] practise ${word}${free ? " (free)" : ""}`);
    this.syncGuide();
  }

  private endPractice(): void {
    this.practice = null;
    this.state = null;
    this.guide = null;
    this.syncGuide();
  }

  /**
   * First option on your turn; changes with context: sign their word back,
   * move from the whole sign to the name's letters, skip a letter, or a phrase.
   */
  private contextAction(): { text: string; icon: string; run: () => void; fallback?: boolean } {
    const s = this.snap;
    const g = this.guide;
    if (this.heard && this.screenFor() === "you") {
      const h = this.heard.text;
      return { text: `Sign it: "${h.length > 22 ? h.slice(0, 21) + "…" : h}"`, icon: "✓", run: () => this.confirmHeard("options") };
    }
    const last = s.thread.length ? s.thread[s.thread.length - 1] : null;
    if (s.lastConfirmed && last && last.who === "partner" && this.echo !== s.lastConfirmed.toUpperCase()) {
      const w = s.lastConfirmed.toUpperCase();
      return {
        text: `Sign ${w} back`,
        icon: "Aa",
        run: () => {
          this.cmd("echo");
          this.echo = w;
          this.guideRun++;
          this.syncGuide();
        },
      };
    }
    if (g && g.onSign && g.word) return { text: `Next: spell ${g.word}`, icon: "»", run: () => this.toLetters() };
    if (g && g.onSign && !g.word) return { text: "Done signing", icon: "✓", run: () => this.toLetters() };
    if (g && !g.onSign && this.state && !this.state.done) return { text: "Skip letter", icon: "»", run: () => (this.state = this.coach.skip()) };
    const c = s.card;
    if (c && c.kind === "unmatched" && c.candidates.length) {
      const w = c.candidates[0];
      const sign = this.convo.canSign(w);
      return { text: this.wordAction(w), icon: sign ? "“ ”" : "Aa", run: () => this.spellCandidate(0) };
    }
    return { text: "Nice to meet you", icon: "“ ”", run: () => this.convo.choosePhrase("nice-to-meet-you"), fallback: true };
  }

  /** The i-th word offered for fingerspelling when nothing in the bank matched (0 = the context option's). */
  private candidate(i: number): string | null {
    const c = this.snap.card;
    return c && c.kind === "unmatched" && c.candidates.length > i ? c.candidates[i] : null;
  }

  /** A word from a sentence with no whole match: signed if it has a sign (bank or ASL-LEX), else fingerspelled. */
  private spellCandidate(i: number): void {
    const w = this.candidate(i);
    if (!w) return;
    if (this.convo.canSign(w)) this.convo.signWord(w);
    else this.convo.fingerspellWord(w);
  }

  private wordAction(w: string): string {
    return `${this.convo.canSign(w) ? "Sign" : "Fingerspell"} ${w.toUpperCase()}`;
  }

  /**
   * A short utterance that is a control, not something to sign: "finish" hands
   * the turn over, "next" moves on from the whole sign / skips a letter.
   * Returns true when it was one (so it is not turned into a sign card).
   */
  private voiceCommand(text: string): boolean {
    const t = text.toLowerCase().replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();
    if (!t || this.screenFor() !== "you") return false;
    const g = this.guide;
    const busy = !!g && !g.done && (g.onSign || (!!this.state && !this.state.done));
    if (VOICE_NEXT.indexOf(t) !== -1 && busy) {
      print(`[Closer] voice command "${t}" → ${this.contextAction().text}`);
      this.press("ContextButton");
      return true;
    }
    if (VOICE_TURN.indexOf(t) !== -1 || (t === "done" && !busy) || (t === "next" && !busy)) {
      print(`[Closer] voice command "${t}" → their turn`);
      this.press("TurnButton");
      return true;
    }
    return false;
  }

  /** Test hook: run an option by name, as opening the options and pinching it would. */
  press(name: string): boolean {
    const opts = this.options();
    const i = opts.findIndex((o) => o.name === name);
    if (i < 0) return false;
    this.choose(opts[i], "test");
    return true;
  }

  // ───────── HUD ─────────

  /** A label with a soft shadow so it reads on any background. */
  private T(parent: SceneObject, name: string, text: string, cap: number, opts: LabelOpts = {}): Text {
    const t = label(parent, name, text, cap, opts);
    t.dropshadowSettings.enabled = true;
    t.dropshadowSettings.fill.color = new vec4(0, 0, 0, 0.5);
    t.dropshadowSettings.offset = new vec2(0.05, -0.05);
    return t;
  }

  /** Left-aligned label whose box starts at `xLeft`. */
  private TL(parent: SceneObject, name: string, text: string, cap: number, xLeft: number, y: number, boxW: number, opts: LabelOpts = {}): Text {
    const t = this.T(parent, name, text, cap, { align: "left", boxW, ...opts });
    setLocal(t.getSceneObject(), xLeft + boxW / 2, y, 0.1);
    return t;
  }

  private rect(parent: SceneObject, name: string, w: number, h: number, color: vec4, x = 0, y = 0, z = 0.03): RoundedRectangle {
    const o = child(parent, name);
    setLocal(o, x, y, z);
    const r = o.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
    r.size = new vec2(w, h);
    r.cornerRadius = Math.min(w, h) / 2;
    r.border = false;
    r.backgroundColor = additive(color);
    return r;
  }

  private buildHud(): void {
    const cam = this.camera.getSceneObject();
    this.hud = child(cam, "SignCheckHUD");
    setLocal(this.hud, 0, 0, -this.hudDistance);

    // Fit the view: at least 20 wide and 23 tall, so text keeps its size on any display.
    const halfHcm = this.hudDistance * Math.tan(this.camera.fov / 2);
    const aspect = this.camera.aspect;
    this.halfH = Math.max(MIN_HALF_H, MIN_HALF_W / aspect);
    this.halfW = this.halfH * aspect;
    const scale = halfHcm / this.halfH;
    this.hud.getTransform().setLocalScale(new vec3(scale, scale, scale));
    const W = this.halfW, H = this.halfH;
    this.knobX = this.optionsOffsetX;
    this.knobY = H - EDGE - 1.0 + this.optionsOffsetY;
    print(`[SignCheck] view ${(2 * halfHcm * aspect).toFixed(1)} × ${(2 * halfHcm).toFixed(1)} cm (aspect ${aspect.toFixed(2)}) · HUD ±${W.toFixed(1)} × ±${H.toFixed(1)} units`);

    this.buildMenus();

    // ── top: whose turn it is (chip, middle) · conversation (left) · what to do now (right) ──
    const CHIP_W = MINIMAL ? 12 : 7.6,
      CHIP_H = MINIMAL ? 2.6 : 2.0;
    const chip = glass(this.hud, "TurnChip", CHIP_W, CHIP_H, { radius: CHIP_H / 2, rim: 0.12, tint: SMOKE });
    setLocal(chip.obj, this.knobX, this.knobY, 0.3);
    this.chipTitle = this.T(chip.obj, "TurnTitle", "", MINIMAL ? 0.85 : 0.56, { boxW: CHIP_W - 0.6 });
    setLocal(this.chipTitle.getSceneObject(), 0, MINIMAL ? 0.45 : 0.33, 0.1);
    this.statusText = this.T(chip.obj, "StatusLine", "", MINIMAL ? 0.42 : 0.3, { boxW: CHIP_W - 0.6, color: SOFT });
    setLocal(this.statusText.getSceneObject(), 0, MINIMAL ? -0.65 : -0.42, 0.1);
    const sideW = W - CHIP_W / 2 - 0.5 - EDGE;
    this.threadText = this.topText(this.hud, "ThreadText", 0.36, -W + EDGE, H - EDGE, sideW, 3.2, "left", SOFT);
    this.noticeText = this.topText(this.hud, "NoticeText", 0.42, W - EDGE - sideW, H - EDGE, sideW, 3.2, "right", TEXT);
    if (MINIMAL) this.threadText.enabled = false;

    // ── the step pane along the bottom, instructions just above it ──
    const PW = Math.min(PANEL_MAX_W, 2 * W - 2 * EDGE);
    const queueY = -H + EDGE + QUEUE_H / 2;
    this.buildStep(PW, queueY);
    this.expandY = queueY + QUEUE_H / 2 + 0.35 + EXP_H / 2;
    this.dockY = queueY + QUEUE_H / 2 + 0.45 + DOCK_H / 2;
    this.dockW = PW;
    this.expandBtn = glass(this.hud, "ExpandButton", EXP_W, EXP_H, { radius: EXP_H / 2, rim: 0.12, tint: FROST });
    setLocal(this.expandBtn.obj, 0, this.expandY, 0.25);
    this.expandLabel = this.T(this.expandBtn.obj, "ExpandLabel", "", 0.36, { boxW: EXP_W - 0.4 });
    setLocal(this.expandLabel.getSceneObject(), 0, 0, 0.1);
    const panelY = this.expandY + EXP_H / 2 + 0.35 + PANEL_H / 2;
    this.buildPanel(PW, panelY);

    // ── pop-up just above the panel ──
    this.popW = Math.min(POP_MAX_W, PW);
    const pw = this.popW;
    this.pop = glass(this.hud, "Popup", pw, POP_H, { radius: 1.0, tint: SMOKE });
    // On top of the "show how" button; above the pane when it is open (kept clear of the Options button).
    // Bottom slot (same place as the step pane): the middle of the view stays clear.
    this.popLowY = -H + EDGE + POP_H / 2;
    this.popHighY = this.popLowY;
    setLocal(this.pop.obj, 0, this.popLowY, 0.3);
    const pl = -pw / 2 + 0.6;
    this.popTag = this.TL(this.pop.obj, "PopTag", "", 0.32, pl, POP_H / 2 - 0.55, pw - 1.2, { color: MINT });
    this.popText = this.TL(this.pop.obj, "PopText", "", 0.75, pl, -0.3, pw - 1.2);
    this.spellRoot = child(this.pop.obj, "SpellPanel");
    const seeW = 4.2;
    const tilesW = pw - 1.2 - seeW - 0.3;
    const pitch = Math.min(1.25, tilesW / MAX_TILES);
    for (let i = 0; i < MAX_TILES; i++) {
      const x = pl + pitch / 2 + i * pitch;
      const letter = this.T(this.spellRoot, "Tile" + i, "", 1.05, { boxW: pitch });
      setLocal(letter.getSceneObject(), x, -0.15, 0.1);
      const conf = this.T(this.spellRoot, "TileConf" + i, "", 0.26, { boxW: pitch, color: SOFT });
      setLocal(conf.getSceneObject(), x, -0.95, 0.1);
      this.tiles.push({ letter, conf });
    }
    this.seeingText = this.TL(this.spellRoot, "SeeingText", "", 0.3, pw / 2 - 0.6 - seeW, -0.3, seeW, { boxH: 1.2, wrap: true, color: SOFT });
    this.pop.obj.enabled = false;

    // ── voice panel (same spot as the pop-up): live caption + waveform ──
    this.voiceLowY = -H + EDGE + VOICE_H / 2; // bottom slot, like the step pane
    this.voiceHighY = this.voiceLowY;
    const vw = Math.min(VOICE_MAX_W, pw);
    this.voice = glass(this.hud, "VoicePanel", vw, VOICE_H, { radius: 1.0, tint: SMOKE });
    setLocal(this.voice.obj, 0, this.voiceLowY, 0.3);
    this.voiceTag = this.TL(this.voice.obj, "VoiceTag", "", MINIMAL ? 0.4 : 0.3, -vw / 2 + 0.6, VOICE_H / 2 - 0.5, vw - 1.2, { color: MINT });
    const waveW = vw - 1.6;
    const bw = waveW / WAVE_BARS;
    for (let i = 0; i < WAVE_BARS; i++) {
      const o = child(this.voice.obj, "WaveBar" + i);
      setLocal(o, -waveW / 2 + bw * (i + 0.5), 0.2, 0.08);
      const r = o.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
      r.size = new vec2(bw * 0.55, 0.15);
      r.cornerRadius = (bw * 0.55) / 2;
      r.border = false;
      r.backgroundColor = additive(withAlpha(MINT, 0.85));
      this.voiceBars.push(r);
      this.wave.push(0);
    }
    this.voiceCaption = this.T(this.voice.obj, "VoiceCaption", "", MINIMAL ? 0.7 : 0.55, { boxW: vw - 1.0, boxH: 0.9 });
    // Confirm what was heard: two point-and-hold buttons just above the panel (only while something waits).
    this.heardBtnY = VOICE_H / 2 + 0.45 + DOCK_H / 2;
    for (const b of HEARD_BTNS) {
      const p = this.makePill(this.hud, b.name, b.w + 0.6, DOCK_H);
      this.put(p.label, b.text, b.key === "signit" ? MINT : TEXT);
      p.fire = b.key === "signit" ? () => this.confirmHeard("point") : () => this.clearHeard("point");
      p.x = b.x;
      this.heardPills.push(p);
    }
    setLocal(this.voiceCaption.getSceneObject(), 0, -VOICE_H / 2 + 0.6, 0.1);
    if (MINIMAL) {
      // One centred block: buttons, then the tag, then what was heard, evenly spaced; no waveform.
      for (const r of this.voiceBars) r.enabled = false;
      this.voiceTag.horizontalAlignment = HorizontalAlignment.Center;
      setLocal(this.voiceTag.getSceneObject(), 0, 0.3, 0.1);
      setLocal(this.voiceCaption.getSceneObject(), 0, -0.55, 0.1);
      this.heardBtnY = 0.3 + 0.55 + DOCK_H / 2;
      const gap = 0.6;
      const total = this.heardPills.reduce((a, p) => a + p.w, 0) + gap * (this.heardPills.length - 1);
      let x = -total / 2;
      for (const p of this.heardPills) {
        p.x = x + p.w / 2;
        x += p.w + gap;
      }
    }
    this.voice.obj.enabled = false;

    // ── point-and-hold dock (bottom) and the More sheet (top) ──
    for (let i = 0; i < 4; i++) this.dockPills.push(this.makePill(this.hud, "DockButton" + i, 5, DOCK_H, MINIMAL ? 0.6 : 0.48));
    this.sheetRoot = child(this.hud, "MoreSheet");
    this.sheetBg = glass(this.sheetRoot, "MoreSheetBg", PW, 4, { radius: 1.0, tint: SMOKE, style: "backdrop" });
    for (let i = 0; i < 15; i++) this.sheetPills.push(this.makePill(this.sheetRoot, "SheetButton" + i, 5, DOCK_H, 0.42));
    this.sheetRoot.enabled = false;

    // ── the target hand shape (laid on your hand) and your own hand, finger by finger ──
    this.ghostHalo = new HandView(this.hud, "GhostHalo", { z: 0.4 });
    this.ghostView = new HandView(this.hud, "GhostHand", { z: 0.42 });
    this.myHand = new HandView(this.hud, "MyHand", { joints: 0.26, z: 0.46 });

    // Fingertip cursor (last, so it draws on top).
    this.cursor = child(this.hud, "PinchCursor");
    const ringObj = child(this.cursor, "CursorRing");
    this.cursorRing = ringObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
    this.cursorRing.size = new vec2(1.2, 1.2);
    this.cursorRing.cornerRadius = 0.6;
    this.cursorRing.backgroundColor = additive(withAlpha(TEXT, 0.08));
    this.cursorRing.border = true;
    this.cursorRing.borderSize = 0.14;
    this.cursorRing.borderColor = additive(TEXT);
    const dotObj = child(this.cursor, "CursorDot");
    setLocal(dotObj, 0, 0, 0.02);
    this.cursorDot = dotObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
    this.cursorDot.size = new vec2(0.38, 0.38);
    this.cursorDot.cornerRadius = 0.19;
    this.cursorDot.backgroundColor = additive(withAlpha(TEXT, 0.5));
    this.cursor.enabled = false;
  }

  /** Wrapping text whose box hangs from `yTop` (so more lines grow downward). */
  private topText(parent: SceneObject, name: string, cap: number, xLeft: number, yTop: number, w: number, h: number, align: "left" | "right", color: vec4): Text {
    const t = this.T(parent, name, "", cap, { align, boxW: w, boxH: h, wrap: true, color });
    t.verticalAlignment = VerticalAlignment.Top;
    setLocal(t.getSceneObject(), xLeft + w / 2, yTop - h / 2, 0.1);
    return t;
  }

  /** The step pane: picture of the current sign / letter on the left; on the right the step, what to do, and live feedback. */
  private buildStep(PW: number, y: number): void {
    const g = glass(this.hud, "StepPanel", PW, QUEUE_H, { radius: 1.0, tint: FROST });
    setLocal(g.obj, 0, y, 0);
    const p = g.obj;
    const x0 = -PW / 2 + 0.5;
    const pw = STEP_PIC_W;
    const picObj = child(p, "StepPicture");
    setLocal(picObj, x0 + pw / 2, 0.35, 0.08);
    const pic = this.picture(picObj, pw);
    // A small outline of the hand shape when there is no letter picture (most dictionary signs).
    this.stepGhost = new HandView(p, "StepGhost", { joints: 0.14, z: 0.1 });
    setLocal(this.stepGhost.root, x0 + pw / 2, 0.35, 0.1);
    const big = this.T(p, "StepBig", "", 2.0, { boxW: pw + 0.4 });
    setLocal(big.getSceneObject(), x0 + pw / 2, 0.35, 0.1);
    const label = this.T(p, "StepLabel", "", 0.5, { boxW: pw + 0.6, color: MINT });
    setLocal(label.getSceneObject(), x0 + pw / 2, -QUEUE_H / 2 + 0.45, 0.1);
    this.rect(p, "StepDivider", 0.035, QUEUE_H - 1.0, withAlpha(TEXT, 0.28), x0 + pw + 0.4, 0);
    const xr = x0 + pw + 0.8;
    const rw = PW / 2 - 0.5 - xr;
    const progress = this.TL(p, "StepProgress", "", 0.38, xr, QUEUE_H / 2 - 0.8, rw, { color: SOFT });
    const todo = this.TL(p, "StepDo", "", 0.5, xr, 0.45, rw, { boxH: 1.2, wrap: true });
    const live = this.TL(p, "StepLive", "", 0.55, xr, -0.7, rw, { boxH: 0.8, wrap: true, color: AMBER });
    const more = this.TL(p, "StepMore", "", 0.38, xr, -1.5, rw, { boxH: 0.8, wrap: true, color: SOFT });
    const checks: Text[] = [];
    for (let i = 0; i < 5; i++) {
      const t = this.T(p, "StepCheck" + i, "", 0.38, { boxW: rw / 5 });
      setLocal(t.getSceneObject(), xr + (i + 0.5) * (rw / 5), -1.5, 0.1);
      checks.push(t);
    }
    const hy = -QUEUE_H / 2 + 0.38;
    this.rect(p, "StepHoldTrack", rw, 0.16, withAlpha(TEXT, 0.16), xr + rw / 2, hy, 0.05);
    const holdBar = this.rect(p, "StepHoldBar", rw, 0.16, MINT, xr + rw / 2, hy, 0.07);
    this.step = { root: p, pic, picObj, picShown: "", big, label, progress, todo, live, more, checks, holdBar, holdObj: holdBar.getSceneObject(), holdX0: xr, holdW: rw };
    if (MINIMAL) this.buildStrip(p);
    p.enabled = false;
  }

  /**
   * Minimal look: the step pane becomes a floating strip a little above the middle: one white tile per step
   * (picture, or the word), the sentence under it, and one live hint. The pane's own parts stay in the
   * scene with their text (tests read them) but draw nothing.
   */
  private buildStrip(p: SceneObject): void {
    for (let i = 0; i < p.getChildrenCount(); i++) {
      const c = p.getChild(i);
      if (c.name === "StepLive") continue;
      for (const comp of c.getComponents("Component.Text")) comp.enabled = false;
      for (const comp of c.getComponents(RoundedRectangle.getTypeName())) comp.enabled = false;
    }
    this.stepGhost.root.getTransform().setLocalScale(new vec3(0.0001, 0.0001, 0.0001));
    setLocal(p, 0, STRIP_Y, 0);

    const root = child(p, "SignStrip");
    const tiles: StripTile[] = [];
    for (let i = 0; i < STRIP_MAX; i++) {
      const obj = child(root, "StripTile" + i);
      const bg = obj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
      bg.size = new vec2(STRIP_TILE, STRIP_TILE);
      bg.cornerRadius = 0.18;
      bg.backgroundColor = additive(withAlpha(TEXT, 0.95));
      bg.border = false;
      const picObj = child(obj, "StripPic" + i);
      setLocal(picObj, 0, 0, 0.02);
      const pic = this.picture(picObj, STRIP_TILE * 0.94);
      const word = label(obj, "StripWord" + i, "", 0.42, { boxW: STRIP_TILE - 0.1, boxH: STRIP_TILE - 0.1, wrap: true, color: new vec4(0.08, 0.08, 0.12, 1) });
      setLocal(word.getSceneObject(), 0, 0, 0.03);
      const check = this.T(obj, "StripCheck" + i, "", 0.4, { boxW: STRIP_TILE * 2.4, color: MINT });
      setLocal(check.getSceneObject(), 0, -STRIP_TILE / 2 - 0.4, 0.03);
      // No picture for this hand shape (most dictionary signs): its outline, drawn small inside the tile.
      const shape = new HandView(obj, "StripShape" + i, { z: 0.03 });
      obj.enabled = false;
      tiles.push({ obj, bg, pic, picObj, picShown: "", word, check, shape, shapeShown: "" });
    }
    const caption = this.T(p, "StripCaption", "", 0.8, { boxW: 2 * this.halfW - 2 * EDGE, boxH: 0.9 });
    setLocal(caption.getSceneObject(), 0, -STRIP_TILE / 2 - 1.7, 0.1);
    // The one live hint ("Curl your thumb", "✓ hold it") sits under the sentence.
    setTextRect(this.step.live, this.step.live.getSceneObject(), 2 * this.halfW - 2 * EDGE, 0.8);
    this.step.live.horizontalAlignment = HorizontalAlignment.Center;
    this.step.live.size = Math.round(this.step.live.size * 1.3);
    setLocal(this.step.live.getSceneObject(), 0, -STRIP_TILE / 2 - 2.55, 0.1);
    this.strip = { root, tiles, caption };
  }

  /** Lay out the strip for this frame: done tiles get a ✓, the current one is bigger and lit violet. */
  private renderStrip(q: { steps: QStep[]; cur: number }): void {
    const n = q.steps.length;
    const from = n > STRIP_MAX ? Math.max(0, Math.min(q.cur - 2, n - STRIP_MAX)) : 0;
    const shown = Math.min(n - from, STRIP_MAX);
    const total = shown * STRIP_TILE + (shown - 1) * STRIP_GAP;
    for (let i = 0; i < STRIP_MAX; i++) {
      const t = this.strip.tiles[i];
      const k = from + i;
      const on = i < shown;
      this.show(t.obj, on);
      if (!on) continue;
      const s = q.steps[k];
      const cur = k === q.cur;
      const done = k < q.cur;
      setLocal(t.obj, -total / 2 + STRIP_TILE / 2 + i * (STRIP_TILE + STRIP_GAP), cur ? 0.15 : 0, cur ? 0.06 : 0.04);
      const sc = cur ? 1.3 : 0.85; // the one to sign now stands out
      t.obj.getTransform().setLocalScale(new vec3(sc, sc, sc));
      t.bg.backgroundColor = additive(withAlpha(TEXT, done ? 0.55 : 0.95));
      t.bg.border = cur;
      if (cur) {
        t.bg.borderSize = 0.1;
        t.bg.borderColor = additive(VIOLET);
      }
      if (s.pic !== t.picShown) {
        t.picShown = s.pic;
        t.picObj.enabled = !!s.pic;
        if (s.pic) t.pic.texture = HAND_TEX[s.pic];
      }
      const outline = !s.pic && s.shape && hasPose(s.shape) ? s.shape : "";
      t.shape.show(!!outline);
      if (outline && outline !== t.shapeShown) {
        t.shapeShown = outline;
        const pose = ghostPose(outline);
        t.shape.set(placePose(pose.pts, { x: -0.15, y: -1.0 }, 1.0, false, pose.turn), 0.13, () => new vec4(0.36, 0.26, 0.78, 1));
      }
      // The word goes inside the tile only when there is nothing to draw; otherwise under it.
      this.put(t.word, s.pic || outline ? "" : s.label);
      this.put(t.check, done ? "✓" : s.sign && (s.pic || outline) ? s.label : "", done ? MINT : TEXT);
    }
  }

  /** The sentence the strip is signing: what you said last, else the word itself. */
  private stripCaption(): string {
    const th = this.snap.thread;
    for (let i = th.length - 1; i >= 0; i--) if (th[i].who === "wearer") return th[i].text;
    const g = this.guide;
    return g ? g.word : "";
  }

  /** The steps of what the guide teaches now, and which one is current (= steps.length when all done). */
  private queue(): { steps: QStep[]; cur: number } | null {
    const g = this.guide;
    if (!g) return null;
    const steps: QStep[] = [];
    if (g.sign) steps.push({ sign: true, label: g.sign.gloss.replace(/^ASL:\s*/, "").split(" + ")[0], pic: g.sign.pic, shape: g.sign.shape });
    const word = this.state ? this.state.word : g.word.toUpperCase().replace(/[^A-Z]/g, "");
    if (!g.onSign || g.word) for (const ch of word) steps.push({ sign: false, label: ch, pic: HAND_TEX[ch] ? ch : "", shape: ch });
    let cur: number;
    if (g.done) cur = steps.length;
    else if (g.onSign) cur = 0;
    else cur = (g.sign ? 1 : 0) + (this.state ? (this.state.done ? word.length : this.state.index) : 0);
    return { steps, cur };
  }

  /** The step pane, one step at a time: picture, step n of m, what to do, and live feedback from the hand checker. */
  private renderStep(screen: Screen): void {
    const g = this.guide;
    const q = screen === "you" || screen === "practice" ? this.queue() : null;
    const on = !!g && !!q && q.steps.length > 0 && (screen === "practice" || !g.done);
    this.stepOn = on;
    const st = this.step;
    this.show(st.root, on);
    if (!on || !g || !q) return;
    const n = q.steps.length;
    const cur = q.cur;
    const now = cur < n ? q.steps[cur] : null;

    // Progress: the whole order, the current step in [brackets].
    let from = 0, to = n;
    if (n > 9) {
      from = Math.max(0, Math.min(cur - 3, n - 9));
      to = from + 9;
    }
    const strip = q.steps.slice(from, to).map((x, k) => (from + k < cur ? "✓" + x.label : from + k === cur ? `[${x.label}]` : x.label));
    const head = now ? `STEP ${cur + 1} OF ${n}` : "ALL DONE";
    const pl = this.plan;
    if (pl && pl.words.length > 1) {
      // A sentence: the words in order, and where you are inside the current one.
      const words = pl.words.map((w, k) => (k < pl.i ? "✓" : k === pl.i ? "[" : "") + w.toUpperCase() + (k === pl.i ? "]" : ""));
      const inner = now && !now.sign && n > 1 ? `  ·  letter ${cur + 1}/${n}` : "";
      this.put(st.progress, `WORD ${pl.i + 1} OF ${pl.words.length}   ${words.join("  ")}${inner}`);
    } else this.put(st.progress, `${head}   ${from > 0 ? "… " : ""}${strip.join("  ")}${to < n ? " …" : ""}`);

    // Left: the picture (or the letter, big, when there is none).
    const pic = now ? now.pic : "";
    if (pic !== st.picShown) {
      st.picShown = pic;
      st.picObj.enabled = !!pic;
      if (pic) st.pic.texture = HAND_TEX[pic];
    }
    const outline = !pic && now && now.shape && hasPose(now.shape) ? now.shape : "";
    this.stepGhost.show(!!outline);
    if (outline && outline !== this.stepGhostShape) {
      this.stepGhostShape = outline;
      const pose = ghostPose(outline);
      this.stepGhost.set(placePose(pose.pts, { x: -0.25, y: -1.35 }, 1.3, false, pose.turn), 0.16, () => withAlpha(TEXT, 0.85));
    }
    this.put(st.big, pic || outline ? "" : now ? (now.sign ? "" : now.label) : "✓", MINT);
    this.put(st.label, now ? (now.sign ? now.label : `Letter ${now.label}`) : "Done", MINT);

    // Right: what to do now, and what to change (live).
    const gi = this.ghostInfo;
    const hand = gi ? gi.hand : !!this.features;
    const s = this.state;
    let todo = "", live = "", liveCol = AMBER, more = "", hold = -1;
    let checks: { part: string; ok: boolean }[] = [];
    if (!now || (!g.onSign && s && s.done)) {
      todo = s && !g.onSign ? `✓ You spelled ${s.word}!` : g.sign ? `✓ You signed ${g.sign.english}` : "✓ Done";
      live = screen === "practice" ? "Well done. Next word, or Again (under More ⋯)." : 'Say something else, or say "finish" to hand over.';
      liveCol = MINT;
    } else if (gi && gi.calibrating) {
      todo = "First, calibrate: hold your open hand up where you like to sign, and keep it still.";
      live = gi.hand ? `Keep still… ${gi.calPct}%` : "No hand yet · hold it up in front of you";
      more = "So I know how far away your hand is (front / back).";
      hold = gi.calPct / 100;
    } else if (g.onSign && g.sign) {
      const pr = g.sign.params;
      todo = `Sign ${g.sign.english} · Hand: ${pr[0].text}`;
      more = `Where: ${pr[1].text} · Move: ${pr[2].text}`;
      if (!hand) (live = "Raise your hand: the outline sits on it"), (liveCol = TEXT);
      else if (gi && gi.checked && !gi.allOk) live = gi.fix;
      else if (gi && gi.checked) (live = `Shape ✓ · do the movement${".".repeat(1 + Math.floor((this.signHold / SIGN_HOLD_S) * 3))}`), (liveCol = MINT);
      else (live = 'Match the outline, do the movement, then say "next"'), (liveCol = TEXT);
      if (hand && gi && gi.checked) hold = Math.max(0.04, gi.match);
    } else if (s) {
      todo = `${s.target}: ${s.how || "no checker for this letter yet."}`;
      checks = s.result && hand ? s.result.checks : [];
      hold = s.hold;
      if (this.celebrate > 0) (live = "✓ Nice!"), (liveCol = MINT);
      else if (/^No checker/.test(s.tip)) live = 'No checker for this letter yet: say "next" to skip';
      else if (!hand) (live = "Raise your hand: the outline sits on it"), (liveCol = TEXT);
      else if (s.result && s.result.ok) (live = `✓ ${s.target}: hold it steady`), (liveCol = MINT);
      else live = (gi && gi.fix) || s.tip;
      // The bar: how much of the shape is right, then (once right) how long you've held it.
      if (hold <= 0 && hand && gi && gi.checked) hold = Math.max(0.04, gi.match * 0.999);
    }
    this.put(st.todo, todo);
    this.put(st.live, live, liveCol);
    if (MINIMAL) {
      this.renderStrip(q);
      this.put(this.strip.caption, screen === "practice" ? g.word.toUpperCase() : this.stripCaption());
    }
    this.put(st.more, checks.length ? "" : more);
    for (let i = 0; i < st.checks.length; i++) {
      const c = checks[i];
      this.put(st.checks[i], c ? `${c.part} ${c.ok ? "✓" : "✗"}` : "", c ? (c.ok ? MINT : RED) : SOFT);
    }
    st.holdObj.enabled = hold > 0;
    if (hold > 0) {
      const w = Math.max(0.2, st.holdW * Math.min(1, hold));
      st.holdBar.size = new vec2(w, 0.16);
      st.holdBar.backgroundColor = additive(hold >= 0.999 || (gi && gi.allOk) ? MINT : withAlpha(AMBER, 0.9));
      setLocal(st.holdObj, st.holdX0 + w / 2, -QUEUE_H / 2 + 0.38, 0.07);
    }
  }

  /** Bottom panel: header (logo, title, badge, subtitle), two columns of rows or the letter view, footer. */
  private buildPanel(PW: number, y: number): void {
    const gT = PANEL_H / 2;
    this.panelTop = gT;
    const panel = glass(this.hud, "GuidePanel", PW, PANEL_H, { radius: 1.2, tint: FROST, style: "backdrop" });
    this.guidePanelObj = panel.obj;
    setLocal(panel.obj, 0, y, 0);
    const p = panel.obj;
    const x0 = -PW / 2 + 0.6, IW = PW - 1.2;
    this.panelIW = IW;

    // Logo: a soft mint → lilac tile (start screen only).
    this.logo = child(p, "Logo");
    setLocal(this.logo, x0 + 0.65, gT - 0.95, 0.05);
    const lg = this.logo.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
    lg.size = new vec2(1.3, 1.1);
    lg.cornerRadius = 0.45;
    lg.border = false;
    lg.gradient = true;
    lg.setBackgroundGradient({
      type: "Linear",
      start: new vec2(-1, 1),
      end: new vec2(1, -1),
      stop0: { enabled: true, color: additive(withAlpha(MINT, 0.95)), percent: 0 },
      stop1: { enabled: true, color: additive(new vec4(0.78, 0.72, 1, 0.9)), percent: 0.6 },
      stop2: { enabled: true, color: additive(new vec4(1, 1, 1, 0.85)), percent: 1 },
      stop3: { enabled: false },
      stop4: { enabled: false },
    });

    this.guideTitle = this.TL(p, "GuideTitle", "", 0.8, x0, gT - 0.95, IW * 0.64, { boxH: 1.1 });
    this.guideBadge = this.T(p, "CardBadge", "", 0.3, { align: "right", boxW: IW * 0.34, color: AMBER });
    setLocal(this.guideBadge.getSceneObject(), x0 + IW - (IW * 0.34) / 2, gT - 0.95, 0.1);
    this.guideSub = this.TL(p, "GuideSub", "", 0.42, x0, gT - 1.9, IW, { boxH: 1.0, wrap: true, color: SOFT });
    this.rect(p, "TopDivider", IW, 0.035, withAlpha(TEXT, 0.28), 0, gT - 2.6);
    this.rect(p, "FootDivider", IW, 0.035, withAlpha(TEXT, 0.28), 0, -gT + 1.15);
    this.footer = this.TL(p, "GuideFooter", "", 0.34, x0, -gT + 0.58, IW, { color: SOFT });

    // Rows in two columns: info, sign parts, their-turn tips.
    this.signRoot = child(p, "SignCardPanel");
    const colW = IW / 2;
    for (let i = 0; i < ROWS; i++) {
      const obj = child(this.signRoot, "Row" + i);
      const tile = glass(obj, "RowTile" + i, 1.1, 1.1, { radius: 0.3, shadow: false, tint: FROST });
      setLocal(tile.obj, 0.55, 0, 0);
      const glyph = this.T(obj, "RowIcon" + i, "", 0.42, { boxW: 1.1 });
      setLocal(glyph.getSceneObject(), 0.55, 0, 0.1);
      const picObj = child(obj, "RowPic" + i);
      setLocal(picObj, 0.55, 0, 0.08);
      const pic = this.picture(picObj, 0.95);
      const title = this.TL(obj, "RowTitle" + i, "", 0.46, 1.45, 0.3, colW - 1.7);
      const text = this.TL(obj, "RowText" + i, "", 0.36, 1.45, -0.36, colW - 1.7, { boxH: 0.85, wrap: true, color: SOFT });
      this.rows.push({ obj, glyph, pic, picObj, title, text });
    }

    // Letter view: big letter + picture on the left, the word and the checker on the right.
    this.letterRoot = child(p, "LetterRoot");
    const midY = (gT - 2.6 + (-gT + 1.15)) / 2;
    this.holdX = x0 + 1.9;
    this.bigLetter = this.T(this.letterRoot, "BigLetter", "", 3.0, { boxW: 3.6 });
    setLocal(this.bigLetter.getSceneObject(), this.holdX, midY + 0.25, 0.1);
    this.letterPicObj = child(this.letterRoot, "LetterPicture");
    setLocal(this.letterPicObj, x0 + 6.0, midY, 0.08);
    this.letterPic = this.picture(this.letterPicObj, 4.0);
    this.holdY = midY - 2.0;
    this.rect(this.letterRoot, "HoldTrack", 3.0, 0.3, withAlpha(TEXT, 0.18), this.holdX, this.holdY, 0.05);
    this.holdBar = this.rect(this.letterRoot, "HoldBar", 3.0, 0.3, MINT, this.holdX, this.holdY, 0.07);
    this.holdBarObj = this.holdBar.getSceneObject();
    const xr = x0 + 8.6, rw = IW - 8.6;
    this.wordX = xr + 0.45;
    for (let i = 0; i < WORD_SLOTS; i++) this.wordLetters.push(this.T(this.letterRoot, "WordLetter" + i, "", 0.65, { boxW: 0.9 }));
    this.howText = this.TL(this.letterRoot, "HowText", "", 0.38, xr, midY + 0.55, rw, { boxH: 1.1, wrap: true });
    for (let i = 0; i < 5; i++) {
      const t = this.T(this.letterRoot, "Check" + i, "", 0.34, { boxW: rw / 5 });
      setLocal(t.getSceneObject(), xr + (i + 0.5) * (rw / 5), midY - 0.6, 0.1);
      this.checkTexts.push(t);
    }
    this.tipText = this.TL(this.letterRoot, "TipText", "", 0.4, xr, midY - 1.6, rw, { boxH: 1.0, wrap: true, color: AMBER });
  }

  /** A handshape picture (247 × 256 px), `w` wide. */
  private picture(obj: SceneObject, w: number): RoundedRectangle {
    const img = obj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
    img.size = new vec2(w, (w * 256) / 247);
    img.cornerRadius = Math.min(0.4, w * 0.12);
    img.useTexture = true;
    img.textureMode = "Stretch";
    img.border = false;
    img.blendMode = 1; // Normal: keep the picture's transparent background
    obj.enabled = false;
    return img;
  }

  /** Knob options per screen (first = most likely next step). */
  private buildMenus(): void {
    const phrase = (q: (typeof QUICK)[number]): KnobOption => ({
      name: q.name,
      text: q.text,
      run: () => {
        // A phrase stands in for speech; "my name is …" goes through the
        // same resolver speech would use, so the name gets its fingerspelling.
        if (q.say) this.convo.asr(q.say, true);
        else if (q.id) this.convo.choosePhrase(q.id);
      },
    });
    const practiseLetters = () => this.startPractice(PRACTICE_WORDS[this.freeWordIndex], true);
    this.menus = {
      Idle: [
        { name: "StartButton", text: "Start", run: () => this.cmd("start") },
        { name: "PractiseButton", text: "Practise letters", run: practiseLetters },
        { name: "TextSizeButton", text: "Text: M", run: () => this.cycleTextSize() },
      ],
      Consent: [
        { name: "AgreeButton", text: "I agree", run: () => this.cmd("accept_consent") },
        { name: "DeclineButton", text: "Back", run: () => this.cmd("decline_consent") },
      ],
      You: [
        { name: "ContextButton", text: "", run: () => this.contextAction().run() },
        { name: "CancelButton", text: "Back", run: () => this.cancelSign() },
        { name: "SpellButton1", text: "", run: () => this.spellCandidate(1) },
        { name: "SpellButton2", text: "", run: () => this.spellCandidate(2) },
        ...QUICK.map(phrase),
      ],
      Them: [
        { name: "ConfirmButton", text: "Confirm", run: () => this.cmd("confirm") },
        { name: "BackspaceButton", text: "Delete letter", run: () => this.cmd("backspace") },
        { name: "SpaceButton", text: "Space", run: () => this.cmd("word_break") },
        { name: "ClearButton", text: "Again", run: () => this.cmd("clear") },
      ],
      Session: [
        { name: "TurnButton", text: "Their turn", run: () => this.cmd("switch_direction") },
        { name: "RepeatButton", text: "Repeat", run: () => this.cmd("repeat") },
        { name: "PinButton", text: "Pin", run: () => this.cmd("pin") },
        { name: "PauseButton", text: "Pause", run: () => this.cmd("pause") },
        { name: "StopButton", text: "End", run: () => this.cmd("stop") },
      ],
      Paused: [
        { name: "ResumeButton", text: "Resume", run: () => this.cmd("resume") },
        { name: "PausedStopButton", text: "Stop & clear", run: () => this.cmd("stop") },
      ],
      Stopped: [
        { name: "RestartButton", text: "Start again", run: () => this.cmd("start") },
        { name: "StoppedPractiseButton", text: "Practise letters", run: practiseLetters },
      ],
      Practice: [
        { name: "BackButton", text: "Back", run: () => this.endPractice() },
        { name: "SkipButton", text: "Skip letter", run: () => (this.state = this.coach.skip()) },
        { name: "AgainButton", text: "Again", run: () => this.practice && this.startPractice(this.practice.word, this.practice.free) },
        {
          name: "WordButton",
          text: "Next word",
          run: () => {
            this.freeWordIndex = (this.freeWordIndex + 1) % PRACTICE_WORDS.length;
            this.startPractice(PRACTICE_WORDS[this.freeWordIndex], true);
          },
        },
      ],
    };
  }

  private cycleTextSize(): void {
    this.textSize = (this.textSize + 1) % this.TEXT_SIZES.length;
    setTextScale(this.TEXT_SIZES[this.textSize].scale);
  }

  /** Sets text only when it changed (text layout is not free). */
  private put(t: Text, s: string, color?: vec4): void {
    if (this.textCache.get(t) !== s) {
      t.text = s;
      this.textCache.set(t, s);
    }
    if (color) t.textFill.color = color;
  }

  private show(o: SceneObject, on: boolean): void {
    if (o.enabled !== on) o.enabled = on;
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
    const screen = this.screenFor();
    // Your turn: a spelled word is finished once the ✓ has shown, so you're back to listening.
    const gd = this.guide;
    if (screen === "you" && gd && !gd.done && !gd.onSign && this.state && this.state.done && this.celebrate <= 0) gd.done = true;
    if (screen !== this.screen) {
      print(`[Closer] screen: ${this.screen} → ${screen}`);
      this.screen = screen;
    }
    const letters = !!this.guide && !this.guide.onSign && !!this.state && (screen === "you" || screen === "practice");
    this.show(this.letterRoot, letters);
    this.show(this.signRoot, !letters);
    this.show(this.logo, screen === "idle");
    if (letters) this.renderLetters();
    else if (screen === "you") this.renderSign();
    else this.renderInfo(screen);
    this.renderStatus(screen);
    this.renderStep(screen);
    // While a step is up, the bottom pane says everything: no instruction pane, no expand button.
    // Only consent opens the big pane by itself; everywhere else it waits for a pinch, so the middle stays clear.
    const collapsible = screen !== "consent" && !this.stepOn;
    const g0 = this.guide;
    // Something heard waits for a yes: keep the view clear around the confirm buttons.
    const waiting = !!this.heard && screen === "you" && !(g0 && !g0.done);
    const open = !this.stepOn && !waiting && (!collapsible || this.detailsOpen);
    this.show(this.guidePanelObj, open);
    this.show(this.expandBtn.obj, false); // help now lives under More ⋯
    setLocal(this.pop.obj, 0, open ? this.popHighY : this.popLowY, 0.3);
    // Your turn and nothing to sign right now: listen, with a live caption and waveform.
    const g = this.guide;
    this.voiceOn = screen === "you" && !(g && !g.done);
    this.show(this.voice.obj, this.voiceOn);
    if (!this.voiceOn) for (const p of this.heardPills) this.show(p.g.obj, false);
    if (this.voiceOn) {
      this.voiceY = open ? this.voiceHighY : this.voiceLowY;
      setLocal(this.voice.obj, 0, this.voiceY, 0.3);
      this.renderVoiceText();
      for (const p of this.heardPills) {
        this.show(p.g.obj, waiting);
        p.key = waiting ? (p.g.obj.name === "SignItButton" ? "signit" : "again") : "";
        if (waiting) setLocal(p.g.obj, p.x, this.voiceY + this.heardBtnY, 0.4), (p.y = this.voiceY + this.heardBtnY);
      }
    }
    this.renderPopup(screen);
  }

  private renderVoiceText(): void {
    const s = this.snap;
    const listening = this.speech === "listening";
    const now = getTime();
    const h = this.heard;
    const talking = !!this.partialText && now - this.partialAt < 2.5 && (!h || this.partialAt > h.at);
    if (h && !talking) {
      this.put(this.voiceTag, h.conf < 0.5 ? "HEARD (NOT SURE) · IS THIS RIGHT?" : "HEARD · IS THIS RIGHT?", AMBER);
      this.put(this.voiceCaption, MINIMAL ? `"${h.text}"` : `"${h.text}"  ·  hold ✓ Sign it, or say it again`, TEXT);
      return;
    }
    this.put(this.voiceTag, listening ? "● LISTENING · say what you want to sign" : this.speech === "starting" ? "○ STARTING THE MIC…" : "○ MIC OFF", listening ? MINT : AMBER);
    const last = s.thread.length ? s.thread[s.thread.length - 1] : null;
    if (talking) this.put(this.voiceCaption, `"${this.partialText}…"`, TEXT);
    else if (this.speech === "unavailable") this.put(this.voiceCaption, `Speech unavailable: ${this.speechWhy || "not started"}`, AMBER);
    else if (last && last.who === "partner" && getTime() - this.popAt < POP_S * 2) this.put(this.voiceCaption, `They said: ${last.text}`, AMBER);
    else if (last && last.who === "wearer" && getTime() - this.popAt < POP_S) this.put(this.voiceCaption, `You said: ${last.text}`, SOFT);
    else this.put(this.voiceCaption, "Say it out loud…", SOFT);
  }

  /** Scroll the waveform: mic levels from the laptop recognizer, or a gentle pulse when there are none. */
  private renderWave(dt: number): void {
    if (!this.voiceOn) {
      this.levelQueue = [];
      return;
    }
    this.waveT += dt;
    let stepped = false;
    while (this.waveT >= WAVE_STEP_S) {
      this.waveT -= WAVE_STEP_S;
      stepped = true;
      let v: number;
      if (this.levelQueue.length) v = this.levelQueue.shift()!;
      else if (this.speech === "listening" && !this.laptopOn) v = getTime() - this.lastPartialAt < 0.6 ? 20 + Math.random() * 35 : 2 + Math.random() * 4;
      else v = this.wave[this.wave.length - 1] * 0.55; // between samples: ease down
      if (this.speech !== "listening") v = 0;
      this.wave.shift();
      this.wave.push(v);
    }
    if (!stepped) return;
    for (let i = 0; i < WAVE_BARS; i++) {
      const h = 0.15 + Math.min(1, this.wave[i] / 25) * 1.5;
      const r = this.voiceBars[i];
      r.size = new vec2(r.size.x, h);
    }
  }

  // ───────── ghost hand + calibration ─────────

  /** Your hand's 21 points on the HUD, which hand it looks like, and how far it is from the camera. */
  private readMine(h: HandJoints | null): void {
    if (!h) {
      this.mine = null;
      return;
    }
    const all = [h.wrist, ...h.thumb, ...h.index, ...h.middle, ...h.ring, ...h.pinky];
    this.mine = all.map((p) => {
      const v = this.toHud(p);
      return { x: v.x, y: v.y };
    });
    const m = this.mine;
    const up = { x: m[J.middle].x - m[J.wrist].x, y: m[J.middle].y - m[J.wrist].y };
    const across = (m[J.index].x - m[J.pinky].x) * up.y - (m[J.index].y - m[J.pinky].y) * up.x;
    this.mirrorHand = across < 0; // index on the left of the hand: draw the ghost mirrored
    const cam = this.camera.getTransform().getWorldPosition();
    this.handDist = cam.distance(new vec3(h.wrist.x, h.wrist.y, h.wrist.z));
  }

  private loadCalibration(): void {
    try {
      const st = global.persistentStorageSystem.store;
      if (st.has("closer.cal.s")) {
        this.cal = { d0: st.getFloat("closer.cal.d0"), x: st.getFloat("closer.cal.x"), y: st.getFloat("closer.cal.y"), s: st.getFloat("closer.cal.s") };
        print(`[SignCheck] hand calibration loaded: ${this.cal.d0.toFixed(0)} cm`);
      }
    } catch (e) {
      print(`[SignCheck] no saved calibration: ${e}`);
    }
  }

  private saveCalibration(): void {
    if (!this.cal) return;
    try {
      const st = global.persistentStorageSystem.store;
      st.putFloat("closer.cal.d0", this.cal.d0);
      st.putFloat("closer.cal.x", this.cal.x);
      st.putFloat("closer.cal.y", this.cal.y);
      st.putFloat("closer.cal.s", this.cal.s);
    } catch (e) {
      print(`[SignCheck] calibration not saved: ${e}`);
    }
  }

  /** Test hook: use a fixed calibration (not saved), so tests don't depend on a real hand. */
  setTestCalibration(): void {
    this.cal = { d0: 40, x: GHOST_DEFAULT.x, y: GHOST_DEFAULT.y, s: GHOST_DEFAULT.s };
  }

  /** Start calibrating again (Options → Calibrate hand). */
  recalibrate(): void {
    this.cal = null;
    this.calHold = 0;
    this.calPrev = null;
    print("[SignCheck] calibrate: hold an open hand still where you like to sign");
  }

  /** Which handshape the ghost shows now ("" = none). */
  private ghostTarget(): string {
    const screen = this.screenFor();
    if (screen !== "you" && screen !== "practice") return "";
    const g = this.guide;
    if (!g || g.done) return "";
    if (!g.onSign && this.state && !this.state.done) return this.state.target;
    if (g.onSign && g.sign && g.sign.shape) return g.sign.shape;
    return "";
  }

  /**
   * The target shape is laid on your own hand (wrist, palm size, direction), so you only change
   * the shape, never "where". Your hand is drawn finger by finger (green right, amber change),
   * the outline fades as you match, and the step pane names the one thing to fix.
   */
  private updateGhost(dt: number): void {
    const target = this.ghostTarget();
    this.calibrating = false;
    const on = !!target;
    const m = this.mine;
    const f = this.features;
    // Only on your hand: with no hand seen, an outline in mid-air just covers the view (the hint says "Raise your hand").
    this.ghostView.show(on && !!m);
    this.ghostHalo.show(on && !!m);
    // Minimal: only the violet outline is drawn; your own hand is the real one, so no second drawing of it.
    this.myHand.show(false);
    if (!on) {
      this.ghostInfo = null;
      return;
    }
    const pose = ghostPose(target);
    const l = letterOf(target);
    const checks: PartCheck[] = f ? (l ? checkLetter(f, l).checks : shapeChecks(f, target)) : [];
    // Per finger: thumb, index, middle, ring, little. Pair checks (cross / together / spread) count for index + middle.
    const fingerOk: (boolean | null)[] = [null, null, null, null, null];
    const PART_FINGER: Record<string, number[]> = { Thumb: [0], Index: [1], Middle: [2], Ring: [3], Little: [4], Cross: [1, 2], Together: [1, 2], Spread: [1, 2] };
    for (const c of checks) for (const i of PART_FINGER[c.part] || []) fingerOk[i] = fingerOk[i] === false ? false : c.ok;
    const okCount = checks.filter((c) => c.ok).length;
    const match = checks.length ? okCount / checks.length : 0;
    const fix = (checks.find((c) => !c.ok) || { fix: "" }).fix;

    const pts = m ? anchorPose(pose.pts, m, this.mirrorHand) : placePose(pose.pts, { x: GHOST_DEFAULT.x, y: GHOST_DEFAULT.y }, GHOST_DEFAULT.s, false, pose.turn);
    const palm = m ? Math.hypot(m[J.index].x - m[J.pinky].x, m[J.index].y - m[J.pinky].y) : GHOST_DEFAULT.s;
    // A thin bright violet line with a soft wide glow behind it. A finger turns mint once it matches.
    const fingerCol = (fi: number, a: number) => withAlpha(fi >= 0 && fingerOk[fi] === true ? MINT : VIOLET, a);
    const core = Math.max(0.13, palm * 0.1);
    this.ghostHalo.set(pts, core * 3, (fi) => fingerCol(fi, 0.22));
    this.ghostView.set(pts, core, (fi) => fingerCol(fi, 1));
    this.ghostInfo = { calibrating: false, calPct: 0, hand: !!m, moves: [], allOk: checks.length > 0 && okCount === checks.length, match, fix, checked: checks.length > 0 };
  }

  /** Back out of the sign being taught (and the rest of its sentence): straight back to listening. */
  private cancelSign(): void {
    const pl = this.plan;
    if (pl) pl.i = pl.words.length - 1; // the sentence ends with this word
    if (this.guide) this.guide.done = true;
    if (!this.practice) this.state = null;
    this.heard = null;
    print("[SignCheck] back: sign cancelled, listening again");
  }

  /** Signing right now: only the short voice commands count, so talk or room noise can't replace the sign. */
  private signingNow(): boolean {
    const g = this.guide;
    return this.screenFor() === "you" && !!g && !g.done && (g.onSign || (!!this.state && !this.state.done));
  }

  /**
   * A final utterance. Controls ("next", "finish", "sign it"…) act at once; anything else on your
   * turn waits as "Heard: …" until you confirm it, so nothing is signed that you didn't mean.
   */
  private heardFinal(text: string, conf = 1): void {
    const t = norm(text);
    if (!t) return;
    this.partialText = "";
    const onYou = this.screenFor() === "you";
    if (onYou && VOICE_CONFIRM.indexOf(t) !== -1) {
      if (this.heard) this.confirmHeard("voice");
      return;
    }
    if (onYou && VOICE_REDO.indexOf(t) !== -1 && this.heard) {
      this.clearHeard("voice");
      return;
    }
    if (VOICE_NEXT.indexOf(t) !== -1 || VOICE_TURN.indexOf(t) !== -1) {
      if (conf < 0.5) {
        print(`[Closer] unsure command ignored: "${text}" (confidence ${conf.toFixed(2)})`);
        return;
      }
      if (this.voiceCommand(text)) return;
    }
    if (conf < MIN_HEARD_CONF) {
      print(`[Closer] too unsure, dropped: "${text}" (confidence ${conf.toFixed(2)})`);
      return;
    }
    if (this.signingNow()) {
      print(`[Closer] ignored while signing: "${text}" (say "next" or "finish")`);
      return;
    }
    if (!onYou) {
      this.convo.asr(text, true);
      return;
    }
    this.heard = { text: text.trim(), conf, at: getTime() };
    print(`[Closer] heard, waiting for confirm: "${this.heard.text}"`);
    this.play(SFX.letter);
    this.render();
  }

  /** Final vs the live caption: commands come from the final; otherwise the live text wins unless the final says more. */
  private pickSaid(final: string, live: string): string {
    const f = norm(final), l = norm(live);
    if (!l || l === f) return final;
    const cmd = (t: string) => VOICE_TURN.indexOf(t) !== -1 || VOICE_NEXT.indexOf(t) !== -1 || VOICE_CONFIRM.indexOf(t) !== -1 || VOICE_REDO.indexOf(t) !== -1;
    if (cmd(f)) return final;
    const words = (t: string) => (t ? t.split(" ").length : 0);
    return words(f) > words(l) ? final : live.trim();
  }

  /** Words as they are being said: shown live in the caption, never acted on. */
  private heardPartial(text: string): void {
    if (!text.trim() || this.signingNow()) return;
    const t = norm(text);
    if (VOICE_TURN.indexOf(t) !== -1 || VOICE_NEXT.indexOf(t) !== -1 || VOICE_CONFIRM.indexOf(t) !== -1 || VOICE_REDO.indexOf(t) !== -1) return;
    this.partialText = text.trim();
    this.partialAt = getTime();
  }

  /** Register what was heard: it becomes the sign / letters to make (Options → Sign it, pinch ✓, or say "sign it"). */
  confirmHeard(how = "test"): void {
    const h = this.heard;
    if (!h) return;
    this.heard = null;
    this.partialText = "";
    this.plan = null;
    print(`[Closer] confirmed (${how}): "${h.text}"`);
    this.convo.asr(h.text, true);
    this.syncGuide();
    this.render();
  }

  /** Drop what was heard and listen again. */
  clearHeard(how = "test"): void {
    if (!this.heard) return;
    print(`[Closer] dropped (${how}): "${this.heard.text}"`);
    this.heard = null;
    this.render();
  }

  /** Test hook: the text waiting for confirmation, or "". */
  heardText(): string {
    return this.heard ? this.heard.text : "";
  }

  /** Test hook / control: open or close the help pane (More ⋯ → Show help). */
  expandPanel(open: boolean): void {
    this.detailsOpen = open;
    print(`[SignCheck] help ${open ? "shown" : "hidden"}`);
    this.render();
  }

  /** Header + rows (two columns) of the bottom panel. */
  private panel(title: string, sub: string, rows: Row[], footer: string, badge = "", logo = false): void {
    const IW = this.panelIW, x0 = -IW / 2;
    const tl = logo ? x0 + 1.6 : x0;
    setLocal(this.guideTitle.getSceneObject(), tl + (IW * 0.64) / 2, this.panelTop - 0.95, 0.1);
    this.put(this.guideTitle, title);
    this.put(this.guideBadge, badge);
    this.put(this.guideSub, sub);
    this.put(this.footer, footer, SOFT);
    for (let i = 0; i < ROWS; i++) {
      const r = this.rows[i];
      const d = rows[i];
      this.show(r.obj, !!d);
      if (!d) continue;
      setLocal(r.obj, x0 + (i % 2) * (IW / 2), this.panelTop - 3.55 - Math.floor(i / 2) * 1.55, 0);
      const pic = d.pic && HAND_TEX[d.pic] ? d.pic : "";
      this.show(r.picObj, !!pic);
      if (pic && r.pic.texture !== HAND_TEX[pic]) r.pic.texture = HAND_TEX[pic];
      this.put(r.glyph, pic ? "" : d.icon);
      this.put(r.title, d.title);
      this.put(r.text, d.text);
    }
  }

  private renderInfo(screen: Screen): void {
    const foot = "ASL only · An aid, not an interpreter.";
    switch (screen) {
      case "consent":
        return this.panel(
          "Before we start",
          "While the session runs, the camera reads the hands in front of you.",
          [
            { icon: "✓", title: "Nothing saved", text: "Nothing is recorded, saved or sent anywhere." },
            { icon: "“ ”", title: "Tell them first", text: "Tell your partner what Closer does." },
            { icon: "■", title: "Stop clears all", text: "Stop wipes the whole session at once." },
          ],
          foot,
        );
      case "paused":
        return this.panel(
          "Paused",
          "Camera reading and speech are off.",
          [
            { icon: "▶", title: "Resume", text: "Carry on where you left off." },
            { icon: "■", title: "Stop & clear", text: "End and wipe the session." },
          ],
          foot,
        );
      case "stopped":
        return this.panel(
          "Stopped",
          "Session cleared. No letters, cards or conversation were kept.",
          [
            { icon: "▶", title: "Start again", text: "Begin a new conversation." },
            { icon: "Aa", title: "Practise", text: "Practise fingerspelling on your own hand." },
          ],
          foot,
        );
      case "them":
        return this.panel(
          "Their turn",
          "Watch their hands. Their letters pop up above this panel.",
          [
            { icon: "Aa", title: "Hold it steady", text: "A letter counts once it is held for a moment." },
            { icon: "?", title: "No guessing", text: "Unsure? It shows ? and asks again." },
            { icon: "✓", title: "Confirm", text: "Point at Confirm below and hold." },
          ],
          `Readable now: ${SUPPORTED_HANDSHAPES.join(" ")}`,
        );
      default:
        return this.panel(
          "Closer",
          "Real-time ASL help, for closer conversations.",
          [
            { icon: "“ ”", title: "Speak", text: "Say it, or pick a phrase under More ⋯." },
            { icon: "Aa", title: "Sign", text: "This panel shows how: a whole sign, or one letter at a time." },
            { icon: "✓", title: "Confirm", text: "Their fingerspelling pops up above this panel. Check every word." },
          ],
          foot,
          "",
          true,
        );
    }
  }

  /** Your turn: a whole-word sign, or a prompt when there is nothing to sign yet. */
  private renderSign(): void {
    const g = this.guide;
    const c = this.snap.card;
    if (g && g.sign && g.done) {
      return this.panel(
        `✓ You signed ${g.sign.english}`,
        "Say something else, or hand over: say \"finish\" or hold Their turn.",
        [],
        "Their turn: they sign, their letters pop up here.",
      );
    }
    if (g && g.sign) {
      const sg = g.sign;
      const rows: Row[] = sg.params.map((p, i) => ({ icon: p.title.charAt(0), title: p.title, text: p.text, pic: i === 0 ? sg.pic : "" }));
      const foot = g.word
        ? `Then spell ${g.word} below, letter by letter: say "next" or hold Next`
        : `Signed it? Say "next" or hold Done signing`;
      return this.panel(`Sign: ${sg.english}`, `${sg.gloss} · one whole sign`, rows, foot, this.snap.stale ? "OUT OF DATE (connection lost)" : sg.badge);
    }
    if (c && c.kind === "ambiguous") return this.panel("Which did you mean?", c.options.map((o) => capFirst(o.english)).join("  ·  "), [], "Say it again, or choose a phrase.");
    if (c && c.kind === "unmatched") {
      const sub = c.candidates.length
        ? `No whole sign in the bank: fingerspell it. hold Fingerspell ${c.candidates.map((w) => w.toUpperCase()).join(" / ")}.`
        : "Choose a phrase, or say it another way.";
      return this.panel(`No sign for "${c.text}" yet`, sub, [], "Only reviewed-draft signs are shown.");
    }
    return this.panel(
      "What do you want to say?",
      this.speech === "listening" ? "Just say it, or pick a phrase under More ⋯." : "Pick a phrase under More ⋯.",
      [
        { icon: "“ ”", title: "Whole words", text: "Words with a sign show as one sign, with its parts." },
        { icon: "Aa", title: "Names", text: "Names are fingerspelled, one letter at a time." },
      ],
      "ASL only · An aid, not an interpreter.",
    );
  }

  /** One letter at a time: the word, the current letter and its picture, the checker. */
  private renderLetters(): void {
    const s = this.state;
    const g = this.guide;
    if (!s || !g) return;
    const free = !!this.practice;
    const title = this.echo ? `Sign ${s.word} back` : free ? `Practise ${s.word}` : `Fingerspell ${s.word}`;
    const sub = g.sign ? "Step 2: after the sign, spell the name, one letter at a time." : "One letter at a time. Hold each one steady; I check your hand.";
    setLocal(this.guideTitle.getSceneObject(), -this.panelIW / 2 + (this.panelIW * 0.64) / 2, this.panelTop - 0.95, 0.1);
    this.put(this.guideTitle, title);
    this.put(this.guideBadge, "");
    this.put(this.guideSub, sub);

    const n = Math.min(WORD_SLOTS, s.word.length);
    const midY = (this.panelTop - 2.6 + (-this.panelTop + 1.15)) / 2;
    for (let i = 0; i < WORD_SLOTS; i++) {
      const t = this.wordLetters[i];
      if (i >= n) {
        this.put(t, "");
        continue;
      }
      setLocal(t.getSceneObject(), this.wordX + i * 0.95, midY + 1.65, 0.1);
      this.put(t, s.word[i], i < s.index ? MINT : i === s.index ? TEXT : FAINT);
    }

    let pic = "";
    if (s.done) {
      this.put(this.bigLetter, "✓", MINT);
      this.put(this.howText, `You spelled ${s.word}!`);
      this.put(this.tipText, free ? "Well done. Next word, or Again (under More ⋯)." : "Well done. Their turn next? Hold Their turn.", MINT);
      for (const c of this.checkTexts) this.put(c, "");
      this.holdBarObj.enabled = false;
    } else {
      pic = HAND_TEX[s.target] ? s.target : "";
      this.put(this.bigLetter, s.target, this.celebrate > 0 ? MINT : TEXT);
      this.put(this.howText, s.how || `No checker for ${s.target} yet.`);
      const checks = s.result ? s.result.checks : [];
      for (let i = 0; i < this.checkTexts.length; i++) {
        const c = checks[i];
        const t = this.checkTexts[i];
        if (!c || !s.handSeen) this.put(t, c ? `${c.part} ·` : "", FAINT);
        else this.put(t, `${c.part} ${c.ok ? "✓" : "✗"}`, c.ok ? MINT : RED);
      }
      const tip = /^No checker/.test(s.tip) ? `No checker for ${s.target} yet: hold Skip letter` : s.tip;
      this.put(this.tipText, this.celebrate > 0 ? "✓ Nice!" : tip, this.celebrate > 0 || (s.result && s.result.ok) ? MINT : AMBER);
      this.holdBarObj.enabled = s.hold > 0;
      const w = Math.max(0.3, 3.0 * s.hold);
      this.holdBar.size = new vec2(w, 0.3);
      setLocal(this.holdBarObj, this.holdX - 1.5 + w / 2, this.holdY, 0.07);
    }
    if (pic !== this.picShown) {
      this.picShown = pic;
      this.letterPicObj.enabled = !!pic;
      if (pic) this.letterPic.texture = HAND_TEX[pic];
    }

    let see: string;
    if (!this.features) see = "No hand yet · hold it up in front of you";
    else if (this.seen) see = `I see: ${this.seen}`;
    else {
      const up = FINGER_NAMES.filter((f) => this.features!.state[f] === "extended").length;
      see = `I see a hand · ${up} finger${up === 1 ? "" : "s"} up`;
    }
    this.put(this.footer, see, SOFT);
  }

  /** Top corners: status and conversation on the left, what to do now on the right. */
  private renderStatus(screen: Screen): void {
    const s = this.snap;
    // The chip: whose turn it is, big; what is on, small.
    let title = "CLOSER",
      sub = "ASL · nothing recorded",
      col = TEXT,
      warn = false;
    if (screen === "practice") (title = "PRACTICE"), (sub = "Checks your own hand · nothing recorded"), (col = MINT);
    else if (screen === "consent") (title = "BEFORE WE START"), (sub = "Nothing is on yet");
    else if (s.phase === "active" && s.turn === "wearer") {
      title = "YOUR TURN";
      col = MINT;
      sub = `Mic ${this.speechLabel()} · camera off · nothing saved`;
      if (this.speech === "unavailable") (sub = `Speech unavailable: ${this.speechWhy || "not started"}`), (warn = true);
    } else if (s.phase === "active") (title = "THEIR TURN"), (col = AMBER), (sub = `Camera ${s.capture.camera ? "reading their hand" : "off"} · mic off · nothing saved`);
    else if (s.phase === "paused") (title = "PAUSED"), (sub = "Camera off · mic off · nothing saved");
    else if (s.phase === "stopped") (title = "STOPPED"), (sub = "Everything cleared");
    this.put(this.chipTitle, title, col);
    this.put(this.statusText, sub, warn ? AMBER : SOFT);

    const session = screen === "you" || screen === "them";
    this.show(this.threadText.getSceneObject(), session && s.thread.length > 0);
    if (session) {
      const items = s.thread.slice(-3).map((t) => `${t.who === "wearer" ? "You" : "Them"}: ${t.text}${t.pinned ? " (pinned)" : ""}`);
      this.put(this.threadText, "Conversation · " + items.join("  ·  "));
    }

    let notice = "", nwarn = false;
    if (session) {
      const n = this.noticeFor(screen);
      notice = n.text;
      nwarn = n.warn;
    } else if (screen === "idle") notice = "Point at Start and hold";
    else if (screen === "consent") notice = "Tell your partner what Closer does, then hold I agree below";
    else if (screen === "paused") notice = "Hold Resume below";
    else if (screen === "stopped") notice = "Hold Start again below";
    this.put(this.noticeText, notice, nwarn ? AMBER : TEXT);
    // Minimal: the top-right line only speaks up for a warning ("Unclear — please repeat"); the buttons say the rest.
    if (MINIMAL) this.noticeText.enabled = nwarn;
  }

  /**
   * Pop-up over the panel: what someone is saying. Their letters stay up for the
   * whole of their turn; anything said (your speech, a phrase, their confirmed
   * word) pops up when it changes and fades after a few seconds.
   */
  private renderPopup(screen: Screen): void {
    const s = this.snap;
    const now = getTime();
    let kind: "" | "you" | "them" | "letters" = "", tag = "", text = "";
    if (screen === "them") {
      kind = "letters";
      tag = "THEY ARE SPELLING";
    } else if (screen === "you") {
      const tr = s.transcript;
      const last = s.thread.length ? s.thread[s.thread.length - 1] : null;
      if (tr && !tr.isFinal && tr.text.trim()) {
        kind = "you";
        tag = "YOU ARE SAYING";
        text = `"${tr.text}…"`;
      } else if (last) {
        kind = last.who === "partner" ? "them" : "you";
        tag = last.who === "partner" ? "THEY SAID" : "YOU SAID";
        text = last.text;
      }
    }
    const key = `${kind}|${text}|${s.thread.length}`;
    if (key !== this.popKey) {
      this.popKey = key;
      this.popAt = now;
    }
    const age = now - this.popAt;
    // The step pane says everything while you sign: no pop-up over the hand outline.
    const visible = !this.voiceOn && !this.stepOn && (kind === "letters" || (kind !== "" && age < POP_S));
    this.show(this.pop.obj, visible);
    if (!visible) return;
    const sc = kind === "letters" ? 1 : Math.min(1, 0.85 + age * 1.5); // a quick pop in
    this.pop.obj.getTransform().setLocalScale(new vec3(sc, sc, sc));
    this.put(this.popTag, tag, kind === "you" ? MINT : AMBER);
    this.show(this.spellRoot, kind === "letters");
    this.show(this.popText.getSceneObject(), kind !== "letters");
    if (kind === "letters") {
      this.renderTiles();
      const raw = this.feed.raw;
      const spelled = this.snap.spell ? this.snap.spell.letters.length : 0;
      this.put(
        this.seeingText,
        !this.features ? (spelled && this.liveInput ? "Hand down · finishing…" : "No hand in view") : raw ? `Seeing ${raw}… (lower hand when done)` : "Seeing a hand",
      );
    } else this.put(this.popText, text, TEXT);
  }

  private renderTiles(): void {
    const sp = this.snap.spell;
    const letters = sp.letters.slice(-MAX_TILES);
    const unclear = sp.state === "unclear";
    for (let i = 0; i < MAX_TILES; i++) {
      const t = this.tiles[i];
      const l = letters[i];
      if (l) {
        this.put(t.letter, l.char === " " ? "␣" : l.char, TEXT);
        this.put(t.conf, l.char === " " ? "space" : `${Math.round(l.confidence * 100)}%`);
      } else if (i === letters.length && unclear) {
        this.put(t.letter, "?", AMBER);
        this.put(t.conf, "unclear");
      } else if (i === letters.length) {
        this.put(t.letter, "_", FAINT);
        this.put(t.conf, "");
      } else {
        this.put(t.letter, "");
        this.put(t.conf, "");
      }
    }
  }

  private speechLabel(): string {
    if (this.snap.turn !== "wearer") return "off on their turn";
    if (this.speech === "listening") return this.laptopOn ? "listening (laptop)" : "listening";
    if (this.speech === "unavailable") return "unavailable";
    return "off";
  }

  private noticeFor(screen: Screen): { text: string; warn: boolean } {
    const s = this.snap;
    if (s.notice) return { text: s.notice, warn: s.status === "unclear" || /unclear|small|hidden|out of view/i.test(s.notice) };
    if (screen === "you") {
      const last = s.thread.length ? s.thread[s.thread.length - 1] : null;
      if (last && last.who === "partner") return { text: "Confirmed. Sign it back, or say something.", warn: false };
      if (s.card) return { text: "Follow the tiles. Back cancels.", warn: false };
      if (this.speech === "listening") return { text: "Say it, or pick one under Phrases", warn: false };
      return { text: "Mic off: pick one under Phrases", warn: false };
    }
    switch (s.spell.state) {
      case "no_hand":
        return { text: "Ask them to fingerspell to your camera", warn: false };
      case "unclear":
        return { text: "Unclear — please repeat", warn: true };
      default:
        return { text: s.spell.letters.length ? "Check the letters, then Confirm" : "Hold each letter steady", warn: false };
    }
  }
}
