# Continue the Closer build in a new session

## Do these by hand first (about 10 minutes)

1. **Install Lens Studio 5.25.1.** Run the installer from lensstudio.com/download (licence already accepted). CLAD needs 5.25 or later.
2. **Create the project.** Lens Studio → Home → *I'm building for* **SPECS** → **Base Template** → **File > Save As** → save to a *temporary* folder, for example `Desktop\New folder\closer-tmp`.
3. **Close Lens Studio** and move everything inside the saved project folder (the `.esproj`, `Assets/`, `Packages/` and so on) into `Desktop\New folder\closer\`. If Lens Studio wrote a `.gitignore`, merge its lines into ours.
4. **Reopen** `closer\<name>.esproj` in Lens Studio and leave it open. Check *AI Assistant > AI Model Context Protocol (MCP) > Configure Server* says **Server running**.
5. In Lens Studio choose **File > Show Project in Terminal**, run `claude`, trust the folder, and choose **"Use this and all future MCP servers in this project"**.
6. Check `/mcp` shows `lens-studio` connected and `/plugin` lists `ls-clad` (already installed at user scope).

## Then paste this prompt

```
Continue the Closer project (Learn AR with SPECS Round 2, deadline 7 Dec 2026 5PM ET).
Read in this order, and don't re-research anything already decided:
CONTINUE.md, ROADMAP.md (tiers + status), docs/COMPETITION.md (rules), docs/EXPERIENCE.md
(flow, 3 layers, Liquid Light, placement, Sign Path), docs/BUILD_STORY.md (running story + tool log).
Facts: core/ is a tested TypeScript brain (62 tests; `cd core && npm run check`). Chosen wow =
Sign Path to Partner (core/src/signPath.ts). CLAD ls-clad 1.1.0 and the plan-lens skill are installed.
Rules: no AI co-author lines in commits; log every Snap/Devpost tool use with real numbers in
docs/BUILD_STORY.md (story + usage table) and docs/SPONSOR_TECH.md; never invent metrics.
Next: (1) commit the new Lens Studio project files at the repo root; (2) confirm lens-studio MCP and
CLAD work (/lens-studio-router); (3) tell me to run plan-lens. It's learner-led, so I answer the
interview; I prepared with docs/PLAN_LENS_PREP.md; (4) after the brief is approved, build T3→T6 per ROADMAP via CLAD,
using `cd core && npm run sync:lens` so the Lens runs the tested core, with LEAF tests per done
criterion. When context gets full, stop at a clean point, commit, and update CONTINUE.md.
```

## Where things stand (1 Dec 2026)

- ✅ T1 foundation: `core/` (62 tests), docs, private repo github.com/ashfaqstu/closer
- ✅ Chosen wow: **Sign Path to Partner**
- ✅ CLAD plugin and `plan-lens` skill installed
- ⏳ Lens Studio install, SPECS project, plan-lens interview (yours), CLAD build
- ⚠ GitHub Actions run hit `startup_failure`, most likely an account billing or minutes issue. Tests pass locally.
- ⚠ Before submitting: invite testing@devpost.com and jholmes@devpost.com to the private repo
