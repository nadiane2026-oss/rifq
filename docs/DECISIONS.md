# RIFQ — Decisions, Assumptions & Open Questions

Format: lightweight ADRs. Status values: **Proposed** (awaiting your approval), **Accepted**, **Superseded**.

---

## Architecture decision records

**ADR-001: One workspace model for all spaces.** *Proposed.*
Personal, group, family and team are all rows in `workspaces` with a `type`. Every user gets one personal workspace automatically. *Why:* one activity engine, one permission system and one RLS pattern, as the spec asks ("one unified platform"). *Trade-off:* type-specific rules (child safety, org hierarchy) live in constraints and policies keyed on `type`, and this needs discipline.

**ADR-002: Authorization lives in PostgreSQL (RLS + constraints + RPC), not in Next.js.** *Proposed.*
*Why:* native apps will talk to Supabase directly, so a server-only check would become a security hole later. *Trade-off:* more SQL expertise needed, and harder debugging. Mitigated with pgTAP tests.

**ADR-003: Monorepo with pnpm workspaces. No Turborepo yet.** *Proposed.*
`packages/domain` (pure TS) is shared with the future native app. *Why:* minimal dependencies. Turborepo is added only when build times justify it.

**ADR-004: Next.js App Router, Server Components for reads, Server Actions for writes.** *Proposed.* Versions are pinned at Stage 3 after reading the current official docs (Next.js, @supabase/ssr, next-intl, the PWA library).

**ADR-005: Locale-prefixed routes with next-intl. Logical CSS only.** *Proposed.* An ESLint rule bans physical-direction utilities.

**ADR-006: Custom typed schedule rules instead of RFC 5545 RRULE.** *Proposed.*
*Why:* "X times per week" is a quota over a period that RRULE can't express. The supported set is small and fully testable, and we avoid an unmaintained dependency. *Trade-off:* arbitrary custom recurrence is deferred.

**ADR-007: Floating vs anchored time zones.** *Proposed.*
Habit-type activities use each member's local day. Event-type activities use a fixed instant in an anchor zone. *Why:* a global group needs both. "Read daily" must mean *my* day.

**ADR-008: Occurrences are periods, materialized in a rolling 14-day window, deduplicated by a unique constraint.** *Proposed.*
*Why:* reminders, overrides, pauses and the member grid need real rows, and infinite pre-generation is wasteful. *Trade-off:* needs a job (pg_cron → Edge Function), plus synchronous generation on create.

**ADR-009: "Missed" is derived, never stored. Completions only come from user actions.** *Proposed.* This directly implements the spec's "do not automatically mark activities completed" and "don't punish".

**ADR-010: MVP roles as an enum (owner/admin/member). Custom roles table in Phase 2.** *Proposed.* *Why:* the spec's `workspace_roles` table is only needed for organizations. Introducing it now adds policy complexity with no MVP benefit.

**ADR-011: Notes and evidence in separate tables.** *Proposed.* *Why:* RLS works on rows, not columns. Stricter visibility therefore requires separate tables.

**ADR-012: Feed items are privacy-filtered snapshots written by triggers.** *Proposed.* This is a documented exception to "no derived authoritative data": it guarantees the feed can't leak hidden values, and it keeps reads cheap.

**ADR-013: Rate limiting in Postgres first.** *Proposed.* No Redis or Upstash dependency until measurements show a need.

**ADR-014: Child accounts are not in the MVP. Phase 2 uses supervised profiles without login.** *Proposed.* *Why:* this is the highest legal and safety risk in the spec. A design with no login and no social features avoids most of the regulatory exposure while still delivering family routines.

**ADR-015: Basic Islamic templates move into the MVP. Quran text and prayer times stay in Phase 3.** *Proposed (a change to the spec).*
*Why:* tracking the 5 prayers and Quran pages is likely the #1 use case in the launch markets, and it needs **no religious text**, only activity names and correct transliteration and translation. It is opt-in and off by default, so non-religious users never see it. Quran text, Hadith and prayer-time calculations require verified sources and review, so they stay in Phase 3.

**ADR-016: No rankings in the MVP. In Phase 2 they are opt-in and enforced at category level.** *Proposed.* `competition_allowed = false` for religion and character categories is enforced by a DB CHECK, not only hidden in the UI.

**ADR-017: Data export and account deletion move into the MVP.** *Proposed (a change to the spec).* Cheap now, required by the major privacy regimes and the app stores, and painful to retrofit.

**ADR-018: The MVP activity types are binary, quantity, duration, counter, time-target and checklist.** *Proposed.* Attendance, reading and learning ship with the features that give them meaning (events, the library, courses). Custom = quantity with a free unit, covered in the MVP through quantity.

**ADR-019: Supportive-only reactions. No downvotes, no public moral judgement features.** *Proposed.* Directly implements §5.6 of the spec.

**ADR-020: In-app inbox is the guaranteed channel. Web push is best-effort.** *Proposed.* Because iOS supports web push only for installed PWAs.

## Challenges to the original spec (summary)
1. **Spec scope vs MVP.** Four spaces × twelve categories × ten types is several products. I propose a narrower MVP (see the PRD) that still delivers the defining experience: *"I have meaningful goals, a clear system, and I am not alone."*
2. **"Do not store derived statistics."** I agree. Two exceptions are documented (completion value sums, feed snapshots), for correctness and privacy reasons.
3. **Activity table fields** such as "assigned members", "schedule" and "reminder preferences" become separate tables (assignments, versioned schedules, reminders). This is required for per-member records and for history-safe schedule changes.
4. **The `workspace_roles` table** is deferred (ADR-010).
5. **"Optional rankings" in groups** need a hard rule, not just a toggle, to honour "never make worship a competition" (ADR-016).
6. **Religious templates in Phase 3** would leave the core audience without its main use case for months (ADR-015).

## Assumptions (non-blocking; tell me if any is wrong)
- A1: Launch focus is the Maghreb/MENA + Francophone markets (based on your Algeria time zone and the ar/fr/en set). The default locale is negotiated from the browser.
- A2: Arabic UI uses Modern Standard Arabic. Western digits (0-9) are the default for Maghreb locales, Eastern digits (٠-٩) for Mashriq, and users can switch.
- A3: Week start defaults by region (Saturday for DZ/MA/Gulf-type locales, Monday for FR, Sunday for US), and users can change it.
- A4: No existing brand assets. I'll create a wordmark-level identity in Stage 2 (Latin "RIFQ" + Arabic "رِفْق").
- A5: Auth providers are email/password, magic link and Google. Apple arrives with the native apps. No phone/SMS OTP (it costs money and invites abuse).
- A6: Group size limit in the MVP is 50 members (entitlement-configurable). Larger communities come in Phase 2.
- A7: Supabase region is EU (Frankfurt) for latency to North Africa, Europe and the Gulf.
- A8: You are a small team. Estimates in ROADMAP assume one senior developer with an AI pair.
- A9: No external spending, accounts or deployments without your explicit approval (per Part 22).

## Open questions (only the ones that block decisions)
- **Q1: Accounts and budget.** Will you create the Supabase, Vercel, email-provider and Google Cloud accounts (I document the exact setup), and is there a monthly budget ceiling for MVP infrastructure? *Blocks Stage 3 setup, not Stage 2.*
- **Q2: Religious review.** Who will review the Arabic, English and French wording of the Islamic templates (prayer names, adhkar labels, any phrase)? I'll mark them `verified` only after a named reviewer signs off. *Blocks publishing those templates, not building them.*
- **Q3: ADR-015 and ADR-017.** Do you accept moving the basic Islamic templates and data export/deletion into the MVP?
- **Q4: Legal entity country** (Algeria, France, elsewhere)? It affects privacy registration duties and, later, which payment providers are available. *Non-blocking for the MVP. Needed before public launch.*

---

## Implementation-phase decisions (v0.1, 2026-11-29)

**ADR-021: v0.1 frontend is a no-build static PWA, not Next.js.** *Accepted.*
The build environment had no package-registry access, so a Next.js app could not be installed, built or tested before shipping. A dependency-free ES-module PWA (Supabase JS loaded from a CDN) could be fully tested here: 36 Playwright checks. Because all authorization and business rules live in PostgreSQL (ADR-002), the frontend is replaceable: migrating to Next.js later is a UI rewrite that needs no data or security changes.

**ADR-022: Simplifications vs. DATABASE_SCHEMA.md.** *Accepted.*
- `user_preferences`/`user_settings` are merged into `profiles` (one row, column-level UPDATE grants).
- Categories and templates are app constants (`web/js/templates.js`), not DB tables, until an admin console exists.
- Schedule versioning: a schedule change rebuilds only *future, uncompleted* periods (`private.rebuild_future`). Past periods and anything completed are never touched. A history table can be added later without breaking anything.
- Notes stay on `completions`. Since other members can never select `completions` directly (only via share-aware RPCs that don't return notes), a separate notes table isn't needed yet.
- Materialization is lazy (`ensure_my_occurrences()` called on app open) instead of a cron job, so no scheduler is needed until reminders arrive.

**ADR-023: All writes via SECURITY DEFINER RPCs.** *Accepted.* Clients get SELECT only (plus column-limited UPDATE on their own profile). Each RPC re-checks membership and role. The Supabase advisor lists these functions as intentional.
