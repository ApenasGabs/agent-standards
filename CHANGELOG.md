# 📝 Changelog

Todas as mudanças notáveis deste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/),
e este projeto adere ao [Semantic Versioning](https://semver.org/lang/pt-BR/).

## [1.3.0](https://github.com/ApenasGabs/agent-standards/compare/v1.2.0...v1.3.0) (2026-12-25)

### ✨ Features

* **design-diff:** gate determinístico de re-skin para arquivos .figcraft (Refs [#40](https://github.com/ApenasGabs/agent-standards/issues/40)) ([1d1a160](https://github.com/ApenasGabs/agent-standards/commit/1d1a1608a6b2d45725c89097ae39e58d389419d6))

### 🐛 Bug Fixes

* **design-diff:** bloquear imagem ocultada e validar bound/style/prototype (Refs [#40](https://github.com/ApenasGabs/agent-standards/issues/40)) ([8ef8d0d](https://github.com/ApenasGabs/agent-standards/commit/8ef8d0da98f543e0570f8377ac635bc20fef1e9b))
* **design-diff:** comparar ocultação de imagem posição a posição (Refs [#40](https://github.com/ApenasGabs/agent-standards/issues/40)) ([2b4d675](https://github.com/ApenasGabs/agent-standards/commit/2b4d675d3aece700778749f144dca283cedea3a2))
* **design-diff:** tornar o gate fail-closed e mapear entrada malformada para saída 2 (Refs [#40](https://github.com/ApenasGabs/agent-standards/issues/40)) ([baf188d](https://github.com/ApenasGabs/agent-standards/commit/baf188d81e9738b8af0719f1347a027f771fb442))

### 📚 Documentation

* **design-diff:** detalhar allowlist de paints, ligações e bytes de imagem (Refs [#40](https://github.com/ApenasGabs/agent-standards/issues/40)) ([504f899](https://github.com/ApenasGabs/agent-standards/commit/504f899b68e04296451d42683d9d0eb5d6796b87))
* **design-diff:** documentar o gate de re-skin no README e na skill (Refs [#40](https://github.com/ApenasGabs/agent-standards/issues/40)) ([ebbe729](https://github.com/ApenasGabs/agent-standards/commit/ebbe7297e9e608c4bda138cf29771cb92deaadf2))

## [1.2.0](https://github.com/ApenasGabs/agent-standards/compare/v1.1.0...v1.2.0) (2026-12-24)

### ✨ Features

* **review:** regras de coerência interna ux-no-arbitrary-values e ux-reuse-ui-primitives (Refs [#37](https://github.com/ApenasGabs/agent-standards/issues/37)) ([314a700](https://github.com/ApenasGabs/agent-standards/commit/314a70022385f15abf2e9dc921e43e974cbee45e))

### 🐛 Bug Fixes

* **review:** corrigir apontamentos da revisão nas regras de coerência (Sass, imports sem ;, zero, tokens Sass/Less, inline, markup, kit ui/) (Refs [#37](https://github.com/ApenasGabs/agent-standards/issues/37)) ([c9b25f2](https://github.com/ApenasGabs/agent-standards/commit/c9b25f2f7cafcf2605ae245835795e2f7bd4ae91))

### 📚 Documentation

* **ux-reviewer:** adicionar Bloco H de coerência interna e trocar Penpot por FigCraft Hub (Refs [#37](https://github.com/ApenasGabs/agent-standards/issues/37)) ([7ab4856](https://github.com/ApenasGabs/agent-standards/commit/7ab485648a210d170d882a5414a531506347f82c))

## [1.1.0](https://github.com/ApenasGabs/agent-standards/compare/v1.0.0...v1.1.0) (2026-12-20)

### ✨ Features

* **ux-reviewer:** adicionar Bloco G de paridade visual com protótipo aprovado (Refs [#35](https://github.com/ApenasGabs/agent-standards/issues/35)) ([611ab67](https://github.com/ApenasGabs/agent-standards/commit/611ab67ca119a9c5acb722c4495a28bf649b3e58))

## 1.0.0 (2026-12-19)

### ✨ Features

* **core:** ✨ scaffold inicial do Universal Agent Standards Engine (Refs [#1](https://github.com/ApenasGabs/agent-standards/issues/1)) ([bc91a88](https://github.com/ApenasGabs/agent-standards/commit/bc91a8890ce55b9cbdadbeea8869fd6b2254418f))
* **presets:** ✨ adicionar auto-descoberta e suporte nativo a Java (Spring Boot) e Go (Refs [#2](https://github.com/ApenasGabs/agent-standards/issues/2)) ([4614bca](https://github.com/ApenasGabs/agent-standards/commit/4614bca53d66987208cbf53ad5cee0cf72c3abc5))
* **presets:** completar cobertura de Java/Go e compatibilidade com review (Refs [#2](https://github.com/ApenasGabs/agent-standards/issues/2)) ([#18](https://github.com/ApenasGabs/agent-standards/issues/18)) ([dd0e718](https://github.com/ApenasGabs/agent-standards/commit/dd0e718c5f8328266180e19b0930f51f2a945cbf))
* **profiles:** perfil global kraken e descoberta automática do Eixo UX ([#13](https://github.com/ApenasGabs/agent-standards/issues/13)) ([7ed2c33](https://github.com/ApenasGabs/agent-standards/commit/7ed2c33275d81f0935760d3e25ad704f4bef97fc)), closes [#12](https://github.com/ApenasGabs/agent-standards/issues/12)
* **review:** 🚦 inspecionar status da pipeline de CI/CD (GitHub Actions) no code review (Refs [#4](https://github.com/ApenasGabs/agent-standards/issues/4)) ([779797a](https://github.com/ApenasGabs/agent-standards/commit/779797a9dfc4edb43bf7ee3f5e18ae2d646e6da5))
* **review:** 🚦 suportar TIMED_OUT e tabela executiva de CI/CD (Refs [#4](https://github.com/ApenasGabs/agent-standards/issues/4)) ([7733201](https://github.com/ApenasGabs/agent-standards/commit/7733201a17a0f4d9143ae67b24927b2e66a1f331))
* **review:** compatibilidade com o revisor do Kraken (--task e --dispatch) ([#15](https://github.com/ApenasGabs/agent-standards/issues/15)) ([534e53f](https://github.com/ApenasGabs/agent-standards/commit/534e53f8681ffc70ca28c062ba9db9ecee7076e6)), closes [#14](https://github.com/ApenasGabs/agent-standards/issues/14)
* **ux-audit:** add --guide flag for GitHub-ready product manual (Refs [#22](https://github.com/ApenasGabs/agent-standards/issues/22)) ([47b995d](https://github.com/ApenasGabs/agent-standards/commit/47b995dc3fc9ae47bf3bf719170ec9425abc38da))
* **ux-guide:** annotate screenshots with numbered callouts and guided flows ([6d68782](https://github.com/ApenasGabs/agent-standards/commit/6d68782bdbcf8bf8ce1e2239aa3b6056ff22675d))
* **ux:** adicionar modo auditoria de melhorias, base standards/ux e controlMap (Refs [#19](https://github.com/ApenasGabs/agent-standards/issues/19)) ([18c33a3](https://github.com/ApenasGabs/agent-standards/commit/18c33a37cd40caa8036f05787e12e75f59259c75))
* **ux:** Eixo UX no review + ux-audit renderizado + skill ux-reviewer ([#10](https://github.com/ApenasGabs/agent-standards/issues/10)) ([e5af5dd](https://github.com/ApenasGabs/agent-standards/commit/e5af5dde01a83a27ff6cc0a1d9b2df591da44847)), closes [#9](https://github.com/ApenasGabs/agent-standards/issues/9)

### 🐛 Bug Fixes

* **release:** fixar major dos extra_plugins compatíveis com semantic-release-action@v6 (Refs [#33](https://github.com/ApenasGabs/agent-standards/issues/33)) ([70c9365](https://github.com/ApenasGabs/agent-standards/commit/70c9365117566f618845ac408704b2bf2ab7a87b))
* **review:** aplicar agent.config.json e eliminar aprovações falsas (Refs [#6](https://github.com/ApenasGabs/agent-standards/issues/6)) ([#7](https://github.com/ApenasGabs/agent-standards/issues/7)) ([a8b1213](https://github.com/ApenasGabs/agent-standards/commit/a8b1213baca583f75ab3f2b3d8f246fa4fedc661))
* **review:** restaurar resumo executivo e relatório rico de CI/CD (Closes [#4](https://github.com/ApenasGabs/agent-standards/issues/4)) ([#16](https://github.com/ApenasGabs/agent-standards/issues/16)) ([cb1d477](https://github.com/ApenasGabs/agent-standards/commit/cb1d477fdb91f39032e61a6d9e928bb4b9b4de47))
* **ux-guide:** address review findings (GFM anchors, path traversal, title extraction, orphan assets) (Refs [#22](https://github.com/ApenasGabs/agent-standards/issues/22)) ([f9661dc](https://github.com/ApenasGabs/agent-standards/commit/f9661dc59f9e99259d7c24e8f59a69da0856e345))
* **ux-guide:** address review findings on scoring, hygiene, Playwright selectors, and responsive sync (Refs [#26](https://github.com/ApenasGabs/agent-standards/issues/26)) ([493db5d](https://github.com/ApenasGabs/agent-standards/commit/493db5d8a72e6bc127abd536b292e9cd5877af54))
* **ux-guide:** harden callout coordinates, anti-collision, landmarks, and public hygiene (Refs [#26](https://github.com/ApenasGabs/agent-standards/issues/26)) ([a01099e](https://github.com/ApenasGabs/agent-standards/commit/a01099eccdaca292608c7232342d62402604e9d9))
* **ux-guide:** reconhece landmarks HTML5 nos callouts e aguarda seletor nos fluxos (Refs [#28](https://github.com/ApenasGabs/agent-standards/issues/28)) ([04c7be2](https://github.com/ApenasGabs/agent-standards/commit/04c7be2c073bf1d0fb2e0de6905b3141b6b38a10))
* **ux:** cobrir links/submits em genericButtons, restringir disabledWithoutReason e blindar stickyHeader (Refs [#19](https://github.com/ApenasGabs/agent-standards/issues/19)) ([075ebdb](https://github.com/ApenasGabs/agent-standards/commit/075ebdbb85fb5d56bab6407857fcc92c0740e64e))
* **ux:** detectar header sticky centralizado no desktop e tipo real de input (Refs [#19](https://github.com/ApenasGabs/agent-standards/issues/19)) ([f4f1c67](https://github.com/ApenasGabs/agent-standards/commit/f4f1c6741c027a5ad91bdb49858bf6f15003948d))
* **ux:** isolar camadas em crampedTargets, corrigir inline longo e persistir signals.inputs (Refs [#19](https://github.com/ApenasGabs/agent-standards/issues/19)) ([607d746](https://github.com/ApenasGabs/agent-standards/commit/607d746df254a7681bf62e9eb803d39b60736d60))
* **ux:** refinar deteccao de header sticky no desktop e dedupe de combinacoes no relatorio (Refs [#19](https://github.com/ApenasGabs/agent-standards/issues/19)) ([6928b0a](https://github.com/ApenasGabs/agent-standards/commit/6928b0afb5ecb70ebdd73faf41cc9e6de77a4ffa))

### 📚 Documentation

* **skills:** upgrade agentskills.io metadata, marketplace manifest, and EN-first README (Refs [#24](https://github.com/ApenasGabs/agent-standards/issues/24)) ([019566c](https://github.com/ApenasGabs/agent-standards/commit/019566c68d516c6544c38b3fa39a1ac063f7165d))
* **ux-guide:** document numbered callouts, routeTitles, and guided flows (Refs [#26](https://github.com/ApenasGabs/agent-standards/issues/26)) ([2a6a43c](https://github.com/ApenasGabs/agent-standards/commit/2a6a43cb91c451e7932daaf588869b7dfcaf5163))

### 🧪 Tests

* **ci:** cobrir cenários de bloqueio, links e ausência de CI no agent-standards ([9deb0c6](https://github.com/ApenasGabs/agent-standards/commit/9deb0c68274b7c6e145207897ce16df28c79c70d))
* **discover:** 🧪 adicionar testes unitários de descoberta e sincronização de Java e Go (Refs [#2](https://github.com/ApenasGabs/agent-standards/issues/2)) ([27143ac](https://github.com/ApenasGabs/agent-standards/commit/27143acce496ab6f3d1ba7d3007f4de49ebde2dc))
* **skills:** ensure Node 18 path compat and bidirectional marketplace parity (Refs [#24](https://github.com/ApenasGabs/agent-standards/issues/24)) ([a1797ac](https://github.com/ApenasGabs/agent-standards/commit/a1797ac8d7f6115d0757fb99e3ae3d9b20d65f4e))
* **ux-guide:** cover scroll coords, dense layout, 1-to-1 sync, flows, and public hygiene (Refs [#26](https://github.com/ApenasGabs/agent-standards/issues/26)) ([5a13023](https://github.com/ApenasGabs/agent-standards/commit/5a130231f2fc250d1c65404aea266a1356e3b809))

### 🧱 CI/CD

* **release:** adicionar pipeline de Semantic Release com changelog automático (Refs [#31](https://github.com/ApenasGabs/agent-standards/issues/31)) ([3901bec](https://github.com/ApenasGabs/agent-standards/commit/3901bec1b50b550e7e84629cd20c4b5a2d56ec55))

### 🔧 Chores

* merge origin/main (PR [#29](https://github.com/ApenasGabs/agent-standards/issues/29)) e mantém waitFor de rota + estabilização em runGuideFlows (Refs [#28](https://github.com/ApenasGabs/agent-standards/issues/28)) ([d7b31b8](https://github.com/ApenasGabs/agent-standards/commit/d7b31b8a741388f9fda00d8e186ede561e29636a))
* **review:** progresso do ux-audit no stderr, override bin/** e dogfooding do revisor da main no CI (Closes [#11](https://github.com/ApenasGabs/agent-standards/issues/11)) ([#17](https://github.com/ApenasGabs/agent-standards/issues/17)) ([8fa46e6](https://github.com/ApenasGabs/agent-standards/commit/8fa46e644f3a4fc0b70b2e05f6fa51cdc9d7ac9c))
