##How we built it

We planned Closer with Devpost's `plan-lens` skill and built it with Claude Code and Snap's CLAD plugin, which worked on the open project through the Lens Studio MCP. We had no Specs device, so everything was built and tested in Lens Studio 5.25.1's preview.

![Toolchain: plan-lens, Claude Code with CLAD, Lens Studio MCP, Lens Studio preview, LEAF, and the shared TypeScript core](https://raw.githubusercontent.com/ashfaqstu/closer/main/devpost/built-toolchain.png)

**Plan.** `plan-lens` interviewed us and wrote `devpost/design-brief.md`. The brief sets out one spatial moment, where each panel sits in centimetres, labelled stand-ins for the preview, and 5 done criteria a judge can check there.

**Build with CLAD through the MCP.** Before any code, CLAD's `lens-studio-router` gate used `ExecuteEditorCode` to confirm the open project, the Spectacles target and the 4.0 packages. Then:
- `VirtualScene` made 23 named scene hosts in one call.
- `specs-build-ui` made 24 UI Kit buttons.
- `build-sfx` made 4 spatial earcons.
- `ConvertSvgToTexture` made 26 line-art hand shapes from our own SVG generator, with no AI images.
- `specs-leaf-write-scenarios` wrote one LEAF test per done criterion.
- `ls-studio-recover` relaunched Lens Studio in 71 s when it closed mid-session.

![Snap tech in Closer: nine Snap tools, what each did, and a number for each](https://raw.githubusercontent.com/ashfaqstu/closer/main/devpost/built-snap-tech.png)

**Test and look.** LEAF ran in the preview after every change. `CaptureRuntimeViewTool` let the agent see the result, and `RunAndCollectLogsTool` let it read the log. That loop changed the design four times:

![What LEAF and preview screenshots showed, and what we changed](https://raw.githubusercontent.com/ashfaqstu/closer/main/devpost/built-preview-lessons.png)

**One tested brain.** Every rule lives in plain TypeScript in `core/`, with no Lens Studio import. `npm run sync:lens` copies the same files into the Lens, where one controller redraws everything from `Conversation.snapshot()`. The same files pass 112 Node tests.

**3D Hand Tracking, used twice.** It reads the partner's fingerspelling and it coaches the wearer's own hand. Each finger gets a score: the wrist-to-tip distance divided by the length along the joints. The joints only move in Attachment mode.

![How a finger is read: straightness ratio, measured ranges and the two thresholds](https://raw.githubusercontent.com/ashfaqstu/closer/main/devpost/built-hand-reading.png)

A letter counts only when 4 of the last 5 frames agree above 0.7 confidence. After 1.2 s without a steady letter, Closer shows "?" instead of guessing.

![M-A-Y-A run frame by frame through the real LetterBuffer](https://raw.githubusercontent.com/ashfaqstu/closer/main/devpost/built-no-guess-timeline.png)

**Signs for any word.** The ASR Module listens on your turn. While Lens Studio isn't signed in, a laptop recognizer stands in. What it heard waits as "Heard · is this right?" until you confirm. Each word then takes the first match from the phrase bank, word forms, the 2,290 signs of ASL-LEX 2.0, or fingerspelling.

Voice can never fire the 9 critical commands. Buttons work by pointing and holding for 0.75 s, because a pinch looks like many letters.

![Four lookup layers, and "my friend Kubo" becoming FRIEND, then K-U-B-O](https://raw.githubusercontent.com/ashfaqstu/closer/main/devpost/built-sign-layers.png)

**Not proven yet:**
- Nothing has run on Spectacles.
- The ASR Module needs the Snap account sign-in.
- The phrase cards stay UNREVIEWED until a Deaf ASL signer checks them.
