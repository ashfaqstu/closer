/**
 * Done criterion 1: Pinching Start shows the consent card. Nothing listens or
 * watches until I pinch I agree.
 */
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { CloserLeafInteractor } from "./CloserLeafInteractor";

@component
export class C1ConsentScenario extends Scenario {
  async run(): Promise<void> {
    const ui = new CloserLeafInteractor();
    await sleep(1500);
    await ui.reset();

    expect(ui.isOn("StartButton")).toBe(true);
    await ui.pinch("StartButton");

    // Consent card is up; mic and partner camera are both off; no chips or strip.
    expect(ui.isOn("ConsentCard")).toBe(true);
    expect(ui.isOn("AgreeButton")).toBe(true);
    expect(ui.isOn("StartButton")).toBe(false);
    let s = ui.ctrl.snapshot();
    expect(s.phase).toBe("consent");
    expect(s.capture.mic).toBe(false);
    expect(s.capture.camera).toBe(false);
    expect(ui.isOn("PhraseHost")).toBe(false);
    expect(ui.isOn("LetterStripHost")).toBe(false);

    // Speech arriving before consent is ignored by the core.
    ui.ctrl.asr("thank you", true);
    s = ui.ctrl.snapshot();
    expect(s.card).toBeNull();

    await ui.pinch("AgreeButton");
    s = ui.ctrl.snapshot();
    expect(ui.isOn("ConsentCard")).toBe(false);
    expect(s.phase).toBe("active");
    expect(s.capture.mic).toBe(true);
    expect(s.capture.camera).toBe(false);
    expect(ui.isOn("PhraseHost")).toBe(true);
    print("[LEAF] C1 consent: PASS");
  }
}
