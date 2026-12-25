> 🌐 **English** | [Português (BR)](./README.pt-BR.md)

# 🛡️ Universal Agent Standards Engine

> **Discover, sync, and enforce custom coding & UX standards across Claude Code, Cursor, Codex, Antigravity (AGY), GitHub Copilot, and CI/CD pipelines.**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Node: >=18](https://img.shields.io/badge/Node->=18-green.svg)](https://nodejs.org/)
[![Agent Skills](https://img.shields.io/badge/Agent%20Skills-agentskills.io-0ea5e9.svg)](https://agentskills.io)
[![SkillsMP](https://img.shields.io/badge/Marketplace-SkillsMP-111827.svg)](https://skillsmp.com/creators/apenasgabs#repo-agent-standards)
[![Compatible: Claude Code](https://img.shields.io/badge/Compatible-Claude%20Code-purple.svg)](https://docs.anthropic.com/en/docs/agents-and-tools/claude-code/overview)
[![Compatible: Cursor](https://img.shields.io/badge/Compatible-Cursor-black.svg)](https://cursor.com)

---

## 🤖 Install as Agent Skills (1-Line Setup)

Install all 3 `agentskills.io`-compliant skills into **Claude Code, Cursor, Codex, Antigravity (AGY)**, or any compatible coding agent:

```bash
npx skills add ApenasGabs/agent-standards
```

### Included Skills

| Skill | Focus | What It Does |
|---|---|---|
| [`agent-standards`](./skills/agent-standards/SKILL.md) | **Standards & 3-Axis PR Review** | Auto-discovers repo conventions, syncs `AGENTS.md`, `CLAUDE.md`, `.cursorrules`, and Copilot instructions from `agent.config.json`, and runs deterministic **Spec + Standards + UX** reviews. |
| [`ux-reviewer`](./skills/ux-reviewer/SKILL.md) | **Binary Visual PR Gate** | Independent UI/UX reviewer that renders affected routes across `375px / 768px / 1440px` and `light / dark` themes, inspects real screenshots, and issues an **Approved / Rejected** verdict with anti-slop and WCAG checks. |
| [`ux-auditor`](./skills/ux-auditor/SKILL.md) | **Exploratory UX Audit & `--guide`** | 4-phase usability auditor combining `controlMap` spatial analysis, hidden tabs/modals, and 6 UI states into a **0–3 severity** backlog report — plus `--guide` to generate a GitHub-ready visual product manual. |

---

## 🌪️ The Problem: AI Rule Drift & Blind Reviews

Every AI coding assistant invented its own instruction format:
- **Antigravity / Codex**: `AGENTS.md` + `SKILL.md`
- **Claude Code**: `CLAUDE.md`
- **Cursor**: `.cursorrules`
- **GitHub Copilot**: `.github/copilot-instructions.md`

This creates three recurring failure modes:
1. **Standards Drift**: Updating a convention in one agent file leaves the others outdated.
2. **Rigid Boilerplate**: Opinionated templates clash with existing repositories and legacy codebases.
3. **Blind Reviews**: Traditional linters check syntax, but never verify whether a PR **actually fulfilled the issue spec** or whether the rendered UI is usable on mobile and dark mode.

---

## ✨ The Solution: Single Source of Truth + 3-Axis Review

`agent-standards` turns your repository into its own **Single Source of Truth (SSOT)**:

```mermaid
flowchart TD
    subgraph INPUT ["1. Repository Auto-Discovery"]
        Repo["Source Code + package.json + tsconfig"]
        Discover["agent-standards discover"]
    end

    subgraph CONFIG ["2. Unified Manifest"]
        Config["agent.config.json<br/>(Your project's actual rules)"]
    end

    subgraph OUTPUT ["3. Multi-Agent Sync"]
        Sync["agent-standards sync"]
        AGY["AGENTS.md (AGY / Codex)"]
        Claude["CLAUDE.md (Claude Code)"]
        Cursor[".cursorrules (Cursor)"]
        Copilot[".github/copilot-instructions.md"]
    end

    subgraph REVIEW ["4. 3-Axis Audit"]
        ReviewCmd["agent-standards review"]
        SpecAxis["Spec Axis: Issue/PR Compliance"]
        StandardsAxis["Standards Axis: Code Rules"]
        UxAxis["UX Axis: Static + Rendered Audit"]
        Report["Review Report"]
    end

    UxAudit["agent-standards ux-audit"]

    Repo --> Discover
    Discover --> Config
    Config --> Sync
    Sync --> AGY
    Sync --> Claude
    Sync --> Cursor
    Sync --> Copilot

    Config --> ReviewCmd
    ReviewCmd --> SpecAxis
    ReviewCmd --> StandardsAxis
    ReviewCmd --> UxAxis
    UxAudit --> UxAxis
    SpecAxis --> Report
    StandardsAxis --> Report
    UxAxis --> Report
```

---

## 🚀 Quickstart (CLI)

No signups, subscriptions, or paid API keys required:

```bash
# 1. Inspect the current repository, generate agent.config.json, and sync all agent docs
npx @apenasgabs/agent-standards init

# 2. Preview the detected technical profile without writing files
npx @apenasgabs/agent-standards discover

# 3. Re-sync AGENTS.md, CLAUDE.md, .cursorrules, and Copilot instructions
npx @apenasgabs/agent-standards sync

# 4. Run 3-axis code review on the active branch
npx @apenasgabs/agent-standards review --base origin/main

# 5. Run rendered UX audit across routes, themes, and viewports
BROWSERLESS_HOST=<host:port> BROWSERLESS_TOKEN=<token> \
  npx @apenasgabs/agent-standards ux-audit --url https://app.example.dev --routes /,/settings
```

*(You can also run locally with `--local` using your machine's Chromium, or via `npx github:ApenasGabs/agent-standards <command>`.)*

---

## 📦 Built-in Presets

| Preset | Stack / Focus | Core Guidelines |
|---|---|---|
| **`frontend-react`** | React 19 / Next.js / Vite | Arrow functions, no explicit `any`, `data-testid` on interactive controls, Tailwind/daisyUI tokens, XSS protection. |
| **`scraping-crawler`** | SimpleCrawl / Playwright / Cheerio | **HTTP-first, browser-fallback** strategy (Cheerio for SSR, Playwright for CSR), modular `BaseScraper` with separated selectors & mappers. |
| **`java-spring`** | Java 17+ / Maven / Gradle / Spring Boot | Layered architecture (`Controller → Service → Repository → Model`), Record DTOs, Bean Validation, SLF4J, JUnit 5. |
| **`go-service`** | Go Modules / Gin / Fiber / Echo / CLI | Idiomatic error wrapping (`%w`), `context.Context` first parameter, `signal.NotifyContext`, structured logging (`slog`). |
| **`minimal`** | Any stack / Universal | Clean code hygiene, no residual `console.log`, no empty `catch`, no hardcoded secrets. |

---

## 🛠️ Configuration (`agent.config.json`)

```json
{
  "$schema": "https://raw.githubusercontent.com/ApenasGabs/agent-standards/main/schema.json",
  "preset": "frontend-react",
  "rules": {
    "functions": "arrow-only",
    "typescript": {
      "noExplicitAny": true,
      "preferInterfaces": true
    },
    "ui": {
      "preferred": "daisyui",
      "requireDataTestId": true
    },
    "security": {
      "blockInnerHTML": true,
      "blockHardcodedSecrets": true
    },
    "cleanCode": {
      "blockConsoleLog": true,
      "blockEmptyCatch": true
    }
  },
  "docsSync": ["AGENTS.md", "CLAUDE.md", ".github/copilot-instructions.md", ".cursorrules"]
}
```

### Folder Overrides
```json
{
  "overrides": [
    { "paths": ["src/**"], "rules": { "cleanCode": { "blockConsoleLog": false } } }
  ]
}
```

Evaluation always reads the **base branch's** config so a PR cannot weaken its own guardrails.

| Status | Exit Code | Meaning |
|---|---|---|
| 🟢 Approved | `0` | No blocking issues or pending items |
| 🟡 Pending Confirmation | `0` | Spec item, warning, or CI status needs reviewer confirmation |
| 🔴 Rejected / Needs Fixes | `1` | Blocking violation or failing CI |
| 🔴 Rejected / Inconclusive | `2` | Empty diff, missing base, invalid config, or unreadable issue |

---

## 🎨 UX Axis & Product Guide Generator

Bad UI rarely shows up in a code diff — it shows up on screen. The UX Axis combines three layers:

### 1. Static Diff Rules (`rules.ux.*`)
- `blockImportant` (🔴): blocks `!important` in CSS and inline styles.
- `blockHardcodedColors` (🟡): flags raw hex/`rgb()`/`hsl()` and arbitrary Tailwind colors outside token definitions.
- `blockSlopPatterns` (🟡): catches generic AI aesthetics (purple/pink gradients, decorative `backdrop-blur`, `shadow-2xl`, `border-l-4`, `bg-clip-text`).
- `blockEmojiInUi` (🟡): flags emojis in JSX controls and accessibility attributes.
- `requireAccessibleIconButton` (🟡): requires `aria-label`, `title`, or `sr-only` on icon-only buttons.
- `blockArbitraryValues` (🟡): flags off-scale spacing, radius, and typography: arbitrary Tailwind (`p-[13px]`, `text-[11px]`, `rounded-[10px]`), raw CSS (`padding: 13px` in `.css`/`.scss`/`.sass`/`.less` and in Vue/Svelte/Astro/HTML `<style>` blocks or `style="…"`), and `style={{ padding: 16 }}`. `env()`, `var()`, `theme()`, `[--token]`, `0`, and token definitions (`--x:`, `$x:`, `@x:`) pass.
- `requireUiPrimitives` (🟡): flags UI primitives rebuilt outside the app's kit: hand-made `fixed inset-0` overlays, custom `<dialog>`, and raw `<button>` in files that already import `Button`. Kit files are exempt (`components/ui/`, `src/ui/`, `lib/ui/`, `packages/ui/`, `shared/ui/`, `primitives/`, `design-system/`, and primitive files such as `Modal.tsx` or `Drawer/index.tsx`); use `overrides` for a kit elsewhere.

These two rules measure an app's coherence with itself, not across apps. Since `review` only evaluates added lines, they act as a ratchet: legacy code doesn't fail, but new code can't make it worse.

### 2. Rendered Audit (`ux-audit`)
Renders every `route × theme × viewport` (`375×812`, `768×1024`, `1440×900` by default) and checks:
- 🔴 horizontal overflow, uncaught page exceptions, broken routes / unexpected login redirects, unapplied viewports;
- 🟡 touch targets `< 44×44px` or spacing `< 8px`, mobile inputs `< 16px`, missing accessible names / `alt` / `lang`, WCAG contrast `< 4.5:1`, sticky headers `> 35%` of viewport, nested bordered cards, generic CTA labels (`OK`, `Submit`), unexplained disabled controls, and `console.error`;
- 🧭 **Spatial Control Map (`signals.controlMap`)** persisted in `.ux-review/ux-report.json` (coordinates, region, visual group, `aboveFold`, `inThumbZone`) for functional cohesion analysis.

### 3. GitHub-Ready Product Manual (`--guide`)
Pass `--guide` to `ux-audit` to generate a clean visual product guide (`docs/guide/README.md` + `docs/guide/assets/*.png`) with zero technical audit clutter:

```bash
npx @apenasgabs/agent-standards ux-audit --url https://app.example.dev --routes /,/inventory --guide
```

- **Numbered visual callouts (1-to-1 sync)**: highlights up to 6 primary actions per screen directly on guide screenshots using collision-free numbered badges (`1`, `2`, `3`...) synchronized with the Markdown **How to use** steps, while keeping clean audit screenshots untouched.
- **Friendly route titles & guided flows**: optionally configure `ux.guide.routeTitles` (overrides dynamic empty-state headings) and `ux.guide.flows` (multi-step `click`/`fill` sequences with one annotated screenshot per step) in `agent.config.json`, with 100% automatic fallback and zero private IPs or technical data leaked.
- **Single file by default**; automatically splits into `README.md` + `features/<slug>.md` when routes exceed `6` (`--guide-split <n>`).
- **Native GitHub rendering**: uses `<picture>` with `prefers-color-scheme` for light/dark screenshots and collapsible `<details>` for secondary viewports.

### 4. Visual Skills & Modular Standards
Non-mechanical UX judgment is powered by [`standards/ux/`](./standards/ux/index.md) (`UX-COH-*`, `UX-SPA-*`, `UX-GRP-*`, `UX-ACT-*`, `UX-FLW-*`, `UX-MOB-*`, `UX-A11Y-*`, `UX-STA-*`, `UX-COPY-*`) together with [`skills/ux-reviewer`](./skills/ux-reviewer/SKILL.md) and [`skills/ux-auditor`](./skills/ux-auditor/SKILL.md).

---

## 🎯 Design Diff — Deterministic Re-skin Gate

Ask an agent to "only change the color palette" of an approved prototype and it often redraws the screen: new typography, moved CTAs, a different viewport, or even a screenshot pasted over the original tree. It then reviews its own output and says it kept "100% of the structure". `design-diff` replaces that self-assessment with a structural comparison of two FigCraft files (`.figcraft` zip or `document.json`), with no LLM and no dependencies:

```bash
npx @apenasgabs/agent-standards design-diff --base v1.figcraft --head v1-blue.figcraft
```

In `--mode reskin` (the default), only color may change:

- ✅ **Allowed:** solid and gradient paints in fills/strokes (color, stops, opacity, solid ↔ gradient), text fills, page backgrounds, bindings to an existing `color` variable, values of `color` variables, paint styles, and the opacity/blend of image paints (hiding an image with `visible: false` or `opacity: 0` blocks).
- 🔴 **Blocking:** added/removed/reordered nodes or pages, `type`/`parent`/`children`, geometry and layout (`transform`, `width`, `height`, `layout`, `corners`, stroke weight…), text (`characters`), typography and document fonts, images (paint content, `imageIndex` and, when both inputs are `.figcraft`, the image bytes in the zip) and vectors, non-color variables or new variables/modes, duplicate ids, non-paint styles, any paint type outside solid/gradient, and any unrecognized property (fail-closed). Malformed input exits `2`, never `0`.
- 🟡 **Warning:** renamed nodes or variables.

The report (`DESIGN_DIFF_REPORT.md`, or `--output`) groups findings by rule with the node path, lists every allowed color change (before → after) and flags when more than half of the base tree is gone, the typical sign of a screen rebuilt from scratch. Use `--json` for machines. Exit codes: `0` only color changed, `1` something else changed, `2` invalid input.

> The head must be a **copy of the base file** (node ids are preserved on duplicate). Export both files locally first; the command does not fetch from a FigCraft Hub server.

---

## 🌐 Global Profiles & CI/CD

Share baseline rules across multiple repositories using global profiles (`profiles/`):

```bash
npx @apenasgabs/agent-standards review --profile <name> --ux-audit auto
```

Add automated PR checks in `.github/workflows/spec-review.yml`:

```yaml
name: Spec & Standards Review

on: [pull_request]

jobs:
  review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Run Code Review
        run: npx @apenasgabs/agent-standards review --base origin/main
```

For full documentation of global profiles, auto-discovery (`"auto"` for `baseUrl`/`themes`/`login`), and optional orchestrator dispatch (`--dispatch`), see the [Portuguese documentation](./README.pt-BR.md).

---

## 📄 License

Distributed under the [MIT License](./LICENSE). Built by [Gabriel Rodrigues (@ApenasGabs)](https://github.com/ApenasGabs).
