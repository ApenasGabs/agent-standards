const STATUS = {
  APPROVED: '🟢 Sem bloqueios renderizados',
  NEEDS_CONFIRMATION: '🟡 Ressalvas para o revisor de UX',
  NEEDS_CHANGES: '🔴 Bloqueios renderizados',
};

const ICON = { hard: '🔴', medium: '🟡', info: 'ℹ️' };

const where = (m) => `${m.route} · ${m.theme} · ${m.viewport.width}×${m.viewport.height}`;

/** Junta o mesmo problema visto em várias combinações (rota × tema × viewport). */
export const groupFindings = (matrix) => {
  const groups = new Map();
  for (const m of matrix) {
    for (const f of m.findings) {
      if (f.severity === 'info') continue;
      const key = `${f.ruleId}|${f.selector ?? ''}|${f.description}`;
      const group = groups.get(key) ?? { ...f, where: [] };
      const loc = where(m);
      if (!group.where.includes(loc)) group.where.push(loc);
      groups.set(key, group);
    }
  }
  return [...groups.values()].sort((a, b) => (a.severity === b.severity ? b.where.length - a.where.length : a.severity === 'hard' ? -1 : 1));
};

const renderSignalsSection = (matrix) => {
  const withSignals = matrix.filter((m) => m.signals && (m.signals.controlCount > 0 || m.signals.stickyHeader || m.signals.nestedCardsCount > 0));
  if (withSignals.length === 0) return [];
  const rows = withSignals.map((m) => {
    const s = m.signals;
    const sticky = s.stickyHeader
      ? m.viewport?.height > 0
        ? `${s.stickyHeader.height}px (${Math.round((s.stickyHeader.height / m.viewport.height) * 100)}%)`
        : `${s.stickyHeader.height}px`
      : '—';
    const regions = [...new Set((s.controlMap ?? []).map((c) => c.region?.landmark).filter(Boolean))].join(', ') || '—';
    return `| ${m.route} | ${m.theme} | ${m.viewport.width}×${m.viewport.height} | ${s.controlCount} (${s.aboveFoldControls} na dobra) | ${sticky} | ${s.nestedCardsCount} | ${regions} |`;
  });
  return [
    '',
    '## Sinais de Auditoria (Mapa de Controles)',
    '',
    '| Rota | Tema | Viewport | Controles | Topo Fixo | Nested Cards | Regiões |',
    '|---|---|---|---|---|---|---|',
    ...rows,
    '',
    '> O `controlMap` completo (coordenadas, grupos, rótulos e `inThumbZone`) está em `ux-report.json` para análise de coesão funcional pela skill `ux-auditor`.',
  ];
};

export const renderUxAudit = (r) => {
  const rows = r.matrix.map((m) => {
    const hard = m.findings.filter((f) => f.severity === 'hard').length;
    const medium = m.findings.filter((f) => f.severity === 'medium').length;
    return `| ${m.route} | ${m.theme} | ${m.viewport.width}×${m.viewport.height} | ${hard} | ${medium} | ${m.screenshot ? `[png](${m.screenshot})` : '—'} |`;
  });
  const groups = groupFindings(r.matrix).map(
    (g) => `- ${ICON[g.severity]} **${g.ruleId}**${g.selector ? ` \`${g.selector}\`` : ''}: ${g.description}\n  - Em: ${g.where.join('; ')}`
  );
  return [
    '# 🎨 Auditoria Renderizada de UX',
    '',
    `> **Status**: ${STATUS[r.summary.status]}  `,
    `> **Commit**: ${r.head ?? 'desconhecido'}  `,
    `> **App**: ${r.baseUrl}  `,
    `> **Combinações**: ${r.summary.combinations} · 🔴 ${r.summary.hard} · 🟡 ${r.summary.medium}`,
    '',
    '## Matriz',
    '',
    '| Rota | Tema | Viewport | 🔴 | 🟡 | Screenshot |',
    '|---|---|---|---|---|---|',
    ...rows,
    '',
    '## Achados',
    '',
    groups.length > 0 ? groups.join('\n') : 'Nenhum achado mecânico.',
    ...renderSignalsSection(r.matrix),
    '',
    '> Esta auditoria cobre o que é mensurável. Para gate de PR use `skills/ux-reviewer`;',
    '> para auditoria exploratória de melhorias (coesão funcional, agrupamento, fluxos e estados) use `skills/ux-auditor`.',
    '',
  ].join('\n');
};
