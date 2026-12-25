import { isDeepStrictEqual } from 'node:util';
import { DESIGN_ASSETS } from './figcraft.mjs';

export const DESIGN_MODES = ['reskin'];

/** Regras bloqueantes do modo `reskin`: tudo que não é cor reprova. */
export const DESIGN_RULES = {
  'design-pages': 'Páginas adicionadas, removidas ou reordenadas',
  'design-node-added': 'Nó adicionado',
  'design-node-removed': 'Nó removido',
  'design-structure': 'Estrutura alterada (tipo, pai ou ordem dos filhos)',
  'design-geometry': 'Geometria ou layout alterado',
  'design-text': 'Texto alterado',
  'design-typography': 'Tipografia alterada',
  'design-image': 'Imagem alterada, adicionada ou removida',
  'design-vector': 'Vetor alterado',
  'design-binding': 'Ligação com variable não-cor alterada',
  'design-variables': 'Variables, collections ou modos alterados fora de cor',
  'design-styles': 'Styles alterados fora de cor',
  'design-property': 'Propriedade não reconhecida alterada (fail-closed)',
};

export const DESIGN_WARNINGS = {
  'design-node-renamed': 'Nó renomeado',
  'design-variable-renamed': 'Variable renomeada',
};

const GEOMETRY_KEYS = new Set(['transform', 'width', 'height', 'layout', 'child_layout', 'corners', 'stroke', 'clip', 'auto_resize']);
const STRUCTURE_KEYS = new Set(['type', 'parent', 'children']);
const COLOR_BINDINGS = new Set(['fill', 'stroke', 'fills', 'strokes']);
// Metadados sem efeito visual: identidade interna, página inicial e descrições.
const IGNORED_NODE_KEYS = new Set(['id', 'guid', 'opening', 'description']);
const IGNORED_TOP_KEYS = new Set(['format', 'version', 'name', 'next_id', 'current_page', 'comments', 'design_review', 'document_colors']);
const HANDLED_TOP_KEYS = new Set(['pages', 'nodes', 'styles', 'variables', 'fonts', 'vectors', 'imageIndex']);

const hex = (c) => {
  if (!c || typeof c !== 'object') return String(c);
  const to = (v) => Math.round(Math.min(1, Math.max(0, v ?? 0)) * 255).toString(16).padStart(2, '0').toUpperCase();
  const alpha = c.a === undefined || c.a >= 1 ? '' : to(c.a);
  return `#${to(c.r)}${to(c.g)}${to(c.b)}${alpha}`;
};

// Allowlist (fail-closed): só paints sólidos/gradientes com chaves conhecidas contam como cor.
// Gradiente no FigCraft: { type: 'gradient', kind: 'linear'|'radial'|…, stops, from, to, width }.
const COLOR_PAINT_KEYS = new Set(['type', 'kind', 'color', 'opacity', 'visible', 'blend', 'stops', 'from', 'to', 'width', 'transform']);
// Num paint que não é de cor, só a forma de compor pode mudar; o conteúdo (imagem, recorte, filtros) não.
const PAINT_COMPOSITING_KEYS = ['opacity', 'visible', 'blend'];

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isColorPaint = (paint) =>
  isPlainObject(paint) && typeof paint.type === 'string' && (paint.type === 'solid' || paint.type.toLowerCase().includes('gradient')) && Object.keys(paint).every((k) => COLOR_PAINT_KEYS.has(k));
const isImagePaint = (paint) => isPlainObject(paint) && (String(paint.type ?? '').toLowerCase().includes('image') || 'image' in paint || 'hash' in paint);

const describePaints = (paints) => {
  if (!Array.isArray(paints) || paints.length === 0) return '—';
  const describe = (p) => {
    if (isColorPaint(p)) return p.color ? hex(p.color) : [p.kind, p.type].filter(Boolean).join(' ');
    const state = [p?.opacity !== undefined && p.opacity !== 1 ? `opacidade ${p.opacity}` : '', p?.visible === false ? 'oculta' : ''].filter(Boolean).join(', ');
    return `imagem${state ? ` (${state})` : ''}`;
  };
  return paints.map(describe).join(' + ');
};

// Imagem que fica invisível some da tela: num re-skin isso equivale a remover conteúdo.
const isHiddenImage = (p) => isImagePaint(p) && (p.visible === false || p.opacity === 0);

const describeValue = (value) => (value?.r !== undefined ? hex(value) : value?.value?.r !== undefined ? hex(value.value) : JSON.stringify(value));

const nodePath = (doc, id) => {
  const names = [];
  let current = doc.nodes[id];
  const seen = new Set();
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    names.unshift(current.name ?? `#${current.id}`);
    current = current.parent !== undefined ? doc.nodes[current.parent] : undefined;
  }
  return names.join(' › ');
};

const omit = (obj, key) => {
  if (!obj || typeof obj !== 'object') return obj;
  const { [key]: _drop, ...rest } = obj;
  return rest;
};

const splitBindings = (bound = {}) => {
  const color = {};
  const other = {};
  for (const [k, v] of Object.entries(bound ?? {})) (COLOR_BINDINGS.has(k) ? color : other)[k] = v;
  return { color, other };
};

const createCollector = () => {
  const findings = [];
  const colorChanges = [];
  return {
    findings,
    colorChanges,
    block: (ruleId, data) => findings.push({ ruleId, severity: 'blocking', title: DESIGN_RULES[ruleId], ...data }),
    warn: (ruleId, data) => findings.push({ ruleId, severity: 'warning', title: DESIGN_WARNINGS[ruleId], ...data }),
    color: (data) => colorChanges.push(data),
  };
};

const nonColorPaints = (list) =>
  (list ?? []).filter((p) => !isColorPaint(p)).map((p) => (isPlainObject(p) ? PAINT_COMPOSITING_KEYS.reduce(omit, p) : p));

const comparePaints = (out, ref, key, before, after) => {
  if (isDeepStrictEqual(before, after)) return;
  const isPaintList = (v) => v === undefined || v === null || Array.isArray(v);
  if (!isPaintList(before) || !isPaintList(after)) {
    out.block('design-property', { ...ref, property: key, message: `"${key}" não é uma lista de paints` });
    return;
  }
  const x = nonColorPaints(before);
  const y = nonColorPaints(after);
  if (!isDeepStrictEqual(x, y)) {
    const image = [...x, ...y].some(isImagePaint);
    out.block(image ? 'design-image' : 'design-property', {
      ...ref,
      property: key,
      message: image ? `paint de imagem alterado, adicionado ou removido em "${key}"` : `paint não reconhecido como cor em "${key}" (tipos aceitos: solid e gradientes)`,
    });
    return;
  }
  // Os paints não-cor já batem posição a posição; compara qual imagem está oculta, nos dois sentidos.
  const hiddenFlags = (list) => (list ?? []).filter((p) => !isColorPaint(p)).map(isHiddenImage);
  const hb = hiddenFlags(before);
  const ha = hiddenFlags(after);
  const flipped = ha.findIndex((h, i) => h !== hb[i]);
  if (flipped !== -1) {
    out.block('design-image', { ...ref, property: key, message: `imagem ${ha[flipped] ? 'ocultada' : 'reexibida'} (visible/opacity 0) em "${key}"` });
    return;
  }
  out.color({ ...ref, property: key, before: describePaints(before), after: describePaints(after) });
};

const compareNode = (out, base, head, id, varTypes) => {
  const a = base.nodes[id];
  const b = head.nodes[id];
  const ref = { nodeId: id, name: b.name ?? a.name, path: nodePath(head, id) };
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) {
    if (IGNORED_NODE_KEYS.has(key) || isDeepStrictEqual(a[key], b[key])) continue;
    const msg = (extra = '') => ({ ...ref, property: key, message: `"${key}" alterado${extra}` });
    if (key === 'fills' || key === 'strokes') comparePaints(out, ref, key, a[key], b[key]);
    else if (key === 'background') out.color({ ...ref, property: key, before: describeValue(a[key]), after: describeValue(b[key]) });
    else if (key === 'prototype') {
      if (!isDeepStrictEqual(omit(a[key], 'background'), omit(b[key], 'background'))) out.block('design-property', msg(' (exceto fundo)'));
      else out.color({ ...ref, property: 'prototype.background', before: describeValue(a[key]?.background), after: describeValue(b[key]?.background) });
    } else if (key === 'bound') {
      const before = splitBindings(a[key]);
      const after = splitBindings(b[key]);
      if (!isDeepStrictEqual(before.other, after.other)) out.block('design-binding', msg(': ligação com variable fora de cor'));
      if (!isDeepStrictEqual(before.color, after.color)) {
        // Ligação de cor só vale para variable do tipo color que exista no head.
        const varId = (v) => (typeof v === 'string' ? v : v?.id);
        const wrong = Object.entries(after.color).filter(([k, v]) => !isDeepStrictEqual(before.color[k], v) && varTypes.get(varId(v)) !== 'color');
        if (wrong.length > 0) out.block('design-binding', msg(`: ${wrong.map(([k]) => k).join(', ')} ligado a variable inexistente ou que não é cor`));
        else out.color({ ...ref, property: 'bound', before: JSON.stringify(before.color), after: JSON.stringify(after.color) });
      }
    } else if (key === 'style') {
      // Style ausente equivale a vazio: acrescentar só a cor do texto não é mudança de tipografia.
      const sa = a[key] ?? {};
      const sb = b[key] ?? {};
      if (!isDeepStrictEqual(omit(sa, 'fills'), omit(sb, 'fills'))) out.block('design-typography', msg(': fonte, tamanho, peso ou espaçamento'));
      if (!isDeepStrictEqual(sa.fills ?? null, sb.fills ?? null)) comparePaints(out, ref, 'style.fills', sa.fills, sb.fills);
    } else if (key === 'name') out.warn('design-node-renamed', { ...ref, property: key, message: `"${a.name}" → "${b.name}"` });
    else if (key === 'characters') out.block('design-text', { ...ref, property: key, message: `"${a[key] ?? ''}" → "${b[key] ?? ''}"` });
    else if (STRUCTURE_KEYS.has(key)) out.block('design-structure', msg());
    else if (GEOMETRY_KEYS.has(key)) out.block('design-geometry', msg());
    else if (key === 'vectorRef') out.block('design-vector', msg());
    else out.block('design-property', msg());
  }
};

const byId = (list) => new Map((list ?? []).map((item) => [item.id, item]));

// Ids repetidos fariam o Map engolir um item; trata como mudança estrutural.
const blockDuplicates = (out, ruleId, list, where) => {
  const seen = new Set();
  for (const item of list ?? []) {
    if (seen.has(item.id)) out.block(ruleId, { property: where, message: `id duplicado "${item.id}" em ${where}` });
    seen.add(item.id);
  }
};

const compareVariables = (out, a = {}, b = {}) => {
  if (!isDeepStrictEqual(a.collections ?? [], b.collections ?? [])) {
    out.block('design-variables', { property: 'variables.collections', message: 'collections ou modos de variables alterados' });
  }
  const extras = (v) => omit(omit(v, 'collections'), 'variables');
  if (!isDeepStrictEqual(extras(a), extras(b))) out.block('design-variables', { property: 'variables', message: 'campos extras do bloco de variables alterados' });
  blockDuplicates(out, 'design-variables', b.variables, 'variables.variables');
  const before = byId(a.variables);
  const after = byId(b.variables);
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const x = before.get(id);
    const y = after.get(id);
    const ref = { variableId: id, name: (y ?? x).name, path: `variable ${(y ?? x).name}` };
    if (!x || !y) {
      out.block('design-variables', { ...ref, message: x ? 'variable removida' : 'variable adicionada' });
      continue;
    }
    if (x.name !== y.name) out.warn('design-variable-renamed', { ...ref, message: `"${x.name}" → "${y.name}"` });
    const rest = (v) => ['values', 'name', 'description'].reduce(omit, v);
    if (!isDeepStrictEqual(rest(x), rest(y))) {
      out.block('design-variables', { ...ref, message: 'tipo, collection ou metadados da variable alterados' });
      continue;
    }
    if (isDeepStrictEqual(x.values, y.values)) continue;
    if (x.resolvedType !== 'color') {
      out.block('design-variables', { ...ref, message: `valor de variable não-cor (${x.resolvedType}) alterado` });
      continue;
    }
    for (const mode of new Set([...Object.keys(x.values ?? {}), ...Object.keys(y.values ?? {})])) {
      if (!isDeepStrictEqual(x.values?.[mode], y.values?.[mode])) {
        out.color({ ...ref, property: `variable[${mode}]`, before: describeValue(x.values?.[mode]), after: describeValue(y.values?.[mode]) });
      }
    }
  }
};

const compareStyles = (out, a, b) => {
  blockDuplicates(out, 'design-styles', b, 'styles');
  const before = byId(a);
  const after = byId(b);
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const x = before.get(id);
    const y = after.get(id);
    const ref = { styleId: id, name: (y ?? x).name, path: `style ${(y ?? x).name}` };
    if (!x || !y) {
      out.block('design-styles', { ...ref, message: x ? 'style removido' : 'style adicionado' });
      continue;
    }
    if (isDeepStrictEqual(x, y)) continue;
    if (x.type === 'paint' && y.type === 'paint' && isDeepStrictEqual(omit(x, 'paints'), omit(y, 'paints'))) {
      comparePaints(out, ref, 'paints', x.paints, y.paints);
    } else {
      out.block('design-styles', { ...ref, message: `style "${x.type}" alterado fora de cor` });
    }
  }
};

const imageHashes = (doc) => (Array.isArray(doc.imageIndex) ? doc.imageIndex.map((i) => i?.hash ?? JSON.stringify(i)).sort() : []);

/**
 * Compara dois documentos FigCraft. No modo `reskin`, só mudanças de cor passam.
 * @returns {{ status: 'APPROVED'|'NEEDS_CHANGES', mode: string, findings: object[], colorChanges: object[], stats: object }}
 */
export const diffDesign = (base, head, { mode = 'reskin' } = {}) => {
  if (!DESIGN_MODES.includes(mode)) throw new TypeError(`modo desconhecido: ${mode} (disponíveis: ${DESIGN_MODES.join(', ')})`);
  const out = createCollector();

  if (!isDeepStrictEqual(base.pages, head.pages)) {
    out.block('design-pages', { property: 'pages', message: `páginas ${JSON.stringify(base.pages)} → ${JSON.stringify(head.pages)}` });
  }

  const varTypes = new Map((head.variables?.variables ?? []).map((v) => [v.id, v.resolvedType]));
  const baseIds = Object.keys(base.nodes);
  const headIds = Object.keys(head.nodes);
  const headSet = new Set(headIds);
  const baseSet = new Set(baseIds);
  for (const id of baseIds) {
    if (!headSet.has(id)) out.block('design-node-removed', { nodeId: id, name: base.nodes[id].name, path: nodePath(base, id), message: `${base.nodes[id].type ?? 'nó'} removido` });
    else compareNode(out, base, head, id, varTypes);
  }
  for (const id of headIds) {
    if (!baseSet.has(id)) out.block('design-node-added', { nodeId: id, name: head.nodes[id].name, path: nodePath(head, id), message: `${head.nodes[id].type ?? 'nó'} adicionado` });
  }

  compareVariables(out, base.variables, head.variables);
  compareStyles(out, base.styles, head.styles);
  if (!isDeepStrictEqual(base.fonts ?? [], head.fonts ?? [])) out.block('design-typography', { property: 'fonts', message: 'lista de fontes do documento alterada' });
  if (!isDeepStrictEqual(base.vectors ?? [], head.vectors ?? [])) out.block('design-vector', { property: 'vectors', message: 'geometria de vetores alterada' });
  if (!isDeepStrictEqual(imageHashes(base), imageHashes(head))) out.block('design-image', { property: 'imageIndex', message: 'conjunto de imagens do documento alterado' });
  const assetsChecked = Boolean(base[DESIGN_ASSETS] && head[DESIGN_ASSETS]);
  if (assetsChecked) {
    const x = base[DESIGN_ASSETS].images;
    const y = head[DESIGN_ASSETS].images;
    for (const name of new Set([...x.keys(), ...y.keys()])) {
      if (x.get(name) !== y.get(name)) out.block('design-image', { property: name, message: x.has(name) && y.has(name) ? 'bytes da imagem alterados' : `arquivo de imagem ${x.has(name) ? 'removido' : 'adicionado'} no zip` });
    }
  }

  for (const key of new Set([...Object.keys(base), ...Object.keys(head)])) {
    if (IGNORED_TOP_KEYS.has(key) || HANDLED_TOP_KEYS.has(key) || isDeepStrictEqual(base[key], head[key])) continue;
    out.block('design-property', { property: key, message: `campo de topo "${key}" alterado` });
  }

  const removed = out.findings.filter((f) => f.ruleId === 'design-node-removed').length;
  const blocking = out.findings.filter((f) => f.severity === 'blocking').length;
  return {
    status: blocking > 0 ? 'NEEDS_CHANGES' : 'APPROVED',
    mode,
    findings: out.findings,
    colorChanges: out.colorChanges,
    stats: {
      baseNodes: baseIds.length,
      headNodes: headIds.length,
      blocking,
      warnings: out.findings.length - blocking,
      colorChanges: out.colorChanges.length,
      // Bytes de imagem só são comparados quando base e head são .figcraft (zip).
      assetsChecked,
      // Mais da metade da árvore sumiu: típico de tela refeita do zero ou print colado no arquivo.
      rebuilt: baseIds.length > 0 && removed / baseIds.length > 0.5,
    },
  };
};
