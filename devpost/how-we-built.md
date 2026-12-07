## How we built it

We planned Closer with the Devpost `plan-lens` skill. It interviewed us and turned the answers into `devpost/design-brief.md`. The brief set out the one spatial moment (two people meet and both leave knowing the other's name), where every panel sits in centimetres, when each one shows, the stand-ins the preview needs, and five done criteria that can each be checked in Lens Studio's preview. Before that we read the rules closely. Judging happens in the preview, with no glasses and no live camera vision, so we cut the spec's original first step ("prove the camera sees the partner's hand") and rebuilt the plan around what a judge can actually see.

Claude Code with Snap's CLAD plugin (`ls-clad` 1.1.0) built the Lens from that brief through the Lens Studio MCP. Before writing anything, CLAD's `lens-studio-router` gate ran `ExecuteEditorCode` and confirmed that Lens Studio 5.25.1 had our `closer.esproj` open, targeting Spectacles, with the 4.0 InteractionKit, UIKit and Motion packages. `step-init` then checked the camera and device-tracking setup. After that, the agent built:

- The scene, with one `VirtualScene` call: 23 named hosts (partner, letter strip, hand zone, thread and so on) that a person can still edit by hand.
- 24 UI Kit buttons, written against the `specs-build-ui` contract.
- Four spatial earcons made offline with `build-sfx`.
- One LEAF scenario per done criterion, written with `specs-leaf-write-scenarios`.
- 26 line-art handshape textures. Our own generator drew them as SVGs, with no AI images, and the MCP's `ConvertSvgToTexture` turned them into textures.

When Lens Studio closed mid-session, `ls-studio-recover` relaunched it on the same MCP port in 71 seconds.

**[ IMAGE 1 GOES HERE: built-toolchain.png ]**

![The toolchain: plan-lens, Claude Code with CLAD, the Lens Studio MCP, Lens Studio's preview and LEAF, with the shared core underneath](https://raw.githubusercontent.com/ashfaqstu/closer/devpost-how-we-built/devpost/built-toolchain.png)

*How the pieces connect. The brief drives CLAD, CLAD works on the open project through the MCP, and LEAF checks each done criterion in the preview. Every failure, screenshot or log line goes back to the agent. The core is plain TypeScript, tested in Node and synced into the Lens unchanged.*

We then worked from what the preview showed: a screenshot after each change through `CaptureRuntimeViewTool`, and `RunAndCollectLogsTool` to read the runtime log. Each of these changed the design:

- **LEAF caught a real bug.** After "Ask to repeat", the partner clip fed one frame and stopped again. The player now pauses only when the core newly reports "unclear".
- **LEAF's IK arm couldn't reach two buttons** at the brief's 55 cm, and the side buttons fell outside the Specs view. We moved the hand zone to 45 cm and 22° below eye level.
- **The display is additive.** A "10 % amber" fill showed as solid amber until we dimmed the colour itself. A sign path drawn as grey discs hid the card text. We redrew it as light, which can't hide anything, and made the render target clear to transparent so the room shows through.
- **Text size is not in centimetres.** We measured it with `Text.getBoundingBox`: size 100 gives a 2.842 cm capital H, which is 35.2 units per cm. Every text size is set from that number, so the letters under a partner 120 cm away read the same as the controls at 45 cm.

Every rule in Closer lives in plain TypeScript in `core/`, with no Lens Studio dependency. `npm run sync:lens` copies the same files into `Assets/Scripts/CloserCore`, and one controller redraws the whole interface from `Conversation.snapshot()`. Buttons only send commands: the core decides what is true and what is final. The same files pass 112 Node tests (Vitest):

- `Conversation` owns consent and turns. Nothing listens or watches until "I agree". The mic is on only on your turn, and the core's own mic effects start and stop the ASR Module. `gateCommand` means voice can never start, consent, confirm, clear or stop: those need your hand.
- `handshape` reads Lens Studio's 3D Hand Tracking. The 21 joints only move in Attachment mode; in the other modes all 21 sit at one point. For each finger it divides the wrist-to-tip distance by the length along the joints. A finger counts as extended at 0.82 or above and curled at 0.75 or below. Between the two it counts as neither, so the letter can't pass. The rules cover all 26 letters for coaching the wearer. The partner's hand is read only for the 11 letters the rules can tell apart.
- `LiveLetterFeed` samples the partner's hand 15 times a second, and steadiness becomes confidence. `LetterBuffer` commits a letter only when 4 of the last 5 frames agree above 0.7. A repeated letter, like the NN in ANNA, needs a short release first. After 1.2 s with no steady letter it shows "?", never a guess.
- `SignDictionary` checks the 13-phrase bank, then word forms and Signbank's English translations, then the 2,290 signs of ASL-LEX 2.0 (CC BY 4.0), then fingerspelling. Each ASL-LEX hand-shape code becomes a wireframe pose, so every word has a shape to follow.

**[ IMAGE 2 GOES HERE: built-hand-reading.png ]**

![A straight finger and a folded finger with their ratios, and a scale showing the measured ranges and the two thresholds](https://raw.githubusercontent.com/ashfaqstu/closer/devpost-how-we-built/devpost/built-hand-reading.png)

*How Closer reads a finger. The ranges come from Lens Studio's "Hand Gestures" preview video: straight fingers measured 0.94–0.99 and folded ones 0.49–0.70. The thresholds sit between them, with a gap where the checker makes no call.*

**[ IMAGE 3 GOES HERE: built-no-guess-timeline.png ]**

![The letter buffer handling M-A-Y-A frame by frame: per-frame guesses, the buffer state and the committed letters](https://raw.githubusercontent.com/ashfaqstu/closer/devpost-how-we-built/devpost/built-no-guess-timeline.png)

*M-A-Y-A run through the real `LetterBuffer`, not drawn by hand. M lands 198 ms after the hand appears, once 4 of 5 frames agree. During the Y, the per-frame guess flickers between Y and V below 0.7. After 1.25 s the strip shows "?" instead of picking one. The wearer asks the partner to repeat, the clear Y lands, and then the final A.*

**[ IMAGE 4 GOES HERE: built-sign-layers.png ]**

![Four lookup layers in order, and the sentence "my friend Kubo" becoming a queue: FRIEND, then K-U-B-O](https://raw.githubusercontent.com/ashfaqstu/closer/devpost-how-we-built/devpost/built-sign-layers.png)

*How a spoken sentence becomes signs. Small words and repeats are dropped. Each remaining word goes to the first layer that has it, and the wearer signs the queue one step at a time with the guide hand on their own hand.*

On the wearer's side, the same 3D hand tracking became a coach. The target hand shape is laid over the wearer's own hand, scaled to their wrist, palm and direction. Each finger turns mint when it's right, and one sentence names the fix. Pinch fought with signing, because many letters look like a pinch, so controls work by pointing the index finger and holding for 0.75 s. A whole sign moves on once its shape has been held for 2 s. On the partner's turn, lowering the hand for 2 s ends the word, because the partner has no button to press.

Speech tries Snap's ASR Module first. Lens Studio wasn't signed in to a Snap account, so for the demo a laptop recognizer stands in. It reaches the Lens through `InternetModule` on `localhost`, with Experimental APIs turned on. Whichever recognizer is used, what it heard waits as "Heard · is this right?" until the wearer confirms. Speech under 5 % confidence is dropped as room noise.

LEAF runs three end-to-end scenarios in the preview, and all three pass:
- **L1:** consent, heard-then-confirm, and an ASL-LEX sign (coffee) and a fingerspelled word (Kubo).
- **L2:** live partner letters, with unclear, delete, confirm and sign-back.
- **L3:** practice and text size.

What isn't proven yet: nothing has run on Spectacles, the ASR Module needs the account sign-in, and reading a partner's hand from the glasses' own camera is untested. The phrase cards are labelled UNREVIEWED until a Deaf ASL signer checks them.
