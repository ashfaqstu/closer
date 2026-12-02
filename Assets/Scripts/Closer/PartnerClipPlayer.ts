/**
 * Plays a labelled Scripted Partner clip into the REAL letter logic
 * (Conversation.observeLetter), one frame at the clip's fps.
 *
 * Preview stand-in only (brief: "Scripted Partner"). The player never decides
 * what a letter is: it only feeds frames. When the Conversation reports the
 * spell state "unclear", the player holds, the UI offers "Ask to repeat", and
 * `repeat()` skips the rest of the doubtful frames so the partner's clear
 * repetition plays next — like a real partner re-signing the letter.
 */

import { Conversation } from "../CloserCore/conversation";
import { LetterObservation } from "../CloserCore/letterBuffer";
import { PartnerScript, scriptToObservations } from "../CloserCore/scriptedPartner";

export type ClipState = "idle" | "playing" | "held" | "done";

export class PartnerClipPlayer {
  private frames: LetterObservation[] = [];
  private index = 0;
  private accumulator = 0;
  private frameDt = 1 / 12;
  private state: ClipState = "idle";
  private clipTitle = "";

  constructor(private readonly conversation: Conversation) {}

  get status(): ClipState {
    return this.state;
  }

  get title(): string {
    return this.clipTitle;
  }

  play(script: PartnerScript, nowMs: number): void {
    this.frames = scriptToObservations(script, nowMs);
    this.frameDt = 1 / script.fps;
    this.index = 0;
    this.accumulator = 0;
    this.clipTitle = script.title;
    this.state = "playing";
  }

  stop(): void {
    this.frames = [];
    this.index = 0;
    this.state = "idle";
  }

  /** "Ask to repeat": drop the remaining doubtful frames and continue with the clear repetition. */
  repeat(): boolean {
    if (this.state !== "held") return false;
    while (this.index < this.frames.length) {
      const f = this.frames[this.index];
      if (f.handVisible && f.letter) break;
      this.index++;
    }
    this.state = this.index < this.frames.length ? "playing" : "done";
    return true;
  }

  /** Advance by dt seconds. Feeds whole frames only. */
  update(dt: number): void {
    if (this.state !== "playing") return;
    this.accumulator += dt;
    while (this.accumulator >= this.frameDt && this.state === "playing") {
      this.accumulator -= this.frameDt;
      if (this.index >= this.frames.length) {
        this.state = "done";
        break;
      }
      const wasUnclear = this.conversation.snapshot().spell.state === "unclear";
      this.conversation.observeLetter(this.frames[this.index++]);
      // Hold only when the core newly reports "unclear" (it stays unclear until the next letter lands).
      if (!wasUnclear && this.conversation.snapshot().spell.state === "unclear") {
        this.state = "held";
        this.accumulator = 0;
      }
    }
  }
}
