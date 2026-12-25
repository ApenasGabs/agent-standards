import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { diffDesign } from '../src/design/diff.mjs';
import { DesignInputError, parseDesignDocument, readZipEntry } from '../src/design/figcraft.mjs';
import { renderDesignDiffReport } from '../src/design/report.mjs';

const CLI = new URL('../bin/agent-standards.mjs', import.meta.url).pathname;

const solid = (r, g, b, a = 1) => [{ type: 'solid', color: { r, g, b, a }, opacity: 1, visible: true, blend: 'normal' }];

const baseDoc = () => ({
  format: 'figcraft',
  version: 1,
  name: 'app',
  pages: [1],
  next_id: 6,
  current_page: 1,
  imageIndex: [{ hash: 'img-avatar', width: 40, height: 40 }],
  fonts: ['Inter'],
  vectors: [],
  comments: [],
  styles: [
    { id: 'S:1', name: 'Brand', type: 'paint', paints: solid(0, 0.5, 0.5) },
    { id: 'S:2', name: 'Title', type: 'text', font_size: 20 },
  ],
  variables: {
    collections: [{ id: 'C:1', name: 'Theme', modes: [{ id: 'C:1/dark', name: 'Dark' }] }],
    variables: [
      { id: 'V:1', name: 'brand', collection: 'C:1', resolvedType: 'color', values: { 'C:1/dark': { type: 'color', value: { r: 0, g: 0.5, b: 0.5, a: 1 } } } },
      { id: 'V:2', name: 'space/md', collection: 'C:1', resolvedType: 'float', values: { 'C:1/dark': { type: 'float', value: 16 } } },
    ],
  },
  nodes: {
    1: { id: 1, guid: 'g1', name: 'Home', type: 'page', children: [2], background: { r: 0, g: 0, b: 0, a: 1 }, opening: true },
    2: { id: 2, guid: 'g2', name: 'Screen', type: 'frame', parent: 1, children: [3, 4, 5], width: 360, height: 680, transform: [1, 0, 0, 1, 0, 0], fills: solid(0.05, 0.05, 0.05), layout: { mode: 'vertical', gap: 8 } },
    3: { id: 3, guid: 'g3', name: 'Weight', type: 'text', parent: 2, characters: '67,1 kg', width: 200, height: 80, transform: [1, 0, 0, 1, 16, 16], style: { font_family: 'Inter', font_size: 72, fills: null }, fills: solid(1, 1, 1) },
    4: { id: 4, guid: 'g4', name: 'CTA', type: 'rectangle', parent: 2, width: 328, height: 48, transform: [1, 0, 0, 1, 16, 600], fills: solid(0, 0.5, 0.5), corners: { radii: [12, 12, 12, 12] }, bound: { fill: 'V:1' } },
    5: { id: 5, guid: 'g5', name: 'Avatar', type: 'rectangle', parent: 2, width: 40, height: 40, transform: [1, 0, 0, 1, 16, 120], fills: [{ type: 'image', hash: 'img-avatar', scale_mode: 'fill' }] },
  },
});

const mutate = (fn) => {
  const doc = baseDoc();
  fn(doc);
  return doc;
};

const rules = (res) => [...new Set(res.findings.filter((f) => f.severity === 'blocking').map((f) => f.ruleId))].sort();

test('arquivo idêntico ao base: aprovado, sem achados nem mudanças de cor', () => {
  const res = diffDesign(baseDoc(), baseDoc());
  assert.equal(res.status, 'APPROVED');
  assert.deepEqual(res.findings, []);
  assert.deepEqual(res.colorChanges, []);
});

test('re-skin legítimo: fills, texto, fundo, variable de cor e style paint mudam e passa', () => {
  const head = mutate((d) => {
    d.nodes[2].fills = solid(0.02, 0.05, 0.12);
    d.nodes[3].fills = solid(0.9, 0.95, 1);
    d.nodes[3].style.fills = solid(0.9, 0.95, 1);
    d.nodes[4].fills = solid(0.15, 0.39, 0.92);
    d.nodes[4].strokes = solid(0.1, 0.2, 0.5, 0.5);
    d.nodes[1].background = { r: 0.01, g: 0.02, b: 0.05, a: 1 };
    d.variables.variables[0].values['C:1/dark'].value = { r: 0.15, g: 0.39, b: 0.92, a: 1 };
    d.styles[0].paints = solid(0.15, 0.39, 0.92);
    d.name = 'app — paleta azul';
    d.next_id = 99;
  });
  const res = diffDesign(baseDoc(), head);
  assert.equal(res.status, 'APPROVED', JSON.stringify(res.findings));
  assert.equal(res.stats.blocking, 0);
  const props = res.colorChanges.map((c) => c.property).sort();
  assert.deepEqual(props, ['background', 'fills', 'fills', 'fills', 'paints', 'strokes', 'style.fills', 'variable[C:1/dark]']);
  const cta = res.colorChanges.find((c) => c.nodeId === '4' && c.property === 'fills');
  assert.equal(cta.before, '#008080');
  assert.equal(cta.after, '#2663EB');
  assert.equal(cta.path, 'Home › Screen › CTA');
});

test('ligar a cor de um nó a uma variable de cor existente é cor e passa', () => {
  const res = diffDesign(baseDoc(), mutate((d) => { d.nodes[2].bound = { fill: 'V:1' }; }));
  assert.equal(res.status, 'APPROVED', JSON.stringify(res.findings));
  assert.equal(res.colorChanges[0].property, 'bound');
});

test('ligação de cor para variable não-cor ou inexistente reprova', () => {
  for (const target of ['V:2', 'V:9', { id: 'V:2' }]) {
    const res = diffDesign(baseDoc(), mutate((d) => { d.nodes[4].bound = { stroke: target }; }));
    assert.deepEqual(rules(res), ['design-binding'], JSON.stringify(target));
  }
});

const blocked = [
  ['texto', (d) => { d.nodes[3].characters = '74,2 kg'; }, ['design-text']],
  ['fonte', (d) => { d.nodes[3].style.font_family = 'Big Shoulders'; }, ['design-typography']],
  ['tamanho de fonte', (d) => { d.nodes[3].style.font_size = 54; }, ['design-typography']],
  ['posição', (d) => { d.nodes[4].transform = [1, 0, 0, 1, 16, 80]; }, ['design-geometry']],
  ['tamanho', (d) => { d.nodes[2].height = 812; }, ['design-geometry']],
  ['layout', (d) => { d.nodes[2].layout.gap = 12; }, ['design-geometry']],
  ['raio', (d) => { d.nodes[4].corners = { radii: [24, 24, 24, 24] }; }, ['design-geometry']],
  ['ordem dos filhos', (d) => { d.nodes[2].children = [4, 3, 5]; }, ['design-structure']],
  ['troca de pai', (d) => { d.nodes[4].parent = 1; }, ['design-structure']],
  ['nó novo', (d) => { d.nodes[6] = { id: 6, name: 'Badge', type: 'frame', parent: 2 }; d.nodes[2].children = [3, 4, 5, 6]; }, ['design-node-added', 'design-structure']],
  ['nó removido', (d) => { delete d.nodes[5]; d.nodes[2].children = [3, 4]; }, ['design-node-removed', 'design-structure']],
  ['imagem trocada', (d) => { d.nodes[5].fills = [{ type: 'image', hash: 'img-outra', scale_mode: 'fill' }]; }, ['design-image']],
  ['imagem adicionada como fill', (d) => { d.nodes[4].fills = [...d.nodes[4].fills, { type: 'image', hash: 'img-avatar' }]; }, ['design-image']],
  ['variable não-cor', (d) => { d.variables.variables[1].values['C:1/dark'].value = 24; }, ['design-variables']],
  ['variable nova', (d) => { d.variables.variables.push({ id: 'V:3', name: 'x', collection: 'C:1', resolvedType: 'color', values: {} }); }, ['design-variables']],
  ['modo novo', (d) => { d.variables.collections[0].modes.push({ id: 'C:1/light', name: 'Light' }); }, ['design-variables']],
  ['style de texto', (d) => { d.styles[1].font_size = 22; }, ['design-styles']],
  ['style removido', (d) => { d.styles.pop(); }, ['design-styles']],
  ['ligação a variable não-cor', (d) => { d.nodes[2].bound = { gap: 'V:2' }; }, ['design-binding']],
  ['página nova', (d) => { d.pages.push(7); }, ['design-pages']],
  ['fontes do documento', (d) => { d.fonts.push('Big Shoulders'); }, ['design-typography']],
  ['propriedade desconhecida (fail-closed)', (d) => { d.nodes[4].effects = [{ type: 'shadow' }]; }, ['design-property']],
];

for (const [label, fn, expected] of blocked) {
  test(`bloqueia mudança fora de cor: ${label}`, () => {
    const res = diffDesign(baseDoc(), mutate(fn));
    assert.equal(res.status, 'NEEDS_CHANGES');
    assert.deepEqual(rules(res), expected);
  });
}

test('renomear nó ou variable é aviso, não bloqueio', () => {
  const res = diffDesign(baseDoc(), mutate((d) => { d.nodes[4].name = 'Botão pesar'; d.variables.variables[0].name = 'accent'; }));
  assert.equal(res.status, 'APPROVED');
  assert.deepEqual(res.findings.map((f) => `${f.severity}:${f.ruleId}`).sort(), ['warning:design-node-renamed', 'warning:design-variable-renamed']);
});

test('arquivo achatado (print colado no lugar da árvore) reprova e é sinalizado como refeito', () => {
  const flat = {
    format: 'figcraft',
    version: 1,
    name: 'v1 nova paleta',
    pages: [1],
    imageIndex: [{ hash: 'print', width: 1600, height: 928 }],
    nodes: {
      1: { id: 1, name: 'Page 1', type: 'page', children: [2] },
      2: { id: 2, name: '4 modos', type: 'rectangle', parent: 1, width: 1600, height: 928, fills: [{ type: 'image', hash: 'print' }] },
    },
  };
  const res = diffDesign(baseDoc(), flat);
  assert.equal(res.status, 'NEEDS_CHANGES');
  assert.equal(res.stats.rebuilt, true);
  assert.ok(rules(res).includes('design-node-removed'));
  assert.ok(rules(res).includes('design-image'));
  assert.match(renderDesignDiffReport(res), /refeita do zero/);
});

test('modo desconhecido lança erro', () => {
  assert.throws(() => diffDesign(baseDoc(), baseDoc(), { mode: 'redesign' }), /modo desconhecido/);
});

test('relatório lista bloqueios por regra, limita grupos grandes e mostra cores', () => {
  const head = mutate((d) => {
    d.nodes[3].characters = 'a|b';
    d.nodes[4].fills = solid(1, 0, 0);
  });
  const md = renderDesignDiffReport(diffDesign(baseDoc(), head), { base: 'v1.figcraft', head: 'v1-azul.figcraft' });
  assert.match(md, /🔴 Reprovado/);
  assert.match(md, /`design-text` — Texto alterado \(1\)/);
  assert.match(md, /a\\\|b/, 'pipes escapados na tabela');
  assert.match(md, /\| `fills` \| #008080 \| #FF0000 \|/);

  const many = mutate((d) => {
    for (let i = 10; i < 50; i += 1) d.nodes[i] = { id: i, name: `n${i}`, type: 'frame', parent: 2 };
  });
  assert.match(renderDesignDiffReport(diffDesign(baseDoc(), many)), /mais 15 ocorrência\(s\) omitida\(s\)/);
});

// --- leitura de .figcraft (zip) sem dependências ---

const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };
const u64 = (n) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const buildZip = (files, { deflate = true, zip64 = false } = {}) => {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const raw = Buffer.from(content);
    const data = deflate ? deflateRawSync(raw) : raw;
    const nameBuf = Buffer.from(name);
    const method = deflate ? 8 : 0;
    const size32 = (n) => (zip64 ? 0xffffffff : n);
    const crc = crc32(raw);
    const local = Buffer.concat([u32(0x04034b50), u16(45), u16(0), u16(method), u32(0), u32(crc), u32(size32(data.length)), u32(size32(raw.length)), u16(nameBuf.length), u16(0), nameBuf, data]);
    const extra = zip64 ? Buffer.concat([u16(0x0001), u16(24), u64(raw.length), u64(data.length), u64(offset)]) : Buffer.alloc(0);
    centrals.push(Buffer.concat([
      u32(0x02014b50), u16(45), u16(45), u16(0), u16(method), u32(0), u32(crc),
      u32(size32(data.length)), u32(size32(raw.length)), u16(nameBuf.length), u16(extra.length), u16(0), u16(0), u16(0), u32(0),
      u32(zip64 ? 0xffffffff : offset), nameBuf, extra,
    ]));
    locals.push(local);
    offset += local.length;
  }
  const central = Buffer.concat(centrals);
  const count = centrals.length;
  if (!zip64) {
    return Buffer.concat([...locals, central, u32(0x06054b50), u16(0), u16(0), u16(count), u16(count), u32(central.length), u32(offset), u16(0)]);
  }
  const eocd64At = offset + central.length;
  const eocd64 = Buffer.concat([u32(0x06064b50), u64(44), u16(45), u16(45), u32(0), u32(0), u64(count), u64(count), u64(central.length), u64(offset)]);
  const locator = Buffer.concat([u32(0x07064b50), u32(0), u64(eocd64At), u32(1)]);
  const eocd = Buffer.concat([u32(0x06054b50), u16(0), u16(0), u16(0xffff), u16(0xffff), u32(0xffffffff), u32(0xffffffff), u16(0)]);
  return Buffer.concat([...locals, central, eocd64, locator, eocd]);
};

const docJson = JSON.stringify(baseDoc());

for (const [label, opts] of [['deflate', {}], ['stored', { deflate: false }], ['zip64', { zip64: true }]]) {
  test(`lê document.json de um .figcraft (${label})`, () => {
    const zip = buildZip({ 'images/abc': 'PNG', 'document.json': docJson }, opts);
    assert.equal(readZipEntry(zip, 'document.json').toString(), docJson);
    assert.equal(readZipEntry(zip, 'nao-existe'), null);
    assert.deepEqual(Object.keys(parseDesignDocument(zip).nodes), ['1', '2', '3', '4', '5']);
  });
}

test('entradas inválidas geram DesignInputError com mensagem clara', () => {
  assert.throws(() => parseDesignDocument(buildZip({ 'outro.json': '{}' })), (e) => e instanceof DesignInputError && /sem document.json/.test(e.message));
  assert.throws(() => parseDesignDocument(Buffer.from('{ não é json')), (e) => e instanceof DesignInputError && /JSON inválido/.test(e.message));
  assert.throws(() => parseDesignDocument(Buffer.from('{"nodes":[]}')), (e) => e instanceof DesignInputError && /fora do formato/.test(e.message));
  assert.throws(() => parseDesignDocument(Buffer.from([0x50, 0x4b, 0x03, 0x04, 0, 0])), (e) => e instanceof DesignInputError && /diretório central/.test(e.message));
});

// --- CLI: códigos de saída 0 / 1 / 2 ---

const runCli = (args, cwd) => {
  try {
    return { code: 0, out: execFileSync('node', [CLI, 'design-diff', ...args], { cwd, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'] }) };
  } catch (err) {
    return { code: err.status, out: `${err.stdout}${err.stderr}` };
  }
};

test('CLI design-diff: 0 para re-skin, 1 para mudança de layout, 2 para entrada inválida', () => {
  const dir = mkdtempSync(join(tmpdir(), 'design-diff-'));
  try {
    writeFileSync(join(dir, 'base.figcraft'), buildZip({ 'document.json': docJson }));
    writeFileSync(join(dir, 'azul.json'), JSON.stringify(mutate((d) => { d.nodes[4].fills = solid(0.15, 0.39, 0.92); })));
    writeFileSync(join(dir, 'layout.json'), JSON.stringify(mutate((d) => { d.nodes[4].transform = [1, 0, 0, 1, 16, 80]; })));

    const ok = runCli(['--base', 'base.figcraft', '--head', 'azul.json'], dir);
    assert.equal(ok.code, 0, ok.out);
    assert.match(readFileSync(join(dir, 'DESIGN_DIFF_REPORT.md'), 'utf-8'), /🟢 Aprovado/);

    const bad = runCli(['--base', 'base.figcraft', '--head', 'layout.json', '--json', '--output', 'r.md'], dir);
    assert.equal(bad.code, 1);
    const parsed = JSON.parse(bad.out);
    assert.equal(parsed.status, 'NEEDS_CHANGES');
    assert.equal(parsed.findings[0].ruleId, 'design-geometry');
    assert.match(readFileSync(join(dir, 'r.md'), 'utf-8'), /design-geometry/);

    assert.equal(runCli(['--base', 'base.figcraft'], dir).code, 2);
    assert.equal(runCli(['--base', 'base.figcraft', '--head', 'nao-existe.figcraft'], dir).code, 2);
    assert.equal(runCli(['--base', 'base.figcraft', '--head', 'azul.json', '--mode', 'redesign'], dir).code, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// --- regressões da revisão independente do PR #41 ---

const paintBypasses = [
  ['paint de vídeo', [{ type: 'video', video: 'abc' }]],
  ['paint de padrão', [{ type: 'pattern', source: 99 }]],
  ['solid com imagem embutida', [{ type: 'solid', color: { r: 0, g: 0, b: 0, a: 1 }, image: 'deadbeef' }]],
  ['imagem sem type', [{ image: 'deadbeef', scale_mode: 'fill' }]],
  ['fills que não é lista', 'image:deadbeef'],
];

for (const [label, fills] of paintBypasses) {
  test(`F1 fail-closed: ${label} não passa como cor`, () => {
    const res = diffDesign(baseDoc(), mutate((d) => { d.nodes[4].fills = fills; }));
    assert.equal(res.status, 'NEEDS_CHANGES', label);
  });
}

test('F1: o mesmo bypass em style.fills e em paints de style também reprova', () => {
  assert.equal(diffDesign(baseDoc(), mutate((d) => { d.nodes[3].style.fills = [{ type: 'video', video: 'x' }]; })).status, 'NEEDS_CHANGES');
  assert.equal(diffDesign(baseDoc(), mutate((d) => { d.styles[0].paints = [{ type: 'pattern', source: 1 }]; })).status, 'NEEDS_CHANGES');
});

test('F1: gradiente no formato gravado pelo FigCraft continua sendo cor', () => {
  // Formato real de um .figcraft salvo com node.set fills [{type: linearGradient, ...}].
  const gradient = [{
    type: 'gradient',
    kind: 'linear',
    stops: [{ position: 0, color: { r: 1, g: 0, b: 0, a: 1 } }, { position: 1, color: { r: 0, g: 0, b: 1, a: 1 } }],
    from: [0.5, 0],
    to: [0.5, 1],
    width: [-0.5, 0],
    opacity: 1,
    visible: true,
    blend: 'normal',
  }];
  const res = diffDesign(baseDoc(), mutate((d) => { d.nodes[4].fills = gradient; }));
  assert.equal(res.status, 'APPROVED', JSON.stringify(res.findings));
  assert.equal(res.colorChanges[0].after, 'linear gradient');
});

test('F1: tipo de paint fora do FigCraft (ex.: "linear" sem "gradient") reprova por fail-closed', () => {
  const res = diffDesign(baseDoc(), mutate((d) => { d.nodes[4].fills = [{ type: 'linear', stops: [], transform: [1, 0, 0, 1, 0, 0] }]; }));
  assert.deepEqual(rules(res), ['design-property']);
});

test('F2: forma malformada vira DesignInputError (nunca crash nem aprovação)', () => {
  const bad = (fn) => Buffer.from(JSON.stringify(mutate(fn)));
  for (const [label, fn] of [
    ['nó nulo', (d) => { d.nodes[9] = null; }],
    ['nó numérico', (d) => { d.nodes[5] = 6; }],
    ['style nulo', (d) => { d.styles = [null]; }],
    ['styles como objeto', (d) => { d.styles = { a: 1 }; }],
    ['variables nulo', (d) => { d.variables = null; }],
    ['variable sem id', (d) => { d.variables.variables = [{ name: 'x' }]; }],
    ['imageIndex não-lista', (d) => { d.imageIndex = {}; }],
  ]) {
    assert.throws(() => parseDesignDocument(bad(fn)), (e) => e instanceof DesignInputError && /fora do formato/.test(e.message), label);
  }
});

test('F2: zip com deflate corrompido ou extra zip64 truncado vira DesignInputError', () => {
  const zip = buildZip({ 'document.json': docJson });
  const corrupt = Buffer.from(zip);
  for (let i = 60; i < 90; i += 1) corrupt[i] = 0xff;
  assert.throws(() => parseDesignDocument(corrupt), (e) => e instanceof DesignInputError);

  const z64 = buildZip({ 'document.json': docJson }, { zip64: true });
  const cut = Buffer.from(z64);
  const at = cut.indexOf(Buffer.from([0x01, 0x00, 24, 0x00]));
  cut.writeUInt16LE(8, at + 2);
  assert.throws(() => parseDesignDocument(cut), (e) => e instanceof DesignInputError);
});

test('F3: campos extras em variables e ids duplicados reprovam', () => {
  assert.equal(diffDesign(baseDoc(), mutate((d) => { d.variables.extra = { x: 1 }; })).status, 'NEEDS_CHANGES');
  assert.deepEqual(rules(diffDesign(baseDoc(), mutate((d) => { d.styles.unshift({ id: 'S:1', name: 'Brand', type: 'text', font_size: 99 }); }))).includes('design-styles'), true);
  assert.deepEqual(
    rules(diffDesign(baseDoc(), mutate((d) => { d.variables.variables.push({ ...d.variables.variables[1], resolvedType: 'float' }); }))).includes('design-variables'),
    true,
  );
});

test('F5: sem falsos bloqueios para style novo só com cor, opacidade de imagem e descrição de variable', () => {
  const res = diffDesign(baseDoc(), mutate((d) => {
    d.nodes[4].style = { fills: solid(1, 1, 1) };
    d.nodes[5].fills = [{ ...d.nodes[5].fills[0], opacity: 0.5 }];
    d.variables.variables[0].description = 'cor da marca';
  }));
  assert.equal(res.status, 'APPROVED', JSON.stringify(res.findings));
});

test('F6: bytes de imagem trocados no zip reprovam mesmo com document.json igual', () => {
  const base = parseDesignDocument(buildZip({ 'document.json': docJson, 'images/img-avatar': 'PNG-ORIGINAL' }));
  const same = parseDesignDocument(buildZip({ 'document.json': docJson, 'images/img-avatar': 'PNG-ORIGINAL' }));
  const swapped = parseDesignDocument(buildZip({ 'document.json': docJson, 'images/img-avatar': 'PNG-TROCADO!' }));
  assert.equal(diffDesign(base, same).status, 'APPROVED');
  assert.equal(diffDesign(base, same).stats.assetsChecked, true);
  const res = diffDesign(base, swapped);
  assert.equal(res.status, 'NEEDS_CHANGES');
  assert.equal(res.findings[0].message, 'bytes da imagem alterados');
  assert.equal(diffDesign(baseDoc(), baseDoc()).stats.assetsChecked, false, 'JSON puro não tem bytes de imagem para comparar');
});

test('F7: crases e \\r não quebram o Markdown do relatório', () => {
  const head = mutate((d) => { d.nodes[3].characters = 'a`b\r\nc'; });
  const md = renderDesignDiffReport(diffDesign(baseDoc(), head), { base: 'dir`x/base.figcraft', head: 'h.json' });
  assert.match(md, /\*\*Base:\*\* `dir'x\/base\.figcraft`/);
  assert.doesNotMatch(md, /\r/);
  assert.match(md, /a'b c/);
});

test('F2/F4 CLI: entrada malformada e relatório sem destino saem com 2', () => {
  const dir = mkdtempSync(join(tmpdir(), 'design-diff-'));
  try {
    writeFileSync(join(dir, 'base.json'), docJson);
    writeFileSync(join(dir, 'nulo.json'), JSON.stringify(mutate((d) => { d.variables = null; })));
    const malformed = runCli(['--base', 'base.json', '--head', 'nulo.json'], dir);
    assert.equal(malformed.code, 2, malformed.out);
    assert.doesNotMatch(malformed.out, /Erro inesperado/);
    const unwritable = runCli(['--base', 'base.json', '--head', 'base.json', '--output', join(dir, 'nao', 'existe', 'r.md')], dir);
    assert.equal(unwritable.code, 2, unwritable.out);
    assert.match(unwritable.out, /não foi possível gravar o relatório/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// --- segunda rodada da revisão independente (HEAD 504f899) ---

test('ocultar imagem (visible false ou opacity 0) reprova; opacidade parcial passa e aparece no relatório', () => {
  for (const change of [{ visible: false }, { opacity: 0 }]) {
    const res = diffDesign(baseDoc(), mutate((d) => { d.nodes[5].fills = [{ ...d.nodes[5].fills[0], ...change }]; }));
    assert.deepEqual(rules(res), ['design-image'], JSON.stringify(change));
    assert.match(res.findings[0].message, /imagem ocultada/);
  }
  const partial = diffDesign(baseDoc(), mutate((d) => { d.nodes[5].fills = [{ ...d.nodes[5].fills[0], opacity: 0.5 }]; }));
  assert.equal(partial.status, 'APPROVED');
  assert.equal(partial.colorChanges[0].before, 'imagem');
  assert.equal(partial.colorChanges[0].after, 'imagem (opacidade 0.5)');
});

test('bound, style e prototype que não são objeto viram DesignInputError', () => {
  for (const key of ['bound', 'style', 'prototype']) {
    const doc = mutate((d) => { d.nodes[4][key] = 6; });
    assert.throws(() => parseDesignDocument(Buffer.from(JSON.stringify(doc))), (e) => e instanceof DesignInputError && new RegExp(`"${key}" do nó "4"`).test(e.message), key);
  }
});

test('trocar qual imagem está oculta ou reexibir uma imagem oculta reprova', () => {
  const img = (hash, extra = {}) => ({ type: 'image', hash, scale_mode: 'fill', ...extra });
  const base = mutate((d) => { d.nodes[5].fills = [img('img-avatar', { visible: false }), img('img-avatar')]; });
  const swapped = mutate((d) => { d.nodes[5].fills = [img('img-avatar'), img('img-avatar', { visible: false })]; });
  const shown = mutate((d) => { d.nodes[5].fills = [img('img-avatar'), img('img-avatar')]; });
  assert.deepEqual(rules(diffDesign(base, swapped)), ['design-image']);
  const res = diffDesign(base, shown);
  assert.deepEqual(rules(res), ['design-image']);
  assert.match(res.findings[0].message, /reexibida/);
});
