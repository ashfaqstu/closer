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

## Status

| Tier | What | Status |
|---|---|---|
| T1 | Tested conversation core, phrase bank, scripted partner clips, docs | ✅ **done** (53 tests passing) |
| T2–T9 | Plan with `plan-lens`, build with CLAD, output layer, QA, evidence, video | ☐ see [ROADMAP.md](ROADMAP.md) |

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

- In preview, partner recognition is **scripted** (DEMO). Live fingerspelling recognition on real SPECS is post-hackathon work (ROADMAP T10) and is **feel unproven**.
- Only static letters are recognised. J and Z (motion letters) are shown in spelling playback but not recognised.
- Phrase-card descriptions are drafts until review. Reference clips are pending.

## Disclosure

All code in `core/` was written during the submission period (from 1 Dec 2026). The specification in `docs/spec/` is the team's own planning document (30 Nov 2026). Third-party assets, if any, will be listed here with their licences.
