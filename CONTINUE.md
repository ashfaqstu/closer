# Continue the Closer build in a new session

Deadline **7 Dec 2026, 5 PM ET**. Live Review **3 Dec, 12 PM ET** (post a WIP clip to Discord `#devpost-learn-feedback` before then).

## Where things stand (end of 2 Dec, session B)

- ✅ T1 core: 62/62 tests (`cd core && npm run check`). Synced copy is now **committed** in `Assets/Scripts/CloserCore` so the Lens compiles from a clone (edit `core/src`, then `npm run sync:lens`).
- ✅ T2 brief: `devpost/design-brief.md` (commit `9be033c`).
- ✅ T3 basic flow (commit `a0aacba`): one `CloserController` owns the `Conversation` and renders from `snapshot()`. 23 scene hosts under `Closer` in `Scene.scene`, 24 UIKit buttons, labelled Scripted Partner, consent, sign card + 5 chips + DEMO/UNREVIEWED, Sign Path, letter strip (confidence rings, dashed "?" tile, Ask to repeat), glyph tiles, thread, Now pill, settings.
- ✅ T4 part (commit `50495dc`): Sign Path drawn as additive light (`PathGlow` material), readable Now pill, 4 spatial earcons from `build-sfx`.
- ✅ 3 Dec: hand zone moved to 45 cm / 22° and packed into the field of view (control row under the card), MAYA fuse-into-chip, distance-scaled status pill, `docs/TESTING.md` hands-on script. Compiled clean; **LEAF not re-run yet** (session lost its MCP link).
- ✅ 3 Dec (later): guided demo. One console with a STEP n OF 11 guide line and a glowing ring on the next button; partner/thread placed in front of the wearer (the Evening Outdoor preview starts the camera 37 m away); HUD Nearer/Farther/Recenter; press feedback; partner signing hand. `DEBUG_DRIVE` in `Assets/Scripts/Closer/DebugDrive.ts` jumps the preview to a step for screenshots (keep it "" when committing). **LEAF not re-run** since.
- **LEAF (preview, 2 Dec):** C1–C5 pass (every done criterion). C6 IK reach **fails**: the IK arm reaches the Their-turn toggle (57 cm) and Hello chip (51 cm) but not the Thank-you chip (54 cm, far right) or Got it (57 cm, low centre). Design decision pending (hand zone at 55 cm vs reach).
- **Decision (2 Dec): no sign-in.** Fallbacks by default: quick phrases + "DEMO · Say: My name is Rafi" feed the `asr(text, isFinal)` hook; no ASR, RSG or AI meshes/images.
- **Known gaps (from the brief):** glyph tiles are text (letter + handshape note), not line art yet; no highlight sweep / top-left-bright rim; from the wearer's eyes the THANK-YOU path is seen end-on (a sideways step shows the arc).
- ⚠ `.agents/skills/plan-lens/*` is deleted on disk again (cause unknown; not committed). Restore with `git checkout -- .agents` if you need it.
- ⚠ If Lens Studio's preview helper installs packages, a dialog can block Lens Studio until you accept it (cost 54 min on 2 Dec).
- ⚠ Before submitting: invite testing@devpost.com and jholmes@devpost.com to the private repo.

## Do these by hand first

1. Open `closer\closer.esproj` in Lens Studio, then start Claude **inside `closer\`** (*File > Show Project in Terminal* → `claude`). Check `/mcp` shows `lens-studio`.
2. Walk it in Interactive Preview (brief → "After the build: judge it"), and decide the C6 reach question in design terms.

## Session C: finish T4–T6 (paste this)

```
Closer project. Read CONTINUE.md, then devpost/design-brief.md only as needed.
Lens is built (T3 + part of T4); LEAF C1–C5 pass, C6 IK reach fails.
1) Re-run all 6 LEAF scenarios (run_leaf_scenario c1…c6) after the 3 Dec layout
   change and report; apply my design notes: <your notes>.
2) Close the known gaps in CONTINUE.md: line-art glyph tiles (SVG →
   ConvertSvgToTexture, no AI), highlight sweep + top-left rim.
Same rules: no sign-in features, keep the asr() hook, no AI co-author lines,
log every Snap tool use with real numbers in docs/BUILD_STORY.md and
docs/SPONSOR_TECH.md, commit after each tier, update CONTINUE.md when stopping.
```
