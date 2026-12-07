/**
 * Closer Live 3: free practice from the start screen (RAFI ↔ MAYA, skip to the
 * end, back), and the text-size setting.
 */
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { LiveLeaf } from "./LiveLeaf";

@component
export class L3PracticeScenario extends Scenario {
  async run(): Promise<void> {
    const ui = new LiveLeaf();
    await ui.reset();
    const c = ui.c;
    const practise = c.snap.phase === "stopped" ? "StoppedPractiseButton" : "PractiseButton";
    await ui.press(practise);
    expect(ui.isOn("PracticeRoot")).toBe(true);
    expect(ui.isOn("WordButton")).toBe(true);
    const first = c.state!.word;
    await ui.press("WordButton");
    expect(c.state!.word === first).toBe(false);
    for (let i = 0; i < 4; i++) await ui.press("SkipButton");
    expect(c.state!.done).toBe(true);
    await ui.press("BackButton");
    expect(ui.isOn("PracticeRoot")).toBe(false);

    if (c.snap.phase === "idle") {
      await ui.press("TextSizeButton");
      expect(ui.text("TextSizeButtonLabel")).toBe("Text: L");
      await ui.press("TextSizeButton");
      await ui.press("TextSizeButton");
      expect(ui.text("TextSizeButtonLabel")).toBe("Text: M");
    }
    print("[LEAF] L3 practice: PASS");
  }
}
