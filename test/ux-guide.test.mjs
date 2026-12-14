import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { runUxAudit } from '../src/ux/audit.mjs';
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
