/**
 * Closer Live 1: start → consent → your turn (phrase cards, name with
 * fingerspelling pictures) → pin, repeat, pause/resume → stop clears everything.
 */
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { LiveLeaf } from "./LiveLeaf";

@component
export class L1LiveSessionScenario extends Scenario {
  async run(): Promise<void> {
    const ui = new LiveLeaf();
    await ui.reset();
    const c = ui.c;
    if (c.snap.phase === "stopped") await ui.press("RestartButton");
    else await ui.press("StartButton");

    // Consent: nothing captured yet; speech before consent is ignored.
    expect(ui.text("InfoTitle")).toBe("Before we start");
    expect(c.snap.capture.camera).toBe(false);
    expect(c.snap.capture.mic).toBe(false);
    c.asr("thank you", true);
    expect(c.snap.card).toBeNull();

    await ui.press("AgreeButton");
    expect(c.snap.phase).toBe("active");
    expect(ui.isOn("SignCardPanel")).toBe(true);
    expect(ui.isOn("SessionButtons")).toBe(true);

    await ui.press("SayHello");
    expect(ui.text("CardEnglish")).toBe("Hello");
    expect(ui.text("CardBadge").indexOf("UNREVIEWED") >= 0).toBe(true);

    await ui.press("SayName");
    expect(ui.text("CardEnglish")).toBe("My name is RAFI");
    expect(ui.isOn("NameLetter3")).toBe(true);
    expect(ui.isOn("NameLetter4")).toBe(false);
    expect(ui.text("ContextButtonLabel")).toBe("Practise RAFI");

    await ui.press("PinButton");
    expect(c.snap.thread[c.snap.thread.length - 1].pinned).toBe(true);
    expect(ui.text("ThreadText").indexOf("(pinned)") >= 0).toBe(true);
    await ui.press("RepeatButton");
    expect(c.snap.card !== null).toBe(true);

    await ui.press("PauseButton");
    expect(c.snap.phase).toBe("paused");
    expect(c.snap.capture.camera || c.snap.capture.mic).toBe(false);
    expect(ui.text("InfoTitle")).toBe("Paused");
    await ui.press("ResumeButton");
    expect(c.snap.phase).toBe("active");

    await ui.press("StopButton");
    expect(c.snap.phase).toBe("stopped");
    expect(c.snap.thread.length).toBe(0);
    expect(c.snap.card).toBeNull();
    expect(ui.text("InfoTitle")).toBe("Stopped");
    print("[LEAF] L1 live session: PASS");
  }
}
