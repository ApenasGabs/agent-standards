/**
 * Coletor executado dentro da página (via page.evaluate). Precisa ser autocontido:
 * o Playwright serializa a função, então nada de referências externas.
 * Só mede e devolve dados crus; a decisão fica em evaluate.mjs.
 */
export const collectPageMetrics = ({ maxTexts = 400, maxControls = 150 } = {}) => {
  const doc = document.documentElement;

  const describe = (el) => {
    const testId = el.getAttribute('data-testid');
    if (testId) return `[data-testid="${testId}"]`;
    if (el.id) return `${el.tagName.toLowerCase()}#${el.id}`;
    const cls = [...el.classList].slice(0, 2).join('.');
    const text = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30);
    return `${el.tagName.toLowerCase()}${cls ? `.${cls}` : ''}${text ? ` ("${text}")` : ''}`;
  };

  const isVisible = (el) => {
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };

  // Elementos que passam da borda direita, do mais largo para o menos.
  const widest = [...document.body.querySelectorAll('*')]
    .filter((el) => getComputedStyle(el).position !== 'fixed')
    .map((el) => ({ el, right: Math.round(el.getBoundingClientRect().right) }))
    .filter(({ right }) => right > window.innerWidth + 1)
    .sort((a, b) => b.right - a.right)
    // Mantém só o elemento mais externo de cada cadeia, que é o culpado acionável.
    .filter(({ el }, _i, all) => !all.some((o) => o.el !== el && o.el.contains(el)))
    .slice(0, 3)
    .map(({ el, right }) => ({ selector: describe(el), right }));

  const interactiveSelector =
    'a[href], button, input:not([type="hidden"]), select, textarea, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="slider"], [role="switch"], [tabindex]:not([tabindex="-1"])';
  const interactive = [...document.querySelectorAll(interactiveSelector)].filter(isVisible);

  const targets = interactive.map((el) => {
    const rect = el.getBoundingClientRect();
    const parentText = (el.parentElement?.textContent || '').trim();
    const ownText = (el.textContent || '').trim();
    // Exceção WCAG 2.5.8: link dentro de frase não precisa de alvo mínimo.
    const inline = el.tagName === 'A' && getComputedStyle(el).display === 'inline' && parentText.length > ownText.length + 10;
    return { selector: describe(el), width: rect.width, height: rect.height, inline };
  });

  const accessibleName = (el) => {
    const aria = el.getAttribute('aria-label');
    if (aria && aria.trim()) return aria.trim();
    const labelledBy = el.getAttribute('aria-labelledby');
    if (labelledBy) {
      const text = labelledBy
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent || '')
        .join(' ')
        .trim();
      if (text) return text;
    }
    if (el.labels && el.labels.length > 0) {
      const text = [...el.labels]
        .map((l) => l.textContent || '')
        .join(' ')
        .trim();
      if (text) return text;
    }
    const title = el.getAttribute('title');
    if (title && title.trim()) return title.trim();
    if (el.tagName === 'INPUT' && ['submit', 'button', 'reset'].includes((el.type || '').toLowerCase()) && el.value) return el.value;
    const imgAlt = [...el.querySelectorAll('img[alt], svg title')]
      .map((n) => n.getAttribute('alt') || n.textContent || '')
      .join(' ')
      .trim();
    if (imgAlt) return imgAlt;
    if (!['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName)) return (el.innerText || el.textContent || '').trim();
    return '';
  };

  const unnamed = interactive
    .filter((el) => !accessibleName(el))
    .map((el) => ({ selector: describe(el), role: el.getAttribute('role') || el.tagName.toLowerCase() }));

  const imagesWithoutAlt = [...document.querySelectorAll('img')]
    .filter((img) => isVisible(img) && !img.hasAttribute('alt'))
    .map((img) => ({ selector: describe(img) }));

  // Converte qualquer cor CSS (oklch, lab, color(), hex, nomes) para sRGB pelo próprio navegador:
  // Tailwind v4/daisyUI 5 entregam oklch() no getComputedStyle, que um parser de rgb() ignoraria.
  const paint = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const toRgba = (value) => {
    if (!paint || !value) return null;
    paint.clearRect(0, 0, 1, 1);
    paint.fillStyle = 'transparent';
    paint.fillStyle = value;
    paint.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = paint.getImageData(0, 0, 1, 1).data;
    return { r, g, b, a: Math.round((a / 255) * 1000) / 1000 };
  };
  const rgbaText = (c) => (c ? `rgba(${c.r}, ${c.g}, ${c.b}, ${c.a})` : null);

  // Fundo efetivo: sobe na árvore até achar cor opaca. Imagem/gradiente no caminho torna a medição incerta.
  const effectiveBackground = (el) => {
    const layers = [];
    for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.backgroundImage && style.backgroundImage !== 'none') return null;
      const layer = toRgba(style.backgroundColor);
      if (layer && layer.a > 0) {
        layers.push(layer);
        if (layer.a >= 1) break;
      }
    }
    let base = { r: 255, g: 255, b: 255 };
    for (const layer of layers.reverse()) {
      base = {
        r: layer.r * layer.a + base.r * (1 - layer.a),
        g: layer.g * layer.a + base.g * (1 - layer.a),
        b: layer.b * layer.a + base.b * (1 - layer.a),
      };
    }
    return `rgb(${Math.round(base.r)}, ${Math.round(base.g)}, ${Math.round(base.b)})`;
  };

  const findRegion = (el) => {
    const landmark = el.closest(
      'header, nav, main, aside, footer, section, [role="banner"], [role="navigation"], [role="main"], [role="complementary"], [role="contentinfo"], [role="dialog"]'
    );
    const landmarkTag = landmark ? landmark.getAttribute('role') || landmark.tagName.toLowerCase() : 'body';
    let position = null;
    for (let node = el; node && node !== document.body; node = node.parentElement) {
      const pos = getComputedStyle(node).position;
      if (pos === 'fixed' || pos === 'sticky') {
        position = pos;
        break;
      }
    }
    return { landmark: landmarkTag, position };
  };

  const getGroupId = (el) => {
    let curr = el.parentElement;
    for (let i = 0; i < 4 && curr && curr !== document.body; i++, curr = curr.parentElement) {
      const st = getComputedStyle(curr);
      const hasBorder = parseFloat(st.borderTopWidth) > 0 || parseFloat(st.borderBottomWidth) > 0;
      const hasShadow = st.boxShadow && st.boxShadow !== 'none';
      const hasRadius = parseFloat(st.borderTopLeftRadius) >= 6;
      const bg = toRgba(st.backgroundColor);
      if (hasBorder || hasShadow || (bg && bg.a > 0.1 && hasRadius)) return describe(curr);
    }
    return describe(el.parentElement || document.body);
  };

  // Mapa espacial-funcional de controles: alimenta a análise de coesão funcional e proximidade.
  const scrollX = window.scrollX || 0;
  const scrollY = window.scrollY || 0;
  const controlMap = interactive.slice(0, maxControls).map((el) => {
    const rect = el.getBoundingClientRect();
    const st = getComputedStyle(el);
    const region = findRegion(el);
    const offsetX = region.position === 'fixed' ? 0 : scrollX;
    const offsetY = region.position === 'fixed' ? 0 : scrollY;
    const bx = Math.round(rect.left + offsetX);
    const by = Math.round(rect.top + offsetY);
    const bw = Math.round(rect.width);
    const bh = Math.round(rect.height);
    const rawVisible = typeof el.innerText === 'string' ? el.innerText : el.textContent || '';
    const visibleText = rawVisible.trim().replace(/\s+/g, ' ').slice(0, 50);
    const ownText = (el.textContent || '').trim();
    const name = accessibleName(el).replace(/\s+/g, ' ').slice(0, 60);
    const parentText = (el.parentElement?.textContent || '').trim();
    const inline = el.tagName === 'A' && st.display === 'inline' && parentText.length > ownText.length + 10;
    const cx = Math.round(bx + rect.width / 2);
    const cy = Math.round(by + rect.height / 2);
    const viewCy = Math.round(rect.top + rect.height / 2);
    return {
      selector: describe(el),
      role: el.getAttribute('role') || el.tagName.toLowerCase(),
      type: (el.getAttribute('type') || '').toLowerCase() || null,
      accessibleName: name,
      visibleText,
      isIconOnly: Boolean(el.querySelector('svg') && !visibleText),
      disabled: Boolean(el.disabled || el.getAttribute('aria-disabled') === 'true'),
      hasReason: Boolean(el.getAttribute('aria-describedby') || el.getAttribute('aria-errormessage') || el.getAttribute('title')),
      bbox: { x: bx, y: by, w: bw, h: bh, cx, cy },
      inline,
      aboveFold: rect.top < window.innerHeight && rect.bottom > 0,
      inThumbZone: viewCy >= window.innerHeight * 0.5 && viewCy <= window.innerHeight,
      region,
      group: getGroupId(el),
      fontSize: parseFloat(st.fontSize),
    };
  });

  // Pares de alvos interativos adjacentes com espaçamento abaixo de 8px.
  const crampedTargets = [];
  for (let i = 0; i < controlMap.length && crampedTargets.length < 30; i++) {
    for (let j = i + 1; j < controlMap.length && crampedTargets.length < 30; j++) {
      const a = controlMap[i];
      const b = controlMap[j];
      if (a.inline || b.inline) continue;
      if (a.region.position !== b.region.position) continue;
      if ((a.region.landmark === 'dialog') !== (b.region.landmark === 'dialog')) continue;
      const ax2 = a.bbox.x + a.bbox.w;
      const ay2 = a.bbox.y + a.bbox.h;
      const bx2 = b.bbox.x + b.bbox.w;
      const by2 = b.bbox.y + b.bbox.h;
      const aContainsB = a.bbox.x <= b.bbox.x && a.bbox.y <= b.bbox.y && ax2 >= bx2 && ay2 >= by2;
      const bContainsA = b.bbox.x <= a.bbox.x && b.bbox.y <= a.bbox.y && bx2 >= ax2 && by2 >= ay2;
      if (aContainsB || bContainsA) continue;
      const dx = Math.max(0, Math.max(a.bbox.x - bx2, b.bbox.x - ax2));
      const dy = Math.max(0, Math.max(a.bbox.y - by2, b.bbox.y - ay2));
      const gap = Math.round(Math.hypot(dx, dy));
      if (gap < 8) {
        crampedTargets.push({
          a: a.accessibleName || a.selector,
          b: b.accessibleName || b.selector,
          selector: a.selector,
          gap,
        });
      }
    }
  }

  // Cabeçalho sticky/fixed ancorado no topo (detecta headers que espremem a viewport útil).
  const stickyCandidates = [...document.body.querySelectorAll('header, [role="banner"], nav, div')]
    .filter((el) => {
      if (!isVisible(el)) return false;
      if (el.closest('[role="dialog"], [aria-modal="true"]')) return false;
      const st = getComputedStyle(el);
      if (st.position !== 'sticky' && st.position !== 'fixed') return false;
      const rect = el.getBoundingClientRect();
      return (
        rect.top >= -4 &&
        rect.top <= 4 &&
        (el.tagName === 'HEADER' || el.getAttribute('role') === 'banner' || rect.width >= window.innerWidth * 0.5) &&
        rect.height > 0 &&
        rect.height < window.innerHeight * 0.9
      );
    })
    .sort((a, b) => b.getBoundingClientRect().height - a.getBoundingClientRect().height);
  const stickyHeader = stickyCandidates[0]
    ? {
        selector: describe(stickyCandidates[0]),
        height: Math.round(stickyCandidates[0].getBoundingClientRect().height),
        position: getComputedStyle(stickyCandidates[0]).position,
      }
    : null;

  // Campos de texto/seleção visíveis (checa fontSize < 16px no mobile e ausência de label visível).
  const inputs = [...document.querySelectorAll('input:not([type="hidden"]):not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]):not([type="reset"]), select, textarea')]
    .filter(isVisible)
    .map((el) => {
      const visibleLabels = el.labels ? [...el.labels].filter(isVisible).map((l) => (l.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean) : [];
      return {
        selector: describe(el),
        type: el.type || el.getAttribute('type') || el.tagName.toLowerCase(),
        label: visibleLabels.join(' ') || (el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim() || null,
        placeholder: el.getAttribute('placeholder') || null,
        hasVisibleLabel: visibleLabels.length > 0,
        fontSize: parseFloat(getComputedStyle(el).fontSize),
      };
    });

  // Cards com borda ou sombra aninhados (sinal de poluição visual / nested cards).
  const isCardLike = (el) => {
    if (!isVisible(el)) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < 100 || rect.height < 50) return false;
    const st = getComputedStyle(el);
    const hasBorder =
      ['borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth'].every((k) => parseFloat(st[k]) >= 1) &&
      (toRgba(st.borderTopColor)?.a ?? 0) > 0.05;
    const hasShadow = Boolean(st.boxShadow && st.boxShadow !== 'none');
    const hasRadius = parseFloat(st.borderTopLeftRadius) >= 6;
    return hasRadius && (hasBorder || hasShadow);
  };
  const cardEls = [...document.body.querySelectorAll('div, section, article, aside')].filter(isCardLike);
  const cardSet = new Set(cardEls);
  const nestedCards = [];
  for (const el of cardEls) {
    let depth = 0;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (cardSet.has(p)) depth++;
    }
    if (depth >= 1) nestedCards.push({ selector: describe(el), depth });
  }

  const isButtonControl = (c) => c.role === 'button' || (c.role === 'input' && ['submit', 'button', 'reset'].includes(c.type));
  const isButtonOrLink = (c) => isButtonControl(c) || c.role === 'link' || c.role === 'a';

  const genericButtons = controlMap
    .filter((c) => isButtonOrLink(c) && (c.visibleText || (c.role === 'input' && c.accessibleName)))
    .map((c) => ({ selector: c.selector, text: c.visibleText || c.accessibleName }));

  const disabledWithoutReason = controlMap
    .filter((c) => isButtonControl(c) && c.disabled && !c.hasReason)
    .map((c) => ({ selector: c.selector, label: c.accessibleName || c.visibleText || c.selector }));

  const texts = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (walker.nextNode() && texts.length < maxTexts) {
    const node = walker.currentNode;
    const text = (node.textContent || '').trim();
    const el = node.parentElement;
    if (!text || !el || seen.has(el) || !isVisible(el)) continue;
    seen.add(el);
    const style = getComputedStyle(el);
    const background = effectiveBackground(el);
    if (!background) continue;
    texts.push({
      selector: describe(el),
      text: text.replace(/\s+/g, ' ').slice(0, 40),
      color: rgbaText(toRgba(style.color)) ?? style.color,
      background,
      fontSize: parseFloat(style.fontSize),
      fontWeight: style.fontWeight,
    });
  }

  const pageTitle = (document.title || '').replace(/\s+/g, ' ').trim().slice(0, 120) || null;
  const headingEl = [...document.querySelectorAll('h1')].find(isVisible) || null;
  const heading = headingEl ? (headingEl.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120) || null : null;
  const metaDescEl = [...document.querySelectorAll('meta[name="description" i]')][0] || null;
  const metaDescription = (metaDescEl?.getAttribute('content') || '').replace(/\s+/g, ' ').trim().slice(0, 240) || null;
  const leadRoot = [...document.querySelectorAll('main, [role="main"]')][0] || document.body;
  const leadEl =
    [...(leadRoot?.querySelectorAll ? leadRoot.querySelectorAll('p') : document.querySelectorAll('p'))].find((el) => {
      if (!isVisible(el)) return false;
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      return t.length >= 20 && t.length <= 240;
    }) || null;
  const leadText = leadEl ? (leadEl.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 240) : null;

  return {
    htmlLang: (doc.getAttribute('lang') || '').trim() || null,
    pageTitle,
    heading,
    metaDescription,
    leadText,
    canvas: effectiveBackground(document.body),
    hasPasswordField: [...document.querySelectorAll('input[type="password"]')].some(isVisible),
    scrollWidth: doc.scrollWidth,
    scrollHeight: doc.scrollHeight,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    widest,
    targets,
    unnamed,
    imagesWithoutAlt,
    texts,
    controlMap,
    crampedTargets,
    stickyHeader,
    inputs,
    nestedCards: nestedCards.slice(0, 20),
    genericButtons,
    disabledWithoutReason: disabledWithoutReason.slice(0, 20),
  };
};

/**
 * Login automático: acha o formulário com senha visível e marca usuário, senha e botão com
 * `data-ux-audit-login` para o audit preencher. Também autocontido (roda via page.evaluate).
 */
export const findLoginForm = () => {
  const visible = (el) => {
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
  };
  const password = [...document.querySelectorAll('input[type="password"]')].find(visible);
  if (!password) return null;
  const scope = password.closest('form') || document;
  const userSelectors = [
    'input[type="email"]',
    'input[autocomplete="username"]',
    'input[autocomplete="email"]',
    'input[name*="email" i]',
    'input[name*="user" i]',
    'input[id*="email" i]',
    'input[type="text"]',
  ];
  let user = null;
  for (const selector of userSelectors) {
    user = [...scope.querySelectorAll(selector)].find((el) => el !== password && visible(el)) || null;
    if (user) break;
  }
  const submit = [...scope.querySelectorAll('button[type="submit"], input[type="submit"], button:not([type])')].find(visible) || null;
  for (const el of document.querySelectorAll('[data-ux-audit-login]')) el.removeAttribute('data-ux-audit-login');
  password.setAttribute('data-ux-audit-login', 'password');
  if (user) user.setAttribute('data-ux-audit-login', 'user');
  if (submit) submit.setAttribute('data-ux-audit-login', 'submit');
  return { user: Boolean(user), submit: Boolean(submit) };
};

/** Usado para esperar o login terminar: o campo de senha some quando a sessão entra. */
export const passwordFieldGone = () => ![...document.querySelectorAll('input[type="password"]')].some((el) => el.offsetParent !== null);
