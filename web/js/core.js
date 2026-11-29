// RIFQ · Core: Supabase client, app state, API wrappers, date helpers
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

export const S = {
  session: null,
  profile: null,
  workspaces: [],      // workspaces I belong to, with my role
  unread: 0,
};

export const uid = () => S.session?.user?.id;

// ───────── Errors ─────────
const KNOWN = ['not_allowed','not_found','rate_limited','invalid_invitation','group_full','outside_window',
  'future_occurrence','already_completed','invalid_input','not_authenticated'];

export class AppError extends Error {
  constructor(code, raw) { super(code); this.code = code; this.raw = raw; }
}

export function normalizeError(e) {
  if (e instanceof AppError) return e;
  if (!navigator.onLine) return new AppError('offline', e);
  const msg = String(e?.message || e || '');
  const hit = KNOWN.find(k => msg.includes(k));
  if (hit) return new AppError(hit === 'not_authenticated' ? 'not_allowed' : hit, e);
  if (/invalid login credentials/i.test(msg)) return new AppError('invalid_login', e);
  if (/email not confirmed/i.test(msg)) return new AppError('email_not_confirmed', e);
  if (/already registered|already exists/i.test(msg)) return new AppError('user_exists', e);
  if (/password.*(at least|short|weak)/i.test(msg)) return new AppError('weak_password', e);
  if (/check constraint|violates|invalid input syntax/i.test(msg)) return new AppError('invalid_input', e);
  if (/failed to fetch|network/i.test(msg)) return new AppError('offline', e);
  console.error('[RIFQ]', e);
  return new AppError('generic', e);
}

export async function rpc(name, args = {}) {
  const { data, error } = await sb.rpc(name, args);
  if (error) throw normalizeError(error);
  return data;
}

export async function q(promise) {
  const { data, error } = await promise;
  if (error) throw normalizeError(error);
  return data;
}

const one = x => Array.isArray(x) ? (x[0] ?? null) : (x ?? null);

// ───────── Dates (all as 'YYYY-MM-DD' local calendar strings) ─────────
export function todayIn(tz) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  } catch { return new Date().toISOString().slice(0, 10); }
}
export const today = () => todayIn(S.profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone);
export function addDays(s, n) { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
export const dow = s => new Date(s + 'T12:00:00Z').getUTCDay();
export const diffDays = (a, b) => Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 864e5);
export const monthStart = s => s.slice(0, 8) + '01';
export const daysInMonth = s => new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7), 0)).getUTCDate();
export function addMonths(s, n) { const d = new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1 + n, 1, 12)); return d.toISOString().slice(0, 10); }
export function weekStartOf(s) { const ws = S.profile?.week_start ?? 6; return addDays(s, -((dow(s) - ws + 7) % 7)); }
export const browserTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };

// ───────── Data loading ─────────
export async function loadProfile() {
  S.profile = await q(sb.from('profiles').select('*').eq('id', uid()).single());
  return S.profile;
}

export async function loadWorkspaces() {
  const rows = await q(sb.from('workspace_members')
    .select('role, workspace:workspaces(id, type, name, emoji, description, owner_id, correction_window_days, rankings_enabled, created_at)')
    .eq('user_id', uid()));
  S.workspaces = rows.map(r => ({ ...one(r.workspace), role: r.role })).filter(w => w.id)
    .sort((a, b) => (a.type === 'personal' ? -1 : b.type === 'personal' ? 1 : a.created_at.localeCompare(b.created_at)));
  return S.workspaces;
}

export const personalWs = () => S.workspaces.find(w => w.type === 'personal');
export const wsById = id => S.workspaces.find(w => w.id === id);

export async function loadUnread() {
  const { count } = await sb.from('notifications').select('id', { count: 'exact', head: true })
    .eq('user_id', uid()).is('read_at', null);
  S.unread = count || 0;
  return S.unread;
}

const OCC_SELECT = 'id, period_start, period_end, target, target_count, override, activity_id, ' +
  'activity:activities(id, name, icon, type, target, unit, target_time, checklist, rule, status, category, workspace_id, owner_id), ' +
  'completion:completions(id, status, value, checked, note, logged_at)';

function shapeOcc(o) {
  return { ...o, activity: one(o.activity), completion: one(o.completion) };
}

export async function occurrencesOn(day) {
  const rows = await q(sb.from('occurrences').select(OCC_SELECT)
    .eq('user_id', uid()).lte('period_start', day).gte('period_end', day));
  return rows.map(shapeOcc).filter(o => o.activity && o.activity.status === 'active');
}

export async function occurrencesBetween(from, to, activityId) {
  let qb = sb.from('occurrences').select(OCC_SELECT).eq('user_id', uid())
    .lte('period_start', to).gte('period_end', from).order('period_start', { ascending: false });
  if (activityId) qb = qb.eq('activity_id', activityId);
  const rows = await q(qb);
  return rows.map(shapeOcc).filter(o => o.activity);
}

// ───────── Progress logic (shared by Today, Calendar, Detail) ─────────
export function progressOf(o) {
  const a = o.activity, c = o.completion;
  if (o.target_count) return { value: c?.value || 0, target: o.target_count };
  if (a.type === 'checklist') return { value: (c?.checked || []).length, target: a.checklist.length };
  if (a.type === 'binary' || a.type === 'time_target') return { value: c?.status === 'done' ? 1 : 0, target: 1 };
  return { value: Number(c?.value || 0), target: Number(o.target || a.target || 1) };
}

export const isDone = o => o.completion?.status === 'done';
export const isOff = o => !!o.override && !isDone(o);

// "Kept in a row": rest / excused / paused days never break it; an open period never breaks it.
export function streakOf(occs, day) {
  const sorted = [...occs].filter(o => o.period_start <= day).sort((a, b) => b.period_start.localeCompare(a.period_start));
  let n = 0;
  for (const o of sorted) {
    if (isDone(o)) { n++; continue; }
    if (o.override) continue;
    if (o.period_end >= day) continue;
    break;
  }
  return n;
}

export function rateOf(occs, day) {
  const eligible = occs.filter(o => o.period_start <= day && !isOff(o) && (o.period_end < day || isDone(o)));
  if (!eligible.length) return null;
  return eligible.filter(isDone).length / eligible.length;
}

// Can this occurrence still be edited? (mirrors the DB rule; the DB is the authority)
export function editable(o, day = today()) {
  if (o.period_start > day) return false;
  const ws = wsById(o.activity.workspace_id);
  if (!ws || ws.type === 'personal') return true;
  return diffDays(day, o.period_end) <= ws.correction_window_days;
}

export function canManageActivity(a) {
  const ws = wsById(a.workspace_id);
  return a.owner_id === uid() || (ws && ['owner', 'admin'].includes(ws.role));
}
