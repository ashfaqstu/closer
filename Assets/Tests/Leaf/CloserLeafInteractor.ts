/**
 * Shared LEAF helpers for Closer. Every action is a real InteractionKit
 * trigger on a UIKit button found by its scene name.
 */
import { DefaultLeafInteractor } from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor";
import { findInteractablesByName } from "Leaf.lspkg/Interactors/InteractableUtils";
import { findSceneObjectByName, sleep } from "Leaf.lspkg/Utils/common/Utils";
import { CloserController } from "../../Scripts/Closer/CloserController";

export class CloserLeafInteractor extends DefaultLeafInteractor {
  get ctrl(): CloserController {
    const c = CloserController.instance;
    if (!c) throw new Error("CloserController not running");
    return c;
  }

  async pinch(name: string): Promise<void> {
    const target = findInteractablesByName(name, undefined, true)[0];
    if (!target) throw new Error(`Button "${name}" not found or not enabled`);
    await this.trigger(target);
    await sleep(300);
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

  /** Poll until `cond` is true or `ms` passes. Returns whether it became true. */
  async waitFor(cond: () => boolean, ms: number): Promise<boolean> {
    const end = getTime() + ms / 1000;
    while (getTime() < end) {
      if (cond()) return true;
      await sleep(100);
    }
    return cond();
  }

  /** Bring the Lens to: session active, wearer's turn. Uses only real pinches. */
  async ensureActiveWearer(): Promise<void> {
    let s = this.ctrl.snapshot();
    if (s.phase === "idle" || s.phase === "stopped") {
      await this.pinch("StartButton");
      s = this.ctrl.snapshot();
    }
    if (s.phase === "consent") {
      await this.pinch("AgreeButton");
      s = this.ctrl.snapshot();
    }
    if (s.turn === "partner") await this.pinch("TurnToggleButton");
  }

  /** Their turn, then play the DEMO partner clip (the guided flow: Their turn → Partner signs). */
  async partnerSigns(): Promise<void> {
    if (this.ctrl.snapshot().turn === "wearer") await this.pinch("TurnToggleButton");
    await this.pinch("PartnerSignsButton");
  }

  /** Bring the Lens back to rest (Stop & clear) if a session is running. */
  async reset(): Promise<void> {
    const s = this.ctrl.snapshot();
    if (s.phase === "active" || s.phase === "paused") await this.pinch("StopButton");
    if (s.phase === "consent") await this.pinch("DeclineButton");
  }
}

export function angleDeg(a: vec3, b: vec3): number {
  const d = a.normalize().dot(b.normalize());
  return (Math.acos(Math.max(-1, Math.min(1, d))) * 180) / Math.PI;
}
