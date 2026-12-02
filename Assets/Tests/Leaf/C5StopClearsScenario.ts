/**
 * Done criterion 5: Pinching Stop clears every card, letter and chip.
 */
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { CloserLeafInteractor } from "./CloserLeafInteractor";

@component
export class C5StopClearsScenario extends Scenario {
  async run(): Promise<void> {
    const ui = new CloserLeafInteractor();
    await sleep(1000);
    await ui.ensureActiveWearer();

    // Put something everywhere: a thread entry, a card, a path, glyph tiles.
    await ui.pinch("SayRafiButton");
    await sleep(400);
    expect(ui.isOn("SignCardHost")).toBe(true);
    expect(ui.isOn("ThreadHost")).toBe(true);
    expect(ui.isOn("GlyphHost")).toBe(true);
    expect(ui.ctrl.glyphLetters()).toBe("RAFI");

    await ui.pinch("StopButton");
    await sleep(500);
    const s = ui.ctrl.snapshot();
    expect(s.phase).toBe("stopped");
    expect(s.thread.length).toBe(0);
    expect(s.card).toBeNull();
    expect(s.spell.letters.length).toBe(0);
    expect(s.capture.mic).toBe(false);
    expect(s.capture.camera).toBe(false);
    for (const name of ["SignCardHost", "ParamChipsHost", "ThreadHost", "GlyphHost", "LetterStripHost", "PhraseHost", "GotItHost", "AskRepeatHost"]) {
      expect(ui.isOn(name)).toBe(false);
    }
    expect(ui.ctrl.pathPhase()).toBe("hidden");
    expect(ui.isOn("StartButton")).toBe(true);
    print("[LEAF] C5 stop clears everything: PASS");
  }
}
