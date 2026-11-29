# RIFQ — Architecture

Status: Draft v0.1 · Library versions are pinned at Stage 3 after checking each library's current official documentation (no versions are claimed here).

---

## 1. System overview

```mermaid
flowchart LR
  subgraph Client
    PWA[Next.js PWA<br/>RSC + client islands<br/>Service Worker + IndexedDB queue]
    Native[(Future: Expo / React Native)]
  end
  subgraph Vercel
    Next[Next.js server<br/>Server Components / Server Actions<br/>Route Handlers]
  end
  subgraph Supabase
    Auth[Supabase Auth]
    PG[(PostgreSQL<br/>RLS · triggers · RPC)]
    RT[Realtime]
    ST[Storage]
    EF[Edge Functions<br/>materializer · reminders · push · export]
    Cron[pg_cron]
  end
  Email[Transactional email provider]
  Push[Browser push services<br/>Web Push / VAPID]

  PWA --> Next
  Next -->|user JWT — RLS applies| PG
  PWA -->|realtime subscriptions, user JWT| RT
  Native -.->|direct, user JWT — RLS applies| PG
  Cron --> EF
  EF -->|service role, narrow scope| PG
  EF --> Push
  EF --> Email
  Auth --> Email
```

### The rule that shapes everything
**All authorization and data-integrity rules live in PostgreSQL**: RLS policies, constraints, triggers and narrowly scoped RPC functions. Next.js Server Actions are a thin convenience layer, not a security boundary. This keeps a future native app (which talks to Supabase directly) exactly as safe as the web app, and it satisfies "never rely on frontend checks".

## 2. Repository layout (pnpm workspaces, no Turborepo until build times justify it)

```
rifq/
├─ apps/
│  └─ web/                     Next.js App Router
│     ├─ app/[locale]/(auth)/…   sign-in, sign-up, reset, callback
│     ├─ app/[locale]/(onboarding)/…
│     ├─ app/[locale]/(app)/today | calendar | activities | spaces | s/[workspaceId] | notifications | me | settings
│     ├─ app/[locale]/join/[token]
│     ├─ app/[locale]/admin/…    (protected, separate layout)
│     ├─ features/<domain>/      server actions, queries, components per domain
│     └─ sw/                     service worker source
├─ packages/
│  ├─ domain/      PURE TypeScript, no React/Next/Supabase imports:
│  │               schedule engine, period math, streak calculator,
│  │               permission matrix, entitlement evaluation, zod schemas
│  ├─ ui/          design-system components (tokens, primitives, patterns)
│  ├─ i18n/        message catalogs ar/en/fr + ICU helpers + numeral/calendar utils
│  └─ db/          generated Supabase types, typed query helpers
├─ supabase/
│  ├─ migrations/  ordered SQL migrations (the only way to change schema)
│  ├─ seed/        categories, templates, translations (reviewed content)
│  ├─ tests/       pgTAP tests for RLS, constraints, triggers
│  └─ functions/   Edge Functions (Deno)
└─ docs/           these documents + CHANGELOG.md + ADRs
```

`packages/domain` is the asset a future native app reuses as is.

## 3. Domain modules

| Module | Responsibility | Lives in |
|---|---|---|
| Identity | profiles, preferences, settings, account lifecycle | DB + `features/identity` |
| Workspaces | personal / group (MVP), family / team (P2), membership, roles, invitations | DB + `features/workspaces` |
| Activity engine | activities, schedules (versioned), assignments, occurrences | DB + `domain/schedule` |
| Tracking | completions, entries, checklist ticks, audit events, excuses, pauses | DB + `domain/tracking` |
| Social | feed items, reactions, comments, reports | DB + `features/social` |
| Notifications | inbox, reminders, push subscriptions, delivery outbox, quiet hours | DB + Edge Functions |
| Content | categories, templates, translations, religious source refs | DB seed + admin |
| Entitlements | plans, features, limits (no payments in MVP) | DB + `domain/entitlements` |
| Admin & safety | admin console, reports, audit logs | DB + `/admin` |

## 4. Rendering and data flow

- **Reads:** React Server Components use `@supabase/ssr` with the user's cookie session, so **RLS applies to every query**. Each page streams with Suspense.
- **Writes:** Server Actions validate input (zod schemas from `packages/domain`), then call Supabase *as the user*. The database enforces the rules again. The client uses optimistic updates for check-ins.
- **Service role key:** used only inside Edge Functions and admin route handlers, never in a user-request code path. It sits behind an explicit `server-only` module boundary, and CI greps for misuse.
- **Realtime:** limited to group feeds and the group "today" panel (postgres_changes filtered by workspace, RLS-checked). Everything else is request/response, which keeps connection costs predictable.

## 5. Schedule and occurrence engine (the hardest correctness problem)

### 5.1 Schedule representation
A **typed discriminated union** stored as validated JSONB, not RFC 5545 RRULE strings:

```ts
type ScheduleRule =
  | { kind: 'daily' }
  | { kind: 'weekdays'; days: Weekday[] }            // Mon/Wed/Fri
  | { kind: 'times_per_period'; count: number; period: 'week' | 'month' } // "3× per week"
  | { kind: 'weekly'; day?: Weekday }                 // once per week (any day, or a fixed day)
  | { kind: 'monthly'; dayOfMonth: number | 'last' }
  | { kind: 'every_n_days'; n: number }
  | { kind: 'once'; date: LocalDate }
  | { kind: 'range_daily'; from: LocalDate; to: LocalDate };
```
Why not RRULE: "X times per week" is a *quota over a period*, which RRULE cannot express. The supported set is small enough to test exhaustively, and we avoid depending on a weakly maintained library. RRULE-level custom recurrence can be added later as one more variant. *(ADR-006)*

### 5.2 Occurrences = periods, not just dates
Every occurrence has `period_start`/`period_end` (local dates) and a `slot`:
- daily → period = 1 day
- weekdays → 1 day, only on the chosen days
- times_per_period → **one occurrence per week/month with `target_count`**. No fake daily rows.
- multiple slots per day (e.g. 5 prayers as one activity) → `slot` 0..n. *(We recommend separate activities per prayer for clarity. Slots support "drink water 8×".)*

### 5.3 Time zones *(ADR-007)*
- **Floating** activities (most habits): a period is the *member's* local day in *their* profile time zone. A Tokyo member and an Algiers member in the same "read daily" group each get their own local day.
- **Anchored** activities (attendance, a 20:00 group call): a fixed instant in the activity's `anchor_timezone`, shown converted for each member.
- If a user changes time zone, occurrences already created stay as they are and new ones follow the new zone. Travel never deletes or duplicates days.
- Test fixtures include DST zones (Europe/Paris), a non-DST zone (Africa/Algiers), and **Africa/Casablanca**, which shifts its offset during Ramadan.

### 5.4 Materialization *(ADR-008)*
- A **rolling window**: occurrences exist from the activity start (or the last materialized date) up to **today + 14 days** for each active assignment.
- Generated by `packages/domain` logic in two places: (a) synchronously when an activity or assignment is created or its schedule changes, and (b) in an hourly Edge Function job.
- **Idempotency is guaranteed by the database:** `UNIQUE (assignment_id, period_start, slot)` plus `INSERT … ON CONFLICT DO NOTHING`. Running the job twice is harmless.
- Pauses and excuses are stored as **overrides** on occurrences. They never delete history.

### 5.5 Completion model
- `activity_completions`: at most **one row per occurrence** (UNIQUE `occurrence_id`). It holds the status and the current value.
- `completion_entries`: an append-only log of increments (water +250 ml, +5 pages). The completion's value is the sum of its entries, maintained by a trigger in the same transaction (a documented exception to "no derived authoritative data", needed for correctness under concurrency).
- `completion_events`: an immutable audit trail written by trigger.
- Streaks and stats are **computed** by `domain/streaks` from occurrences and completions, with an optional cache table that can be rebuilt at any time.

## 6. Notifications pipeline

```
reminders (user, local time, days) ──► next_fire_at (UTC, recomputed on change / after firing)
pg_cron every 1 min ──► Edge Fn `dispatch-reminders`
   select due reminders FOR UPDATE SKIP LOCKED
   → apply quiet hours + daily cap + "already completed? skip"
   → insert notifications (dedupe_key UNIQUE)
   → send Web Push (VAPID) → record delivery / prune dead subscriptions (404/410)
```
- **Web Push on iOS** works only when the PWA is added to the home screen (iOS 16.4+). The UI explains this. In-app notifications always work.
- **Email** in the MVP: auth emails only, through a custom SMTP provider. Weekly summaries come in Phase 2.
- The "skip if already completed" rule is the main defence against spam.

## 7. PWA and offline

- Service worker built with a maintained Next.js integration (candidate: Serwist, to be verified at Stage 3). It precaches the app shell and caches the latest "today" payload.
- Offline check-ins go to an IndexedDB queue with a `client_id` (UUIDv7) and are replayed when back online. The server enforces `UNIQUE(client_id)`. Conflicts resolve as: the server row wins, and the client shows the reconciled value.
- Things that can't be done offline (create a group, join) are disabled with a clear explanation. No dead buttons.

## 8. Internationalization

- `next-intl` (verify the current App Router support at Stage 3) with locale-prefixed routes `/ar`, `/en`, `/fr`. Negotiated from the browser on first visit, stored in the profile afterwards.
- `<html lang dir>` is set per locale. Tailwind **logical utilities only** (`ms-*`, `pe-*`, `start-*`, `text-start`). A lint rule bans `ml-/mr-/left-/right-` in app code.
- ICU messages with plural rules. Arabic needs all six plural categories (zero/one/two/few/many/other).
- `Intl.DateTimeFormat` / `Intl.NumberFormat` with `-u-nu-latn` or `-u-nu-arab` depending on the user's preference. An optional Hijri date display uses the `islamic-umalqura` calendar.
- DB content (categories, templates) is translated through `*_translations` tables, not message files, so admins can manage it.

## 9. Entitlements (freemium-ready, no payments)

`plans` → `plan_features(feature_key, limit)` → `subscriptions(subject)`. Every check goes through **one function** (`app.entitlement(subject, feature_key)` in SQL, `can(feature)` in TS). Limits are never hardcoded in components. In the MVP everyone is on `free`, with generous limits stored as data.

## 10. Environments and delivery

| Env | Purpose | Data |
|---|---|---|
| local | Supabase CLI (Docker) + `next dev` | seed |
| preview | Vercel preview per PR + Supabase branch or staging project | seed |
| staging | pre-release | anonymised seed |
| production | after your explicit approval | real |

CI (GitHub Actions): typecheck → lint → unit (Vitest) → pgTAP (RLS) → build → Playwright (preview URL). Migrations run only through the Supabase CLI.

Observability: structured server logs, plus Sentry (optional, needs your approval because it is an external service and costs money), and Supabase logs. No product analytics SDK in the MVP. Privacy-respecting server-side event counts only.

## 11. Native readiness

- Business logic sits in `packages/domain` + the DB, never in components.
- Auth uses Supabase sessions, which works the same way in React Native.
- Push: the `push_subscriptions` table has a `kind` column (`webpush` | `fcm` | `apns`) from day one.
- Deep links follow the web routes (`/join/[token]`), so universal and app links map 1:1.

## 12. Architectural risks

| # | Risk | Likelihood / Impact | Mitigation |
|---|---|---|---|
| R1 | Recurrence and time zone bugs (duplicates, missing days, wrong "today") | High / High | Typed rules, period model, DB uniqueness, property-based tests, DST/Ramadan fixtures |
| R2 | RLS leaks or slow policies | Med / Critical | Helper functions in a private schema, `(select auth.uid())` pattern, pgTAP cross-tenant matrix, index every policy column |
| R3 | Scope explosion (4 spaces × 12 categories × 10 types) | High / High | Strict MVP, a single workspace model, types added only as config + validators |
| R4 | Minors' data (COPPA / GDPR-K / local law) | Med / Critical | No child accounts in the MVP. Phase 2 "supervised profiles" with no login, no social, minimal data |
| R5 | Religious inaccuracy or offence | Med / High | No AI-generated religious text, ever. Templates carry `source_ref` + `reviewed_by`. Quran text only from a verified source, displayed unaltered (Phase 3) |
| R6 | iOS web push limits | High / Med | In-app inbox as the baseline. Install prompt explains push. Native apps in Phase 3 |
| R7 | RTL quality | Med / High | Logical CSS from day one. Arabic-first design review. Playwright RTL screenshots |
| R8 | Social pressure or toxicity | Med / High | Supportive-only reactions. No rankings in the MVP. Reports. Gentle copy guidelines |
| R9 | Offline replay conflicts | Med / Med | Idempotent client IDs, server wins, small queue scope (check-ins only) |
| R10 | Notification spam | Med / Med | Skip if completed, daily caps, quiet hours, digest batching |
| R11 | Payments availability in the founder's country | Med / Med (P3) | Pick the provider when you incorporate. Entitlements are decoupled from payments |
| R12 | Supabase lock-in | Low / Med | Standard Postgres + SQL migrations. Auth is the main coupling |

## 13. External integrations

| Integration | Phase | Purpose | Needs from you |
|---|---|---|---|
| Supabase | MVP | DB, Auth, Storage, Realtime, Edge Functions, pg_cron | Account, project region (suggest EU, e.g. Frankfurt, for MENA + EU latency) |
| Vercel | MVP | Hosting, previews, cron fallback | Account. Approval before production |
| Transactional email (Resend / Postmark / similar) | MVP | Auth + transactional email via SMTP | Account, domain DNS (SPF/DKIM) |
| Google OAuth | MVP | Sign-in | Google Cloud OAuth client |
| Web Push (VAPID) | MVP | Push | Nothing (keys generated by us, stored as secrets) |
| Sentry | MVP (optional) | Error tracking | Approval |
| Open Library API | P2 | Book search/covers (free) | — (Google Books as fallback needs a key) |
| Prayer-time calculation (`adhan` library, runs on the device/server, no API) | P3 | Prayer times using a method the user chooses | Scholarly review of defaults per country |
| Verified Quran text (e.g. Tanzil Uthmani text or the Quran.Foundation API) | P3 | Quran reading plans | Licence review. The text is displayed unaltered and with attribution |
| Payments (Stripe / Paddle / regional) | P3 | Subscriptions | Legal entity + country decision |
| APNs / FCM | P3 | Native push | Apple/Google developer accounts |
