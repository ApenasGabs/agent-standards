> 🌐 [English](./README.md) | **Português (BR)**

# 🛡️ Universal Agent Standards Engine

> **Discover, generate, and enforce custom coding & architecture standards across Antigravity (AGY), Claude Code, Cursor, GitHub Copilot, and CI/CD pipelines.**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node: >=18](https://img.shields.io/badge/Node->=18-green.svg)](https://nodejs.org/)
[![Compatible: AGY](https://img.shields.io/badge/Compatible-Antigravity%20(AGY)-blue.svg)](https://skills.sh)
[![Compatible: Claude Code](https://img.shields.io/badge/Compatible-Claude%20Code-purple.svg)](https://docs.anthropic.com/en/docs/agents-and-tools/claude-code/overview)
[![Compatible: Cursor](https://img.shields.io/badge/Compatible-Cursor-black.svg)](https://cursor.com)

---

## 🌪️ O Problema: O "Zoológico" de Regras de IA e o Drift de Padrões

Com o avanço dos agentes de codificação, cada ferramenta inventou seu próprio formato de regras:
- Antigravity / AGY usam `AGENTS.md` e skills.
- Claude Code usa `CLAUDE.md`.
- Cursor usa `.cursorrules`.
- GitHub Copilot usa `.github/copilot-instructions.md`.

Isso gera três grandes problemas para times e desenvolvedores:
1. **Drift de Padrões**: Uma melhoria de regras feita em uma ferramenta não é replicada nas outras.
2. **Falta de Customização**: Ferramentas existentes tentam forçar um padrão opinativo e rígido ("todo mundo tem que programar igual"), gerando atrito e rejeição em projetos legados.
3. **Revisões Cegas**: Linters analisam sintaxe, mas não avaliam se o código entregue pela IA **realmente implementou o que foi pedido na issue/tarefa**.

---

## ✨ A Solução: Universal Agent Standards Engine

O **`agent-standards`** atua como uma **Single Source of Truth (SSOT)** customizável e inteligente:

```mermaid
flowchart TD
    subgraph INPUT ["1. Engenharia Reversa do Repositório"]
        Repo["Código Existente + package.json + tsconfig"]
        Discover["npx @apenasgabs/agent-standards discover"]
    end

    subgraph CONFIG ["2. Manifesto Unificado"]
        Config["agent.config.json<br/>(Regras personalizadas do SEU projeto)"]
    end

    subgraph OUTPUT ["3. Compilação para Qualquer Agente"]
        Sync["npx @apenasgabs/agent-standards sync"]
        AGY["AGENTS.md (Antigravity/AGY)"]
        Claude["CLAUDE.md (Claude Code)"]
        Cursor[".cursorrules (Cursor IDE)"]
        Copilot[".github/copilot-instructions.md (Copilot)"]
    end

    subgraph REVIEW ["4. Auditoria (Review)"]
        ReviewCmd["npx @apenasgabs/agent-standards review"]
        SpecAxis["Eixo Spec: Aderência à Tarefa"]
        StandardsAxis["Eixo Standards: Padrões de Código"]
        UxAxis["Eixo UX: regras estáticas + auditoria renderizada"]
        Report["Relatório de revisão"]
    end

    UxAudit["npx @apenasgabs/agent-standards ux-audit"]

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

## 🚀 Início Rápido (Quickstart)

Sem necessidade de cadastros, assinaturas ou chaves pagas:

### 1. Inicializar no seu Repositório Atual
```bash
npx @apenasgabs/agent-standards init
```
*O motor inspeciona seu repositório, identifica suas dependências e estilo de código, gera o `agent.config.json` e compila todos os arquivos de agentes automaticamente.*

### 2. Apenas Inspecionar o Perfil Técnico
```bash
npx @apenasgabs/agent-standards discover
```

### 3. Sincronizar Regras entre Todas as IAs
```bash
npx @apenasgabs/agent-standards sync
```

### 4. Executar Code Review na Branch Ativa
```bash
npx @apenasgabs/agent-standards review --base origin/main
```

### 5. Auditar a UI Renderizada (quando a mudança toca interface)
```bash
BROWSERLESS_HOST=<host:porta> BROWSERLESS_TOKEN=<token> npx @apenasgabs/agent-standards ux-audit --routes /,/conta
```

---

## 📦 Presets Nativos Inclusos

O motor vem com presets de referência baseados em arquiteturas consagradas:

| Preset | Stack / Foco | Principais Diretrizes |
|---|---|---|
| **`frontend-react`** | React 19 / Next.js / Vite | Arrow functions obrigatórias, proibição de `any`, `data-testid` em botões/inputs, daisyUI/Tailwind prioritário, bloqueio de XSS. |
| **`scraping-crawler`** | SimpleCrawl / Playwright / Cheerio | Estratégia **HTTP-first, browser-fallback** (Cheerio para SSR, Playwright para CSR), arquitetura modular `BaseScraper` com separação de seletores e mappers. |
| **`java-spring`** | Java 17+ / Maven / Gradle / Spring Boot | Arquitetura em camadas (`Controller ➔ Service ➔ Repository ➔ Model`), DTOs em Records, Bean Validation, SLF4J sem `System.out`, JUnit 5. |
| **`go-service`** | Go Modules / Gin / Fiber / Echo / CLI | Erros idiomáticos (`if err != nil`, `%w`), `context.Context` como 1º parâmetro, `signal.NotifyContext`, `sync.WaitGroup`, logger estruturado (`logrus`/`slog`). |
| **`minimal`** | Qualquer stack / Universal | Higiene de código, remoção de `console.log` residual, tratamento adequado de `catch` e bloqueio de credenciais hardcoded. |

---

## 🛠️ Customização: O `agent.config.json`

Você tem controle total sobre as regras que seu time deseja aplicar:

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

### Exceções por pasta

```json
{
  "overrides": [
    { "paths": ["src/**"], "rules": { "cleanCode": { "blockConsoleLog": false } } }
  ]
}
```

O revisor verifica `functions`, `typescript.noExplicitAny`, `ui.requireDataTestId`, `security.blockInnerHTML`, `security.blockHardcodedSecrets`, `cleanCode.blockConsoleLog`, `cleanCode.blockEmptyCatch` e as regras `ux.*` (veja [Eixo UX](#-eixo-ux)). Outras regras servem à documentação e aparecem no relatório como não verificadas.

A avaliação usa a configuração da branch base, para que uma entrega não afrouxe as próprias regras.

| Status | Saída | Significado |
|---|---|---|
| 🟢 Aprovado | 0 | Nada pendente |
| 🟡 Pendente de Confirmação | 0 | Há requisito, aviso ou CI a confirmar por revisão |
| 🔴 Reprovado / Requer Ajustes | 1 | Violação grave ou CI falhando |
| 🔴 Reprovado / Revisão Inconclusiva | 2 | Diff vazio, base inexistente, configuração inválida ou issue ilegível |

O `review` não gera mais `review-fixes.patch`, porque o patch não era aplicável. O `sync` preserva documentos escritos à mão, salvo com `--force`.

---

## 🌐 Perfis Globais (regras gerais para muitos repositórios)

Configurar repositório por repositório não escala. Um **perfil** reúne as regras gerais num lugar só (`profiles/` deste pacote) e vale para qualquer repo, com ou sem `agent.config.json`:

```bash
npx @apenasgabs/agent-standards review --profile kraken --ux-audit auto
# ou: AGENT_STANDARDS_PROFILE=kraken npx @apenasgabs/agent-standards review
```

Precedência: **perfil < regras deduzidas da documentação < `agent.config.json` da branch base**. Regra deduzida como `false` (a doc só não menciona) não desliga o perfil; só o `agent.config.json` desliga, inclusive o gate de UX com `"ux": false`.

O perfil `kraken` liga o Eixo UX inteiro (regras estáticas + gate renderizado com `baseUrl`, `themes` e `login` em `"auto"`), bloqueio de segredos e de `catch` vazio. Estilo de código (arrow functions, `any`) continua vindo de cada repositório. Mudar uma regra geral é um PR aqui; todos os repos passam a segui-la.

---

## 🔁 Retrabalho automático no Paperclip (`--dispatch`)

```bash
npx @apenasgabs/agent-standards review --profile kraken --ux-audit auto --task 42 --dispatch
```

Com status 🔴 e autoria de agente de IA, o review abre uma issue de retrabalho no Paperclip, só com os bloqueios (arquivo e linha, CI falhando, motivos de inconclusivo), atribuída ao agente configurado e já acordado. A autoria vem do autor, da branch ou da mensagem do último commit (palavras inteiras como `forge`, `sentinel`, `[bot]`, `APE-123`); force com `--author ai|human`.

| Variável | Uso |
|---|---|
| `PAPERCLIP_URL` | Endereço do Paperclip |
| `PAPERCLIP_API_KEY` ou `PAPERCLIP_TOKEN_FILE` | Token (direto ou arquivo) |
| `PAPERCLIP_COMPANY_ID`, `PAPERCLIP_PROJECT_ID` | Onde a issue é criada |
| `PAPERCLIP_DISPATCH_AGENT_ID` | Agente que recebe o retrabalho |

Variável ausente não quebra o review: o despacho é pulado com o motivo.

`--task` aceita número da issue, arquivo de spec relativo ao repositório (`--task docs/specs/login.md`) ou texto livre.

**Migração do revisor legado do Kraken**: o script antigo em `/workspace/.agents/scripts` pode virar um repasse fino para `review --profile kraken --ux-audit auto`, mantendo caminho e flags (`--target`, `--task`, `--base`, `--dispatch`).

---

## 🎨 Eixo UX

Interface ruim raramente aparece no diff: ela aparece na tela. O Eixo UX tem três camadas.

### 1. Regras estáticas (no `review`)

| Regra (`rules.ux.*`) | Severidade | O que acusa |
|---|---|---|
| `blockImportant` (alias `ui.noImportant`) | 🔴 | `!important` em CSS ou estilo inline |
| `blockHardcodedColors` | 🟡 | Hex/`rgb()`/`hsl()` fora de definição de token (`--cor: #fff` é permitido) e cores arbitrárias do Tailwind (`text-[#333]`) |
| `blockSlopPatterns` | 🟡 | Estética genérica de IA: gradiente roxo/rosa, `backdrop-blur`, `shadow-2xl`/glow, `border-l-4`, `bg-clip-text` |
| `blockEmojiInUi` | 🟡 | Emoji em texto JSX/markup e em `aria-label`, `title`, `placeholder`, `alt`, `label` |
| `requireAccessibleIconButton` | 🟡 | `<button>`/`<IconButton>` só com ícone e sem `aria-label`/`title`/`sr-only` |
| `blockArbitraryValues` | 🟡 | Espaçamento, raio e tipografia fora da escala: Tailwind arbitrário (`p-[13px]`, `text-[11px]`, `rounded-[10px]`, `tracking-[0.12em]`), CSS cru (`padding: 13px` em `.css`/`.scss`/`.sass`/`.less` e em `<style>`/`style="…"` de Vue, Svelte, Astro e HTML) e `style={{ padding: 16 }}`. `env()`, `var()`, `theme()`, `[--token]`, `0` e definição de token (`--x:`, `$x:`, `@x:`) passam |
| `requireUiPrimitives` | 🟡 | Primitiva reimplementada fora do kit do app: overlay `fixed inset-0`, `<dialog>` próprio e `<button>` cru em arquivo que já importa `Button` |

Use `overrides` para liberar cores no arquivo de tokens.

**Coerência interna e catraca.** `blockArbitraryValues` e `requireUiPrimitives` medem a consistência do app consigo mesmo, não entre apps. Como o `review` só avalia linhas adicionadas, o legado não reprova, mas código novo também não pode piorar. O kit fica isento automaticamente: pastas `components/ui/`, `src/ui/`, `lib/ui/`, `packages/ui/`, `shared/ui/`, `primitives/` e `design-system/` e arquivos de primitiva (`Modal.tsx`, `Drawer/index.tsx`, `Sheet.tsx`, `Button.tsx`…). Nomes compostos como `UserModal.tsx` continuam sendo checados. Para um kit em outra pasta, use `"overrides": [{ "paths": ["src/kit/**"], "rules": { "ux": { "requireUiPrimitives": false } } }]`.

### 2. Auditoria renderizada (`ux-audit`)

Renderiza cada rota × tema × viewport (375×812, 768×1024, 1440×900 por padrão) e mede:

- 🔴 overflow horizontal, exceção não tratada, rota que não carrega ou redireciona para o login, viewport não aplicada;
- 🟡 alvos de toque abaixo de 44×44px e espaçamento `< 8px` entre alvos adjacentes (em viewport touch), inputs `< 16px` no mobile (zoom no iOS), elemento interativo sem nome acessível, imagem sem `alt`, `<html>` sem `lang`, contraste abaixo de 4.5:1 (3:1 em texto grande), cabeçalho `sticky`/`fixed` ocupando `> 35%` da viewport, containers com borda/sombra aninhados (*nested cards*), botões com microcopy genérica (`OK`, `Enviar`, `Confirmar`), controles desabilitados sem explicação e `console.error`;
- 🧭 **Mapa Espacial de Controles (`signals.controlMap`)** gravado no `ux-report.json` (coordenadas, região, grupo visual, `aboveFold` e `inThumbZone`) + resumo no `UX_AUDIT.md`, pronto para análise de coesão funcional.

Saída em `.ux-review/` (adicione ao `.gitignore`): `UX_AUDIT.md`, `ux-report.json` e um PNG por combinação. Configure na seção `ux` do `agent.config.json`:

```json
{
  "ux": {
    "baseUrl": "https://app.exemplo.dev",
    "routes": ["/", { "path": "/conta", "waitFor": "[data-testid=conta]" }],
    "themes": [
      { "name": "light", "localStorage": { "theme": "light" }, "attributes": { "data-theme": "light" }, "colorScheme": "light" },
      { "name": "dark", "localStorage": { "theme": "dark" }, "attributes": { "data-theme": "dark" }, "colorScheme": "dark" }
    ],
    "login": {
      "path": "/login",
      "fields": { "[data-testid=login-email]": "UX_AUDIT_EMAIL", "[data-testid=login-password]": "UX_AUDIT_PASSWORD" },
      "submit": "[data-testid=login-submit]",
      "waitFor": "[data-testid=app-shell]"
    }
  }
}
```

`login.fields` mapeia seletor → **nome** da variável de ambiente; nenhum segredo vai para o arquivo. O login roda uma vez e a sessão é reaproveitada em todas as combinações.

| Variável | Uso |
|---|---|
| `BROWSERLESS_HOST`, `BROWSERLESS_TOKEN` | Navegador remoto pelo protocolo Playwright (`ws://host/chromium/playwright`) |
| `AGENT_STANDARDS_BROWSER_WS` | Endpoint Playwright completo, quando não é Browserless |
| `AGENT_STANDARDS_CDP_URL` | Força CDP. Evite: o Browserless ignora a viewport do contexto via CDP, e a guarda `ux-viewport-mismatch` reprova a combinação |

`--local` usa o Chromium da máquina. O cliente `playwright-core` é procurado no projeto, no pacote e nos módulos globais, e a versão mais nova é usada: servidores remotos recusam clientes antigos. Se a conexão cair ou travar, o comando sai com código 2 em vez de "passar" sem auditar.

| Saída | Significado |
|---|---|
| 0 | Sem achado grave (pode haver 🟡 para o revisor avaliar) |
| 1 | Há achado 🔴 |
| 2 | A auditoria não rodou (config, conexão, login) |

### Descoberta automática (sem configuração por projeto)

| Valor `"auto"` | Como funciona |
|---|---|
| `baseUrl` | Usa o preview publicado para o commit (deployments do GitHub, ex.: Vercel). Sem preview, informe `--url` |
| `themes` | `light` e `dark` aplicando ao mesmo tempo `prefers-color-scheme`, `data-theme`, classe `dark` do `<html>` e `localStorage.theme`. Se os dois renderizam o mesmo fundo, o audit acusa 🟡 `ux-theme-not-applied` em vez de fingir cobertura |
| `login` | Com `UX_AUDIT_EMAIL` e `UX_AUDIT_PASSWORD` no ambiente, acha o formulário pelo campo de senha, entra e reaproveita a sessão. Sem credenciais, rotas com login geram 🟡 `ux-login-required` |

Preview protegido da Vercel: defina `VERCEL_AUTOMATION_BYPASS_SECRET` e o audit envia o header de bypass. Cores em `oklch()`/`lab()` (Tailwind v4, daisyUI 5) são convertidas pelo navegador antes do cálculo de contraste.

`review --ux-audit auto` roda o `ux-audit` sozinho quando o diff toca UI e não há auditoria do commit; sem preview ou navegador, registra o motivo no relatório (o status fica 🟡, nunca 🟢).

### Guia do produto pronto para o GitHub (`--guide`)

Passe `--guide` no `ux-audit` para gerar, além da auditoria técnica em `.ux-review/`, um **manual visual do produto** pronto para versionar no repositório (`docs/guide/README.md` + `docs/guide/assets/*.png`), sem nenhum dado técnico (sem seletores, `ruleId`, severidades ou erros de console):

```bash
BROWSERLESS_HOST=<host:porta> BROWSERLESS_TOKEN=<token> \
  npx @apenasgabs/agent-standards ux-audit --url https://app.exemplo.dev --routes /,/estoque --guide
```

- **Callouts visuais numerados (sincronia 1-para-1)**: destaca até 6 ações principais por tela diretamente nos prints do guia com anéis de alto contraste e badges numerados anti-colisão (`1`, `2`, `3`...) espelhados 1-para-1 na seção **Como usar**, preservando os prints limpos da auditoria UX.
- **Títulos amigáveis e fluxos guiados (`routeTitles` e `flows`)**: configure opcionalmente `ux.guide.routeTitles` (evitando títulos de estado vazio) e `ux.guide.flows` (sequências curtas de `click`/`fill` com screenshot anotado por passo) em `agent.config.json`, mantendo fallback 100% automático e higiene pública garantida (zero IPs privados, URLs internas ou seletores).
- **Arquivo único por padrão**: gera um único `docs/guide/README.md` com índice e todas as funcionalidades; se passar de `6` rotas (configurável via `--guide-split <n>` ou `ux.guide.splitAfter`), quebra automaticamente em `README.md` + `features/<funcionalidade>.md`.
- **Renderização nativa no GitHub**: usa `<picture>` com `prefers-color-scheme` quando os temas `light` e `dark` estão ativos e `<details>` colapsável para viewports secundários (ex.: Mobile/Tablet).
- **Personalização opcional**: defina `--guide-out <dir>`, `--guide-title <nome>` ou configure `ux.guide` e `title`/`description` por rota em `ux.routes` no `agent.config.json`.

### 3. Gate no `review` e revisor de UX

Com a seção `ux` no `agent.config.json` **da branch base**, toda mudança em arquivo de UI exige `ux-report.json` do mesmo commit. Sem ele (ou com relatório de outro commit) o status fica 🟡; achados 🔴 renderizados reprovam. Remover a seção `ux` na própria entrega não dispensa a auditoria.

O que não é mensurável (hierarquia, slop visual, microcopy, estados, fluxo) fica com duas skills complementares apoiadas pela base modular [`standards/ux/`](standards/ux/index.md) (regras com IDs `UX-COH-*`, `UX-SPA-*`, `UX-GRP-*`, `UX-ACT-*`, `UX-FLW-*`, `UX-MOB-*`, `UX-A11Y-*`, `UX-STA-*`, `UX-COPY-*`):

- **Gate binário de PR ([`skills/ux-reviewer`](skills/ux-reviewer/SKILL.md))**: revisor independente que abre os screenshots do diff e emite parecer Aprovado/Reprovado sem editar código.
- **Modo Auditoria de Melhorias ([`skills/ux-auditor`](skills/ux-auditor/SKILL.md))**: protocolo em 4 fases para auditar aplicações e fluxos inteiros (cruzando `controlMap`, screenshots, abas/modais e os 6 estados), detectar quebras de **coesão funcional** (ex.: controles da mesma tarefa espalhados), poluição visual e falta de divulgação progressiva, e gerar um relatório priorizado na escala **0–3** pronto para virar issues.

---

## 🎯 Design Diff — Gate determinístico de re-skin

Peça a um agente para "só trocar a paleta" de um protótipo aprovado e é comum ele redesenhar a tela: tipografia nova, CTA mudado de lugar, outro viewport ou até um print colado no lugar da árvore original. Depois ele revisa o próprio resultado e diz que manteve "100% da estrutura". O `design-diff` troca essa autoavaliação por uma comparação estrutural de dois arquivos FigCraft (`.figcraft` zip ou `document.json`), sem LLM e sem dependências:

```bash
npx @apenasgabs/agent-standards design-diff --base v1.figcraft --head v1-azul.figcraft
```

No `--mode reskin` (padrão), só cor pode mudar:

- ✅ **Permitido:** paints sólidos e gradientes em fills/strokes (cor, stops, opacidade, sólido ↔ gradiente), cor de texto, fundo de página, ligação com uma variable `color` existente, valores de variables do tipo `color`, styles de paint e opacidade/blend de paints de imagem (ocultar uma imagem com `visible: false` ou `opacity: 0` bloqueia).
- 🔴 **Bloqueia:** nós ou páginas adicionados/removidos/reordenados, `type`/`parent`/`children`, geometria e layout (`transform`, `width`, `height`, `layout`, `corners`, espessura de borda…), texto (`characters`), tipografia e fontes do documento, imagens (conteúdo do paint, `imageIndex` e, quando as duas entradas são `.figcraft`, os bytes das imagens no zip) e vetores, variables não-cor ou variables/modos novos, ids duplicados, styles que não são paint, qualquer tipo de paint fora de sólido/gradiente e qualquer propriedade não reconhecida (fail-closed). Entrada malformada sai com `2`, nunca com `0`.
- 🟡 **Aviso:** nós ou variables renomeados.

O relatório (`DESIGN_DIFF_REPORT.md`, ou `--output`) agrupa os achados por regra com o caminho do nó, lista cada mudança de cor permitida (antes → depois) e sinaliza quando mais da metade da árvore do base sumiu, sinal típico de tela refeita do zero. Use `--json` para integração. Códigos de saída: `0` só cor mudou, `1` algo além de cor mudou, `2` entrada inválida.

> O head precisa ser uma **cópia do arquivo base** (os ids dos nós se mantêm ao duplicar). Exporte os dois arquivos localmente antes; o comando não busca arquivos num servidor FigCraft Hub.

---

## 🤖 Uso como Skill no Antigravity / skills.sh

Se você utiliza o **Antigravity (AGY)** ou ferramentas compatíveis com o padrão aberto do [skills.sh](https://skills.sh):

```bash
# Adicionar a skill ao seu ambiente
npx skills add ApenasGabs/agent-standards
```

O subagente `spec-code-reviewer` ficará disponível para auditar qualquer repositório no seu ambiente, respeitando rigorosamente o `agent.config.json` local.

---

## 🧱 Automação no CI/CD (GitHub Action Reutilizável)

Adicione a auditoria automática de PRs no seu repositório em `.github/workflows/spec-review.yml`:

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

---

## 📄 Licença

Distribuído sob a licença [MIT](./LICENSE). Desenvolvido por [Gabriel Rodrigues (@ApenasGabs)](https://github.com/ApenasGabs).
