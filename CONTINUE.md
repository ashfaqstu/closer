# Continue the Closer build in a new session

## Do these by hand first (about 2 minutes)

1. ✅ Lens Studio 5.25.1 is installed, and the SPECS Base Template project is committed at the repo root (`closer.esproj`).
2. In Lens Studio, choose **File > Open Project** → `Desktop\New folder\closer\closer.esproj`. This is the repo copy, *not* `closer-tmp`. Leave it open.
3. Check *AI Assistant > AI Model Context Protocol (MCP) > Configure Server* says **Server running**. You can delete `closer-tmp` afterwards.
4. In Lens Studio choose **File > Show Project in Terminal**, run `claude`, trust the folder, and choose **"Use this and all future MCP servers in this project"**.
   ⚠ Claude must start **inside `closer\`**, not `Desktop\New folder`. On 1 Dec a session started one folder up and saw neither the `lens-studio` MCP (`closer\.mcp.json`) nor the `plan-lens` skill (`closer\.claude\skills\`). Only the user-scope CLAD plugin loaded.
5. Check `/mcp` shows `lens-studio` connected and `/plugin` lists `ls-clad` (already installed at user scope).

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
Next: (1) the SPECS project is already committed at the repo root (commit ca58592); (2) confirm lens-studio MCP and
CLAD work (/lens-studio-router); (3) tell me to run plan-lens. It's learner-led, so I answer the
interview; I prepared with docs/PLAN_LENS_PREP.md; (4) after the brief is approved, build T3→T6 per ROADMAP via CLAD,
using `cd core && npm run sync:lens` so the Lens runs the tested core, with LEAF tests per done
criterion. When context gets full, stop at a clean point, commit, and update CONTINUE.md.
```

## Where things stand (1 Dec 2026)

- ✅ T1 foundation: `core/` (62 tests), docs, private repo github.com/ashfaqstu/closer
- ✅ Chosen wow: **Sign Path to Partner**
- ✅ CLAD plugin and `plan-lens` skill installed
- ✅ Lens Studio 5.25.1 installed. SPECS Base Template project at the repo root
- ⏳ plan-lens interview (yours), then the CLAD build
- ⚠ GitHub Actions run hit `startup_failure`, most likely an account billing or minutes issue. Tests pass locally.
- ⚠ Before submitting: invite testing@devpost.com and jholmes@devpost.com to the private repo
