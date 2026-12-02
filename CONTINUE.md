# Continue the Closer build in a new session

Deadline **7 Dec 2026, 5 PM ET**. Live Review **3 Dec, 12 PM ET** (post a WIP clip to Discord `#devpost-learn-feedback` before then).

## Where things stand (end of 1 Dec, session 2)

- ✅ T1 core: 62/62 tests (`cd core && npm run check`). Chosen wow: Sign Path to Partner.
- ✅ Toolchain verified by CLAD's router gate through the MCP: Lens Studio 5.25.1.26112106, the repo's `closer.esproj` open, target Spectacles, packages **InteractionKit / UIKit / Motion 4.0** (new names, not legacy `Spectacles*`).
- **Decision (2 Dec): build without signing in.** You chose to finish as much as possible unsigned and add the sign-in features only if the SPECS account gets verified (the phone number is saved but can't be verified in your country). Until then the build **defaults to the fallbacks**: quick-phrase chips + a labelled "Say: My name is Rafi" demo button instead of ASR; the deterministic phrase resolver instead of Remote Service Gateway; primitives, line-art glyph tiles and offline `build-sfx`/`build-music` sounds instead of AI-generated meshes/images. Keep thin adapter hooks (`conversation.asr(text, isFinal)`) so ASR/RSG can be plugged in later without touching the UI.
- ✅ `plan-lens` skill restored (files were deleted from disk, cause unknown; now also a plain copy in `.claude/skills/`).
- ⏳ Next: T2 plan-lens interview (yours), then T3→T6 build.
- ⚠ Before submitting: invite testing@devpost.com and jholmes@devpost.com to the private repo.

## Do these by hand first

1. ✅ Done: `.agents` restored. `.claude/skills/plan-lens` is now a plain local copy (gitignored) instead of the junction, which had stopped resolving. If `plan-lens` ever goes missing again, re-copy `.agents/skills/plan-lens` there.
2. Keep `closer\closer.esproj` open in Lens Studio. Signing in is optional for now (see the decision above).
3. Start Claude **inside `closer\`** (*File > Show Project in Terminal* → `claude`). Check that `/mcp` shows `lens-studio` and that `plan-lens` is in the skill list.

## Session A: plan-lens (paste this)

```
Closer project (Learn AR with SPECS). Read only CONTINUE.md. Don't read other docs
unless the plan-lens skill needs a fact; docs/EXPERIENCE.md is the design source.
Run plan-lens now. It's learner-led, so I answer the interview myself (I prepared with
docs/PLAN_LENS_PREP.md). When I approve the brief: commit devpost/design-brief.md,
add a row to the docs/BUILD_STORY.md usage table and fill docs/SPONSOR_TECH.md row 1
with real numbers (interview minutes, done-criteria count, scope cuts). No AI co-author
lines in commits. Then update CONTINUE.md and stop.
```

## Session B: build T3→T6 (paste this, after clearing the chat)

```
Read devpost/design-brief.md and build it for SPECS. Follow the brief closely. Get the
basic flow working first, then add detail. Write and run LEAF tests for each done
criterion, and tell me which pass.
Context (read only when needed): ROADMAP.md sections T3–T6 for the task list;
docs/EXPERIENCE.md §3–5 for placement/visuals. Use the tested core: `cd core && npm run
sync:lens` → Assets/Scripts/CloserCore, with one CloserController component that owns a
Conversation and renders from snapshot(); the UI never decides what is final.
Packages are the 4.0 InteractionKit/UIKit (not legacy Spectacles*).
Lens Studio is NOT signed in (by choice): don't use ASR, Remote Service Gateway, or
AI mesh/image generation. Use the fallbacks in CONTINUE.md and keep the ASR hook.
Rules: no AI co-author lines in commits; log every Snap tool use with real numbers in
docs/BUILD_STORY.md (usage table) and docs/SPONSOR_TECH.md; never invent metrics.
Commit after each tier. When context gets full, stop at a clean point, commit, and
update CONTINUE.md with a short prompt for the next session.
```
