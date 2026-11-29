# RIFQ · رِفْق

**Live:** https://rifq-web.vercel.app

**Grow together. Stay consistent. Live better. · معاً نلتزم، معاً نتطور.**

A social discipline platform: build habits privately or with friends. Each member keeps their own record, and you choose what others can see.
Arabic (RTL), French and English from day one.

## What works today (v0.1)

- Sign up / sign in / password reset (email + password), 16+ age confirmation
- Onboarding: language, optional religious content (off by default), time zone, starter activities
- **Today**: one-tap check-ins, quick-add amounts (water, pages, minutes), checklists, "N times per week" goals, rest/excused days, private notes, corrections to past days
- Schedules: every day, specific weekdays, N× per week, every N days, monthly, once, with start and end dates
- Pause and resume, archive, delete, edit (past history is never rewritten)
- **Calendar** heat map and per-activity stats ("kept in a row", where rest days never break the count; 30-day rate)
- **Groups**: invite link + 8-character code, shared activities with individual records, member progress grid, activity feed with supportive reactions, roles (owner/admin/member), correction window
- **Room** per group: everyone's progress today + live chat
- **Challenge a friend** (WhatsApp invite) and a **weekly ranking** per group; worship and character are never ranked
- Privacy per activity ("done/not done only" or "amounts too"); data export (JSON); account deletion with ownership hand-over
- 40 templates across 11 categories, with Islamic templates that contain names only (no religious text)
- Installable PWA, light/dark theme, Western or Eastern Arabic numerals, Hijri date (optional)

## Structure

```
web/                 The app: static PWA, no build step (HTML + CSS + ES modules)
  js/core.js         Supabase client, state, data loading, progress/streak logic
  js/i18n.js         ar / en / fr strings and Intl formatting
  js/templates.js    Activity templates
  js/views/*.js      Screens
supabase/migrations  Database schema, Row Level Security, all business logic (SQL)
supabase/tests       Database test suite (isolation, scheduling, completions)
tests/ui             Playwright end-to-end test (36 checks, ar/fr/en, mobile/desktop)
docs/                PRD, architecture, schema, security, design system, roadmap, decisions
```

## Security model

Every table has Row Level Security. Clients can only **read** what RLS allows, and every **write** goes
through a database function that re-checks permissions. Another member's records can only be seen
through share-level-aware functions. The publishable key in `web/js/config.js` is safe to ship.

## Deploy (Vercel)

1. vercel.com → *Add New → Project* → import this repository.
2. **Root Directory: `web`**. Framework preset: *Other*. No build command.
3. Deploy, then copy the URL (e.g. `https://rifq.vercel.app`).
4. Supabase dashboard → *Authentication → URL Configuration*:
   - **Site URL** = your Vercel URL
   - **Redirect URLs**: add your Vercel URL followed by `/**`

### Email confirmation (important)
Supabase's built-in email sender only delivers to your own team's addresses and is heavily rate-limited.
For real users, either:
- **Beta:** *Authentication → Sign In / Providers → Email* → turn off **Confirm email**, or
- **Production:** add a custom SMTP provider (e.g. Resend, Postmark) under *Authentication → Emails → SMTP Settings*.

## Run locally

```bash
python3 -m http.server 8765 -d web     # open http://localhost:8765
# UI tests (mocked backend):
npx playwright install chromium && node tests/ui/e2e.mjs
```

## Known limitations (v0.1)
- No push notifications or reminders yet (in-app notifications only)
- Offline: the app opens offline, but check-ins need a connection
- Sign in with Google, family space, teams, reading clubs and challenges are on the roadmap (`docs/ROADMAP.md`)
- Islamic template wording must be reviewed by a qualified person before public launch
