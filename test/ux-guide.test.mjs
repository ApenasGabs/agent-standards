import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { inspectFlowStepTarget, runUxAudit } from '../src/ux/audit.mjs';
import {
  CALLOUT_BADGE_SIZE,
  computeCalloutLayout,
  hasPrivateOrInternalEndpoint,
  sanitizePublicText,
  selectCalloutControls,
} from '../src/ux/callouts.mjs';
import { resolveAuditConfig, UxConfigError } from '../src/ux/config.mjs';
import { generateProductGuide } from '../src/ux/guide.mjs';

const makeTempDir = () => mkdtempSync(join(tmpdir(), 'agent-standards-guide-'));

const writeFakePng = (dir, name) => {
  writeFileSync(join(dir, name), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
};

test('resolveAuditConfig: suporta --guide, overrides e title/description por rota', () => {
  const off = resolveAuditConfig({ baseUrl: 'https://app.test' });
  assert.equal(off.guide.enabled, false);
  assert.equal(off.guide.outDir, 'docs/guide');
  assert.equal(off.guide.splitAfter, 6);

  const on = resolveAuditConfig(
    {
      baseUrl: 'https://app.test',
      routes: ['/', { path: '/estoque', title: 'Estoque', description: 'Gerencie seus itens.' }],
      guide: { enabled: true, outDir: 'docs/manual', title: 'MeuApp', splitAfter: 4 },
    },
    { guideSplit: '3' }
  );
  assert.equal(on.guide.enabled, true);
  assert.equal(on.guide.outDir, 'docs/manual');
  assert.equal(on.guide.title, 'MeuApp');
  assert.equal(on.guide.splitAfter, 3);
  assert.equal(on.routes[1].title, 'Estoque');
  assert.equal(on.routes[1].description, 'Gerencie seus itens.');

  assert.throws(
    () => resolveAuditConfig({ baseUrl: 'https://app.test' }, { guide: true, guideSplit: '0' }),
    UxConfigError
  );
  assert.throws(
    () => resolveAuditConfig({ baseUrl: 'https://app.test', guide: { outDir: '   ' } }),
    UxConfigError
  );
  assert.throws(
    () => resolveAuditConfig({ baseUrl: 'https://app.test' }, { guide: true, guideOut: '../fora' }),
    UxConfigError
  );
  assert.throws(
    () => resolveAuditConfig({ baseUrl: 'https://app.test' }, { guide: true, guideOut: '/tmp/fora' }),
    UxConfigError
  );

  // Flags --guide-* ativam o modo guia automaticamente
  const implicit = resolveAuditConfig({ baseUrl: 'https://app.test' }, { guideOut: 'docs/manual' });
  assert.equal(implicit.guide.enabled, true);
  assert.equal(implicit.guide.outDir, 'docs/manual');
});

test('generateProductGuide: gera arquivo único pronto para GitHub sem dados técnicos', () => {
  const dir = makeTempDir();
  try {
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: '@apenasgabs/meu-estoque' }), 'utf-8');
    const auditOutDir = join(dir, '.ux-review');
    mkdirSync(auditOutDir, { recursive: true });
    writeFakePng(auditOutDir, 'root__light__1440x900.png');
    writeFakePng(auditOutDir, 'root__dark__1440x900.png');
    writeFakePng(auditOutDir, 'root__light__375x812.png');
    writeFakePng(auditOutDir, 'estoque__light__1440x900.png');
    writeFakePng(auditOutDir, 'estoque__dark__1440x900.png');

    const config = resolveAuditConfig(
      {
        baseUrl: 'https://preview-abc123.vercel.app',
        routes: ['/', { path: '/estoque', title: 'Controle de Estoque', description: 'Veja e atualize quantidades disponíveis.' }],
      },
      { guide: true }
    );

    const desktopVp = { name: 'desktop', width: 1440, height: 900, touch: false };
    const mobileVp = { name: 'mobile', width: 375, height: 812, touch: true };

    const result = {
      head: 'deadbeef1234567890',
      matrix: [
        {
          route: '/',
          theme: 'light',
          viewport: desktopVp,
          screenshot: 'root__light__1440x900.png',
          signals: {
            pageTitle: 'Visão Geral | Meu Estoque',
            heading: 'Painel Inicial',
            metaDescription: 'Acompanhe os alertas e o resumo do seu estoque.',
            controlMap: [
              { role: 'link', visibleText: 'Início', region: { landmark: 'navigation' } },
              { role: 'link', visibleText: 'Estoque', region: { landmark: 'navigation' } },
              { role: 'button', visibleText: 'Adicionar item', region: { landmark: 'main' } },
              { role: 'button', visibleText: '#btn-secret-id', region: { landmark: 'main' } },
            ],
            inputs: [{ selector: '#search-input', type: 'search', label: 'Buscar produto', placeholder: 'Digite o nome' }],
          },
          findings: [{ ruleId: 'ux-contrast', severity: 'medium', selector: '.btn-primary', description: 'Contraste baixo' }],
        },
        {
          route: '/',
          theme: 'dark',
          viewport: desktopVp,
          screenshot: 'root__dark__1440x900.png',
          signals: { pageTitle: 'Visão Geral | Meu Estoque', heading: 'Painel Inicial', controlMap: [], inputs: [] },
          findings: [],
        },
        {
          route: '/',
          theme: 'light',
          viewport: mobileVp,
          screenshot: 'root__light__375x812.png',
          signals: { pageTitle: 'Visão Geral | Meu Estoque', heading: 'Painel Inicial', controlMap: [], inputs: [] },
          findings: [],
        },
        {
          route: '/estoque',
          theme: 'light',
          viewport: desktopVp,
          screenshot: 'estoque__light__1440x900.png',
          signals: {
            heading: 'Estoque',
            controlMap: [
              { role: 'link', visibleText: 'Início', region: { landmark: 'navigation' } },
              { role: 'link', visibleText: 'Estoque', region: { landmark: 'navigation' } },
              { role: 'button', visibleText: 'Registrar entrada', region: { landmark: 'main' } },
            ],
            inputs: [{ selector: 'input[name=qty]', type: 'number', label: 'Quantidade', placeholder: null }],
          },
          findings: [],
        },
        {
          route: '/estoque',
          theme: 'dark',
          viewport: desktopVp,
          screenshot: 'estoque__dark__1440x900.png',
          signals: { heading: 'Estoque', controlMap: [], inputs: [] },
          findings: [{ ruleId: 'ux-theme-not-applied', severity: 'medium', selector: null, description: 'Tema escuro não mudou' }],
        },
      ],
    };

    const guide = generateProductGuide({ targetDir: dir, auditOutDir, config, result });
    assert.equal(guide.mode, 'single');
    assert.equal(guide.indexPath, 'docs/guide/README.md');
    assert.equal(guide.files.length, 1);

    const md = readFileSync(join(dir, guide.indexPath), 'utf-8');
    assert.match(md, /# Guia de Uso — Meu Estoque/);
    assert.match(md, /## Navegação principal/);
    assert.match(md, /## Painel Inicial/);
    assert.match(md, /## Controle de Estoque/);
    assert.match(md, /<picture>/);
    assert.match(md, /prefers-color-scheme: dark/);
    assert.match(md, /\.\/assets\/inicio-desktop-dark\.png/);
    assert.match(md, /<details>/);
    assert.match(md, /\.\/assets\/inicio-mobile-light\.png/);
    // No /estoque o dark teve ux-theme-not-applied, então cai para imagem simples light
    assert.match(md, /!\[Controle de Estoque \(Desktop\)\]\(\.\/assets\/estoque-desktop-light\.png\)/);
    assert.match(md, /\*\*Buscar produto\*\* \(Busca\)/);
    assert.match(md, /\*\*Adicionar item\*\*/);
    assert.match(md, /\*\*Registrar entrada\*\*/);

    // Garantia estrita: zero vazamento técnico
    for (const forbidden of ['ux-contrast', 'ux-theme-not-applied', '.btn-primary', '#btn-secret-id', '#search-input', 'deadbeef', 'preview-abc123']) {
      assert.equal(md.includes(forbidden), false, `Não deveria conter dado técnico: ${forbidden}`);
    }

    assert.equal(existsSync(join(dir, 'docs/guide/assets/inicio-desktop-light.png')), true);
    assert.equal(existsSync(join(dir, 'docs/guide/assets/inicio-desktop-dark.png')), true);
    // Tema escuro não aplicado em /estoque não deve deixar PNG órfão em assets/
    assert.equal(existsSync(join(dir, 'docs/guide/assets/estoque-desktop-dark.png')), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('generateProductGuide: preserva acentos em âncoras GFM, deduplica colisões e extrai título "App | Tela"', () => {
  const dir = makeTempDir();
  try {
    const auditOutDir = join(dir, '.ux-review');
    mkdirSync(auditOutDir, { recursive: true });
    writeFakePng(auditOutDir, 'cfg1__light__1440x900.png');
    writeFakePng(auditOutDir, 'cfg2__light__1440x900.png');
    writeFakePng(auditOutDir, 'rel__light__1440x900.png');

    const config = resolveAuditConfig(
      {
        baseUrl: 'https://app.test',
        routes: ['/cfg-1', '/cfg-2', '/relatorios'],
      },
      { guide: true, guideTitle: 'MeuApp' }
    );
    const vp = { name: 'desktop', width: 1440, height: 900, touch: false };
    const result = {
      matrix: [
        { route: '/cfg-1', theme: 'light', viewport: vp, screenshot: 'cfg1__light__1440x900.png', signals: { heading: 'Configurações', controlMap: [], inputs: [] }, findings: [] },
        { route: '/cfg-2', theme: 'light', viewport: vp, screenshot: 'cfg2__light__1440x900.png', signals: { heading: 'Configurações', controlMap: [], inputs: [] }, findings: [] },
        { route: '/relatorios', theme: 'light', viewport: vp, screenshot: 'rel__light__1440x900.png', signals: { pageTitle: 'MeuApp | Relatórios', controlMap: [], inputs: [] }, findings: [] },
      ],
    };

    const guide = generateProductGuide({ targetDir: dir, auditOutDir, config, result });
    const md = readFileSync(join(dir, guide.indexPath), 'utf-8');
    assert.match(md, /- \[Configurações\]\(#configurações\)/);
    assert.match(md, /- \[Configurações\]\(#configurações-1\)/);
    assert.match(md, /- \[Relatórios\]\(#relatórios\)/);
    assert.match(md, /## Relatórios/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('generateProductGuide: quebra automaticamente em features/*.md quando ultrapassa splitAfter', () => {
  const dir = makeTempDir();
  try {
    const auditOutDir = join(dir, '.ux-review');
    mkdirSync(auditOutDir, { recursive: true });
    for (const name of ['a__light__1440x900.png', 'b__light__1440x900.png', 'c__light__1440x900.png']) {
      writeFakePng(auditOutDir, name);
    }
    const config = resolveAuditConfig(
      { baseUrl: 'https://app.test', routes: ['/a', '/b', '/c'] },
      { guide: true, guideTitle: 'Produto Grande', guideSplit: '2' }
    );
    const vp = { name: 'desktop', width: 1440, height: 900, touch: false };
    const result = {
      matrix: [
        { route: '/a', theme: 'light', viewport: vp, screenshot: 'a__light__1440x900.png', signals: { heading: 'Tela A', controlMap: [], inputs: [] }, findings: [] },
        { route: '/b', theme: 'light', viewport: vp, screenshot: 'b__light__1440x900.png', signals: { heading: 'Tela B', controlMap: [], inputs: [] }, findings: [] },
        { route: '/c', theme: 'light', viewport: vp, screenshot: 'c__light__1440x900.png', signals: { heading: 'Tela C', controlMap: [], inputs: [] }, findings: [] },
      ],
    };

    const guide = generateProductGuide({ targetDir: dir, auditOutDir, config, result });
    assert.equal(guide.mode, 'split');
    assert.equal(guide.files.length, 4);

    const indexMd = readFileSync(join(dir, guide.indexPath), 'utf-8');
    assert.match(indexMd, /\[Tela A\]\(\.\/features\/a\.md\)/);
    assert.match(indexMd, /\[Tela B\]\(\.\/features\/b\.md\)/);
    assert.match(indexMd, /\[Tela C\]\(\.\/features\/c\.md\)/);

    const featureAMd = readFileSync(join(dir, 'docs/guide/features/a.md'), 'utf-8');
    assert.match(featureAMd, /\[← Voltar ao índice\]\(\.\.\/README\.md\)/);
    assert.match(featureAMd, /!\[Tela A \(Desktop\)\]\(\.\.\/assets\/a-desktop-light\.png\)/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('runUxAudit: gera guia apenas quando --guide está ativo', async () => {
  const dir = makeTempDir();
  const fakeBrowser = {
    newContext: async () => ({
      addInitScript: async () => {},
      newPage: async () => ({
        on: () => {},
        goto: async () => ({ status: () => 200 }),
        url: () => 'https://app.test/',
        evaluate: async (fn) => {
          if (fn.length === 1 && fn.toString().includes('maxTexts')) {
            return {
              htmlLang: 'pt-BR',
              pageTitle: 'Início | AppDemo',
              heading: 'Bem-vindo',
              metaDescription: 'Resumo rápido da tela inicial.',
              leadText: null,
              canvas: 'rgb(255, 255, 255)',
              hasPasswordField: false,
              scrollWidth: 1440,
              scrollHeight: 900,
              innerWidth: 1440,
              innerHeight: 900,
              widest: null,
              targets: [],
              unnamed: [],
              imagesWithoutAlt: [],
              texts: [],
              controlMap: [{ role: 'button', visibleText: 'Começar', region: { landmark: 'main' }, aboveFold: true }],
              crampedTargets: [],
              stickyHeader: null,
              inputs: [],
              nestedCards: [],
              genericButtons: [],
              disabledWithoutReason: [],
            };
          }
          return undefined;
        },
        screenshot: async ({ path }) => {
          writeFileSync(path, Buffer.from([0x89, 0x50, 0x4e, 0x47]));
        },
      }),
      close: async () => {},
    }),
    close: async () => {},
  };

  try {
    const configOff = resolveAuditConfig({
      baseUrl: 'https://app.test',
      routes: ['/'],
      themes: [{ name: 'light' }],
      viewports: [{ name: 'desktop', width: 1440, height: 900 }],
    });
    const resOff = await runUxAudit({ target: dir, config: configOff, browser: fakeBrowser });
    assert.equal(resOff.guide, undefined);
    assert.equal(existsSync(join(dir, 'docs/guide/README.md')), false);

    const configOn = resolveAuditConfig(
      {
        baseUrl: 'https://app.test',
        routes: ['/'],
        themes: [{ name: 'light' }],
        viewports: [{ name: 'desktop', width: 1440, height: 900 }],
      },
      { guide: true, guideTitle: 'AppDemo' }
    );
    const resOn = await runUxAudit({ target: dir, config: configOn, browser: fakeBrowser });
    assert.equal(resOn.guide?.indexPath, 'docs/guide/README.md');
    assert.equal(existsSync(join(dir, 'docs/guide/README.md')), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('computeCalloutLayout: posiciona badges sem colisão e dentro da viewport', () => {
  const viewport = { width: 375, height: 812 };
  const controls = [
    { number: 1, label: 'Salvar', bbox: { x: 2, y: 2, w: 90, h: 40 } },
    { number: 2, label: 'Cancelar', bbox: { x: 100, y: 2, w: 90, h: 40 } },
    { number: 3, label: 'Excluir', bbox: { x: 310, y: 760, w: 60, h: 44 } },
  ];
  const layout = computeCalloutLayout(controls, viewport, 812);
  assert.equal(layout.length, 3);

  for (const item of layout) {
    assert.equal(item.badge.x >= 6, true, `badge ${item.number} vazou à esquerda`);
    assert.equal(item.badge.y >= 6, true, `badge ${item.number} vazou no topo`);
    assert.equal(item.badge.x + CALLOUT_BADGE_SIZE <= viewport.width - 6, true, `badge ${item.number} vazou à direita`);
    assert.equal(item.badge.y + CALLOUT_BADGE_SIZE <= viewport.height - 6, true, `badge ${item.number} vazou embaixo`);
  }

  for (let i = 0; i < layout.length; i++) {
    for (let j = i + 1; j < layout.length; j++) {
      const a = layout[i].badge;
      const b = layout[j].badge;
      const overlap = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      assert.equal(overlap, false, `badges ${i + 1} e ${j + 1} colidiram`);
    }
  }
});

test('selectCalloutControls: limita a 6 ações principais e prioriza conteúdo fora da navegação global', () => {
  const controls = [
    { role: 'link', visibleText: 'Início', region: { landmark: 'navigation' }, aboveFold: true, bbox: { x: 10, y: 10, w: 60, h: 30 } },
    { role: 'button', visibleText: 'Desabilitado', disabled: true, region: { landmark: 'main' }, aboveFold: true, bbox: { x: 10, y: 50, w: 80, h: 36 } },
    { role: 'button', visibleText: 'Novo pedido', region: { landmark: 'main' }, aboveFold: true, bbox: { x: 10, y: 100, w: 100, h: 40 } },
    { role: 'button', visibleText: 'Filtrar', region: { landmark: 'main' }, aboveFold: true, bbox: { x: 120, y: 100, w: 80, h: 40 } },
    { role: 'button', visibleText: 'Exportar', region: { landmark: 'main' }, aboveFold: true, bbox: { x: 210, y: 100, w: 80, h: 40 } },
    { role: 'button', visibleText: 'Arquivar', region: { landmark: 'main' }, aboveFold: false, bbox: { x: 10, y: 950, w: 80, h: 40 } },
    { role: 'button', visibleText: 'Duplicar', region: { landmark: 'main' }, aboveFold: false, bbox: { x: 100, y: 950, w: 80, h: 40 } },
    { role: 'button', visibleText: 'Imprimir', region: { landmark: 'main' }, aboveFold: false, bbox: { x: 190, y: 950, w: 80, h: 40 } },
    { role: 'button', visibleText: 'Sétimo botão', region: { landmark: 'main' }, aboveFold: false, bbox: { x: 280, y: 950, w: 80, h: 40 } },
  ];
  const selected = selectCalloutControls(controls, { skipGlobalLandmarks: true, requireBbox: true });
  assert.equal(selected.length, 6);
  assert.deepEqual(
    selected.map((s) => `${s.number}.${s.label}`),
    ['1.Novo pedido', '2.Filtrar', '3.Exportar', '4.Arquivar', '5.Duplicar', '6.Imprimir']
  );
});

test('resolveAuditConfig: valida routeTitles e flows em ux.guide', () => {
  const cfg = resolveAuditConfig({
    baseUrl: 'https://app.test',
    routes: ['/', '/estoque'],
    guide: {
      enabled: true,
      routeTitles: { '/': 'Visão Geral', '/estoque': 'Controle de Estoque' },
      flows: [
        {
          name: 'Adicionar item',
          description: 'Cadastra um novo item.',
          route: '/estoque',
          steps: [
            { action: 'click', selector: '[data-testid=new-item]', label: 'Clique em Novo item' },
            { action: 'fill', selector: '[data-testid=item-name]', value: 'Mouse', label: 'Digite o nome' },
          ],
        },
      ],
    },
  });
  assert.deepEqual(cfg.guide.routeTitles, { '/': 'Visão Geral', '/estoque': 'Controle de Estoque' });
  assert.equal(cfg.guide.flows.length, 1);
  assert.equal(cfg.guide.flows[0].steps[1].action, 'fill');

  assert.throws(
    () => resolveAuditConfig({ baseUrl: 'https://app.test', guide: { routeTitles: { '/': 123 } } }),
    UxConfigError
  );
  assert.throws(
    () => resolveAuditConfig({ baseUrl: 'https://app.test', guide: { flows: [{ name: 'Sem passos', steps: [] }] } }),
    UxConfigError
  );
  assert.throws(
    () =>
      resolveAuditConfig({
        baseUrl: 'https://app.test',
        guide: { flows: [{ name: 'Inválido', steps: [{ action: 'fill', selector: '#x' }] }] },
      }),
    UxConfigError
  );
});

test('generateProductGuide: usa routeTitles, sincroniza callouts 1-para-1 e renderiza fluxos sem dados técnicos', () => {
  const dir = makeTempDir();
  try {
    const auditOutDir = join(dir, '.ux-review');
    mkdirSync(auditOutDir, { recursive: true });
    writeFakePng(auditOutDir, 'root__light__1440x900.png');
    writeFakePng(auditOutDir, 'root__light__1440x900__guide.png');
    writeFakePng(auditOutDir, 'flow__cadastrar__step-1.png');

    const config = resolveAuditConfig(
      {
        baseUrl: 'https://app.test',
        routes: ['/'],
        guide: {
          enabled: true,
          title: 'PlayerApp',
          routeTitles: { '/': 'Biblioteca de Músicas' },
        },
      },
      { guide: true }
    );

    const vp = { name: 'desktop', width: 1440, height: 900, touch: false };
    const result = {
      matrix: [
        {
          route: '/',
          theme: 'light',
          viewport: vp,
          screenshot: 'root__light__1440x900.png',
          guideScreenshot: 'root__light__1440x900__guide.png',
          guideCallouts: [
            { number: 1, label: 'Adicionar faixa' },
            { number: 2, label: 'Criar playlist' },
          ],
          signals: { heading: 'Nada tocando ainda', controlMap: [], inputs: [] },
          findings: [],
        },
      ],
      flows: [
        {
          name: 'Cadastrar música',
          description: 'Adiciona uma música na biblioteca.',
          route: '/',
          steps: [{ number: 1, label: 'Clique em Adicionar faixa', screenshot: 'flow__cadastrar__step-1.png' }],
        },
      ],
    };

    const guide = generateProductGuide({ targetDir: dir, auditOutDir, config, result });
    assert.equal(guide.flowCount, 1);
    const md = readFileSync(join(dir, guide.indexPath), 'utf-8');
    assert.match(md, /## Biblioteca de Músicas/);
    assert.equal(md.includes('Nada tocando ainda'), false);
    assert.match(md, /- \*\*1\. Adicionar faixa\*\*/);
    assert.match(md, /- \*\*2\. Criar playlist\*\*/);
    assert.match(md, /## Fluxos guiados/);
    assert.match(md, /## Cadastrar música/);
    assert.match(md, /- \*\*1\. Clique em Adicionar faixa\*\*/);
    assert.match(md, /\.\/assets\/fluxo-cadastrar-musica-passo-1\.png/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('runUxAudit: captura print limpo e print anotado com overlay + executa fluxos guiados', async () => {
  const dir = makeTempDir();
  const overlayEvents = [];
  const clicked = [];
  const filled = [];
  const fakeBrowser = {
    newContext: async () => ({
      addInitScript: async () => {},
      newPage: async () => ({
        on: () => {},
        goto: async () => ({ status: () => 200 }),
        url: () => 'https://app.test/',
        click: async (sel) => clicked.push(sel),
        fill: async (sel, val) => filled.push([sel, val]),
        waitForSelector: async () => {},
        waitForLoadState: async () => {},
        evaluate: async (fn, arg) => {
          const src = fn.toString();
          if (src.includes('maxTexts')) {
            return {
              htmlLang: 'pt-BR',
              pageTitle: 'Início | AppDemo',
              heading: 'Painel',
              metaDescription: 'Resumo do painel.',
              leadText: null,
              canvas: 'rgb(255, 255, 255)',
              hasPasswordField: false,
              scrollWidth: 1440,
              scrollHeight: 900,
              innerWidth: 1440,
              innerHeight: 900,
              widest: null,
              targets: [],
              unnamed: [],
              imagesWithoutAlt: [],
              texts: [],
              controlMap: [
                {
                  role: 'button',
                  visibleText: 'Novo item',
                  region: { landmark: 'main' },
                  aboveFold: true,
                  bbox: { x: 40, y: 120, w: 120, h: 40, cx: 100, cy: 140 },
                },
              ],
              crampedTargets: [],
              stickyHeader: null,
              inputs: [],
              nestedCards: [],
              genericButtons: [],
              disabledWithoutReason: [],
            };
          }
          if (src.includes('__ux_guide_callout_overlay__') && Array.isArray(arg)) {
            overlayEvents.push(`inject:${arg.length}`);
            return undefined;
          }
          if (src.includes('__ux_guide_callout_overlay__')) {
            overlayEvents.push('remove');
            return undefined;
          }
          if (src.includes('querySelector')) {
            return { bbox: { x: 40, y: 120, w: 120, h: 40 }, text: 'Novo item', scrollHeight: 900 };
          }
          return undefined;
        },
        screenshot: async ({ path }) => {
          overlayEvents.push(`shot:${path.split('/').pop()}`);
          writeFileSync(path, Buffer.from([0x89, 0x50, 0x4e, 0x47]));
        },
      }),
      close: async () => {},
    }),
    close: async () => {},
  };

  try {
    const config = resolveAuditConfig(
      {
        baseUrl: 'https://app.test',
        routes: ['/'],
        themes: [{ name: 'light' }],
        viewports: [{ name: 'desktop', width: 1440, height: 900 }],
        guide: {
          enabled: true,
          title: 'AppDemo',
          flows: [
            {
              name: 'Criar item',
              route: '/',
              steps: [
                { action: 'click', selector: '[data-testid=new-item]', label: 'Clique em Novo item' },
                { action: 'fill', selector: '[data-testid=item-title]', value: 'ValorSecretoDeTeste', label: 'Informe o título' },
              ],
            },
          ],
        },
      },
      { guide: true }
    );

    const res = await runUxAudit({ target: dir, config, browser: fakeBrowser });
    assert.deepEqual(overlayEvents, [
      'shot:root__light__1440x900.png',
      'inject:1',
      'shot:root__light__1440x900__guide.png',
      'remove',
      'inject:1',
      'shot:flow__Criar-item__step-1.png',
      'remove',
      'inject:1',
      'shot:flow__Criar-item__step-2.png',
      'remove',
    ]);
    assert.deepEqual(clicked, ['[data-testid=new-item]']);
    assert.deepEqual(filled, [['[data-testid=item-title]', 'ValorSecretoDeTeste']]);
    assert.equal(res.matrix[0].screenshot, 'root__light__1440x900.png');
    assert.equal(res.matrix[0].guideScreenshot, 'root__light__1440x900__guide.png');

    const md = readFileSync(join(dir, res.guide.indexPath), 'utf-8');
    assert.match(md, /- \*\*1\. Novo item\*\*/);
    assert.match(md, /- \*\*1\. Clique em Novo item\*\*/);
    assert.match(md, /- \*\*2\. Informe o título\*\*/);
    assert.equal(md.includes('ValorSecretoDeTeste'), false);
    assert.equal(md.includes('[data-testid='), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('computeCalloutLayout: resolve barras compactas em mobile 375px sem sobreposição de badges ou controles', () => {
  const viewport = { width: 375, height: 812 };
  const controls = Array.from({ length: 6 }, (_, i) => ({
    number: i + 1,
    label: `Ação ${i + 1}`,
    bbox: { x: 10 + i * 56, y: 12, w: 48, h: 36 },
  }));
  const layout = computeCalloutLayout(controls, viewport, 812);
  assert.equal(layout.length, 6);

  for (const item of layout) {
    assert.equal(item.badge.x >= 6, true, `badge ${item.number} vazou à esquerda`);
    assert.equal(item.badge.y >= 6, true, `badge ${item.number} vazou no topo`);
    assert.equal(item.badge.x + CALLOUT_BADGE_SIZE <= viewport.width - 6, true, `badge ${item.number} vazou à direita`);
    assert.equal(item.badge.y + CALLOUT_BADGE_SIZE <= viewport.height - 6, true, `badge ${item.number} vazou embaixo`);
    for (const targetItem of layout) {
      const a = item.badge;
      const t = targetItem.target;
      const coversButton = a.x < t.x + t.w && a.x + a.w > t.x && a.y < t.y + t.h && a.y + a.h > t.y;
      assert.equal(coversButton, false, `badge ${item.number} cobriu o controle ${targetItem.number}`);
    }
  }

  for (let i = 0; i < layout.length; i++) {
    for (let j = i + 1; j < layout.length; j++) {
      const a = layout[i].badge;
      const b = layout[j].badge;
      const overlap = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      assert.equal(overlap, false, `badges ${i + 1} e ${j + 1} colidiram em barra compacta`);
    }
  }
});

test('selectCalloutControls e computeCalloutLayout: ignoram controles off-canvas fora da viewport', () => {
  const viewport = { width: 375, height: 812 };
  const controls = [
    { role: 'button', visibleText: 'Drawer oculto', region: { landmark: 'main' }, aboveFold: true, bbox: { x: -240, y: 120, w: 200, h: 44 } },
    { role: 'button', visibleText: 'Fora à direita', region: { landmark: 'main' }, aboveFold: true, bbox: { x: 420, y: 120, w: 100, h: 44 } },
    { role: 'button', visibleText: 'Acima do topo', region: { landmark: 'main' }, aboveFold: true, bbox: { x: 20, y: -60, w: 100, h: 40 } },
    { role: 'button', visibleText: 'Botão visível', region: { landmark: 'main' }, aboveFold: true, bbox: { x: 20, y: 120, w: 140, h: 44 } },
  ];
  const selected = selectCalloutControls(controls, { requireBbox: true, viewport });
  assert.deepEqual(
    selected.map((s) => `${s.number}.${s.label}`),
    ['1.Botão visível']
  );

  const layout = computeCalloutLayout(
    [
      { number: 1, label: 'Off', bbox: { x: -120, y: 80, w: 100, h: 40 } },
      { number: 2, label: 'On', bbox: { x: 20, y: 120, w: 140, h: 44 } },
    ],
    viewport,
    812
  );
  assert.equal(layout.length, 1);
  assert.equal(layout[0].label, 'On');
});

test('GLOBAL_LANDMARKS: reconhece tags HTML5 header/nav/footer sem role explícito e prioriza main + exclui off-canvas de Ações', () => {
  const controls = [
    { role: 'button', visibleText: 'Ação header', region: { landmark: 'header' }, aboveFold: true, bbox: { x: 10, y: 10, w: 90, h: 36 } },
    { role: 'link', visibleText: 'Link nav', region: { landmark: 'nav' }, aboveFold: true, bbox: { x: 110, y: 10, w: 80, h: 36 } },
    { role: 'link', visibleText: 'Termos', region: { landmark: 'footer' }, aboveFold: false, bbox: { x: 10, y: 860, w: 80, h: 30 } },
    { role: 'button', visibleText: 'Criar pedido', region: { landmark: 'main' }, aboveFold: true, bbox: { x: 10, y: 120, w: 120, h: 44 } },
  ];
  const selected = selectCalloutControls(controls, { requireBbox: true, viewport: { width: 1440, height: 900 } });
  assert.equal(selected[0].label, 'Criar pedido');

  const dir = makeTempDir();
  try {
    const auditOutDir = join(dir, '.ux-review');
    mkdirSync(auditOutDir, { recursive: true });
    writeFakePng(auditOutDir, 'root__light__1440x900.png');
    const config = resolveAuditConfig({ baseUrl: 'https://app.test', routes: ['/'] }, { guide: true, guideTitle: 'Demo' });
    const vp = { name: 'desktop', width: 1440, height: 900, touch: false };
    const result = {
      matrix: [
        {
          route: '/',
          theme: 'light',
          viewport: vp,
          screenshot: 'root__light__1440x900.png',
          signals: {
            heading: 'Painel',
            controlMap: [
              { role: 'button', visibleText: 'Menu Oculto', region: { landmark: 'main' }, bbox: { x: -300, y: 100, w: 200, h: 44 } },
              { role: 'button', visibleText: 'Criar pedido', region: { landmark: 'main' }, bbox: { x: 20, y: 120, w: 140, h: 44 } },
            ],
            inputs: [],
          },
          findings: [],
        },
      ],
    };
    const guide = generateProductGuide({ targetDir: dir, auditOutDir, config, result });
    const md = readFileSync(join(dir, guide.indexPath), 'utf-8');
    assert.match(md, /\*\*Criar pedido\*\*/);
    assert.equal(md.includes('Menu Oculto'), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('inspectFlowStepTarget: soma scrollX/scrollY, pula duplicata oculta, preserva fixed e trata seletor Playwright sem lançar', () => {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const prevStyle = globalThis.getComputedStyle;
  try {
    const hiddenBtn = {
      nodeType: 1,
      parentElement: null,
      innerText: 'Oculto',
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }),
      getAttribute: () => null,
    };
    const flowBtn = {
      nodeType: 1,
      parentElement: null,
      innerText: 'Confirmar envio',
      getBoundingClientRect: () => ({ left: 40, top: 150, width: 140, height: 44 }),
      getAttribute: () => null,
    };
    const fixedBtn = {
      nodeType: 1,
      parentElement: null,
      innerText: 'Ajuda rápida',
      getBoundingClientRect: () => ({ left: 1280, top: 20, width: 120, height: 40 }),
      getAttribute: () => null,
    };
    globalThis.window = { scrollX: 10, scrollY: 600, innerHeight: 900 };
    globalThis.document = {
      documentElement: { scrollHeight: 2200 },
      body: { scrollHeight: 2200 },
      querySelectorAll: (sel) => {
        if (sel.startsWith('text=')) throw new SyntaxError('Invalid selector');
        if (sel === '#flow-btn') return [hiddenBtn, flowBtn];
        if (sel === '#fixed-btn') return [fixedBtn];
        return [];
      },
    };
    globalThis.getComputedStyle = (el) => ({
      position: el === fixedBtn ? 'fixed' : 'static',
      display: el === hiddenBtn ? 'none' : 'block',
      visibility: 'visible',
      opacity: '1',
    });

    const flowTarget = inspectFlowStepTarget('#flow-btn');
    assert.deepEqual(flowTarget.bbox, { x: 50, y: 750, w: 140, h: 44 });
    assert.equal(flowTarget.scrollHeight, 2200);

    const fixedTarget = inspectFlowStepTarget('#fixed-btn');
    assert.deepEqual(fixedTarget.bbox, { x: 1280, y: 20, w: 120, h: 40 });

    assert.equal(inspectFlowStepTarget('text=Confirmar envio'), null);
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
    globalThis.getComputedStyle = prevStyle;
  }
});

test('generateProductGuide: bloqueia IPs privados, localhost, URLs internas e seletores técnicos em todos os campos públicos', () => {
  assert.equal(hasPrivateOrInternalEndpoint('192.168.1.10:8080'), true);
  assert.equal(hasPrivateOrInternalEndpoint('http://10.0.0.15/api'), true);
  assert.equal(hasPrivateOrInternalEndpoint('172.16.4.2'), true);
  assert.equal(hasPrivateOrInternalEndpoint('127.0.0.1:3000'), true);
  assert.equal(hasPrivateOrInternalEndpoint('http://[::1]:8080'), true);
  assert.equal(hasPrivateOrInternalEndpoint('localhost:5173'), true);
  assert.equal(hasPrivateOrInternalEndpoint('api.internal:9000'), true);
  assert.equal(hasPrivateOrInternalEndpoint('servidor.local'), true);
  assert.equal(hasPrivateOrInternalEndpoint('Salvar no armazenamento local'), false);
  assert.equal(sanitizePublicText('Versão 2.1 estável no ambiente local'), 'Versão 2.1 estável no ambiente local');
  assert.equal(sanitizePublicText('Conectar em ws://192.168.1.10:9000'), null);
  assert.equal(sanitizePublicText('#btn-submit'), null);
  assert.equal(sanitizePublicText('[data-testid=save-btn]'), null);

  const dir = makeTempDir();
  try {
    const auditOutDir = join(dir, '.ux-review');
    mkdirSync(auditOutDir, { recursive: true });
    writeFakePng(auditOutDir, 'painel__light__1440x900.png');
    writeFakePng(auditOutDir, 'flow__acesso__step-1.png');

    const config = resolveAuditConfig(
      {
        baseUrl: 'http://192.168.1.10:3001',
        routes: ['/painel'],
        guide: {
          enabled: true,
          title: 'Meu Produto',
          routeTitles: { '/painel': 'Painel http://192.168.1.10:3001' },
        },
      },
      { guide: true }
    );

    const vp = { name: 'desktop', width: 1440, height: 900, touch: false };
    const result = {
      matrix: [
        {
          route: '/painel',
          theme: 'light',
          viewport: vp,
          screenshot: 'painel__light__1440x900.png',
          signals: {
            pageTitle: 'Admin | localhost:3000',
            heading: 'Servidor 10.0.0.8',
            metaDescription: 'Conecte em http://172.16.0.5:8080 para administrar.',
            leadText: 'Endpoint interno em service.internal:9000/status.',
            controlMap: [
              { role: 'button', visibleText: 'Abrir 192.168.1.10:8080', region: { landmark: 'main' } },
              { role: 'button', visibleText: 'ws://127.0.0.1:9000', region: { landmark: 'main' } },
              { role: 'button', visibleText: 'Atualizar lista', region: { landmark: 'main' } },
            ],
            inputs: [
              { selector: '#host', type: 'text', label: 'http://app.local:3001', placeholder: 'localhost:3000' },
              { selector: '#search', type: 'search', label: 'Buscar item', placeholder: 'Nome do item' },
            ],
          },
          findings: [],
        },
      ],
      flows: [
        {
          name: 'Fluxo 192.168.1.10',
          description: 'Acessa http://localhost:3000/admin.',
          route: '/painel',
          steps: [
            { number: 1, label: 'Abrir http://10.0.0.1/panel', screenshot: 'flow__acesso__step-1.png' },
            { number: 2, label: '[data-testid=secret-btn]', screenshot: 'flow__acesso__step-1.png' },
          ],
        },
      ],
    };

    const guide = generateProductGuide({ targetDir: dir, auditOutDir, config, result });
    const md = readFileSync(join(dir, guide.indexPath), 'utf-8');
    assert.match(md, /## Painel/);
    assert.match(md, /\*\*1\. Atualizar lista\*\*/);
    assert.match(md, /\*\*Buscar item\*\*/);

    for (const leaked of [
      '192.168.1.10',
      '10.0.0.8',
      '10.0.0.1',
      '172.16.0.5',
      '127.0.0.1',
      'localhost',
      'service.internal',
      'app.local',
      'ws://',
      'data-testid=secret-btn',
    ]) {
      assert.equal(md.includes(leaked), false, `Vazamento interno detectado no guia: ${leaked}`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('generateProductGuide: respeita sincronia 1-para-1 com guideCallouts vazio, prioriza light e exibe legenda divergente no mobile', () => {
  const dir = makeTempDir();
  try {
    const auditOutDir = join(dir, '.ux-review');
    mkdirSync(auditOutDir, { recursive: true });
    writeFakePng(auditOutDir, 'vazio__light__1440x900.png');
    writeFakePng(auditOutDir, 'inicio__dark__1440x900__guide.png');
    writeFakePng(auditOutDir, 'inicio__light__1440x900__guide.png');
    writeFakePng(auditOutDir, 'inicio__light__375x812__guide.png');

    const config = resolveAuditConfig(
      {
        baseUrl: 'https://app.test',
        routes: ['/vazio', '/inicio'],
        themes: [{ name: 'dark' }, { name: 'light' }],
      },
      { guide: true, guideTitle: 'SyncApp' }
    );
    const vp = { name: 'desktop', width: 1440, height: 900, touch: false };
    const mobileVp = { name: 'mobile', width: 375, height: 812, touch: true };
    const result = {
      matrix: [
        {
          route: '/vazio',
          theme: 'light',
          viewport: vp,
          screenshot: 'vazio__light__1440x900.png',
          guideScreenshot: 'vazio__light__1440x900.png',
          guideCallouts: [],
          signals: {
            heading: 'Tela sem badges',
            controlMap: [{ role: 'button', visibleText: 'Ação sem bbox', region: { landmark: 'main' } }],
            inputs: [],
          },
          findings: [],
        },
        {
          route: '/inicio',
          theme: 'dark',
          viewport: vp,
          screenshot: 'inicio__dark__1440x900__guide.png',
          guideScreenshot: 'inicio__dark__1440x900__guide.png',
          guideCallouts: [{ number: 1, label: 'Ação tema escuro' }],
          signals: { heading: 'Início', controlMap: [], inputs: [] },
          findings: [{ ruleId: 'ux-theme-not-applied', severity: 'medium', selector: null, description: 'Tema escuro não mudou' }],
        },
        {
          route: '/inicio',
          theme: 'light',
          viewport: vp,
          screenshot: 'inicio__light__1440x900__guide.png',
          guideScreenshot: 'inicio__light__1440x900__guide.png',
          guideCallouts: [{ number: 1, label: 'Ação tema claro' }],
          signals: { heading: 'Início', controlMap: [], inputs: [] },
          findings: [],
        },
        {
          route: '/inicio',
          theme: 'light',
          viewport: mobileVp,
          screenshot: 'inicio__light__375x812__guide.png',
          guideScreenshot: 'inicio__light__375x812__guide.png',
          guideCallouts: [{ number: 1, label: 'Ação mobile responsiva' }],
          signals: { heading: 'Início', controlMap: [], inputs: [] },
          findings: [],
        },
      ],
    };

    const guide = generateProductGuide({ targetDir: dir, auditOutDir, config, result });
    const md = readFileSync(join(dir, guide.indexPath), 'utf-8');
    // Em /vazio a imagem não recebeu badges, então o Markdown não pode inventar "- **1. ...**"
    assert.equal(md.includes('**1. Ação sem bbox**'), false);
    // Em /inicio a imagem exibida é light, então o callout primário deve vir da entrada light
    assert.match(md, /- \*\*1\. Ação tema claro\*\*/);
    assert.equal(md.includes('Ação tema escuro'), false);
    // Mobile com callouts diferentes exibe sua legenda 1-para-1 dentro do <details>
    assert.match(md, /- \*\*1\. Ação mobile responsiva\*\*/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('runUxAudit: aguarda waitForSelector nos fluxos, faz fallback de landmark em multi-rota e deduplica slugs de fluxos', async () => {
  const dir = makeTempDir();
  const events = [];
  const fakeBrowser = {
    newContext: async () => ({
      addInitScript: async () => {},
      newPage: async () => ({
        on: () => {},
        goto: async () => ({ status: () => 200 }),
        url: () => 'https://app.test/',
        click: async (sel) => events.push(`click:${sel}`),
        fill: async (sel) => events.push(`fill:${sel}`),
        waitForSelector: async (sel, opts) => events.push(`wait:${sel}:${opts?.state ?? 'default'}`),
        waitForLoadState: async () => {},
        evaluate: async (fn, arg) => {
          const src = fn.toString();
          if (src.includes('maxTexts')) {
            return {
              htmlLang: 'pt-BR',
              pageTitle: 'AppDemo',
              heading: 'Tela',
              metaDescription: null,
              leadText: null,
              canvas: 'rgb(255, 255, 255)',
              hasPasswordField: false,
              scrollWidth: 1440,
              scrollHeight: 900,
              innerWidth: 1440,
              innerHeight: 900,
              widest: null,
              targets: [],
              unnamed: [],
              imagesWithoutAlt: [],
              texts: [],
              controlMap: [
                {
                  role: 'button',
                  visibleText: 'Salvar cabeçalho',
                  region: { landmark: 'banner' },
                  aboveFold: true,
                  bbox: { x: 1200, y: 20, w: 160, h: 40, cx: 1280, cy: 40 },
                },
              ],
              crampedTargets: [],
              stickyHeader: null,
              inputs: [],
              nestedCards: [],
              genericButtons: [],
              disabledWithoutReason: [],
            };
          }
          if (src.includes('__ux_guide_callout_overlay__') && Array.isArray(arg)) return undefined;
          if (src.includes('__ux_guide_callout_overlay__')) return undefined;
          if (src.includes('querySelector')) {
            events.push(`inspect:${arg}`);
            return { bbox: { x: 40, y: 120, w: 120, h: 40 }, text: 'Abrir modal', scrollHeight: 900 };
          }
          return undefined;
        },
        screenshot: async ({ path }) => {
          events.push(`shot:${path.split('/').pop()}`);
          writeFileSync(path, Buffer.from([0x89, 0x50, 0x4e, 0x47]));
        },
      }),
      close: async () => {},
    }),
    close: async () => {},
  };

  try {
    const config = resolveAuditConfig(
      {
        baseUrl: 'https://app.test',
        routes: ['/a', '/b'],
        themes: [{ name: 'light' }],
        viewports: [{ name: 'desktop', width: 1440, height: 900 }],
        guide: {
          enabled: true,
          title: 'AppDemo',
          flows: [
            { name: 'Fluxo A', route: '/a', steps: [{ action: 'click', selector: '#btn-1', label: 'Primeiro passo' }] },
            { name: 'Fluxo-A', route: '/b', steps: [{ action: 'click', selector: '#btn-2', label: 'Segundo fluxo' }] },
          ],
        },
      },
      { guide: true }
    );

    const res = await runUxAudit({ target: dir, config, browser: fakeBrowser });
    // Mesmo com routes.length > 1, controles só no banner recebem fallback e são anotados
    assert.deepEqual(res.matrix[0].guideCallouts, [{ number: 1, label: 'Salvar cabeçalho' }]);
    // waitForSelector precisa ocorrer ANTES do inspectFlowStepTarget
    const waitIdx = events.indexOf('wait:#btn-1:visible');
    const inspectIdx = events.indexOf('inspect:#btn-1');
    assert.equal(waitIdx >= 0 && inspectIdx > waitIdx, true, `waitForSelector deveria rodar antes do inspect: ${events.join(', ')}`);
    // Fluxos com slug igual não sobrescrevem o mesmo arquivo PNG
    assert.equal(res.flows[0].steps[0].screenshot, 'flow__Fluxo-A__step-1.png');
    assert.equal(res.flows[1].steps[0].screenshot, 'flow__Fluxo-A-2__step-1.png');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('runUxAudit: runGuideFlows aguarda route.waitFor antes do passo 1 e estabiliza após step.waitFor', async () => {
  const dir = makeTempDir();
  const events = [];
  const fakeBrowser = {
    newContext: async () => ({
      addInitScript: async () => {},
      newPage: async () => ({
        on: () => {},
        goto: async () => ({ status: () => 200 }),
        url: () => 'https://app.test/lista',
        click: async (sel) => events.push(`click:${sel}`),
        fill: async (sel) => events.push(`fill:${sel}`),
        waitForSelector: async (sel) => events.push(`wait:${sel}`),
        waitForTimeout: async (ms) => events.push(`settle:${ms}`),
        waitForLoadState: async () => {},
        evaluate: async (fn, arg) => {
          const src = fn.toString();
          if (src.includes('maxTexts')) {
            return {
              htmlLang: 'pt-BR',
              pageTitle: 'Lista',
              heading: 'Lista',
              metaDescription: null,
              leadText: null,
              canvas: 'rgb(255, 255, 255)',
              hasPasswordField: false,
              scrollWidth: 1440,
              scrollHeight: 900,
              innerWidth: 1440,
              innerHeight: 900,
              widest: null,
              targets: [],
              unnamed: [],
              imagesWithoutAlt: [],
              texts: [],
              controlMap: [],
              crampedTargets: [],
              stickyHeader: null,
              inputs: [],
              nestedCards: [],
              genericButtons: [],
              disabledWithoutReason: [],
            };
          }
          if (src.includes('querySelector')) {
            events.push(`inspect:${arg}`);
            return { bbox: { x: 40, y: 120, w: 120, h: 40 }, text: 'Alarmes', scrollHeight: 900 };
          }
          return undefined;
        },
        screenshot: async ({ path }) => {
          const name = path.split('/').pop();
          if (name.startsWith('flow__')) events.push(`shot:${name}`);
          writeFileSync(path, Buffer.from([0x89, 0x50, 0x4e, 0x47]));
        },
      }),
      close: async () => {},
    }),
    close: async () => {},
  };

  try {
    const config = resolveAuditConfig(
      {
        baseUrl: 'https://app.test',
        routes: [{ path: '/lista', waitFor: '[data-testid=list-ready]' }],
        themes: [{ name: 'light' }],
        viewports: [{ name: 'desktop', width: 1440, height: 900 }],
        guide: {
          enabled: true,
          title: 'AppDemo',
          flows: [
            {
              name: 'Abrir alarmes',
              route: '/lista',
              steps: [
                {
                  action: 'click',
                  selector: '[data-testid=open-alarms]',
                  label: 'Abrir alarmes',
                  waitFor: '[data-testid=alarms-drawer]',
                },
              ],
            },
          ],
        },
      },
      { guide: true }
    );

    await runUxAudit({ target: dir, config, browser: fakeBrowser });
    const flowStart = events.indexOf('wait:[data-testid=open-alarms]');
    assert.equal(flowStart > 0, true, 'deve aguardar route.waitFor antes do passo 1');
    assert.deepEqual(events.slice(flowStart - 1), [
      'wait:[data-testid=list-ready]',
      'wait:[data-testid=open-alarms]',
      'inspect:[data-testid=open-alarms]',
      'shot:flow__Abrir-alarmes__step-1.png',
      'click:[data-testid=open-alarms]',
      'wait:[data-testid=alarms-drawer]',
      'settle:250',
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
