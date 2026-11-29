// RIFQ · Spaces: list, group page (today, feed, members, settings), join
import { S, sb, q, rpc, uid, today, addDays, weekStartOf, loadWorkspaces, wsById, personalWs, occurrencesOn } from '../core.js';
import { t, fmtDate, fmtNum, fmtRelative, getLocale } from '../i18n.js';
import { h, bdi, icon, field, sheet, confirmDialog, toast, toastError, busy, emptyState, ring, chipPicker } from '../ui.js';
import { describeRule } from './activities.js';
import { checkRow } from './today.js';

const one = x => Array.isArray(x) ? (x[0] ?? null) : x;
const EMOJIS = ['👥', '📖', '🕌', '🏃', '📚', '🏡', '💼', '🎓', '🌱', '💧', '🤝', '⭐'];
const REACTIONS = [['encourage', '💪'], ['heart', '💚'], ['applause', '👏'], ['dua', '🤲']];

const inviteLink = code => `${location.origin}${location.pathname}#/join/${code}`;
const WA_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 2s.8 2.3 1 2.5c.1.2 1.6 2.5 4 3.5 1.5.6 2.1.7 2.8.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.2-.3-.2-.5-.3z"/></svg>';

// WhatsApp / native share / copy for one invitation code.
export function inviteButtons(ws, code) {
  const link = inviteLink(code);
  const msg = t('group.invite_msg', { name: ws.name, link });
  const wa = h('a', { class: 'btn wa', href: `https://wa.me/?text=${encodeURIComponent(msg)}`, target: '_blank', rel: 'noopener' },
    h('span', { class: 'ico', html: WA_SVG }), t('group.whatsapp'));
  const share = navigator.share ? h('button', { class: 'btn', onclick: () => navigator.share({ title: ws.name, text: msg }).catch(() => {}) }, icon('share'), t('group.share')) : null;
  const copy = h('button', { class: 'btn' }, icon('copy'), t('group.copy_link'));
  copy.onclick = async () => { try { await navigator.clipboard.writeText(link); toast(t('group.copied')); } catch { prompt('', link); } };
  return h('div', { class: 'row gap wrap' }, wa, share, copy);
}

async function activeInvite(wsId) {
  const rows = await q(sb.from('invitations').select('*').eq('workspace_id', wsId).is('revoked_at', null)
    .gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(1));
  return rows[0] || null;
}

export async function inviteSheet(ws) {
  let inv = await activeInvite(ws.id);
  if (!inv) { await rpc('create_invitation', { p_ws: ws.id }); inv = await activeInvite(ws.id); }
  sheet(t('group.invite'), [
    h('p', { class: 'muted' }, t('group.invite_hint', { d: fmtDate(inv.expires_at.slice(0, 10), { day: 'numeric', month: 'long' }) })),
    h('div', { class: 'invite-code', dir: 'ltr' }, inv.code.slice(0, 4) + ' ' + inv.code.slice(4)),
    inviteButtons(ws, inv.code)]);
}

// "Challenge a friend": create a group, move chosen personal activities into it, then invite.
export async function challengeSheet(go) {
  const pws = personalWs();
  const mine = await q(sb.from('activities').select('id, name, icon, category').eq('workspace_id', pws.id).eq('owner_id', uid()).eq('status', 'active').order('created_at'));
  const picked = new Set(mine.filter(a => !['religion', 'character'].includes(a.category)).slice(0, 3).map(a => a.id));
  const name = h('input', { type: 'text', maxlength: '80', value: t('challenge.default_name'), dir: 'auto' });
  const chips = chipPicker(mine.map(a => ({ id: a.id, icon: a.icon, label: a.name })), picked);
  const go2 = h('button', { class: 'btn primary block' }, '🏆 ', t('challenge.create'));
  const close = sheet(t('challenge.cta_title'), [field(t('spaces.group_name'), name),
    mine.length ? h('div', { class: 'field' }, h('span', { class: 'field-label' }, t('challenge.pick')), h('span', { class: 'field-hint' }, t('challenge.pick_hint')), chips) : null,
    go2]);
  go2.onclick = busy(go2, async () => {
    const wsId = await rpc('create_group', { p_name: name.value.trim() || t('challenge.default_name'), p_description: null, p_emoji: '🏆' });
    for (const id of picked) await rpc('share_activity_to_group', { p_activity: id, p_ws: wsId });
    await loadWorkspaces();
    close();
    go(`/g/${wsId}`);
    setTimeout(() => inviteSheet(wsById(wsId)).catch(toastError), 350);
  });
}

// ───────── Spaces list ─────────
export async function spacesView({ go }) {
  await loadWorkspaces();
  const groups = S.workspaces.filter(w => w.type !== 'personal');
  const counts = groups.length ? await q(sb.from('workspace_members').select('workspace_id').in('workspace_id', groups.map(g => g.id))) : [];
  const countOf = id => counts.filter(c => c.workspace_id === id).length;

  const newBtn = h('button', { class: 'btn primary' }, icon('plus'), t('spaces.new_group'));
  newBtn.onclick = () => newGroupSheet(go);
  const joinBtn = h('button', { class: 'btn' }, t('spaces.join'));
  joinBtn.onclick = () => joinCodeSheet(go);

  const chal = h('button', { class: 'btn primary' }, '🏆 ', t('challenge.button'));
  chal.onclick = busy(chal, () => challengeSheet(go));
  return h('div', { class: 'page' },
    h('div', { class: 'page-head' }, h('h1', null, t('spaces.title')), chal),
    h('ul', { class: 'list' }, h('li', null, h('a', { class: 'list-item', href: '#/activities' },
      h('span', { class: 'act-icon' }, '🔒'),
      h('span', { class: 'act-text' }, h('span', { class: 'act-name' }, t('spaces.personal')), h('span', { class: 'act-meta' }, t('spaces.personal_hint'))),
      icon('chev', 'ico dir')))),
    h('div', { class: 'section-head' }, h('h2', null, t('spaces.groups')), h('div', { class: 'row gap' }, joinBtn, newBtn)),
    groups.length ? h('ul', { class: 'list' }, groups.map(g => h('li', null, h('a', { class: 'list-item', href: `#/g/${g.id}` },
      h('span', { class: 'act-icon' }, g.emoji || '👥'),
      h('span', { class: 'act-text' }, h('span', { class: 'act-name' }, bdi(g.name)),
        h('span', { class: 'act-meta' }, `${t('spaces.members')}: ${fmtNum(countOf(g.id))} · ${t('group.role_' + g.role)}`)),
      icon('chev', 'ico dir')))))
      : emptyState(t('spaces.groups'), t('spaces.empty')));
}

function newGroupSheet(go) {
  let emoji = '👥';
  const name = h('input', { type: 'text', maxlength: '80', required: true, dir: 'auto' });
  const desc = h('textarea', { rows: '2', maxlength: '500', dir: 'auto' });
  const picker = h('div', { class: 'icon-picker' });
  const renderPicker = () => picker.replaceChildren(...EMOJIS.map(e => h('button', { type: 'button', class: e === emoji ? 'on' : '', onclick: () => { emoji = e; renderPicker(); } }, e)));
  renderPicker();
  const save = h('button', { class: 'btn primary block' }, t('spaces.create'));
  const close = sheet(t('spaces.new_group'), [field(t('spaces.group_name'), name), picker, field(t('spaces.group_desc'), desc), save]);
  save.onclick = busy(save, async () => {
    if (!name.value.trim()) { name.focus(); throw { code: 'required' }; }
    const id = await rpc('create_group', { p_name: name.value.trim(), p_description: desc.value.trim() || null, p_emoji: emoji });
    await loadWorkspaces();
    close(); go(`/g/${id}?tab=settings`);
  });
}

function joinCodeSheet(go) {
  const code = h('input', { type: 'text', maxlength: '8', autocapitalize: 'characters', dir: 'ltr', class: 'code-input', placeholder: 'ABCD2345' });
  const btn = h('button', { class: 'btn primary block' }, t('spaces.join_btn'));
  const close = sheet(t('spaces.join'), [field(t('spaces.code'), code), btn]);
  btn.onclick = () => {
    const c = code.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (c.length !== 8) { toast(t('err.invalid_invitation'), 'error'); return; }
    close(); go(`/join/${c}`);
  };
}

// ───────── Group page ─────────
export async function groupView({ params, query, go, refresh, onLeave }) {
  const id = params[0];
  if (!wsById(id)) await loadWorkspaces();
  const ws = wsById(id);
  if (!ws || ws.type === 'personal') { go('/spaces'); return h('div'); }
  const isAdmin = ['owner', 'admin'].includes(ws.role);
  const TABS = ['room', 'today', 'members', 'settings'];
  const tab = TABS.includes(query.tab) ? query.tab : 'room';
  const body = h('div', { class: 'tab-body' });

  const tabs = h('div', { class: 'tabs', role: 'tablist' }, TABS.map(k =>
    h('a', { role: 'tab', href: `#/g/${id}?tab=${k}`, class: k === tab ? 'on' : '', 'aria-selected': String(k === tab) }, t('group.' + k))));

  const page = h('div', { class: 'page group' },
    h('div', { class: 'group-head' },
      h('span', { class: 'group-emoji' }, ws.emoji || '👥'),
      h('div', { style: { flex: '1', minWidth: '0' } }, h('h1', null, bdi(ws.name)), ws.description ? h('p', { class: 'muted' }, bdi(ws.description)) : null),
      isAdmin ? (() => { const b = h('button', { class: 'btn primary small' }, icon('plus'), t('group.invite')); b.onclick = busy(b, () => inviteSheet(ws)); return b; })() : null),
    tabs, body);

  const renderers = { room: groupRoom, today: groupToday, feed: groupFeed, members: groupMembers, settings: groupSettings };
  body.append(await renderers[tab]({ ws, isAdmin, go, refresh, onLeave: onLeave || (() => {}) }));
  return page;
}

async function groupToday({ ws, refresh }) {
  const d = today();
  const [acts, stats, occs] = await Promise.all([
    q(sb.from('activities').select('*').eq('workspace_id', ws.id).eq('status', 'active').order('created_at')),
    rpc('group_today', { p_ws: ws.id }),
    occurrencesOn(d),
  ]);
  const statOf = aid => stats.find(s => s.activity_id === aid) || { participants: 0, done_now: 0, i_participate: false };
  const myOcc = aid => occs.find(o => o.activity_id === aid);
  const wrap = h('div', { class: 'stack' });
  if (ws.rankings_enabled) wrap.append(await leaderboard(ws));
  if (!acts.length) {
    wrap.append(emptyState(t('group.no_activities'), null, h('a', { class: 'btn primary', href: `#/new?ws=${ws.id}` }, icon('plus'), t('group.add_activity'))));
    return wrap;
  }
  wrap.append(h('ul', { class: 'act-list' }, acts.map(a => {
    const s = statOf(a.id), mine = myOcc(a.id);
    const summary = h('div', { class: 'group-stat' },
      ring(s.done_now, s.participants || 1, { size: 28, done: s.participants > 0 && s.done_now === s.participants }),
      h('span', null, `${fmtNum(s.done_now)}/${fmtNum(s.participants)} ${t('group.done_today')}`));
    if (mine) {
      const row = checkRow(mine, { day: d, onChange: refresh });
      row.querySelector('.act-text')?.append(summary);
      return row;
    }
    const jb = h('button', { class: 'btn small' }, t('act.join'));
    jb.onclick = busy(jb, async () => { await rpc('join_activity', { p_id: a.id }); refresh(); });
    return h('li', { class: 'act-row' },
      h('a', { class: 'act-main', href: `#/activity/${a.id}` }, h('span', { class: 'act-icon' }, a.icon),
        h('span', { class: 'act-text' }, h('span', { class: 'act-name' }, bdi(a.name)),
          h('span', { class: 'act-meta' }, `${describeRule(a.rule, a)} · ${t('group.not_joined')}`), summary)),
      jb);
  })));
  wrap.append(h('a', { class: 'btn ghost add-more', href: `#/new?ws=${ws.id}` }, icon('plus'), t('group.add_activity')));
  return wrap;
}

async function leaderboard(ws) {
  const d = today(), from = weekStartOf(d);
  const box = h('section', { class: 'board' }, h('div', { class: 'section-head' }, h('h2', null, '🏆 ', t('board.title')),
    h('span', { class: 'muted small' }, `${fmtDate(from, { day: 'numeric', month: 'short' })} – ${fmtDate(addDays(from, 6), { day: 'numeric', month: 'short' })}`)));
  let rows;
  try { rows = await rpc('group_leaderboard', { p_ws: ws.id, p_from: from, p_to: d }); }
  catch (e) { box.append(h('p', { class: 'muted' }, t('err.' + e.code))); return box; }
  if (rows.length < 2) {
    box.append(h('p', { class: 'muted' }, t('board.alone')));
    if (['owner', 'admin'].includes(ws.role)) {
      const inv = await activeInvite(ws.id);
      if (inv) box.append(inviteButtons(ws, inv.code));
    }
    return box;
  }
  const pct = r => r.due ? r.done / r.due : 0;
  rows.sort((a, b) => pct(b) - pct(a) || b.done - a.done || a.display_name.localeCompare(b.display_name));
  let rank = 0, prev = null;
  box.append(h('ol', { class: 'board-list' }, rows.map((r, i) => {
    const key = `${pct(r)}|${r.done}`;
    if (key !== prev) { rank = i + 1; prev = key; }
    const medal = r.done ? ({ 1: '🥇', 2: '🥈', 3: '🥉' }[rank] || fmtNum(rank)) : '·';
    return h('li', { class: `board-row ${r.is_me ? 'me' : ''}` },
      h('span', { class: 'board-rank' }, medal),
      h('span', { class: 'avatar sm' }, r.avatar_emoji || '🙂'),
      h('span', { class: 'board-main' },
        h('span', { class: 'board-name' }, bdi(r.display_name), r.is_me ? h('small', null, ` (${t('group.you')})`) : null),
        h('span', { class: 'board-bar' }, h('i', { style: { width: `${Math.round(pct(r) * 100)}%` } }))),
      h('span', { class: 'board-score' }, h('strong', null, r.due ? fmtNum(pct(r), { style: 'percent' }) : '—'),
        h('small', null, t('board.score', { d: fmtNum(r.done), t: fmtNum(r.due) }))));
  })), h('p', { class: 'muted small' }, t('board.note')));
  return box;
}


// ───────── Room: everyone's progress today + live chat (messages & completions) ─────────
const REACT_EMO = Object.fromEntries(REACTIONS);

async function groupRoom({ ws, isAdmin, onLeave }) {
  const [members, acts, msgs, feed] = await Promise.all([
    q(sb.from('workspace_members').select('user_id, profile:profiles(display_name, avatar_emoji)').eq('workspace_id', ws.id)),
    q(sb.from('activities').select('id, name, icon').eq('workspace_id', ws.id)),
    q(sb.from('messages').select('id, author_id, body, created_at').eq('workspace_id', ws.id).order('created_at', { ascending: false }).limit(80)),
    rpc('group_feed', { p_ws: ws.id, p_limit: 40 }),
  ]);
  const people = new Map(members.map(m => [m.user_id, one(m.profile) || {}]));
  const actMap = new Map(acts.map(a => [a.id, a]));
  const seen = new Set();

  // Progress strip
  const strip = h('div', { class: 'room-people', role: 'list' });
  const loadProgress = async () => {
    try {
      const rows = await rpc('group_room_today', { p_ws: ws.id });
      strip.replaceChildren(...rows.map(r => h('div', { class: `person ${r.is_me ? 'me' : ''}`, role: 'listitem',
        'aria-label': `${r.display_name}: ${r.done}/${r.due}` },
        h('div', { class: 'person-ring' }, ring(r.done, r.due || 1, { size: 58, done: r.due > 0 && r.done === r.due }),
          h('span', { class: 'person-emoji' }, r.avatar_emoji || '🙂')),
        h('span', { class: 'person-name' }, bdi(r.is_me ? t('group.you') : r.display_name)),
        h('span', { class: 'person-score' }, r.due ? `${fmtNum(r.done)}/${fmtNum(r.due)}` : '—'))));
    } catch {}
  };
  await loadProgress();

  // Chat list
  const list = h('ul', { class: 'chat', 'aria-live': 'polite' });
  const scroller = h('div', { class: 'chat-scroll' }, list);
  const empty = h('p', { class: 'muted center chat-empty' }, t('room.empty'));
  const atBottom = () => scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 80;
  const toBottom = () => { scroller.scrollTop = scroller.scrollHeight; };

  const timeOf = iso => new Intl.DateTimeFormat(document.documentElement.lang + '-u-nu-' + (S.profile.numeral_system || 'latn'), { hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

  const msgNode = m => {
    const mine = m.author_id === uid(), p = people.get(m.author_id) || {};
    const canDelete = mine || isAdmin;
    const li = h('li', { class: `msg ${mine ? 'mine' : ''}`, 'data-id': m.id },
      mine ? null : h('span', { class: 'avatar sm' }, p.avatar_emoji || '🙂'),
      h('div', { class: 'bubble' },
        mine ? null : h('span', { class: 'msg-author' }, bdi(p.display_name || '—')),
        h('p', { class: 'msg-body', dir: 'auto' }, m.body),
        h('span', { class: 'msg-time' }, timeOf(m.created_at))),
      canDelete ? h('button', { class: 'icon-btn subtle msg-del', 'aria-label': t('room.delete'), onclick: async () => {
        if (!await confirmDialog(t('room.delete_confirm'), { danger: true })) return;
        try { await rpc('delete_message', { p_id: m.id }); li.remove(); } catch (e) { toastError(e); }
      } }, icon('x')) : null);
    return li;
  };

  const eventNode = f => {
    const p = people.get(f.actor_id) || { display_name: f.actor_name, avatar_emoji: f.actor_emoji };
    const a = actMap.get(f.activity_id) || { name: f.activity_name, icon: f.activity_icon };
    const verb = f.kind === 'completion' ? t('feed.completed') : f.kind === 'joined' ? t('feed.joined') : t('feed.created');
    const counts = { ...(f.reactions || {}) }, mine = new Set(f.mine || []);
    const reacts = h('span', { class: 'event-reacts' });
    const kinds = REACTIONS.filter(([k]) => k !== 'dua' || S.profile.religious_content);
    const renderReacts = () => reacts.replaceChildren(...kinds.map(([k, e]) => {
      const b = h('button', { class: `react xs ${mine.has(k) ? 'on' : ''}`, 'aria-label': t('react.' + k), 'aria-pressed': String(mine.has(k)),
        disabled: f.actor_id === uid() }, e, counts[k] ? h('span', null, fmtNum(counts[k])) : null);
      b.onclick = async () => {
        try { const added = await rpc('toggle_reaction', { p_item: f.id, p_kind: k });
          counts[k] = Math.max(0, (counts[k] || 0) + (added ? 1 : -1)); added ? mine.add(k) : mine.delete(k); renderReacts(); }
        catch (e) { toastError(e); }
      };
      return b;
    }));
    renderReacts();
    return h('li', { class: `event ${f.kind}`, 'data-id': f.id },
      h('span', { class: 'event-line' }, `${p.avatar_emoji || '🙂'} `, h('strong', null, bdi(p.display_name || '—')), ` ${verb} `,
        a.name ? h('span', null, `${a.icon || ''} `, bdi(a.name)) : null, h('span', { class: 'msg-time' }, ` · ${timeOf(f.created_at)}`)),
      f.kind === 'completion' ? reacts : null);
  };

  const add = (item, { scroll = true } = {}) => {
    const key = (item._t || 'm') + item.id;
    if (seen.has(key)) return;
    seen.add(key);
    empty.remove();
    const stick = atBottom();
    list.append(item._t === 'f' ? eventNode(item) : msgNode(item));
    if (scroll && (stick || item.author_id === uid())) toBottom();
  };

  const timeline = [...msgs.map(m => ({ ...m, _t: 'm' })), ...feed.filter(f => f.kind !== 'activity_created').map(f => ({ ...f, _t: 'f' }))]
    .sort((x, y) => x.created_at.localeCompare(y.created_at));
  timeline.forEach(i => add(i, { scroll: false }));
  if (!timeline.length) list.after(empty);

  // Composer
  const input = h('textarea', { rows: '1', maxlength: '1000', dir: 'auto', placeholder: t('room.placeholder'), 'aria-label': t('room.placeholder') });
  const send = h('button', { class: 'btn primary send', type: 'submit', 'aria-label': t('room.send') }, icon('send', 'ico dir'));
  const grow = () => { input.style.height = 'auto'; input.style.height = Math.min(140, input.scrollHeight) + 'px'; };
  input.addEventListener('input', grow);
  const form = h('form', { class: 'composer' }, input, send);
  const submit = async () => {
    const body = input.value.trim();
    if (!body || send.disabled) return;
    send.disabled = true;
    try { const m = await rpc('send_message', { p_ws: ws.id, p_body: body }); input.value = ''; grow(); add({ ...m, _t: 'm' }); }
    catch (e) { toastError(e); }
    finally { send.disabled = false; input.focus(); }
  };
  form.addEventListener('submit', e => { e.preventDefault(); submit(); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(min-width: 900px)').matches) { e.preventDefault(); submit(); } });

  // Live updates
  const live = h('span', { class: 'live-dot', title: t('room.live') });
  let channel = null;
  try {
    channel = sb.channel(`room-${ws.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `workspace_id=eq.${ws.id}` },
        ({ new: m }) => add({ ...m, _t: 'm' }))
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' },
        ({ old }) => list.querySelector(`.msg[data-id="${old?.id}"]`)?.remove())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'feed_items', filter: `workspace_id=eq.${ws.id}` },
        ({ new: f }) => { if (f.kind !== 'activity_created') add({ ...f, _t: 'f', reactions: {}, mine: [] }); loadProgress(); })
      .subscribe(status => live.classList.toggle('on', status === 'SUBSCRIBED'));
  } catch {}
  const poll = setInterval(loadProgress, 30000);
  onLeave(() => { clearInterval(poll); if (channel) sb.removeChannel(channel); });

  requestAnimationFrame(toBottom);
  return h('div', { class: 'room' },
    h('div', { class: 'section-head' }, h('h2', null, t('room.today')), h('span', { class: 'muted small row gap' }, live, t('room.live'))),
    strip,
    ws.rankings_enabled ? h('a', { class: 'link small', href: `#/g/${ws.id}?tab=today` }, '🏆 ', t('board.title')) : null,
    scroller, form);
}

async function groupFeed({ ws }) {
  const items = await rpc('group_feed', { p_ws: ws.id, p_limit: 50 });
  if (!items.length) return emptyState(t('group.feed_empty'));
  const kinds = REACTIONS.filter(([k]) => k !== 'dua' || S.profile.religious_content);
  return h('ul', { class: 'feed' }, items.map(it => {
    const reacts = h('div', { class: 'reactions' });
    const counts = { ...it.reactions }, mine = new Set(it.mine || []);
    const renderReacts = () => reacts.replaceChildren(...kinds.map(([k, e]) => {
      const b = h('button', { class: `react ${mine.has(k) ? 'on' : ''}`, 'aria-pressed': String(mine.has(k)), 'aria-label': t('react.' + k),
        disabled: it.actor_id === uid() }, e, counts[k] ? h('span', null, fmtNum(counts[k])) : null);
      b.onclick = async () => {
        try {
          const added = await rpc('toggle_reaction', { p_item: it.id, p_kind: k });
          counts[k] = Math.max(0, (counts[k] || 0) + (added ? 1 : -1)); added ? mine.add(k) : mine.delete(k);
          renderReacts();
        } catch (e) { toastError(e); }
      };
      return b;
    }));
    renderReacts();
    const verb = it.kind === 'completion' ? t('feed.completed') : it.kind === 'joined' ? t('feed.joined') : t('feed.created');
    return h('li', { class: 'feed-item' },
      h('span', { class: 'avatar' }, it.actor_emoji || '🙂'),
      h('div', { class: 'feed-body' },
        h('p', null, h('strong', null, bdi(it.actor_name || '—')), ' ', verb, ' ',
          it.activity_name ? h('span', { class: 'feed-act' }, `${it.activity_icon || ''} `, bdi(it.activity_name)) : null),
        h('span', { class: 'muted small' }, fmtRelative(it.created_at)),
        it.kind === 'completion' ? reacts : null));
  }));
}

async function groupMembers({ ws, isAdmin, refresh }) {
  const rows = await q(sb.from('workspace_members').select('user_id, role, joined_at, profile:profiles(display_name, avatar_emoji)')
    .eq('workspace_id', ws.id).order('joined_at'));
  const isOwner = ws.role === 'owner';
  return h('ul', { class: 'list' }, rows.map(r => {
    const p = one(r.profile) || {};
    const me = r.user_id === uid();
    const canRemove = !me && (isOwner || (ws.role === 'admin' && r.role === 'member'));
    const canRole = isOwner && !me && r.role !== 'owner';
    const more = (canRemove || canRole) ? h('button', { class: 'icon-btn subtle', 'aria-label': t('common.more'), onclick: () => {
      const btns = [];
      if (canRole) {
        const rb = h('button', { class: 'btn block' }, r.role === 'admin' ? t('group.make_member') : t('group.make_admin'));
        rb.onclick = busy(rb, async () => { await rpc('set_member_role', { p_ws: ws.id, p_user: r.user_id, p_role: r.role === 'admin' ? 'member' : 'admin' }); close(); refresh(); });
        btns.push(rb);
      }
      if (canRemove) {
        const xb = h('button', { class: 'btn danger-ghost block' }, t('group.remove'));
        xb.onclick = busy(xb, async () => {
          if (!await confirmDialog(t('group.remove_confirm'), { danger: true })) return;
          await rpc('remove_member', { p_ws: ws.id, p_user: r.user_id }); close(); refresh();
        });
        btns.push(xb);
      }
      const close = sheet(p.display_name || '', h('div', { class: 'stack' }, btns));
    } }, icon('more')) : null;
    return h('li', { class: 'list-item static' },
      h('span', { class: 'avatar' }, p.avatar_emoji || '🙂'),
      h('span', { class: 'act-text' }, h('span', { class: 'act-name' }, bdi(p.display_name || '—'), me ? h('small', null, ` (${t('group.you')})`) : null),
        h('span', { class: 'act-meta' }, `${t('group.role_' + r.role)} · ${fmtDate(r.joined_at.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' })}`)),
      more);
  }));
}

async function groupSettings({ ws, isAdmin, go, refresh }) {
  const wrap = h('div', { class: 'stack' });
  if (isAdmin) {
    const invites = await q(sb.from('invitations').select('*').eq('workspace_id', ws.id).is('revoked_at', null)
      .gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }));
    const sec = h('section', { class: 'card-sec' }, h('h2', null, t('group.invite')));
    const inv = invites[0];
    if (inv) {
      const revoke = h('button', { class: 'btn ghost small' }, t('group.revoke'));
      revoke.onclick = busy(revoke, async () => { await rpc('revoke_invitation', { p_id: inv.id }); refresh(); });
      sec.append(
        h('p', { class: 'muted' }, t('group.invite_hint', { d: fmtDate(inv.expires_at.slice(0, 10), { day: 'numeric', month: 'long' }) })),
        h('div', { class: 'invite-code', dir: 'ltr' }, inv.code.slice(0, 4) + ' ' + inv.code.slice(4)),
        inviteButtons(ws, inv.code), revoke);
    }
    const nb = h('button', { class: 'btn ghost small' }, icon('plus'), t('group.new_code'));
    nb.onclick = busy(nb, async () => { await rpc('create_invitation', { p_ws: ws.id }); refresh(); });
    sec.append(nb);
    wrap.append(sec);

    const name = h('input', { type: 'text', maxlength: '80', value: ws.name, dir: 'auto' });
    const desc = h('textarea', { rows: '2', maxlength: '500', dir: 'auto' }, ws.description || '');
    const win = h('input', { type: 'number', min: '0', max: '365', value: String(ws.correction_window_days), dir: 'ltr' });
    const rank = h('input', { type: 'checkbox', checked: ws.rankings_enabled });
    const save = h('button', { class: 'btn primary' }, t('common.save'));
    save.onclick = busy(save, async () => {
      await rpc('update_group', { p_ws: ws.id, p: { name: name.value, description: desc.value, rankings_enabled: rank.checked,
        correction_window_days: String(Math.max(0, Math.min(365, +win.value || 0))) } });
      await loadWorkspaces(); toast(t('me.saved')); refresh();
    });
    wrap.append(h('section', { class: 'card-sec' }, h('h2', null, t('group.details')),
      field(t('spaces.group_name'), name), field(t('spaces.group_desc'), desc),
      h('label', { class: 'check-line' }, rank, h('span', null, t('group.rankings'), h('small', { class: 'field-hint block' }, t('group.rankings_hint')))),
      field(t('group.window'), win), save));
  }
  const leave = h('button', { class: 'btn danger-ghost' }, t('group.leave'));
  leave.onclick = busy(leave, async () => {
    if (!await confirmDialog(t('group.leave_confirm'), { danger: true, okLabel: t('group.leave') })) return;
    await rpc('leave_group', { p_ws: ws.id });
    await loadWorkspaces(); go('/spaces');
  });
  wrap.append(leave);
  return wrap;
}

// ───────── Join ─────────
export async function joinView({ params, go }) {
  const code = params[0].toUpperCase();
  try { localStorage.removeItem('rifq.pendingJoin'); } catch {}
  let info;
  try { info = await rpc('preview_invitation', { p_code: code }); }
  catch (e) {
    return h('div', { class: 'page narrow' }, emptyState(t('join.title'), t('err.' + e.code),
      h('a', { class: 'btn', href: '#/spaces' }, t('nav.spaces'))));
  }
  const btn = h('button', { class: 'btn primary block' }, info.already_member ? t('join.open') : t('join.accept'));
  btn.onclick = busy(btn, async () => {
    const wsId = info.already_member ? info.workspace_id : await rpc('accept_invitation', { p_code: code });
    await loadWorkspaces();
    go(`/g/${wsId}`);
  });
  return h('div', { class: 'page narrow' },
    h('div', { class: 'join-card' },
      h('p', { class: 'eyebrow' }, t('join.title')),
      h('span', { class: 'group-emoji xl' }, info.emoji || '👥'),
      h('h1', null, bdi(info.name)),
      info.description ? h('p', { class: 'muted' }, bdi(info.description)) : null,
      h('p', null, `${t('join.members')}: ${fmtNum(info.member_count)}`),
      info.already_member ? h('p', { class: 'note' }, t('join.already')) : null,
      btn,
      h('p', { class: 'muted small' }, t('me.privacy_note'))));
}
