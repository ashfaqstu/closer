# Research: why Closer matters, and what winning projects teach us

This page covers three things. §1 gives brief evidence of need. §2 studies winners of large, company-run hackathons for how they handle **interaction → processing → output**. §3 lists the direct competitors on Spectacles. §4 turns all of it into design decisions for Closer.

Research done 1 Dec 2026. Each claim links its source. Figures marked *(secondary)* come from a reliable page that quotes the original. Check the original before quoting it in the pitch.

---

## 1. Evidence of need (short)

| Fact | Why it matters for Closer | Source |
|---|---|---|
| About **430 million** people need rehabilitation for disabling hearing loss. More than **700 million** may need it by 2050. | Scale of hearing loss. This is *not* a count of signers, and we never present it as one. | [WHO fact sheet](https://www.who.int/news-room/fact-sheets/detail/deafness-and-hearing-loss) |
| More than **70 million** deaf people belong to signing communities. There are **200+** national sign languages, and only about 40% are legally recognised. More than 80% of deaf people live in developing countries. | Sign language is many languages, not one. Closer says "ASL only", and BdSL or others would need their own phrase banks. | [World Federation of the Deaf FAQ](https://wfdeaf.org/contact/faqs/) |
| **More than 90%** of deaf children are born to hearing parents. Only **22.9%** of families with deaf children regularly sign at home (Gallaudet Research Institute 2013–14). | The communication gap starts at home. Most hearing people near a Deaf person don't sign, which is exactly Closer's wearer. | [PMC6050834](https://pmc.ncbi.nlm.nih.gov/articles/PMC6050834) · [BU on language deprivation](https://www.bu.edu/articles/2017/asl-language-acquisition) |
| The US has about **75,300** interpreters and translators (all languages, 2024) and about **6,900** openings a year. Shortages are worst in health care, schools, legal settings and rural areas. *(secondary, BLS)* | Interpreters can't be everywhere. Closer is for the brief everyday moments, never a replacement for an interpreter. | [Maryland ODHH](https://odhh.maryland.gov/asl-interpreter-workforce/) |
| Deaf patients with **direct ASL communication** with their doctor were **more likely to get preventive care**. Without it, many fall back on writing notes or video remote interpreting. | Direct communication changes outcomes, even partially. That is why the *human confirmation* step matters. | [BU SPH](https://www.bu.edu/sph/news/articles/2018/healthcare-language-barriers-affect-deaf-people-too/) · [AAFP 2024](https://www.aafp.org/pubs/afp/issues/2024/1000/graham-center-deaf-community-health-care-needs.html) |
| ASL has its own grammar, and fingerspelling is used mainly for names and English words. | Closer fingerspells names and does **not** fingerspell whole sentences. | [NIDCD](https://www.nidcd.nih.gov/health/american-sign-language) · [PMC10622114](https://pmc.ncbi.nlm.nih.gov/articles/PMC10622114/) |
| In 2022 Snap shipped an **ASL Alphabet Lens**, a fingerspelling learning Lens built with Deaf team members. | The sponsor has already invested in ASL, so Closer extends a direction Snap cares about. | [9to5Mac](https://9to5mac.com/2022/04/07/snapchat-american-sign-language-asl-augmented-reality/) · [Snap newsroom](https://newsroom.snap.com/asl-alphabet-lens) |

**Pitch line (honest):** *Most hearing people who meet a Deaf signer don't sign, and an interpreter isn't there for the hallway, the counter or the first hello. Closer helps with that first exchange: names and a few reviewed phrases, with every uncertain letter shown as uncertain.*

---

## 2. Winners of big company hackathons: interaction, processing, output

Only large, company-run events are included: Meta, Google, Microsoft, Snap's flagship Lensathon, and Stanford TreeHacks with $500k in prizes. "Not on page" means the source didn't say.

### Meta Global AI Developer Hackathon (Oct 26 – Nov 4, 2026)
More than 34,000 applied, 20,000 were approved, and more than 5,300 projects were submitted. A recap reports over $1M in prizes *(secondary)*. Sources: [Meta winners blog](https://dev.meta.ai/resources/blog/meet-the-winners-of-the-meta-global-ai-developer-hackathon) · [DEV recap](https://dev.to/moruku36/the-meta-ai-hackathon-is-over-what-the-winners-of-5367-projects-built-and-what-i-learned-by-glc)

| Project (place) | Interaction | Processing | Output, and what made the execution stand out |
|---|---|---|---|
| **ControlAnything** (Indie 1st) · [repo](https://github.com/Apolotary/controlanything) | Quest 3 passthrough. **Pinch an outlined object**, then ask by voice *or tap a suggestion*. A wrist menu opens when you raise a flat left palm. **Both palms out = stop.** | SAM 3.1 outlines objects. A Muse Spark agent on a laptop writes, deploys and **tests** a device connector, then repairs it. After that, hand frames need no model call. | AR knobs, keys and pads **appear between you and the device**, and code **streams on a card beside the object**. A **"Now" panel** shows layer, object, what the agent is doing and *the next step*. Every card is badged **LIVE / FIXTURE / TEMPLATE**. Checks are graded **seen ✓ / renderer ✓ / acknowledged ✓ / not seen ✗**. A no-hardware **judge path** (`npm run demo:sim`) runs on recorded replays labelled FIXTURE. The README lists measured times (for example 31.6 s from request to working control). |
| **Consai / Punchwalk** (Startup 1st) | The inspector films with Ray-Ban Meta or a phone, **says the defect aloud and points at it**. | Timestamped transcript. SAM 3.1 follows the pointing finger and outlines the defect. The model **verifies each entry against photos**. Items without enough evidence **wait for human review**. | Every punch-list item shows a **photo, the exact video moment, the inspector's own words** and a fix. On a return visit, new footage is compared with the original evidence. |
| **Gatekeeper** (Indie 2nd) | Automatic install guard. | Two models, plus software checks that **validate the AI's claims**. | Verdicts **must cite the code they rely on**. |
| **BasementReady** (Indie 3rd) | Phone walkthrough plus voice notes. | SAM 3.1 tracking, MapAnything and DINOv2 for 3D, then code-based checks. | Staged views **clearly labelled as virtual**. It says what it can't decide ("the city still decides approval"). |
| **Video2URDF** (Indie 5th) | One short phone video. | Agent and SAM 3.1 fit each part and its motion. | **Replays the fitted model over the original footage**. The agent revisits poor fits instead of declaring success. |
| **ORCA** (Startup 3rd) | Spoken request, then **before/after review and approval**. | Proposes edits, then geometric verification and a server re-check. | Before/after model, **approval step**, and only verified options shown. |
| **Synthexis** (Best creative) | Webcam: hand, finger, head and face movements, mapped in plain English or German. | Small local vision models. **Images stay on the machine.** | Recorded automation in FL Studio. |

### Google: Gemma 3n Impact Challenge (Kaggle, 600+ submissions)
Source: [Google blog](https://blog.google/technology/developers/developers-changing-lives-with-gemma-3n/)

| Project (place) | Interaction | Processing | Output |
|---|---|---|---|
| **Gemma Vision** (1st) | Phone **strapped to the chest**, because a cane takes one hand. Uses a **tiny 8BitDo controller or voice**, with no touchscreen menus. Co-designed with the developer's **blind brother**. | On-device Gemma 3n through MediaPipe, with streamed responses "to make the experience fluid". | Not on page (audio implied). |
| **Vite Vere Offline** (2nd) | Images of an everyday task. | Moved from the cloud to on-device. | **Simple step instructions read aloud** by local TTS. |
| **3VA** (3rd) | Pictogram selection, built with a designer who has cerebral palsy. | Fine-tuned locally with MLX. | Rich expressive sentences. |

### Google: Gemini API Developer Competition (2024)
Source: [Google Developers blog](https://developers.googleblog.com/en/announcing-the-winners-of-the-gemini-api-developer-competition/)
**Jayu** won Best Overall (cross-app assistant). **Vite Vere** won Most Impactful and People's Choice: step-by-step guidance for people with cognitive disabilities. **Gaze Link** won Best Android: **eye-tracking input** for ALS, where the model expands a single word into full sentences the patient can choose. **Viddyscribe** won Best Web: audio descriptions woven into video **without disrupting viewing**.

### Microsoft Imagine Cup 2025 World Champion
**Team Argus** (Stanford) won $100,000 for a device that helps people with low vision. Source: [Microsoft](https://blogs.microsoft.com/bayarea/2025/05/13/stanford-students-vie-to-win-the-2025-imagine-cup-with-a-device-to-help-people-with-low-vision/)

### Stanford TreeHacks 2026 ($500k+ in prizes, 1,000+ hackers)
**Shepherd** won the grand prize: a motorized smart cane that **detects obstacles and steers its user**. Judging was on creativity, technical complexity and social impact. Source: [Stanford Daily](https://stanforddaily.com/2026/02/15/12th-annual-treehacks/)

### Snap Lens Fest 2025 Lensathon (Spectacles track, 25 hours, 20 teams of 4)
**Decisionator** came 1st: **point at two objects** and the AI chooses. **CartDB** came 2nd: **look at a barcode** to get nutrition info with voice commentary. **Fireside Tales** came 3rd: collaborative GenAI storytelling. Sources: [Voices of VR #1676](https://voicesofvr.com/?p=15748) · [#1675](https://voicesofvr.com/1675-2nd-place-spectacles-lensathon-team-cartdb-barcode-scanning-nutrition-app) · [Lens Fest 2025](https://ar.snap.com/lensfest-2025)

### Meta Horizon Start Developer Competition 2025 ($1.5M pool, $100k category winners)
**Inkphony** won Best Lifestyle by **turning the objects around you into instruments**. The output is placed on real things, not in a panel. Source: [Meta](https://developers.meta.com/horizon/blog/meta-horizon-start-developer-competition-meet-the-winners/)

---

## 3. Direct competitors: sign language on Spectacles

Source: [Snap Spectacles hackathon showcase](https://developers.snap.com/spectacles/spectacles-community/hackathon-showcase). Most of these events are small, but they are the projects judges will compare Closer with.

| Project | Event / place | What it does | Gap Closer fills |
|---|---|---|---|
| **SnapSign** | RealityShift 2026, Main Track 2nd | Two-way English ↔ fingerspelling. Its own write-up says the halves **weren't integrated** and recognition **printed to the console**. Used VoiceML, which is now deprecated. | One integrated loop with visible letters, confirm/repair, and the ASR Module. |
| **HandSpeaker** | RealityShift, Spectacles 2nd | "Real-time sign language translation using AR-powered dynamic gesture understanding." | Claims full translation. Closer deliberately claims less and shows uncertainty. |
| **SignBridge** | ImmerseGT 2026, Snap AR 3rd | Phone ASR, then **a 3D hand fingerspelling** plus text on the glasses. | One direction only, and fingerspelling only. Closer adds reviewed phrase cards with **face markers**, the partner→wearer direction, and **Echo**. |
| **EchoLens / VisibleVoice / Snaption Live** | TigerVerse 2026 / Care XR 2026 / DubHacks '24 | AR captions of speech. | Captions help a *Deaf wearer*. Closer helps a *hearing wearer* sign back, and the other way round. |
| **SoftEyes** | Care XR 2026, Spectacles winner | Eye-contact guidance as a **soft AR glow around the other person's eyes**. | A gentle in-world cue near the person, not a panel. Closer's letter strip sits beside the partner for the same reason. |

**Takeaway:** "AR sign translator" isn't new, so don't pitch it as new (spec §12 agrees). What is new is the **loop**: wearer speaks → card → partner spells → **no-guess** letters → wearer **confirms** → wearer **signs it back** (Echo) → both people know they understood each other.

---

## 4. What we take from the winners

| # | Pattern in the winners | Where it appears | Closer's version |
|---|---|---|---|
| 1 | **Output carries its evidence.** No bare answers. | Punchwalk (photo + moment + words), Gatekeeper (cites code), Video2URDF (replay over footage) | Every letter tile shows **its confidence ring**. A confirmed word keeps its letters underneath until it merges. Phrase cards show **gloss + 5 sign parameters**, not just a picture. |
| 2 | **A human approves before anything counts.** | ORCA approval, Punchwalk human review | Only **Confirm** makes a word final. **Echo** lets the partner check it back. |
| 3 | **Honesty badges.** | ControlAnything LIVE/FIXTURE/TEMPLATE | A **DEMO / LIVE** badge on every card. **UNREVIEWED** on cards no Deaf reviewer has approved. |
| 4 | **The answer sits on the thing it's about.** | ControlAnything controls between you and the device, Inkphony, SoftEyes glow | Letters **rise from the partner's hand** onto a strip **under their chin**. The sign card and Ghost Hands sit **at the wearer's own hands**. |
| 5 | **One status line that says what's happening and what to do next.** | ControlAnything "Now" panel | A **Now pill** attached to the current focus: icon + verb + next step ("👁 Watching their hands · pinch Confirm when done"). |
| 6 | **Input designed around the body's real constraint.** | Gemma Vision (cane hand), Gaze Link (eyes only) | The wearer's **hands are needed to sign**. So: few, big targets, **auto turn-taking**, and earcons so eyes can stay on the partner. |
| 7 | **Built with people who have lived experience.** | Gemma Vision, 3VA | A **Deaf ASL reviewer** approves cards. A card is never shown as reviewed until they do. Credit them in the README and video (with consent). |
| 8 | **Judges can run it without the hardware.** | ControlAnything judge path with fixtures | **Preview demo tray**: scripted partner clips (MAYA with an unclear letter, ANNA with a double letter, SAM too far away) feed the *real* letter logic. All badged DEMO. |
| 9 | **Measured numbers, not adjectives.** | ControlAnything README timings | README shows the **LEAF pass table**, the **core test count** and the measured time from card to screen. Nothing is claimed unless it was measured. |
| 10 | **Say what it won't do.** | BasementReady ("the city still decides") | A closing line in the Lens and the video: *"ASL only. For quick exchanges, not a replacement for interpreters."* |
