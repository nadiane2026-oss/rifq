// RIFQ · Authentication & onboarding
import { sb, S, rpc, uid, q, browserTz, loadProfile, personalWs, normalizeError } from '../core.js';
import { t, setLocale, getLocale, LOCALES } from '../i18n.js';
import { h, field, toast, toastError, busy, segmented } from '../ui.js';
import { TEMPLATES, templateName } from '../templates.js';
import { BRAND_SVG } from '../app.js';

function langSwitch(onChange) {
  return h('div', { class: 'lang-switch', role: 'group', 'aria-label': 'Language' },
    LOCALES.map(l => h('button', {
      type: 'button', class: l.code === getLocale() ? 'on' : '', lang: l.code,
      onclick: () => { setLocale(l.code); onChange(); },
    }, l.label)));
}

export function authView({ pendingJoin } = {}) {
  const wrap = h('div', { class: 'auth' });
  let mode = 'signin';

  const render = () => {
    const email = h('input', { type: 'email', autocomplete: 'email', required: true, inputmode: 'email', dir: 'ltr' });
    const password = h('input', { type: 'password', autocomplete: mode === 'signup' ? 'new-password' : 'current-password', required: true, minlength: '8', dir: 'ltr' });
    const name = h('input', { type: 'text', autocomplete: 'given-name', maxlength: '60', required: true });
    const adult = h('input', { type: 'checkbox', required: true });
    const msg = h('p', { class: 'form-msg', role: 'alert' });
    const submit = h('button', { class: 'btn primary block', type: 'submit' },
      t(mode === 'signup' ? 'auth.signup' : mode === 'forgot' ? 'auth.send_reset' : 'auth.signin'));

    const form = h('form', { class: 'stack', novalidate: true },
      mode === 'signup' ? field(t('auth.name'), name) : null,
      field(t('auth.email'), email),
      mode !== 'forgot' ? field(t('auth.password'), password, mode === 'signup' ? t('auth.password_hint') : null) : null,
      mode === 'signup' ? h('label', { class: 'check-line' }, adult, h('span', null, t('auth.adult'))) : null,
      msg, submit);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      msg.textContent = ''; msg.className = 'form-msg';
      if (!email.value || (mode !== 'forgot' && !password.value) || (mode === 'signup' && (!name.value.trim() || !adult.checked))) {
        msg.textContent = t('err.required'); return;
      }
      if (mode === 'signup' && password.value.length < 8) { msg.textContent = t('err.weak_password'); return; }
      submit.disabled = true;
      try {
        const redirect = location.origin + location.pathname;
        if (mode === 'signin') {
          const { error } = await sb.auth.signInWithPassword({ email: email.value.trim(), password: password.value });
          if (error) throw error;
        } else if (mode === 'signup') {
          const { data, error } = await sb.auth.signUp({
            email: email.value.trim(), password: password.value,
            options: {
              emailRedirectTo: redirect + (pendingJoin ? `#/join/${pendingJoin}` : ''),
              data: { display_name: name.value.trim(), locale: getLocale(), timezone: browserTz(), adult: true },
            },
          });
          if (error) throw error;
          if (!data.session) { msg.textContent = t('auth.check_email'); msg.className = 'form-msg ok'; }
        } else {
          const { error } = await sb.auth.resetPasswordForEmail(email.value.trim(), { redirectTo: redirect });
          if (error) throw error;
          msg.textContent = t('auth.reset_sent'); msg.className = 'form-msg ok';
        }
      } catch (err) {
        msg.textContent = t('err.' + normalizeError(err).code);
      } finally { submit.disabled = false; }
    });

    const switchTo = m => () => { mode = m; render(); };
    wrap.replaceChildren(
      h('div', { class: 'auth-top' }, langSwitch(render)),
      h('div', { class: 'auth-card' },
        h('div', { class: 'auth-brand' }, h('span', { class: 'brand-mark lg', html: BRAND_SVG }),
          h('h1', null, t('app.name')), h('p', { class: 'muted' }, t('app.tagline'))),
        pendingJoin ? h('p', { class: 'note' }, t('join.signin_first')) : null,
        form,
        h('div', { class: 'auth-links' },
          mode === 'signin' ? [
            h('button', { class: 'link', type: 'button', onclick: switchTo('forgot') }, t('auth.forgot')),
            h('p', null, t('auth.no_account'), ' ', h('button', { class: 'link', type: 'button', onclick: switchTo('signup') }, t('auth.signup'))),
          ] : h('p', null, t('auth.have_account'), ' ', h('button', { class: 'link', type: 'button', onclick: switchTo('signin') }, t('auth.signin'))))),
      h('p', { class: 'auth-foot muted' }, t('auth.welcome')));
    (mode === 'signup' ? name : email).focus?.();
  };
  render();
  return wrap;
}

export function resetPasswordView({ done }) {
  const pw = h('input', { type: 'password', autocomplete: 'new-password', minlength: '8', dir: 'ltr' });
  const btn = h('button', { class: 'btn primary block', type: 'submit' }, t('auth.save_password'));
  const form = h('form', { class: 'stack' }, field(t('auth.new_password'), pw, t('auth.password_hint')), btn);
  form.addEventListener('submit', e => {
    e.preventDefault();
    busy(btn, async () => {
      if (pw.value.length < 8) { toast(t('err.weak_password'), 'error'); return; }
      const { error } = await sb.auth.updateUser({ password: pw.value });
      if (error) throw normalizeError(error);
      toast(t('auth.password_updated'));
      done();
    })();
  });
  return h('div', { class: 'auth' }, h('div', { class: 'auth-card' },
    h('div', { class: 'auth-brand' }, h('span', { class: 'brand-mark lg', html: BRAND_SVG }), h('h1', null, t('app.name'))), form));
}

// ───────── Onboarding: language → religious content → time zone → first activities ─────────
export function onboardingView({ refresh }) {
  const st = { step: 0, religious: S.profile.religious_content, tz: S.profile.timezone || browserTz(), picks: new Set() };
  const wrap = h('div', { class: 'onboarding' });
  const zones = (() => { try { return Intl.supportedValuesOf('timeZone'); } catch { return [st.tz]; } })();

  const finish = async (btn, withPicks) => busy(btn, async () => {
    await q(sb.from('profiles').update({ locale: getLocale(), religious_content: st.religious, timezone: st.tz }).eq('id', uid()));
    const ws = personalWs();
    if (withPicks) for (const key of st.picks) {
      const tpl = TEMPLATES.find(x => x.key === key);
      await rpc('create_activity', { p: templatePayload(tpl, ws.id) });
    }
    await q(sb.from('profiles').update({ onboarded: true }).eq('id', uid()));
    await loadProfile();
    await rpc('ensure_my_occurrences');
    location.hash = '/today';
    refresh();
  })();

  const steps = [
    () => [h('h1', null, t('onb.language')),
      h('div', { class: 'choice-list' }, LOCALES.map(l => h('button', {
        class: `choice ${getLocale() === l.code ? 'on' : ''}`, lang: l.code,
        onclick: () => { setLocale(l.code, S.profile.numeral_system); st.step = 1; render(); },
      }, l.label)))],
    () => [h('h1', null, t('onb.religious_q')), h('p', { class: 'muted' }, t('onb.religious_hint')),
      h('div', { class: 'choice-list' },
        h('button', { class: `choice ${st.religious ? 'on' : ''}`, onclick: () => { st.religious = true; st.step = 2; render(); } }, t('onb.yes')),
        h('button', { class: `choice ${!st.religious ? 'on' : ''}`, onclick: () => { st.religious = false; st.picks.clear(); st.step = 2; render(); } }, t('onb.no')))],
    () => {
      const sel = h('select', { dir: 'ltr', onchange: e => { st.tz = e.target.value; } },
        zones.map(z => h('option', { value: z, selected: z === st.tz }, z.replaceAll('_', ' '))));
      return [h('h1', null, t('onb.timezone')), h('p', { class: 'muted' }, t('onb.timezone_hint')), field(t('onb.timezone'), sel),
        h('button', { class: 'btn primary block', onclick: () => { st.step = 3; render(); } }, t('onb.next'))];
    },
    () => {
      const list = TEMPLATES.filter(x => st.religious || x.category !== 'religion');
      const startBtn = h('button', { class: 'btn primary block' }, t('onb.start'));
      const skipBtn = h('button', { class: 'btn ghost block' }, t('onb.skip'));
      startBtn.onclick = () => finish(startBtn, true);
      skipBtn.onclick = () => finish(skipBtn, false);
      const chips = h('div', { class: 'chip-grid' }, list.map(tpl => {
        const b = h('button', { class: `chip ${st.picks.has(tpl.key) ? 'on' : ''}`, 'aria-pressed': String(st.picks.has(tpl.key)),
          onclick: () => { st.picks.has(tpl.key) ? st.picks.delete(tpl.key) : st.picks.add(tpl.key);
            b.classList.toggle('on'); b.setAttribute('aria-pressed', String(st.picks.has(tpl.key))); } },
          h('span', { class: 'chip-ico' }, tpl.icon), templateName(tpl, getLocale()));
        return b;
      }));
      return [h('h1', null, t('onb.pick')), h('p', { class: 'muted' }, t('onb.pick_hint')), chips,
        h('div', { class: 'stack sticky-actions' }, startBtn, skipBtn)];
    },
  ];

  const render = () => {
    wrap.replaceChildren(
      h('div', { class: 'onb-head' },
        st.step > 0 ? h('button', { class: 'link', onclick: () => { st.step--; render(); } }, t('common.back')) : h('span'),
        h('div', { class: 'dots', 'aria-label': `${t('onb.step')} ${st.step + 1}/4` },
          [0, 1, 2, 3].map(i => h('span', { class: i <= st.step ? 'on' : '' })))),
      h('div', { class: 'onb-body' }, steps[st.step]()));
  };
  render();
  return wrap;
}

export function templatePayload(tpl, workspaceId, extra = {}) {
  const loc = getLocale();
  return {
    workspace_id: workspaceId, template_key: tpl.key, category: tpl.category, name: templateName(tpl, loc),
    icon: tpl.icon, type: tpl.type, target: tpl.target ?? null, unit: tpl.unit ? t('unit.' + tpl.unit) : null,
    target_time: tpl.target_time ?? null, checklist: tpl.checklist ? tpl.checklist[loc] || tpl.checklist.en : [],
    rule: tpl.rule, ...extra,
  };
}
