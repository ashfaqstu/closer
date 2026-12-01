# Learn AR with SPECS — Round 2: rules analysis

Source: the hackathon Overview, Official Rules and Resources pages at learn-specs.devpost.com, plus the skill pack at github.com/challengepost/learn-specs. Both read on 1 Dec 2026. Where this file and the Official Rules disagree, the Official Rules win.

## The essentials

| Item | What the rules say |
|---|---|
| Sponsor / admin | Snap Inc. / Devpost |
| What to build | A **new** AR Lens for Snap Spectacles, **planned with the Devpost Learn skill pack** (`plan-lens`) and **built via the CLAD plugin, Lens Studio and the Lens Studio MCP** |
| Where it must run | **Lens Studio preview.** Glasses are not needed and are not used for judging |
| Submission window | 10 Nov 2026 12:00 PM ET → **7 Dec 2026 5:00 PM ET** (22:00 UTC) |
| Judging | 8–15 Dec 2026. Winners around 17 Dec |
| Live Project Review | **Thu 3 Dec, 12:00 PM ET** (17:00 UTC), on Zoom. To get a live review, post in Discord `#devpost-learn-feedback` with the tags "Learn AR with SPECS" and "Will It Ship" |
| Prizes | 1st $1,250 · 2nd $750 · 3rd $500, plus a newsletter feature and socials. Every eligible entry gets a Devpost Learn badge and a Discord role |
| Team | Solo or team. One Representative submits |

## Submission checklist

- [ ] The repo is **the Lens Studio project folder** (the one with the `.esproj`). It contains the project files **and the `devpost/` folder** that plan-lens writes (`devpost/design-brief.md`).
- [ ] **The repo is private, so share it** before the deadline with **testing@devpost.com** and **jholmes@devpost.com** (GitHub → Settings → Collaborators → invite by email). *Only you can send these invites.*
- [ ] A text description of the features and how they work.
- [ ] A demo video **under 3 minutes**, **public on YouTube**, that **includes a screen recording of the Lens running in Lens Studio preview**. No third-party trademarks and no copyrighted music unless you have permission.
- [ ] The Lens installs and **runs consistently in preview** and does what the video and text claim.
- [ ] Disclose any pre-existing code that isn't a standard tool, template or asset (see "Disclosure" below).
- [ ] Everything is in English.

## How it is judged

**Stage 1 is pass/fail.** Did the entry reasonably use the required tools and meet the requirements? Missing `devpost/`, a video without preview footage, or a Lens not built through CLAD all risk failing here.

**Stage 2 has four equally weighted criteria.** Ties are broken in this order, so the first one listed matters most:

| Criterion | The rules' question | What Closer does to score |
|---|---|---|
| **Design** (tie-break #1) | "Does the project deliver a complete, coherent product experience, not just a technical proof of concept?" | One end-to-end loop, *introduce yourselves*: speak → sign card → their turn → letters → confirm → sign it back. Placement follows the SPECS comfort numbers. Content appears when needed and gets out of the way. Every state has an honest label. |
| **Technical Implementation** | "How well is the project built and how well did it use CLAD, Lens Studio, and the Lens Studio MCP?" | A LEAF test for each done criterion, with a pass table in the README. A tested core (53 unit tests) synced into the Lens. A sponsor-tech ledger ([SPONSOR_TECH.md](SPONSOR_TECH.md)) shows each Snap tool and what it did for the build. |
| **Innovation / Idea** | "How creative and novel… does the project differ from existing concepts?" | Not "AR sign translator", which already exists ([RESEARCH.md](RESEARCH.md) §3). Closer is a **two-way loop with human confirmation**: a no-guess letter strip, an *Echo* that signs the word back, and sign cards that show the face marker as well as the hands. |
| **Presentation** | "Does the video clearly demonstrate the project working end-to-end? … what problem is solved, who it's for, and why it matters?" | The 3-minute script in [ROADMAP.md](../ROADMAP.md) Tier 9. Problem in 20 s, then one continuous preview take of the loop, then the honesty and privacy close. |

The rules also allow judging by "automated AI-driven analysis". A clear README, a brief, and a LEAF pass table help there.

## Rules that change the original spec

The product spec (v1.0, 30 Nov) was written for real glasses. The competition is judged in preview, so these spec decisions change:

| Spec said | Competition reality | Decision |
|---|---|---|
| §11 "Prove the camera can see the partner's hand first. Do not reverse this order." | No glasses are used for judging, and preview **cannot do live camera vision**. | Hardware proof becomes **post-hackathon** (Tier 10). In preview, a **labelled scripted partner** stands in for the camera and feeds the real letter logic. |
| §07–08 Python FastAPI + MediaPipe recognition backend | Can't be shown in preview, and takes days to build. | Cut from the competition build. The `LetterBuffer` interface is ready for it later. |
| §03 Pinch/palm controls | Preview drives **standard SIK interactions with the mouse only**. Custom poses, two-hand gestures and hand speed can't be shown. | Big pinch buttons only. No "both palms out" stop gesture in the demo. |
| §05 ASR Module for speech | "Voice may not work in the preview. Pair every voice action with a button." | ASR stays, plus **quick-phrase chips** that do the same job, plus labelled demo utterances. |
| §08 OpenAI via Remote Service Gateway | "AI answers… plan a hard-coded answer as a fallback." | Optional. It only maps English to an approved phrase ID, and the deterministic resolver always works offline. |
| §10 Privacy | The skill pack says not to build Lenses that **record, identify or follow people** without consent. | Closer never records or identifies. Capture is session-only, with a consent card and a partner notice. In preview the partner is scripted, so no real person is captured. Record this under *Risks* in the brief. |

## The required workflow (do this exactly)

1. Install Lens Studio **5.22+**. If CLAD sign-in fails on 5.24, use **5.23.2**. Create **SPECS → Base Template → File > Save As**.
2. With the project open in Lens Studio, start the coding agent **inside the project folder** (the one with `.esproj` and `.mcp.json`). Approve the `lens-studio` MCP server.
3. Install CLAD for your agent: https://developers.specs.com/docs/clad
4. In the project folder, run `npx skills add challengepost/learn-specs --all -y`.
5. Say **`plan-lens`**. It takes 20–30 minutes and writes `devpost/design-brief.md`. **You answer the interview.** The skill is learner-led by design, so nobody else can fill it in for you. Use [PLAN_LENS_PREP.md](PLAN_LENS_PREP.md) to think through your answers beforehand.
6. Clear the chat, then: *"Read devpost/design-brief.md and build it for SPECS. Follow the brief closely. Get the basic flow working first, then add detail. Write and run LEAF tests for each done criterion, and tell me which pass."*
7. Judge it with the brief's *After the build* checklist. Iterate with design notes, not code.

The FAQ also answers "Can I build without the AI agent?" with **"No."** Agent use through CLAD is required, and it is scored under Technical Implementation.

## Disclosure

The rules allow standard tools, templates, Lens Studio assets and AI coding assistants. They require disclosure of "any other pre-existing code". Closer's own code (`core/`) was written during the submission period (from 1 Dec 2026). The product spec PDF is the team's own planning document from 30 Nov 2026, also inside the window. List any third-party assets, such as hand models or sounds, in the README credits.

## Eligibility notes

The rules exclude residents of OFAC-sanctioned regions, Brazil and Quebec, as well as sponsor and Devpost staff and judges. Entrants must be at least the age of majority. Prize payment needs a W-9 or W-8BEN.
