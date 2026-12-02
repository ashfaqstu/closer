/**
 * Done criterion 2: Pinching the Thank you chip shows a sign card at hand
 * height (gloss + five chips, badged DEMO and UNREVIEWED), and a glowing path
 * runs from my chin to the partner. When I walk sideways, the path still ends
 * at the partner.
 */
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { findSceneObjectByName, sleep } from "Leaf.lspkg/Utils/common/Utils";
import { angleDeg, CloserLeafInteractor } from "./CloserLeafInteractor";

function v(p: { x: number; y: number; z: number }): vec3 {
  return new vec3(p.x, p.y, p.z);
}

@component
export class C2ThankYouPathScenario extends Scenario {
  async run(): Promise<void> {
    const ui = new CloserLeafInteractor();
    await sleep(1000);
    await ui.ensureActiveWearer();

    await ui.pinch("Chip_thank-you");
    await sleep(400);

    // Card: English, gloss, five parameter chips, DEMO + UNREVIEWED badges.
    expect(ui.isOn("SignCardHost")).toBe(true);
    expect(ui.text("SignCardEnglish")).toBe("Thank you");
    expect(ui.text("SignCardGloss")).toBe("THANK-YOU");
    expect(ui.text("SignCardDemoBadge")).toBe("DEMO");
    expect(ui.text("SignCardUnreviewedBadge").includes("UNREVIEWED")).toBe(true);
    for (const tag of ["HANDSHAPE", "LOCATION", "MOVEMENT", "PALM", "FACE"]) {
      expect(ui.isOn("ParamChip_" + tag)).toBe(true);
    }

    // Card sits at hand height: clearly below the eye (zone is 45 cm away, 22° down).
    const cam = findSceneObjectByName("Camera Object").getTransform();
    const card = findSceneObjectByName("SignCardHost").getTransform().getWorldPosition();
    const below = cam.getWorldPosition().y - card.y;
    print(`[LEAF] C2 card is ${below.toFixed(1)} cm below eye level`);
    expect(below).toBeGreaterThan(8);

    // Path: starts at the chin (below the head), ends aimed at the partner.
    const checkAim = (label: string) => {
      const path = ui.ctrl.currentPath();
      expect(path === null).toBe(false);
      const head = cam.getWorldPosition();
      const start = v(path!.start);
      const end = v(path!.end);
      expect(head.y - start.y).toBeGreaterThan(8);
      expect(path!.aim === null).toBe(false);
      const partner = findSceneObjectByName("PartnerHead").getTransform().getWorldPosition();
      const chest = new vec3(partner.x, partner.y - 30, partner.z);
      const err = angleDeg(end.sub(start), chest.sub(start));
      const aimEnd = v(path!.aim!.to);
      print(`[LEAF] C2 ${label}: path-to-partner angle ${err.toFixed(2)} deg, aim ends ${aimEnd.distance(chest).toFixed(2)} cm from partner chest`);
      expect(err).toBeLessThan(5);
      expect(aimEnd.distance(chest)).toBeLessThan(1);
    };
    expect(ui.ctrl.pathPhase() === "hidden").toBe(false);
    checkAim("facing partner");

    // "Walk sideways": the partner ends up 45 cm to the wearer's side. LEAF cannot
    // move the tracked preview camera, so the equivalent relative move is applied
    // to the partner; the path is rebuilt every frame from the live head pose.
    const partnerRoot = findSceneObjectByName("PartnerRoot").getTransform();
    const original = partnerRoot.getWorldPosition();
    partnerRoot.setWorldPosition(original.add(new vec3(45, 0, 0)));
    await sleep(300);
    checkAim("after a 45 cm sideways step");
    partnerRoot.setWorldPosition(original);
    await sleep(200);
    print("[LEAF] C2 thank-you card + sign path: PASS");
  }
}
