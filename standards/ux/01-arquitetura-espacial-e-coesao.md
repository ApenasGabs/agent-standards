# 01 — Arquitetura Espacial e Coesão Funcional

Base: Mapeamento (Don Norman), Proximidade (Gestalt), Lei de Fitts, Padrões F e Z, Zona do Polegar (Mobile-First).

---

## `UX-COH-01` — Coesão funcional e proximidade de controles da mesma tarefa
- **Método:** `híbrido` (`controlMap` + screenshots + inspeção de abas/modais)
- **Severidade padrão:** `3` (Crítico)
- **Princípio:** Controles que operam sobre o mesmo objeto ou na mesma tarefa frequente devem viver **no mesmo bloco espacial** (ou a 1 toque contextual direto).
- **O que verificar:**
  - Agrupe os controles do `controlMap` (tela principal + modais/abas) por **domínio funcional** (ex.: *reprodução* = play, pause, pular, progresso, volume, saída de áudio; *busca* = campo, filtros, limpar; *edição* = campos, salvar, cancelar).
  - Verifique se algum controle essencial do mesmo domínio foi jogado em outra região distante (`header` vs `footer`), em outra aba ou enterrado em um modal de configurações com scroll profundo.
  - Verifique "controles homônimos/armadilha" (ex.: dois controles de volume diferentes onde o primeiro visível não controla o dispositivo ativo).
- **Critério de falha:**
  - Controles usados em conjunto na tarefa principal estão em regiões desconexas ou exigem abrir modal/aba + rolar para concluir uma ação básica (ex.: `Play/Pause` na tela principal e `Volume` em `Configurações`).
  - Controle de um domínio misturado dentro de um bloco de domínio sem relação (contaminação de barra).
- **Como corrigir:**
  - Trazer os controles frequentes do mesmo domínio para o mesmo container (ex.: volume e seletor rápido de saída junto ao player) e manter configurações raras separadas.

---

## `UX-COH-02` — Fonte única de controles (sem duplicação espalhada)
- **Método:** `híbrido` (`controlMap` entre tela principal, abas e modais)
- **Severidade padrão:** `2` (Maior)
- **Critério de falha:**
  - O mesmo controle/toggle/lista aparece replicado em dois ou mais lugares distintos (ex.: na tela principal e dentro de Configurações, ou repetido em duas abas do mesmo modal), gerando dúvida sobre qual é a fonte oficial e inflando a interface.
- **Como corrigir:**
  - Definir uma única casa canônica para cada controle e, quando necessário, oferecer apenas um atalho de navegação para ela.

---

## `UX-SPA-01` — Arquitetura espacial (Desktop vs. Mobile e zona do polegar)
- **Método:** `híbrido` (`controlMap.bbox` + `inThumbZone` + screenshots)
- **Severidade padrão:** `2` (Maior)
- **Referência de posicionamento:**

| Elemento | Desktop | Mobile | Regra |
|---|---|---|---|
| **Navegação principal** | Barra lateral esquerda (apps complexos) ou topo (apps simples). | Barra inferior fixa (3 a 5 itens). | Nunca esconder navegação principal em hambúrguer no desktop. |
| **Busca e filtros** | Topo da área de conteúdo, à esquerda ou centro. | Topo fixo ou acessível via barra inferior. | Visível em catálogos e listas grandes. |
| **Ação primária (CTA)** | Canto superior direito da seção (criar) ou rodapé direito do form (salvar). | Metade inferior da tela (zona do polegar: botão fixo no rodapé ou FAB). | Apenas uma ação primária por tela/bloco. |
| **Ação secundária** | À esquerda da primária (`[Cancelar] [Salvar]`). | Abaixo da primária ou barra superior (`Voltar`). | Estilo visual mais leve (`outline` ou texto). |
| **Ação destrutiva** | Separada espacialmente da confirmação (canto oposto ou menu `...`). | Menu de opções `...` ou fim das configurações. | Cor semântica + confirmação só se irreversível. |
| **Feedback / Status** | Inline junto ao campo/botão para erro; toast discreto para aviso. | Inline no campo; toast acima da barra inferior sem cobrir controles. | Nunca usar toast para erros críticos que exigem ação. |

- **Critério de falha:**
  - Ação principal recorrente no mobile colocada apenas no canto superior (fora da zona do polegar) sem justificativa.
  - Toast ou banner fixo sobrepondo botões interativos do rodapé.

---

## `UX-SPA-02` — Teto de área fixa/sticky (`<= 35%` da viewport mobile)
- **Método:** `determinístico` (`ux-sticky-header-height`)
- **Severidade padrão:** `3` (Crítico em mobile) / `2` (Maior em desktop)
- **O que medir:** Soma da altura de elementos `position: sticky` ou `fixed` ancorados no topo (ex.: `<header>` com player, reações, inputs e abas) em proporção à `window.innerHeight`.
- **Critério de falha:**
  - Cabeçalho/topo fixo ocupa mais de **35%** da altura da viewport (`> ~284px` em `812px`), espremendo listas, letras, formulários ou resultados abaixo dele.
  - Campos de configuração pontual (ex.: "Seu nome") presos permanentemente em header `sticky`.
- **Como corrigir:**
  - Compactar o player em mini-barra ao rolar, remover campos de uso único do header fixo e mover a navegação principal para barra inferior compacta (`56–64px`).

---

## `UX-SPA-03` — Padrões de leitura (F/Z), alinhamento e largura máxima
- **Método:** `visual`
- **Severidade padrão:** `1` (Menor)
- **Critério de falha:**
  - Blocos longos de texto ou listas centralizados (dificultam a varredura).
  - Conteúdo esticado ponta a ponta em desktop largo (`1440px+`) sem largura máxima de leitura (`~1200px` para app / `45–75` caracteres para texto corrido).
  - Margem lateral inferior a `16px` em mobile.
- **Como corrigir:**
  - Alinhar textos e listas à esquerda (centralizar apenas títulos curtos/empty states), limitar largura de container em desktop e manter margem lateral `>= 16px` no mobile.
