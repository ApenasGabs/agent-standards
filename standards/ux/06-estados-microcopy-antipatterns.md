# 06 — Estados, Microcopy e Anti-Patterns

Base: Visibilidade do Status do Sistema (Nielsen), 6 Estados de UI, Microcopy orientada a ação, Catálogo de Dark Patterns (Harry Brignull).

---

## `UX-STA-01` — Cobertura dos 6 estados obrigatórios
- **Método:** `híbrido` (runtime + leitura direcionada do código da rota)
- **Severidade padrão:** `2` (Maior)
- **Os 6 estados:** `vazio` (`empty`), `carregando` (`loading`), `sucesso` (`success`), `erro` (`error`), `parcial` (`partial`) e `normal` (`populated`).
- **Critério de falha:**
  - **Vazio:** tela/lista em branco sem explicar o que viverá ali e sem CTA para o primeiro passo.
  - **Carregando:** ação assíncrona sem skeleton/spinner ou travando sem feedback acima de `~400ms–1s`.
  - **Erro:** erro genérico (`"Algo deu errado"`, `"Erro 500"`) sem explicar causa em linguagem humana nem oferecer recuperação (`Tentar novamente`).
  - **Parcial / Offline:** falha parcial de uma fonte ou queda de rede quebra a tela inteira em vez de degradar com clareza.
- **Como corrigir:**
  - Garantir tratamento explícito dos 6 estados no componente da rota, com empty states acionáveis e mensagens de erro com solução.

---

## `UX-STA-02` — Feedback adequado (inline vs. toast) e desfazer vs. confirmar
- **Método:** `híbrido` (runtime + inspeção de código)
- **Severidade padrão:** `2` (Maior)
- **Critério de falha:**
  - Toast usado para erros críticos que exigem leitura/ação do usuário (some rápido demais) ou posicionado sobre botões clicáveis no rodapé.
  - Validação agressiva exibindo erro a cada tecla digitada antes de o usuário terminar o campo (preferir `onBlur` + correção em tempo real após erro).
  - Erro de formulário longe do campo afetado ou limpando os dados já digitados.
- **Como corrigir:**
  - Usar feedback **inline** junto ao campo/controle para erros e validações; reservar toast para confirmações breves não críticas, acima das áreas de ação; oferecer `Desfazer` em ações reversíveis.

---

## `UX-COPY-01` — Microcopy orientada a resultado e sem jargão
- **Método:** `híbrido` (`ux-generic-cta` + leitura dos textos na tela)
- **Severidade padrão:** `1` (Menor) / `2` (Maior quando gera ambiguidade de ação)
- **Critério de falha:**
  - Botão com rótulo genérico (`OK`, `Enviar`, `Confirmar`, `Clique aqui`, `Saiba mais`) em vez de **Verbo + Objeto** (`Salvar endereço`, `Adicionar à fila`).
  - Siglas opacas em botões (ex.: `+ PL` em vez de `+ Playlist` ou ícone claro com rótulo).
  - Jargão técnico/interno exposto ao usuário final (ex.: caminhos de pasta `./data/music`, parâmetros como `Dwell 560 ms`, `Mini-HUD`, `Registro #4431`).
  - Copy inflada ou robótica ("Desbloqueie o poder de…", "Experiência incrível") ou mistura de idioma/tom na mesma tela.
  - Diálogo de confirmação vago (`"Tem certeza?"`) sem dizer o que será perdido.

---

## `UX-ANTI-01` — Proibição de anti-patterns e dark patterns
- **Método:** `visual` + inspeção de fluxo
- **Severidade padrão:** `3` (Crítico para dark patterns) / `2` (Maior para anti-patterns)
- **Dark patterns proibidos (risco de confiança, CDC e LGPD):**
  - *Confirmshaming* ("Não, prefiro pagar mais caro"), *Roach motel* (fácil entrar, difícil cancelar), *Sneak into basket*, custos escondidos no último passo, opt-out pré-marcado, falsa hierarquia ("Aceitar tudo" gigante vs. "Recusar" escondido), urgência/escassez falsa, anúncios disfarçados.
- **Anti-patterns de usabilidade a sinalizar:**
  - Carrossel escondendo conteúdo crítico; scroll infinito sem acesso ao rodapé ou posição; mídia com autoplay com som; link que parece botão ou botão primário que parece link; CAPTCHA desnecessário em fluxo simples.
