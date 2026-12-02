/**
 * Reachability (brief: big targets, "every control is within reach of someone
 * standing there"). An IK arm reaches for hand-zone controls the way a standing
 * user would. Each target is tried and reported; the scenario fails if any is
 * out of direct reach.
 */
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { findSceneObjectByName, sleep } from "Leaf.lspkg/Utils/common/Utils";
import { findInteractablesByName } from "Leaf.lspkg/Interactors/InteractableUtils";
import { createIKInteractor } from "Leaf.lspkg/Interactors/interactor/ik/visualizer/BitmojiAvatar";
import { CloserLeafInteractor } from "./CloserLeafInteractor";

@component
export class C6ReachScenario extends Scenario {
  async run(): Promise<void> {
    const ui = new CloserLeafInteractor();
    await sleep(1000);
    await ui.ensureActiveWearer();
    const ik = createIKInteractor();
    const cam = findSceneObjectByName("Camera Object").getTransform().getWorldPosition();

    const results: string[] = [];
    let failures = 0;
    const tryReach = async (name: string, check: () => boolean) => {
      const target = findInteractablesByName(name, undefined, true)[0];
      if (!target) {
        results.push(`${name}: not visible`);
        failures++;
        return;
      }
      const p = target.getSceneObject().getTransform().getWorldPosition();
      const dist = p.distance(cam).toFixed(1);
      try {
        await ik.trigger(target);
        await sleep(500);
        const ok = check();
        results.push(`${name} @${dist}cm: ${ok ? "reached" : "reached, no effect"}`);
        if (!ok) failures++;
      } catch (e) {
        results.push(`${name} @${dist}cm: NOT REACHED (${e})`);
        failures++;
      }
      await sleep(400);
    };

    await tryReach("Chip_hello", () => ui.text("SignCardGloss") === "HELLO");
    await tryReach("GotItButton", () => ui.ctrl.pathPhase() === "hidden");
    await tryReach("Chip_thank-you", () => ui.text("SignCardGloss") === "THANK-YOU");
    await tryReach("TurnToggleButton", () => ui.ctrl.snapshot().turn === "partner");

    for (const r of results) print("[LEAF] C6 " + r);
    expect(failures).toBe(0);
    print("[LEAF] C6 IK reach: PASS");
  }
}
