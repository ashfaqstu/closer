/**
 * Closer Live 1: start → consent → your turn (whole-word sign cards; a name
 * is a whole sign, then its letters one at a time) → pin, repeat, pause/resume → stop clears everything.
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
    expect(ui.text("GuideTitle")).toBe("Before we start");
    expect(c.snap.capture.camera).toBe(false);
    expect(c.snap.capture.mic).toBe(false);
    c.asr("thank you", true);
    expect(c.snap.card).toBeNull();

    await ui.press("AgreeButton");
    expect(c.snap.phase).toBe("active");
    expect(ui.isOn("SignCardPanel")).toBe(true);
    expect(ui.c.hasOption("PinButton")).toBe(true);

    await ui.press("SayHello");
    expect(ui.text("GuideTitle")).toBe("Sign: Hello");
    expect(ui.text("CardBadge").indexOf("UNREVIEWED") >= 0).toBe(true);
    // The step pane along the bottom: one whole sign. Saying "next" marks it signed.
    expect(ui.isOn("StepPanel")).toBe(true);
    expect(ui.isOn("GuidePanel")).toBe(false);
    expect(ui.text("StepProgress").indexOf("STEP 1 OF 1") === 0).toBe(true);
    expect(ui.c.optionText("ContextButton")).toBe("Done signing");
    ui.c.asr("next", true);
    expect(ui.text("GuideTitle")).toBe("✓ You signed Hello");

    await ui.press("SayName");
    expect(ui.text("GuideTitle")).toBe("Sign: My name is RAFI");
    expect(ui.text("StepLabel")).toBe("MY NAME");
    expect(ui.text("StepProgress").indexOf("[MY NAME]  R  A  F  I") >= 0).toBe(true);
    expect(ui.c.guideWord()).toBe("RAFI");
    expect(ui.c.optionText("ContextButton")).toBe("Next: spell RAFI");
    await ui.press("ContextButton");
    expect(ui.text("BigLetter")).toBe("R");
    expect(ui.c.optionText("ContextButton")).toBe("Skip letter");
    // One step at a time in the bottom pane: picture left, what to do right; nothing else blocks the view.
    expect(ui.text("StepLabel")).toBe("Letter R");
    expect(ui.isOn("StepPicture")).toBe(true);
    expect(ui.text("StepProgress").indexOf("STEP 2 OF 5   ✓MY NAME  [R]") === 0).toBe(true);
    expect(ui.text("StepDo").indexOf("R: ") === 0).toBe(true);
    expect(ui.text("StepLive").length > 0).toBe(true);
    expect(ui.isOn("GuidePanel")).toBe(false);
    expect(ui.isOn("ExpandButton")).toBe(false);

    // While signing, speech other than the commands is ignored (room noise can't replace the sign).
    ui.c.asr("I like coffee", true);
    expect(c.state!.word).toBe("RAFI");
    for (let i = 0; i < 4; i++) await ui.press("ContextButton"); // skip R A F I
    expect(c.state!.done).toBe(true);

    // Speech waits as "Heard: …" until you confirm it; "say again" drops it.
    ui.c.asr("I like tea", true);
    expect(ui.c.heardText()).toBe("I like tea");
    expect(ui.isOn("SignItButton")).toBe(true);
    ui.c.asr("say again", true);
    expect(ui.c.heardText()).toBe("");
    ui.c.asr("I like coffee", true);
    expect(ui.c.heardText()).toBe("I like coffee");
    expect(ui.c.optionText("ContextButton").indexOf("Sign it:") === 0).toBe(true);
    expect(ui.text("VoiceCaption").indexOf("I like coffee") >= 0).toBe(true);
    ui.c.asr("sign it", true); // or pinch ✓ Sign it / Options → Sign it
    expect(ui.c.heardText()).toBe("");
    // A sentence with no whole phrase plays as a queue: one sign per word (ASL-LEX), in order.
    expect(ui.text("GuideTitle")).toBe("Sign: Like");
    expect(ui.text("StepProgress").indexOf("WORD 1 OF 2   [LIKE]  COFFEE") === 0).toBe(true);
    await ui.press("ContextButton"); // Done signing → next word
    expect(ui.text("GuideTitle")).toBe("Sign: Coffee");
    expect(ui.text("CardBadge").indexOf("ASL-LEX") >= 0).toBe(true);
    expect(ui.text("StepLabel")).toBe("COFFEE");
    expect(ui.isOn("StepPicture")).toBe(true); // hand shape S → the S picture + wireframe
    expect(ui.text("StepProgress").indexOf("WORD 2 OF 2   ✓LIKE  [COFFEE]") === 0).toBe(true);
    await ui.press("ContextButton"); // Done signing → sentence finished

    // A hand shape that is not a letter gets a drawn outline; a word with no sign is fingerspelled.
    ui.c.asr("my friend kubo", true);
    ui.c.asr("sign it", true);
    expect(ui.text("GuideTitle")).toBe("Sign: Friend");
    expect(ui.isOn("StepGhost")).toBe(true);
    expect(ui.isOn("StepPicture")).toBe(false);
    await ui.press("ContextButton"); // Done signing → KUBO is spelled
    expect(ui.text("BigLetter")).toBe("K");
    expect(ui.text("StepLabel")).toBe("Letter K");
    expect(ui.isOn("StepPicture")).toBe(true);
    expect(ui.text("StepProgress").indexOf("[KUBO]") >= 0).toBe(true);

    await ui.press("PinButton");
    expect(c.snap.thread[c.snap.thread.length - 1].pinned).toBe(true);
    expect(ui.text("ThreadText").indexOf("(pinned)") >= 0).toBe(true);
    await ui.press("RepeatButton");
    expect(c.snap.card !== null).toBe(true);

    // Saying "finish" hands the turn over.
    ui.c.asr("finish", true);
    expect(c.snap.mode).toBe("fingerspelling_to_text");

    await ui.press("PauseButton");
    expect(c.snap.phase).toBe("paused");
    expect(c.snap.capture.camera || c.snap.capture.mic).toBe(false);
    expect(ui.text("GuideTitle")).toBe("Paused");
    await ui.press("ResumeButton");
    expect(c.snap.phase).toBe("active");

    await ui.press("StopButton");
    expect(c.snap.phase).toBe("stopped");
    expect(c.snap.thread.length).toBe(0);
    expect(c.snap.card).toBeNull();
    expect(ui.text("GuideTitle")).toBe("Stopped");
    print("[LEAF] L1 live session: PASS");
  }
}
