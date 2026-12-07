---
status: approved
---

# Design brief: Closer

<!-- Filled in by plan-lens from the learner's interview (2 Dec 2026). Design source: docs/EXPERIENCE.md, locked by the learner. Values the learner didn't choose are marked (default). -->

## The one spatial moment
Two people meet, introduce themselves, and both leave knowing the other's name. The hearing wearer pinches "My name is…", and a sign card appears at their hands. A glowing path traces the sign through the air toward the partner, and glyph tiles spell R‑A‑F‑I to copy. The Deaf partner fingerspells back. Letters rise from their hand onto a strip under their chin, one letter shows "? Unclear — please repeat" until it's repeated, and the wearer pinches Confirm. **MAYA** fuses into a name chip, and the wearer pinches **Sign it back** to sign it to her.

## Why it belongs on glasses
- Uses: **shares your view**, **draws in the world**, **leaves your body free**.
- Why it's better than the phone or laptop version: the letters appear on the partner, where you're already looking, not on a phone in your hand. The sign path and glyph tiles sit at your own hands and body at real size, from your own point of view, with no mirroring. Signing needs both hands, and a phone takes one of them.

## Product or overlay
- Type: **overlay**. The wearer is a hearing person. The Deaf partner wears nothing and signs normally.
- What the real version would sense: the partner's fingerspelling (camera + hand classifier), and the wearer's speech (ASR).
- Stand-in for the preview:
  - **Scripted Partner:** a simple luminous silhouette at about 120 cm, labelled *"Simulated partner — DEMO"*. A **Partner signs** button on it plays a labelled clip (M‑A‑Y‑A, with one letter low-confidence) into the real letter logic. When that letter shows "? Unclear", an **Ask to repeat** button appears beside it. Pinching it replays that letter clearly.
  - **Speech:** quick-phrase chips (*Hello · Thank you · My name is… · Please repeat · Sign slowly*) plus a labelled **"Say: My name is Rafi"** demo button stand in for speaking. Keep a thin hook (`conversation.asr(text, isFinal)`) so ASR can be plugged in later without touching the UI.

## Where things live
- Where the user is looking during the main task: at the partner's face and hands (about 120 cm), and down at their own hands while copying a sign.
- **Consent card:** in front of the wearer at start, 80 cm, 15° below eye level, 24 × 16 cm.
- **Sign card + chip row:** wearer's hand zone, 55 cm, 25° below eye level, 18 × 11 cm, with a 4 cm chip row underneath. Big English text above the GLOSS, then five parameter chips: ✋ handshape · 📍 location · ↘ movement · 🫴 palm · 🙂 face. Badges: DEMO, plus UNREVIEWED in amber with icon and text.
- **Sign path (the wow):** a soft glow lights the sign's start point on the wearer's body (chin for THANK-YOU, forehead for HELLO, chest for PLEASE). A luminous comet traces the movement. For directional signs (THANK-YOU, HELLO, NICE-TO-MEET-YOU, BYE), the arc ends at the partner, with a faint dashed aim line to their chest. Non-directional signs (PLEASE, SORRY, YES) stay on the body. Reach capped at 38 cm (arm length). It loops twice, then rests as a faint trail until **Got it** or the turn changes.
- **Ghost Hands / glyph tiles:** at the wearer's resting hand position, 45 cm, 30° below eye level, first-person (back of the hand toward you). A step dot strip `R • A • F • I` underneath with the current letter lit. Double letters get a small bounce arrow; J/Z a motion trail. Build line-art handshape **glyph tiles first**. The 3D Ghost Hands rig is a stretch goal.
- **Letter strip:** under the partner's chin, 120 cm, tiles 6 × 7 cm, up to 10 tiles (60 cm wide). Each letter rises from the partner's hand (about 250 ms). A confidence ring (filled arc) circles each tile. Unclear = dashed tile with "?" and *"Unclear — please repeat"*. One guidance line near the partner when framing is off.
- **Now pill:** attached to the top edge of whatever is in focus, 12 × 2.5 cm. Icon + state + next step, for example `🎙 Listening · speak or pick a phrase`, `👁 Watching their hands · ✓ when done`, `⏸ Paused`, `⚠ Offline — cards may be stale`.
- **Thread:** small column at the partner's side, 120 cm, 30° to the right, 14 cm wide. Chips like `You: My name is Rafi` · `Maya ✓`.
- **Their turn / Your turn toggle:** under the focus, 10 × 5 cm.
- **Settings:** text S/M/L · contrast Dim/Bright · card height Low/Mid · reduce motion (on by default).
- **Look ("Liquid Light"):** very low-luminance cool fill (5–10%), 1.5 mm luminous rim brighter at the top-left, layers 1–2 cm apart, cards unfold from a dot and fold back, a single highlight sweep on state change (~400 ms, off with reduce motion). Text #F5F7FA, rounded sans, cap height ≥ 1.2 cm at 55 cm and ≥ 2.5 cm at 120 cm. Wearer = mint #5EF2D6 with 🎙, partner = amber #FFC46B with 👁. Colour is never the only cue.

## Hands and input
- Pinch only, on big targets (≥ 6 × 6 cm at 55 cm): **Start**, **I agree**, quick-phrase chips, **Say: My name is Rafi**, **Got it**, **Their turn / Your turn**, **Partner signs**, **Ask to repeat**, **⌫ delete**, **␣ space**, **✓ Confirm**, **Sign it back**, **Stop & clear**, settings toggles.
- Targets are big and highlight when aimed at.
- Voice: off in this build (no sign-in). Every voice action has a button: the quick-phrase chips and the "Say: My name is Rafi" demo button. Critical actions (start, consent, switch turn, confirm, clear, pause, stop) are pinch-only, and voice can never trigger them.
- Turn-taking: after Confirm the turn returns to the wearer automatically. The toggle switches it by hand.

## When things show
- **Start button:** shows at rest. Hides once the consent card opens.
- **Consent card:** shows after Start. Hides after **I agree**. Nothing listens or watches before that.
- **Quick-phrase chips:** show on your turn. Hide while the glyph tiles / Ghost Hands are playing.
- **Sign card:** unfolds from a dot when a phrase resolves. Folds back to a dot when the turn changes.
- **Sign path:** plays when a card appears, loops twice, rests as a faint trail until **Got it** or the turn changes.
- **Letter strip and letter controls (⌫ ␣ ✓):** only on their turn.
- **Ask to repeat:** only beside an unclear tile.
- **Name chip / thread:** stays for the session. Everything is wiped on **Stop & clear**.
- **Now pill:** always attached to whatever is in focus.
- If something needs attention out of view: **spatial earcons** from where the thing is. Letter landed = soft tick from the partner; unclear = gentle two-note down; confirmed = warm chime; card ready = light whoosh at your hands. They let the wearer keep eye contact, which matters in Deaf culture.

## Done criteria
Each one can be checked in Lens Studio's preview.
1. Pinching **Start** shows the consent card. Nothing listens or watches until I pinch **I agree**.
2. Pinching the **Thank you** chip shows a sign card at hand height (gloss + five chips, badged DEMO and UNREVIEWED), and a glowing path runs from my chin to the partner. When I walk sideways, the path still ends at the partner.
3. Pinching **Partner signs** makes M, A, Y, A rise one by one under the partner's chin. One shows **"? Unclear — please repeat"** until I pinch **Ask to repeat**.
4. Pinching **Confirm** fuses the letters into a **MAYA** chip in the thread, and the turn comes back to me. Pinching **Sign it back** shows the M‑A‑Y‑A glyph tiles.
5. Pinching **Stop** clears every card, letter and chip.

## Out of scope
- Real recognition of the partner's fingerspelling (camera + model). The Scripted Partner stands in.
- Speech recognition (ASR) and the Remote Service Gateway model. Lens Studio is not signed in by choice. The ASR hook stays.
- AI-generated meshes, images and sounds. Use primitives, line-art glyph tiles and offline `build-sfx` / `build-music` sounds.
- Any sign language other than ASL. The Lens is labelled ASL only.
- Full interpretation. Closer is an aid for short exchanges, not an interpreter, and says so.
- Recording, identification, face recognition, memory across sessions, and two-device shared Lenses.

## Risks and open questions
- **Full scope kept (learner's call).** Nothing from docs/EXPERIENCE.md is cut. The learner plans to finish in 3 days on top of earlier work (tested core, 62/62).
- **Reduce motion is on by default (learner's call).** With it on, letters fade in instead of rising and the highlight sweep is off. Use the settings toggle to show the motion in the demo video.
- **The reading half is simulated.** In the preview the partner's letters come from a scripted clip. Real recognition is feel unproven.
- **First-person Ghost Hands remove mirroring** is a design hypothesis, to be validated with Deaf signers.
- **Phrase cards are unreviewed** until a fluent Deaf ASL signer reviews them. They show as UNREVIEWED in DEMO mode only.
- **Thread sits at the edge of view** (30° to the side). Acceptable because it's secondary.
- Real hand tracking, comfort over time and sign-path aim with a real head pose are feel unproven without glasses.

## Project context for CLAD
- Use the tested core: run `cd core && npm run sync:lens` → `Assets/Scripts/CloserCore`. One `CloserController` component owns a `Conversation` and renders from `snapshot()`. The UI never decides what is final.
- Sign path geometry comes from `core/src/signPath.ts` (`buildSignPath(card.path, headPose, partnerHeadPos)`).
- Packages are the 4.0 **InteractionKit / UIKit / Motion** (not legacy `Spectacles*`).
- Placement, visuals and the full design are in `docs/EXPERIENCE.md` §3–5. Task list is in `ROADMAP.md` T3–T6.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
