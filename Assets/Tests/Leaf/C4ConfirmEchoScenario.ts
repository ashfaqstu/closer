/**
 * Done criterion 4: Pinching Confirm fuses the letters into a MAYA chip in the
 * thread, and the turn comes back to me. Pinching Sign it back shows the
 * M-A-Y-A glyph tiles.
 */
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { CloserLeafInteractor } from "./CloserLeafInteractor";

@component
export class C4ConfirmEchoScenario extends Scenario {
  async run(): Promise<void> {
    const ui = new CloserLeafInteractor();
    await sleep(1000);

    // Needs MAYA in the strip (left by criterion 3). Recreate it if run alone.
    if (ui.ctrl.snapshot().spell.text !== "MAYA") {
      await ui.ensureActiveWearer();
      await ui.pinch("PartnerSignsButton");
      await ui.waitFor(() => ui.ctrl.snapshot().spell.state === "unclear", 6000);
      await ui.pinch("AskRepeatButton");
      await ui.waitFor(() => ui.ctrl.snapshot().spell.text === "MAYA", 4000);
    }
    expect(ui.ctrl.snapshot().spell.text).toBe("MAYA");
    const before = ui.ctrl.threadTexts().filter((t) => t === "MAYA ✓").length;

    await ui.pinch("ConfirmButton");
    await sleep(300);
    const s = ui.ctrl.snapshot();
    expect(s.lastConfirmed).toBe("MAYA");
    expect(s.turn).toBe("wearer");
    expect(s.spell.text).toBe("");
    expect(ui.isOn("ThreadHost")).toBe(true);
    expect(ui.ctrl.threadTexts().filter((t) => t === "MAYA ✓").length).toBe(before + 1);
    expect(ui.isOn("LetterStripHost")).toBe(false);

    expect(ui.isOn("SignItBackButton")).toBe(true);
    await ui.pinch("SignItBackButton");
    await sleep(200);
    expect(ui.isOn("GlyphHost")).toBe(true);
    expect(ui.ctrl.glyphLetters()).toBe("MAYA");
    // Steps advance with the core's dwell times (650 ms per letter): M → A → Y.
    expect("MA".includes(ui.text("GlyphLetter"))).toBe(true);
    expect(await ui.waitFor(() => ui.text("GlyphLetter") === "Y", 2500)).toBe(true);
    print("[LEAF] C4 confirm to MAYA chip, turn back, Sign it back glyph tiles: PASS");
  }
}
