# 03 — Hierarquia de Ações e Signifiers

Base: Efeito Von Restorff, Lei de Hick, Affordance & Signifier (Don Norman), Prevenção de Erros (Nielsen).

---

## `UX-ACT-01` — Ação primária única por bloco/viewport (sem competição)
- **Método:** `híbrido` (`controlMap` + screenshots)
- **Severidade padrão:** `2` (Maior)
- **Critério de falha:**
  - Mais de um botão com peso visual primário (mesmo preenchimento vibrante/alto contraste) competindo na mesma área ou dobra.
  - Chips/filtros selecionados com exatamente o mesmo destaque visual do botão de ação primária (ex.: filtro `Tudo` roxo sólido ao lado do CTA `Buscar` roxo sólido).
  - Botão primário em modal atribuído a um utilitário raro (ex.: `Instalar Web App`) em vez da ação principal do painel.
- **Como corrigir:**
  - Reservar o estilo primário preenchido para **1 ação principal por bloco**; usar estilo neutro/outline/ghost para filtros selecionados e ações secundárias.

---

## `UX-ACT-02` — Orçamento de ações por bloco (2–3 diretas + menu `...`)
- **Método:** `híbrido` (`controlMap` agrupado por card/toolbar + screenshots)
- **Severidade padrão:** `2` (Maior)
- **Regra operacional:**
  - Mostrar no máximo **1 ação primária + 1 a 2 ações secundárias** diretas por card, linha de tabela ou barra.
  - Da **4ª ação em diante** (ou em listas verticais de 5+ botões utilitários no mesmo bloco), agrupar ações menos frequentes em menu de transbordo (`...` / "Mais ações") ou seções separadas.
- **Critério de falha:**
  - Cards de lista com 4 a 6 botões simultâneos expostos em cada linha (ex.: arrastar + tocar a seguir + subir + descer + votar + excluir).
  - Pilha de 6+ botões de largura total com o mesmo peso no mesmo card sem agrupamento por frequência ou risco.
- **Como corrigir:**
  - Deixar visíveis apenas as 2–3 ações mais frequentes e mover ações secundárias/administrativas/destrutivas para menu `...`.

---

## `UX-ACT-03` — Escopo de ação coerente (página vs. item vs. seleção)
- **Método:** `visual` (`controlMap.region` + screenshots)
- **Severidade padrão:** `2` (Maior)
- **Regra operacional:**
  - **Ação global da tela** -> cabeçalho (desktop) ou barra inferior/FAB (mobile).
  - **Ação de um item** -> dentro da própria linha/card do item.
  - **Ação em lote** -> barra contextual que só aparece quando há seleção.
  - **Modificador vs. Fonte exclusiva** -> não misturar chips mutuamente exclusivos com toggles modificadores usando o mesmo estilo (ex.: fontes `Tudo / YouTube / Spotify` misturadas com o modificador `Karaokê`).
- **Critério de falha:**
  - Botão de escopo global misturado em seção de outra categoria (ex.: ação de Auto-DJ/Fila dentro de `Acervo & Rede`), ou modificador renderizado igual a opções mutuamente exclusivas.

---

## `UX-ACT-04` — Separação de ações destrutivas e reversibilidade
- **Método:** `híbrido` (`controlMap.bbox` + inspeção de código/fluxo)
- **Severidade padrão:** `2` (Maior)
- **Critério de falha:**
  - Botão destrutivo (`Excluir`, `Remover`, `Limpar`, `×`) fisicamente colado à ação de confirmação/uso frequente sem espaçamento ou agrupamento protetor.
  - Confirmação modal para ação facilmente reversível (deveria executar + oferecer `Desfazer`), ou ausência de confirmação clara para ação irreversível.
- **Como corrigir:**
  - Afastar espacialmente ou mover a ação destrutiva para menu `...`; usar cor semântica de perigo; preferir `Desfazer` em ações reversíveis e confirmação explícita do impacto ("Excluir 3 itens? Isso não pode ser desfeito.") nas irreversíveis.

---

## `UX-SIG-01` — Signifiers claros, sem *mystery meat* e estado visual fiel
- **Método:** `híbrido` (`controlMap` + screenshots)
- **Severidade padrão:** `2` (Maior)
- **Critério de falha:**
  - Botão só com ícone para ação incomum ou específica do domínio sem texto visível (ex.: `▶|`, `✏️` isolado sem contexto).
  - **Ícones idênticos ou quase idênticos para funções diferentes** no mesmo bloco (ex.: `^` para mover item para cima imediatamente ao lado de `^ 0` para votar).
  - **Ícone de estado invertido** (ex.: cadeado fechado `🔒` indicando modo desbloqueado/ativo).
  - Rótulos de abas ou botões truncados com reticências (`Acervo & Re...`) ou siglas opacas (`+ PL`).
  - Botão `disabled` sem explicação próxima do motivo (`ux-disabled-without-reason`).
- **Como corrigir:**
  - Usar ícones distintos por semântica, acompanhar ícones não universais com rótulo curto, refletir o estado atual (não a ação inversa) no ícone de status e explicar sempre por que um controle está bloqueado.
