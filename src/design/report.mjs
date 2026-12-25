import { statusLabel } from '../review/report.mjs';

const PER_GROUP = 25;
const MAX_COLORS = 200;

// Crases viram apóstrofo para não abrir/fechar code spans; quebras de linha e pipes não quebram a tabela.
const cell = (value) => String(value ?? '').replace(/`/g, "'").replace(/\|/g, '\\|').replace(/\r?\n|\r/g, ' ');
const code = (value) => `\`${cell(value)}\``;

const groupBy = (items, key) => {
  const groups = new Map();
  for (const item of items) {
    const k = item[key];
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(item);
  }
  return groups;
};

const where = (f) => cell(f.path || f.property || '—') + (f.nodeId ? ` (${code(`#${f.nodeId}`)})` : '');

const renderGroups = (findings) => {
  const lines = [];
  for (const [ruleId, items] of groupBy(findings, 'ruleId')) {
    lines.push(`### ${code(ruleId)} — ${items[0].title} (${items.length})`, '', '| Onde | Detalhe |', '| :--- | :--- |');
    for (const f of items.slice(0, PER_GROUP)) lines.push(`| ${where(f)} | ${cell(f.message)} |`);
    if (items.length > PER_GROUP) lines.push(`| … | mais ${items.length - PER_GROUP} ocorrência(s) omitida(s); use \`--json\` para a lista completa |`);
    lines.push('');
  }
  return lines;
};

/** Monta o relatório Markdown do `design-diff`. */
export const renderDesignDiffReport = (result, { base, head } = {}) => {
  const blocking = result.findings.filter((f) => f.severity === 'blocking');
  const warnings = result.findings.filter((f) => f.severity === 'warning');
  const s = result.stats;
  const lines = [
    '# Design Diff — Gate de Re-skin',
    '',
    `**Status:** ${statusLabel(result.status)}`,
    `**Modo:** \`${result.mode}\` (só mudanças de cor são permitidas)`,
  ];
  if (base) lines.push(`**Base:** ${code(base)}`);
  if (head) lines.push(`**Head:** ${code(head)}`);
  lines.push(
    '',
    '| Nós (base → head) | Bloqueios | Avisos | Mudanças de cor |',
    '| :---: | :---: | :---: | :---: |',
    `| ${s.baseNodes} → ${s.headNodes} | ${s.blocking} | ${s.warnings} | ${s.colorChanges} |`,
    '',
  );
  if (s.assetsChecked === false) {
    lines.push('> ℹ️ Bytes das imagens não comparados: base e head precisam ser arquivos `.figcraft` (zip) para isso.', '');
  }
  if (s.rebuilt) {
    lines.push('> ⚠️ Mais da metade dos nós do base não existe no head: a tela foi refeita do zero (ou substituída por uma imagem). Um re-skin precisa partir de uma cópia do arquivo base, trocando só as cores.', '');
  }

  lines.push('## 🔴 Bloqueios', '');
  if (blocking.length === 0) lines.push('Nenhum. A diferença entre base e head é exclusivamente de cor.', '');
  else lines.push(...renderGroups(blocking));

  if (warnings.length > 0) lines.push('## 🟡 Avisos (não bloqueiam)', '', ...renderGroups(warnings));

  lines.push('## 🎨 Mudanças de cor (permitidas)', '');
  if (result.colorChanges.length === 0) lines.push('Nenhuma mudança de cor detectada.', '');
  else {
    lines.push('| Onde | Propriedade | Antes | Depois |', '| :--- | :--- | :--- | :--- |');
    for (const c of result.colorChanges.slice(0, MAX_COLORS)) {
      lines.push(`| ${where(c)} | ${code(c.property)} | ${cell(c.before)} | ${cell(c.after)} |`);
    }
    if (result.colorChanges.length > MAX_COLORS) lines.push(`| … | | | mais ${result.colorChanges.length - MAX_COLORS} mudança(s) omitida(s) |`);
    lines.push('');
  }
  return `${lines.join('\n')}\n`;
};
