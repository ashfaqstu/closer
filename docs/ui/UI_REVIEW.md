# Closer Live: UI review against the spec (7 Dec 2026)

Sheet: [closer-ui-sheet.png](closer-ui-sheet.png). It has 14 screens, captured in the SPECS 27 headless preview with the HUD isolated (no camera behind it). To regenerate a screen:
- set the `devScreen` input on the SignCheck script (Inspector) to the screen name;
- capture the screen;
- set `devScreen` back to empty.

Screen names: `idle`, `consent`, `listen`, `menu`, `heard`, `sentence`, `outline`, `name`, `ghost`, `practice`, `them`, `unclear`, `confirmed`.

Spec reference: *Closer Product & Technical Specification v1.0*, §03 "Exact MVP features".

## Scores

| Spec area (§03) | Score | What works | What's missing |
|---|---|---|---|
| 1. Speech → sign reference | **8/10** | Live caption, then **Heard · is this right?** before anything is registered (spec: "show recognized English text before selecting"). Sign card in the step pane with picture or outline. Sentences play word by word. Unknown words fall back to fingerspelling. | ASL-LEX cards are unreviewed drafts; the spec asks for a Deaf-reviewed library. They're badged, but the badge sits in the hidden pane, not the step pane. |
| 2. Fingerspelling → text | **6/10** | Letters appear only when steady. The "?" for unclear letters is amber *and* a symbol. | The word strip (12) is small and mostly empty. Backspace, clear and confirm are only in Options, with no visible buttons on the strip. There's no visible hand-not-visible state on that screen. |
| 3. Conversation controls | **6/10** | Everything is reachable by pinch. Stop / Pause / Pin / Repeat are in Options. Voice commands are extras, not the only way. | Options fans out 11 bubbles into the upper middle (4). The status line (camera / mic / speech) is about 0.3 cm text in the top corners and can't be read at a glance. |
| 4. Accessibility | **5/10** | Text S / M / L. Never colour alone (✓ / ✗ / ? shown with colour). The middle is kept clear, per the spec's "away from the centre". | Contrast Dark / Light and Card position Low / Mid are not built. Reduce-motion isn't a setting. The secondary lines in the step pane are small. |
| 5. Session privacy | **9/10** | Starts only after Start → consent notice (2). Nothing saved. Stop clears everything. | The consent panel is the one screen that covers the middle (acceptable for a notice). |
| Visual polish | **6/10** | Dark smoky panels, clear view, one bottom slot, one skeleton in the middle. | See the issues below. |

**Overall: 6.5 / 10.** The flow and the honesty rules are strong. Readability, the partner-turn screen and the missing accessibility settings hold it back.

## Issues, most important first

1. **Status text is too small** (all screens, top corners). Raise it to at least 0.42 cap, or replace it with icons plus a short label (🎤 on · 📷 off).
2. **The glass highlight covers the first text line** in the step pane and the voice panel (6–10, 14). Fix in `Glass.ts`: move the specular streak above the text, or make it fainter.
3. **Their-turn screen (12, 13):**
   - Make the letters bigger.
   - Add visible ⌫ / Clear / ✓ Confirm pills on the strip, the same way as ✓ Sign it / Say again (5).
   - Show "Hand not visible" there.
4. **Floating "▲ Show details" button** on the idle screen (1) has nothing under it. Anchor it to the bottom edge when the bottom slot is empty, or show the start hint in the bottom slot.
5. **The Options fan is crowded** (4): 11 bubbles drop into the upper middle. Split it into two rows along the top, or page it ("More…").
6. **Outlines for curled hand shapes are busy** (6 LIKE "8", 8 FRIEND "curved 1"): the fingertip rings overlap the folded fingers. Hide the rings on folded fingers and draw those fingers thinner.
7. **The dictionary badge isn't visible while signing**: add a small "DRAFT · ASL-LEX" tag to the step pane (7).
8. **Flat waveform when silent** (3, 4, 14): fine, but dim it so it doesn't read as a divider.
9. **Spec settings still to build:** Contrast Dark / Light and Card position Low / Mid (Options → Settings).

Owner: teammate (HANDOVER.md, section A). Items 1–4 are the quickest wins for the demo video.

## Update after the redesign (7 Dec, later)

Fixed:
- **No knob, no pinch.** A point-and-hold dock (2–3 main buttons plus More ⋯) and a More grid (fixes 5).
- **Turn chip** at the top: YOUR TURN in mint, THEIR TURN in amber, with the status under it (fixes 1 and the old A6).
- **Glass highlight** is now a hairline above the text (fixes 2).
- **Their turn:** Confirm / Delete letter / Your turn always visible as buttons, and bigger letters (fixes 3).
- **The idle button row** sits on the bottom edge (fixes 4).
- **Hand guide redesigned:**
  - the target shape is laid on the wearer's own hand, with no placing and no calibration;
  - the wearer's fingers are drawn green or amber;
  - one sentence names the fix, next to a match meter;
  - the outline fades as you match (fixes 6; see [UX_RESEARCH.md](UX_RESEARCH.md)).

Still open: 7 (dictionary badge in the step pane), 8 (dim the flat waveform), 9 (Contrast and Card position settings). The real-hand anchoring needs a check on webcam and on Specs.
