// RIFQ · UI primitives. All user text goes through textContent, never innerHTML.
import { t, fmtNum } from './i18n.js';

export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;          // static, trusted markup only (icons)
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

// User-generated text, isolated for bidi safety.
export const bdi = s => h('bdi', null, s ?? '');

const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICON = {
  today: P('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  calendar: P('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  list: P('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>'),
  users: P('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6M18.5 14.8c1.6.8 2.6 2.6 3 5.2"/>'),
  user: P('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.3-6.5 8-6.5s7 2.5 8 6.5"/>'),
  bell: P('<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'),
  plus: P('<path d="M12 5v14M5 12h14"/>'),
  check: P('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  more: P('<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>'),
  back: P('<path d="M15 5l-7 7 7 7"/>'),
  chev: P('<path d="M9 5l7 7-7 7"/>'),
  minus: P('<path d="M5 12h14"/>'),
  share: P('<path d="M12 3v13M7 8l5-5 5 5"/><path d="M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>'),
  copy: P('<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  sprout: P('<path d="M12 21v-9"/><path d="M12 12c0-4 3-7 8-7 0 4-3 7-8 7z"/><path d="M12 14c0-3-2.5-5.5-7-5.5 0 3 2.5 5.5 7 5.5z"/>'),
  lock: P('<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  pause: P('<path d="M9 5v14M15 5v14"/>'),
  x: P('<path d="M6 6l12 12M18 6L6 18"/>'),
  send: P('<path d="M4 12l16-8-6 16-2.5-6.5z"/><path d="M11.5 13.5L20 4"/>'),
};
export const icon = (name, cls = 'ico') => h('span', { class: cls, html: ICON[name] });

// ───────── Progress ring (fills in reading direction via CSS) ─────────
export function ring(value, target, { size = 44, done = false, off = false } = {}) {
  const r = (size - 6) / 2, c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, target ? value / target : 0));
  const svg = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-track"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-fill" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}"
      transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`;
  return h('span', { class: `ring ${done ? 'is-done' : ''} ${off ? 'is-off' : ''}`, html: svg });
}

// ───────── Toast ─────────
let toastTimer;
export function toast(msg, kind = '') {
  let el = document.getElementById('toast');
  if (!el) { el = h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(el); }
  el.textContent = msg;
  el.className = `toast show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; }, 2800);
}
export const toastError = e => toast(t('err.' + (e?.code || 'generic')), 'error');

// ───────── Sheet (bottom sheet on mobile, dialog on desktop) ─────────
export function sheet(title, body, { onClose } = {}) {
  const prevFocus = document.activeElement;
  const close = () => {
    wrap.classList.remove('open');
    setTimeout(() => wrap.remove(), 200);
    document.removeEventListener('keydown', onKey);
    onClose?.();
    prevFocus?.focus?.();
  };
  const onKey = e => { if (e.key === 'Escape') close(); };
  const panel = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'sheet-head' },
      h('h2', { class: 'sheet-title' }, title),
      h('button', { class: 'icon-btn', 'aria-label': t('common.close'), onclick: close }, icon('x'))),
    h('div', { class: 'sheet-body' }, body));
  const wrap = h('div', { class: 'sheet-wrap', onclick: e => { if (e.target === wrap) close(); } }, panel);
  document.body.append(wrap);
  document.addEventListener('keydown', onKey);
  requestAnimationFrame(() => {
    wrap.classList.add('open');
    (panel.querySelector('input, textarea, select, button:not(.icon-btn)') || panel).focus?.();
  });
  return close;
}

export function confirmDialog(text, { danger = false, okLabel } = {}) {
  return new Promise(resolve => {
    let decided = false;
    const done = v => { decided = true; resolve(v); close(); };
    const close = sheet(t('common.confirm'), [
      h('p', { class: 'muted' }, text),
      h('div', { class: 'row gap end' },
        h('button', { class: 'btn ghost', onclick: () => done(false) }, t('common.cancel')),
        h('button', { class: `btn ${danger ? 'danger' : 'primary'}`, onclick: () => done(true) }, okLabel || t('common.confirm'))),
    ], { onClose: () => { if (!decided) resolve(false); } });
  });
}

export const loading = () => h('div', { class: 'loading', 'aria-busy': 'true' }, h('span', { class: 'spinner' }), t('common.loading'));

export function emptyState(title, body, action) {
  return h('div', { class: 'empty' },
    h('div', { class: 'empty-art' }, icon('sprout', 'ico xl')),
    h('h3', null, title), body ? h('p', { class: 'muted' }, body) : null, action || null);
}

export function errorView(e, retry) {
  return h('div', { class: 'empty' },
    h('p', null, t('err.' + (e?.code || 'generic'))),
    retry ? h('button', { class: 'btn', onclick: retry }, t('common.retry')) : null);
}

// Wrap an async button action: disables while running, shows translated error.
export function busy(btn, fn) {
  return async (...args) => {
    if (btn.disabled) return;
    btn.disabled = true; btn.classList.add('is-busy');
    try { return await fn(...args); }
    catch (e) { toastError(e); }
    finally { btn.disabled = false; btn.classList.remove('is-busy'); }
  };
}

export function field(label, input, hint) {
  const id = input.id || ('f' + Math.random().toString(36).slice(2, 8));
  input.id = id;
  return h('label', { class: 'field', for: id }, h('span', { class: 'field-label' }, label), input,
    hint ? h('span', { class: 'field-hint' }, hint) : null);
}

export function segmented(options, value, onChange) {
  const wrap = h('div', { class: 'segmented', role: 'radiogroup' });
  const render = v => {
    wrap.replaceChildren(...options.map(o => h('button', {
      type: 'button', role: 'radio', 'aria-checked': String(o.value === v), class: o.value === v ? 'on' : '',
      onclick: () => { render(o.value); onChange(o.value); },
    }, o.label)));
  };
  render(value);
  return wrap;
}

export const num = (n, opts) => fmtNum(n, opts);

// Multi-select chip grid with a "select all / deselect all" toggle.
// items: [{ id, icon, label }], picked: Set (mutated in place).
export function chipPicker(items, picked) {
  const chips = items.map(it => {
    const b = h('button', { type: 'button', class: 'chip' }, h('span', { class: 'chip-ico' }, it.icon), bdi(it.label));
    b.onclick = () => { picked.has(it.id) ? picked.delete(it.id) : picked.add(it.id); sync(); };
    return [it.id, b];
  });
  const all = h('button', { type: 'button', class: 'link select-all' });
  all.onclick = () => {
    const every = items.every(it => picked.has(it.id));
    items.forEach(it => every ? picked.delete(it.id) : picked.add(it.id));
    sync();
  };
  function sync() {
    for (const [id, b] of chips) { b.classList.toggle('on', picked.has(id)); b.setAttribute('aria-pressed', String(picked.has(id))); }
    all.textContent = items.length && items.every(it => picked.has(it.id)) ? t('common.select_none') : t('common.select_all');
  }
  sync();
  return h('div', { class: 'stack picker' }, items.length > 1 ? all : null, h('div', { class: 'chip-grid' }, chips.map(c => c[1])));
}
