// RIFQ · Today (daily check-in) and Calendar
import { S, rpc, today, addDays, dow, diffDays, monthStart, daysInMonth, addMonths, weekStartOf,
  occurrencesOn, occurrencesBetween, progressOf, isDone, isOff, editable, wsById } from '../core.js';
import { t, fmtDate, fmtHijri, fmtNum, fmtTime, weekdayName, isRTL } from '../i18n.js';
import { h, bdi, icon, ring, sheet, toastError, emptyState, field, busy } from '../ui.js';
import { challengeSheet } from './spaces.js';

// ───────── Shared: one check-in row ─────────
export function quickStep(a, target) {
  if (a.type === 'counter') return 1;
  if (a.type === 'duration') return target >= 30 ? 10 : 5;
  const raw = (target || 8) / 8;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  return [1, 2, 2.5, 5, 10].map(m => m * p).find(v => v >= raw) || raw;
}

function valueLabel(o) {
  const a = o.activity, { value, target } = progressOf(o);
  if (o.target_count) return `${t('check.this_week')} · ${fmtNum(value)}/${fmtNum(target)}`;
  if (a.type === 'checklist') return `${fmtNum(value)}/${fmtNum(target)}`;
  if (a.type === 'time_target') return `${t('check.before')} ${fmtTime(a.target_time)}`;
  if (a.type === 'binary') return '';
  return `${fmtNum(value)} / ${fmtNum(target)} ${a.unit || ''}`.trim();
}

export function checkRow(o, { day, onChange, showSpace = false }) {
  const a = o.activity;
  const canEdit = editable(o, day);
  const done = isDone(o), off = isOff(o);
  const { value, target } = progressOf(o);
  const isToggle = !o.target_count && (a.type === 'binary' || a.type === 'time_target');

  const run = (fn) => async () => {
    row.classList.add('is-busy');
    try { await fn(); await onChange(); }
    catch (e) { toastError(e); row.classList.remove('is-busy'); }
  };

  let control;
  const label = `${a.name}${done ? ' · ' + t('check.done') : ''}`;
  if (!canEdit) {
    control = h('span', { class: 'check locked', title: t('check.locked') }, done ? icon('check') : icon('lock'));
  } else if (off) {
    control = h('button', { class: 'check off', 'aria-label': t('check.clear_off'),
      onclick: run(() => rpc('set_override', { p_occurrence: o.id, p_override: null })) },
      o.override === 'paused' ? icon('pause') : h('span', { class: 'off-dot' }));
  } else if (isToggle) {
    control = h('button', { class: `check ${done ? 'on' : ''}`, 'aria-pressed': String(done), 'aria-label': `${t('check.mark')}: ${label}`,
      onclick: run(async () => {
        await rpc('log_completion', { p_occurrence: o.id, p_done: !done });
        if (!done) navigator.vibrate?.(10);
      }) }, icon('check'));
  } else if (o.target_count) {
    control = h('button', { class: `check ring-btn ${done ? 'on' : ''}`, 'aria-label': `${t('check.add')}: ${label}`,
      onclick: run(() => rpc('log_completion', { p_occurrence: o.id, p_delta: 1 })) },
      ring(value, target, { done }), h('span', { class: 'ring-plus' }, done ? icon('check') : icon('plus')));
  } else if (a.type === 'checklist') {
    control = h('button', { class: `check ring-btn ${done ? 'on' : ''}`, 'aria-label': label, onclick: () => checklistSheet(o, onChange) },
      ring(value, target, { done }), h('span', { class: 'ring-plus' }, done ? icon('check') : fmtNum(value)));
  } else {
    const step = quickStep(a, target);
    control = h('div', { class: 'qty' },
      h('button', { class: 'chip-btn', 'aria-label': `+${step} ${a.unit || ''}`,
        onclick: run(() => rpc('log_completion', { p_occurrence: o.id, p_delta: step })) }, `+${fmtNum(step)}`),
      h('button', { class: `check ring-btn ${done ? 'on' : ''}`, 'aria-label': `${t('check.value')}: ${label}`, onclick: () => valueSheet(o, onChange) },
        ring(value, target, { done }), h('span', { class: 'ring-plus' }, done ? icon('check') : h('small', null, `${Math.round(Math.min(1, value / target) * 100)}%`))));
  }

  const ws = wsById(a.workspace_id);
  const meta = [valueLabel(o), off ? t(o.override === 'paused' ? 'check.paused' : 'check.off') : '',
    showSpace && ws && ws.type !== 'personal' ? `${ws.emoji || '👥'} ${ws.name}` : ''].filter(Boolean).join(' · ');

  const row = h('li', { class: `act-row ${done ? 'done' : ''} ${off ? 'off' : ''}` },
    h('a', { class: 'act-main', href: `#/activity/${a.id}` },
      h('span', { class: 'act-icon', 'aria-hidden': 'true' }, a.icon),
      h('span', { class: 'act-text' }, h('span', { class: 'act-name' }, bdi(a.name)), meta ? h('span', { class: 'act-meta' }, meta) : null)),
    canEdit ? h('button', { class: 'icon-btn subtle', 'aria-label': t('common.more'), onclick: () => moreSheet(o, onChange) }, icon('more')) : null,
    control);
  return row;
}

function valueSheet(o, onChange) {
  const a = o.activity, { value, target } = progressOf(o);
  const step = quickStep(a, target);
  const input = h('input', { type: 'number', inputmode: 'decimal', min: '0', step: 'any', value: String(value || ''), dir: 'ltr' });
  const save = h('button', { class: 'btn primary block' }, t('check.save'));
  const close = sheet(a.name, [
    h('p', { class: 'muted center' }, `${t('act.target')}: ${fmtNum(target)} ${a.unit || ''}`),
    h('div', { class: 'stepper' },
      h('button', { class: 'icon-btn big', 'aria-label': '−', onclick: () => { input.value = Math.max(0, (+input.value || 0) - step); } }, icon('minus')),
      input,
      h('button', { class: 'icon-btn big', 'aria-label': '+', onclick: () => { input.value = (+input.value || 0) + step; } }, icon('plus'))),
    h('div', { class: 'chip-row center' }, [step, step * 2, target].filter((v, i, arr) => arr.indexOf(v) === i).map(v =>
      h('button', { class: 'chip', onclick: () => { input.value = (+input.value || 0) + v; } }, `+${fmtNum(v)}`))),
    save]);
  save.onclick = busy(save, async () => {
    await rpc('log_completion', { p_occurrence: o.id, p_value: Math.max(0, +input.value || 0) });
    close(); await onChange();
  });
}

function checklistSheet(o, onChange) {
  const a = o.activity;
  const checked = new Set(o.completion?.checked || []);
  const save = h('button', { class: 'btn primary block' }, t('check.save'));
  const close = sheet(a.name, [
    h('ul', { class: 'checklist' }, a.checklist.map((label, i) => {
      const cb = h('input', { type: 'checkbox', checked: checked.has(i), onchange: e => e.target.checked ? checked.add(i) : checked.delete(i) });
      return h('li', null, h('label', { class: 'check-line' }, cb, bdi(label)));
    })), save]);
  save.onclick = busy(save, async () => {
    await rpc('log_completion', { p_occurrence: o.id, p_checked: [...checked].sort((x, y) => x - y) });
    close(); await onChange();
  });
}

function moreSheet(o, onChange) {
  const a = o.activity, c = o.completion;
  const note = h('textarea', { rows: '3', maxlength: '1000', dir: 'auto' }, c?.note || '');
  const saveNote = h('button', { class: 'btn' }, t('check.save'));
  const actions = [];
  const act = (label, fn, cls = 'btn') => { const b = h('button', { class: cls }, label); b.onclick = busy(b, async () => { await fn(); close(); await onChange(); }); return b; };
  if (!c && !o.override) {
    actions.push(act(t('check.rest'), () => rpc('set_override', { p_occurrence: o.id, p_override: 'rest' })));
    actions.push(act(t('check.excused'), () => rpc('set_override', { p_occurrence: o.id, p_override: 'excused' })));
  }
  if (o.override && o.override !== 'paused') actions.push(act(t('check.clear_off'), () => rpc('set_override', { p_occurrence: o.id, p_override: null })));
  if (c) actions.push(act(t('check.undo'), () => rpc('log_completion', o.target_count || !['binary', 'time_target'].includes(a.type)
    ? { p_occurrence: o.id, p_value: 0, p_checked: [] } : { p_occurrence: o.id, p_done: false }), 'btn ghost'));

  const close = sheet(a.name, [
    h('p', { class: 'muted' }, o.period_start === o.period_end ? fmtDate(o.period_start, { weekday: 'long', day: 'numeric', month: 'long' })
      : `${fmtDate(o.period_start)} – ${fmtDate(o.period_end)}`),
    actions.length ? h('div', { class: 'row gap wrap' }, actions) : null,
    field(t('check.note'), note, t('check.note_hint')),
    h('div', { class: 'row gap' }, saveNote,
      h('a', { class: 'btn ghost', href: `#/activity/${a.id}`, onclick: () => close() }, t('check.details'))),
  ]);
  saveNote.onclick = busy(saveNote, async () => {
    const isBin = !o.target_count && ['binary', 'time_target'].includes(a.type);
    await rpc('log_completion', isBin
      ? { p_occurrence: o.id, p_done: !!c && c.status === 'done', p_note: note.value }
      : { p_occurrence: o.id, p_value: c?.value ?? 0, p_checked: c?.checked ?? [], p_note: note.value });
    close(); await onChange();
  });
}

// ───────── Today ─────────
function greeting() {
  const hr = new Date().getHours();
  return t(hr < 12 ? 'today.greeting_morning' : hr < 18 ? 'today.greeting_day' : 'today.greeting_evening');
}

function weekStrip(day, selected, goDay) {
  const start = addDays(day, -6);
  return h('div', { class: 'weekstrip', role: 'tablist' }, Array.from({ length: 7 }, (_, i) => {
    const d = addDays(start, i);
    return h('button', { role: 'tab', class: `wday ${d === selected ? 'on' : ''} ${d === day ? 'today' : ''}`,
      'aria-selected': String(d === selected), onclick: () => goDay(d) },
      h('span', { class: 'wday-name' }, weekdayName(dow(d))), h('span', { class: 'wday-num' }, fmtNum(+d.slice(8))));
  }));
}

function arc(done, total) {
  const pct = total ? done / total : 0, r = 52, len = Math.PI * r;
  return h('div', { class: 'arc', role: 'img', 'aria-label': `${done}/${total}`,
    html: `<svg viewBox="0 0 120 68" aria-hidden="true"><path d="M8 60a52 52 0 0 1 104 0" class="arc-track"/>
      <path d="M8 60a52 52 0 0 1 104 0" class="arc-fill" stroke-dasharray="${len}" stroke-dashoffset="${len * (1 - pct)}"/></svg>` },
    h('div', { class: 'arc-label' }, h('strong', null, `${fmtNum(done)}/${fmtNum(total)}`), h('span', null, t('today.progress'))));
}

export async function todayView({ query, go }) {
  const day0 = today();
  const day = query.d && query.d <= day0 ? query.d : day0;
  const container = h('div', { class: 'page today' });

  const render = async () => {
    const occs = await occurrencesOn(day);
    const counted = occs.filter(o => !isOff(o));
    const doneN = counted.filter(isDone).length;

    const header = h('section', { class: 'today-head' },
      h('div', null,
        h('p', { class: 'eyebrow' }, day === day0 ? `${greeting()}${isRTL() ? '، ' : ', '}${S.profile.display_name}` : t('today.past_day')),
        h('h1', null, fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long' })),
        S.profile.religious_content ? h('p', { class: 'muted small' }, fmtHijri(day)) : null,
        day !== day0 ? h('a', { class: 'link', href: '#/today' }, t('today.back_today')) : null),
      occs.length ? arc(doneN, counted.length) : null);

    const strip = weekStrip(day0, day, d => go(d === day0 ? '/today' : `/today?d=${d}`));

    if (!occs.length) {
      container.replaceChildren(header, strip, emptyState(t('today.empty_title'), t('today.empty_body'),
        h('a', { class: 'btn primary', href: '#/new' }, icon('plus'), t('today.add'))));
      return;
    }

    // Group by space: personal first, then groups.
    const groups = new Map();
    for (const o of occs.sort((x, y) => Number(isDone(x)) - Number(isDone(y)) || x.activity.name.localeCompare(y.activity.name))) {
      const k = o.activity.workspace_id;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(o);
    }
    const order = [...groups.keys()].sort((x, y) => (wsById(x)?.type === 'personal' ? -1 : wsById(y)?.type === 'personal' ? 1 : 0));
    const sections = order.map(k => {
      const ws = wsById(k), list = groups.get(k);
      const title = ws?.type === 'personal' ? t('today.personal') : `${ws?.emoji || '👥'} ${ws?.name || ''}`;
      return h('section', { class: 'today-group' },
        h('div', { class: 'section-head' }, ws?.type === 'personal' ? h('h2', null, title) : h('h2', null, h('a', { href: `#/g/${k}` }, bdi(title))),
          h('span', { class: 'muted small' }, `${fmtNum(list.filter(isDone).length)}/${fmtNum(list.filter(o => !isOff(o)).length)}`)),
        h('ul', { class: 'act-list' }, list.map(o => checkRow(o, { day, onChange: render }))));
    });

    const hasGroup = S.workspaces.some(w => w.type !== 'personal');
    const chalBtn = h('button', { class: hasGroup ? 'btn ghost' : 'btn primary' }, '🏆 ', hasGroup ? t('challenge.another') : t('challenge.button'));
    chalBtn.onclick = busy(chalBtn, () => challengeSheet(go));
    const cta = hasGroup ? h('div', { class: 'center row' }, chalBtn)
      : h('section', { class: 'cta-card' }, h('div', null, h('h2', null, t('challenge.cta_title')), h('p', { class: 'muted' }, t('challenge.cta_body'))), chalBtn);
    container.replaceChildren(...[header, strip, hasGroup ? null : cta,
      doneN === counted.length && counted.length ? h('p', { class: 'celebrate' }, icon('sprout'), t('today.all_done')) : null,
      ...sections,
      h('a', { class: 'btn ghost add-more', href: '#/new' }, icon('plus'), t('today.add')), hasGroup ? cta : null].filter(Boolean));
  };
  await render();
  return container;
}

// ───────── Calendar ─────────
export async function calendarView({ query, go }) {
  const day0 = today();
  const m0 = monthStart(query.m && /^\d{4}-\d{2}$/.test(query.m) ? query.m + '-01' : day0);
  const end = m0.slice(0, 8) + String(daysInMonth(m0)).padStart(2, '0');
  const occs = (await occurrencesBetween(m0, end)).filter(o => !o.target_count && o.activity.status === 'active');
  const byDay = new Map();
  for (const o of occs) {
    if (isOff(o)) continue;
    const e = byDay.get(o.period_start) || { done: 0, total: 0, partial: 0 };
    e.total++; if (isDone(o)) e.done++; else if (Number(o.completion?.value) > 0) e.partial++;
    byDay.set(o.period_start, e);
  }
  const ws = S.profile.week_start ?? 6;
  const lead = (dow(m0) - ws + 7) % 7;
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(h('span', { class: 'cal-cell pad', 'aria-hidden': 'true' }));
  for (let i = 0; i < daysInMonth(m0); i++) {
    const d = addDays(m0, i), e = byDay.get(d);
    const ratio = e ? e.done / e.total : 0;
    const level = !e || d > day0 ? 'l0' : ratio === 1 ? 'l4' : ratio >= 0.5 ? 'l3' : ratio > 0 || e.partial ? 'l2' : 'l1';
    const future = d > day0;
    cells.push(h(future ? 'span' : 'a', {
      class: `cal-cell ${level} ${d === day0 ? 'today' : ''} ${future ? 'future' : ''}`,
      href: future ? null : (d === day0 ? '#/today' : `#/today?d=${d}`),
      'aria-label': `${fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' })}${e ? ` · ${e.done}/${e.total}` : ''}`,
    }, h('span', { class: 'cal-num' }, fmtNum(i + 1)), e && !future ? h('span', { class: 'cal-frac' }, `${fmtNum(e.done)}/${fmtNum(e.total)}`) : null));
  }
  const monthLabel = fmtDate(m0, { month: 'long', year: 'numeric' });
  const nav = (n) => go(`/calendar?m=${addMonths(m0, n).slice(0, 7)}`);
  const prevIcon = isRTL() ? 'chev' : 'back', nextIcon = isRTL() ? 'back' : 'chev';

  return h('div', { class: 'page calendar' },
    h('div', { class: 'page-head' }, h('h1', null, t('cal.title'))),
    h('div', { class: 'cal-nav' },
      h('button', { class: 'icon-btn', 'aria-label': '‹', onclick: () => nav(-1) }, icon(prevIcon)),
      h('h2', null, monthLabel),
      h('button', { class: 'icon-btn', 'aria-label': '›', disabled: addMonths(m0, 1) > day0, onclick: () => nav(1) }, icon(nextIcon))),
    h('div', { class: 'cal-grid', role: 'grid' },
      Array.from({ length: 7 }, (_, i) => h('span', { class: 'cal-wd', role: 'columnheader' }, weekdayName((ws + i) % 7, 'narrow'))),
      cells),
    h('div', { class: 'legend' },
      h('span', null, h('i', { class: 'sw l4' }), t('cal.done')),
      h('span', null, h('i', { class: 'sw l2' }), t('cal.partial')),
      h('span', null, h('i', { class: 'sw l1' }), t('cal.none'))),
    h('p', { class: 'muted small center' }, t('cal.hint')));
}
