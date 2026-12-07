# Closer: handover (7 Dec 2026)

You're taking Closer over from here. Read this file top to bottom once; it's everything you need.
Product pitch: [README.md](README.md). Session notes: [CONTINUE.md](CONTINUE.md). UI research and review: [docs/ui/](docs/ui/).

**Your three jobs, in order:**
1. **Connect the Specs account** and get real speech and the device working (§5 A).
2. **Redesign the turn-taking** so the Deaf partner can take part (§5 B). This is the biggest open problem.
3. **Fix the remaining UI issues** (§5 C).

---

## 0. Where things stand

**Works and is tested in Lens Studio (webcam preview):**
- **Start and consent** → **your turn:**
  - You speak; a live caption shows **Heard · is this right?**
  - You hold **✓ Sign it**; nothing is registered until you confirm.
- **Signs for any word:**
  - 13 reviewed-style phrases in the bank;
  - about 2,290 whole-word signs from the ASL-LEX 2.0 dictionary (CC BY 4.0), reached through word forms and synonyms;
  - fingerspelling for everything else.

  A sentence plays as a queue (LIKE, then COFFEE).
- **Sign guide:**
  - the step pane at the bottom shows the picture or outline and what to do;
  - the target hand shape is drawn **on your own hand**, and your fingers turn green or amber;
  - one sentence names the fix, next to a match meter.
- **Their turn:** the partner fingerspells to the camera. Letters only appear when held steady (no guessing), and "?" means unclear. The wearer can Confirm, Delete letter or hand back with Your turn. Then **Sign MAYA back** coaches the wearer.
- **Controls:** no pinch. Point your index finger at a button and hold about 0.75 s. Each screen has 2–3 main buttons plus **More ⋯**. Voice commands: "next", "done", "finish", "your turn", "sign it", "say again".
- **Tests:** core 112/112 (`cd core && npm run check`); LEAF `l1-live-session`, `l2-live-letters` and `l3-practice` pass.

**Not done or not verified:**
- **Real Specs speech (AsrModule)** needs the Snap account sign-in. Until then we use a laptop speech bridge (§1 step 5).
- **Nothing has run on the glasses yet.**
- **Partner letters on the glasses** most likely won't work as-is (§5 A4).
- **The Deaf partner can't see what Closer read** (§5 B).
- **The guide hand on a real hand** has only been checked in maths and in the preview without a hand; it needs a real webcam check (§5 C1).

---

## 1. Get it running (about 15 minutes)

1. **Clone** `https://github.com/ashfaqstu/closer` and open `closer.esproj` in **Lens Studio 5.25**.
   - Plain Git is enough: **the repo does not use Git LFS** (it was removed on 7 Dec). Keep the last lines of `.gitattributes` that say so. They stop Lens Studio's generated LFS rules from coming back.
   - If you cloned before 7 Dec, **delete that copy and clone again**: the history was rewritten when LFS was removed.
2. **Project Settings → Experimental APIs: ON** (already saved in the project). Needed only for the laptop speech bridge (`http://localhost`).
3. **Scene:** `SignCheck` on; `Closer` and `InteractionKit` off (they are the older Specs build, §8).
4. **Preview:** device SPECS 27 (or a phone device), input **Webcam**.
   - With SPECS 27, the Lens only draws a middle strip about 0.87 wide/high. That's expected.
   - `InteractionKit … 'startPoint' of undefined` spam in the log is noise from the disabled Interaction Kit (§5 C6).
5. **Laptop speech** (only until AsrModule works):
   - Double-click `tools/local-speech/start-local-speech.cmd`. A window prints `heard: …` for every phrase.
   - Close the window to stop it.
6. **Core tests:** `cd core && npm install && npm run check`.
7. **LEAF tests:**
   - Open the LEAF panel, keep Preview 1 running, and run L1, L2, L3.
   - The first run after a recompile sometimes says "timed out"; run it again.
8. **Screenshots of any screen without a webcam:**
   - Set the **`devScreen`** input on the SignCheck script (Inspector) to one of `idle`, `consent`, `listen`, `menu`, `heard`, `sentence`, `outline`, `name`, `ghost`, `practice`, `them`, `unclear`, `confirmed`.
   - Capture the screen.
   - **Set it back to empty before saving.**

## 2. How it works (for the wearer)

- **Top:**
  - a chip with **YOUR TURN** (mint) or **THEIR TURN** (amber) and a status line;
  - the conversation on the left;
  - what to do next on the right.
- **Middle:** only the hand guide.
- **Bottom:** the main buttons, then the step pane, voice caption or partner letters.
- **A turn:**
  1. Start → I agree.
  2. Speak → hold ✓ Sign it.
  3. Follow the steps (say "next" to skip).
  4. Say "finish" (or hold Their turn).
  5. The partner fingerspells → hold Confirm.
  6. Sign their name back.

## 3. Where things live

| Path | What |
|---|---|
| `core/src/` | The conversation brain: plain TypeScript, unit-tested. **Edit here, then `npm run sync:lens`**, which copies it to `Assets/Scripts/CloserCore/`. Never edit the copy. |
| `core/src/conversation.ts` | State machine: phases, **turns** (wearer / partner), modes, commands, thread, `signWord` / `fingerspellWord` |
| `core/src/phrases.ts` | Resolver: **phrase bank → word forms / synonyms (`wordForms.ts`) → ASL-LEX (`dictionary.ts`, data `data/aslLex.ts`) → fingerspell**; `contentWords` for sentences |
| `core/src/handshape.ts` | Letter rules A–Z, `checkLetter` (per-finger checks plus fix text), partner reading (11 letters) |
| `core/src/letterBuffer.ts`, `liveLetters.ts` | No-guess buffer for the partner's letters |
| `Assets/Scripts/SignCheck/SignCheckController.ts` | **The Lens:** HUD, turn chip, point-and-hold dock + More sheet (`DOCK`, `updateDock`, `renderDock`), speech (laptop bridge + AsrModule, Heard → confirm), sentence queue (`syncPlan`), step pane (`renderStep`), hand guide (`updateGhost`) |
| `Assets/Scripts/SignCheck/GhostHand.ts` | Hand poses for letters and every ASL-LEX hand shape, `anchorPose` (lays the pose on your hand), `shapeChecks`, `HandView` (draws a hand) |
| `Assets/Scripts/SignCheck/Glass.ts`, `Assets/Scripts/Closer/Look.ts` | Panel look, colours, labels, text scale |
| `Assets/Tests/Leaf/` | LEAF scenarios (L1–L3 = this build) |
| `tools/local-speech/` | Laptop speech bridge (testing only) |
| `tools/dictionary/build_dictionary.py` | Regenerates the ASL-LEX data |
| `docs/ui/` | UI sheet, scored review against the spec, UX research |
| `docs/BUILD_STORY.md` | Log of each Snap tool used (Devpost wants it) |

## 4. Rules we keep

- **No guessing.** Partner letters only go through `LetterBuffer`. Signs come from the bank or ASL-LEX, badged as drafts until a Deaf signer reviews them. No AI invents a sign.
- Speech registers only after the wearer confirms.
- Nothing is recorded. Stop clears everything.
- **No pinch and no knob**: the user rejected both. New controls go in the dock (`DOCK` per screen) or under More.
- Keep the middle of the view clear.
- Log Snap tool use in `docs/BUILD_STORY.md`. `devScreen` and `DEV_SHOW` stay empty in commits. Never touch `Cache/`.

---

## 5. Work list

### A. Specs account and the device (do this first)

The Lens has two speech paths, chosen by the **`useLaptopSpeech`** input on the SignCheck script:
- **on:** laptop bridge, for testing;
- **off:** **AsrModule**, the real Specs speech.

AsrModule only works when Lens Studio is signed in to a Snap account and online. Otherwise you get `speech error 2` (Unauthenticated), and the chip says "Speech unavailable".

- [ ] **A1. Sign in** (top right of Lens Studio) with the team Snap account, a developer account with Specs access. Pair the Specs. *Done when:* the account shows in Lens Studio and the device pairs.
- [ ] **A2. AsrModule in the preview.**
  - Set `useLaptopSpeech` off, then Start → I agree → speak.
  - The log should show `[Closer] speech: listening`, then `heard (final)`, and **Heard → ✓ Sign it** works.
  - If phrases get cut off, tune `silenceUntilTerminationMs` (1200 now).
- [ ] **A3. On the glasses.**
  - Push to Specs and check: mic permission; speech in a noisy room; the voice commands; that point-and-hold works with real hand tracking.
  - Check `DWELL_S`: 0.75 s may feel slow or fast.
  - Snap's standard on device is **poke** (index-finger press). If it feels better, add poke as a second way to press the same buttons.
- [ ] **A4. Partner letters on the glasses.**
  - In the webcam preview, 3D hand tracking sees any hand. On Specs, hand tracking is built for the **wearer's own** hands, so it most likely won't read the partner's hand.
  - Check this first. If it doesn't work, the path is CameraModule frames plus a hand-landmark model (ROADMAP T10), which is a bigger job.
  - For the demo, partner reading can stay on the webcam preview, labelled as such.
- [ ] **A5. Before publishing.**
  - Experimental APIs **off**.
  - `useLaptopSpeech` **off**.
  - Nothing calls `localhost`.
  - `devScreen` empty.

  *Done when:* Lens Studio's publish check passes.

### B. Turn-taking (the big open problem)

**The problem:** only the wearer sees the HUD. The Deaf partner can't see which letters Closer read, so they can't fix a wrong letter, confirm their word, or say "I'm done". Today the wearer does all of that for them, which is unclear for both people.

Rules: turn logic goes in `core/src/conversation.ts` (with a Vitest test per rule); Lens side in `voiceCommand`, `heardFinal`, `contextAction` and the `DOCK` map.

Options, cheapest first. **The recommendation is B1 + B2 for the demo, B3 later.**

- [ ] **B1. Read it back to them (uses what exists).**
  - After the partner spells, the wearer shows the word back by fingerspelling it ("Sign MAYA back" already coaches this).
  - Make that the default next step, with a clear prompt to the wearer: "Show them M-A-Y-A, then watch for a nod."
  - Add an easy **"Not right, again"** button that clears the letters and returns to their turn.

  *Done when:* a wrong read can be caught and redone in under 10 s without menus.
- [ ] **B2. Partner gestures the camera can see** (webcam now, A4 on device). The partner's hand is already tracked on their turn (`handFeatures`), so add:
  - **open palm held about 1 s** → "I'm done" (confirm the word and hand the turn back);
  - **thumbs-up** → confirm;
  - **a side-to-side wave** → delete the last letter.

  Tell the partner the three gestures on the consent screen. Keep them out of the letter stream: a gesture must not also be read as a letter.

  *Done when:* the partner can finish, confirm and correct without the wearer touching anything.
- [ ] **B3. A partner-facing screen** (later). A phone or tablet on the table (or a second Specs) shows the partner the letters Closer reads, live, with big Confirm / Delete buttons. On Snap this could be a Connected Lens session, or a small web page fed by the Lens. It's the most complete fix but the most work.
- [ ] **B4. Smoother hand-over.**
  - When the wearer stops talking and a hand appears facing them, offer **Their turn?** as the main button.
  - When the partner's word is confirmed, switch back automatically (already the case).
  - Decide what "finish" does mid-sign (ask first?). Add timeouts: ~30 s with nothing → a gentle prompt.

  *Done when:* every transition has a test.
- [ ] **B5. Thread.** Check the conversation list (top left) stays right across many turns, along with pin and repeat. Extend LEAF L1 with a 3-turn exchange.

### C. UI

Start from [docs/ui/UI_REVIEW.md](docs/ui/UI_REVIEW.md) (scored per spec area, with an update after the redesign) and [docs/ui/UX_RESEARCH.md](docs/ui/UX_RESEARCH.md).

- [ ] **C1. Guide hand on a real hand.** On the webcam, check that the outline sits on your hand, follows it, and is mirrored correctly for the left hand. Tune the thickness and fade in `updateGhost`.
- [ ] **C2. Point-and-hold.** Check that no button fires by accident while signing. If one does, raise `DWELL_S`, or only count dwell when the hand is still. Check the More sheet closes on its own (`MENU_IDLE_S`).
- [ ] **C3. Dictionary badge in the step pane** ("DRAFT · ASL-LEX"); it currently only shows in the hidden help pane.
- [ ] **C4. Missing glyphs:** check every symbol (✓ ⋯ ● ○ ← → …) renders on device; swap any blank ones for text.
- [ ] **C5. Spec settings not built yet:** Contrast Dark / Light, Card position Low / Mid (put them under More). Make sure Text S / M / L still fits the step pane at L.
- [ ] **C6. Log noise:** stop the Interaction Kit `startPoint` errors in webcam mode.
- [ ] **C7. On your turn with nothing to sign,** the main button is "Nice to meet you" (a phrase shortcut), which reads oddly. Consider a phrase picker or a "Phrases" button instead.

### D. Sign dictionary (mostly done; later)

- [ ] **D1. Deaf review** of the phrase bank and the most-used ASL-LEX cards; mark reviewed ones `review.status: 'reviewed'`. Dictionary wording lives in the label tables in `core/src/dictionary.ts`.
- [ ] **D2. Reference media:** ASL-LEX videos at https://osf.io/pa92y/ would fill in palm and face. Check the licence first.

### E. Finish

- [ ] **E1.** Full loop on Specs (A3), with all tests green.
- [ ] **E2.** Demo video under 3 minutes:
  1. start + consent;
  2. speak → Heard → ✓ Sign it;
  3. the guide on your hand;
  4. finish → partner spells MAYA (one unclear letter) → confirm;
  5. sign it back;
  6. Stop.

  Upload it as a public YouTube video.
- [ ] **E3.** README: update the Status and Limits sections and add screenshots from `docs/ui/`.
- [ ] **E4.** Devpost: description from the README. Make the repo public or invite the judges (`docs/COMPETITION.md`), then submit.

---

## 6. Known limits

- **Partner reading:** 11 letters (A B F I L M R U V W Y). The rest look too alike to a camera. On the glasses, see A4.
- **The wearer is coached on all 26 letters.** J and Z show a motion arrow, but the motion isn't checked.
- **Whole signs:** 13 bank phrases plus about 2,290 ASL-LEX signs. The wording is generated from the research coding and is a draft until a Deaf signer reviews it; palm and face aren't coded.
- **The laptop speech bridge** is for testing only.

## 7. Debugging

- **Logs:** `%LOCALAPPDATA%/Snap/Lens Studio/logs/LensStudioLog-*.txt`. Useful prefixes:
  - `[Closer] heard (laptop): final "…", live "…"`, `heard, waiting for confirm`, `confirmed (…)`;
  - `[SignCheck] pointing at …`, `held → …` (button presses);
  - `[SignCheck] sentence → …`, `guide: …`, `see: …` (what the hand looks like);
  - `error in update (kept running)`: a caught bug, so look here first.
- **Laptop speech:** open `http://localhost:8765/speech` in a browser; `seq` goes up for each phrase.

## 8. The older Specs build

`Assets/Scripts/Closer/` is the first build (scripted partner, LEAF C1–C6). It shares `core/`. To run it, enable the `Closer` and `InteractionKit` roots, disable `SignCheck`, and set the preview to SPECS Interactive. **Closer Live (`SignCheck`) is the build we ship.**
