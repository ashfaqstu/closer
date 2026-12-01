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
