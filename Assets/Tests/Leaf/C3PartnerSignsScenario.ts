/**
 * Done criterion 3: Pinching Partner signs makes M, A, Y, A rise one by one
 * under the partner's chin. One shows "? Unclear — please repeat" until I pinch
 * Ask to repeat.
 */
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { findSceneObjectByName, sleep } from "Leaf.lspkg/Utils/common/Utils";
import { CloserLeafInteractor } from "./CloserLeafInteractor";

function tileLetter(i: number): string {
  const tile = findSceneObjectByName("LetterTile" + i);
  for (let k = 0; k < tile.getChildrenCount(); k++) {
    const c = tile.getChild(k);
    if (c.name === "TileLetter") return (c.getComponent("Component.Text") as Text).text;
  }
  return "";
}

@component
export class C3PartnerSignsScenario extends Scenario {
  async run(): Promise<void> {
    const ui = new CloserLeafInteractor();
    await sleep(1000);
    await ui.ensureActiveWearer();

    await ui.pinch("PartnerSignsButton");
    expect(ui.ctrl.snapshot().turn).toBe("partner");
    expect(ui.ctrl.snapshot().capture.camera).toBe(true);
    expect(ui.isOn("LetterStripHost")).toBe(true);

    // Letters arrive one at a time: first M alone, then M A.
    expect(await ui.waitFor(() => ui.ctrl.snapshot().spell.text === "M", 3000)).toBe(true);
    expect(ui.isOn("LetterTile0")).toBe(true);
    expect(ui.isOn("LetterTile1")).toBe(false);
    expect(await ui.waitFor(() => ui.ctrl.snapshot().spell.text === "MA", 3000)).toBe(true);

    // Then the doubtful letter: dashed "?" tile + caption + Ask to repeat.
    expect(await ui.waitFor(() => ui.ctrl.snapshot().spell.state === "unclear", 4000)).toBe(true);
    await sleep(200);
    expect(ui.text("StripCaption")).toBe("? Unclear — please repeat");
    expect(ui.isOn("LetterTile2")).toBe(true);
    expect(tileLetter(2)).toBe("?");
    expect(ui.isOn("AskRepeatButton")).toBe(true);

    // It stays unclear until asked: nothing is guessed while we wait.
    await sleep(1500);
    expect(ui.ctrl.snapshot().spell.state).toBe("unclear");
    expect(ui.ctrl.snapshot().spell.text).toBe("MA");

    await ui.pinch("AskRepeatButton");
    expect(await ui.waitFor(() => ui.ctrl.snapshot().spell.text === "MAYA", 4000)).toBe(true);
    await sleep(400);
    expect(ui.ctrl.snapshot().spell.state === "unclear").toBe(false);
    expect(ui.isOn("AskRepeatButton")).toBe(false);
    expect(tileLetter(0) + tileLetter(1) + tileLetter(2) + tileLetter(3)).toBe("MAYA");

    // Tiles sit under the partner's chin.
    const strip = findSceneObjectByName("LetterStripHost").getTransform().getWorldPosition();
    const head = findSceneObjectByName("PartnerHead").getTransform().getWorldPosition();
    expect(head.y - strip.y).toBeGreaterThan(10);
    expect(head.y - strip.y).toBeLessThan(30);
    print("[LEAF] C3 partner signs M-A-?-Y-A with unclear + ask to repeat: PASS");
  }
}
