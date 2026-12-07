# Closer Live: what similar tools do, and what we took (7 Dec 2026)

## Guiding a hand shape

| Tool | How it guides | What we took |
|---|---|---|
| **Fingerspelling.xyz** (Hello Monday / DEPT, ASL alphabet tutor) | A 3D hand shows the target next to your webcam image, with the big letter between them. It won't move on until you match. | Big letter plus picture in the step pane. The step only advances when the checker says ✓. |
| **ActSignLearn** (Devpost) | Compares 21 hand landmarks with a reference and colours each joint green or red on top of your hand. | **Your hand is drawn finger by finger**: green when that finger is right, amber when it isn't. |
| **QuickSign** | Reports *what* is wrong (hand shape, location, movement, palm), not just pass or fail. | **One sentence names the fix** ("Fold your ring finger down"), plus a match meter. |
| **CHI 2026, VR piano learning** | The ghost hand fades when you play well and comes back when errors pile up. | The outline **fades as you match**: strong while something is off, faint once right. |
| **Meta hand-tracking guidelines** | Virtual hands should line up with real hands. | **The outline is laid on your own hand** (your wrist, your palm size, the way your hand points), so you never have to "place" it. The calibration step is gone. |
| **Ultraleap ghost hands** | Ghost and outline hands are meant to stay visible on any background. | The outline is a solid, see-through hand instead of dots and rings. |

## Pressing buttons without pinching

| Source | Guidance | What we took |
|---|---|---|
| Meta, hands UI best practices | Only the index finger should activate UI; other fingers cause accidental presses. Don't anchor menus to the wrist. | **Point with your index finger and hold.** It only counts while the index finger is straight. Buttons stay put; they never follow the hand. |
| Snap, Spectacles UI design | Targets at least 2° of view. Poke and pinch are the standard inputs. | Buttons are 1.7 units tall (about 2.9° at 45 cm). A webcam can't tell how deep a poke goes, so we use **point-and-hold** (a fill runs across the button, then it fires once). Poke can come back on the glasses. |
| Snap, design best practices | Use motion as a hint (feedforward). | The fill grows on the button and the dot grows in the fingertip ring while you hold. |

## Result

- **Top:** a chip saying whose turn it is (YOUR TURN in mint, THEIR TURN in amber) with a one-line status. The conversation is on the left, the next action on the right.
- **Middle:** only the hand: the target outline on your hand, and your hand drawn per finger.
- **Bottom:** the main buttons for this screen (2–3) plus **More ⋯** (a grid of everything else, closes by itself), and below them the step pane, voice panel or partner letters.
- **No knob, no pinch.**

Sources:
- [Fingerspelling.xyz (Dezeen)](https://www.dezeen.com/2021/08/27/fingerspelling-xyz-app-learn-sign-language-alphabet-design/)
- [ActSignLearn (Devpost)](https://devpost.com/software/actsignlearn)
- [QuickSign (DEV Community)](https://dev.to/quicksign/building-an-asl-learning-app-that-uses-computer-vision-to-evaluate-your-signs-in-real-time-4j8m)
- [Adaptive ghost hand, CHI 2026 (arXiv)](https://arxiv.org/html/2603.06253v1)
- [Meta: hand representation](https://developers.meta.com/horizon/design/hand-representation/)
- [Meta: hands UI best practices](https://developers.meta.com/horizon/design/hands-ui-best-practices/)
- [Ultraleap: virtual hands](https://docs.ultraleap.com/xr-guidelines/Getting%20started/virtual-hands.html)
- [Snap: Spectacles UI design](https://developers.snap.com/spectacles/best-practices/design-for-spectacles/ui-design)
- [Snap: design best practices](https://developers.snap.com/spectacles/best-practices/design-for-spectacles/design-best-practices)
