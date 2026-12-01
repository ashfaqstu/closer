# Closer — experience design

How Closer feels, layer by layer, and the one end-to-end flow everything serves. This is the design source for the `plan-lens` interview ([PLAN_LENS_PREP.md](PLAN_LENS_PREP.md)) and for the CLAD build notes. All sizes are real-world centimetres at the stated distance, checked against SPECS' usable view area (§5).

---

## 1. The one spatial moment

> **Two people meet. They introduce themselves. Both of them leave knowing the other's name.**

Rafi (hearing, wearing SPECS) meets Maya (Deaf, signs ASL). Rafi says *"Hi, my name is Rafi."* A sign card for MY NAME appears at his hands, and translucent **Ghost Hands** spell R‑A‑F‑I where his own hands are, so he copies them. It's Maya's turn. She fingerspells. Letters **rise from her hand** one by one onto a strip under her chin. One letter comes back **"? Unclear — please repeat"**. She repeats it. Rafi pinches **Confirm** and **MAYA** fuses into a name chip. He pinches **Sign it back**, the Ghost Hands spell M‑A‑Y‑A, and he signs it to her. She nods. Both names are pinned beside them for the rest of the conversation.

Why this needs glasses rather than a phone:
- **It shares your view.** Letters appear on the partner, where you're already looking, and not on a phone in your hand.
- **It draws in the world.** The Ghost Hands are at your own hands, at real size, from your own point of view. No mirroring and no mental rotation.
- **It leaves your body free.** Signing needs **both hands**. A phone needs one, so a phone version blocks the very thing you are trying to do.

---

## 2. The end-to-end flow

```
 ┌──────────┐ pinch  ┌────────────┐ "I agree"  ┌───────────────────────────────────────────┐
 │  Resting │──────▶│ Consent card│──────────▶│ YOUR TURN  (mic on, camera off)            │
 │  Start ◯ │       │ + partner   │            │  speak ─or─ pinch a quick phrase           │
 └──────────┘       │   notice    │            │   → partial text → Sign Card + Ghost Hands │
      ▲             └────────────┘            │   no match → "pick a phrase / spell a word"│
      │                                         └──────────────┬────────────────────────────┘
      │                                         pinch "Their turn" │  ▲ auto after Confirm
      │                                                            ▼  │
      │                                         ┌───────────────────────────────────────────┐
      │                                         │ THEIR TURN (camera on, mic off)            │
      │                                         │  letters rise → strip under their chin     │
      │                                         │  low confidence → "? Unclear — repeat"     │
      │                                         │  ⌫ delete · ␣ space · ✓ Confirm            │
      │                                         │  Confirm → word chip → thread → Echo        │
      │                                         └───────────────────────────────────────────┘
      │   Stop & clear (always one pinch away): capture off, every buffer wiped
      └───────────────────────────────────────────────────────────────────────────────────────
```

State rules come from `core/src/conversation.ts` and are covered by unit tests:
- **No capture before consent.** The mic is on only during *your turn*, and the camera only during *their turn*.
- **Nothing is final until Confirm.** Unclear letters are never added to the word.
- **Critical actions** (start, consent, switch turn, confirm, clear, pause, stop) need a pinch. **Voice can't trigger them.**
- **Stop** releases capture and clears the transcript, cards, letters, thread and echo.
- **Offline** marks shown output as *stale*. It is never shown as if it were live.

---

## 3. The three layers

### Layer 1: Interaction (how people put things in)

| Input | Who | In preview | Notes |
|---|---|---|---|
| Pinch on big targets (SIK) | Wearer | ✅ the mouse acts as a pinch | All critical actions. Targets ≥ 6 × 6 cm at 55 cm, and they highlight on hover. |
| Speech (ASR Module) | Wearer | ⚠ may not work in preview | Always paired with **quick-phrase chips**. A labelled demo-utterance button makes the video reproducible. |
| Quick-phrase chips | Wearer | ✅ | Up to 5 chips under the sign card: *Hello · Thank you · My name is… · Please repeat · Sign slowly*. |
| Partner fingerspelling (camera + model) | Partner | ❌ preview has no camera vision | **Stand-in: the Scripted Partner.** A visible "Partner" marker plays a labelled clip into the real letter logic. |
| Turn-taking | Both | ✅ | Auto: after Confirm the turn returns to the wearer. Manual: one big **Their turn / Your turn** toggle. |

Because the wearer needs their hands to sign, controls stay out of the way. The quick-phrase chips hide while the Ghost Hands are playing, and the letter controls only appear on *their* turn.

### Layer 2: Processing (what happens in between)

```
 Speech path                                   Fingerspelling path
 ASR partial/final ─┐                          frame source ──────────────┐
 Quick-phrase chip ─┤                          • preview: Scripted Partner │ (DEMO)
                    ▼                          • glasses: Camera Module →  │ (LIVE, post-hackathon)
         PhraseResolver (deterministic)          SnapML/landmark classifier│
         • normalise text                                                  ▼
         • name? → MY NAME + spell(name)                     LetterBuffer (no-guess)
         • score vs reviewed cards (F2)                      • 4 of the last 5 frames agree ≥ 0.70
         • close tie → "which did you mean?"                 • release before repeating (ANNA)
         • no match → fingerspell candidates                 • 1.2 s of low confidence → Unclear
         • optional: RSG LLM → phrase ID only                • framing → guidance text
                    │                                                  │
                    └────────────── Conversation (state, consent, turns, effects) ─┘
                                             │ Snapshot + ResultEvent (spec §06)
                                             ▼
                                        Output layer
```

- **Nothing invents a sign.** The optional Remote Service Gateway model can only return an existing phrase ID or "none". The resolver checks it, and the offline path works without it.
- **Unreviewed cards** show only in DEMO mode, badged **UNREVIEWED**. In LIVE mode they are refused.
- The same core runs in the Lens (`Assets/Scripts/CloserCore`, synced from `core/src`) and in the Vitest tests.

### Layer 3: Output (what people see and hear)

Every output has to be **useful first**. The visual flair is there to make it more legible, not to decorate.

**① Sign Card (at the wearer's hands, 55 cm, about 25° below eye level, 18 × 11 cm)**
- Big **English** (what you said) above the **GLOSS** (`THANK-YOU`).
- **Five parameter chips**: ✋ handshape · 📍 location · ↘ movement · 🫴 palm · **🙂 face**. The **face chip** is the important one. In ASL, facial grammar such as raised eyebrows for a yes/no question (🤨) is part of the meaning, and hearing learners miss it. Here the emoji is the quickest way to show "raise your eyebrows", not decoration.
- Reference loop of a Deaf signer (once reviewed and recorded). Until then the card says *"Reference clip pending review"*.
- Badges: **DEMO/LIVE**, plus **UNREVIEWED** in amber with an icon and text, never colour alone.

**★ Sign Path to Partner: the chosen "wow" (decided 1 Dec)**
- The Deaf partner can't see the glasses, so Closer improves the *wearer's own signing*. When a card appears, a soft **glow lights the start point on your body** (chin for THANK-YOU, forehead for HELLO, chest for PLEASE). A **luminous comet traces the movement** through real space.
- For **directional signs** (THANK-YOU, HELLO, NICE-TO-MEET-YOU, BYE), the arc **ends at your actual partner**, with a faint dashed aim line to their chest. You sign *to her*, not into the air. Non-directional signs (PLEASE, SORRY, YES) stay on your body.
- The comet loops twice, then rests as a faint trail until you pinch **Got it** or the turn changes. Reach is capped at arm length (38 cm).
- In preview, the partner is the Scripted Partner marker at about 120 cm, so the arc visibly bends toward it as you walk around (WASD). This is fully showable without glasses.
- Code: `core/src/signPath.ts` (`buildSignPath(card.path, headPose, partnerHeadPos)`), tested for direction, reach cap and every card.

**② Ghost Hands (stretch; handshape glyph tiles first) (at the wearer's real hand position, about 45 cm, first-person)**
- Translucent luminous hands show each fingerspelled letter **from your own point of view** (back of the hand toward you, as you see your own hand when you sign). That removes the left/right mirroring you get when copying someone facing you. *Design hypothesis, to be validated with signers.*
- A step dot strip `R • A • F • I` under the hands with the current letter lit. Double letters show a small bounce arrow, and J/Z show a motion trail.
- Fallback (tier 4a): **handshape glyph tiles** (line-art letter handshapes) when no 3D rig is ready.

**③ Letter Strip (beside the partner, about 120 cm, just under their chin, tiles 6 × 7 cm)**
- Each committed letter **rises from the partner's hand** and settles on the strip (about 250 ms; reduce-motion means a simple fade).
- **Confidence ring** around each tile shows its confidence as a filled arc.
- **Unclear** is a dashed tile with "?" and the line *"Unclear — please repeat"*. It is never filled in with a guess.
- **Guidance** in one line near the partner: *"Hand looks small — ask them to sign a little closer."*
- On **Confirm**, the tiles slide together and **fuse into a name chip** (a liquid merge), which docks to the thread.

**④ Now pill (attached to the top edge of whatever is in focus)**
- Icon + state + next step: `🎙 Listening · speak or pick a phrase` · `👁 Watching their hands · ✓ when done` · `⏸ Paused` · `⚠ Offline — cards may be stale`.
- It sits by the task and never at the edge of view (SPECS design habit #4).

**⑤ Thread (small column at the partner's side, about 120 cm, 30° to the side)**
- The session's exchanges as chips: `You: My name is Rafi` · `Maya ✓`. Pinned chips stay put, and everything is wiped on Stop.

**⑥ Earcons (spatial audio, from where the thing is)**
- Letter landed: a soft *tick* from the partner. Unclear: a gentle two-note *down*. Confirmed: a warm *chime*. Card ready: a light *whoosh* at your hands.
- These let the wearer keep looking at the partner's face and hands. Eye contact matters in Deaf culture.

---

## 4. Visual language: "Liquid Light" (Liquid Glass for an additive display)

Apple's Liquid Glass gets its look from **blurring and refracting what is behind it**. SPECS has an **additive display**: it can only add light, and black renders as transparent. It cannot blur or darken the real world. A literal copy would render invisible, so Closer recreates the *feel* using light:

| Liquid Glass trait | Additive-display version |
|---|---|
| Frosted translucent fill | Very low-luminance cool fill (5–10% brightness) that reads as a faint sheen, not a slab |
| Refraction at the edges | **Luminous rim**: a 1.5 mm specular edge, brighter at the top-left to suggest a light source |
| Depth and layering | Layers float **1–2 cm apart**, so parallax as you move gives the depth instead of shadow |
| Fluid morphing | Tiles **merge** into chips, and cards **unfold** from a dot when needed and fold back when done |
| Specular highlight | A single soft highlight **sweeps once** on a state change (≈400 ms). Off with reduce-motion |

- **Type:** bright off-white (#F5F7FA), rounded sans, medium weight. Minimum cap height **1.2 cm at 55 cm**, **2.5 cm at 120 cm**. No dark text, ever.
- **Who-colour:** wearer = **mint** (#5EF2D6), partner = **amber** (#FFC46B). Always paired with an icon or label (🎙 / 👁) so colour is never the only cue.
- **Settings (spec §03):** text S/M/L · contrast Dim/Bright (rim and fill strength) · card height Low/Mid · reduce motion (on by default).
- **Built from:** UI Kit frames and buttons, re-skinned with a rim material. SIK interactables give pinch and hover.

---

## 5. Placement check (SPECS comfort numbers)

SPECS' view is about 37° × 32°, and focus is best around 1 m. Usable area: **55 cm → 23 × 38 cm**, **110 cm → 53 × 77 cm**, **160 cm → 75 × 112 cm**.

| Element | Anchor | Distance / height | Size | Fits? |
|---|---|---|---|---|
| Consent card | In front of the wearer at start | 80 cm, 15° below eye | 24 × 16 cm | ✅ |
| Sign Card + chips | Wearer's hand zone | 55 cm, 25° below eye | 18 × 11 cm (+ chip row 4 cm) | ✅ inside 23 × 38 |
| Ghost Hands | Wearer's resting hand position | 45 cm, 30° below eye | real hand size | ✅ (design for the lower half of view) |
| Letter strip | Partner, under the chin | 120 cm | up to 10 tiles × 6 cm = 60 cm wide | ✅ inside 77 cm at 110 cm+ |
| Now pill | Top edge of focus | same as focus | 12 × 2.5 cm | ✅ |
| Thread | Partner's side | 120 cm, 30° right | 14 cm wide | ⚠ edge of view, which is fine because it's secondary |
| Their/Your turn toggle | Under the focus | same as focus | 10 × 5 cm | ✅ |

In preview there is no real partner, so the **Scripted Partner marker** (a simple luminous silhouette at 120 cm, labelled *"Simulated partner — DEMO"*) stands in for their position.

---

## 6. Accessibility and respect rules (non-negotiable)

1. **ASL only**, and labelled as such. No claim that it works for BSL, BdSL or other sign languages.
2. Every phrase card is **reviewed by a fluent Deaf ASL signer** before it can be shown as reviewed.
3. **No guessing.** Uncertainty is shown, and only confirmed text is final.
4. **No recording, no identification, no face recognition.** Session only.
5. It is **an aid for short exchanges, not an interpreter**. The Lens says so and the video says so.
