# RIFQ — Testing Strategy

Status: Draft v0.1. Principle: **no claim of completion without test evidence** (CI run links, reports, screenshots).

---

## 1. Layers

| Layer | Tool | Scope | Runs |
|---|---|---|---|
| Static | TypeScript strict, ESLint (incl. a ban on physical-direction CSS classes, `dangerouslySetInnerHTML`, and service-key imports in client code), `supabase db lint` | whole repo | every push |
| Unit | **Vitest** | `packages/domain` (schedule engine, periods, streaks, permissions, entitlements), `packages/i18n` (plurals, numerals), zod schemas | every push |
| Property-based | Vitest + fast-check (to be confirmed at Stage 3, dev-only dependency) | recurrence invariants | every push |
| Database | **pgTAP** via `supabase test db` | RLS matrix, constraints, triggers, RPCs, audit immutability | every push (local Supabase in CI) |
| Integration | Vitest + local Supabase | Server Actions ↔ DB, materializer, reminder dispatcher, export | every PR |
| End-to-end | **Playwright** | journeys J1–J10, invites, multi-user, offline | every PR against the preview deployment |
| Visual | Playwright screenshots | key screens × ar/en/fr × mobile/desktop × light/dark | every PR (diff review) |
| Accessibility | @axe-core/playwright + manual screen-reader passes (VoiceOver, TalkBack) | all primary screens | every PR (axe), every milestone (manual) |
| Performance | Lighthouse CI (mobile profile) | Today, Calendar, Group home | every PR (budget) |
| Load | k6 or a pg script | materializer + reminder dispatcher at 100k assignments | Stage 6 |

## 2. Critical test suites

### 2.1 Recurrence and time zones (highest risk)
Invariants, tested property-based over random schedules, zones and date ranges:
- No duplicate `(assignment, period_start, slot)` after any number of materializer runs, including concurrent ones.
- Every generated period falls inside `[start_date, end_date]` and outside pauses.
- Schedule version changes never alter occurrences before `effective_from`.
- `times_per_period` produces exactly one period occurrence per week or month, with correct week boundaries for each user's `week_start`.
- `every_n_days` stays aligned to `start_date` across month and year boundaries and leap days.
- `monthly: 31` and `'last'` behave correctly in February.

Fixture zones: `Africa/Algiers` (no DST), `Europe/Paris` (DST both directions), **`Africa/Casablanca`** (offset changes around Ramadan), `Asia/Dubai`, `America/New_York`, `Pacific/Kiritimati` (UTC+14), `Pacific/Pago_Pago` (UTC−11).
Scenarios: a user travels mid-week, a group with members 13 hours apart, a reminder at 02:30 on a DST-gap day, and "today" computed at 23:59 / 00:01 local time.

### 2.2 Completion integrity
- One person's completion never affects another member's record (8-member group, parallel completions).
- Offline replay of the same `client_id` ×3 → one entry.
- Concurrent quick-adds sum correctly.
- Editing outside the correction window is rejected by the **DB** (not just the UI).
- Every mutation produces exactly one audit event. UPDATE/DELETE on `completion_events` fails for every role.
- "Missed" is never written. Excused and rest days keep streaks intact.

### 2.3 Workspace isolation and privacy (pgTAP matrix)
For each table × actor ∈ {anon, outsider, member of A, admin of A, owner of A, member of B, removed member, platform admin} × {select, insert, update, delete}, assert the expected allow/deny. Specific cases:
- A member of group B can't read group A's activities, feed, members or completions by ID.
- A `status_only` member's values and notes are invisible to other members (direct table + views + feed payload).
- Sharing a personal activity into group A doesn't expose any other personal activity.
- A removed member immediately loses read access.
- Invitations: expired, revoked, over-used, brute-force rate limit, no role escalation through the invite.
- Service-role-only functions can't be called by `authenticated`.

### 2.4 Internationalization
- Every message key exists in ar/en/fr (CI script). No hardcoded UI strings (lint plus an extraction check).
- Arabic plural forms 0, 1, 2, 3, 11, 100. French plurals 0, 1, 2.
- `dir="rtl"` set for /ar. Screenshot diffs check mirrored layouts. A spot-check list confirms which icons mirror and which don't.
- Numeral setting `latn` vs `arab` is applied to dates, counts and stats.
- Mixed-direction user content renders correctly (`<bdi>` tests with RTL-override characters).

### 2.5 Notifications
- Due reminder → one notification and one push. A re-run doesn't duplicate (dedupe key).
- Already completed → no reminder. Quiet hours → deferred or skipped as configured. Daily cap respected.
- 410 Gone from the push service → subscription pruned.

### 2.6 Responsive / PWA
- Playwright projects: Pixel 7, iPhone 14, iPad, desktop 1440. Bottom nav vs sidebar. Touch targets ≥ 44 px (automated check).
- Offline: load Today offline, check in, reconnect → synced, no duplicate.
- Install manifest valid (Lighthouse PWA checks).

## 3. Test data
- Deterministic seed builders (`createUser()`, `createGroup({members: 8})`, `createActivity({schedule})`) shared by integration and e2e tests.
- Time is controlled through an injected clock in `packages/domain` and Playwright `page.clock`. Tests never depend on the real date.
- No production data in any test environment.

## 4. CI pipeline

```
push/PR → install → typecheck → lint → unit + property → supabase start → migrations → pgTAP
        → integration → next build (production) → deploy preview → Playwright (e2e, visual, axe)
        → Lighthouse budget → report artifacts
main    → same + staging deploy (production deploy is manual and needs approval)
```

## 5. Definition of Done (per feature)
1. Acceptance criteria from the PRD met.
2. Unit + DB + e2e tests written and green. RLS tests for any new table or policy.
3. Works in ar/en/fr, mobile/desktop, light/dark. Axe clean.
4. Production build passes. No new console errors.
5. Docs/CHANGELOG updated. Known limitations stated honestly.
