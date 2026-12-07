/**
 * Shared LEAF helpers for Closer Live (the webcam HUD). Knob options are chosen
 * through the controller's own press(), the same path a twist + hold or a pinch takes.
 */
import { findSceneObjectByName, sleep } from "Leaf.lspkg/Utils/common/Utils";
import { SignCheckController } from "../../Scripts/SignCheck/SignCheckController";

export class LiveLeaf {
  get c(): SignCheckController {
    const c = SignCheckController.instance;
    if (!c) throw new Error("SignCheckController not running");
    return c;
  }

  async press(name: string): Promise<void> {
    if (!this.c.press(name)) throw new Error(`Button "${name}" not found or not showing`);
    await sleep(150);
  }

  isOn(name: string): boolean {
    const o = findSceneObjectByName(name);
    return !!o && o.isEnabledInHierarchy;
  }

  text(name: string): string {
    const o = findSceneObjectByName(name);
    if (!o) throw new Error(`No scene object "${name}"`);
    return (o.getComponent("Component.Text") as Text).text;
  }

  /** Feed letter observations at ~15 fps on a synthetic clock (letter null = hand seen, no letter). */
  private t = 0;
  feed(letter: string | null, ms: number, handVisible = true): void {
    if (!this.t) this.t = getTime() * 1000;
    for (let end = this.t + ms; this.t < end; this.t += 66) {
      this.c.convo.observeLetter(
        handVisible ? { t: this.t, handVisible: true, quality: "ok", letter, confidence: letter ? 0.9 : 0 } : { t: this.t, handVisible: false },
      );
    }
  }

  /** Back to the start screen with live input off. */
  async reset(): Promise<void> {
    await sleep(800);
    this.c.liveInput = false;
    this.c.expandPanel(true); // tests read the instruction pane; it starts collapsed for the user
    this.c.setTestCalibration(); // a hand in the webcam would otherwise start calibration
    if (this.c.hasOption("BackButton")) await this.press("BackButton");
    if (this.c.snap.phase !== "idle" && this.c.snap.phase !== "stopped") this.c.convo.command("stop", "test");
  }
}
