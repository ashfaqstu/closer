# Continue Closer (read this first, nothing else unless needed)

Deadline **7 Dec 2026, 5 PM ET**. Spec PDF: `../Closer_Product_Technical_Specification_v1.pdf` (gap list below, no need to re-read it).

## State at end of 7 Dec session (all committed on `main`)

- **Closer Live = the demo build** (`Assets/Scripts/SignCheck/SignCheckController.ts`, scene object `SignCheck`). Webcam HUD, full two-way loop on the tested core:
  Start → consent → **your turn** (speech via AsrModule, or phrase buttons Hello / My name is Rafi / Thank you; card shows "YOU SAID", gloss, 5 sign parts, name handshape pictures; context button = Practise RAFI / Sign MAYA back / Fingerspell X / Nice to meet you) → **their turn** (live letters: hand tracking → `LiveLetterFeed` → no-guess `LetterBuffer`, unclear "?" tile, ⌫ / Space / Clear / ✓ Confirm) → sign-it-back checker → Pin / Repeat / Pause / Stop always on top row. Buttons at top; pinch on a button or hold ring 1.1 s.
- **Speech**: works only when signed in to Lens Studio + online. Not signed in today → `[Closer] speech error 2` → HUD says "Speech unavailable (sign in to Lens Studio)" and phrase buttons work.
- **Tests**: core 94/94 (`cd core && npm run check`; edit `core/src` then `npm run sync:lens`). LEAF in Preview 1: `l1-live-session`, `l2-live-letters`, `l3-practice` all PASS. `show-live-screen` (param `screen`) leaves the HUD on one screen for the video. LEAF/`run_leaf_scenario` uses Preview 1; first run after a refresh may report "timed out" though it passed — grep `[LEAF]` in the log.
- **Screenshots**: Preview 1 is webcam → screenshots blocked. Use the headless preview + `DEV_SHOW` constant in the controller (set a screen name, recompile, capture; set back to `""` before commit).
- **Scene is in webcam mode**: `Closer` root + `InteractionKit` root disabled, Preview 1 = phone + Webcam. Specs build (`Assets/Scripts/Closer/`, scripted partner, LEAF C1–C5 passed 2 Dec) needs: enable both roots, preview SPECS, disable `SignCheck`. C1–C5 not re-run since 3 Dec (needs that switch). `Assets/Scene.scene` has uncommitted edits from before this session — check `git diff --stat` before committing it.

## Left to do (in order)

1. **User**: sign in to Lens Studio, test speech ("My name is Rafi") and live partner letters (someone fingerspells MAYA toward the camera). Tune stuck letters from `[SignCheck] see:` log lines.
2. **User**: record demo < 3 min following spec §12 (start+consent → say "Thank you" → partner spells MAYA live → unclear shown → confirm → Sign MAYA back → Stop). Upload YouTube Public.
3. Agent (optional): re-run C1–C5 in Specs mode, then restore webcam mode; README screenshots; Devpost text from README "Status" + "Limits".
4. **User**: repo public or invite testing@devpost.com + jholmes@devpost.com; submit on Devpost.

Rules: no AI co-author lines in commits; log Snap tool use with real numbers in `docs/BUILD_STORY.md`; commit after each step; keep the no-guess rule (letters only through `LetterBuffer`, cards only from the phrase bank).
