// RIFQ · Activities: list, detail, create/edit
import { S, sb, q, rpc, uid, today, addDays, occurrencesBetween, streakOf, rateOf, isDone, isOff,
  progressOf, wsById, personalWs, canManageActivity } from '../core.js';
import { t, getLocale, fmtDate, fmtNum, fmtTime, weekdayName } from '../i18n.js';
import { h, bdi, icon, field, segmented, sheet, confirmDialog, toast, toastError, busy, emptyState } from '../ui.js';
import { CATEGORIES, TEMPLATES, ICONS, UNITS_BY_TYPE, templateName } from '../templates.js';
import { templatePayload } from './auth.js';
import { checkRow } from './today.js';

const one = x => Array.isArray(x) ? (x[0] ?? null) : x;

export function describeRule(rule, a) {
  switch (rule?.kind) {
    case 'daily': return t('sched.desc_daily');
    case 'weekdays': {
      const ws = S.profile.week_start ?? 6;
      return [...rule.days].sort((x, y) => ((x - ws + 7) % 7) - ((y - ws + 7) % 7)).map(d => weekdayName(d)).join(getLocale() === 'ar' ? '، ' : ', ');
    }
    case 'times_per_week': return t('sched.desc_tpw', { n: fmtNum(rule.count) });
    case 'every_n_days': return t('sched.desc_every', { n: fmtNum(rule.n) });
    case 'monthly': return t('sched.desc_monthly', { n: fmtNum(rule.day) });
    case 'once': return t('sched.desc_once', { d: a ? fmtDate(a.start_date) : '' });
    default: return '';
  }
}

function spaceLabel(wsId) {
  const ws = wsById(wsId);
  if (!ws) return '';
  return ws.type === 'personal' ? t('spaces.personal') : `${ws.emoji || '👥'} ${ws.name}`;
}

// ───────── List ─────────
export async function activitiesView() {
  const rows = await q(sb.from('activity_assignments')
    .select('id, share_level, paused_from, paused_until, activity:activities(*)').eq('user_id', uid()));
  const items = rows.map(r => ({ ...r, activity: one(r.activity) })).filter(r => r.activity);
  const active = items.filter(r => r.activity.status === 'active').sort((a, b) => a.activity.name.localeCompare(b.activity.name));
  const archived = items.filter(r => r.activity.status === 'archived');

  const card = r => {
    const a = r.activity, d = today();
    const paused = r.paused_from && r.paused_from <= d && (!r.paused_until || r.paused_until >= d);
    return h('li', null, h('a', { class: 'list-item', href: `#/activity/${a.id}` },
      h('span', { class: 'act-icon' }, a.icon),
      h('span', { class: 'act-text' }, h('span', { class: 'act-name' }, bdi(a.name)),
        h('span', { class: 'act-meta' }, [describeRule(a.rule, a), spaceLabel(a.workspace_id), paused ? t('check.paused') : ''].filter(Boolean).join(' · '))),
      icon('chev', 'ico dir')));
  };

  return h('div', { class: 'page' },
    h('div', { class: 'page-head' }, h('h1', null, t('act.title')),
      h('a', { class: 'btn primary', href: '#/new' }, icon('plus'), t('act.new'))),
    active.length ? h('ul', { class: 'list' }, active.map(card))
      : emptyState(t('act.empty'), t('today.empty_body'), h('a', { class: 'btn primary', href: '#/new' }, t('act.new'))),
    archived.length ? [h('h2', { class: 'section-title' }, t('act.archived')), h('ul', { class: 'list muted-list' }, archived.map(card))] : null);
}

// ───────── Detail ─────────
export async function activityDetailView({ params, go, refresh }) {
  const id = params[0];
  const a = await q(sb.from('activities').select('*').eq('id', id).single());
  const ws = wsById(a.workspace_id);
  const isGroup = ws && ws.type !== 'personal';
  const mine = await q(sb.from('activity_assignments').select('*').eq('activity_id', id).eq('user_id', uid()).maybeSingle());
  const d = today();
  const occs = mine ? await occurrencesBetween(addDays(d, -60), d, id) : [];
  const manage = canManageActivity(a);
  const page = h('div', { class: 'page detail' });

  // Header
  page.append(h('div', { class: 'detail-head' },
    h('button', { class: 'icon-btn', 'aria-label': t('common.back'), onclick: () => history.length > 1 ? history.back() : go('/activities') }, icon('back', 'ico dir')),
    h('span', { class: 'act-icon lg' }, a.icon),
    h('div', null, h('h1', null, bdi(a.name)),
      h('p', { class: 'muted' }, [describeRule(a.rule, a), spaceLabel(a.workspace_id), a.status === 'archived' ? t('act.archived') : ''].filter(Boolean).join(' · ')),
      a.description ? h('p', null, bdi(a.description)) : null)));

  // Today's check-in for this activity
  const todayOcc = occs.find(o => o.period_start <= d && o.period_end >= d);
  if (todayOcc && a.status === 'active') page.append(h('ul', { class: 'act-list' }, checkRow(todayOcc, { day: d, onChange: refresh })));

  // Stats
  if (mine) {
    const rate = rateOf(occs.filter(o => o.period_start >= addDays(d, -29)), d);
    page.append(h('div', { class: 'stats' },
      h('div', { class: 'stat' }, h('strong', null, fmtNum(streakOf(occs, d))), h('span', null, t('act.streak'))),
      h('div', { class: 'stat' }, h('strong', null, rate == null ? '—' : fmtNum(rate, { style: 'percent' })), h('span', null, t('act.rate')))));

    if (!occs[0]?.target_count) {
      const map = new Map(occs.map(o => [o.period_start, o]));
      page.append(h('div', { class: 'mini-heat', 'aria-hidden': 'true' }, Array.from({ length: 28 }, (_, i) => {
        const day = addDays(d, i - 27), o = map.get(day);
        const cls = !o ? 'none' : isDone(o) ? 'done' : isOff(o) ? 'off' : (o.completion ? 'part' : (day < d ? 'miss' : 'open'));
        return h('span', { class: `mh ${cls}`, title: fmtDate(day) });
      })));
    }
  }

  // Group: members this week + my share level + participation
  if (isGroup) {
    const sec = h('section', { class: 'card-sec' }, h('h2', null, t('act.members_week')));
    try {
      const rows = await rpc('group_progress', { p_activity: id, p_from: addDays(d, -6), p_to: d });
      sec.append(memberGrid(rows, a, d));
    } catch (e) { sec.append(h('p', { class: 'muted' }, t('err.' + e.code))); }
    if (mine) {
      sec.append(field(t('act.share'), segmented([
        { value: 'status_only', label: t('act.share_status') }, { value: 'full', label: t('act.share_full') },
      ], mine.share_level, v => rpc('set_share_level', { p_activity: id, p_level: v }).then(() => toast(t('me.saved'))).catch(toastError))));
    }
    const jl = h('button', { class: mine ? 'btn ghost' : 'btn primary' }, mine ? t('act.leave') : t('act.join'));
    jl.onclick = busy(jl, async () => {
      if (mine) { if (!await confirmDialog(t('act.leave_confirm'), { danger: true })) return; await rpc('leave_activity', { p_id: id }); }
      else await rpc('join_activity', { p_id: id });
      refresh();
    });
    if (a.status === 'active') sec.append(jl);
    page.append(sec);
  }

  // Actions
  const actions = h('div', { class: 'row gap wrap actions' });
  if (manage && a.status === 'active') actions.append(h('a', { class: 'btn', href: `#/activity/${id}/edit` }, t('act.edit')));
  if (mine && a.status === 'active') {
    const paused = mine.paused_from && (!mine.paused_until || mine.paused_until >= d);
    const pb = h('button', { class: 'btn' }, paused ? t('act.resume') : t('act.pause'));
    pb.onclick = paused ? busy(pb, async () => { await rpc('resume_activity', { p_activity: id }); refresh(); }) : () => pauseSheet(id, refresh);
    actions.append(pb);
    if (paused) page.append(h('p', { class: 'note' }, `${t('act.paused_range')}: ${fmtDate(mine.paused_from)}${mine.paused_until ? ' – ' + fmtDate(mine.paused_until) : ''}`));
  }
  const groupsList = S.workspaces.filter(w => w.type !== 'personal');
  if (!isGroup && a.owner_id === uid() && a.status === 'active' && groupsList.length) {
    const mv = h('button', { class: 'btn' }, '👥 ', t('act.share_group'));
    mv.onclick = () => {
      const close = sheet(t('act.share_group'), [h('p', { class: 'muted' }, t('act.share_group_hint')),
        h('ul', { class: 'list' }, groupsList.map(g => {
          const b = h('button', { class: 'list-item' }, h('span', { class: 'act-icon' }, g.emoji || '👥'),
            h('span', { class: 'act-text' }, h('span', { class: 'act-name' }, bdi(g.name))), icon('chev', 'ico dir'));
          b.onclick = busy(b, async () => { await rpc('share_activity_to_group', { p_activity: id, p_ws: g.id }); close(); go(`/g/${g.id}`); });
          return h('li', null, b);
        }))]);
    };
    actions.append(mv);
  }
  if (manage) {
    const ab = h('button', { class: 'btn ghost' }, a.status === 'active' ? t('act.archive') : t('act.unarchive'));
    ab.onclick = busy(ab, async () => { await rpc('set_activity_archived', { p_id: id, p_archived: a.status === 'active' }); refresh(); });
    const db = h('button', { class: 'btn danger-ghost' }, t('act.delete'));
    db.onclick = busy(db, async () => {
      if (!await confirmDialog(t('act.delete_confirm'), { danger: true, okLabel: t('act.delete') })) return;
      await rpc('delete_activity', { p_id: id }); go('/activities');
    });
    actions.append(ab, db);
  }
  page.append(actions);

  // History
  if (occs.length) {
    const past = occs.filter(o => o.period_start <= d).slice(0, 21);
    page.append(h('h2', { class: 'section-title' }, t('act.history')),
      h('ul', { class: 'history' }, past.map(o => {
        const { value, target } = progressOf(o);
        const status = isDone(o) ? '✓' : isOff(o) ? '–' : o.completion ? `${fmtNum(value)}/${fmtNum(target)}` : '';
        return h('li', null,
          h('a', { href: o.period_start === d ? '#/today' : `#/today?d=${o.period_start}` },
            h('span', null, o.period_start === o.period_end ? fmtDate(o.period_start, { weekday: 'short', day: 'numeric', month: 'short' })
              : `${fmtDate(o.period_start, { day: 'numeric', month: 'short' })} – ${fmtDate(o.period_end, { day: 'numeric', month: 'short' })}`),
            h('span', { class: `hist-status ${isDone(o) ? 'done' : isOff(o) ? 'off' : ''}` }, status),
            o.completion?.note ? h('span', { class: 'hist-note' }, bdi(o.completion.note)) : null));
      })));
  }
  return page;
}

function memberGrid(rows, a, d) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(d, i - 6));
  const users = new Map();
  for (const r of rows) {
    if (!users.has(r.user_id)) users.set(r.user_id, { name: r.display_name, emoji: r.avatar_emoji, me: r.is_me, rows: [] });
    if (r.period_start) users.get(r.user_id).rows.push(r);
  }
  if (!users.size) return h('p', { class: 'muted' }, t('group.no_activities'));
  const weekly = a.rule.kind === 'times_per_week';
  return h('div', { class: 'mgrid', role: 'table' },
    h('div', { class: 'mgrid-row head', role: 'row' }, h('span', { role: 'columnheader' }),
      weekly ? h('span', { role: 'columnheader' }, t('check.this_week'))
        : days.map(x => h('span', { role: 'columnheader' }, weekdayName(new Date(x + 'T12:00:00Z').getUTCDay(), 'narrow')))),
    [...users.values()].sort((x, y) => Number(y.me) - Number(x.me)).map(u => h('div', { class: 'mgrid-row', role: 'row' },
      h('span', { class: 'mgrid-name', role: 'rowheader' }, `${u.emoji || '🙂'} `, bdi(u.name), u.me ? h('small', null, ` (${t('group.you')})`) : null),
      weekly ? (() => {
        const r = u.rows.find(x => x.period_start <= d && x.period_end >= d);
        return h('span', { class: `mcell wide ${r?.status === 'done' ? 'done' : ''}` },
          r?.status === 'done' ? '✓' : r?.value != null ? `${fmtNum(r.value)}/${fmtNum(r.target)}` : r?.status === 'partial' ? '…' : '');
      })() : days.map(x => {
        const r = u.rows.find(y => y.period_start <= x && y.period_end >= x);
        const cls = !r ? 'none' : r.status === 'done' ? 'done' : r.status === 'partial' ? 'part' : r.status === 'off' ? 'off' : '';
        return h('span', { class: `mcell ${cls}`, role: 'cell', 'aria-label': `${fmtDate(x)}: ${r?.status || '-'}` },
          r?.status === 'done' ? '✓' : r?.status === 'off' ? '–' : '');
      }))));
}

function pauseSheet(activityId, refresh) {
  const from = h('input', { type: 'date', value: today(), min: today() });
  const until = h('input', { type: 'date', min: today() });
  const save = h('button', { class: 'btn primary block' }, t('act.pause'));
  const close = sheet(t('act.pause'), [field(t('act.pause_from'), from), field(t('act.pause_until'), until), save]);
  save.onclick = busy(save, async () => {
    await rpc('pause_activity', { p_activity: activityId, p_from: from.value, p_until: until.value || null });
    close(); refresh();
  });
}

// ───────── Create / edit ─────────
export async function activityFormView({ params, query, go }) {
  const editId = params?.[0];
  const page = h('div', { class: 'page form-page' });
  let existing = null;
  if (editId) existing = await q(sb.from('activities').select('*').eq('id', editId).single());

  const groups = S.workspaces.filter(w => w.type !== 'personal');
  const startWs = existing?.workspace_id || (query.ws && wsById(query.ws) ? query.ws : personalWs().id);

  const showForm = (seed) => page.replaceChildren(form(seed));

  // Template picker (new only)
  const picker = () => {
    let cat = 'all';
    const list = h('ul', { class: 'list' });
    const cats = CATEGORIES.filter(c => (S.profile.religious_content || !c.religious) && TEMPLATES.some(x => x.category === c.key));
    const renderList = () => list.replaceChildren(...TEMPLATES
      .filter(x => (S.profile.religious_content || x.category !== 'religion') && (cat === 'all' || x.category === cat))
      .map(tpl => h('li', null, h('button', { class: 'list-item', onclick: () => showForm(templatePayload(tpl, startWs)) },
        h('span', { class: 'act-icon' }, tpl.icon),
        h('span', { class: 'act-text' }, h('span', { class: 'act-name' }, templateName(tpl, getLocale())),
          h('span', { class: 'act-meta' }, [t('cat.' + tpl.category), describeRule(tpl.rule)].join(' · '))),
        icon('chev', 'ico dir')))));
    const chips = h('div', { class: 'chip-row scroll' },
      [{ key: 'all', icon: '' }, ...cats].map(c => {
        const b = h('button', { class: `chip ${c.key === cat ? 'on' : ''}`, onclick: () => {
          cat = c.key; chips.querySelectorAll('.chip').forEach(x => x.classList.remove('on')); b.classList.add('on'); renderList(); } },
          c.key === 'all' ? '✦' : `${c.icon} ${t('cat.' + c.key)}`);
        return b;
      }));
    renderList();
    page.replaceChildren(
      h('div', { class: 'page-head' }, h('h1', null, t('act.new'))),
      h('button', { class: 'btn primary block', onclick: () => showForm({ workspace_id: startWs, type: 'binary', rule: { kind: 'daily' }, icon: '✨', category: 'custom' }) },
        icon('plus'), t('act.custom')),
      h('h2', { class: 'section-title' }, t('act.templates')), chips, list);
  };

  const form = (seed) => {
    const st = {
      workspace_id: seed.workspace_id, name: seed.name || '', description: seed.description || '', icon: seed.icon || '✨',
      category: seed.category || 'custom', type: seed.type || 'binary', target: seed.target ?? '', unit: seed.unit || '',
      target_time: (seed.target_time || '23:00').slice(0, 5), checklist: [...(seed.checklist || [])],
      rule: JSON.parse(JSON.stringify(seed.rule || { kind: 'daily' })), start_date: seed.start_date || today(),
      end_date: seed.end_date || '', for_all_members: seed.for_all_members ?? true, share_level: 'status_only',
      template_key: seed.template_key || null,
    };
    const isEdit = !!existing;
    const name = h('input', { type: 'text', maxlength: '80', value: st.name, required: true, dir: 'auto', oninput: e => { st.name = e.target.value; } });
    const desc = h('textarea', { rows: '2', maxlength: '1000', dir: 'auto', oninput: e => { st.description = e.target.value; } }, st.description);

    const iconRow = h('div', { class: 'icon-picker', role: 'radiogroup' });
    const renderIcons = () => iconRow.replaceChildren(...[...new Set([st.icon, ...ICONS])].map(ic =>
      h('button', { type: 'button', role: 'radio', 'aria-checked': String(ic === st.icon), class: ic === st.icon ? 'on' : '',
        onclick: () => { st.icon = ic; renderIcons(); } }, ic)));
    renderIcons();

    const catSel = h('select', { onchange: e => { st.category = e.target.value; } },
      CATEGORIES.filter(c => S.profile.religious_content || !c.religious || c.key === st.category)
        .map(c => h('option', { value: c.key, selected: c.key === st.category }, `${c.icon} ${t('cat.' + c.key)}`)));

    const typeBox = h('div');
    const measureBox = h('div', { class: 'stack' });
    const renderMeasure = () => {
      const parts = [];
      if (['quantity', 'duration', 'counter'].includes(st.type) && st.rule.kind !== 'times_per_week') {
        const tgt = h('input', { type: 'number', inputmode: 'decimal', min: '1', step: 'any', value: String(st.target || ''), dir: 'ltr',
          oninput: e => { st.target = e.target.value; } });
        if (!st.unit) st.unit = t('unit.' + (UNITS_BY_TYPE[st.type]?.[0] || 'times'));
        const unit = h('input', { type: 'text', maxlength: '20', value: st.unit, list: 'unit-list', oninput: e => { st.unit = e.target.value; } });
        const dl = h('datalist', { id: 'unit-list' }, (UNITS_BY_TYPE[st.type] || []).map(u => h('option', { value: t('unit.' + u) })));
        parts.push(h('div', { class: 'row gap' }, field(t('act.target'), tgt), field(t('act.unit'), unit), dl));
      }
      if (st.type === 'time_target') {
        parts.push(field(t('act.target_time'), h('input', { type: 'time', value: st.target_time, dir: 'ltr', onchange: e => { st.target_time = e.target.value; } })));
      }
      if (st.type === 'checklist') {
        const listEl = h('ul', { class: 'items' });
        const renderItems = () => listEl.replaceChildren(...st.checklist.map((it, i) => h('li', { class: 'row gap' },
          h('input', { type: 'text', maxlength: '80', value: it, dir: 'auto', oninput: e => { st.checklist[i] = e.target.value; } }),
          h('button', { type: 'button', class: 'icon-btn', 'aria-label': t('act.delete'), onclick: () => { st.checklist.splice(i, 1); renderItems(); } }, icon('x')))));
        if (!st.checklist.length) st.checklist.push('');
        renderItems();
        parts.push(h('div', { class: 'field' }, h('span', { class: 'field-label' }, t('act.items')), listEl,
          h('button', { type: 'button', class: 'btn ghost small', disabled: isEdit && false,
            onclick: () => { if (st.checklist.length < 20) { st.checklist.push(''); renderItems(); listEl.lastChild?.querySelector('input')?.focus(); } } },
            icon('plus'), t('act.add_item'))));
      }
      measureBox.replaceChildren(...parts);
    };
    const renderType = () => {
      typeBox.replaceChildren(field(t('act.type'), isEdit
        ? h('input', { type: 'text', value: t('type.' + st.type), disabled: true })
        : h('select', { onchange: e => { st.type = e.target.value; st.unit = ''; if (st.type !== 'binary' && st.rule.kind === 'times_per_week') { st.rule = { kind: 'daily' }; renderSched(); } renderMeasure(); } },
            ['binary', 'quantity', 'duration', 'counter', 'time_target', 'checklist'].map(x => h('option', { value: x, selected: x === st.type }, t('type.' + x))))));
      renderMeasure();
    };

    const schedBox = h('div', { class: 'stack' });
    const renderSched = () => {
      const kinds = ['daily', 'weekdays', 'times_per_week', 'every_n_days', 'monthly', 'once'].filter(k => k !== 'times_per_week' || st.type === 'binary');
      const sel = h('select', { onchange: e => {
        const k = e.target.value;
        st.rule = k === 'weekdays' ? { kind: k, days: [0, 1, 2, 3, 4] } : k === 'times_per_week' ? { kind: k, count: 3 }
          : k === 'every_n_days' ? { kind: k, n: 2 } : k === 'monthly' ? { kind: k, day: 1 } : { kind: k };
        renderSched(); renderMeasure();
      } }, kinds.map(k => h('option', { value: k, selected: k === st.rule.kind }, t('sched.' + k))));
      const extra = [];
      if (st.rule.kind === 'weekdays') {
        const ws = S.profile.week_start ?? 6;
        extra.push(h('div', { class: 'day-toggles' }, Array.from({ length: 7 }, (_, i) => (ws + i) % 7).map(dw => {
          const on = st.rule.days.includes(dw);
          return h('button', { type: 'button', class: on ? 'on' : '', 'aria-pressed': String(on), onclick: () => {
            st.rule.days = on ? st.rule.days.filter(x => x !== dw) : [...st.rule.days, dw];
            if (!st.rule.days.length) st.rule.days = [dw];
            renderSched();
          } }, weekdayName(dw, 'short'));
        })));
      }
      const numIn = (key, min, max, label) => field(label, h('input', { type: 'number', min: String(min), max: String(max), value: String(st.rule[key]), dir: 'ltr',
        oninput: e => { st.rule[key] = Math.max(min, Math.min(max, parseInt(e.target.value, 10) || min)); } }));
      if (st.rule.kind === 'times_per_week') extra.push(numIn('count', 1, 7, t('act.weekly_target')));
      if (st.rule.kind === 'every_n_days') extra.push(numIn('n', 2, 365, t('sched.n')));
      if (st.rule.kind === 'monthly') extra.push(numIn('day', 1, 31, t('sched.day')));
      schedBox.replaceChildren(field(t('act.schedule'), sel), ...extra);
    };

    const start = h('input', { type: 'date', value: st.start_date, disabled: isEdit, onchange: e => { st.start_date = e.target.value; } });
    const end = h('input', { type: 'date', value: st.end_date, onchange: e => { st.end_date = e.target.value; } });

    const groupBox = h('div', { class: 'stack' });
    const renderGroup = () => {
      const w = wsById(st.workspace_id);
      groupBox.replaceChildren(...(w && w.type !== 'personal' && !isEdit ? [
        h('label', { class: 'check-line' }, h('input', { type: 'checkbox', checked: st.for_all_members, onchange: e => { st.for_all_members = e.target.checked; } }),
          h('span', null, t('act.for_all'), h('small', { class: 'field-hint block' }, t('act.for_all_hint')))),
        field(t('act.share'), segmented([{ value: 'status_only', label: t('act.share_status') }, { value: 'full', label: t('act.share_full') }],
          st.share_level, v => { st.share_level = v; })),
      ] : []));
    };
    const spaceSel = isEdit ? null : h('select', { onchange: e => { st.workspace_id = e.target.value; renderGroup(); } },
      [personalWs(), ...groups].map(w => h('option', { value: w.id, selected: w.id === st.workspace_id },
        w.type === 'personal' ? t('spaces.personal') : `${w.emoji || '👥'} ${w.name}`)));

    renderType(); renderSched(); renderGroup();

    const submit = h('button', { class: 'btn primary block', type: 'submit' }, isEdit ? t('act.save') : t('act.create'));
    const f = h('form', { class: 'stack', novalidate: true },
      h('div', { class: 'page-head' },
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': t('common.back'), onclick: () => isEdit ? go(`/activity/${editId}`) : picker() }, icon('back', 'ico dir')),
        h('h1', null, isEdit ? t('act.edit') : t('act.new'))),
      field(t('act.name'), name),
      h('div', { class: 'field' }, h('span', { class: 'field-label' }, t('act.icon')), iconRow),
      spaceSel ? field(t('act.space'), spaceSel) : null,
      groupBox,
      field(t('act.category'), catSel),
      typeBox, measureBox, schedBox,
      h('div', { class: 'row gap' }, field(t('act.start'), start), field(`${t('act.end')} (${t('common.optional')})`, end)),
      field(`${t('act.description')} (${t('common.optional')})`, desc),
      submit);

    f.addEventListener('submit', e => {
      e.preventDefault();
      busy(submit, async () => {
        if (!st.name.trim()) { name.focus(); throw { code: 'required' }; }
        const needsTarget = ['quantity', 'duration', 'counter'].includes(st.type) && st.rule.kind !== 'times_per_week';
        if (needsTarget && !(+st.target > 0)) throw { code: 'invalid_input' };
        const items = st.checklist.map(s => s.trim()).filter(Boolean);
        if (st.type === 'checklist' && !items.length) throw { code: 'invalid_input' };
        if (st.end_date && st.end_date < st.start_date) throw { code: 'invalid_input' };
        const p = {
          name: st.name.trim(), description: st.description.trim(), icon: st.icon, category: st.category,
          target: needsTarget ? String(+st.target) : '', unit: needsTarget ? st.unit.trim() : '',
          target_time: st.type === 'time_target' ? st.target_time : '', checklist: st.type === 'checklist' ? items : [],
          rule: st.rule, end_date: st.end_date || '',
        };
        if (isEdit) {
          await rpc('update_activity', { p_id: editId, p });
          toast(t('me.saved')); go(`/activity/${editId}`);
        } else {
          const id = await rpc('create_activity', { p: { ...p, workspace_id: st.workspace_id, type: st.type, start_date: st.start_date,
            template_key: st.template_key, for_all_members: st.for_all_members, share_level: st.share_level } });
          go(st.start_date <= today() ? '/today' : `/activity/${id}`);
        }
      })();
    });
    return f;
  };

  if (existing) showForm(existing); else picker();
  return page;
}
