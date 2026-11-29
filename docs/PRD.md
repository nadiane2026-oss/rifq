# RIFQ (رِفْق) — Product Requirements Document

Status: Draft v0.1 for approval · Stage 1 (Discovery & Planning)
Tagline: Grow Together. Stay Consistent. Live Better. · معاً نلتزم، معاً نتطور.

---

## 1. Problem

People who want to be more consistent with meaningful habits (prayer, reading, exercise, calling their parents, studying) usually pick one of two kinds of tool:

- **Solo habit trackers.** These are private and checkbox-driven. People drop them within weeks because nobody else is involved.
- **General social or chat groups** (WhatsApp, Telegram). People use these for accountability, but they have no structure, no individual records and no progress history. They also fill up with noise: "Did everyone read today?"

RIFQ combines the two. Activities are structured and tracked one person at a time, and you can choose to share them with the people you trust.

## 2. Product principles (these decide trade-offs)

1. **Private by default, shared by choice.** Nothing becomes visible to others unless the user decides so, activity by activity.
2. **Individual records, shared purpose.** A shared activity never collapses into a single checkbox. Each member has their own record.
3. **Motivate without guilt.** Nothing punishes missed days. Rest days, pauses, excused days and streak recovery are first-class features.
4. **Worship and character are not competitions.** Religious and character categories are never ranked, scored publicly or compared.
5. **Religious content is opt-in, accurate and sourced.** Non-religious users must never feel like a secondary audience.
6. **Arabic is a first-class language, not a translation.** RTL is designed in from the start, not mirrored afterwards.
7. **Calm software.** Few notifications, no infinite feeds, no dark patterns.

## 3. Target users and personas

| Persona | Context | Primary need |
|---|---|---|
| **Amina**, 22, student, Algiers | Arabic and French, practising Muslim | Track the 5 prayers and Quran pages privately. Join a Quran group with university friends. |
| **Lucas**, 34, engineer, Lyon | French, not religious | Running and reading habits. An accountability partner. Zero religious content. |
| **The Benali family**, Oran | Two parents, three children aged 7–15 | Family routines, homework, household tasks, shared reading *(Phase 2)* |
| **Sara**, 29, reading club organiser, Dubai | English and Arabic | A 30-day group book challenge with individual progress *(Phase 2)* |
| **Karim**, team lead, Casablanca | French, 8-person team | Daily check-ins and weekly reviews *(Phase 2)* |

The MVP is built for Amina and Lucas, plus small friend groups of 2–50 people.

## 4. Scope

### 4.1 MVP (Phase 1). What "done" means

| # | Capability | MVP definition |
|---|---|---|
| 1 | Authentication | Email + password, email magic link, Google OAuth. Email verification, password reset, session management. (Apple Sign-In arrives with the native apps.) |
| 2 | Onboarding | Language → display name → "what do you want to improve" (category picks) → religious content toggle (default **off**, explicit choice) → time zone (auto-detected and confirmed) → first activity from a template → today screen. The notification permission is asked for later, at a moment when it is useful, not during onboarding. |
| 3 | Profile | Display name, optional username, avatar, language, time zone, week start, numeral system. |
| 4 | Personal space | Created automatically for every user. Private activities, history, stats, streaks. |
| 5 | Group space | Create a group, set name/avatar/description. Roles: owner / admin / member. Leave, remove, transfer ownership. |
| 6 | Activity engine | Types: **binary, quantity, duration, counter, time-target, checklist**. Frequencies: daily, selected weekdays, X times per week, weekly, monthly (day-of-month), every N days, one-time, date range. |
| 7 | Daily check-ins | One-tap completion for binary activities. Quick-add for quantity (e.g. +250 ml). Undo. Notes (private by default). Edit past days within the correction window, with an audit trail. Mark a day *excused* or *rest*. Pause an activity. |
| 8 | Recurring schedules | Time-zone-aware, never duplicated. Schedule changes are versioned and don't rewrite history. |
| 9 | Group invitations | Invite link and 8-character code. Expiry, max uses, revocation. Join preview before accepting. |
| 10 | Member completion tracking | A grid of members × days for each shared activity, which respects each member's share level. |
| 11 | Calendar | Personal and group month/week views with completion density. Day detail. |
| 12 | Dashboards | Personal: today, progress, weekly stats, month calendar. Group: today's group progress, member progress, feed, upcoming. |
| 13 | Notifications | In-app inbox. Web push reminders per activity. Invitation and group events. Quiet hours. Frequency caps. |
| 14 | i18n | Arabic (RTL), English, French. Localized dates, numbers and templates. Choice of Western (0-9) or Eastern Arabic (٠-٩) digits. |
| 15 | Responsive PWA | Installable. Mobile-first. Offline view of today, with queued check-ins. |
| + | Light social | Supportive reactions and short comments on group feed items. Report content or a member. |
| + | Privacy & data rights | Per-activity sharing, data export (JSON), account deletion. *(Added to the MVP: cheap now, expensive to retrofit, and required by app stores and data-protection law.)* |
| + | Basic templates | ~40 universal templates across the 8 categories. **Optional** basic Islamic templates (5 daily prayers, Sunnah prayers, Witr, Quran pages, morning/evening adhkar, fasting). These contain **no Quranic or Hadith text**, only activity names. |

### 4.2 Deliberately excluded from the MVP

Family space, professional space, reading library and clubs, challenges, accountability partners (1:1), rankings, achievements and badges, evidence uploads, attendance, reading and learning activity types, custom recurrence (RRULE-level), email digests, Quran text, prayer times, payments, native apps.

### 4.3 Phase 2 and Phase 3
See `ROADMAP.md`.

## 5. Functional requirements (MVP). Key acceptance criteria

**Activities**
- FR-A1: A user can create an activity from a template or from scratch, in any workspace where they have create permission.
- FR-A2: A shared group activity produces **one assignment per participating member** and **one occurrence per member per scheduled period**. One member's completion never changes another member's record.
- FR-A3: Members choose whether to participate in a group activity. The group admin can make an activity "for everyone", but each member can still pause their own participation.
- FR-A4: Changing a schedule creates a new schedule version that takes effect from a date. Past occurrences and completions are unchanged.
- FR-A5: Activities can be paused (no occurrences are generated in the paused range), archived or ended.

**Completions**
- FR-C1: The system never marks anything completed on its own. A completion only exists because of an explicit user action. Reaching a quantity target through the user's own logging counts as a user action.
- FR-C2: "Missed" is **never stored**. It is derived when an occurrence's period has ended without a completion and without an excuse.
- FR-C3: Every create, update or undo of a completion writes an immutable audit event (actor, before, after, reason, timestamp).
- FR-C4: Correction window: private activities can be edited at any time. Group activities can be edited for up to 7 days (configurable per group). After the first 24 hours, group entries show a discreet "logged later" label.
- FR-C5: Offline check-ins carry a client-generated ID, so replaying them never creates duplicates.

**Groups and invitations**
- FR-G1: Invitation tokens are random (≥128 bits), stored only as hashes, and can be revoked. Codes are 8 characters from an unambiguous alphabet, rate-limited, and expire.
- FR-G2: Someone who isn't a member sees only the group's name, avatar and member count before joining.
- FR-G3: Group rankings do not exist in the MVP. When they arrive (Phase 2), they are off by default and never apply to religious or character categories, or to minors.

**Privacy**
- FR-P1: Each activity has a visibility: *private*, *selected people*, *workspace*, or *public* (public is not offered in the MVP).
- FR-P2: In a group activity, each member picks a share level: *status only* (done / not done) or *full* (values). Notes are always private unless shared explicitly.
- FR-P3: A personal activity can be shared into a group or with chosen people without exposing anything else on the user's dashboard.

## 6. Core user journeys (MVP)

| ID | Journey | Happy path | Critical edge cases |
|---|---|---|---|
| J1 | First run to first check-in | Sign up → onboarding → pick "Drink water" + "Read 10 pages" → today screen → tap to complete | Language switch mid-onboarding. Time zone detection is wrong. User skips everything. |
| J2 | Create a recurring activity | Activities → New → type and target → schedule (Mon/Wed/Fri) → reminder 07:30 → save | Start date in the past. End date before start. Every N days across a month boundary. |
| J3 | Create a group and invite | Spaces → New group → name → copy link / share code via WhatsApp | Link expired. Revoked. Max uses reached. Already a member. |
| J4 | Join a group | Open link → preview → sign in if needed (the intent is kept through auth) → join → choose which shared activities to participate in | Invite opened on a device in another language. User is not logged in. |
| J5 | Daily group accountability | Today shows the group activity → complete → group feed shows "Amina completed Quran (status only)" → friend reacts 🤲 | A member in another time zone. Two members complete at the same moment. |
| J6 | Correct a mistake | Calendar → yesterday → edit value 10 → 15 pages → saved with audit | Outside the correction window. Editing an activity that has since been archived. |
| J7 | Life happens | Travel week → pause "Gym" from 3 to 10 Dec → streak preserved → resumes automatically | Pause overlaps the end date. |
| J8 | Arabic user | Every screen works in RTL, with correct numerals, dates and calendar direction | Mixed Arabic/Latin activity names. Bidi in notes. |
| J9 | Review progress | Dashboard → this week 18/21 → month heatmap → per-activity history | No data yet (empty states). |
| J10 | Leave and delete | Leave group (records kept or removed, the user's choice) → export data → delete account | Owner leaving (must transfer ownership first). |

## 7. Non-functional requirements

- **Performance.** Today screen LCP < 2.0 s on mid-range Android over 4G. Check-in interaction < 100 ms perceived (optimistic UI).
- **Accessibility.** WCAG 2.2 AA. Full keyboard support. Screen-reader labels in all three languages. Touch targets ≥ 44 px.
- **Reliability.** Occurrence generation is idempotent. No duplicate completions, guaranteed by DB constraints.
- **Security.** Every authorization rule is enforced in the database (RLS). See `SECURITY.md`.
- **Privacy.** Data minimization. No birth date collected in the MVP (adult self-attestation only). No ad trackers.
- **Scalability target.** 100k MAU on a single Supabase project without architectural change.

## 8. Success metrics

- **Activation:** 1 activity created and 1 check-in within 24 h of sign-up (target ≥ 60 %).
- **Habit formation:** % of users with check-ins on ≥ 4 days in week 2 (target ≥ 35 %).
- **Social:** % of active users in at least one group (target ≥ 30 %). Invite acceptance rate.
- **Retention:** D7 / D30 (benchmarks set after beta).
- **Health guardrail:** notification opt-out rate < 10 %. We do **not** optimise for time-in-app.

## 9. Assumptions (non-blocking, documented)

See `DECISIONS.md §Assumptions`. The main ones are an MENA/Maghreb + Francophone launch market, a solo or small founding team, no budget committed yet, and no existing brand assets.
