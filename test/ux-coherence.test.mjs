import assert from 'node:assert/strict';
import test from 'node:test';
import { loadProfile, parseConfig, rulesForFile } from '../src/review/config.mjs';
import { checkFile, isUiKitFile } from '../src/review/rules.mjs';

const RULES = { 'ux.blockArbitraryValues': true, 'ux.requireUiPrimitives': true };
const RULES_NESTED = { blockArbitraryValues: true, requireUiPrimitives: true };

const check = (content, file = 'src/A.tsx', rules = RULES, addedLines = new Set(content.split('\n').map((_, i) => i + 1))) =>
  checkFile({ file, content, rules, source: 'agent.config.json', addedLines });
const ids = (...args) => check(...args).map((d) => `${d.ruleId}:${d.line}`);

test('valores arbitrários: acusa espaçamento, raio e tipografia em classes Tailwind', () => {
  assert.deepEqual(ids('<p className="text-[11px] p-[13px]">x</p>'), ['ux-no-arbitrary-values:1']);
  assert.equal(check('<p className="text-[11px] p-[13px]">x</p>').length, 1, 'mesma linha e descrição deduplicam');
  assert.deepEqual(ids('<p className="md:rounded-[10px]">a</p>\n<p className="tracking-[0.12em]">b</p>\n<p className="-mt-[3px]">c</p>'), [
    'ux-no-arbitrary-values:1',
    'ux-no-arbitrary-values:2',
    'ux-no-arbitrary-values:3',
  ]);
});

test('valores arbitrários: safe-area, variáveis, cores e utilitários da escala passam', () => {
  const ok = [
    '<nav className="pb-[env(safe-area-inset-bottom)]" />',
    '<nav className="pb-[calc(4.5rem_+_env(safe-area-inset-bottom))]" />',
    '<p className="p-[var(--space-3)] text-[length:var(--fs)]">x</p>',
    '<p className="text-[#333]">x</p>',
    '<p className="rounded-[50%] min-w-[18px] w-[372px]">x</p>',
    '<p className="p-4 text-sm rounded-xl gap-1.5">x</p>',
    '// text-[11px] só no comentário',
  ];
  for (const line of ok) assert.deepEqual(ids(line), [], line);
});

test('valores arbitrários: CSS acusa valor cru e permite token, var() e zero', () => {
  const css = [
    ':root { --space-3: 12px; --fs-micro: 0.6875rem; }',
    '.a { padding: 13px; }',
    '.b { margin: 0; gap: var(--space-3); font-size: 1rem; }',
    '.c { border-top-left-radius: calc(var(--r) * 2); }',
    '/* padding: 7px */',
  ].join('\n');
  assert.deepEqual(ids(css, 'src/index.css'), ['ux-no-arbitrary-values:2', 'ux-no-arbitrary-values:3']);
});

test('valores arbitrários: style inline acusa número/comprimento e ignora zero e variáveis', () => {
  assert.deepEqual(ids('<div style={{ padding: 16, color: x }} />'), ['ux-no-arbitrary-values:1']);
  assert.deepEqual(ids("<div style={{ fontSize: '0.875rem' }} />"), ['ux-no-arbitrary-values:1']);
  assert.deepEqual(ids("<div style={{ margin: 0, padding: 'var(--s)', gap: theme.space(2) }} />"), []);
  assert.deepEqual(ids('const cfg = { padding: 16 };'), [], 'objeto fora de style={{}} não é estilo');
});

test('primitivas: overlay `fixed inset-0` e `<dialog>` fora do kit são acusados', () => {
  assert.deepEqual(ids('<div className="fixed inset-0 z-50 bg-scrim/60" />', 'src/components/UserModal.tsx'), ['ux-reuse-ui-primitives:1']);
  assert.deepEqual(ids('<div className="inset-0 fixed" />'), ['ux-reuse-ui-primitives:1']);
  assert.deepEqual(ids('<dialog open>x</dialog>', 'src/components/AppUpdatesModal/AppUpdatesModal.tsx'), ['ux-reuse-ui-primitives:1']);
  assert.deepEqual(ids('<div className="fixed bottom-0 inset-x-0" />'), [], 'barra fixa não é overlay');
});

test('primitivas: `<button>` cru só é acusado quando o arquivo já importa `Button`', () => {
  const withImport = "import { Button } from '../ui/Button';\n<button onClick={go}>Salvar</button>";
  assert.deepEqual(ids(withImport), ['ux-reuse-ui-primitives:2']);
  assert.deepEqual(ids("import Button from './Button';\n<button>a</button>"), ['ux-reuse-ui-primitives:2']);
  assert.deepEqual(ids('<button className="btn btn-primary">Salvar</button>'), [], 'daisyUI sem componente Button');
  assert.deepEqual(ids("import { IconButton } from './x';\n<button>a</button>"), [], 'IconButton não é Button');
});

test('primitivas: o próprio kit é isento; nomes compostos (UserModal) não', () => {
  for (const f of ['src/ui/Sheet.tsx', 'src/components/ui/dialog.tsx', 'src/design-system/Card.vue', 'src/components/Modal/Modal.tsx', 'src/components/Drawer/index.tsx', 'src/Button.jsx']) {
    assert.equal(isUiKitFile(f), true, f);
    assert.deepEqual(ids('<div className="fixed inset-0" />\n<dialog />', f), [], f);
  }
  for (const f of ['src/components/UserModal.tsx', 'src/features/x/ModalHeader.tsx', 'src/build/Thing.tsx']) assert.equal(isUiKitFile(f), false, f);
});

test('primitivas: override por caminho isenta um kit em pasta própria', () => {
  const config = parseConfig(
    JSON.stringify({ rules: { ux: RULES_NESTED }, overrides: [{ paths: ['src/kit/**'], rules: { ux: { requireUiPrimitives: false } } }] })
  );
  assert.equal(rulesForFile(config, 'src/kit/Overlay2.tsx')['ux.requireUiPrimitives'], false);
  assert.deepEqual(ids('<div className="fixed inset-0" />', 'src/kit/Overlay2.tsx', rulesForFile(config, 'src/kit/Overlay2.tsx')), []);
  assert.deepEqual(ids('<div className="fixed inset-0" />', 'src/pages/Home.tsx', rulesForFile(config, 'src/pages/Home.tsx')), ['ux-reuse-ui-primitives:1']);
});

test('catraca: só linhas adicionadas contam, legado não reprova', () => {
  const content = '<p className="text-[11px]">velho</p>\n<p className="text-[10px]">novo</p>';
  assert.deepEqual(ids(content, 'src/A.tsx', RULES, new Set([2])), ['ux-no-arbitrary-values:2']);
});

test('config e perfil: chaves aceitas, valor inválido rejeitado, kraken liga as duas', () => {
  assert.throws(() => parseConfig(JSON.stringify({ rules: { ux: { blockArbitraryValues: 'sim' } } })), /aceita true ou false/);
  const kraken = loadProfile('kraken');
  assert.equal(kraken.rules['ux.blockArbitraryValues'], true);
  assert.equal(kraken.rules['ux.requireUiPrimitives'], true);
  assert.deepEqual(ids('<p className="text-[11px]">x</p>', 'src/A.tsx', {}), [], 'desligada por padrão sem config');
});

