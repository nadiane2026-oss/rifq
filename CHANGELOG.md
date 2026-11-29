# Changelog

## [0.3.0] - 2026-11-29
### Added
- **Room** (default group tab): each member's progress today as live rings, plus a real-time chat where messages and completed activities appear together, with reactions inline.
- `messages` table (members-only RLS), `send_message` (rate-limited 30/min), `delete_message` (author or admin), `group_room_today`; Realtime enabled for `messages` and `feed_items`.
- "Select all / deselect all" in the activity pickers.
- Tests: DB suite for chat isolation and moderation; UI 49 checks.

## [0.2.0] - 2026-11-29
### Added
- **Challenge a friend**: one tap from Today or Spaces creates a challenge group, moves chosen activities into it (history kept) and opens a WhatsApp / share / copy invite.
- **Weekly ranking** in groups: % of commitments kept this week per member, with medals. Religion and character categories are never ranked (enforced in SQL). Rest/excused days don't count against you, and today's open activities don't count as missed. Admins can turn ranking off.
- "Move to a group" on any personal activity.
- Migrations 3–4 (`group_leaderboard`, `rankings_enabled`, `share_activity_to_group`), tested on the live DB.
- UI tests: 43 checks.

## [0.1.0] - 2026-11-29

### Added
- Supabase project `rifq` (eu-central-1) with two migrations: core schema + RLS, and domain logic.
- Scheduling engine in SQL: daily, weekdays, N× per week (period-based), every N days, monthly (clamped to month end), once. Idempotent rolling 14-day materialization, guaranteed duplicate-free by `UNIQUE(assignment_id, period_start)`.
- Completions: one per member per period; immutable audit trail; feed snapshots; group correction window; future days blocked.
- Groups: create, invite (code + link, expiry, revoke), join, leave, remove, roles, ownership hand-over.
- Privacy: per-activity share level; other members' data only through share-aware RPCs; data export; account deletion.
- Web PWA (no build step): auth, onboarding, Today, Calendar, Activities, detail, create/edit, Spaces, Group (today/feed/members/settings), Join, Notifications, Settings. Arabic RTL, French, English.

### Verified
- Database suite: 2 blocks, all assertions passed on the live project (isolation between 3 users, idempotency, audit, schedules, pause/resume, history safety, deletion).
- Supabase security advisor: no table readable by `anon`; no unexpected exposure.
- UI: 36 Playwright checks across ar/fr/en, mobile/desktop, light/dark. No page or console errors.

### Deviations from the plan (see docs/DECISIONS.md ADR-021)
- Frontend is a no-build static PWA instead of Next.js for v0.1.
- Preferences merged into `profiles`; categories and templates live in app code; schedule versioning is done by rebuilding future periods rather than with a separate table.
