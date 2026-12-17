import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { cleanHumanLabel, GLOBAL_LANDMARKS, isBboxInBounds, sanitizePublicText, selectCalloutControls } from './callouts.mjs';
import { UxConfigError } from './config.mjs';

export const GUIDE_INDEX_FILE = 'README.md';
export const GUIDE_ASSETS_DIR = 'assets';
export const GUIDE_FEATURES_DIR = 'features';

const VIEWPORT_LABEL = { desktop: 'Desktop', tablet: 'Tablet', mobile: 'Mobile' };
const INPUT_TYPE_LABEL = {
  email: 'E-mail',
  password: 'Senha',
  search: 'Busca',
  tel: 'Telefone',
  url: 'Endereço (URL)',
  number: 'Número',
  date: 'Data',
  time: 'Horário',
  select: 'Seleção',
  textarea: 'Texto',
  text: 'Texto',
};

const toSlug = (text, fallback = 'inicio') => {
  const normalized = String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || fallback;
};

/** Segue a regra de âncoras do GitHub Flavored Markdown (preserva letras acentuadas Unicode). */
const toGithubAnchor = (text, fallback = 'inicio') => {
  const normalized = String(text ?? '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');
  return normalized || fallback;
};

const humanizePath = (routePath) => {
  const clean = String(routePath ?? '').replace(/^\/+|\/+$/g, '');
  if (!clean) return 'Início';
  const last = clean.split('/').filter(Boolean).pop() ?? clean;
  return last
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

const humanizePackageName = (raw) => {
  if (!raw || typeof raw !== 'string') return null;
  const withoutScope = raw.replace(/^@[^/]+\//, '').trim();
  if (!withoutScope) return null;
  return withoutScope
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

const escapeHtmlAttr = (text) => String(text ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const escapeMd = (text) =>
  String(text ?? '')
    .replace(/[\\|[\]<>]/g, (ch) => `\\${ch}`)
    .replace(/\r?\n+/g, ' ')
    .trim();

const inferAppTitle = (targetDir, guideTitle, matrix) => {
  const safeGuideTitle = sanitizePublicText(guideTitle);
  if (safeGuideTitle) return safeGuideTitle;
  const pkgPath = join(targetDir, 'package.json');
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
      const fromPkg = sanitizePublicText(humanizePackageName(pkg?.name));
      if (fromPkg) return fromPkg;
    } catch {
      // package.json inválido ou ilegível: segue para os próximos fallbacks.
    }
  }
  const firstTitle = matrix.find((m) => sanitizePublicText(m.signals?.pageTitle))?.signals?.pageTitle;
  if (firstTitle) {
    const parts = firstTitle.split(/\s+[|\-–—·]\s+/).map((p) => p.trim()).filter(Boolean);
    const candidate = parts.length > 1 ? parts[parts.length - 1] : firstTitle;
    const safe = sanitizePublicText(candidate);
    if (safe) return safe;
  }
  return 'Aplicação';
};

const inferFeatureTitle = (routeConfig, entries, appTitle, routeTitles = {}) => {
  const safeRouteTitle = sanitizePublicText(routeConfig?.title);
  if (safeRouteTitle) return safeRouteTitle;
  const routePath = routeConfig?.path ?? entries[0]?.route;
  const safeMapTitle = routePath ? sanitizePublicText(routeTitles[routePath]) : null;
  if (safeMapTitle) return safeMapTitle;
  const heading = entries.find((e) => cleanHumanLabel(e.signals?.heading))?.signals?.heading;
  if (heading) return heading.trim();
  const pageTitle = entries.find((e) => sanitizePublicText(e.signals?.pageTitle))?.signals?.pageTitle;
  if (pageTitle) {
    const parts = pageTitle.split(/\s+[|\-–—·]\s+/).map((p) => p.trim()).filter(Boolean);
    const appLower = appTitle.toLowerCase();
    let stripped = parts[0];
    if (parts.length > 1) {
      if (parts[parts.length - 1].toLowerCase() === appLower) stripped = parts[0];
      else if (parts[0].toLowerCase() === appLower) stripped = parts[parts.length - 1];
    }
    if (cleanHumanLabel(stripped) && stripped.toLowerCase() !== appLower) return stripped;
  }
  return humanizePath(routeConfig?.path ?? entries[0]?.route ?? '/');
};

const inferFeatureDescription = (routeConfig, entries, title) => {
  const safeCfgDesc = sanitizePublicText(routeConfig?.description);
  if (safeCfgDesc) return safeCfgDesc;
  const meta = entries.map((e) => sanitizePublicText(e.signals?.metaDescription)).find(Boolean);
  if (meta) return meta;
  const lead = entries.map((e) => sanitizePublicText(e.signals?.leadText)).find(Boolean);
  if (lead) return lead;
  return `Funcionalidade **${title}** da aplicação.`;
};

const isThemeApplied = (entry) => !(entry.findings ?? []).some((f) => f.ruleId === 'ux-theme-not-applied');

const viewportName = (vp) => vp?.name || `${vp?.width ?? 0}x${vp?.height ?? 0}`;

const viewportDisplayLabel = (vp) => {
  const name = viewportName(vp);
  return VIEWPORT_LABEL[name.toLowerCase()] ?? `${vp.width}×${vp.height}`;
};

const copyAsset = (auditOutDir, assetsDir, sourceFile, targetFile) => {
  if (!sourceFile) return null;
  const srcPath = join(auditOutDir, sourceFile);
  if (!existsSync(srcPath)) return null;
  copyFileSync(srcPath, join(assetsDir, targetFile));
  return targetFile;
};

const sanitizeCallouts = (list) =>
  (list ?? [])
    .map((c) => ({ number: c.number, label: sanitizePublicText(c.label) }))
    .filter((c) => c.label);

const calloutsEqual = (a, b) =>
  a.length === b.length && a.every((item, i) => item.number === b[i].number && item.label === b[i].label);

const buildVisualsForRoute = ({ entries, routeSlug, auditOutDir, assetsDir }) => {
  const byViewport = new Map();
  for (const entry of entries) {
    const sourceFile = entry.guideScreenshot ?? entry.screenshot;
    if (!sourceFile) continue;
    const srcPath = join(auditOutDir, sourceFile);
    if (!existsSync(srcPath)) continue;
    const vpKey = viewportName(entry.viewport);
    const group = byViewport.get(vpKey) ?? { viewport: entry.viewport, candidates: [] };
    group.candidates.push({
      name: entry.theme,
      sourceFile,
      assetName: `${routeSlug}-${toSlug(vpKey, 'screen')}-${toSlug(entry.theme, 'default')}.png`,
      applied: isThemeApplied(entry),
      callouts: Array.isArray(entry.guideCallouts) ? sanitizeCallouts(entry.guideCallouts) : null,
    });
    byViewport.set(vpKey, group);
  }
  const groups = [];
  for (const group of byViewport.values()) {
    const light = group.candidates.find((t) => t.name.toLowerCase() === 'light');
    const dark = group.candidates.find((t) => t.name.toLowerCase() === 'dark');
    const selected = light?.applied && dark?.applied ? [light, dark] : [light ?? group.candidates[0]].filter(Boolean);
    const themes = [];
    for (const item of selected) {
      const copied = copyAsset(auditOutDir, assetsDir, item.sourceFile, item.assetName);
      if (copied) themes.push({ name: item.name, file: copied, applied: item.applied });
    }
    const primaryCandidate = selected[0];
    if (themes.length > 0) {
      groups.push({ viewport: group.viewport, themes, callouts: primaryCandidate?.callouts ?? null });
    }
  }
  return groups.sort((a, b) => (b.viewport?.width ?? 0) - (a.viewport?.width ?? 0));
};

const renderVisualBlock = (group, featureTitle, assetPrefix) => {
  const label = viewportDisplayLabel(group.viewport);
  const alt = `${featureTitle} (${label})`;
  const light = group.themes.find((t) => t.name.toLowerCase() === 'light' && t.applied);
  const dark = group.themes.find((t) => t.name.toLowerCase() === 'dark' && t.applied);
  if (light && dark) {
    const darkSrc = `${assetPrefix}/${dark.file}`;
    const lightSrc = `${assetPrefix}/${light.file}`;
    return [
      '<picture>',
      `  <source media="(prefers-color-scheme: dark)" srcset="${escapeHtmlAttr(darkSrc)}">`,
      `  <source media="(prefers-color-scheme: light)" srcset="${escapeHtmlAttr(lightSrc)}">`,
      `  <img alt="${escapeHtmlAttr(alt)}" src="${escapeHtmlAttr(lightSrc)}">`,
      '</picture>',
    ].join('\n');
  }
  const chosen = light ?? group.themes[0];
  return `![${escapeMd(alt)}](${assetPrefix}/${chosen.file})`;
};

const dedupeStrings = (list) => {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
};

const extractGlobalNavigation = (routeGroups) => {
  if (routeGroups.length < 2) return new Map();
  const counts = new Map();
  for (const group of routeGroups) {
    const seenInRoute = new Set();
    for (const entry of group.entries) {
      for (const ctrl of entry.signals?.controlMap ?? []) {
        if (!GLOBAL_LANDMARKS.has(ctrl.region?.landmark)) continue;
        const label = cleanHumanLabel(ctrl.visibleText || ctrl.accessibleName);
        if (!label) continue;
        const key = label.toLowerCase();
        if (seenInRoute.has(key)) continue;
        seenInRoute.add(key);
        const cur = counts.get(key) ?? { label, count: 0 };
        cur.count += 1;
        counts.set(key, cur);
      }
    }
  }
  const globalItems = new Map();
  for (const [key, value] of counts.entries()) {
    if (value.count >= 2) globalItems.set(key, value.label);
  }
  return globalItems;
};

const selectPrimaryEntry = (entries) => {
  const withSignals = entries.filter((e) => e.signals);
  const pool = withSignals.length > 0 ? withSignals : entries;
  return [...pool].sort((a, b) => {
    const widthDiff = (b.viewport?.width ?? 0) - (a.viewport?.width ?? 0);
    if (widthDiff !== 0) return widthDiff;
    const aLight = String(a.theme ?? '').toLowerCase() === 'light' ? 0 : 1;
    const bLight = String(b.theme ?? '').toLowerCase() === 'light' ? 0 : 1;
    if (aLight !== bLight) return aLight - bLight;
    const aApplied = isThemeApplied(a) ? 0 : 1;
    const bApplied = isThemeApplied(b) ? 0 : 1;
    return aApplied - bApplied;
  })[0];
};

const extractRouteDetails = (entries, globalNavKeys) => {
  const primaryEntry = selectPrimaryEntry(entries);
  const signals = primaryEntry?.signals;
  const hasExplicitCallouts = Array.isArray(primaryEntry?.guideCallouts);
  const explicitCallouts = hasExplicitCallouts ? sanitizeCallouts(primaryEntry.guideCallouts) : null;
  if (!signals) return { actions: [], inputs: [], callouts: explicitCallouts ?? [] };

  const rawActions = [];
  for (const ctrl of signals.controlMap ?? []) {
    if (ctrl.disabled) continue;
    if (ctrl.bbox && primaryEntry?.viewport && !isBboxInBounds(ctrl.bbox, primaryEntry.viewport)) continue;
    const label = cleanHumanLabel(ctrl.visibleText || ctrl.accessibleName);
    if (!label) continue;
    if (GLOBAL_LANDMARKS.has(ctrl.region?.landmark) && globalNavKeys.has(label.toLowerCase())) continue;
    if (ctrl.role === 'input' && !['submit', 'button', 'reset'].includes(ctrl.type)) continue;
    rawActions.push(label);
  }

  const rawInputs = [];
  for (const input of signals.inputs ?? []) {
    const label = cleanHumanLabel(input.label) || cleanHumanLabel(input.placeholder);
    if (!label) continue;
    const typeLabel = INPUT_TYPE_LABEL[String(input.type ?? '').toLowerCase()] ?? null;
    rawInputs.push({ label, typeLabel });
  }

  const actions = dedupeStrings(rawActions).slice(0, 12);
  const seenInputs = new Set();
  const inputs = [];
  for (const item of rawInputs) {
    const key = item.label.toLowerCase();
    if (seenInputs.has(key)) continue;
    seenInputs.add(key);
    inputs.push(item);
  }
  const callouts = hasExplicitCallouts
    ? explicitCallouts
    : selectCalloutControls(signals.controlMap ?? [], { globalNavKeys, viewport: primaryEntry?.viewport ?? null });
  return { actions, inputs: inputs.slice(0, 12), callouts };
};

const buildHowToUseSteps = (feature) => {
  if (feature.callouts?.length > 0) {
    return feature.callouts.map((c) => `**${c.number}. ${escapeMd(c.label)}**`);
  }
  const steps = [`Acesse **${feature.title}** pelo menu da aplicação.`];
  if (feature.inputs.length > 0) {
    const sample = feature.inputs
      .slice(0, 3)
      .map((i) => `**${i.label}**`)
      .join(', ');
    steps.push(`Preencha ou ajuste os campos disponíveis (${sample}${feature.inputs.length > 3 ? ', entre outros' : ''}).`);
  }
  if (feature.actions.length > 0) {
    const sample = feature.actions
      .slice(0, 3)
      .map((a) => `**${a}**`)
      .join(', ');
    steps.push(`Use as ações da tela (${sample}${feature.actions.length > 3 ? ', entre outras' : ''}) para concluir sua tarefa.`);
  } else {
    steps.push(`Acompanhe as informações exibidas diretamente na tela.`);
  }
  return steps;
};

const renderFeatureSection = (feature, { headingLevel, assetPrefix, includeBackLink }) => {
  const h = '#'.repeat(headingLevel);
  const sub = '#'.repeat(headingLevel + 1);
  const lines = [];
  if (includeBackLink) lines.push(`[← Voltar ao índice](../${GUIDE_INDEX_FILE})`, '');
  lines.push(`${h} ${feature.title}`, '', feature.description, '');

  if (feature.visuals.length > 0) {
    const [primary, ...secondary] = feature.visuals;
    lines.push(renderVisualBlock(primary, feature.title, assetPrefix), '');
    if (secondary.length > 0) {
      const labels = secondary.map((v) => viewportDisplayLabel(v.viewport)).join(', ');
      lines.push('<details>', `<summary>Ver visualização em ${escapeHtmlAttr(labels)}</summary>`, '');
      for (const group of secondary) {
        lines.push(`**${viewportDisplayLabel(group.viewport)}**`, '', renderVisualBlock(group, feature.title, assetPrefix), '');
        if (group.callouts?.length > 0 && !calloutsEqual(group.callouts, feature.callouts ?? [])) {
          for (const item of group.callouts) {
            lines.push(`- **${item.number}. ${escapeMd(item.label)}**`);
          }
          lines.push('');
        }
      }
      lines.push('</details>', '');
    }
  }

  lines.push(`${sub} Como usar`, '');
  if (feature.callouts?.length > 0) {
    for (const step of buildHowToUseSteps(feature)) {
      lines.push(`- ${step}`);
    }
  } else {
    for (const [idx, step] of buildHowToUseSteps(feature).entries()) {
      lines.push(`${idx + 1}. ${step}`);
    }
  }
  lines.push('');

  if (feature.inputs.length > 0) {
    lines.push(`${sub} Campos disponíveis`, '');
    for (const input of feature.inputs) {
      lines.push(input.typeLabel ? `- **${input.label}** (${input.typeLabel})` : `- **${input.label}**`);
    }
    lines.push('');
  }

  if (feature.actions.length > 0) {
    lines.push(`${sub} Ações nesta tela`, '');
    for (const action of feature.actions) {
      lines.push(`- **${action}**`);
    }
    lines.push('');
  }

  return lines.join('\n').trimEnd() + '\n';
};

const renderFlowSection = (flow, { headingLevel, assetPrefix, includeBackLink }) => {
  const h = '#'.repeat(headingLevel);
  const lines = [];
  if (includeBackLink) lines.push(`[← Voltar ao índice](../${GUIDE_INDEX_FILE})`, '');
  lines.push(`${h} ${escapeMd(flow.name)}`, '');
  if (flow.description) lines.push(flow.description, '');
  for (const step of flow.steps) {
    lines.push(`- **${step.number}. ${escapeMd(step.label)}**`, '');
    if (step.asset) {
      lines.push(`![${escapeMd(`${flow.name} — Passo ${step.number}`)}](${assetPrefix}/${step.asset})`, '');
    }
  }
  return lines.join('\n').trimEnd() + '\n';
};

const renderSingleFileGuide = ({ appTitle, globalNav, features, flows }) => {
  const lines = [
    `# Guia de Uso — ${appTitle}`,
    '',
    `Manual visual das funcionalidades de **${appTitle}**, mostrando cada tela e como utilizá-la no dia a dia.`,
    '',
    '## Funcionalidades',
    '',
    ...features.map((f) => `- [${escapeMd(f.title)}](#${f.anchor})`),
    '',
  ];
  if (flows.length > 0) {
    lines.push('## Fluxos guiados', '', ...flows.map((f) => `- [${escapeMd(f.name)}](#${f.anchor})`), '');
  }
  if (globalNav.length > 0) {
    lines.push('## Navegação principal', '', `Disponível em toda a aplicação: ${globalNav.map((n) => `**${n}**`).join(' · ')}.`, '');
  }
  for (const feature of features) {
    lines.push('---', '', renderFeatureSection(feature, { headingLevel: 2, assetPrefix: `./${GUIDE_ASSETS_DIR}`, includeBackLink: false }).trimEnd(), '');
  }
  for (const flow of flows) {
    lines.push('---', '', renderFlowSection(flow, { headingLevel: 2, assetPrefix: `./${GUIDE_ASSETS_DIR}`, includeBackLink: false }).trimEnd(), '');
  }
  return lines.join('\n').trimEnd() + '\n';
};

const renderSplitIndexGuide = ({ appTitle, globalNav, features, flows }) => {
  const lines = [
    `# Guia de Uso — ${appTitle}`,
    '',
    `Manual visual das funcionalidades de **${appTitle}**. Escolha uma funcionalidade abaixo para ver as telas e o passo a passo de uso.`,
    '',
  ];
  if (globalNav.length > 0) {
    lines.push('## Navegação principal', '', `Disponível em toda a aplicação: ${globalNav.map((n) => `**${n}**`).join(' · ')}.`, '');
  }
  lines.push(
    '## Funcionalidades',
    '',
    '| Funcionalidade | O que você faz aqui |',
    '|---|---|',
    ...features.map((f) => `| [${escapeMd(f.title)}](./${GUIDE_FEATURES_DIR}/${f.slug}.md) | ${escapeMd(f.description)} |`),
    ''
  );
  if (flows.length > 0) {
    lines.push(
      '## Fluxos guiados',
      '',
      '| Fluxo | Descrição |',
      '|---|---|',
      ...flows.map((f) => `| [${escapeMd(f.name)}](./${GUIDE_FEATURES_DIR}/${f.slug}.md) | ${escapeMd(f.description ?? `Passo a passo de ${f.name}.`)} |`),
      ''
    );
  }
  return lines.join('\n').trimEnd() + '\n';
};

/**
 * Gera um guia/manual do produto pronto para versionar no GitHub a partir do resultado do ux-audit.
 * Não inclui dados técnicos de auditoria (seletores, ruleIds, métricas, erros ou hashes).
 *
 * @param {{ targetDir: string, auditOutDir: string, config: object, result: { matrix: object[] } }} params
 */
export const generateProductGuide = ({ targetDir, auditOutDir, config, result }) => {
  const rootDir = resolve(targetDir);
  const guideDir = resolve(rootDir, config.guide.outDir);
  const relGuide = relative(rootDir, guideDir);
  if (relGuide.startsWith('..') || isAbsolute(relGuide)) {
    throw new UxConfigError('ux.guide.outDir (--guide-out) deve permanecer dentro do repositório alvo.');
  }
  const assetsDir = join(guideDir, GUIDE_ASSETS_DIR);
  mkdirSync(assetsDir, { recursive: true });

  const appTitle = inferAppTitle(targetDir, config.guide.title, result.matrix);
  const routeConfigByPath = new Map(config.routes.map((r) => [r.path, r]));

  const orderedPaths = [];
  for (const r of config.routes) if (!orderedPaths.includes(r.path)) orderedPaths.push(r.path);
  for (const m of result.matrix) if (!orderedPaths.includes(m.route)) orderedPaths.push(m.route);

  const routeGroups = orderedPaths
    .map((path) => ({
      path,
      routeConfig: routeConfigByPath.get(path) ?? { path, title: null, description: null },
      entries: result.matrix.filter((m) => m.route === path),
    }))
    .filter((g) => g.entries.length > 0);

  const globalNavMap = extractGlobalNavigation(routeGroups);
  const globalNavKeys = new Set(globalNavMap.keys());
  const globalNav = [...globalNavMap.values()];

  const usedSlugs = new Set();
  const uniqueSlug = (base) => {
    let candidate = base;
    let i = 2;
    while (usedSlugs.has(candidate)) {
      candidate = `${base}-${i}`;
      i += 1;
    }
    usedSlugs.add(candidate);
    return candidate;
  };

  const usedAnchors = new Map();
  const uniqueGithubAnchor = (base) => {
    const count = usedAnchors.get(base) ?? 0;
    usedAnchors.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };

  const routeTitles = config.guide.routeTitles ?? {};
  const features = routeGroups.map((group) => {
    const title = inferFeatureTitle(group.routeConfig, group.entries, appTitle, routeTitles);
    const baseSlug = toSlug(group.path === '/' ? 'inicio' : group.path, 'inicio');
    const slug = uniqueSlug(baseSlug);
    const anchor = uniqueGithubAnchor(toGithubAnchor(title, slug));
    const description = inferFeatureDescription(group.routeConfig, group.entries, title);
    const visuals = buildVisualsForRoute({ entries: group.entries, routeSlug: slug, auditOutDir, assetsDir });
    const { actions, inputs, callouts } = extractRouteDetails(group.entries, globalNavKeys);
    return { path: group.path, slug, anchor, title, description, visuals, actions, inputs, callouts };
  });

  const flows = (result.flows ?? []).map((flow, flowIdx) => {
    const safeName = sanitizePublicText(flow.name) ?? `Fluxo ${flowIdx + 1}`;
    const safeDescription = sanitizePublicText(flow.description);
    const slug = uniqueSlug(`fluxo-${toSlug(safeName, 'fluxo')}`);
    const anchor = uniqueGithubAnchor(toGithubAnchor(safeName, slug));
    const steps = (flow.steps ?? []).map((step) => {
      const targetName = `${slug}-passo-${step.number}.png`;
      const asset = copyAsset(auditOutDir, assetsDir, step.screenshot, targetName);
      const safeLabel = sanitizePublicText(step.label) ?? 'Execute esta etapa';
      return { number: step.number, label: safeLabel, asset };
    });
    return { name: safeName, description: safeDescription, slug, anchor, steps };
  });

  const mode = features.length > config.guide.splitAfter ? 'split' : 'single';
  const indexPath = join(guideDir, GUIDE_INDEX_FILE);
  const files = [relative(targetDir, indexPath)];

  if (mode === 'split') {
    const featuresDir = join(guideDir, GUIDE_FEATURES_DIR);
    mkdirSync(featuresDir, { recursive: true });
    writeFileSync(indexPath, renderSplitIndexGuide({ appTitle, globalNav, features, flows }), 'utf-8');
    for (const feature of features) {
      const featurePath = join(featuresDir, `${feature.slug}.md`);
      writeFileSync(
        featurePath,
        renderFeatureSection(feature, { headingLevel: 1, assetPrefix: `../${GUIDE_ASSETS_DIR}`, includeBackLink: true }),
        'utf-8'
      );
      files.push(relative(targetDir, featurePath));
    }
    for (const flow of flows) {
      const flowPath = join(featuresDir, `${flow.slug}.md`);
      writeFileSync(
        flowPath,
        renderFlowSection(flow, { headingLevel: 1, assetPrefix: `../${GUIDE_ASSETS_DIR}`, includeBackLink: true }),
        'utf-8'
      );
      files.push(relative(targetDir, flowPath));
    }
  } else {
    writeFileSync(indexPath, renderSingleFileGuide({ appTitle, globalNav, features, flows }), 'utf-8');
  }

  const assets = [
    ...features.flatMap((f) => f.visuals.flatMap((v) => v.themes.map((t) => relative(targetDir, join(assetsDir, t.file))))),
    ...flows.flatMap((f) => f.steps.filter((s) => s.asset).map((s) => relative(targetDir, join(assetsDir, s.asset)))),
  ];

  return {
    mode,
    appTitle,
    indexPath: relative(targetDir, indexPath),
    outDir: relative(targetDir, guideDir),
    featureCount: features.length,
    flowCount: flows.length,
    files,
    assets,
  };
};
