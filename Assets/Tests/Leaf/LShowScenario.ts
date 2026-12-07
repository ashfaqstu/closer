/**
 * Not a test: leaves Closer Live on one screen for screenshots and the demo
 * video. Parameter "screen": consent | you | name | them | unclear | confirmed | practice.
 */
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { LiveLeaf } from "./LiveLeaf";

@component
export class LShowScenario extends Scenario {
  async run(config?: ScenarioConfig): Promise<void> {
    const screen = (config && config.get("screen")) || "name";
    const ui = new LiveLeaf();
    await ui.reset();
    const c = ui.c;
    await ui.press(c.snap.phase === "stopped" ? "RestartButton" : "StartButton");
    if (screen === "consent") return;
    await ui.press("AgreeButton");
    await ui.press("SayHello");
    if (screen === "you") return;
    await ui.press("SayName");
    if (screen === "name") return;
    await ui.press("TurnButton");
    if (screen === "unclear") {
      ui.feed("M", 700);
      ui.feed(null, 200, false);
      ui.feed(null, 2000);
      await sleep(300);
      return;
    }
    for (const l of ["M", "A", "Y"]) {
      ui.feed(l, 700);
      ui.feed(null, 200, false);
    }
    if (screen === "them") return;
    ui.feed("A", 700);
    await ui.press("ConfirmButton");
    if (screen === "confirmed") return;
    await ui.press("ContextButton");
    print("[LEAF] show " + screen);
  }
}
