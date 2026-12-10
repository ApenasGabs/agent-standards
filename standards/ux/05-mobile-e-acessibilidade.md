# 05 — Mobile-First e Acessibilidade (WCAG 2.2)

Base: Apple HIG, Material Design, WCAG 2.2 (AA), Mobile First (Luke Wroblewski).

---

## `UX-MOB-01` — Alvos de toque `>= 44×44px` em viewports touch
- **Método:** `determinístico` (`ux-tap-target`)
- **Severidade padrão:** `2` (Maior)
- **Critério de falha:**
  - Qualquer elemento interativo não-inline em viewport touch com largura ou altura `< 44px` (exceção WCAG 2.5.8: link inline no meio de uma frase).
- **Como corrigir:**
  - Garantir `min-h-11 min-w-11` (`44×44px`) ou ampliar a área clicável via padding/pseudo-elemento mantendo o ícone visual limpo.

---

## `UX-MOB-02` — Espaçamento `>= 8px` entre alvos interativos adjacentes
- **Método:** `determinístico` (`ux-cramped-targets`)
- **Severidade padrão:** `1` (Menor) / `2` (Maior quando envolve ação destrutiva adjacente)
- **Critério de falha:**
  - Dois elementos interativos clicáveis/tocáveis separados por menos de `8px` em viewport touch, aumentando risco de toque acidental.
- **Como corrigir:**
  - Aplicar `gap >= 8px` (`gap-2` no Tailwind) entre botões de ação, reações e controles adjacentes.

---

## `UX-MOB-03` — Inputs `>= 16px` no mobile, teclados corretos, `100dvh` e sem overflow
- **Método:** `determinístico` (`ux-horizontal-overflow`, `ux-input-zoom`) + revisão estática
- **Severidade padrão:** `3` (Overflow) / `2` (Input zoom / viewport)
- **Critério de falha:**
  - `scrollWidth > innerWidth` em mobile (`375px`) causando rolagem horizontal.
  - `input`, `select` ou `textarea` com `font-size < 16px` em viewport mobile (dispara zoom automático indesejado no iOS Safari).
  - Uso de `100vh` em vez de `100dvh` em layouts fullscreen mobile ou desrespeito a `env(safe-area-inset-*)`.
  - Campo de e-mail, telefone ou número sem `type` / `inputmode` / `autocomplete` adequado.
  - Funcionalidade dependente exclusivamente de `hover` ou gesto sem alternativa clicável visível.

---

## `UX-A11Y-01` — Nomes acessíveis e labels visíveis (nunca só placeholder)
- **Método:** `determinístico` (`ux-accessible-name`, `ux-image-alt`, `inputs.hasVisibleLabel`)
- **Severidade padrão:** `2` (Maior)
- **Critério de falha:**
  - Controle interativo (botão só com ícone, input, slider, link) sem nome acessível (`label`, `aria-label`, `aria-labelledby`, texto visível ou `title`).
  - Campo de formulário usando apenas `placeholder` como rótulo (some ao digitar e tem baixo contraste).
  - Imagem informativa sem atributo `alt` (imagens puramente decorativas devem usar `alt=""`).
- **Como corrigir:**
  - Associar `<label>` visível acima de cada campo de formulário; em caixas de busca compactas, fornecer ao menos `aria-label` explícito.

---

## `UX-A11Y-02` — Contraste WCAG 2.2 AA (claro/escuro) e cor não exclusiva
- **Método:** `determinístico` (`ux-contrast`) + visual
- **Severidade padrão:** `2` (Maior)
- **Critério de falha:**
  - Contraste `< 4,5:1` para texto normal ou `< 3:1` para texto grande (`>= 24px` ou `>= 18,66px` negrito) e componentes de UI/ícones, em tema claro ou escuro.
  - Estado de erro, sucesso ou seleção comunicado **apenas por cor**, sem ícone, texto ou forma auxiliar.

---

## `UX-A11Y-03` — Teclado, foco visível, `lang` declarado e movimento reduzido
- **Método:** `determinístico` (`ux-html-lang`) + inspeção de código/fluxo
- **Severidade padrão:** `2` (Maior)
- **Critério de falha:**
  - `<html>` sem atributo `lang` (ex.: `lang="pt-BR"`).
  - Remoção de foco (`outline: none`) sem substituto visível (`focus-visible:ring-*`).
  - Controle clicável implementado em `<div>`/`<span>` sem semântica nativa (`<button>`, `<a>`, `<nav>`, `<main>`) ou inacessível via teclado.
  - Animações intensas sem respeitar `prefers-reduced-motion`, ou avisos dinâmicos sem `aria-live`.
