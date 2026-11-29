// RIFQ · App shell, router, boot
import { sb, S, rpc, loadProfile, loadWorkspaces, loadUnread, normalizeError } from './core.js';
import { t, setLocale, detectLocale } from './i18n.js';
import { h, icon, loading, errorView } from './ui.js';
import { authView, resetPasswordView, onboardingView } from './views/auth.js';
import { todayView, calendarView } from './views/today.js';
import { activitiesView, activityDetailView, activityFormView } from './views/activities.js';
import { spacesView, groupView, joinView } from './views/spaces.js';
import { meView, notificationsView } from './views/me.js';

const ROUTES = [
  [/^\/?$|^\/today$/, todayView, 'today'],
  [/^\/calendar$/, calendarView, 'calendar'],
  [/^\/activities$/, activitiesView, 'activities'],
  [/^\/new$/, activityFormView, 'activities'],
  [/^\/activity\/([\w-]+)\/edit$/, activityFormView, 'activities'],
  [/^\/activity\/([\w-]+)$/, activityDetailView, 'activities'],
  [/^\/spaces$/, spacesView, 'spaces'],
  [/^\/g\/([\w-]+)$/, groupView, 'spaces'],
  [/^\/join\/([A-Za-z0-9]+)$/, joinView, 'spaces'],
  [/^\/notifications$/, notificationsView, 'notifications'],
  [/^\/me$/, meView, 'me'],
];

export function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/today';
  const [path, qs] = raw.split('?');
  return { path, query: Object.fromEntries(new URLSearchParams(qs || '')) };
}

export const go = (path) => { if (location.hash !== '#' + path) location.hash = path; else route(); };

// ───────── Theme ─────────
export function applyTheme(mode = localStorage.getItem('rifq.theme') || 'system') {
  const dark = mode === 'dark' || (mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0E1412' : '#FBF8F1');
}

// ───────── Shell ─────────
const root = () => document.getElementById('app');
let main;

const NAV = [
  ['today', '/today', 'nav.today'],
  ['calendar', '/calendar', 'nav.calendar'],
  ['list', '/activities', 'nav.activities'],
  ['users', '/spaces', 'nav.spaces'],
  ['user', '/me', 'nav.me'],
];

function shell(active) {
  const link = ([ic, path, label], cls) => h('a', {
    href: '#' + path, class: `${cls} ${active === path.slice(1) ? 'active' : ''}`,
    'aria-current': active === path.slice(1) ? 'page' : null,
  }, icon(ic), h('span', null, t(label)));

  const bell = h('a', { href: '#/notifications', id: 'side-bell', class: `side-link ${active === 'notifications' ? 'active' : ''}` },
    icon('bell'), h('span', null, t('nav.notifications')),
    S.unread ? h('span', { class: 'badge' }, S.unread > 9 ? '9+' : String(S.unread)) : null);

  const side = h('nav', { class: 'sidebar', 'aria-label': 'RIFQ' },
    h('a', { href: '#/today', class: 'brand' }, h('span', { class: 'brand-mark', html: BRAND_SVG }), h('span', null, t('app.name'))),
    h('a', { href: '#/new', class: 'btn primary side-new' }, icon('plus'), t('act.new')),
    ...NAV.map(n => link(n, 'side-link')), bell);

  const bottom = h('nav', { class: 'bottomnav', 'aria-label': 'RIFQ' },
    link(NAV[0], 'tab'), link(NAV[1], 'tab'),
    h('a', { href: '#/new', class: 'tab tab-new', 'aria-label': t('act.new') }, icon('plus')),
    link(NAV[3], 'tab'), link(NAV[4], 'tab'));

  const topbar = h('header', { class: 'topbar' },
    h('a', { href: '#/today', class: 'brand' }, h('span', { class: 'brand-mark', html: BRAND_SVG }), h('span', null, t('app.name'))),
    h('a', { href: '#/notifications', id: 'top-bell', class: 'icon-btn', 'aria-label': t('nav.notifications') }, icon('bell'),
      S.unread ? h('span', { class: 'dot' }) : null));

  main = h('main', { id: 'main', class: 'main', tabindex: '-1' });
  root().replaceChildren(h('div', { class: 'layout' }, side, h('div', { class: 'content' }, topbar, offlineBanner(), main)), bottom);
}

export function updateBadges() {
  const side = document.getElementById('side-bell'), top = document.getElementById('top-bell');
  side?.querySelector('.badge')?.remove(); top?.querySelector('.dot')?.remove();
  if (S.unread) {
    side?.append(h('span', { class: 'badge' }, S.unread > 9 ? '9+' : String(S.unread)));
    top?.append(h('span', { class: 'dot' }));
  }
}

function offlineBanner() {
  return h('div', { class: `offline ${navigator.onLine ? '' : 'show'}`, id: 'offline', role: 'status' }, t('common.offline'));
}
addEventListener('online', () => document.getElementById('offline')?.classList.remove('show'));
addEventListener('offline', () => document.getElementById('offline')?.classList.add('show'));

export const BRAND_SVG = `<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="var(--forest-700)"/>
<path d="M16 25v-9" stroke="var(--ivory-50)" stroke-width="2" stroke-linecap="round"/>
<path d="M16 16c0-5 3.5-8.5 9-8.5 0 5-3.5 8.5-9 8.5z" fill="var(--gold-500)"/>
<path d="M16 18.5c0-3.8-2.8-6.5-7.5-6.5 0 3.8 2.8 6.5 7.5 6.5z" fill="var(--ivory-50)"/></svg>`;

// ───────── Router ─────────
let routeSeq = 0;
let leaveFns = [];
const onLeave = fn => leaveFns.push(fn);
export async function route() {
  const seq = ++routeSeq;
  leaveFns.splice(0).forEach(fn => { try { fn(); } catch {} });
  if (!S.session) return renderAuth();
  if (!S.profile?.onboarded) return renderBare(onboardingView);

  const { path, query } = parseHash();
  const match = ROUTES.map(([re, view, nav]) => ({ m: path.match(re), view, nav })).find(x => x.m);
  if (!match) return go('/today');
  shell(match.nav);
  main.replaceChildren(loading());
  try {
    const node = await match.view({ params: match.m.slice(1), query, go, refresh: route, onLeave });
    if (seq !== routeSeq) return;
    main.replaceChildren(node);
    main.focus({ preventScroll: true });
    scrollTo(0, 0);
  } catch (e) {
    if (seq !== routeSeq) return;
    main.replaceChildren(errorView(normalizeError(e), route));
  }
  loadUnread().then(() => { if (seq === routeSeq) updateBadges(); }).catch(() => {});
}

async function renderBare(view) {
  root().replaceChildren(h('main', { class: 'bare', id: 'main' }, loading()));
  try {
    const node = await view({ go, refresh: boot });
    root().querySelector('#main').replaceChildren(node);
  } catch (e) {
    root().querySelector('#main').replaceChildren(errorView(normalizeError(e), boot));
  }
}

function renderAuth() {
  const { path } = parseHash();
  const m = path.match(/^\/join\/([A-Za-z0-9]+)$/);
  if (m) try { localStorage.setItem('rifq.pendingJoin', m[1].toUpperCase()); } catch {}
  return renderBare(() => authView({ pendingJoin: m?.[1] }));
}

// ───────── Boot ─────────
export async function boot() {
  try {
    const { data } = await sb.auth.getSession();
    S.session = data.session;
    if (/access_token|error_description|type=recovery/.test(location.hash)) history.replaceState(null, '', location.pathname + '#/today');
    if (S.session) {
      await loadProfile();
      setLocale(S.profile.locale, S.profile.numeral_system);
      await loadWorkspaces();
      rpc('ensure_my_occurrences').catch(() => {});
      const pending = localStorage.getItem('rifq.pendingJoin');
      if (pending && S.profile.onboarded) {
        localStorage.removeItem('rifq.pendingJoin');
        if (!location.hash.includes('/join/')) location.hash = '/join/' + pending;
      }
    }
  } catch (e) {
    console.error(e);
    root().replaceChildren(h('main', { class: 'bare' }, errorView(normalizeError(e), boot)));
    return;
  }
  route();
}

let recovering = false;
sb.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') {
    recovering = true; S.session = session;
    renderBare(() => resetPasswordView({ done: () => { recovering = false; boot(); } }));
    return;
  }
  if (recovering) return;
  const had = !!S.session, has = !!session;
  S.session = session;
  if (event === 'SIGNED_OUT') { S.profile = null; S.workspaces = []; route(); }
  else if (!had && has) boot();
});

setLocale(detectLocale());
applyTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => applyTheme());
addEventListener('hashchange', route);

// Midnight rollover: refresh the day when the app returns to the foreground.
let lastDay = new Date().toDateString();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && S.session && new Date().toDateString() !== lastDay) {
    lastDay = new Date().toDateString();
    rpc('ensure_my_occurrences').finally(route);
  }
});

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

boot();
