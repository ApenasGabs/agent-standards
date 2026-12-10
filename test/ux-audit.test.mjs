import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import test from 'node:test';
import { runUxAudit, UxAuditError } from '../src/ux/audit.mjs';
import { collectPageMetrics } from '../src/ux/collect.mjs';
import { resolveAuditConfig, resolveBrowserEndpoint, UxConfigError } from '../src/ux/config.mjs';
import { contrastRatio, evaluateMetrics, evaluateRuntime, parseColor, summarize } from '../src/ux/evaluate.mjs';
import { groupFindings, renderUxAudit } from '../src/ux/report.mjs';

const MOBILE = { name: 'mobile', width: 375, height: 812, touch: true };
const DESKTOP = { name: 'desktop', width: 1440, height: 900, touch: false };
const LIMITS = { minTapTarget: 44, minContrast: 4.5 };
const base = (over = {}) => ({ scrollWidth: 375, innerWidth: 375, widest: [], targets: [], unnamed: [], imagesWithoutAlt: [], texts: [], ...over });
const rules = (findings) => findings.map((f) => `${f.ruleId}:${f.severity}`);

test('cores e contraste seguem a fórmula WCAG', () => {
  assert.deepEqual(parseColor('rgba(10, 20, 30, 0.5)'), { r: 10, g: 20, b: 30, a: 0.5 });
  assert.deepEqual(parseColor('#fff'), { r: 255, g: 255, b: 255, a: 1 });
  assert.equal(parseColor('oklch(0.5 0.1 200)'), null);
  assert.equal(contrastRatio(parseColor('#000'), parseColor('#fff')), 21);
  assert.equal(contrastRatio(parseColor('#777777'), parseColor('#ffffff')), 4.48);
});

test('métricas: overflow é grave, toque só conta em viewport touch, link em frase é exceção', () => {
  const metrics = base({
    scrollWidth: 420,
    widest: [{ selector: '[data-testid="tabela"]', right: 420 }],
    targets: [
      { selector: 'button.x', width: 30, height: 30, inline: false },
      { selector: 'a.inline', width: 20, height: 18, inline: true },
    ],
  });
  const found = evaluateMetrics(metrics, MOBILE, LIMITS);
  assert.deepEqual(rules(found), ['ux-horizontal-overflow:hard', 'ux-tap-target:medium']);
  assert.match(found[0].description, /tabela/);
  assert.deepEqual(rules(evaluateMetrics({ ...metrics, scrollWidth: 1440, innerWidth: 1440 }, DESKTOP, LIMITS)), []);
});

test('métricas: contraste considera texto grande, alpha e fundo incerto', () => {
  const texts = [
    { selector: 'p.fraco', text: 'fraco', color: 'rgb(119, 119, 119)', background: 'rgb(255, 255, 255)', fontSize: 16, fontWeight: '400' },
    { selector: 'h1.grande', text: 'grande', color: 'rgb(119, 119, 119)', background: 'rgb(255, 255, 255)', fontSize: 32, fontWeight: '700' },
    { selector: 'p.translucido', text: 't', color: 'rgba(0, 0, 0, 0.3)', background: 'rgb(255, 255, 255)', fontSize: 16, fontWeight: '400' },
    { selector: 'p.ok', text: 'ok', color: 'rgb(0, 0, 0)', background: 'rgb(255, 255, 255)', fontSize: 16, fontWeight: '400' },
  ];
  const found = evaluateMetrics(base({ texts }), MOBILE, LIMITS);
  assert.deepEqual(found.map((f) => f.selector), ['p.translucido', 'p.fraco']);
});

test('métricas: viewport não aplicada invalida a combinação inteira', () => {
  const found = evaluateMetrics(base({ innerWidth: 800, scrollWidth: 900 }), MOBILE, LIMITS);
  assert.deepEqual(rules(found), ['ux-viewport-mismatch:hard']);
});

test('runtime: rota quebrada e exceção são graves, console.error é ressalva', () => {
  const found = evaluateRuntime({ navigation: { ok: false, reason: 'HTTP 500' }, pageErrors: ['boom'], consoleErrors: ['falhou'] });
  assert.deepEqual(rules(found), ['ux-navigation:hard', 'ux-page-error:hard', 'ux-console-error:medium']);
  assert.equal(summarize([{ findings: found }]).status, 'NEEDS_CHANGES');
  assert.equal(summarize([{ findings: [] }]).status, 'APPROVED');
});

test('relatório agrupa o mesmo achado de várias combinações', () => {
  const f = { ruleId: 'ux-contrast', severity: 'medium', description: 'baixo', selector: 'p' };
  const matrix = [
    { route: '/', theme: 'dark', viewport: MOBILE, screenshot: 'a.png', findings: [f] },
    { route: '/', theme: 'light', viewport: MOBILE, screenshot: 'b.png', findings: [f, { ...f, severity: 'info' }] },
  ];
  const groups = groupFindings(matrix);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].where.length, 2);
  assert.match(renderUxAudit({ head: 'abc', baseUrl: 'http://app', matrix, summary: summarize(matrix) }), /\[png\]\(b\.png\)/);
});

test('config: valida seção ux, aplica overrides da CLI e nunca embute endpoint', () => {
  assert.throws(() => resolveAuditConfig({}), UxConfigError);
  assert.throws(() => resolveAuditConfig({ baseUrl: 'http://a', themes: [{}] }), /name é obrigatório/);
  assert.throws(() => resolveAuditConfig({ baseUrl: 'http://a', login: { path: '/login' } }), /path, submit e fields/);
  const cfg = resolveAuditConfig(
    { baseUrl: 'http://a/', routes: ['/x'], themes: [{ name: 'dark', localStorage: { theme: 'dark' } }, { name: 'light' }] },
    { routes: ['/y', { path: '/z', waitFor: '#ok' }], themes: ['dark'] }
  );
  assert.equal(cfg.baseUrl, 'http://a');
  assert.deepEqual(cfg.routes.map((r) => r.path), ['/y', '/z']);
  assert.deepEqual(cfg.themes.map((t) => t.name), ['dark']);
  assert.deepEqual(cfg.viewports.map((v) => v.width), [375, 768, 1440]);
  assert.equal(resolveBrowserEndpoint({}), null);
  assert.deepEqual(resolveBrowserEndpoint({ BROWSERLESS_HOST: 'h:9222', BROWSERLESS_TOKEN: 'a b' }), { protocol: 'playwright', url: 'ws://h:9222/chromium/playwright?token=a%20b' });
  assert.equal(resolveBrowserEndpoint({ AGENT_STANDARDS_CDP_URL: 'ws://c', BROWSERLESS_HOST: 'h' }).protocol, 'cdp');
});

/** Navegador falso: registra o que o audit fez e devolve métricas por largura. */
const fakeBrowser = ({ metricsFor, landOn, failGoto } = {}) => {
  const log = { contexts: [], fills: [], closed: 0 };
  const listeners = {};
  const browser = {
    log,
    on: (event, fn) => (listeners[event] = fn),
    drop: () => listeners.disconnected?.(),
    close: async () => log.closed++,
    newContext: async (opts) => {
      const ctx = { opts, init: [] };
      log.contexts.push(ctx);
      return {
        addInitScript: async (_fn, arg) => ctx.init.push(arg),
        storageState: async () => ({ cookies: [], origins: [{ origin: 'http://app', localStorage: [] }] }),
        close: async () => (ctx.closed = true),
        newPage: async () => {
          const handlers = {};
          let url = 'about:blank';
          return {
            on: (e, f) => (handlers[e] = f),
            goto: async (u) => {
              if (failGoto?.(u)) throw new Error('net::ERR_CONNECTION_REFUSED');
              url = landOn?.(u) ?? u;
              if (u.endsWith('/quebrada')) handlers.pageerror?.(new Error('boom'));
              return { status: () => 200 };
            },
            url: () => url,
            fill: async (sel, value) => log.fills.push([sel, value]),
            click: async () => {},
            waitForSelector: async () => {},
            waitForLoadState: async () => {},
            evaluate: async (fn) => (fn === collectPageMetrics ? (metricsFor ?? ((w) => base({ innerWidth: w, scrollWidth: w })))(ctx.opts.viewport.width) : undefined),
            screenshot: async ({ path }) => writeFileSync(path, 'png'),
          };
        },
      };
    },
  };
  return browser;
};

const tmp = (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'ux-audit-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};

test('audit: percorre a matriz, aplica tema, reaproveita o login e grava relatórios', async (t) => {
  const dir = tmp(t);
  const config = resolveAuditConfig({
    baseUrl: 'http://app',
    routes: ['/list', '/quebrada'],
    themes: [{ name: 'dark', localStorage: { theme: 'dark' }, attributes: { 'data-theme': 'dark' }, colorScheme: 'dark' }],
    login: { path: '/login', fields: { '#email': 'UX_EMAIL', '#senha': 'UX_SENHA' }, submit: '#entrar' },
  });
  const browser = fakeBrowser();
  const res = await runUxAudit({ target: dir, config, browser, env: { UX_EMAIL: 'a@b', UX_SENHA: 's' } });
  assert.equal(res.summary.combinations, 6);
  assert.equal(res.summary.status, 'NEEDS_CHANGES');
  assert.deepEqual(browser.log.fills, [['#email', 'a@b'], ['#senha', 's']]);
  const audited = browser.log.contexts.slice(1);
  assert.ok(audited.every((c) => c.opts.storageState && c.opts.colorScheme === 'dark' && c.init[0].storage.theme === 'dark' && c.closed));
  assert.deepEqual(audited.slice(0, 3).map((c) => c.opts.viewport.width), [375, 768, 1440]);
  assert.equal(browser.log.closed, 0, 'navegador injetado não é fechado pelo audit');
  assert.ok(existsSync(join(dir, '.ux-review', 'list__dark__375x812.png')));
  const saved = JSON.parse(readFileSync(join(dir, '.ux-review', 'ux-report.json'), 'utf-8'));
  assert.equal(saved.matrix.length, 6);
  assert.match(readFileSync(join(dir, '.ux-review', 'UX_AUDIT.md'), 'utf-8'), /Exceção não tratada/);
});

test('audit: credencial ausente, redirecionamento para login e rota fora do ar', async (t) => {
  const dir = tmp(t);
  const withLogin = resolveAuditConfig({ baseUrl: 'http://app', routes: ['/list'], login: { path: '/login', fields: { '#e': 'NAO_EXISTE' }, submit: '#s' } });
  await assert.rejects(runUxAudit({ target: dir, config: withLogin, browser: fakeBrowser(), env: {} }), /NAO_EXISTE não definida/);

  const redirected = resolveAuditConfig({ baseUrl: 'http://app', routes: ['/list'], login: { path: '/login', fields: { '#e': 'E' }, submit: '#s' } });
  const res = await runUxAudit({ target: dir, config: redirected, env: { E: 'x' }, browser: fakeBrowser({ landOn: (u) => (u.endsWith('/list') ? 'http://app/login?next=/list' : u) }) });
  assert.match(res.matrix[0].findings[0].description, /sessão de login não foi aplicada/);

  const down = resolveAuditConfig({ baseUrl: 'http://app', routes: ['/'] });
  const res2 = await runUxAudit({ target: dir, config: down, browser: fakeBrowser({ failGoto: () => true }) });
  assert.equal(res2.matrix[0].findings[0].ruleId, 'ux-navigation');
  assert.equal(res2.summary.status, 'NEEDS_CHANGES');
});

test('audit: queda da conexão falha alto em vez de sair em silêncio', async (t) => {
  const dir = tmp(t);
  const config = resolveAuditConfig({ baseUrl: 'http://app', routes: ['/'] });
  const browser = fakeBrowser();
  browser.newContext = async () => {
    browser.drop();
    return new Promise(() => {});
  };
  await assert.rejects(runUxAudit({ target: dir, config, browser }), (err) => err instanceof UxAuditError && /perdeu a conexão/.test(err.message));
});

test('métricas estendidas: html lang, sticky header, cramped targets, input zoom, CTA genérico, disabled e nested cards', () => {
  const metrics = base({
    innerHeight: 812,
    htmlLang: null,
    stickyHeader: { selector: 'header.top', height: 435, position: 'sticky' },
    crampedTargets: [{ a: 'Pausar', b: 'Pular', selector: 'button.pause', gap: 4 }],
    inputs: [{ selector: 'input.busca', type: 'text', placeholder: 'Buscar', hasVisibleLabel: false, fontSize: 14 }],
    genericButtons: [
      { selector: 'button.ok', text: 'OK' },
      { selector: 'button.save', text: 'Salvar endereço' },
    ],
    disabledWithoutReason: [{ selector: 'button.next', label: 'Continuar' }],
    nestedCards: [{ selector: 'div.inner-card', depth: 2 }],
  });
  const found = evaluateMetrics(metrics, MOBILE, LIMITS);
  assert.deepEqual(rules(found), [
    'ux-html-lang:medium',
    'ux-sticky-header-height:medium',
    'ux-cramped-targets:medium',
    'ux-input-zoom:medium',
    'ux-generic-cta:medium',
    'ux-disabled-without-reason:medium',
    'ux-nested-cards:medium',
  ]);
  assert.match(found[1].description, /54%/);
  // Em desktop (touch: false), crampedTargets e input-zoom não disparam.
  const desktopFound = evaluateMetrics({ ...metrics, innerWidth: 1440, scrollWidth: 1440, innerHeight: 900 }, DESKTOP, LIMITS);
  assert.deepEqual(rules(desktopFound), [
    'ux-html-lang:medium',
    'ux-sticky-header-height:medium',
    'ux-generic-cta:medium',
    'ux-disabled-without-reason:medium',
    'ux-nested-cards:medium',
  ]);
});

test('audit e relatório: persiste signals/controlMap no JSON e renderiza seção de Sinais no UX_AUDIT.md', async (t) => {
  const dir = tmp(t);
  const config = resolveAuditConfig({
    baseUrl: 'http://app',
    routes: ['/remote'],
    themes: [{ name: 'dark', colorScheme: 'dark' }],
    viewports: [MOBILE],
  });
  const browser = fakeBrowser({
    metricsFor: (w) =>
      base({
        innerWidth: w,
        scrollWidth: w,
        innerHeight: 812,
        scrollHeight: 920,
        htmlLang: 'pt-BR',
        stickyHeader: { selector: 'header.sticky', height: 420, position: 'sticky' },
        nestedCards: [{ selector: 'div.inner', depth: 1 }],
        inputs: [{ selector: 'input.busca', type: 'text', placeholder: 'Buscar', hasVisibleLabel: false, fontSize: 16 }],
        controlMap: [
          {
            selector: 'button.pause',
            role: 'button',
            type: 'button',
            accessibleName: 'Pausar',
            visibleText: 'Pausar',
            isIconOnly: false,
            disabled: false,
            hasReason: false,
            bbox: { x: 25, y: 195, w: 131, h: 44, cx: 90, cy: 217 },
            inline: false,
            aboveFold: true,
            inThumbZone: false,
            region: { landmark: 'header', position: 'sticky' },
            group: 'div.player',
            fontSize: 14,
          },
        ],
      }),
  });
  await runUxAudit({ target: dir, config, browser });
  const saved = JSON.parse(readFileSync(join(dir, '.ux-review', 'ux-report.json'), 'utf-8'));
  assert.equal(saved.matrix[0].signals.controlCount, 1);
  assert.equal(saved.matrix[0].signals.aboveFoldControls, 1);
  assert.equal(saved.matrix[0].signals.inputs.length, 1);
  assert.equal(saved.matrix[0].signals.inputs[0].hasVisibleLabel, false);
  assert.equal(saved.matrix[0].signals.controlMap[0].accessibleName, 'Pausar');
  const md = readFileSync(join(dir, '.ux-review', 'UX_AUDIT.md'), 'utf-8');
  assert.match(md, /## Sinais de Auditoria \(Mapa de Controles\)/);
  assert.match(md, /420px \(52%\)/);
  assert.match(md, /skills\/ux-auditor/);
});

test('base modular standards/ux e skill ux-auditor existem e todos os módulos e IDs do índice são válidos', () => {
  const root = join(import.meta.dirname, '..');
  const indexPath = join(root, 'standards', 'ux', 'index.md');
  assert.ok(existsSync(indexPath), 'standards/ux/index.md deve existir');
  assert.ok(existsSync(join(root, 'skills', 'ux-auditor', 'SKILL.md')), 'skills/ux-auditor/SKILL.md deve existir');
  const indexContent = readFileSync(indexPath, 'utf-8');
  const rows = [...indexContent.matchAll(/^\|\s*`(UX-[A-Z0-9-]+)`\s*\|[^|]+\|[^|]+\|[^|]+\|\s*\[[^\]]+\]\((0\d-[a-z-]+\.md)\)\s*\|$/gm)];
  const uniqueRefs = [...new Set(rows.map((m) => m[2]))];
  assert.equal(uniqueRefs.length, 6);
  const byFile = new Map();
  for (const [, id, file] of rows) {
    const filePath = join(root, 'standards', 'ux', file);
    assert.ok(existsSync(filePath), `Módulo referenciado ausente: ${file}`);
    if (!byFile.has(file)) byFile.set(file, readFileSync(filePath, 'utf-8'));
    assert.match(byFile.get(file), new RegExp(`^## \`${id}\``, 'm'), `Regra ${id} listada no índice não encontrada em ${file}`);
  }
});

test('coletor: collectPageMetrics extrai controlMap, stickyHeader, genericButtons (a/button/input) e disabledWithoutReason', (t) => {
  const makeEl = ({ tag, attrs = {}, text = '', rect, style = {}, parent = null, disabled = false, value = '', labels = [] }) => {
    const classes = (attrs.class || '').split(/\s+/).filter(Boolean);
    const el = {
      nodeType: 1,
      tagName: tag.toUpperCase(),
      id: attrs.id || '',
      classList: classes,
      textContent: text,
      innerText: text,
      disabled,
      type: attrs.type || '',
      value,
      labels,
      parentElement: parent,
      children: [],
      getAttribute: (k) => (k in attrs ? attrs[k] : null),
      hasAttribute: (k) => k in attrs,
      getBoundingClientRect: () => ({
        left: rect.x,
        top: rect.y,
        width: rect.w,
        height: rect.h,
        right: rect.x + rect.w,
        bottom: rect.y + rect.h,
      }),
      querySelector: () => null,
      querySelectorAll: () => [],
      contains: (other) => {
        for (let p = other; p; p = p.parentElement) if (p === el) return true;
        return false;
      },
      closest: (sel) => {
        const parts = sel.split(',').map((s) => s.trim());
        for (let p = el; p; p = p.parentElement) {
          for (const part of parts) {
            if (part === '[role="dialog"]' && p.getAttribute('role') === 'dialog') return p;
            if (part === '[aria-modal="true"]' && p.getAttribute('aria-modal') === 'true') return p;
            if (part === p.tagName.toLowerCase()) return p;
            if (part.startsWith('[role="') && part.endsWith('"]') && p.getAttribute('role') === part.slice(7, -2)) return p;
          }
        }
        return null;
      },
      _style: {
        visibility: 'visible',
        display: 'block',
        opacity: '1',
        position: 'static',
        backgroundColor: 'rgba(0, 0, 0, 0)',
        backgroundImage: 'none',
        color: 'rgb(17, 17, 17)',
        fontSize: '16px',
        fontWeight: '400',
        borderTopWidth: '0px',
        borderRightWidth: '0px',
        borderBottomWidth: '0px',
        borderLeftWidth: '0px',
        borderTopColor: 'rgba(0, 0, 0, 0)',
        borderTopLeftRadius: '0px',
        boxShadow: 'none',
        ...style,
      },
    };
    if (parent) parent.children.push(el);
    return el;
  };

  const body = makeEl({ tag: 'body', rect: { x: 0, y: 0, w: 375, h: 812 }, style: { backgroundColor: 'rgb(255, 255, 255)' } });
  const header = makeEl({
    tag: 'header',
    attrs: { class: 'top-bar' },
    rect: { x: 0, y: 0, w: 375, h: 320 },
    style: { position: 'sticky', backgroundColor: 'rgb(255, 255, 255)' },
    parent: body,
  });
  // Elemento fixed escondido acima da dobra e modal dialog NÃO devem vencer como stickyHeader.
  const offscreenSticky = makeEl({
    tag: 'div',
    attrs: { class: 'offscreen' },
    rect: { x: 0, y: -200, w: 375, h: 400 },
    style: { position: 'fixed' },
    parent: body,
  });
  const dialog = makeEl({
    tag: 'div',
    attrs: { role: 'dialog', class: 'modal' },
    rect: { x: 0, y: 0, w: 375, h: 500 },
    style: { position: 'fixed' },
    parent: body,
  });
  const outerCard = makeEl({
    tag: 'section',
    attrs: { class: 'outer-card' },
    rect: { x: 16, y: 340, w: 343, h: 300 },
    style: {
      borderTopWidth: '1px',
      borderRightWidth: '1px',
      borderBottomWidth: '1px',
      borderLeftWidth: '1px',
      borderTopColor: 'rgb(200, 200, 200)',
      borderTopLeftRadius: '12px',
    },
    parent: body,
  });
  const innerCard = makeEl({
    tag: 'div',
    attrs: { class: 'inner-card' },
    rect: { x: 24, y: 360, w: 320, h: 200 },
    style: { boxShadow: '0 2px 8px rgba(0,0,0,0.1)', borderTopLeftRadius: '10px' },
    parent: outerCard,
  });
  const btnOk = makeEl({ tag: 'button', attrs: { class: 'ok' }, text: 'OK', rect: { x: 30, y: 500, w: 80, h: 44 }, parent: innerCard });
  const linkMore = makeEl({ tag: 'a', attrs: { href: '/detalhes', class: 'more' }, text: 'Saiba mais', rect: { x: 114, y: 500, w: 90, h: 44 }, parent: innerCard });
  const submitInput = makeEl({
    tag: 'input',
    attrs: { type: 'SUBMIT', class: 'send' },
    value: 'Enviar',
    rect: { x: 220, y: 500, w: 80, h: 44 },
    parent: innerCard,
  });
  const longLinkWrap = makeEl({
    tag: 'div',
    attrs: { class: 'link-wrap' },
    text: 'Abrir documentação completa de arquitetura espacial e coesão funcional do projeto',
    rect: { x: 30, y: 630, w: 300, h: 44 },
    parent: innerCard,
  });
  const longStandaloneLink = makeEl({
    tag: 'a',
    attrs: { href: '/docs', class: 'long-link' },
    text: 'Abrir documentação completa de arquitetura espacial e coesão funcional do projeto',
    rect: { x: 30, y: 630, w: 300, h: 44 },
    style: { display: 'inline' },
    parent: longLinkWrap,
  });
  const fixedBar = makeEl({
    tag: 'nav',
    attrs: { class: 'bottom-nav' },
    rect: { x: 0, y: 496, w: 375, h: 56 },
    style: { position: 'fixed' },
    parent: body,
  });
  // Botão em barra fixa sobreposto geometricamente a btnOk no <main> NÃO deve gerar crampedTarget.
  const fixedNavBtn = makeEl({
    tag: 'button',
    attrs: { class: 'nav-home', 'aria-label': 'Início' },
    text: 'Início',
    rect: { x: 30, y: 500, w: 80, h: 44 },
    parent: fixedBar,
  });
  fixedNavBtn.innerText = '';
  fixedNavBtn.querySelector = (s) => (s === 'svg' ? {} : null);
  const disabledBtnNoReason = makeEl({
    tag: 'button',
    attrs: { class: 'next' },
    text: 'Continuar',
    disabled: true,
    rect: { x: 30, y: 560, w: 120, h: 44 },
    parent: innerCard,
  });
  const disabledBtnWithReason = makeEl({
    tag: 'button',
    attrs: { class: 'finish', 'aria-describedby': 'hint-1' },
    text: 'Concluir',
    disabled: true,
    rect: { x: 170, y: 560, w: 120, h: 44 },
    parent: innerCard,
  });
  const disabledTextInput = makeEl({
    tag: 'input',
    attrs: { type: 'text', class: 'readonly-email', 'aria-label': 'E-mail' },
    disabled: true,
    rect: { x: 30, y: 400, w: 280, h: 44 },
    style: { fontSize: '14px' },
    parent: innerCard,
  });

  const allEls = [
    header,
    offscreenSticky,
    dialog,
    outerCard,
    innerCard,
    btnOk,
    linkMore,
    submitInput,
    longLinkWrap,
    longStandaloneLink,
    fixedBar,
    fixedNavBtn,
    disabledBtnNoReason,
    disabledBtnWithReason,
    disabledTextInput,
  ];
  const interactiveEls = [btnOk, linkMore, submitInput, longStandaloneLink, fixedNavBtn, disabledBtnNoReason, disabledBtnWithReason, disabledTextInput];
  const cardCandidates = [offscreenSticky, dialog, outerCard, innerCard];
  const stickyPool = [header, offscreenSticky, dialog, innerCard];
  const textInputs = [disabledTextInput];

  const query = (sel) => {
    if (sel === '*') return allEls;
    if (sel === 'img') return [];
    if (sel === 'input[type="password"]') return [];
    if (sel === 'header, [role="banner"], nav, div') return stickyPool;
    if (sel === 'div, section, article, aside') return cardCandidates;
    if (sel.startsWith('a[href]')) return interactiveEls;
    if (sel.startsWith('input:not([type="hidden"]):not([type="range"])')) return textInputs;
    return [];
  };
  body.querySelectorAll = query;

  const savedGlobals = {
    document: globalThis.document,
    window: globalThis.window,
    getComputedStyle: globalThis.getComputedStyle,
    NodeFilter: globalThis.NodeFilter,
  };
  t.after(() => {
    for (const [k, v] of Object.entries(savedGlobals)) {
      if (v === undefined) delete globalThis[k];
      else globalThis[k] = v;
    }
  });

  globalThis.NodeFilter = { SHOW_TEXT: 4 };
  globalThis.window = { innerWidth: 375, innerHeight: 812 };
  globalThis.getComputedStyle = (el) => el._style;
  globalThis.document = {
    documentElement: { scrollWidth: 375, scrollHeight: 900, getAttribute: (k) => (k === 'lang' ? 'pt-BR' : null) },
    body,
    querySelectorAll: query,
    getElementById: () => null,
    createElement: () => ({
      getContext: () => {
        let currentFill = 'rgba(0,0,0,0)';
        return {
          clearRect: () => {},
          fillRect: () => {},
          set fillStyle(v) {
            currentFill = v;
          },
          getImageData: () => {
            const m = String(currentFill).match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,]+([\d.]+))?\)/);
            if (!m) return { data: [0, 0, 0, 0] };
            return { data: [Number(m[1]), Number(m[2]), Number(m[3]), Math.round((m[4] === undefined ? 1 : Number(m[4])) * 255)] };
          },
        };
      },
    }),
    createTreeWalker: () => ({ nextNode: () => false }),
  };

  const m = collectPageMetrics();
  assert.equal(m.htmlLang, 'pt-BR');
  assert.equal(m.stickyHeader?.selector, 'header.top-bar');
  assert.equal(m.stickyHeader?.height, 320);
  assert.equal(m.controlMap.length, 8);
  assert.equal(m.controlMap[0].inThumbZone, true);
  assert.equal(m.controlMap[0].aboveFold, true);
  assert.equal(m.controlMap[0].group, 'div.inner-card');
  assert.equal(m.controlMap[2].type, 'submit');
  assert.equal(m.controlMap[3].inline, false, 'link standalone longo não pode ser marcado como inline');
  assert.equal(m.controlMap[4].isIconOnly, true, 'botão SVG com innerText vazio continua isIconOnly mesmo com textContent');
  assert.equal(m.crampedTargets.length, 1, 'sobreposição entre barra fixed e conteúdo do main não deve gerar crampedTargets');
  assert.equal(m.crampedTargets[0].gap, 4);
  assert.deepEqual(
    m.genericButtons.map((b) => b.text),
    ['OK', 'Saiba mais', 'Enviar', 'Abrir documentação completa de arquitetura espacia', 'Continuar', 'Concluir']
  );
  assert.deepEqual(
    m.disabledWithoutReason.map((d) => d.label),
    ['Continuar']
  );
  assert.equal(m.inputs.length, 1);
  assert.equal(m.inputs[0].fontSize, 14);
  assert.deepEqual(
    m.nestedCards.map((c) => c.selector),
    ['div.inner-card']
  );
});

test('cli: progresso do ux-audit vai para stderr e o stdout fica só com o resultado', (t) => {
  const dir = tmp(t);
  const cli = join(import.meta.dirname ?? dirname(new URL(import.meta.url).pathname), '../bin/agent-standards.mjs');
  const env = { ...process.env };
  for (const key of ['BROWSERLESS_HOST', 'BROWSERLESS_TOKEN', 'AGENT_STANDARDS_CDP_URL']) delete env[key];
  const res = spawnSync(process.execPath, [cli, 'ux-audit', '--target', dir, '--url', 'http://127.0.0.1:1', '--routes', '/', '--json'], { encoding: 'utf-8', env });
  assert.equal(res.status, 2, res.stderr);
  assert.match(res.stderr, /Auditando 1 rota/);
  assert.doesNotMatch(res.stdout, /Auditando/);
});
