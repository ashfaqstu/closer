# Closer: handover and work list

Read this first if you're joining the project. It covers how to run Closer, where things live, and the remaining work with owners.
For the product pitch, see [README.md](README.md). For the latest session notes, see [CONTINUE.md](CONTINUE.md).

**Owners**
- **Teammate:** UI polish, turn-taking, Snap account / Specs voice (ASR).
- **Ashfaq:** sign dictionary, layers 2 and 3.
- **Both:** device test, demo video, submission.

---

## 1. Get it running (about 15 minutes)

1. **Clone** `https://github.com/ashfaqstu/closer` and open `closer.esproj` in **Lens Studio 5.25**.
2. **Project Settings → Experimental APIs: ON.** The Lens polls a laptop speech server at `http://localhost`, and Lens Studio blocks plain `http://` without this setting. If it's off, the HUD says so in the top-left status line.
3. **Scene:** `SignCheck` on. `Closer` and `InteractionKit` off; those are the older Specs build, see §6.
4. **Preview:** device **SPECS 27** (or a phone device), input **Webcam**.
   - With SPECS 27 + webcam, the Lens only draws and tracks a narrow middle strip, about 0.87 wide/high. That's expected.
   - The log fills with `InteractionKit … 'startPoint' of undefined`. That's noise from the disabled Interaction Kit, not our code.
5. **Laptop speech** (until Snap sign-in works, see work list C):
   - Double-click `tools/local-speech/start-local-speech.cmd`. A console window opens and prints `heard: …` for every phrase.
   - Close that window to stop it.
   - It uses Windows' offline recognizer on the default mic and serves `http://localhost:8765/speech`.
6. **Core tests:** `cd core && npm install && npm run check`. That runs typecheck plus Vitest; 97/97 pass.
7. **Lens tests (LEAF):**
   - Open the LEAF panel and make sure Preview 1 is running (not paused).
   - Run `l1-live-session`, `l2-live-letters`, `l3-practice`. All pass as of 7 Dec.
   - The first run after a recompile sometimes reports "timed out". Run it again.

### Try it by hand

Raise a hand. A ring follows your index fingertip. **Point at a button and hold** (index finger straight, about 0.75 s, a fill runs across it). No pinching. The main buttons sit along the bottom; everything else is under **More ⋯**. Research behind the design: [docs/ui/UX_RESEARCH.md](docs/ui/UX_RESEARCH.md).

1. **Start** → **I agree**. The camera and mic only start after this.
2. **Your turn:** say something ("my name is Rafi").
   - It appears live in the caption, then as **HEARD · is this right?**
   - Hold **✓ Sign it** or say "sign it" to register it. Hold **Say again** or say "say again" to drop it.
   - Nothing is registered until you confirm.
3. The **step pane** at the bottom teaches it one step at a time:
   - Left: the picture of the current step.
   - Right: step n of m, what to do, and a **live line**: calibrate %, "Move left / closer", the checker's fix, or "✓ hold it".
   - The **target hand shape is drawn on your own hand** (it follows your wrist and size). Your fingers turn green when right and amber when wrong, and the pane names the one fix ("Fold your ring finger down") with a match meter. No calibration.
   - Say "next" to skip a step.
4. Say **"finish"** (or hold **Their turn**) to hand over.
   - Your partner fingerspells toward the camera. Letters appear only when held steady; otherwise "Unclear".
   - Confirm with ✓, then **Sign MAYA back** coaches you through their name.

### Screenshots without a webcam

`DEV_SHOW` near the top of `SignCheckController.ts` jumps straight to a screen in the hidden preview:

`consent`, `listen`, `heard`, `you`, `name`, `letters`, `ghost`, `practice`, `unclear`, `them` (anything else = after confirm)

Set it, recompile, capture, then **set it back to `""` before committing**.

---

## 2. Where things live

| Path | What |
|---|---|
| `core/src/` | The conversation brain, plain TypeScript, unit-tested. **Edit here, then run `npm run sync:lens`**, which copies it to `Assets/Scripts/CloserCore/`. Never edit the copy. |
| `core/src/conversation.ts` | State machine: phases (idle / consent / active / paused / stopped), **turns** (wearer / partner), mode (`speech_to_sign` / `fingerspelling_to_text`), commands, thread |
| `core/src/phrases.ts` + `data/phraseBank.ts` | Speech → sign card resolver (exact, aliases, ambiguous, unmatched → fingerspell candidates). **The dictionary work goes here.** |
| `core/src/handshape.ts` | Letter rules A–Z (`HANDSHAPE_RULES`, `checkLetter`, `recognizeLetter`); partner reading is limited to `SUPPORTED_HANDSHAPES` (11 letters) |
| `core/src/letterBuffer.ts`, `liveLetters.ts` | No-guess letter buffer for the partner's fingerspelling |
| `Assets/Scripts/SignCheck/SignCheckController.ts` | **The Lens** (~2,400 lines): HUD build, render, pinch / Options menu, speech (laptop bridge + AsrModule), heard → confirm, step pane, coach, ghost-hand calibration |
| `Assets/Scripts/SignCheck/GhostHand.ts` | Wireframe target hand built from the letter rules, plus your fingertip dots |
| `Assets/Scripts/SignCheck/Glass.ts`, `Assets/Scripts/Closer/Look.ts` | Frosted panel helper; colours, labels, text scale |
| `Assets/SignCheck/Handshapes/` | 26 letter pictures (SVG sources in `HandshapeSvg/`, generator `tools/handshapes/make_svgs.py`) |
| `Assets/Tests/Leaf/` | LEAF scenarios. `LiveLeaf.ts` = helpers (it sets a test calibration); L1–L3 = Closer Live; C1–C6 = old Specs build |
| `tools/local-speech/` | Laptop speech bridge (testing only, not for the published Lens) |
| `docs/BUILD_STORY.md` | Log of every Snap tool used, with real numbers (Devpost wants this) |

**Rules we keep:**
- **No guessing.** Partner letters only go through `LetterBuffer`. Sign cards only come from reviewed data (or are clearly badged as unreviewed). No AI invents a sign.
- Speech is registered only after the wearer confirms.
- Nothing is recorded. Stop clears everything.
- Log each Snap tool use in `docs/BUILD_STORY.md`.
- Don't commit `DEV_SHOW` set to anything other than `""`.
- Never touch `Cache/`.

---

## 3. Work list

Each item has a done-when check. Tick them off in this file as you go.

### A. UI (teammate)

**Start with [docs/ui/UI_REVIEW.md](docs/ui/UI_REVIEW.md)**: a scored review of every screen against the spec, with the screen sheet [docs/ui/closer-ui-sheet.png](docs/ui/closer-ui-sheet.png). The `devScreen` input on the SignCheck script opens any screen for screenshots.

- [ ] **A1. Text under the glass highlight.** The top highlight of each glass panel overlaps the first text line (the `StepPanel` step line, the `VoicePanel` tag). Fix in `Glass.ts`: shorten or soften the highlight, or move it up. *Done when:* the `ghost` and `heard` DEV_SHOW captures read cleanly.
- [ ] **A2. Small text.** The status, conversation and hint texts (cap 0.30–0.34) are hard to read on the device. Raise the minimum to about 0.38 without overlapping. *Done when:* everything is readable on Specs at arm's length, and Options → Text S/M/L still fits.
- [ ] **A3. Missing glyphs.** The font has no ✗ (removed from "Say again"). Check every symbol we use (▲ ▼ ✓ ● ○ ← → ↑ ↓ ⌫ « » …) and swap the missing ones for text or icons. *Done when:* no blank boxes on any screen.
- [ ] **A4. Step pane at large text size.** At Text L, `StepDo` (2 lines) and `StepLive` can overflow. *Done when:* the longest rule text (letter E or X) fits at L.
- [ ] **A5. Their-turn screen.** Partner letters show in the pop-up (`SpellPanel`, tiles). Give it the same clear treatment as the step pane: big letters, an obvious unclear "?" tile, ✓ Confirm reachable by pinch. *Done when:* a first-time user can confirm MAYA without help.
- [ ] **A6. Turn banner.** Whose turn it is only shows in the small top-left status. Add a clear YOUR TURN / THEIR TURN indicator, with colour, at the top. *Done when:* someone watching the video can always tell whose turn it is.
- [ ] **A7. Heard state layout.** While "Heard" waits, the "▲ Show how" button is still visible under the voice panel. Hide it or move it. Make sure **✓ Sign it** is easy to pinch (it's the main action). *Done when:* pinch success is at least 9/10 on the webcam.
- [ ] **A8. Ghost hand on a real hand.** Check that the wireframe size and position match your hand after calibration, mirrored for the left hand. Tune `GHOST_DEFAULT` and the move thresholds (`±0.6` palm, `1.18 / 0.85` distance) in `updateGhost`. *Done when:* following the hints puts your hand inside the outline.
- [ ] **A9. Log noise.** Interaction Kit throws `startPoint` errors every frame in webcam mode. Find out why (the IK root is disabled but its scripts still run?) and stop it. *Done when:* a 10-second run shows no repeating errors.

### B. Turns (teammate)

Turn logic lives in `core/src/conversation.ts`. The Lens side is `voiceCommand`, `heardFinal` and `contextAction` in the controller. Add a Vitest test for every rule you change.

- [ ] **B1. Hand back from the partner.** Today the turn comes back to the wearer only when the wearer confirms the partner's word (✓) or uses Options → Your turn. The Deaf partner has no way to say "done". Pick one:
  - the partner holds an open palm still for about 1 s (we already detect an open hand for calibration);
  - a "your turn" button on the wearer's side that is easy to reach.

  *Done when:* the partner can end their turn without the wearer touching Options.
- [ ] **B2. "finish" while signing.** Today, saying "finish" mid-word hands over at once. Decide whether that should first ask "Stop signing RAFI and hand over?", then make it consistent for voice and Options. *Done when:* the conversation test covers it.
- [ ] **B3. Mic and camera per turn.** Check the capture flags on every turn change: mic on for your turn, camera reading the partner on their turn, both off when paused or stopped. Speech heard on their turn currently goes straight to the conversation (no Heard / confirm step). Decide what should happen with it. *Done when:* a test checks every transition and the HUD status matches.
- [ ] **B4. Empty and timeout cases.** Decide what happens if nothing is said or signed for about 30 s (prompt, auto-pause?), or the partner's word stays unclear. *Done when:* each case has a defined behaviour and a test.
- [ ] **B5. Thread.** The conversation thread (top-left) keeps the last 3 items. Check that it reads in the right order across many turns, and that pin / repeat still work. *Done when:* LEAF L1 is extended with a 3-turn exchange.

### C. Snap account and Specs voice (teammate)

The Lens has two speech paths, chosen by the `useLaptopSpeech` input on the `SignCheck` script:
- **On (default):** the laptop bridge, for testing.
- **Off:** **AsrModule**, the real Specs speech-to-text. It only works when Lens Studio is signed in to a Snap account and online. Without sign-in it fails with error 2 = `Unauthenticated`, and the HUD says "Speech unavailable".

- [ ] **C1. Sign in** to Lens Studio (top right) with the team Snap account, and make sure it's a developer account with Specs access. *Done when:* Lens Studio shows the account and the Specs device can pair.
- [ ] **C2. Use AsrModule in the preview.** Turn `useLaptopSpeech` off. Start → I agree → speak. *Done when:* the log shows `[Closer] speech: listening` then `heard (final)`, and the Heard → ✓ Sign it flow works. Tune `silenceUntilTerminationMs` (1200 now) if phrases get cut off.
- [ ] **C3. On the device.** Push to Specs (Preview → Send to Spectacles, or the LEAF device run). Check:
  - mic permission;
  - speech in a noisy room;
  - that "next", "finish", "sign it" and "say again" work as commands.

  *Done when:* the full loop (speak → confirm → sign → finish → partner spells → confirm) works on the glasses.
- [ ] **C4. Before publishing.**
  - Turn **Experimental APIs off** (Lenses with them can't be published).
  - Set `useLaptopSpeech` off.
  - Make sure nothing calls `localhost`.

  *Done when:* Lens Studio's publish check passes.

### D. Sign dictionary (Ashfaq) — layers 1–3 done 7 Dec

Resolver order (`core/src/phrases.ts`): **(1) phrase bank → (2) word forms / synonyms → (3) ASL-LEX dictionary → fingerspelling**.

- [x] **D1. Layer 2: word forms and synonyms.** `core/src/wordForms.ts`:
  - plurals, -ing / -ed / -er / -ly, irregular verbs ("went" → go);
  - a synonym table ("mom" → mother, "restroom" → bathroom, "thanks" → thank you).

  Used only when the result is a word we have.
- [x] **D2. Common words.** Covered by layer 3: coffee, water, eat, where, good, friend, family, work, home, now, later… all come from ASL-LEX. The bank stays for whole phrases, names and face markers.
- [x] **D3. Layer 3: ASL-LEX 2.0.**
  - `tools/dictionary/build_dictionary.py` downloads `signdata.csv` from OSF (licence CC BY 4.0, credited in README) and generates `core/src/data/aslLex.ts`: 2,280 words, 182 KB.
  - `core/src/dictionary.ts` turns the coding into plain words (hand shape, where, movement, one or two hands). It adds "(X)" when the hand shape matches one of our letter pictures, so the picture and wireframe appear.
  - Cards are badged **DICTIONARY DRAFT · ASL-LEX 2.0**. Palm and face aren't in the data and are marked as such.
  - Single words resolve straight to a card. In a sentence, Options offers **Sign X** for words that have a sign and **Fingerspell X** for the rest.
  - Tests: `core/tests/dictionary.test.ts` (12 tests) and LEAF L1 (coffee → sign; kubo → fingerspell).
- [ ] **D4. Review.** Ask a fluent Deaf signer to check the bank and the most-used dictionary cards. Mark reviewed ones `review.status: 'reviewed'`; dictionary wording fixes go in the label tables in `core/src/dictionary.ts`. *Done when:* the demo phrases show "Reviewed".
- [ ] **D5. Whole sentences.** "I like coffee" currently asks you to pick one word at a time. Next step: turn it into a queue of steps (LIKE sign, then COFFEE sign) in the step pane. That means `Guide` in the controller needs to hold a list of steps, not one sign plus one word. *Done when:* a 3-word sentence plays as three steps.
- [ ] **D6. Reference media.** ASL-LEX has reference videos at https://osf.io/pa92y/. A short clip or still per sign would fill in the missing palm and face. Check its licence first.

### E. Finish (both)

- [ ] **E1.** Full loop on Specs (C3) plus all LEAF tests green; re-run C1–C5 only if you switch to the Specs build.
- [ ] **E2.** Demo video under 3 minutes: start + consent → speak → Heard → ✓ Sign it → step pane + wireframe → finish → partner spells MAYA (one unclear letter) → confirm → Sign MAYA back → Stop. Upload as a public YouTube video.
- [ ] **E3.** README: update "Status" and "Limits" (11 partner letters, unreviewed signs, laptop speech vs AsrModule) and add screenshots.
- [ ] **E4.** Devpost: description from README; make the repo public or invite the judges (see `docs/COMPETITION.md`); submit before the deadline.

---

## 4. Known limits

These are honest constraints, not bugs:
- **Partner reading covers 11 letters:** A B F I L M R U V W Y. The other letters look too alike to the webcam.
- **The wearer is coached on all 26 letters.** J and Z show a motion arrow, but the motion itself isn't checked.
- **Whole signs:** the 13-phrase bank plus about 2,280 ASL-LEX words. Their wording is generated from the research coding and needs Deaf review (D4). Palm and face aren't coded. Anything else is fingerspelled.
- **Laptop speech** (System.Speech) is for testing only and is weak with names. Real speech is AsrModule after sign-in.

## 5. Debugging tips

- **Logs:** `%LOCALAPPDATA%/Snap/Lens Studio/logs/LensStudioLog-*.txt`. Useful prefixes:
  - `[Closer] heard (laptop): "…" (confidence …)`, `heard, waiting for confirm`, `confirmed (pinch|voice|options)`;
  - `[SignCheck] see: …` (what the hand looks like);
  - `[SignCheck] pointing at …` and `pinch …`.
- **Check the laptop bridge directly:** open `http://localhost:8765/speech` in a browser. `seq` goes up for each finished phrase.
- **A pinch that does nothing:** the log says `pinch (not on the options)`. The fingertip slid off the button while closing. Targets remember the last hover for 0.6 s (`PINCH_MEMORY_S`).

## 6. The older Specs build

`Assets/Scripts/Closer/` is the first build for the SPECS Interactive preview, with a scripted partner (LEAF C1–C6). It shares `core/`. To run it:
- enable the `Closer` and `InteractionKit` roots and disable `SignCheck`;
- set the preview to SPECS Interactive.

Closer Live (`SignCheck`) is the build we're shipping.
