# Preparing for the `plan-lens` interview

The `plan-lens` skill is **learner-led**. You answer in your own words and make the decisions. This page doesn't answer for you. It collects what the Closer spec and research already decided, so your answers are quick, specific and inside what preview can show. Read it once, then run `plan-lens` and talk.

> Tip from the skill: speech-to-text helps. Expect 6–8 questions over 20–30 minutes.

## Topics the interview will cover, and what you already know

**1. The idea.**
A two-way communication aid for a hearing SPECS wearer and a Deaf ASL signer. Scope is the first exchange: names and a handful of reviewed phrases.

**2. The spatial moment.** Pick *one*. The research points to:
- Introductions. You say your name, a sign card and Ghost Hands help you sign it. The partner fingerspells their name, letters appear beside them, you confirm and sign it back.
- Why glasses: you look at the partner, not a phone. Your **hands stay free to sign**. The hand guide sits where your own hands are.

**2b. Your chosen wow: Sign Path to Partner.** When a sign card appears, a glow marks where the sign starts on your body and a light arc traces the movement. For signs like THANK-YOU, the arc ends at your partner, because the sign is addressed to them. Mention it when the skill asks what you see at the best moment.

**3. Product or overlay.** It's an overlay that would recognise something real (the partner's fingerspelling). Preview can't recognise real things, so you'll be asked for a **stand-in**. Options you might describe:
- A simulated partner marker at about 1.2 m with a pinchable "Partner signs" button that plays a scripted name with one unclear letter, clearly labelled DEMO.
- Speech may not work in preview, so quick-phrase buttons do the same job.

**4. Where things live.** See [EXPERIENCE.md §5](EXPERIENCE.md#5-placement-check-specs-comfort-numbers): sign card about 55 cm at your hands and below eye level; letter strip about 120 cm under the partner's chin; status attached to whatever you're looking at.

**5. Hands.** Pinch only: Start, I agree, quick phrases, Their turn, ⌫, ✓ Confirm, Sign it back, Stop. No custom gestures, because preview can't show them.

**6. When things show.**
- Chips hide while the Ghost Hands play.
- The letter strip only appears on their turn.
- Cards fold back to a dot when the turn changes.
- Earcons point you to letters landing while your eyes stay up.

**7. Done criteria.** Each one must be checkable in preview by clicking. Draft ideas to put into *your* words:
- Pinching Start shows a consent card. Nothing listens or watches until I pinch "I agree".
- Pinching the "Thank you" chip shows a sign card at hand height with the gloss and five parameter chips, badged DEMO and UNREVIEWED.
- Pinching "Partner signs" plays MAYA. Letters appear one by one beside the partner. One shows "Unclear — please repeat" before it is fixed.
- Pinching Confirm turns the letters into a MAYA chip and hands the turn back to me. "Sign it back" plays M‑A‑Y‑A on the Ghost Hands.
- Pinching Stop clears every card, letter and chip.

**People and consent.** The skill will check this. Your answer: nothing is recorded or identified. Capture is session-only after a consent card, with a notice for the partner. In preview the partner is simulated.

## After the brief is approved

Add these build notes if the brief allows, or say them to CLAD after it reads the brief:
- *"Use the tested conversation core: run `cd core && npm run sync:lens`, then drive the UI from `Conversation` snapshots in `Assets/Scripts/CloserCore`."*
- *"Follow the Liquid Light look in docs/EXPERIENCE.md §4: luminous rims, no dark fills, layers 1–2 cm apart."*
