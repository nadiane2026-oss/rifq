// RIFQ · Profile & settings, notifications
import { S, sb, q, rpc, uid, loadProfile, browserTz } from '../core.js';
import { t, setLocale, getLocale, LOCALES, weekdayName, fmtRelative } from '../i18n.js';
import { h, bdi, icon, field, segmented, toast, toastError, busy, confirmDialog, sheet, emptyState } from '../ui.js';
import { applyTheme, updateBadges } from '../app.js';

const AVATARS = ['🙂', '😊', '🌱', '🌿', '🌸', '🌙', '⭐', '☀️', '🦋', '🐢', '🦉', '📚', '🏃', '🎯', '💧', '🕊️'];

export async function meView({ refresh }) {
  const p = S.profile;
  const { data: { user } } = await sb.auth.getUser();

  const save = async (patch, { rerender = false } = {}) => {
    try {
      await q(sb.from('profiles').update(patch).eq('id', uid()));
      await loadProfile();
      if ('locale' in patch || 'numeral_system' in patch) setLocale(S.profile.locale, S.profile.numeral_system);
      toast(t('me.saved'));
      if (rerender) refresh();
    } catch (e) { toastError(e); }
  };

  // Profile
  const name = h('input', { type: 'text', maxlength: '60', value: p.display_name, dir: 'auto' });
  const nameBtn = h('button', { class: 'btn' }, t('common.save'));
  nameBtn.onclick = busy(nameBtn, async () => { if (name.value.trim()) await save({ display_name: name.value.trim() }); });
  const avatars = h('div', { class: 'icon-picker' });
  const renderAv = () => avatars.replaceChildren(...AVATARS.map(a => h('button', { type: 'button', class: a === (S.profile.avatar_emoji || '🙂') ? 'on' : '',
    onclick: async () => { await save({ avatar_emoji: a }); renderAv(); } }, a)));
  renderAv();

  // Preferences
  const zones = (() => { try { return Intl.supportedValuesOf('timeZone'); } catch { return [p.timezone]; } })();
  const tz = h('select', { dir: 'ltr', onchange: e => save({ timezone: e.target.value }) },
    [...new Set([p.timezone, browserTz(), ...zones])].map(z => h('option', { value: z, selected: z === p.timezone }, z.replaceAll('_', ' '))));
  const week = h('select', { onchange: e => save({ week_start: +e.target.value }) },
    [6, 0, 1].map(d => h('option', { value: String(d), selected: d === p.week_start }, weekdayName(d, 'long'))));
  const religious = h('input', { type: 'checkbox', checked: p.religious_content, onchange: e => save({ religious_content: e.target.checked }) });

  // Data rights
  const exportBtn = h('button', { class: 'btn' }, t('me.export'));
  exportBtn.onclick = busy(exportBtn, async () => {
    const data = await rpc('export_my_data');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: `rifq-export-${new Date().toISOString().slice(0, 10)}.json` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  const delBtn = h('button', { class: 'btn danger-ghost' }, t('me.delete'));
  delBtn.onclick = () => {
    const input = h('input', { type: 'text', dir: 'ltr', autocomplete: 'off' });
    const go = h('button', { class: 'btn danger block' }, t('me.delete_btn'));
    sheet(t('me.delete'), [h('p', null, t('me.delete_hint')), field(t('me.delete_type'), input), go]);
    go.onclick = busy(go, async () => {
      if (input.value.trim().toUpperCase() !== 'DELETE') { input.focus(); throw { code: 'invalid_input' }; }
      await rpc('delete_my_account');
      await sb.auth.signOut();
      location.hash = '/today'; location.reload();
    });
  };
  const outBtn = h('button', { class: 'btn ghost' }, t('auth.signout'));
  outBtn.onclick = busy(outBtn, async () => { await sb.auth.signOut(); location.hash = '/today'; });

  return h('div', { class: 'page settings' },
    h('div', { class: 'page-head' }, h('h1', null, t('me.title'))),
    h('section', { class: 'card-sec' }, h('h2', null, t('me.profile')),
      h('div', { class: 'row gap end' }, field(t('me.display_name'), name), nameBtn),
      h('div', { class: 'field' }, h('span', { class: 'field-label' }, t('me.emoji')), avatars),
      h('p', { class: 'muted small', dir: 'ltr' }, user?.email || '')),
    h('section', { class: 'card-sec' }, h('h2', null, t('me.preferences')),
      field(t('me.language'), segmented(LOCALES.map(l => ({ value: l.code, label: l.label })), getLocale(), v => save({ locale: v }, { rerender: true }))),
      field(t('me.numerals'), segmented([{ value: 'latn', label: t('me.numerals_latn') }, { value: 'arab', label: t('me.numerals_arab') }],
        p.numeral_system, v => save({ numeral_system: v }, { rerender: true }))),
      field(t('me.theme'), segmented(['system', 'light', 'dark'].map(m => ({ value: m, label: t('me.theme_' + m) })),
        localStorage.getItem('rifq.theme') || 'system', v => { localStorage.setItem('rifq.theme', v); applyTheme(v); })),
      field(t('me.week_start'), week),
      field(t('me.timezone'), tz),
      h('label', { class: 'check-line' }, religious, h('span', null, t('me.religious')))),
    h('section', { class: 'card-sec' }, h('h2', null, t('me.privacy')),
      h('p', { class: 'muted' }, t('me.privacy_note')),
      h('div', { class: 'stack' }, h('div', null, exportBtn, h('p', { class: 'field-hint' }, t('me.export_hint'))),
        h('div', null, delBtn, h('p', { class: 'field-hint' }, t('me.delete_hint'))))),
    outBtn,
    h('p', { class: 'muted small center' }, `RIFQ · ${t('app.tagline')}`));
}

export async function notificationsView() {
  const rows = await q(sb.from('notifications')
    .select('id, kind, data, read_at, created_at, workspace_id, actor:profiles!notifications_actor_id_fkey(display_name, avatar_emoji), workspace:workspaces(name, emoji)')
    .eq('user_id', uid()).order('created_at', { ascending: false }).limit(50));
  rpc('mark_notifications_read').then(() => { S.unread = 0; updateBadges(); }).catch(() => {});
  if (!rows.length) return h('div', { class: 'page' }, h('div', { class: 'page-head' }, h('h1', null, t('notif.title'))), emptyState(t('notif.empty')));
  const one = x => Array.isArray(x) ? x[0] : x;
  const EMO = { encourage: '💪', heart: '💚', applause: '👏', dua: '🤲' };
  return h('div', { class: 'page' },
    h('div', { class: 'page-head' }, h('h1', null, t('notif.title'))),
    h('ul', { class: 'feed' }, rows.map(n => {
      const actor = one(n.actor), ws = one(n.workspace);
      return h('li', { class: `feed-item ${n.read_at ? '' : 'unread'}` },
        h('span', { class: 'avatar' }, n.kind === 'reaction' ? (EMO[n.data?.kind] || '💚') : (actor?.avatar_emoji || '🙂')),
        h('div', { class: 'feed-body' },
          h('p', null, h('strong', null, bdi(actor?.display_name || '—')), ' ',
            t(n.kind === 'reaction' ? 'notif.reaction' : 'notif.member_joined'), ' ',
            ws ? h('a', { href: `#/g/${n.workspace_id}` }, `${ws.emoji || '👥'} `, bdi(ws.name)) : null),
          h('span', { class: 'muted small' }, fmtRelative(n.created_at))));
    })));
}
