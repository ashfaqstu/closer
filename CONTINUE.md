# Continue Closer (read this first, nothing else unless needed)

Deadline **7 Dec 2026, 5 PM ET**. Next-session prompt: [NEXT_SESSION.md](NEXT_SESSION.md).

## State at end of 6 Dec (all committed, last commit on `main`)

- **7 Dec (commit `a1a4a92`):** HUD reworked after user test: buttons Again / Skip / Word moved to the **top** (forehead cam loses the hand near the bottom), pinch counts in any hand shape but only over a button (`PinchDetector(…, { anyShape: true })`, on 0.30 / off 0.45), **hold the ring on a button 1.1 s** also presses it (mint fill shows progress; paused while a letter is being held), coach card + "Looks like" card in one row, bigger checks text, hand picture transparent (`blendMode = 1`). Not yet re-tested by the user on webcam.
- **Core** (`core/`, run `npm run check`): 89/89 tests. `handshape.ts` = letter checker (A B F I L M R U V W Y), pinch detector, `SignCoach` (hold 600 ms, 200 ms grace). Edit `core/src`, then `npm run sync:lens`.
- **Sign checker Lens (WORKS, user-tested on laptop webcam):** `Assets/Scripts/SignCheck/` (`SignCheckController.ts`, `Glass.ts`). Scene object `SignCheck` + `Camera Object/Effects/SignHandTracker` (right + left `ObjectTracking3D`, **Attachment** mode — other modes collapse joints). HUD: glass coach card (letter, how-to, live per-finger ✓/✗, fix tip, hold bar), "LOOKS LIKE" line-art card (11 PNGs in `Assets/SignCheck/Handshapes`, made by `core/scripts/handshape-svgs.mjs` → ConvertSvgToTexture), "I see: X" pill, pinch cursor, buttons Again / Skip / Word (RAFI ↔ MAYA).
- **Test-mode scene switches (undo for Specs):** `Closer` root disabled, `InteractionKit` root disabled (IK throws on phone/webcam previews), Preview 1 = phone device + Webcam. For Specs: re-enable both, set preview to SPECS, disable `SignCheck`.
- **Browser demo** of the full introduction story: `demo/index.html` (approved by user as the concept).
- **Older Specs demo** (`Assets/Scripts/Closer/`, guided 11-step flow) still in the project; LEAF C1–C5 passed 2 Dec, not re-run since 3 Dec.

## Known facts that cost time (don't rediscover)

- Lens Studio webcam **cannot open "Windows Virtual Camera"** (Phone Link). DroidCam client works only after its **Start Virtual Camera** output is on; otherwise green frames. Laptop "HD Webcam" works.
- Lens Studio blocks screenshots of webcam previews. To check visuals use the headless preview with `Video/Object Tracking/Hand Gestures.mp4` (mobile, Multimedia, Back).
- `RunAndCollectLogsTool` output is flooded by harmless IK `startPoint` errors. Prefer `untilText: "[SignCheck] ready"`, then grep the log file: `grep -a "\[SignCheck\]" <logFile>`. Every shape change logs finger metrics (`see: …`).
- Real tracking ranges: straight finger 0.94–0.99, folded 0.35–0.78; webcam jitter ~0.1 (joints smoothed, α 0.45).

## Next (pick in order)

1. User test on the forehead phone (DroidCam with Start Virtual Camera) and tune any stuck letter from the `see:` log lines.
2. ~~Bigger checks text; transparent hand images~~ done 7 Dec.
3. Join the sign checker into the introduction flow (wearer signs RAFI → checker confirms) and restore Specs mode.
4. T7–T9: demo video < 3 min (YouTube), README evidence, repo public or invite testing@devpost.com + jholmes@devpost.com.

Rules: no sign-in features (no ASR/RSG/AI gen), keep `asr()` hook, no AI co-author lines in commits, log Snap tool use with real numbers in `docs/BUILD_STORY.md` + `docs/SPONSOR_TECH.md`, commit after each step.
