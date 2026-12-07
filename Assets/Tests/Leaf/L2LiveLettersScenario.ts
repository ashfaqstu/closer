/**
 * Closer Live 2: their turn. Letters go through the no-guess buffer: an
 * unclear stretch shows "?" and asks again; MAYA is spelled, ⌫ removes a
 * letter, ✓ confirms, the turn returns, and "Sign MAYA back" coaches it letter by letter.
 * (Observations are fed directly; the camera path is checked live by a person.)
 */
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { LiveLeaf } from "./LiveLeaf";

@component
export class L2LiveLettersScenario extends Scenario {
  async run(): Promise<void> {
    const ui = new LiveLeaf();
    await ui.reset();
    const c = ui.c;
    await ui.press(c.snap.phase === "stopped" ? "RestartButton" : "StartButton");
    await ui.press("AgreeButton");

    await ui.press("TurnButton");
    expect(c.snap.mode).toBe("fingerspelling_to_text");
    expect(c.snap.capture.camera).toBe(true);
    expect(ui.isOn("SpellPanel")).toBe(true);
    expect(ui.c.optionText("TurnButton")).toBe("Your turn");

    // A hand with no readable letter for 2 s: unclear, never a guess.
    ui.feed(null, 2000);
    await sleep(200); // let the HUD render a frame
    expect(c.snap.spell.state).toBe("unclear");
    expect(c.snap.spell.letters.length).toBe(0);
    expect(ui.text("Tile0")).toBe("?");
    expect(ui.text("NoticeText")).toBe("Unclear — please repeat");

    for (const l of ["M", "A", "Y", "A"]) {
      ui.feed(l, 700);
      ui.feed(null, 200, false);
    }
    expect(c.snap.spell.text.trim()).toBe("MAYA");

    await ui.press("BackspaceButton");
    expect(c.snap.spell.text.trim()).toBe("MAY");
    ui.feed("A", 700);
    expect(c.snap.spell.text.trim()).toBe("MAYA");
    await sleep(200);
    expect(ui.text("Tile3")).toBe("A");

    await ui.press("ConfirmButton");
    const last = c.snap.thread[c.snap.thread.length - 1];
    expect(last.who).toBe("partner");
    expect(last.text).toBe("MAYA");
    expect(c.snap.mode).toBe("speech_to_sign");
    expect(ui.c.optionText("ContextButton")).toBe("Sign MAYA back");

    // Back on your turn: the voice panel (live caption + waveform) shows what they said.
    expect(ui.isOn("VoicePanel")).toBe(true);
    expect(ui.text("VoiceCaption")).toBe("They said: MAYA");
    await ui.press("ContextButton");
    expect(ui.isOn("StepPanel")).toBe(true);
    expect(ui.text("StepLabel")).toBe("Letter M");
    expect(c.state!.word).toBe("MAYA");
    expect(ui.text("BigLetter")).toBe("M");

    await ui.press("StopButton");
    expect(c.snap.spell.letters.length).toBe(0);
    print("[LEAF] L2 live letters: PASS");
  }
}
