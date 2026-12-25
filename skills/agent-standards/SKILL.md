---
name: agent-standards
description: "Universal Agent Standards Engine for AI coding agents. Use when discovering repository coding conventions, syncing AGENTS.md, CLAUDE.md, .cursorrules, and GitHub Copilot instructions from a single config, or running 3-axis PR code review (Spec compliance, Standards, and UX)."
license: MIT
compatibility: "Requires Node.js >=18 and git. Optional Playwright or Browserless for rendered UX audits."
metadata:
  author: ApenasGabs
  version: "0.1.0"
---

# Universal Agent Standards Engine

This skill enables any AI coding agent (Claude Code, Cursor, Codex, Antigravity/AGY, GitHub Copilot) to auto-discover repository coding standards, keep agent instruction files in sync from a single source of truth (`agent.config.json`), and run deterministic 3-axis pull request reviews (Spec, Standards, and UX).

---

## 1. Available CLI Commands

Run the engine in any repository:

```bash
# 1. Inspect the repository, generate agent.config.json, and sync agent docs
npx @apenasgabs/agent-standards init

# 2. Preview the detected technical profile (framework, UI, test runner, function style)
npx @apenasgabs/agent-standards discover

# 3. Sync AGENTS.md, CLAUDE.md, .cursorrules, and .github/copilot-instructions.md
npx @apenasgabs/agent-standards sync

# 4. Run 3-axis code review (Spec, Standards, UX, and CI status)
npx @apenasgabs/agent-standards review --base origin/main

# 5. Run rendered UX audit across routes, themes, and viewports (375px / 768px / 1440px)
npx @apenasgabs/agent-standards ux-audit --routes /affected-route

# 6. Generate a GitHub-ready visual product manual alongside the UX audit
npx @apenasgabs/agent-standards ux-audit --url https://app.example.dev --routes /,/dashboard --guide

# 7. Re-skin gate: prove that a recolored copy of an approved design changed only colors
npx @apenasgabs/agent-standards design-diff --base approved.figcraft --head recolored.figcraft
```

When a task asks to change only colors, palette, or theme of an existing design, deliver the head as a copy of the base file and only report it as done when `design-diff` exits `0` (exit `1` lists every non-color change; exit `2` means invalid input).

---

## 2. How Auto-Discovery Works

Instead of enforcing rigid opinions, the engine inspects the target repository:
1. Reads `package.json` to detect frameworks (React, Vue, Svelte, Next.js), UI libraries (Tailwind, daisyUI, shadcn), test runners (Vitest, Jest, Playwright), and scraping/crawler stacks.
2. Reads `tsconfig.json` to detect TypeScript strictness.
3. Samples `src/` to infer the prevailing function style (`arrow` vs `traditional`).
4. Generates a unified `agent.config.json` manifest and compiles synchronized rule files for each supported agent without overwriting hand-written docs (unless `--force` is passed).

---

## 3. The 3 Review Axes

1. **Axis 1 — Spec Compliance (`Spec`)**
   - Extracts requirements from a GitHub Issue/PR, spec file (`--task docs/spec.md`), or inline description.
   - Maps each requirement against the active `git diff` with file paths and line references.
   - Flags missing acceptance criteria or unintended scope creep.

2. **Axis 2 — Coding Standards (`Standards`)**
   - Audits strictly against the rules defined by the base branch's `agent.config.json` or agent docs (`AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md`), preventing a PR from weakening its own rules.
   - Reports exact file, line number, and violated rule.
   - Exit codes: `0` (Approved or Pending confirmation), `1` (Rejected / blocking violations or failing CI), `2` (Inconclusive review).

3. **Axis 3 — UX (`UX`)**
   - Runs static `rules.ux.*` checks on the diff (`!important`, hardcoded colors outside tokens, generic AI "slop" styling, emoji in UI controls, icon-only buttons without accessible names).
   - Incorporates `.ux-review/ux-report.json` generated for the same commit by `ux-audit`.
   - Visual judgment (hierarchy, slop, microcopy, states) is handled by the companion skills `skills/ux-reviewer` (binary PR gate) and `skills/ux-auditor` (exploratory improvement audit).
