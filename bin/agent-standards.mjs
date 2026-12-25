#!/usr/bin/env node

/**
 * Universal Agent Standards CLI
 * 
 * Comandos:
 *   agent-standards init       Auto-descobre padrões do repositório, gera agent.config.json e compila docs
 *   agent-standards discover   Apenas analisa e exibe o perfil detectado do repositório
 *   agent-standards sync       Recompila AGENTS.md, CLAUDE.md, .cursorrules a partir de agent.config.json
 *   agent-standards review     Executa o Code Review (Spec, Standards, UX e CI)
 *   agent-standards ux-audit   Audita a UI renderizada (rotas × temas × viewports) via navegador remoto
 *   agent-standards design-diff Gate de re-skin: compara dois .figcraft e só aprova mudanças de cor
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';
import { discoverRepoStandards, writeConfigFile } from '../src/discover.mjs';
import { statusLabel } from '../src/review/report.mjs';
import { runCodeReview } from '../src/review.mjs';
import { syncAgentDocs } from '../src/sync.mjs';
import { detectAuthor, dispatchRework } from '../src/dispatch.mjs';
import { applyProfile, ConfigError, loadProfile, parseConfig } from '../src/review/config.mjs';
import { runUxAudit, UxAuditError } from '../src/ux/audit.mjs';
import { resolveAuditConfig, UxConfigError } from '../src/ux/config.mjs';
import { discoverPreviewForHead } from '../src/ux/discover.mjs';
import { DESIGN_MODES, diffDesign } from '../src/design/diff.mjs';
import { DesignInputError, loadDesignDocument } from '../src/design/figcraft.mjs';
import { renderDesignDiffReport } from '../src/design/report.mjs';

const printHelp = () => {
  console.log(`
🛡️  Universal Agent Standards Engine (@apenasgabs/agent-standards)

Uso:
  agent-standards <comando> [opções]

Comandos:
  init        Inspeciona o repositório atual, cria agent.config.json e compila os arquivos de agentes
  discover    Analisa o repositório e exibe o perfil técnico identificado
  sync        Sincroniza AGENTS.md, CLAUDE.md, .cursorrules e copilot-instructions
  review      Executa auditoria de Spec, Standards e UX no diff da branch atual
  ux-audit    Renderiza a UI (rotas × temas × viewports) e mede overflow, contraste, alvos de toque e erros
  design-diff Compara dois arquivos de design (.figcraft) e reprova o re-skin que mudar algo além de cor

Códigos de saída de 'review': 0 sem bloqueio, 1 reprovado, 2 inconclusivo

Opções para 'sync' e 'init':
  --force         Substitui também documentação escrita à mão

Opções para 'review':
  --base <ref>    Branch base para comparação (padrão: origin/main)
  --output <path> Arquivo de saída para o relatório (padrão: REVIEW_REPORT.md)
  --head <ref>    Commit avaliado (padrão: HEAD)
  --task <id>     Número da issue (padrão: deduzido da branch)
  --json          Imprime o resultado em JSON
  --target <dir>  Diretório alvo a ser inspecionado (padrão: diretório atual)
  --profile <p>   Perfil global (nome em profiles/ ou caminho; padrão: AGENT_STANDARDS_PROFILE)
  --ux-audit auto Roda o ux-audit quando a UI mudou e não há auditoria deste commit
  --ux-routes a,b Rotas usadas pelo ux-audit automático
  --dispatch      Se reprovado e o autor for agente de IA, abre retrabalho no Paperclip (PAPERCLIP_* no ambiente)
  --author <a>    ai | human | auto (padrão) para decidir o despacho

Opções para 'ux-audit' (padrões vêm da seção "ux" do agent.config.json):
  --url <url>       URL base do app (padrão: ux.baseUrl ou o preview publicado para o HEAD)
  --profile <p>     Perfil global (padrão: AGENT_STANDARDS_PROFILE)
  --routes <a,b>    Rotas a auditar (ex.: /list,/stock)
  --themes <a,b>    Restringe aos temas informados
  --config <path>   Arquivo JSON alternativo com a seção "ux"
  --out <dir>       Pasta de saída (padrão: .ux-review)
  --guide           Gera manual do produto pronto para o GitHub (sem dados técnicos)
  --guide-out <dir> Pasta do manual gerado com --guide (padrão: docs/guide)
  --guide-title <t> Nome do produto no cabeçalho do manual
  --guide-split <n> Quebra em features/*.md acima de N funcionalidades (padrão: 6)
  --local           Usa Chromium local em vez de BROWSERLESS_HOST/BROWSERLESS_TOKEN
  --json            Imprime o resultado em JSON
  Códigos de saída: 0 sem bloqueio, 1 achado grave, 2 erro de configuração/conexão

Opções para 'design-diff':
  --base <path>     Arquivo de design aprovado (.figcraft ou document.json)
  --head <path>     Arquivo entregue, que deve ser uma cópia do base
  --mode <m>        reskin (padrão): só cores, paints e variables de cor podem mudar
  --output <path>   Relatório Markdown (padrão: DESIGN_DIFF_REPORT.md)
  --json            Imprime o resultado em JSON
  Códigos de saída: 0 só cor mudou, 1 mudança fora de cor, 2 entrada inválida

Exemplos:
  npx @apenasgabs/agent-standards init
  npx @apenasgabs/agent-standards sync
  npx @apenasgabs/agent-standards review --base origin/main
  BROWSERLESS_HOST=host:9222 BROWSERLESS_TOKEN=*** npx @apenasgabs/agent-standards ux-audit --url http://host:5173
`);
};

const main = async () => {
  const args = process.argv.slice(2);
  const command = args[0] || '--help';

  if (command === '--help' || command === '-h' || command === 'help') {
    printHelp();
    return;
  }

  const cwd = process.cwd();
  const syncOptions = {
    force: args.includes('--force'),
    onSkip: (doc) => console.warn(`⏭️  ${doc} mantido: foi escrito à mão (use --force para substituir).`),
  };

  if (command === 'discover') {
    console.log(`🔍 [agent-standards] Analisando repositório em: ${cwd}...`);
    const { findings, generatedConfig } = discoverRepoStandards(cwd);
    console.log(`\n📊 Perfil Técnico Identificado:`);
    console.log(`   • Linguagem:    ${findings.language.toUpperCase()}`);
    console.log(`   • Build Tool:   ${findings.buildTool}`);
    console.log(`   • Framework:    ${findings.framework}`);
    console.log(`   • Arquitetura:  ${findings.architecture}`);
    console.log(`   • Test Runner:  ${findings.test}`);
    if (findings.details && Object.keys(findings.details).length > 0) {
      console.log(`   • Características Idiomáticas Detectadas:`);
      for (const [k, v] of Object.entries(findings.details)) {
        console.log(`     - ${k}: ${v}`);
      }
    }
    console.log(`\n💡 Preset Recomendado: "${generatedConfig.preset}"`);
    return;
  }

  if (command === 'init') {
    console.log(`🚀 [agent-standards] Inicializando padrões de agentes em: ${cwd}...`);
    const { findings, generatedConfig } = discoverRepoStandards(cwd);
    console.log(`✅ Padrões detectados: Preset "${generatedConfig.preset}"`);

    const configPath = writeConfigFile(cwd, generatedConfig);
    console.log(`📄 Configuração salva em: ${configPath}`);

    console.log(`🔄 Compilando arquivos nativos de agentes...`);
    const files = syncAgentDocs(cwd, generatedConfig, syncOptions);
    console.log(`✨ Arquivos sincronizados com sucesso:`);
    files.forEach((f) => console.log(`   • ${f}`));
    console.log(`\n🎉 Pronto! Todos os seus agentes (AGY, Claude, Cursor, Copilot) agora compartilham as mesmas regras.`);
    return;
  }

  if (command === 'sync') {
    console.log(`🔄 [agent-standards] Sincronizando documentações de agentes a partir de agent.config.json...`);
    const files = syncAgentDocs(cwd, null, syncOptions);
    console.log(`✨ Documentações atualizadas:`);
    files.forEach((f) => console.log(`   • ${f}`));
    return;
  }

  if (command === 'review') {
    const names = ['base', 'head', 'task', 'target', 'output', 'profile', 'ux-audit', 'ux-routes', 'author'];
    const { values } = parseArgs({
      args: args.slice(1),
      options: { ...Object.fromEntries(names.map((n) => [n, { type: 'string' }])), json: { type: 'boolean' }, dispatch: { type: 'boolean' } },
    });
    const { json, dispatch, author = 'auto', 'ux-audit': uxAudit, 'ux-routes': uxRoutes, ...reviewOpts } = values;
    if (!['ai', 'human', 'auto'].includes(author)) {
      console.error('❌ --author aceita ai, human ou auto.');
      process.exitCode = 2;
      return;
    }
    if (uxAudit && !['auto', 'off'].includes(uxAudit)) {
      console.error('❌ --ux-audit aceita "auto" ou "off".');
      process.exitCode = 2;
      return;
    }
    if (uxAudit) reviewOpts.uxAudit = uxAudit;
    if (uxRoutes) reviewOpts.uxRoutes = uxRoutes.split(',').map((r) => r.trim()).filter(Boolean);
    if (!json) console.log(`🛡️  [agent-standards] Iniciando Code Review...`);
    const res = await runCodeReview({ target: cwd, ...reviewOpts });
    let dispatched = null;
    if (dispatch) {
      if (res.status !== 'NEEDS_CHANGES') dispatched = { dispatched: false, reason: 'sem bloqueios: nada a despachar' };
      else {
        const targetDir = resolve(reviewOpts.target ?? cwd);
        const who = detectAuthor((command, gitArgs) => execFileSync(command, gitArgs, { cwd: targetDir, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] }), author);
        dispatched = who.type === 'ai' ? { ...(await dispatchRework({ result: res })), author: who } : { dispatched: false, reason: `autor humano (${who.evidence})`, author: who };
      }
    }
    if (json) {
      console.log(JSON.stringify({ ...res, dispatch: dispatched }, null, 2));
    } else {
      console.log(`\n🏁 Resultado: ${statusLabel(res.status)}`);
      console.log(`📄 Relatório: ${res.reportPath}`);
      if (dispatched?.dispatched) console.log(`🚀 Retrabalho despachado no Paperclip: ${dispatched.issue}${dispatched.warning ? ` (${dispatched.warning})` : ''}`);
      else if (dispatched) console.warn(`⏭️  Sem despacho: ${dispatched.reason}`);
    }
    if (res.status === 'NEEDS_CHANGES') process.exitCode = 1;
    if (res.status === 'INCONCLUSIVE') process.exitCode = 2;
    return;
  }

  if (command === 'ux-audit') {
    const names = ['url', 'routes', 'themes', 'config', 'out', 'target', 'profile', 'guide-out', 'guide-title', 'guide-split'];
    const { values } = parseArgs({
      args: args.slice(1),
      options: {
        ...Object.fromEntries(names.map((n) => [n, { type: 'string' }])),
        local: { type: 'boolean' },
        json: { type: 'boolean' },
        guide: { type: 'boolean' },
      },
    });
    const target = resolve(values.target ?? cwd);
    const split = (v) => (v ? v.split(',').map((x) => x.trim()).filter(Boolean) : undefined);
    try {
      const configPath = resolve(target, values.config ?? 'agent.config.json');
      const own = existsSync(configPath) ? parseConfig(readFileSync(configPath, 'utf-8')) : { rules: {}, overrides: [], ux: null, source: 'sem config' };
      const profile = loadProfile(values.profile ?? process.env.AGENT_STANDARDS_PROFILE, target);
      const section = applyProfile(own, profile).ux;
      let url = values.url;
      if (!url && (!section?.baseUrl || section.baseUrl === 'auto')) {
        try {
          url = discoverPreviewForHead(target)?.url;
        } catch (err) {
          console.warn(`⚠️  Não foi possível consultar o preview do commit: ${String(err.message).split('\n')[0]}`);
        }
      }
      const config = resolveAuditConfig(section, {
        url,
        routes: split(values.routes),
        themes: split(values.themes),
        out: values.out,
        guide: values.guide,
        guideOut: values['guide-out'],
        guideTitle: values['guide-title'],
        guideSplit: values['guide-split'],
      });
      // Progresso vai para stderr: stdout fica só com o resultado (`ux-audit --json | jq` funciona).
      console.error(`🎨 [agent-standards] Auditando ${config.routes.length} rota(s) × ${config.themes.length} tema(s) × ${config.viewports.length} viewport(s) em ${config.baseUrl}...`);
      const res = await runUxAudit({ target, config, local: values.local });
      if (values.json) console.log(JSON.stringify(res, null, 2));
      else {
        console.log(`\n🏁 ${res.summary.combinations} combinação(ões): 🔴 ${res.summary.hard} grave(s) · 🟡 ${res.summary.medium} ressalva(s)`);
        console.log(`📄 Relatório: ${res.markdownPath}`);
        if (res.guide) {
          const modeLabel = res.guide.mode === 'split' ? `${res.guide.featureCount} funcionalidades em arquivos separados` : `${res.guide.featureCount} funcionalidade(s) em arquivo único`;
          console.log(`📖 Guia do produto: ${res.guide.indexPath} (${modeLabel})`);
        }
      }
      if (res.summary.hard > 0) process.exitCode = 1;
    } catch (err) {
      if (!(err instanceof UxConfigError || err instanceof UxAuditError || err instanceof ConfigError)) throw err;
      console.error(`❌ ${err.message}`);
      process.exitCode = 2;
    }
    return;
  }

  if (command === 'design-diff') {
    let values;
    try {
      ({ values } = parseArgs({
        args: args.slice(1),
        options: { base: { type: 'string' }, head: { type: 'string' }, mode: { type: 'string' }, output: { type: 'string' }, json: { type: 'boolean' } },
      }));
    } catch (err) {
      console.error(`❌ ${err.message}`);
      process.exitCode = 2;
      return;
    }
    const mode = values.mode ?? 'reskin';
    if (!DESIGN_MODES.includes(mode)) {
      console.error(`❌ --mode aceita: ${DESIGN_MODES.join(', ')}.`);
      process.exitCode = 2;
      return;
    }
    if (!values.base || !values.head) {
      console.error('❌ Informe --base e --head (arquivos .figcraft ou document.json).');
      process.exitCode = 2;
      return;
    }
    // Qualquer falha ao ler as entradas ou gravar o relatório é erro de entrada (2), nunca "reprovado" (1).
    const inputError = (err) => {
      console.error(`❌ ${err instanceof DesignInputError ? err.message : `entrada inválida: ${err.message}`}`);
      process.exitCode = 2;
    };
    let base;
    let head;
    try {
      base = loadDesignDocument(values.base);
      head = loadDesignDocument(values.head);
    } catch (err) {
      inputError(err);
      return;
    }
    const res = diffDesign(base, head, { mode });
    const reportPath = resolve(cwd, values.output ?? 'DESIGN_DIFF_REPORT.md');
    try {
      writeFileSync(reportPath, renderDesignDiffReport(res, { base: values.base, head: values.head }));
    } catch (err) {
      inputError(new Error(`não foi possível gravar o relatório em ${reportPath} (${err.message})`));
      return;
    }
    if (values.json) console.log(JSON.stringify({ ...res, reportPath }, null, 2));
    else {
      console.log(`🏁 Resultado: ${statusLabel(res.status)} · 🔴 ${res.stats.blocking} bloqueio(s) · 🟡 ${res.stats.warnings} aviso(s) · 🎨 ${res.stats.colorChanges} mudança(s) de cor`);
      console.log(`📄 Relatório: ${reportPath}`);
    }
    if (res.status === 'NEEDS_CHANGES') process.exitCode = 1;
    return;
  }

  console.error(`❌ Comando desconhecido: "${command}"\nExecute 'agent-standards --help' para ver os comandos.`);
  process.exit(1);
};

main().catch((err) => {
  console.error('❌ Erro inesperado:', err);
  process.exit(1);
});
