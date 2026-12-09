# Índice de Padrões de UX/UI (`standards/ux/`)

Base modular de referência para **auditoria exploratória de melhorias** (`ux-auditor`), **revisão de PR** (`ux-reviewer`) e **design preventivo** durante implementação de telas.

> **Como usar sem estourar o contexto:** leia este índice primeiro e carregue **apenas os módulos relevantes** à tela/fluxo auditado.
> **Escala de severidade padrão (Nielsen 0–3):** `0` Cosmético · `1` Menor · `2` Maior · `3` Crítico (bloqueador).

## Catálogo de Regras

| ID | Título | Método | Sev. | Módulo |
|---|---|---|---:|---|
| `UX-COH-01` | Coesão funcional e proximidade de controles da mesma tarefa | híbrido | 3 | [01-arquitetura-espacial-e-coesao.md](01-arquitetura-espacial-e-coesao.md) |
| `UX-COH-02` | Fonte única de controles (sem duplicação espalhada) | híbrido | 2 | [01-arquitetura-espacial-e-coesao.md](01-arquitetura-espacial-e-coesao.md) |
| `UX-SPA-01` | Arquitetura espacial (Desktop vs. Mobile e zona do polegar) | híbrido | 2 | [01-arquitetura-espacial-e-coesao.md](01-arquitetura-espacial-e-coesao.md) |
| `UX-SPA-02` | Teto de área fixa/sticky (<= 35% da viewport mobile) | determinístico | 3 | [01-arquitetura-espacial-e-coesao.md](01-arquitetura-espacial-e-coesao.md) |
| `UX-SPA-03` | Padrões de leitura (F/Z), alinhamento e largura máxima | visual | 1 | [01-arquitetura-espacial-e-coesao.md](01-arquitetura-espacial-e-coesao.md) |
| `UX-GRP-01` | Proximidade Gestalt na grade de 8px (inter >= 2x intra) | híbrido | 2 | [02-agrupamento-e-ui-limpa.md](02-agrupamento-e-ui-limpa.md) |
| `UX-GRP-02` | Regra do Card Zero (Boxless First) e proibição de nested cards | híbrido | 2 | [02-agrupamento-e-ui-limpa.md](02-agrupamento-e-ui-limpa.md) |
| `UX-GRP-03` | Orçamento de acento (60-30-10) e hierarquia em 3 níveis | visual | 2 | [02-agrupamento-e-ui-limpa.md](02-agrupamento-e-ui-limpa.md) |
| `UX-GRP-04` | Consistência de tokens, paleta semântica e modo escuro | híbrido | 2 | [02-agrupamento-e-ui-limpa.md](02-agrupamento-e-ui-limpa.md) |
| `UX-ACT-01` | Ação primária única por bloco/viewport (sem competição) | híbrido | 2 | [03-hierarquia-e-acoes.md](03-hierarquia-e-acoes.md) |
| `UX-ACT-02` | Orçamento de ações por bloco (2–3 diretas + menu `...`) | híbrido | 2 | [03-hierarquia-e-acoes.md](03-hierarquia-e-acoes.md) |
| `UX-ACT-03` | Escopo de ação coerente (página vs. item vs. seleção) | visual | 2 | [03-hierarquia-e-acoes.md](03-hierarquia-e-acoes.md) |
| `UX-ACT-04` | Separação de ações destrutivas e reversibilidade | híbrido | 2 | [03-hierarquia-e-acoes.md](03-hierarquia-e-acoes.md) |
| `UX-SIG-01` | Signifiers claros, sem mystery meat e estado visual fiel | híbrido | 2 | [03-hierarquia-e-acoes.md](03-hierarquia-e-acoes.md) |
| `UX-FLW-01` | Divulgação progressiva para opções avançadas e formulários longos | híbrido | 2 | [04-fluxo-e-direcionamento.md](04-fluxo-e-direcionamento.md) |
| `UX-FLW-02` | Próximo passo óbvio (Teste dos 5 segundos) e sem becos sem saída | visual | 2 | [04-fluxo-e-direcionamento.md](04-fluxo-e-direcionamento.md) |
| `UX-FLW-03` | Redução de atrito, defaults sensatos e reconhecimento vs. memória | visual | 2 | [04-fluxo-e-direcionamento.md](04-fluxo-e-direcionamento.md) |
| `UX-FLW-04` | Navegação previsível (3–5 itens mobile; sem hambúrguer no desktop) | híbrido | 2 | [04-fluxo-e-direcionamento.md](04-fluxo-e-direcionamento.md) |
| `UX-MOB-01` | Alvos de toque >= 44×44px em viewports touch | determinístico | 2 | [05-mobile-e-acessibilidade.md](05-mobile-e-acessibilidade.md) |
| `UX-MOB-02` | Espaçamento >= 8px entre alvos interativos adjacentes | determinístico | 1 | [05-mobile-e-acessibilidade.md](05-mobile-e-acessibilidade.md) |
| `UX-MOB-03` | Inputs >= 16px no mobile, teclados corretos, `100dvh` e sem overflow | determinístico | 2 | [05-mobile-e-acessibilidade.md](05-mobile-e-acessibilidade.md) |
| `UX-A11Y-01` | Nomes acessíveis e labels visíveis (nunca só placeholder) | determinístico | 2 | [05-mobile-e-acessibilidade.md](05-mobile-e-acessibilidade.md) |
| `UX-A11Y-02` | Contraste WCAG 2.2 AA (claro/escuro) e cor não exclusiva | determinístico | 2 | [05-mobile-e-acessibilidade.md](05-mobile-e-acessibilidade.md) |
| `UX-A11Y-03` | Teclado, foco visível, `lang` declarado e movimento reduzido | determinístico | 2 | [05-mobile-e-acessibilidade.md](05-mobile-e-acessibilidade.md) |
| `UX-STA-01` | Cobertura dos 6 estados (vazio, carregando, sucesso, erro, parcial, normal) | híbrido | 2 | [06-estados-microcopy-antipatterns.md](06-estados-microcopy-antipatterns.md) |
| `UX-STA-02` | Feedback adequado (inline vs. toast) e desfazer vs. confirmar | híbrido | 2 | [06-estados-microcopy-antipatterns.md](06-estados-microcopy-antipatterns.md) |
| `UX-COPY-01` | Microcopy orientada a resultado (Verbo + Objeto) e sem jargão | híbrido | 1 | [06-estados-microcopy-antipatterns.md](06-estados-microcopy-antipatterns.md) |
| `UX-ANTI-01` | Proibição de anti-patterns e dark patterns | visual | 3 | [06-estados-microcopy-antipatterns.md](06-estados-microcopy-antipatterns.md) |

## Matriz de Severidade (Nielsen 0–3)

| Nível | Nome | Critério Prático | Prioridade sugerida |
|---:|---|---|---|
| **0** | Cosmético | Pequeno ajuste visual que não afeta o uso nem a compreensão. | Polimento (`P3`) |
| **1** | Menor | Causa leve hesitação ou desconforto, mas o usuário resolve sozinho. | Baixa (`P2`) |
| **2** | Maior | Gera erro frequente, frustração, retrabalho ou abandono de fluxo secundário. | Alta (`P1`) |
| **3** | Crítico | Impede ou sabota a tarefa principal, oculta controle essencial ou causa perda de dados. | Bloqueador (`P0`) |
