# RIFQ — Development Roadmap

Status: Draft v0.1. Durations assume **one senior full-stack developer working with an AI pair**. Scale them for your team. Every milestone ends with passing tests, a production build, a CHANGELOG entry and a progress report showing real evidence (test output, screenshots, preview URL).

---

## Stage 1: Discovery & Planning ← *we are here*
Deliverables: PRD, ARCHITECTURE, DATABASE_SCHEMA, SECURITY, DESIGN_SYSTEM, ROADMAP, TESTING_STRATEGY, DECISIONS.
**Exit:** your explicit approval and answers to the open questions in `DECISIONS.md`.

## Stage 2: UI/UX (≈ 2 weeks)
| Milestone | Content | Exit criteria |
|---|---|---|
| D1 Foundations | Tokens (light/dark), typography with both scripts, icon set, spacing, motion | Token contrast test passes. Arabic/Latin type specimen approved |
| D2 Components | Primitives + CheckControl, ActivityRow, WeekStrip, MonthHeatmap, MemberGrid, FeedItem, EmptyState | Interactive component gallery (Storybook or a `/design` route), keyboard + screen-reader checked |
| D3 Primary screens | Clickable prototype of the MVP screens, on mock data clearly labelled *prototype* | Full Arabic RTL walkthrough reviewed. Your design sign-off |

## Stage 3: Backend (≈ 3 weeks)
| Milestone | Content | Exit criteria |
|---|---|---|
| B1 Project setup | Monorepo, Supabase local, CI pipeline, env docs, version pinning after checking the docs | CI green on an empty app |
| B2 Identity & workspaces | Profiles, preferences, personal workspace trigger, groups, members, invitations RPC, audit logs | pgTAP isolation matrix green |
| B3 Activity engine | Activities, versioned schedules, assignments, `packages/domain/schedule` + materializer | Property-based recurrence tests + DST/Ramadan fixtures green. No duplicates under concurrent runs |
| B4 Tracking | Completions, entries, notes, checklist, overrides, pauses, correction window, audit trigger | Concurrency + idempotency tests green |
| B5 Social & notifications | Feed snapshots, reactions, comments, reports. Reminders, dispatcher, Web Push, inbox | End-to-end reminder fired in staging. Quiet hours respected |
| B6 Content & entitlements | Categories/templates seed in ar/en/fr (religious templates marked verified only after review), plans/features | Seed loads. Template translation coverage at 100 % |

## Stage 4: Frontend (≈ 3–4 weeks)
F1 Auth + onboarding → F2 Today + check-in (optimistic, offline queue) → F3 Activity create/edit/detail → F4 Calendar → F5 Groups (home, feed, member grid, invites, join) → F6 Dashboards + Me → F7 Notifications + Settings (privacy, export, delete) → F8 PWA (install, service worker, offline states) → F9 Minimal admin (reports, templates).
**Rule:** a screen is merged only when it is connected to the real backend. No mock data in app routes, and no dead buttons (anything not yet available is hidden, not disabled with no explanation).

## Stage 5: Integration (≈ 1.5 weeks)
All journeys J1–J10 automated in Playwright × 3 locales × mobile/desktop. Cross-tenant attack suite. Accessibility audit (axe + manual screen reader in Arabic and French). Performance budget on a mid-range Android profile.

## Stage 6: Production readiness (≈ 1 week)
Security review of all policies and definer functions, load test of the reminder dispatcher, backup/restore drill, runbooks, privacy policy and terms (drafted for legal review), staging soak. **Production deployment only after your approval.**

**Indicative MVP total: ~11–13 weeks** for Stages 2–6.

Closed beta (≈ 4 weeks): 50–200 users (Arabic/French-speaking friend groups + some English-speaking non-religious users), measure the PRD metrics, fix, then decide the Phase 2 order.

---

## Phase 2 (order to be adjusted from beta data)
1. Family workspace + supervised profiles (with legal review first)
2. Reading library (Open Library search, sessions, notes) → Reading clubs
3. Challenges engine (templates, milestones, group/individual)
4. Accountability partners (1:1)
5. Achievements and gentle milestones. Optional rankings (opt-in, never for religion/character/minors)
6. Professional space: organizations, departments, teams, check-ins, weekly reviews, reports
7. Activity types: attendance, reading, learning, custom. Evidence uploads
8. Weekly/monthly email + in-app reviews. Advanced statistics
9. Admin: translation management, moderation records, custom categories

## Phase 3
1. Quran reading plans with verified text (licence and scholarly review)
2. Prayer-time integration (on-device calculation, user-chosen method, per-country defaults reviewed)
3. Advanced religious templates (reviewed, sourced)
4. Native apps (Expo, reusing `packages/domain`, `packages/i18n`. Push via APNs/FCM)
5. Organization analytics
6. Subscription payments (provider chosen by legal entity/country)
7. External integrations (calendar export ICS, Apple Health / Google Fit for steps, opt-in)

## Tracking
`docs/CHANGELOG.md` (Keep-a-Changelog format) + a short progress report at the end of each milestone listing what was built, test evidence, known limitations, and what's next.
