export const MAX_GUIDE_CALLOUTS = 6;
export const CALLOUT_BADGE_SIZE = 28;
export const GLOBAL_LANDMARKS = new Set(['banner', 'navigation', 'contentinfo', 'header', 'nav', 'footer']);

const BADGE_MARGIN = 6;
const EDGE_PAD = 6;
const BADGE_PAD = 4;

export const looksTechnical = (text) => {
  if (!text) return true;
  const trimmed = text.trim();
  if (trimmed.length < 2 || trimmed.length > 80) return true;
  if (/^[#.[][\w-]+/.test(trimmed)) return true;
  if (/^(div|span|button|input|a|nav|header|footer|section|main)(\.|#|\[)/i.test(trimmed)) return true;
  if (/https?:\/\//i.test(trimmed)) return true;
  return false;
};

export const cleanHumanLabel = (text) => {
  if (typeof text !== 'string') return null;
  const normalized = text.replace(/\s+/g, ' ').trim();
  return looksTechnical(normalized) ? null : normalized;
};

/**
 * Seleciona os controles principais da tela para destacar no guia visual,
 * preservando a mesma ordem entre a imagem anotada e o passo a passo em Markdown.
 */
export const selectCalloutControls = (
  controlMap,
  { max = MAX_GUIDE_CALLOUTS, globalNavKeys = null, skipGlobalLandmarks = false, requireBbox = false } = {}
) => {
  const candidates = [];
  const seen = new Set();

  for (const ctrl of controlMap ?? []) {
    if (ctrl.disabled) continue;
    if (ctrl.role === 'input' && !['submit', 'button', 'reset'].includes(ctrl.type)) continue;
    const label = cleanHumanLabel(ctrl.visibleText || ctrl.accessibleName);
    if (!label) continue;
    const isGlobal = GLOBAL_LANDMARKS.has(ctrl.region?.landmark);
    if (skipGlobalLandmarks && isGlobal) continue;
    if (globalNavKeys && isGlobal && globalNavKeys.has(label.toLowerCase())) continue;
    if (requireBbox && (!ctrl.bbox || ctrl.bbox.w <= 0 || ctrl.bbox.h <= 0)) continue;

    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const priority = (isGlobal ? 2 : 0) + (ctrl.aboveFold === false ? 1 : 0);
    candidates.push({
      label,
      bbox: ctrl.bbox ?? null,
      role: ctrl.role ?? 'button',
      priority,
      order: candidates.length,
    });
  }

  candidates.sort((a, b) => a.priority - b.priority || a.order - b.order);
  return candidates.slice(0, max).map(({ label, bbox, role }, index) => ({
    number: index + 1,
    label,
    bbox,
    role,
  }));
};

const rectsOverlap = (a, b, pad = 0) =>
  a.x < b.x + b.w + pad &&
  a.x + a.w + pad > b.x &&
  a.y < b.y + b.h + pad &&
  a.y + a.h + pad > b.y;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * Calcula posições anti-colisão para os badges numerados sem cobrir o rótulo do controle
 * nem vazar dos limites da viewport/página.
 */
export const computeCalloutLayout = (controls, viewport, scrollHeight = null) => {
  const pageWidth = Math.max(1, viewport?.width ?? 1440);
  const pageHeight = Math.max(1, scrollHeight ?? viewport?.height ?? 900, viewport?.height ?? 900);
  const maxX = Math.max(EDGE_PAD, pageWidth - CALLOUT_BADGE_SIZE - EDGE_PAD);
  const maxY = Math.max(EDGE_PAD, pageHeight - CALLOUT_BADGE_SIZE - EDGE_PAD);

  const valid = (controls ?? []).filter((c) => c.bbox && c.bbox.w > 0 && c.bbox.h > 0);
  const targetRects = valid.map((c) => ({ x: c.bbox.x, y: c.bbox.y, w: c.bbox.w, h: c.bbox.h }));
  const placedBadges = [];

  return valid.map((ctrl, idx) => {
    const { x, y, w, h } = ctrl.bbox;
    const cx = ctrl.bbox.cx ?? Math.round(x + w / 2);
    const cy = ctrl.bbox.cy ?? Math.round(y + h / 2);

    const rawCandidates = [
      { x: x - CALLOUT_BADGE_SIZE / 2, y: y - CALLOUT_BADGE_SIZE - BADGE_MARGIN },
      { x: x + w - CALLOUT_BADGE_SIZE / 2, y: y - CALLOUT_BADGE_SIZE - BADGE_MARGIN },
      { x: x - CALLOUT_BADGE_SIZE - BADGE_MARGIN, y: cy - CALLOUT_BADGE_SIZE / 2 },
      { x: x + w + BADGE_MARGIN, y: cy - CALLOUT_BADGE_SIZE / 2 },
      { x: x - CALLOUT_BADGE_SIZE / 2, y: y + h + BADGE_MARGIN },
      { x: x + w - CALLOUT_BADGE_SIZE / 2, y: y + h + BADGE_MARGIN },
      { x: x - 4, y: y - 4 },
    ];

    let best = null;
    let bestScore = Infinity;

    for (let i = 0; i < rawCandidates.length; i++) {
      const candidate = {
        x: Math.round(clamp(rawCandidates[i].x, EDGE_PAD, maxX)),
        y: Math.round(clamp(rawCandidates[i].y, EDGE_PAD, maxY)),
        w: CALLOUT_BADGE_SIZE,
        h: CALLOUT_BADGE_SIZE,
      };
      const badgeCollisions = placedBadges.filter((b) => rectsOverlap(candidate, b, BADGE_PAD)).length;
      const targetCollisions = targetRects.filter((t) => rectsOverlap(candidate, t, 2)).length;
      const score = badgeCollisions * 1000 + targetCollisions * 10 + i;
      if (score < bestScore) {
        bestScore = score;
        best = candidate;
      }
    }

    placedBadges.push(best);
    return {
      number: ctrl.number ?? idx + 1,
      label: ctrl.label,
      target: { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) },
      badge: best,
    };
  });
};

/** Executado no Chromium antes da captura anotada do guia. */
export const injectCalloutOverlay = (layout) => {
  const OVERLAY_ID = '__ux_guide_callout_overlay__';
  document.getElementById(OVERLAY_ID)?.remove();
  if (!Array.isArray(layout) || layout.length === 0) return;

  const docHeight = Math.max(
    document.documentElement?.scrollHeight ?? 0,
    document.body?.scrollHeight ?? 0,
    window.innerHeight ?? 0
  );

  const root = document.createElement('div');
  root.id = OVERLAY_ID;
  root.setAttribute('aria-hidden', 'true');
  root.style.cssText = [
    'position:absolute',
    'top:0',
    'left:0',
    'width:100%',
    `height:${docHeight}px`,
    'pointer-events:none',
    'z-index:2147483647',
    'overflow:visible',
  ].join(';');

  for (const item of layout) {
    const ring = document.createElement('div');
    ring.style.cssText = [
      'position:absolute',
      `left:${item.target.x - 2}px`,
      `top:${item.target.y - 2}px`,
      `width:${item.target.w + 4}px`,
      `height:${item.target.h + 4}px`,
      'border:2.5px solid #e11d48',
      'border-radius:6px',
      'box-shadow:0 0 0 2px #ffffff, 0 2px 8px rgba(0,0,0,0.35)',
      'box-sizing:border-box',
    ].join(';');
    root.appendChild(ring);

    const badge = document.createElement('div');
    badge.textContent = String(item.number);
    badge.style.cssText = [
      'position:absolute',
      `left:${item.badge.x}px`,
      `top:${item.badge.y}px`,
      `width:${item.badge.w}px`,
      `height:${item.badge.h}px`,
      'border-radius:9999px',
      'background:#e11d48',
      'color:#ffffff',
      'border:2px solid #ffffff',
      'box-shadow:0 2px 6px rgba(0,0,0,0.4)',
      'font:700 13px/1 system-ui,-apple-system,sans-serif',
      'display:flex',
      'align-items:center',
      'justify-content:center',
      'box-sizing:border-box',
    ].join(';');
    root.appendChild(badge);
  }

  (document.documentElement || document.body).appendChild(root);
};

/** Remove o overlay temporário após capturar o screenshot anotado. */
export const removeCalloutOverlay = () => {
  document.getElementById('__ux_guide_callout_overlay__')?.remove();
};
