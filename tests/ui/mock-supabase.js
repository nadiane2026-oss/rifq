// Test double for @supabase/supabase-js used ONLY by the Playwright UI tests.
// Real authorization/scheduling logic is tested against the live database separately.
const cfg = JSON.parse(localStorage.getItem('mock.cfg') || '{}');
const ME = 'u-me', OTHER = 'u-sara';
const todayStr = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Algiers' }).format(new Date());
const add = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
let seq = 1; const id = p => `${p}-${seq++}`;

const db = JSON.parse(localStorage.getItem('mock.db') || 'null') || {
  profiles: [{ id: ME, display_name: 'أمينة', avatar_emoji: '🌱', locale: cfg.locale || 'ar', timezone: 'Africa/Algiers', week_start: 6,
    numeral_system: 'latn', religious_content: false, onboarded: !!cfg.onboarded },
    { id: OTHER, display_name: 'Sara', avatar_emoji: '🌸', locale: 'fr', timezone: 'Europe/Paris', week_start: 1, numeral_system: 'latn', religious_content: false, onboarded: true }],
  workspaces: [{ id: 'ws-p', type: 'personal', name: 'Personal', owner_id: ME, correction_window_days: 7, created_at: '2026-01-01T00:00:00Z' }],
  workspace_members: [{ workspace_id: 'ws-p', user_id: ME, role: 'owner', joined_at: '2026-01-01T00:00:00Z' }],
  messages: [], activities: [], activity_assignments: [], occurrences: [], completions: [], invitations: [], notifications: [], feed: [],
};
const save = () => localStorage.setItem('mock.db', JSON.stringify(db));

function materialize(a, userId) {
  const asg = { id: id('as'), activity_id: a.id, user_id: userId, share_level: 'status_only', paused_from: null, paused_until: null };
  db.activity_assignments.push(asg);
  const t = todayStr();
  for (let i = -3; i <= 14; i++) {
    const d = add(t, i);
    if (d < a.start_date) continue;
    if (a.rule.kind === 'times_per_week') { if (i % 7 !== 0) continue; db.occurrences.push({ id: id('oc'), assignment_id: asg.id, activity_id: a.id, user_id: userId, period_start: d, period_end: add(d, 6), target: null, target_count: a.rule.count, override: null }); continue; }
    db.occurrences.push({ id: id('oc'), assignment_id: asg.id, activity_id: a.id, user_id: userId, period_start: d, period_end: d, target: a.target, target_count: null, override: null });
  }
}

const embed = {
  activity: o => db.activities.find(a => a.id === o.activity_id) || null,
  completion: o => db.completions.find(c => c.occurrence_id === o.id) || null,
  workspace: o => { const w = db.workspaces.find(w => w.id === o.workspace_id); return w || null; },
  profile: o => db.profiles.find(p => p.id === o.user_id) || null,
  actor: o => db.profiles.find(p => p.id === o.actor_id) || null,
};

class Query {
  constructor(table) { this.table = table; this.filters = []; this.op = 'select'; this.cols = '*'; this.opts = {}; }
  select(cols = '*', opts = {}) { if (this.op !== 'update') this.op = 'select'; this.cols = cols; this.opts = opts; return this; }
  update(patch) { this.op = 'update'; this.patch = patch; return this; }
  eq(c, v) { this.filters.push(r => r[c] === v); return this; }
  lte(c, v) { this.filters.push(r => r[c] <= v); return this; }
  gte(c, v) { this.filters.push(r => r[c] >= v); return this; }
  gt(c, v) { this.filters.push(r => r[c] > v); return this; }
  in(c, v) { this.filters.push(r => v.includes(r[c])); return this; }
  is(c, v) { this.filters.push(r => (r[c] ?? null) === v); return this; }
  order() { return this; } limit() { return this; }
  single() { this.one = 'single'; return this; } maybeSingle() { this.one = 'maybe'; return this; }
  run() {
    const rows = (db[this.table] || []).filter(r => this.filters.every(f => f(r)));
    if (this.op === 'update') { rows.forEach(r => Object.assign(r, this.patch)); save(); return { data: rows, error: null }; }
    const out = rows.map(r => {
      const o = { ...r };
      for (const k of Object.keys(embed)) if (new RegExp(`\\b${k}:`).test(this.cols)) o[k] = embed[k](r);
      return o;
    });
    if (this.opts.head) return { data: null, count: out.length, error: null };
    if (this.one === 'single') return out[0] ? { data: out[0], error: null } : { data: null, error: { message: 'not_found' } };
    if (this.one === 'maybe') return { data: out[0] || null, error: null };
    return { data: out, error: null };
  }
  then(res, rej) { return Promise.resolve(this.run()).then(res, rej); }
}

const rpcs = {
  ensure_my_occurrences: () => null,
  create_activity: ({ p }) => {
    const a = { id: id('ac'), workspace_id: p.workspace_id, owner_id: ME, template_key: p.template_key, category: p.category || 'custom', name: p.name,
      description: p.description || null, icon: p.icon || '✨', type: p.type, target: p.target ? +p.target : null, unit: p.unit || null,
      target_time: p.target_time || null, checklist: p.checklist || [], rule: p.rule, start_date: p.start_date || todayStr(), end_date: p.end_date || null,
      status: 'active', for_all_members: !!p.for_all_members, created_at: new Date().toISOString() };
    db.activities.push(a); materialize(a, ME);
    if (a.for_all_members) db.workspace_members.filter(m => m.workspace_id === a.workspace_id && m.user_id !== ME).forEach(m => materialize(a, m.user_id));
    save(); return a.id;
  },
  log_completion: ({ p_occurrence, p_done, p_value, p_delta, p_checked, p_note }) => {
    const o = db.occurrences.find(x => x.id === p_occurrence), a = db.activities.find(x => x.id === o.activity_id);
    let c = db.completions.find(x => x.occurrence_id === o.id);
    let v, tgt, checked = c?.checked || [];
    if (o.target_count) { tgt = o.target_count; v = p_value ?? ((c?.value || 0) + (p_delta ?? (p_done ? 1 : 0))); }
    else if (['binary', 'time_target'].includes(a.type)) { tgt = 1; v = (p_done ?? !c) ? 1 : 0; }
    else if (a.type === 'checklist') { checked = p_checked ?? checked; tgt = a.checklist.length; v = checked.length; }
    else { tgt = o.target || a.target; v = p_value ?? ((c?.value || 0) + (p_delta || 0)); }
    v = Math.max(0, v);
    if (v === 0 && !p_note) { db.completions = db.completions.filter(x => x.occurrence_id !== o.id); save(); return null; }
    if (!c) { c = { id: id('co'), occurrence_id: o.id, activity_id: a.id, user_id: ME }; db.completions.push(c); }
    Object.assign(c, { status: v >= tgt ? 'done' : 'partial', value: v, checked, note: p_note ?? c.note ?? null, logged_at: new Date().toISOString() });
    if (c.status === 'done') db.feed.push({ id: id('fd'), workspace_id: a.workspace_id, kind: 'completion', actor_id: ME, activity_id: a.id, created_at: new Date().toISOString() });
    save(); return c;
  },
  set_override: ({ p_occurrence, p_override }) => { db.occurrences.find(x => x.id === p_occurrence).override = p_override; save(); },
  create_group: ({ p_name, p_description, p_emoji }) => {
    const w = { id: id('ws'), type: 'group', name: p_name, description: p_description, emoji: p_emoji, owner_id: ME, correction_window_days: 7, rankings_enabled: true, created_at: new Date().toISOString() };
    db.workspaces.push(w);
    db.workspace_members.push({ workspace_id: w.id, user_id: ME, role: 'owner', joined_at: new Date().toISOString() },
      { workspace_id: w.id, user_id: OTHER, role: 'member', joined_at: new Date().toISOString() });
    db.invitations.push({ id: id('in'), workspace_id: w.id, code: 'K7PQ2MXA', revoked_at: null, expires_at: add(todayStr(), 14) + 'T00:00:00Z', created_at: new Date().toISOString() });
    db.notifications.push({ id: id('nt'), user_id: ME, kind: 'member_joined', actor_id: OTHER, workspace_id: w.id, data: {}, read_at: null, created_at: new Date().toISOString() });
    db.feed.push({ id: id('fd'), workspace_id: w.id, kind: 'joined', actor_id: OTHER, created_at: new Date().toISOString() });
    save(); return w.id;
  },
  group_today: ({ p_ws }) => db.activities.filter(a => a.workspace_id === p_ws).map(a => ({ activity_id: a.id,
    participants: db.activity_assignments.filter(x => x.activity_id === a.id).length, done_now: db.completions.filter(c => c.activity_id === a.id && c.status === 'done').length,
    i_participate: db.activity_assignments.some(x => x.activity_id === a.id && x.user_id === ME) })),
  group_feed: ({ p_ws }) => db.feed.filter(f => f.workspace_id === p_ws).reverse().map(f => {
    const p = db.profiles.find(x => x.id === f.actor_id), a = db.activities.find(x => x.id === f.activity_id);
    return { id: f.id, kind: f.kind, created_at: f.created_at, actor_id: f.actor_id, actor_name: p?.display_name, actor_emoji: p?.avatar_emoji,
      activity_name: a?.name, activity_icon: a?.icon, reactions: f.reactions || {}, mine: [] };
  }),
  group_progress: ({ p_activity }) => db.activity_assignments.filter(x => x.activity_id === p_activity).flatMap(asg => {
    const p = db.profiles.find(x => x.id === asg.user_id);
    return db.occurrences.filter(o => o.assignment_id === asg.id && o.period_start <= todayStr()).map(o => {
      const c = db.completions.find(x => x.occurrence_id === o.id);
      return { user_id: asg.user_id, display_name: p.display_name, avatar_emoji: p.avatar_emoji, is_me: asg.user_id === ME,
        period_start: o.period_start, period_end: o.period_end, status: c?.status || (o.override ? 'off' : null), value: c?.value ?? null, target: o.target };
    });
  }),
  toggle_reaction: ({ p_item, p_kind }) => { const f = db.feed.find(x => x.id === p_item); f.reactions = f.reactions || {}; f.reactions[p_kind] = (f.reactions[p_kind] || 0) + 1; save(); return true; },
  preview_invitation: ({ p_code }) => {
    const inv = db.invitations.find(i => i.code === p_code); if (!inv) throw { message: 'invalid_invitation' };
    const w = db.workspaces.find(x => x.id === inv.workspace_id);
    return { workspace_id: w.id, name: w.name, emoji: w.emoji, description: w.description, member_count: 2, already_member: true };
  },
  accept_invitation: ({ p_code }) => db.invitations.find(i => i.code === p_code).workspace_id,
  create_invitation: () => 'ZZZZ2222', revoke_invitation: () => null, update_group: () => null,
  mark_notifications_read: () => { db.notifications.forEach(n => n.read_at = new Date().toISOString()); save(); },
  set_share_level: () => null, join_activity: () => null, leave_activity: () => null,
  pause_activity: () => null, resume_activity: () => null, set_activity_archived: () => null, delete_activity: () => null,
  update_activity: () => null, leave_group: () => null,
  export_my_data: () => ({ profile: db.profiles[0] }),
  send_message: ({ p_ws, p_body }) => { const m = { id: id('ms'), workspace_id: p_ws, author_id: ME, body: p_body.trim(), created_at: new Date().toISOString() }; db.messages.push(m); save(); return m; },
  delete_message: ({ p_id }) => { db.messages = db.messages.filter(m => m.id !== p_id); save(); },
  group_room_today: ({ p_ws }) => db.workspace_members.filter(m => m.workspace_id === p_ws).map(m => {
    const p = db.profiles.find(x => x.id === m.user_id);
    const acts = db.activities.filter(a => a.workspace_id === p_ws).map(a => a.id);
    const done = db.completions.filter(c => c.user_id === m.user_id && acts.includes(c.activity_id) && c.status === 'done').length;
    return { user_id: m.user_id, display_name: p.display_name, avatar_emoji: p.avatar_emoji, is_me: m.user_id === ME, done, due: acts.length };
  }),
  share_activity_to_group: ({ p_activity, p_ws }) => {
    const a = db.activities.find(x => x.id === p_activity); a.workspace_id = p_ws; a.for_all_members = true;
    db.workspace_members.filter(m => m.workspace_id === p_ws && m.user_id !== ME).forEach(m => materialize(a, m.user_id));
    db.feed.push({ id: id('fd'), workspace_id: p_ws, kind: 'activity_created', actor_id: ME, activity_id: a.id, created_at: new Date().toISOString() });
    save();
  },
  group_leaderboard: ({ p_ws }) => db.workspace_members.filter(m => m.workspace_id === p_ws).map(m => {
    const p = db.profiles.find(x => x.id === m.user_id);
    const acts = db.activities.filter(a => a.workspace_id === p_ws && !['religion', 'character'].includes(a.category)).map(a => a.id);
    const done = db.completions.filter(c => c.user_id === m.user_id && acts.includes(c.activity_id) && c.status === 'done').length;
    return { user_id: m.user_id, display_name: p.display_name, avatar_emoji: p.avatar_emoji, is_me: m.user_id === ME, done, due: m.user_id === ME ? Math.max(done, 2) : 2 };
  }),
};

export function createClient() {
  const session = cfg.signedIn ? { user: { id: ME, email: 'amina@example.com' }, access_token: 'x' } : null;
  return {
    auth: {
      getSession: async () => ({ data: { session } }),
      getUser: async () => ({ data: { user: session?.user || null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signInWithPassword: async () => ({ error: { message: 'Invalid login credentials' } }),
      signUp: async () => ({ data: { session: null }, error: null }),
      signOut: async () => ({ error: null }),
      resetPasswordForEmail: async () => ({ error: null }),
      updateUser: async () => ({ error: null }),
    },
    from: table => new Query(table === 'feed_items' ? 'feed' : table),
    channel: () => { const ch = { on: () => ch, subscribe: cb => { setTimeout(() => cb?.('SUBSCRIBED'), 10); return ch; } }; return ch; },
    removeChannel: () => {},
    rpc: async (name, args) => {
      try { if (!rpcs[name]) throw { message: 'unknown rpc ' + name }; return { data: await rpcs[name](args || {}), error: null }; }
      catch (e) { return { data: null, error: { message: e.message || String(e) } }; }
    },
  };
}
