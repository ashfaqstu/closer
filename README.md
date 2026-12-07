# Closer

**A little closer to every conversation.**
A two-way communication Lens for **Snap Spectacles (SPECS)** that helps a hearing person and a Deaf ASL signer get through the first exchange: names and a few everyday phrases, with every uncertain letter shown as uncertain.

> Entry for **Learn AR with SPECS, Round 2** (Devpost × Snap). Built for the Lens Studio preview. ASL only. An assistive aid for short exchanges, **not an interpreter**.

---

## The problem

More than 90% of deaf children are born to hearing parents, and fewer than 1 in 4 of those families regularly signs at home. Most hearing people who meet a Deaf signer can't sign at all. Interpreters are scarce and booked for appointments. They aren't there for a hallway, a shop counter or a first hello. A phone app doesn't help much in that moment, because **signing takes both hands** and a phone takes one. Sources and more context are in [docs/RESEARCH.md](docs/RESEARCH.md).

## What Closer does: one loop, both directions

**The moment it's built for: two people introduce themselves.**

1. **You speak** ("Hi, my name is Rafi") or pinch a quick phrase. A **Sign Card** appears at your hands. It shows the gloss, five sign parameters including the **face marker** (in ASL, raised eyebrows can turn a statement into a question), and **Ghost Hands** that spell R‑A‑F‑I from your own point of view, where your hands are.
2. **Their turn.** Your partner fingerspells. Letters **rise from their hand** onto a strip under their chin. Each letter shows its confidence. If Closer isn't sure, it says **"Unclear — please repeat"** and never guesses.
3. **You confirm.** The letters fuse into a name chip. Only confirmed text is final.
4. **Sign it back.** *Echo* plays the confirmed name on the Ghost Hands so you can sign it back. Now both of you know you got it right.
5. **Stop & clear** is always one pinch away. Nothing is recorded, and stopping wipes everything.

Full design: [docs/EXPERIENCE.md](docs/EXPERIENCE.md).

## Why it's different

Sign-language AR projects already exist, and many claim full translation ([competitor table](docs/RESEARCH.md#3-direct-competitors-sign-language-on-spectacles)). Closer claims less and does one thing well:
- **A two-way loop with human confirmation.** No guessed letter becomes a word, and *Echo* closes the loop with the partner.
- **Reviewed phrase cards, not generated signs.** No AI writes a sign. An optional model may only pick an existing phrase ID.
- **Face markers on every card.** The part of ASL grammar that hearing learners most often miss.
- **Honesty badges everywhere**: `DEMO` / `LIVE`, and `UNREVIEWED` until a fluent Deaf signer approves a card.

## Architecture: three layers

```
 INTERACTION                         PROCESSING                              OUTPUT
 ───────────                         ──────────                              ──────
 Pinch (SIK) ── commands ──▶ ┌──────────────────────────────┐   snapshots ─▶ Sign Card + face chip
 ASR Module ─── text ──────▶ │ Conversation  (core/src)      │              Ghost Hands (first-person)
 Quick-phrase chips ───────▶ │  consent · turns · capture    │   results ──▶ Letter strip + confidence
 Partner frames ──────────▶ │  PhraseResolver (no inventing)│              "Unclear — please repeat"
   preview: Scripted Partner │  LetterBuffer   (no guessing) │   effects ──▶ Name chip · Echo · Thread
   glasses: Camera Module    │  spell()        (J/Z, doubles)│              Now pill · spatial earcons
                             └──────────────────────────────┘
```

- `core/` is plain TypeScript with no DOM, Node or Lens globals. It is unit-tested on a laptop and copied into the Lens (`npm run sync:lens` → `Assets/Scripts/CloserCore`).
- Preview has no camera vision, so a **Scripted Partner** (badged DEMO) feeds labelled clips into the **real** letter logic. The stability rules, unclear state, confirmation and Echo all run for real. Only the frame source is scripted.

## Status (7 Dec 2026)

> **Working on the code?** Read [HANDOVER.md](HANDOVER.md): setup, code map and the remaining work list.

Two builds of the same tested core:

| Build | Where it runs | Partner letters | Speech | Tests |
|---|---|---|---|---|
| **Closer Live** (`Assets/Scripts/SignCheck/`) | Lens Studio preview with a **webcam** (laptop, or a phone worn on the forehead via DroidCam) | **Live**: 3D hand tracking → handshape rules → no-guess letter buffer. 11 letters: A B F I L M R U V W Y | AsrModule on your turn; phrase buttons when it can't run | LEAF L1–L3 pass (7 Dec), core 94/94 |
| Closer for Specs (`Assets/Scripts/Closer/`) | SPECS Interactive preview | Scripted (badged DEMO) | Phrase chips + `asr()` hook | LEAF C1–C5 passed (2 Dec) |

### Try Closer Live

1. Lens Studio: Preview → phone device, input **Webcam**. Scene objects: `SignCheck` on; `Closer` and `InteractionKit` off (they are the Specs build).
2. Optional: sign in to Lens Studio (top right) so speech works. Without sign-in the HUD says "Speech unavailable" and the phrase buttons do the same job.
3. Raise a hand. A ring follows your pinch point. **Pinch on a button, or hold the ring on it for a second.** Buttons sit at the top of the view.
4. **Start → I agree** (nothing is recorded or sent).
5. **Your turn:** say "My name is Rafi" (or pinch the button). The card shows what you said, the ASL gloss, the five sign parts and the R‑A‑F‑I handshape pictures. **Practise RAFI** checks your own hand letter by letter.
6. **Their turn ▶:** your partner fingerspells toward the camera. Letters appear only when held steady; otherwise "Unclear — please repeat". Use ⌫ Delete / Space / Clear, then **✓ Confirm**.
7. Back on your turn: **Sign MAYA back** coaches you through their name. **Pin**, **Repeat**, **Pause** and **Stop** (clears everything) are always on the top row.

## Repo layout

```
README.md              you are here
ROADMAP.md             tiered 3-day plan with exit criteria
core/                  conversation brain (TypeScript) + Vitest tests
  src/                 types, controls, phrases, letterBuffer, fingerspell, scriptedPartner, conversation
  src/data/            phrase bank (all unreviewed) and scripted partner clips
docs/
  COMPETITION.md       rules analysis and submission checklist
  EXPERIENCE.md        flow, three layers, Liquid Light visual language, placement table
  RESEARCH.md          evidence of need, winning-project patterns, competitors
  SPONSOR_TECH.md      every Snap technology used and its measured impact
  PLAN_LENS_PREP.md    notes for the plan-lens interview
  spec/                product and technical specification v1.0
devpost/               design brief written by plan-lens (added in Tier 2)
<Lens Studio project>  .esproj, Assets/ … (added in Tier 0, at the repo root)
```

## Run the core tests

```bash
cd core
npm install
npm run check        # typecheck + 53 tests
```

## Build the Lens (competition workflow)

1. Lens Studio 5.22+ → **SPECS → Base Template** → save into this repo's root.
2. With Lens Studio open, start your coding agent at the repo root, connect the `lens-studio` MCP and install CLAD (https://developers.specs.com/docs/clad).
3. `npx skills add challengepost/learn-specs --all -y`, then run **`plan-lens`** → `devpost/design-brief.md`.
4. In a fresh chat, ask CLAD to build from the brief and write LEAF tests for each done criterion.
5. `cd core && npm run sync:lens` to bring the tested core into the Lens.

## Built with Snap

Planned with the Devpost Learn **`plan-lens`** skill, built through **CLAD** and the **Lens Studio MCP**, tested with **LEAF**, and running on **Spectacles Interaction Kit**, **UI Kit**, the **ASR Module** and **spatial audio** in **Lens Studio Interactive Preview**. Measured impact for each tool is recorded in [docs/SPONSOR_TECH.md](docs/SPONSOR_TECH.md) and filled in during the build.

## Privacy and respect

- Capture starts only after a consent card. The mic is on only on your turn, and the camera only on theirs.
- No recording, no face recognition, no identification, no history. Stop wipes the session.
- ASL only. It is not BSL, BdSL or a "universal sign language".
- Every phrase card stays `UNREVIEWED` until a fluent Deaf ASL signer approves it.
- Not for medical, legal or emergency interpretation.

## Limits (stated plainly)

- Live partner recognition runs on a **phone/laptop camera in Lens Studio**, not yet on SPECS (it needs the Specs camera plus a hand model; ROADMAP T10). In the Specs build it is **scripted** (DEMO).
- Live letters: 11 static handshapes (A B F I L M R U V W Y), rule-based on 3D hand tracking, tuned on one signer. Not yet measured on other signers.
- Speech needs internet and Lens Studio sign-in (AsrModule). Without it, phrase buttons replace speech.
- J and Z (motion letters) are shown in spelling playback but not recognised.
- Phrase-card descriptions are drafts until review. Reference clips are pending.
- Whole-word signs beyond the phrase bank come from ASL-LEX 2.0 coding (hand shape, location, movement). The wording is generated from that coding and badged DICTIONARY DRAFT; palm and face aren't in the data.

## Disclosure

All code in `core/` was written during the submission period (from 1 Dec 2026). The specification in `docs/spec/` is the team's own planning document (30 Nov 2026). Third-party data:

- **ASL-LEX 2.0**: Sehyr, Z. S., Caselli, N., Cohen-Goldberg, A. M., & Emmorey, K. (2021). *The ASL-LEX 2.0 Project: A database of lexical and phonological properties for 2,723 signs in American Sign Language.* Journal of Deaf Studies and Deaf Education, 26(2), 263–277. Data: https://osf.io/zpha4/, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Closer uses the hand shape, location, movement, sign type and frequency fields (`core/src/data/aslLex.ts`, generated by `tools/dictionary/build_dictionary.py`) and writes its own plain-language descriptions from them.
