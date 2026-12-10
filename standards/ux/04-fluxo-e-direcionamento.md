# 04 — Fluxo, Direcionamento e Navegação

Base: Lei de Tesler, Lei de Miller, Divulgação Progressiva, Reconhecer em vez de Lembrar (Nielsen), Lei de Jakob.

---

## `UX-FLW-01` — Divulgação progressiva para opções avançadas e formulários longos
- **Método:** `híbrido` (`controlMap` + screenshots)
- **Severidade padrão:** `2` (Maior)
- **Regra operacional:**
  - Exiba na tela principal apenas os **20% de controles que resolvem 80% dos casos**.
  - Configurações técnicas, raras ou avançadas devem ficar recolhidas sob demanda (acordeão `"Opções avançadas"`, bottom sheet ou drawer).
  - Formulários com **mais de 6–7 campos** visíveis sem agrupamento devem ser divididos em seções claras ou etapas (stepper com progresso).
- **Critério de falha:**
  - Painéis/modais expõem blocos técnicos extensos abertos por padrão (ex.: calibração de câmera, resolução, dwell time, parâmetros internos), empurrando controles de uso frequente para baixo de um scroll longo.
  - Duas grades/seções quase idênticas empilhadas sem distinguir "ajuste imediato" de "configuração padrão".
- **Como corrigir:**
  - Recolher opções avançadas por padrão com resumo do estado atual, destacar apenas o fluxo principal e quebrar formulários longos em blocos nomeados.

---

## `UX-FLW-02` — Próximo passo óbvio (Teste dos 5 segundos) e sem becos sem saída
- **Método:** `visual` (avaliar primeira dobra *antes* de ler o código)
- **Severidade padrão:** `2` (Maior)
- **Perguntas obrigatórias:**
  1. Sem rolar e em até 5 segundos, fica óbvio **onde estou**, **o que é esta tela** e **qual é o próximo passo**?
  2. Após concluir uma ação ou cair em lista vazia/erro, há um caminho óbvio para seguir adiante?
- **Critério de falha:**
  - Primeira dobra ambígua ou cheia de controles secundários onde o objetivo principal não emerge em 3–5 segundos.
  - Fluxo termina em tela sem CTA de continuação ou sem saída clara (`Voltar`/`Cancelar`).

---

## `UX-FLW-03` — Redução de atrito, defaults sensatos e reconhecimento vs. memória
- **Método:** `visual` + contagem de passos/campos
- **Severidade padrão:** `2` (Maior)
- **O que verificar:**
  - Contar quantos cliques/toques e campos são exigidos na tarefa principal.
  - Verificar se o sistema pede informações que já conhece ou exige que o usuário lembre dados de outra tela.
  - Verificar se a lista oferece diferenciação suficiente para decidir sem adivinhar (ex.: dois dispositivos com o mesmo nome `Amazon FireTV Stick 4K` sem identificador de ambiente/IP).
- **Critério de falha:**
  - Cadastro/configuração pesada antes de entregar valor; ausência de defaults sensatos; itens ambíguos na mesma lista de seleção; formulário limpo por completo quando ocorre erro de validação.

---

## `UX-FLW-04` — Navegação previsível
- **Método:** `híbrido` (`controlMap` + screenshots)
- **Severidade padrão:** `2` (Maior)
- **Critério de falha:**
  - Menu hambúrguer escondendo a navegação principal no desktop.
  - Barra de navegação mobile com mais de 5 itens (ou abas demais >7 em uma linha / carrossel escondendo abas).
  - Falta de indicação clara de onde o usuário está (item ativo, título da página ou breadcrumb).
  - Modal aberto sobre outro modal (`modal em cima de modal`), ou modal usado para fluxos muito longos que deveriam ser página/drawer.
- **Como corrigir:**
  - Manter 3–5 destinos principais visíveis (barra inferior no mobile; sidebar/topo no desktop), destacar o destino ativo e evitar empilhar modais.
