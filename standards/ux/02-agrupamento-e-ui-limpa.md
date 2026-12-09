# 02 — Agrupamento, Gestalt e UI Limpa (Anti-Poluição)

Base: Leis da Gestalt (Proximidade, Semelhança, Continuidade, Figura e Fundo), Refactoring UI, Grade de 8px.

---

## `UX-GRP-01` — Proximidade Gestalt na grade de 8px (inter >= 2x intra)
- **Método:** `híbrido` (`controlMap` + inspeção visual)
- **Severidade padrão:** `2` (Maior)
- **Regra operacional:**
  - Use escala consistente baseada em **8px** (`4, 8, 16, 24, 32, 48px`).
  - **Espaço intra-grupo** (dentro do bloco: label + input, título + subtítulo): menor (`4–8px`).
  - **Espaço inter-grupos** (entre blocos diferentes): pelo menos o **dobro** do espaço interno (`24–32px`).
- **Critério de falha:**
  - Distância entre label e input igual ou maior que a distância para o próximo campo.
  - Itens visualmente colados pertencem a escopos distintos, ou itens relacionados estão separados sem alinhamento consistente.
- **Como corrigir:**
  - Ajustar `gap`/`margin` para que a hierarquia de grupos fique evidente apenas pelo espaço em branco, sem precisar adicionar divisórias extras.

---

## `UX-GRP-02` — Regra do Card Zero (Boxless First) e proibição de nested cards
- **Método:** `híbrido` (`ux-nested-cards` + inspeção visual)
- **Severidade padrão:** `2` (Maior)
- **Regra operacional:**
  - Antes de envolver um bloco em borda, fundo e sombra, tente separá-lo apenas com **espaço em branco (`24–32px`)** e um título de seção.
  - **Cards dentro de cards (*nested cards*)** sem função estrutural clara geram poluição visual e destroem a hierarquia.
- **Critério de falha:**
  - Dois ou mais níveis de containers com borda/sombra/raio aninhados (`maxCardDepth >= 1`) onde espaço em branco ou uma superfície plana resolveria.
  - Grade de cards idênticos todos com borda, sombra e badges decorativos sem diferenciação de foco.
- **Como corrigir:**
  - Remover bordas/sombras redundantes nos níveis internos, usar contraste sutil de superfície ou espaçamento e reservar elevação apenas para elementos de primeiro plano (modais, drawers, barras flutuantes).

---

## `UX-GRP-03` — Orçamento de acento (60-30-10) e hierarquia em 3 níveis
- **Método:** `visual` (Squint Test)
- **Severidade padrão:** `2` (Maior)
- **Regra operacional:**
  - **60-30-10:** ~60% neutros/fundo, ~30% superfícies secundárias, no máximo **10%** na cor de destaque/ação.
  - **3 níveis tipográficos por bloco/card:**
    1. **Foco:** título/dado principal (maior, peso maior, alto contraste);
    2. **Suporte:** descrição/subtítulo (peso regular, neutro escuro/claro legível);
    3. **Metadados:** timestamp/categoria/contagem (menor `>= 12–14px`, neutro médio respeitando 4,5:1).
- **Critério de falha:**
  - No *Squint Test*, badges, chips ativos, ícones e múltiplos botões usam a mesma cor vibrante e brigam por atenção.
  - Mais de 3 níveis tipográficos ou estilos competindo dentro do mesmo item de lista/card.
  - Mais de duas famílias de fonte na mesma interface.
- **Como corrigir:**
  - Restringir a cor de acento à ação primária e ao indicador ativo principal; comunicar o restante com escala de tamanho, peso e contraste neutro.

---

## `UX-GRP-04` — Consistência de tokens, paleta semântica e modo escuro
- **Método:** `híbrido` (`rules.ux.blockHardcodedColors` + `ux-theme-not-applied` + visual)
- **Severidade padrão:** `2` (Maior)
- **Critério de falha:**
  - Cores semânticas usadas fora de contexto (ex.: vermelho para destaque não destrutivo).
  - Modo escuro com fundo preto puro saturado sem hierarquia de superfícies, sombras pesadas em vez de elevação por superfície, ou texto/ícone sumindo em um dos temas.
  - Mistura de ícones nativos/emojis com biblioteca de ícones SVG (ex.: emoji `↗️` em link ao lado de ícones Lucide).
- **Como corrigir:**
  - Nomear tokens por função (`--color-action`, `--color-danger`), validar contraste nos dois temas e manter uma única família de ícones SVG.
