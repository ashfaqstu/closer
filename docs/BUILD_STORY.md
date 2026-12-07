# How Closer was built

A running log of how Closer went from a PDF to a Lens: what we tried, which tool did what, and the proof. Each chapter ends with an **evidence** line pointing to something you can check (a commit, a test, a screenshot or a log). New chapters are added as the build goes on.

**Toolchain:** Claude Code (coding agent) + **CLAD** (`ls-clad` plugin) + **Lens Studio 5.25.1** + **Lens Studio MCP** + **LEAF**, planned with Devpost's **`plan-lens`** skill. Snap's CLAD documentation supports Claude Code, Codex and Cursor. We use Claude Code.

---

## Chapter 1: Reading the rules before writing code (1 Dec)

The first draft was a product spec for real glasses. Its first instruction was *"prove the camera can see the partner's hand before anything else"*, and it described a Python recognition server.

Then we read the competition rules properly. Judging happens **only in Lens Studio's preview**, with no glasses. The skill pack's own notes say preview **can't do live camera vision**. So the spec's first step could never be shown to a judge.

That changed the plan. The partner's fingerspelling is replaced in preview by a **Scripted Partner**: labelled clips that feed the **real** letter logic. The server moved to "after the hackathon". We also learned that Snap's toolchain is **required and scored**: plan with `plan-lens`, build with CLAD through the Lens Studio MCP, test with LEAF.

**Evidence:** [COMPETITION.md](COMPETITION.md) shows the rules next to the spec decisions they changed.

## Chapter 2: Learning from winners (1 Dec)

We studied winners from Meta's Global AI Developer Hackathon (5,300+ projects), Google's Gemma 3n and Gemini API competitions, Microsoft's Imagine Cup, TreeHacks and Snap's own Lensathon. One pattern kept appearing: **winners don't just output an answer. They show evidence, let a human approve, and label what is live and what is simulated.** ControlAnything badges every card LIVE/FIXTURE. Punchwalk attaches the photo, the video moment and the inspector's words to each item.

We also found direct competitors. SignBridge already shows a 3D hand fingerspelling, so "AR sign translator" isn't new. Closer's new idea had to be something else: **a two-way loop with human confirmation.**

**Evidence:** [RESEARCH.md](RESEARCH.md) has 20+ projects analysed by interaction, processing and output, with sources.

## Chapter 3: A brain that refuses to guess (1 Dec)

Before any visuals, we wrote the logic that decides what is true, as plain TypeScript that runs in the Lens and in tests:
- **Consent first.** No mic or camera until "I agree". The mic is on only on your turn and the camera only on theirs.
- **No guessing.** A letter counts only when 4 of the last 5 frames agree. Doubtful frames produce "Unclear — please repeat", never a letter.
- **Double letters.** ANNA works because a repeated letter needs a short "release" first.
- **No invented signs.** Speech maps only to existing phrase cards, and cards stay `UNREVIEWED` until a Deaf ASL signer approves them.
- **Voice can't do critical things.** Stop, Confirm and Clear need a pinch.

**Evidence:** `core/` has 53 unit tests, all passing (commit `f20956c`).

## Chapter 4: Choosing the "wow" (1 Dec)

Key insight: **the Deaf partner can't see the glasses' display.** Whatever Closer shows reaches the partner only through the wearer's own hands. So the wow has to make the *wearer's signing* better.

We proposed four ideas: First-person Ghost Hands, Sign Path to Partner, a Pace Rail for fingerspelling, and a phone-facing Partner Card. **We chose Sign Path to Partner.**

Why: many ASL signs carry **direction**. THANK-YOU, HELLO and NICE-TO-MEET-YOU move *toward the person they're for*. A phone or flat card can show a hand shape, but it can't show "toward *her*". On glasses, Closer lights the spot where the sign starts on your body (your chin for THANK-YOU) and draws a glowing arc through real space that **ends at your actual partner**. This uses all three things glasses do well: it uses what you're looking at (the partner), it draws in the world (the arc), and it leaves your hands free (to sign).

**Evidence:** `core/src/signPath.ts` plus 9 tests (62 total). The THANK-YOU test checks that the path points at the partner (cosine > 0.99) and never reaches farther than an arm (38 cm).

## Chapter 5: Installing the toolchain (1 Dec)

- **Coding agent:** Claude Code 2.1.332 was already installed.
- **Lens Studio 5.25.1** (released 30 Nov 2026), downloaded from lensstudio.com/download after we accepted its licence agreement. CLAD needs 5.25 or later. *(The installer step is recorded below once it completes.)*
- **CLAD** `ls-clad` **1.1.0** installed into Claude Code (user scope) from Snap's official marketplace `lens-studio-devs/ls-extensions`. Its inventory: **74 skills, 31 agents, 1 hook**, about 10.8k tokens always loaded. The skills we expect to lean on: `specs-experience-builder` (build from the brief), `specs-build-ui`, `vfx-graph` (the Sign Path comet), `specs-asr`, `build-sfx` (earcons), `build-mesh` (partner marker), `specs-leaf-write-scenarios` / `specs-leaf-run-in-preview` / `live-lens-tester` (tests), `verify-preview`, `preview-inspection`.
- **Devpost skill pack** installed at the repo root (`.agents/skills/plan-lens`, pinned in `skills-lock.json` at commit `5d8bc08`).
- **Lens Studio 5.25.1** installed. The SPECS **Base Template** was created and copied into the repo root (commit `ca58592`). Lens Studio wrote its own `AGENTS.md` for coding agents, and its conventions (centimetres, camera facing −Z) matched what `signPath.ts` already assumed, so no changes were needed.
- **Next:** open the project from the repo in Lens Studio, then start Claude Code from *File > Show Project in Terminal* so the `lens-studio` MCP connects.

## Chapter 6: Checking the toolchain end to end (1 Dec, session 2)

Before planning, we checked that the whole chain works from the agent's side. CLAD's `lens-studio-router` ran its environment gate through the Lens Studio MCP. It confirmed that Lens Studio **5.25.1.26112106** is running with **our repo's `closer.esproj`** open, that the target is **Spectacles**, and that the project has the **4.0** packages (InteractionKit, UIKit, Motion, plus one more). The 4.0 package names matter because CLAD has to use the new names, not the legacy `Spectacles…` ones. The core is still green at 62/62.

Two things to fix before building: Lens Studio reports **not signed in** for SPECS (needed for ASR, Remote Service Gateway and AI-generated assets), and the `plan-lens` skill files had disappeared from disk (they are still in git), so the skill didn't load.

**Evidence:** router gate output in the session log, `npm run check` 62/62.

## Chapter 7: The first clickable Lens (2 Dec, T3)

We built from `devpost/design-brief.md` with CLAD, through the Lens Studio MCP, without signing in (fallbacks by default).

- **One brain, one controller.** The tested core is synced into `Assets/Scripts/CloserCore`. One `CloserController` owns a `Conversation` and redraws everything from `snapshot()`. Buttons only send commands; the core decides what is true and final.
- **Scene a human can edit.** 23 named host objects (start, consent, hand zone, glyph tiles, partner, letter strip, thread, Now pill, Sign Path) were authored in `Scene.scene` with one VirtualScene apply. The script attaches 24 UIKit buttons to those hosts and fails closed if a host is missing.
- **Stand-ins, labelled.** A luminous "Simulated partner — DEMO" silhouette at 120 cm plays the MAYA clip into the real letter logic. "DEMO · Say: My name is Rafi" goes through the same `asr(text, isFinal)` hook a live ASR module would use.
- **Two preview lessons.** (1) The display is additive: a "10 % amber" fill rendered as solid amber until we dimmed the colour itself (premultiplied RGB). (2) Text size is not centimetres: we measured it in preview (size 100 → "H" cap height 2.842 cm, so 35.2 units per cm) and size all text from that.
- **LEAF caught a real bug.** In criterion 3, after "Ask to repeat" the clip fed one frame and stopped again, because the core stays "unclear" until the next letter lands. The player now holds only when the core *newly* reports unclear.
- **LEAF found a reach problem.** An IK arm reached the Their-turn toggle (57 cm) and, after we pulled the phrase grid 5 cm closer, the Hello chip (51 cm), but could not converge on the Thank-you chip (54 cm, far right) or Got it (57 cm, low centre). That is a design question about the 55 cm hand zone, left for the judging pass.
- **Lost time.** Lens Studio sat blocked for 54 minutes (11:20 to 12:14 by its log) on a dialog that appeared when the preview helper installed LEAF and Bitmoji 3D. Nothing could compile until it was accepted by hand.

- **Looking at it changed the design.** The first preview capture showed the THANK-YOU path as a column of grey discs covering the card ("Tha▮you"): seen from your own eyes, a path from your chin toward the partner runs straight through the card. On the additive Specs display light can't hide anything, so the path is now drawn as light (additive, no depth write) and the card text stays readable under it. UIKit shapes couldn't do this, so the dots are small spheres with their own `PathGlow` material.
- **Earcons wired.** The four `build-sfx` sounds now play as spatial audio from where the thing is: letter tick and unclear from the partner, whoosh at the hands, confirm chime from the thread.

**Evidence:** LEAF results C1–C5 pass, C6 fails (log lines `[LEAF] C…`); commits `a0aacba` (T3) and `50495dc` (T4 part).

## Chapter 8: Making it usable in the preview (3 Dec)

LEAF said the flow worked; looking at it said it wasn't comfortable yet. The hand zone at the brief's 55 cm was wider than the Specs field of view (side buttons cut off at the edges), and LEAF's IK arm couldn't reach two of its buttons. We moved the hand zone to **45 cm, 22° below eye level** and packed it into about 34 × 27 cm: sign card and parameter chips on the left, phrase chips on the right (the glyph tiles take their place while they play), one control row underneath. On Confirm, a **MAYA ✓** chip now forms at the letter strip and glides into the thread (it holds in place with Reduce motion on). The status pill now scales with distance so it reads the same at 45, 80 and 120 cm.

Lens Studio had closed after the last LEAF run; CLAD's `ls-studio-recover` relaunched it on the same MCP port in 71 s, but this Claude session had already dropped the connection, so this pass was checked by type-check, Lens Studio's own compile log and screenshots, not by LEAF. `docs/TESTING.md` is the hands-on test script.

**Evidence:** compile log "TypeScript compilation succeeded!" and `[Closer] ready` with no errors after each change; LEAF re-run still to do.

## Chapter 9: A demo a first-time viewer can follow (3 Dec)

The learner tried it and couldn't follow it: nothing said what to do, the content was spread over four places, and in the "Evening Outdoor" preview scene **the partner was 37 m away**, because it had fixed world coordinates while that scene starts the camera elsewhere. Changes:

- **One console** (55 cm, 21° below eye level, 31.5 × 18 cm) holds everything you touch, and shows only what matters now: start, consent, phrase chips, the sign card, glyph tiles, partner-signs or settings.
- **A guide line** at its top (the Now pill) says *STEP n OF 11*, what is happening and what to pinch next, and a **glowing ring** frames that button. It is derived from the snapshot, so it stays right if you go off-script.
- **The partner and thread are placed in front of wherever you start**, and again on Start demo. **HUD controls** move the console nearer/farther and **Recenter** everything. Every pinch shows "✓ You pinched …" and clicks.
- The Sign Path is drawn on top (light is never hidden) with a bright end marker; the partner's signing hand moves beside their face while the DEMO clip plays.

Without the MCP link this pass was checked by type-check, Lens Studio's compile log, and window captures of each step, driven by a temporary `DEBUG_DRIVE` switch (empty in the committed build).

**Evidence:** captures of steps 1, 3, 4, 6, 8, 10, 11 and Settings; compile log clean; LEAF re-run still to do.

---

## Tool usage log

Every time a Snap or Devpost tool does real work, it gets a row here. These numbers feed [SPONSOR_TECH.md](SPONSOR_TECH.md).

| Date | Tool | What it did | Result | Evidence |
|---|---|---|---|---|
| 1 Dec | Devpost rules + skill pack repo | Read in full | 6 spec decisions changed | COMPETITION.md |
| 1 Dec | Vitest (core) | 62 tests for the conversation brain and Sign Path | 62/62 pass | `npm run check` |
| 1 Dec | Lens Studio 5.25.1 | Installed (build 26112106); SPECS → Base Template project created | Interaction Kit, UI Kit, Motion, Icons packages; targetPlatform Spectacles | `closer.esproj`, commit `ca58592` |
| 1 Dec | Lens Studio agent docs | Lens Studio generated `AGENTS.md`/`CLAUDE.md` + MCP configs for Claude Code, Codex, Cursor, VS Code | Agent gets Lens rules (cm units, −Z camera, MCP-only access) | `AGENTS.md` |
| 1 Dec | Lens Studio MCP | `lens-studio` server connected to Claude Code from the project folder | 42 tools available | [mcp-connected.png](evidence/mcp-connected.png) |
| 1 Dec | CLAD plugin | Installed `ls-clad@ls-extensions` 1.1.0 | 74 skills, 31 agents available | `claude plugin details ls-clad@ls-extensions` |
| 1 Dec | Devpost skill pack | `npx skills add challengepost/learn-specs --all -y` | `plan-lens` installed | `skills-lock.json` |
| 1 Dec | CLAD `lens-studio-router` (gate) | Environment gate via MCP `ExecuteEditorCode` (gate-diagnose) | LS 5.25.1.26112106, project matched, target Spectacles, signed in: no | session log |
| 1 Dec | Lens Studio MCP `ListInstalledPackagesTool` | Listed project packages | 4 packages, all v4.0.0 (InteractionKit, UIKit, Motion, 1 unnamed) | session log |
| 1 Dec | Vitest (core) | Re-run before planning | 62/62 pass | `npm run check` |
| 2 Dec | CLAD `lens-studio-router` (gate) | Gate via MCP `ExecuteEditorCode` | LS 5.25.1.26112106, project matched, target Spectacles, signed in: no (built on fallbacks) | session log |
| 2 Dec | CLAD `step-init` agent | Validated Specs setup (camera, DeviceTracking, IK/UIKit 4.0) | OK, nothing changed; 9 tool uses, 38 s | `.clad/steps/init.json` (local) |
| 2 Dec | CLAD skills `specs-build-ui`, `specs-leaf-write-scenarios`, `specs-leaf-install-packages` | UIKit 4.0 contract, LEAF API and install check used to write the UI and tests | 24 UIKit buttons; 6 LEAF scenarios | `Assets/Scripts/Closer`, `Assets/Tests/Leaf` |
| 2 Dec | Lens Studio MCP `VirtualScene` | Authored the scene hosts, then `LeafIndex` | 23 host objects + 1 test object | `Assets/Scene.scene` |
| 2 Dec | Lens Studio MCP (all tools, main agent) | Compile, run, logs, captures, scene edits, LEAF runs in T3 | 55 calls (counted from the session transcript), 12 of them timed out while Lens Studio was blocked | session log |
| 2 Dec | Preview measurement | Text calibration via `Text.getBoundingBox` | size 100 → cap 2.842 cm (35.2 units/cm) | `Look.ts` |
| 2 Dec | LEAF 4.0.0 (preview) | Ran one scenario per done criterion + IK reach | C1–C5 pass; C6 IK reach fails on 2 of 4 targets; 1 Lens bug caught and fixed | `[LEAF]` log lines |
| 2 Dec | CLAD `build-sfx` | 4 offline earcons (letter tick, unclear two-note down, confirm chime, card whoosh) | 4 WAVs, 0.08–2.0 s; not yet wired | `Assets/GeneratedSFX/` |
| 2 Dec | Lens Studio MCP (all tools, main agent) | T4 part: path material, earcons, Audio Listener, re-runs | 36 more calls (91 this session) | session log |
| 2 Dec | Lens Studio MCP `CapturePanelScreenshotTool` | Looked at the preview after LEAF passed | Found the Sign Path hiding the card text; fixed | commit `50495dc` |
| 2 Dec | LEAF 4.0.0 (preview) | Full re-run after T4 changes | C1–C5 pass; C6 IK reach fails (Thank-you chip 54 cm, Got it 57 cm) | `[LEAF]` log lines |
| 3 Dec | CLAD `ls-studio-recover` | Relaunched Lens Studio after it closed | Back on port 50040 in 71 s, 42 MCP tools; this session's client stayed disconnected | session log |
| 3 Dec | Lens Studio compile (file watcher) | Checked every edit without MCP | 4 of 4 compiles succeeded, no runtime errors at start | Lens Studio log |
| 6 Dec | Vitest (core) | Handshape checker, pinch detector, letter coach | 88/88 pass (26 new) | `npm run check` |
| 6 Dec | Lens Studio 3D Hand Tracking (`HandObjectTracking3DPreset`) | Own-hand sign checker; joints read via attachment points | Joints only move in **Attachment** mode (other modes left all 21 points at one position) | commit `9b68a50` |
| 6 Dec | Preview sample video "Hand Gestures" | Tuned thresholds on real tracking | straight fingers 0.94–0.99, folded 0.49–0.70; A, V, U read correctly; fist no longer counts as a pinch | `[SignCheck] see:` log lines |
| 6 Dec | Preview webcam (laptop) | User tested live | A recognized on both hands; flicker fixed with smoothing + 200 ms grace | commit `c4de03e` |
| 6 Dec | Lens Studio MCP `ConvertSvgToTexture` | Line-art handshape references (no AI) | 11 textures, 247×256 | `Assets/SignCheck/Handshapes`, commit `398cd1b` |
| 6 Dec | Lens Studio MCP (all tools, main agent) | Scene wiring, preview config, logs, captures, conversions | 61 calls (hand count from the session transcript) | session log |
| 6 Dec | Preview webcam input | Phone as head camera | Windows Virtual Camera (Phone Link) cannot be opened by Lens Studio; DroidCam needs its virtual output started | Lens Studio log `StreamGrabber::open` |
| 7 Dec | Vitest (core) | Pinch counts in any hand shape when used for buttons (`anyShape`); pinch on 0.30 / off 0.45 palm widths | 89/89 pass (1 new) | `npm run check` |
| 7 Dec | Lens Studio MCP `CapturePanelScreenshotTool` + `RunAndCollectLogsTool` | Checked the new sign checker HUD: buttons on top, coach + "looks like" cards in one row, hold-to-press | 2 layouts captured; lower ~45 % of the view left clear for the hand; hand picture no longer on a black square (blend mode Normal) | commit (this step) |
| 7 Dec | Vitest (core) | `LiveLetterFeed`: hand features → letter observations at ~15 fps, confidence = steadiness | 94/94 pass (5 new) | `npm run check` |
| 7 Dec | Lens Studio 3D Hand Tracking + core `Conversation` | Closer Live: full two-way loop on the webcam HUD (consent, phrase cards with name pictures, live letters, confirm, sign-it-back, pin/repeat/pause/stop) | Live partner letters through the no-guess buffer | `Assets/Scripts/SignCheck/SignCheckController.ts` |
| 7 Dec | AsrModule | Speech on your turn, driven by the core's mic effects | In this Lens Studio session: `Unauthenticated` (not signed in) → HUD shows "Speech unavailable", phrase buttons used | `[Closer] speech error 2` |
| 7 Dec | LEAF (preview) | L1 session controls, L2 live letters (unclear, delete, confirm, sign back), L3 practice + text size | 3/3 pass | `[LEAF] L1/L2/L3 … PASS` |
| 7 Dec | Lens Studio MCP `ConvertSvgToTexture` | Line-art handshapes for the other 15 letters (C D E G H J K N O P Q S T X Z; generator `tools/handshapes/make_svgs.py`, no AI) | 19 conversions (4 redone after clipping), 247×256 | `Assets/SignCheck/Handshapes` |
| 7 Dec | Vitest (core) | Coach rules for all 26 letters; partner reading kept to the 11 distinct ones; short words offered for fingerspelling | 97/97 pass | `npm run check` |
| 7 Dec | Lens Studio log file (MCP down) | "Stuck after I agree": InternetModule refused http://localhost ("URL is not secure", needs Experimental APIs) inside UpdateEvent, which stopped the Lens | Update loop wrapped; speech shows the fix in the status line | `%LOCALAPPDATA%/Snap/Lens Studio/logs` |
| 7 Dec | LEAF (Preview 1) + `CaptureRuntimeViewTool` | Sign queue along the bottom, voice "next"/"finish", any word fingerspelled (COFFEE) | L1, L2, L3 PASS; HUD captured isolated (front view) | `[LEAF]` lines |
| 7 Dec | Lens Studio 3D Hand Tracking + LEAF (preview) + `CaptureRuntimeViewTool` | Ghost-hand wireframe for every letter from the coach rules, hand-distance calibration (persistent storage), fingertip rings coloured by the checker; non-command speech ignored while signing | L1, L2, L3 PASS; R wireframe captured | `Assets/Scripts/SignCheck/GhostHand.ts` |
| 7 Dec | LEAF (Preview 1) + `CaptureRuntimeViewTool` | Bottom step pane: one step at a time, picture left, live instruction right (checker + ghost-hand position) | L1, L2, L3 PASS (L1 first failed: webcam hand triggered calibration → test hook added) | `[LEAF]` lines |
| 7 Dec | Lens Studio log file + LEAF (Preview 1) + `CaptureRuntimeViewTool` | "Voice not registering": laptop recognizer dropped unsure phrases (259 partials → 11 finals); now every phrase is passed on and waits as "Heard" until the wearer confirms (pinch ✓ Sign it / say "sign it") | L1 (with heard / say again / sign it), L2, L3 PASS; core 97/97 | `[Closer] heard, waiting for confirm` |
| 7 Dec | Vitest (core) + LEAF (Preview 1) + `CaptureRuntimeViewTool` | Sign dictionary layers: word forms/synonyms, then ASL-LEX 2.0 (2,280 words, CC BY 4.0) as whole-sign cards with plain-language parts, letter pictures and wireframe where the hand shape matches | core 109/109 (12 new); L1 (coffee → sign, kubo → fingerspell), L2, L3 PASS; COFFEE card captured | `core/tests/dictionary.test.ts` |
