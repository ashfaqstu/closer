# Closer: tiered build roadmap (3-day routine)

**Deadline:** Mon **7 Dec 2026, 5:00 PM ET** (22:00 UTC). Aim to submit on **6 Dec**.
**Checkpoint:** Live Project Review, **Thu 3 Dec, 12:00 PM ET** (17:00 UTC). Post a work-in-progress to Discord `#devpost-learn-feedback` before then.

Each tier has an **owner**, **tasks** and an **exit condition**. Don't start a tier until the previous tier's exit condition is met, except where marked *parallel*.
Owners: **You** = only you can do it (accounts, interview, recording). **Agent + CLAD** = your coding agent with CLAD and the Lens Studio MCP. **Done** = already in this repo.

| Tier | Layer | What | Owner | Day | Status |
|---|---|---|---|---|---|
| T0 | — | Setup and compliance | You | Day 1 AM | ☐ |
| **T1** | Interaction + processing core | Foundation: tested conversation brain, data, docs | Done | Day 1 | **✅ done** |
| T2 | All | Plan with `plan-lens` → approved brief | You | Day 1 | ☐ |
| T3 | Interaction | CLAD build pass 1: the basic flow, clickable end to end | Agent + CLAD | Day 1 PM | ☐ |
| T4 | Output A | Sign Card + Ghost Hands | Agent + CLAD | Day 2 AM | ☐ |
| T5 | Output B | Letter strip, unclear, confirm merge, Echo, thread, earcons | Agent + CLAD | Day 2 | ☐ |
| T6 | Processing | Core sync, ASR, scripted partner tray, optional RSG | Agent + CLAD | Day 2 PM | ☐ |
| T7 | Design QA | "Judge it" pass + Live Review feedback | You + Agent | Day 3 AM | ☐ |
| T8 | Evidence | LEAF table, sponsor ledger numbers, README | You + Agent | Day 3 | ☐ |
| T9 | Presentation | Video, Devpost text, repo share, submit | You | Day 3 PM | ☐ |
| T10 | Post-hackathon | Real-glasses path (camera, SnapML, hardware proof) | Later | — | ☐ |

---

## Day 1: foundation, plan, first clickable flow

### T0 · Setup and compliance — *You* (≈1.5 h)
- [ ] Install **Lens Studio 5.22+**. If CLAD sign-in fails on 5.24, use **5.23.2** instead.
- [ ] Create **SPECS → Base Template → File > Save As** into a temporary folder, then **move its contents into this repo's root**. The repo root must contain the `.esproj`. Commit it.
- [ ] Open the project in Lens Studio. In a terminal **at the repo root**, start your coding agent and approve the `lens-studio` MCP server (`/mcp` shows it connected).
- [ ] Install **CLAD** for your agent: https://developers.specs.com/docs/clad (`/plugin` lists it).
- [ ] At the repo root, run `npx skills add challengepost/learn-specs --all -y`.
- [ ] Run `cd core && npm install && npm run check`. Expect 53 tests passing.
- [ ] Join Discord `#specs-general`. Register for the Dec 3 Live Review.
- **Exit:** `.esproj` is at the repo root, MCP is connected, CLAD is listed, the skill pack is installed, and core tests are green.

### T1 · Foundation — **✅ done (1 Dec)**
- [x] `core/`: platform-agnostic TypeScript brain. Session and consent state, input policy (no voice for critical actions), deterministic phrase resolver with name handling and ambiguity, no-guess letter buffer (stability window, release for double letters, unclear, guidance), fingerspelling sequencer (J/Z motion, double-letter bounce), and the Conversation orchestrator emitting spec §06 result events and UI snapshots.
- [x] Seed **phrase bank**: 13 cards, all `unreviewed` until a Deaf ASL reviewer signs off.
- [x] **Scripted partner clips** for the preview stand-in: MAYA with an unclear letter, ANNA with a double letter, SAM starting too far away.
- [x] **53 unit tests**, typecheck clean, CI workflow.
- [x] `npm run sync:lens` copies the core into `Assets/Scripts/CloserCore`.
- [x] Docs: competition rules analysis, research, experience design, sponsor-tech ledger, plan-lens prep.

### T2 · Plan with `plan-lens` — *You* (≈30 min)
- [ ] Read [docs/PLAN_LENS_PREP.md](docs/PLAN_LENS_PREP.md) once.
- [ ] Say `plan-lens` and answer **in your own words**. Pick the one moment: introductions.
- [ ] Make the done criteria concrete and clickable (see the prep sheet).
- [ ] Approve the brief → `devpost/design-brief.md` with `status: approved`. Commit it.
- **Exit:** the brief is approved and committed.

### T3 · CLAD build pass 1: basic flow — *Agent + CLAD* (≈1–2 h)
- [ ] Clear the chat, then: *"Read devpost/design-brief.md and build it for SPECS. Follow the brief closely. Get the basic flow working first, then add detail. Write and run LEAF tests for each done criterion, and tell me which pass."*
- [ ] Ask CLAD to use the core: `cd core && npm run sync:lens`, with one `CloserController` component that owns a `Conversation` and renders from `snapshot()`.
- [ ] Get plain versions working: Start → consent → quick-phrase chip → card (text only) → Their turn → "Partner signs" (scripted) → letters → Confirm → Stop.
- [ ] Interaction-layer polish: big targets (≥ 6 cm at 55 cm), hover highlight, Their/Your turn toggle, Stop always one pinch away.
- **Exit:** the whole loop is clickable in Interactive Preview and the first LEAF tests run. Commit and **record a 30 s rough take** as a safety net.

---

## Day 2: the output layer (the "wow" that's also useful)

### T4 · Output A: Sign Card + **Sign Path to Partner** (chosen wow) + Ghost Hands — *Agent + CLAD*
- [ ] **Sign Path, must have:** start-point glow on the body, comet along `buildSignPath()` points, arc ending at the partner marker for directional cards, dashed aim line. Loop ×2, then rest. Rebuild the path when the head moves (`/specs-build-ui`, `/vfx-graph` for the comet trail).
- [ ] LEAF: pinch the "Thank you" chip → the path end lies within 5° of the direction to the partner marker.
- [ ] **Sign Card** per [EXPERIENCE.md §3①](docs/EXPERIENCE.md): English, GLOSS, five parameter chips with the **face/NMM chip**, DEMO/UNREVIEWED badges, and "reference clip pending review".
- [ ] **4a, must have:** handshape **glyph tiles** for fingerspelled names (line art, our own or CLAD-generated), stepping with `spell()` dwell times.
- [ ] **4b, stretch:** **3D Ghost Hands** at the wearer's hand position, first-person, translucent with a luminous rim. Bounce for double letters, trail for J/Z.
- [ ] Quick-phrase chips hide while the hands play and return afterwards.
- **Exit:** "My name is Rafi" (chip or demo utterance) shows the MY NAME card and plays R‑A‑F‑I.

### T5 · Output B: letters, confirm, Echo, thread — *Agent + CLAD*
- [ ] **Letter strip** under the partner marker (about 120 cm). Letters **rise from the hand** and settle. Each has a **confidence ring**.
- [ ] **Unclear tile** (dashed, "?") with "Unclear — please repeat". **Guidance line** for framing.
- [ ] Controls on their turn only: ⌫ · ␣ · **✓ Confirm**.
- [ ] Confirm → tiles **merge into a name chip** → dock to the **thread**. Turn auto-returns to the wearer.
- [ ] **Echo, "Sign it back"**: Ghost Hands or glyph tiles spell the confirmed word.
- [ ] **Earcons** (spatial): letter tick from the partner, unclear down-tone, confirm chime, card whoosh.
- [ ] **Now pill** on the focus: icon + state + next step.
- **Exit:** the MAYA clip produces unclear → repeat → MAYA → confirm → chip → Echo, all in preview.

### T6 · Processing integration — *Agent + CLAD* (parallel with T5)
- [ ] All state comes from `Conversation`. The UI never decides what is final.
- [ ] **ASR Module** adapter → `conversation.asr(text, isFinal)`, with a quick-phrase fallback if ASR doesn't run in preview.
- [ ] **Demo tray** (clearly labelled DEMO): "Partner signs MAYA / ANNA / SAM" and "Say: My name is Rafi". It feeds `observeLetter()` on a 12 fps timer from `scriptToObservations()`.
- [ ] **Liquid Light** material: rim-lit frames, no dark fills, layers 1–2 cm apart, one specular sweep on state change, reduce-motion toggle.
- [ ] *Optional:* **Remote Service Gateway** paraphrase → phrase ID (enum-constrained). Keep it only if it works in preview, and keep the deterministic path as the default.
- [ ] Post a 60 s WIP clip to Discord `#devpost-learn-feedback` with the tags **"Learn AR with SPECS"** and **"Will It Ship"** *before Dec 3, 12 PM ET*.
- **Exit:** every done criterion passes its LEAF test or is listed as untested with a reason.

---

## Day 3: judge it, prove it, ship it

### T7 · Design QA — *You + Agent*
- [ ] Attend the Live Review (Dec 3, 12 PM ET) and note every comment.
- [ ] Run the brief's **After the build** checklist: walk around (WASD/Q/E), check each element against the [placement table](docs/EXPERIENCE.md#5-placement-check-specs-comfort-numbers), make sure there's no dark UI and nothing at the edges, and that things show and then get out of the way.
- [ ] Fix with design notes ("move the strip 10 cm lower, make Confirm twice as big"). Re-run LEAF.
- [ ] Label everything as **logic proven** or **feel unproven**.
- **Exit:** a clean walk-around with no placement or readability issues, and LEAF green.

### T8 · Evidence — *You + Agent*
- [ ] Fill the **measured** numbers in [docs/SPONSOR_TECH.md](docs/SPONSOR_TECH.md): CLAD passes and time, MCP calls, LEAF counts, ASR final-to-card ms.
- [ ] README: LEAF pass table, "Built with Snap" section, screenshots of each output.
- [ ] Credits: any reviewer (with consent), and any assets with their licences.
- **Exit:** every claim in the README has a number or a screenshot behind it.

### T9 · Presentation and submission — *You*
**3-minute video (preview screen recording; no copyrighted music):**
| Time | Shot |
|---|---|
| 0:00–0:20 | The problem: most hearing people can't sign, and the first hello is where it breaks. *ASL only, an aid, not an interpreter.* |
| 0:20–0:35 | Start → consent card → "Nothing is recorded." |
| 0:35–1:05 | "My name is Rafi" → MY NAME card with face chip → Ghost Hands spell R‑A‑F‑I at hand height. |
| 1:05–1:45 | Their turn → the MAYA clip → letters rise beside the partner → **"Unclear — please repeat"** → fixed → ✓ Confirm → name chip. |
| 1:45–2:10 | **Sign it back**: Echo spells M‑A‑Y‑A. Thread shows Rafi ↔ Maya. |
| 2:10–2:35 | How it was built: plan-lens brief → CLAD + Lens Studio MCP → LEAF pass table → tested core. |
| 2:35–3:00 | Stop & clear. Honesty labels (DEMO / UNREVIEWED). What real glasses add next. |

- [ ] Upload to YouTube as **Public**.
- [ ] Devpost text: problem → who → the loop → how it was built (CLAD/MCP/LEAF with numbers) → limits → next steps.
- [ ] **Repo:** if private, invite **testing@devpost.com** and **jholmes@devpost.com** as collaborators. Make sure `devpost/` and the Lens project files are pushed.
- [ ] Disclose pre-existing code and assets (README).
- [ ] Submit by **6 Dec** and double-check the submission page.
- **Exit:** submitted, video public, repo shared.

---

## T10 · Post-hackathon: the real-glasses path (not in the competition scope)
- [ ] **Hardware gate** (spec §05): Camera Module on SPECS. Can the world camera see a partner's hand at 0.6, 1.0 and 1.5 m? Measure the hand's pixel size.
- [ ] Fingerspelling classifier: SnapML on-device (preferred for privacy), or the Python/MediaPipe backend from the spec. Both feed the same `LetterBuffer.push()`.
- [ ] Held-out signer evaluation: per-letter accuracy, confusion matrix, exact-word accuracy.
- [ ] Deaf reviewer session: approve cards and record reference clips. Flip `review.status` to `reviewed`.
- [ ] Optional: Snap Cloud phrase-bank sync with reviewer credit.
