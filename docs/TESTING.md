# Testing Closer in Lens Studio

Two ways to test: **by hand** in the Preview panel (about 3 minutes), and **automatically** with LEAF (one test per done criterion). No glasses or sign-in needed.

## Before you start

1. Open `closer.esproj` in Lens Studio 5.25.1.
2. Preview panel: device **Spectacles**, input **Interactive**. The TypeScript Status panel should show a green check.
3. Controls in Interactive Preview: **click = pinch**. Right-drag (or hold Shift) to look around. **WASD** to walk, **Q / E** down and up.
4. Sound: earcons play from where things are (partner, your hands, the thread). If you hear nothing, that is the preview's audio output on this PC; the Logger shows `[Closer] earcon …` lines either way.

## By hand: the whole introduction (≈ 3 min)

Look slightly down to see the hand zone (about 45 cm away, 22° below eye level). The partner stands 120 cm ahead and is labelled **Simulated partner — DEMO**.

| # | Do | You should see |
|---|---|---|
| 1 | Click **Start** | The consent card. The pill says "Ask first · then pinch I agree". Nothing listens yet. |
| 2 | Click **I agree** | Five phrase chips on the right, a control row at the bottom, pill "Mic on · speak or pick a phrase". |
| 3 | Click **Thank you** | A sign card unfolds: "Thank you", gloss THANK-YOU, five parameter chips, **DEMO** and **! UNREVIEWED** badges. A soft mint glow starts at your chin and a dotted path runs toward the partner. "You: thank you" appears in the thread (30° to your right). |
| 4 | Press **D** to step sideways and look back | The path still ends at the partner's chest. |
| 5 | Click **Got it** | Card and path fold away. |
| 6 | Click **DEMO · Say "My name is Rafi"** | Card "My name is Rafi" (MY NAME + R-A-F-I). Glyph tiles replace the chips and step R → A → F → I, one handshape note each. The chips return after. |
| 7 | Click **▶ Partner signs (DEMO clip)** (on the partner) | Turn switches to theirs. **M** then **A** appear under the partner's chin with confidence rings, then a dashed **?** tile and "? Unclear — please repeat". |
| 8 | Wait a few seconds | Nothing is guessed: it stays on "?". |
| 9 | Click **Ask to repeat** (beside the ? tile) | **Y**, then **A** land. The strip reads MAYA. |
| 10 | Click **✓ Confirm** | A **MAYA ✓** chip forms (it glides into the thread if Reduce motion is off). Turn returns to you; **Sign it back** appears in the bottom row. |
| 11 | Click **Sign it back** | Glyph tiles spell M-A-Y-A. |
| 12 | Click **Stop & clear** | Everything disappears: card, letters, thread, tiles. Only **Start** remains. |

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
| `c6-ik-reach` | Extra: an IK arm can reach the hand-zone buttons | failed at 55 cm (2 Dec); hand zone moved to 45 cm on 3 Dec, **not yet re-run** |

The "Last result" column is only updated from real runs. Results print in the Logger as `[LEAF] C… PASS` lines.

## What is simulated (say so in the video)

- The partner and their fingerspelling are a labelled DEMO clip fed into the real letter logic.
- Speech is the quick-phrase chips and the DEMO "Say" button, fed into the real `asr()` hook.
- Phrase cards are UNREVIEWED until a fluent Deaf ASL signer checks them.
- Comfort over time, real hand tracking and real recognition: feel unproven without glasses.
