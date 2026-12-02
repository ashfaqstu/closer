/**
 * Closer's output views. Each one draws what it is given and nothing more:
 * every decision about what is true or final comes from Conversation.snapshot()
 * via CloserController. Local state here is presentation only (animation
 * progress, which step of a spelling is lit).
 */

import { RoundedRectangle } from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle";
import { CardView, ThreadItem } from "../CloserCore/conversation";
import { CommittedLetter } from "../CloserCore/letterBuffer";
import { SpellSequence } from "../CloserCore/fingerspell";
import { HANDSHAPE_NOTES } from "./Handshapes";
import { additive, AMBER, AMBER_WARN, child, DIM, disc, label, MINT, panel, setLocal, TEXT, withAlpha } from "./Look";

function easeOut(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return 1 - (1 - c) * (1 - c) * (1 - c);
}

// ───────────────────────────── Sign card ─────────────────────────────

const PARAM_TAGS: [keyof CardParams, string][] = [
  ["handshape", "HANDSHAPE"],
  ["location", "LOCATION"],
  ["movement", "MOVEMENT"],
  ["palm", "PALM"],
  ["face", "FACE"],
];
type CardParams = { handshape: unknown; location: unknown; movement: unknown; palm: unknown; face: unknown };

/**
 * Sign card inside the console's content area (about 29 x 8.8 cm): English,
 * gloss, DEMO / UNREVIEWED badges, and the five parameter chips in one row.
 * Unfolds from a dot, folds back to one.
 */
export class SignCardView {
  readonly root: SceneObject;
  private readonly chipsRoot: SceneObject;
  private readonly english: Text;
  private readonly gloss: Text;
  private readonly demo: Text;
  private readonly unreviewed: Text;
  private readonly chips: { tag: Text; body: Text; obj: SceneObject }[] = [];
  private shown: CardView | null = null;
  private unfold = 0;
  private target = 0;
  /** Glyph tiles use the chip row while they play. */
  showChips = true;
  reduceMotion = true;

  constructor(cardHost: SceneObject, chipsHost: SceneObject) {
    this.root = cardHost;
    this.chipsRoot = chipsHost;
    panel(cardHost, "SignCardFrame", 29, 8.8, { rim: withAlpha(MINT, 0.9), radius: 1 });
    const content = child(cardHost, "SignCardContent");
    setLocal(content, 0, 0, 0.2);
    this.demo = label(content, "SignCardDemoBadge", "DEMO", 0.42, { color: DIM, align: "left", boxW: 8 });
    setLocal(this.demo.getSceneObject(), -9.8, 3.7, 0);
    this.unreviewed = label(content, "SignCardUnreviewedBadge", "! UNREVIEWED", 0.42, { color: AMBER_WARN, align: "right", boxW: 8 });
    setLocal(this.unreviewed.getSceneObject(), 9.8, 3.7, 0);
    this.english = label(content, "SignCardEnglish", "", 1.0, { boxW: 28 });
    setLocal(this.english.getSceneObject(), 0, 2.4, 0);
    this.gloss = label(content, "SignCardGloss", "", 0.55, { color: MINT, boxW: 28 });
    setLocal(this.gloss.getSceneObject(), 0, 0.7, 0);

    // Five parameter chips in one row along the bottom of the card.
    const w = 5.4;
    const h = 3.3;
    PARAM_TAGS.forEach(([, tag], i) => {
      const obj = child(chipsHost, "ParamChip_" + tag);
      setLocal(obj, (i - 2) * (w + 0.2), 0, 0);
      panel(obj, "ParamChipFrame", w, h, { rim: withAlpha(TEXT, 0.45), radius: 0.5 });
      const t = label(obj, "ParamChipTag", tag, 0.3, { color: MINT, boxW: w - 0.3 });
      setLocal(t.getSceneObject(), 0, 1.05, 0.2);
      const b = label(obj, "ParamChipText", "", 0.34, { boxW: w - 0.4, boxH: 2, wrap: true });
      setLocal(b.getSceneObject(), 0, -0.4, 0.2);
      this.chips.push({ tag: t, body: b, obj });
    });
    this.setScale(0);
  }

  get visibleCard(): CardView | null {
    return this.target > 0 ? this.shown : null;
  }

  show(card: CardView, demo: boolean): void {
    this.shown = card;
    this.target = 1;
    if (this.reduceMotion) this.unfold = 1;
    this.demo.text = demo ? "DEMO" : "";
    if (card.kind === "phrase") {
      const name = card.name ? " " + card.name : "";
      this.english.text = capitalise(card.card.english) + name;
      this.gloss.text = card.nameSpelling
        ? card.card.gloss.replace("fingerspelled name", card.nameSpelling.steps.map((s) => s.char).join("-"))
        : card.card.gloss;
      this.unreviewed.text = card.unreviewed ? "! UNREVIEWED" : "";
      const p = card.card.parameters as any;
      PARAM_TAGS.forEach(([key], i) => {
        this.chips[i].body.text = p[key] ? p[key].label : "";
        this.chips[i].obj.enabled = true;
      });
    } else if (card.kind === "fingerspell") {
      this.english.text = card.word;
      this.gloss.text = "fingerspell: " + card.spelling.steps.map((s) => (s.char === " " ? "/" : s.char)).join("-");
      this.unreviewed.text = "";
      this.chips.forEach((c) => (c.obj.enabled = false));
    } else if (card.kind === "ambiguous") {
      this.english.text = "Which did you mean?";
      this.gloss.text = card.options.map((o) => o.english).join("  ·  ");
      this.unreviewed.text = "";
      this.chips.forEach((c) => (c.obj.enabled = false));
    } else {
      this.english.text = "No reviewed sign yet";
      this.gloss.text = "Pick a quick phrase, or fingerspell a word";
      this.unreviewed.text = "";
      this.chips.forEach((c) => (c.obj.enabled = false));
    }
  }

  fold(): void {
    this.target = 0;
    if (this.reduceMotion) this.unfold = 0;
  }

  update(dt: number): void {
    const speed = 1 / 0.25; // 250 ms unfold
    if (this.unfold < this.target) this.unfold = Math.min(this.target, this.unfold + dt * speed);
    else if (this.unfold > this.target) this.unfold = Math.max(this.target, this.unfold - dt * speed);
    this.setScale(easeOut(this.unfold));
  }

  private setScale(s: number): void {
    const on = s > 0.001;
    this.root.enabled = on;
    this.chipsRoot.enabled = on && this.showChips;
    if (!on) return;
    const k = Math.max(0.02, s);
    this.root.getTransform().setLocalScale(new vec3(k, k, 1));
    this.chipsRoot.getTransform().setLocalScale(new vec3(k, k, 1));
  }
}

function capitalise(s: string): string {
  return s.length ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

// ───────────────────────────── Letter strip ─────────────────────────────

const MAX_TILES = 10;
const TILE_W = 6;
const TILE_H = 7;
const TILE_GAP = 0.5;
const RING_DOTS = 16;

interface Tile {
  obj: SceneObject;
  frame: RoundedRectangle;
  letter: Text;
  ring: RoundedRectangle[];
  dashes: RoundedRectangle[];
  rise: number;
  char: string;
}

/**
 * Letters under the partner's chin. Each committed letter rises from the
 * partner's hand (~250 ms; fades in with reduce motion) and wears a confidence
 * ring. An unclear slot is a dashed tile with "?".
 */
export class LetterStripView {
  private readonly tiles: Tile[] = [];
  private readonly caption: Text;
  private handLocal: vec3;
  reduceMotion = true;
  /** Index of the dashed "?" tile, or -1. */
  unclearIndex = -1;

  constructor(private readonly host: SceneObject, handLocalInStrip: vec3) {
    this.handLocal = handLocalInStrip;
    for (let i = 0; i < MAX_TILES; i++) this.tiles.push(this.makeTile(i));
    this.caption = label(host, "StripCaption", "", 1.6, { color: AMBER, boxW: 70 });
    setLocal(this.caption.getSceneObject(), 0, -TILE_H / 2 - 2.2, 0.3);
  }

  private makeTile(i: number): Tile {
    const obj = child(this.host, "LetterTile" + i);
    const frame = panel(obj, "TileFrame", TILE_W, TILE_H, { rim: withAlpha(AMBER, 0.9), radius: 0.8 });
    const ringRoot = child(obj, "ConfidenceRing");
    setLocal(ringRoot, 0, 0.2, 0.15);
    const ring: RoundedRectangle[] = [];
    for (let k = 0; k < RING_DOTS; k++) {
      // Filled arc: dots clockwise from 12 o'clock.
      const a = Math.PI / 2 - (k / RING_DOTS) * Math.PI * 2;
      const d = disc(ringRoot, "RingDot" + k, 0.38, withAlpha(AMBER, 0.9));
      setLocal(d.getSceneObject(), Math.cos(a) * 2.45, Math.sin(a) * 2.45, 0);
      ring.push(d);
    }
    const dashRoot = child(obj, "UnclearDashes");
    setLocal(dashRoot, 0, 0, 0.15);
    const dashes: RoundedRectangle[] = [];
    const per = [6, 7, 6, 7];
    // Dashed outline around the tile (used only for the unclear tile).
    for (let side = 0; side < 4; side++) {
      for (let k = 0; k < per[side]; k++) {
        const t = (k + 0.5) / per[side];
        let x = 0;
        let y = 0;
        if (side === 0) { x = -TILE_W / 2 + t * TILE_W; y = TILE_H / 2; }
        if (side === 1) { x = TILE_W / 2; y = TILE_H / 2 - t * TILE_H; }
        if (side === 2) { x = TILE_W / 2 - t * TILE_W; y = -TILE_H / 2; }
        if (side === 3) { x = -TILE_W / 2; y = -TILE_H / 2 + t * TILE_H; }
        const d = disc(dashRoot, "Dash", 0.45, withAlpha(AMBER, 0.8));
        setLocal(d.getSceneObject(), x, y, 0);
        dashes.push(d);
      }
    }
    const letter = label(obj, "TileLetter", "", 2.6, { color: TEXT, boxW: TILE_W });
    setLocal(letter.getSceneObject(), 0, 0.2, 0.3);
    obj.enabled = false;
    return { obj, frame, letter, ring, dashes, rise: 1, char: "" };
  }

  /** Slot centre (strip-local) for index i of n tiles. */
  slot(i: number, n: number): vec3 {
    const total = n * TILE_W + (n - 1) * TILE_GAP;
    return new vec3(-total / 2 + TILE_W / 2 + i * (TILE_W + TILE_GAP), 0, 0);
  }

  render(letters: CommittedLetter[], unclear: boolean, caption: string): void {
    const shown = letters.slice(Math.max(0, letters.length - (unclear ? MAX_TILES - 1 : MAX_TILES)));
    const n = shown.length + (unclear ? 1 : 0);
    this.unclearIndex = unclear ? n - 1 : -1;
    for (let i = 0; i < MAX_TILES; i++) {
      const tile = this.tiles[i];
      if (i < shown.length) {
        const L = shown[i];
        const ch = L.char === " " ? "␣" : L.char;
        if (!tile.obj.enabled || tile.char !== ch) {
          tile.rise = 0; // new letter: rise from the hand
          tile.char = ch;
        }
        tile.obj.enabled = true;
        tile.letter.text = L.char === " " ? "_" : L.char;
        tile.frame.getSceneObject().enabled = true;
        tile.dashes.forEach((d) => (d.getSceneObject().enabled = false));
        const filled = Math.round(Math.max(0, Math.min(1, L.confidence)) * RING_DOTS);
        tile.ring.forEach((d, k) => {
          d.getSceneObject().enabled = L.char !== " ";
          d.backgroundColor = additive(withAlpha(AMBER, k < filled ? 0.95 : 0.15));
        });
      } else if (i === shown.length && unclear) {
        if (!tile.obj.enabled || tile.char !== "?") tile.rise = 0;
        tile.char = "?";
        tile.obj.enabled = true;
        tile.letter.text = "?";
        tile.frame.getSceneObject().enabled = false;
        tile.dashes.forEach((d) => (d.getSceneObject().enabled = true));
        tile.ring.forEach((d) => (d.getSceneObject().enabled = false));
      } else {
        tile.obj.enabled = false;
        tile.char = "";
      }
    }
    this.caption.text = caption;
  }

  update(dt: number): void {
    const n = this.tiles.filter((t) => t.obj.enabled).length;
    let i = 0;
    for (const tile of this.tiles) {
      if (!tile.obj.enabled) continue;
      tile.rise = Math.min(1, tile.rise + dt / 0.25);
      const slot = this.slot(i, n);
      const tr = tile.obj.getTransform();
      if (this.reduceMotion) {
        tr.setLocalPosition(slot);
        tile.letter.textFill.color = withAlpha(TEXT, tile.rise);
      } else {
        const e = easeOut(tile.rise);
        tr.setLocalPosition(vec3.lerp(this.handLocal, slot, e));
        tile.letter.textFill.color = TEXT;
      }
      i++;
    }
  }

  /** Strip-local centre of the tile at index i (for "Ask to repeat" placement). */
  tilePosition(i: number): vec3 {
    const n = this.tiles.filter((t) => t.obj.enabled).length;
    return this.slot(i, Math.max(1, n));
  }

  get count(): number {
    return this.tiles.filter((t) => t.obj.enabled).length;
  }
}

// ───────────────────────────── Glyph tiles ─────────────────────────────

/**
 * Glyph tiles: the current letter's handshape, first-person (back of the hand
 * toward you), with a step strip R A F I and the current letter lit. Laid out
 * as one row (about 29 x 5 cm) so it fits the console's chip row. Double
 * letters get a bounce note, J/Z a motion note.
 */
export class GlyphTilesView {
  private readonly letter: Text;
  private readonly note: Text;
  private readonly motion: Text;
  private readonly title: Text;
  private readonly steps: Text[] = [];
  private seq: SpellSequence | null = null;
  private stepIndex = 0;
  private stepT = 0;
  private holdAfter = 0;
  playing = false;

  constructor(private readonly host: SceneObject) {
    const tile = child(host, "GlyphTile");
    setLocal(tile, -11.6, 0, 0);
    panel(tile, "GlyphTileFrame", 5, 5, { rim: withAlpha(MINT, 0.95), radius: 0.8 });
    this.letter = label(tile, "GlyphLetter", "", 2.4, { color: MINT, boxW: 4.6 });
    setLocal(this.letter.getSceneObject(), 0, 0, 0.2);
    this.title = label(host, "GlyphTitle", "", 0.9, { boxW: 28 });
    setLocal(this.title.getSceneObject(), 0, 4.4, 0.2);
    this.note = label(host, "GlyphHandshape", "", 0.5, { align: "left", boxW: 12, boxH: 2.4, wrap: true });
    setLocal(this.note.getSceneObject(), -2.4, 0.7, 0.2);
    this.motion = label(host, "GlyphMotion", "", 0.4, { color: AMBER, align: "left", boxW: 12 });
    setLocal(this.motion.getSceneObject(), -2.4, -1.0, 0.2);
    const caption = label(host, "GlyphView", "your view · back of hand toward you", 0.32, { color: DIM, align: "left", boxW: 12 });
    setLocal(caption.getSceneObject(), -2.4, -2.1, 0.2);
    const strip = child(host, "GlyphSteps");
    setLocal(strip, 9.6, 0, 0.2);
    for (let i = 0; i < 12; i++) this.steps.push(label(strip, "GlyphStep" + i, "", 0.8, { color: DIM, boxW: 1.6 }));
    host.enabled = false;
  }

  get currentLetter(): string {
    return this.letter.text;
  }

  get stepLetters(): string {
    return this.steps.filter((s) => s.getSceneObject().enabled).map((s) => s.text).join("");
  }

  /** `title` is shown above the tiles (empty when a sign card is already showing). */
  play(seq: SpellSequence, title: string): void {
    this.seq = seq;
    this.stepIndex = 0;
    this.stepT = 0;
    this.holdAfter = 2.5;
    this.playing = true;
    this.host.enabled = true;
    this.title.text = title;
    const n = Math.min(seq.steps.length, this.steps.length);
    const pitch = Math.min(1.6, 9 / Math.max(1, n));
    for (let i = 0; i < this.steps.length; i++) {
      const s = this.steps[i];
      s.getSceneObject().enabled = i < n;
      if (i < n) {
        s.text = seq.steps[i].char === " " ? "/" : seq.steps[i].char;
        setLocal(s.getSceneObject(), (i - (n - 1) / 2) * pitch, 0, 0);
      }
    }
    this.showStep();
  }

  stop(): void {
    this.playing = false;
    this.seq = null;
    this.host.enabled = false;
  }

  private showStep(): void {
    if (!this.seq) return;
    const step = this.seq.steps[this.stepIndex];
    this.letter.text = step.char === " " ? "·" : step.char;
    this.note.text = step.char === " " ? "short pause between words" : HANDSHAPE_NOTES[step.char] || "";
    this.motion.text = step.motion ? "~ trace the motion" : step.double ? "↻ small bounce: same letter again" : "";
    this.steps.forEach((s, i) => {
      s.textFill.color = i === this.stepIndex ? MINT : withAlpha(DIM, 0.8);
      const k = i === this.stepIndex ? 1.3 : 1;
      s.getSceneObject().getTransform().setLocalScale(new vec3(k, k, 1));
    });
  }

  /** Returns true when playback finished and the tiles have hidden themselves. */
  update(dt: number): boolean {
    if (!this.playing || !this.seq) return false;
    const step = this.seq.steps[this.stepIndex];
    this.stepT += dt * 1000;
    if (this.stepIndex < this.seq.steps.length - 1) {
      if (this.stepT >= step.dwellMs) {
        this.stepT = 0;
        this.stepIndex++;
        this.showStep();
      }
      return false;
    }
    // Hold the last letter, then hand the space back.
    this.holdAfter -= dt;
    if (this.holdAfter <= 0) {
      this.stop();
      return true;
    }
    return false;
  }
}

// ───────────────────────────── Thread ─────────────────────────────

const THREAD_ROWS = 5;

/** Small column at the partner's side. "You: ..." in mint, confirmed names in amber with a check. */
export class ThreadView {
  private readonly rows: { obj: SceneObject; text: Text; frame: RoundedRectangle }[] = [];
  private readonly title: Text;

  constructor(host: SceneObject) {
    this.title = label(host, "ThreadTitle", "Conversation", 1.1, { color: DIM, boxW: 14 });
    setLocal(this.title.getSceneObject(), 0, 3.4, 0.2);
    for (let i = 0; i < THREAD_ROWS; i++) {
      const obj = child(host, "ThreadItem" + i);
      setLocal(obj, 0, -i * 5, 0);
      const frame = panel(obj, "ThreadChipFrame", 14, 4.3, { radius: 1.2 });
      const text = label(obj, "ThreadText", "", 1.15, { boxW: 13.2, boxH: 4, wrap: true });
      setLocal(text.getSceneObject(), 0, 0, 0.2);
      obj.enabled = false;
      this.rows.push({ obj, text, frame });
    }
  }

  render(items: ThreadItem[]): void {
    const recent = items.slice(Math.max(0, items.length - THREAD_ROWS));
    for (let i = 0; i < THREAD_ROWS; i++) {
      const r = this.rows[i];
      const it = recent[i];
      r.obj.enabled = !!it;
      if (!it) continue;
      if (it.who === "wearer") {
        r.text.text = "You: " + it.text;
        r.text.textFill.color = MINT;
        r.frame.borderColor = additive(withAlpha(MINT, 0.7));
      } else {
        r.text.text = it.text.toUpperCase() + " ✓";
        r.text.textFill.color = AMBER;
        r.frame.borderColor = additive(withAlpha(AMBER, 0.9));
      }
    }
    this.title.getSceneObject().enabled = recent.length > 0;
  }

  /** World position of the newest visible row (where a confirmed name docks). */
  lastRowWorld(): vec3 | null {
    for (let i = this.rows.length - 1; i >= 0; i--) {
      if (this.rows[i].obj.enabled) return this.rows[i].obj.getTransform().getWorldPosition();
    }
    return null;
  }

  /** Text of every visible row, top to bottom (for tests and logs). */
  texts(): string[] {
    return this.rows.filter((r) => r.obj.enabled).map((r) => r.text.text);
  }
}

// ───────────────────────────── Partner stand-in ─────────────────────────────

/** A simple luminous silhouette, clearly labelled as simulated. */
export function buildPartnerStandIn(figure: SceneObject): void {
  const rim = withAlpha(AMBER, 0.75);
  const fill = withAlpha(AMBER, 0.06);
  const head = panel(figure, "PartnerHeadShape", 15, 18, { rim, fill, radius: 7.5, rimCm: 0.3 });
  setLocal(head.getSceneObject(), 0, 0, 0);
  const torso = panel(figure, "PartnerTorsoShape", 36, 44, { rim, fill, radius: 9, rimCm: 0.3 });
  setLocal(torso.getSceneObject(), 0, -38, -1);
  // Beside the head (not above it), so it stays in view.
  const tag = label(figure, "PartnerDemoLabel", "Simulated partner\nDEMO · signs ASL", 1.6, { color: AMBER, align: "right", boxW: 26, boxH: 5 });
  setLocal(tag.getSceneObject(), -22.5, 6.5, 0.3);
}
