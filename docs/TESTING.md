# Testing Closer in Lens Studio

Two ways to test: **by hand** in the Preview panel (about 3 minutes), and **automatically** with LEAF (one test per done criterion). No glasses or sign-in needed.

## Before you start

1. Open `closer.esproj` in Lens Studio 5.25.1.
2. Preview panel: device **Spectacles**, input **Interactive**. The TypeScript Status panel should show a green check.
3. Controls in Interactive Preview: **click = pinch**. Right-drag (or hold Shift) to look around. **WASD** to walk, **Q / E** down and up.
4. Sound: earcons play from where things are (partner, your hands, the thread). If you hear nothing, that is the preview's audio output on this PC; the Logger shows `[Closer] earcon …` lines either way.

## By hand: just follow the guide (about 3 min)

Everything you touch is on **one console** in front of you, below the partner. Its top line is the guide: **STEP n OF 11**, what is happening, and what to pinch next. A **glowing ring** marks that button. The partner (labelled *Simulated partner · DEMO*) stands about 120 cm in front of wherever you are when the Lens starts; the letters appear under their chin and the conversation thread sits at their right.

**HUD controls** (just above the console): **− Nearer** / **+ Farther** move the console closer or farther (35–95 cm) so the buttons are easy to click with a mouse; **⟲ Recenter** brings the console, partner and thread back in front of you after you walk around. Every pinch shows **✓ You pinched "…"** on the guide line and plays a soft click.

| Step | The guide says | You should see |
|---|---|---|
| 1 | Pinch **Start demo** | The consent text. Nothing listens yet. |
| 2 | Pinch **I agree** | Six phrase buttons and a row of controls. |
| 3 | Try **Thank you** | A sign card: "Thank you", THANK-YOU, five parameter chips, DEMO and ! UNREVIEWED. "You: thank you" appears in the thread. |
| 4 | Follow the glowing dots, then **Got it** | A dotted line rising from your chin toward their chest, with a bright dot where your hand should end. Press **D** to step sideways: it still ends at the partner. |
| 5 | Pinch **Say "My name is Rafi"** (DEMO speech) | Card "My name is Rafi" (MY NAME + R-A-F-I). |
| 6 | Fingerspell with the tiles, then **Got it** | Handshape tiles step R → A → F → I, with a note for each letter. |
| 7 | Pinch **Their turn** | The console switches to their turn (amber). |
| 8 | Pinch **▶ Partner signs (DEMO)** | M, then A land under their chin with confidence rings; then a dashed **?** and "? Unclear — please repeat". Nothing is guessed. |
| 8 | Pinch **Ask to repeat** (next to the ?) | Y, then A land: MAYA. |
| 9 | Pinch **✓ Confirm** | A MAYA ✓ chip forms; MAYA ✓ docks in the thread; it is your turn again. |
| 10 | Pinch **Sign it back** | Handshape tiles spell M-A-Y-A. |
| 11 | (copy the handshapes) | The guide says the introduction is done. **Stop & clear** wipes everything. |

You can leave the script at any time (pick other phrases, Delete or Space a letter, switch turns); the guide always reflects the current state.

Also try: **Settings** (Text S/M/L, Contrast Dim/Bright, Cards Low/Mid, Reduce motion On/Off). Turn Reduce motion **off** to see the comet loop twice along the path and letters rise from the partner's hand.

## Automatically: LEAF

1. Open the **LEAF** tab (next to Asset Browser).
2. Make sure "Execute on device" is **off** (runs in the preview).
3. Run each scenario. Each one resets the Lens first, so order doesn't matter.

| Scenario | Done criterion | Last result |
|---|---|---|
| `c1-consent` | 1. Start → consent; nothing listens until I agree | pass (2 Dec) |
| `c2-thank-you-path` | 2. Thank you → card + path to the partner, also after a sideways step | pass (2 Dec) |
| `c3-partner-signs` | 3. M, A, Y, A rise; one "? Unclear" until Ask to repeat | pass (2 Dec) |
| `c4-confirm-echo` | 4. Confirm → MAYA chip, turn back; Sign it back → glyph tiles | pass (2 Dec) |
| `c5-stop-clears` | 5. Stop clears everything | pass (2 Dec) |
| `c6-ik-reach` | Extra: an IK arm can reach the console buttons | failed (2 Dec); console redesigned 3 Dec, **not yet re-run** |

The "Last result" column is only updated from real runs. All six need a re-run after the 3 Dec console redesign (C3/C4 now pinch Their turn before Partner signs, as the guide does). Results print in the Logger as `[LEAF] C… PASS` lines.

## What is simulated (say so in the video)

- The partner and their fingerspelling are a labelled DEMO clip fed into the real letter logic.
- Speech is the quick-phrase chips and the DEMO "Say" button, fed into the real `asr()` hook.
- Phrase cards are UNREVIEWED until a fluent Deaf ASL signer checks them.
- Comfort over time, real hand tracking and real recognition: feel unproven without glasses.
