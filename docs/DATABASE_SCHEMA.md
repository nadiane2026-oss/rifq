# RIFQ — Database Schema

Status: Draft v0.1 · PostgreSQL (Supabase) · Every change goes through migrations in `supabase/migrations/`.
Conventions: `uuid` PKs (`gen_random_uuid()`, UUIDv7 generated client-side for offline-created rows), `timestamptz` everywhere, `date` for local calendar dates, `snake_case`, soft-delete only where a recovery or audit need exists. Helper functions live in schema `private` (not exposed through the API).

Phase tags: **[MVP]**, **[P2]**, **[P3]**.

---

## 1. Entity-relationship overview

```mermaid
erDiagram
  profiles ||--|| user_preferences : has
  profiles ||--|| user_settings : has
  profiles ||--o{ workspace_members : joins
  workspaces ||--o{ workspace_members : contains
  workspaces ||--o{ invitations : issues
  workspaces ||--o{ activities : owns
  activity_categories ||--o{ activity_templates : groups
  activity_templates ||--o{ activities : instantiates
  activities ||--o{ activity_schedules : "versioned by"
  activities ||--o{ activity_checklist_items : has
  activities ||--o{ activity_assignments : "assigned to"
  activities ||--o{ activity_shares : "shared via"
  profiles ||--o{ activity_assignments : participates
  activity_assignments ||--o{ scheduled_occurrences : generates
  scheduled_occurrences ||--o| activity_completions : "completed by"
  activity_completions ||--o{ completion_entries : "logged as"
  activity_completions ||--o{ completion_events : audited
  activity_completions ||--o| completion_notes : annotated
  workspaces ||--o{ feed_items : shows
  feed_items ||--o{ reactions : receives
  feed_items ||--o{ comments : receives
  profiles ||--o{ notifications : receives
  activity_assignments ||--o{ reminders : schedules
  profiles ||--o{ push_subscriptions : registers
  plans ||--o{ plan_features : defines
  plans ||--o{ subscriptions : "subscribed as"
```

## 2. Enums [MVP]

```sql
workspace_type      : personal | group | family | team
member_role         : owner | admin | member | guardian | supervised | manager | viewer
member_status       : active | left | removed
activity_type       : binary | quantity | duration | counter | time_target | checklist
                      | attendance | reading | learning | custom          -- last 4 enabled in P2
activity_visibility : private | selected | workspace | public
activity_status     : active | paused | archived | ended
timezone_mode       : floating | anchored
share_level         : status_only | full
completion_status   : done | partial | skipped
occurrence_override : excused | rest | paused | cancelled
invitation_kind     : link | code | email
reaction_kind       : encourage | applause | heart | dua   -- supportive only; 'dua' shown only if religious content on
report_status       : open | reviewing | actioned | dismissed
```

## 3. Tables

### 3.1 Identity [MVP]

**profiles**: 1:1 with `auth.users`
| column | type | notes |
|---|---|---|
| id | uuid PK | FK → auth.users ON DELETE CASCADE |
| display_name | text NOT NULL | 1–60 chars, check |
| username | citext UNIQUE NULL | optional, `^[a-z0-9_.]{3,30}$` |
| avatar_path | text NULL | storage key, not a URL |
| locale | text NOT NULL default 'en' | check in ('ar','en','fr') |
| timezone | text NOT NULL | IANA, validated against `pg_timezone_names` |
| account_type | text NOT NULL default 'standard' | 'standard' \| 'supervised' [P2] |
| adult_attested_at | timestamptz NULL | MVP age gate (self-attestation, no birth date stored) |
| created_at, updated_at, deleted_at | timestamptz | deleted_at = pending deletion grace period |

**user_preferences**: personalization
`user_id PK FK`, `week_start smallint (0–6)` (default by locale: Algeria/Morocco = 6 Saturday or 0 Sunday, to be confirmed; FR = 1), `numeral_system ('latn'|'arab')`, `show_hijri boolean default false`, `theme ('system'|'light'|'dark')`, `units ('metric'|'imperial')`, `religious_content_enabled boolean default false`, `religious_tradition text NULL` (extensible: 'islam', …), `water_quick_add int[] default {250,500}`.

**user_settings**: privacy and notification defaults
`user_id PK FK`, `default_share_level share_level default 'status_only'`, `discoverable_by_username boolean default false`, `show_streaks_to_others boolean default false`, `quiet_hours_start time NULL`, `quiet_hours_end time NULL`, `daily_push_cap smallint default 6`.

### 3.2 Workspaces [MVP]

**workspaces**
| column | type | notes |
|---|---|---|
| id | uuid PK | |
| type | workspace_type NOT NULL | |
| name | text NOT NULL | 1–80 |
| description | text NULL | ≤ 500 |
| avatar_path | text NULL | |
| owner_id | uuid NOT NULL FK profiles | |
| organization_id | uuid NULL FK organizations | [P2] team workspaces |
| department_id | uuid NULL FK departments | [P2] |
| settings | jsonb NOT NULL default '{}' | validated: `{correction_window_days:7, rankings_enabled:false, member_can_create_activities:true}` |
| created_at, archived_at | timestamptz | |

Constraints: `UNIQUE (owner_id) WHERE type = 'personal'`. A trigger on profile insert creates the personal workspace and its owner membership.

**workspace_members**
`PK (workspace_id, user_id)`, `role member_role`, `status member_status`, `joined_at`, `left_at`.
Index: `(user_id) WHERE status = 'active'`. Constraint (trigger): exactly one active `owner` per non-personal workspace. Personal workspaces allow only the owner.

**workspace_roles** [P2]: custom roles and permission sets for teams. The MVP uses the `member_role` enum plus a permission matrix in `private.has_permission()`. *(ADR-010)*

**invitations**
| column | type | notes |
|---|---|---|
| id | uuid PK | |
| workspace_id | uuid FK | |
| created_by | uuid FK | |
| kind | invitation_kind | |
| token_hash | bytea UNIQUE NULL | sha256 of a 32-byte random token (link) |
| code | text NULL | 8 chars, alphabet without 0/O/1/I |
| email | citext NULL | [P2] |
| role | member_role default 'member' | admin/owner can't be granted by invite |
| max_uses | int NULL, use_count int default 0 | |
| expires_at | timestamptz NOT NULL | default now() + 7 days |
| revoked_at | timestamptz NULL | |

`UNIQUE (code) WHERE revoked_at IS NULL`. Accepting an invite goes only through the RPC `accept_invitation(token_or_code)` (security definer, rate-limited, row-locked to check `use_count`).

### 3.3 Content: categories and templates [MVP]

**activity_categories**: `id`, `key UNIQUE` ('health', 'religion.islam.prayer', …), `parent_id`, `icon`, `color_token`, `is_religious boolean`, `competition_allowed boolean` (**false** for religious and character categories), `workspace_id NULL` (NULL = system, otherwise a custom category [P2]), `sort_order`, `active`.

**category_translations**: `PK (category_id, locale)`, `name`, `description`.

**activity_templates**: `id`, `key UNIQUE`, `category_id`, `activity_type`, `default_config jsonb`, `default_schedule jsonb`, `is_system`, `status ('draft'|'published'|'retired')`, `source_ref text NULL` (required by check when the category is religious and the template cites any text), `reviewed_by uuid NULL`, `reviewed_at`.
**activity_template_translations**: `PK (template_id, locale)`, `name`, `description`, `translation_status ('machine'|'human'|'verified')`. A religious template can't be published unless all its locales are `verified` (enforced by trigger).

### 3.4 Activity engine [MVP]

**activities**
| column | type | notes |
|---|---|---|
| id | uuid PK | |
| workspace_id | uuid FK NOT NULL | |
| owner_id | uuid FK NOT NULL | creator |
| template_id | uuid FK NULL | |
| category_id | uuid FK NOT NULL | |
| name | text NOT NULL | 1–80 |
| description | text NULL | ≤ 1000 |
| icon | text NOT NULL | icon key from the design system set |
| image_path | text NULL | |
| type | activity_type NOT NULL | |
| config | jsonb NOT NULL | type-specific, validated by `private.validate_activity_config(type, config)` CHECK: `{target:2000, unit:'ml'}` / `{target:30, unit:'min'}` / `{target_time:'23:00', direction:'before'}` … |
| visibility | activity_visibility NOT NULL | personal ws → private/selected. group ws → workspace |
| status | activity_status default 'active' | |
| start_date | date NOT NULL | |
| end_date | date NULL | CHECK end_date ≥ start_date |
| timezone_mode | timezone_mode default 'floating' | |
| anchor_timezone | text NULL | required when anchored |
| competition_allowed | boolean NOT NULL | CHECK: can't be true if the category disallows it |
| for_all_members | boolean default false | group: auto-assign new members (they can still opt out) |
| created_at, updated_at | timestamptz | |

Index: `(workspace_id, status)`.

**activity_checklist_items**: `id`, `activity_id`, `position`, `label`, `archived_at`.

**activity_schedules**: *versioned*
`id`, `activity_id`, `effective_from date NOT NULL`, `effective_to date NULL`, `rule jsonb NOT NULL` (validated against the ScheduleRule union), `slots smallint default 1`, `due_time time NULL` (time_target / anchored), `created_by`, `created_at`.
Exclusion constraint: no overlapping `[effective_from, effective_to)` ranges per activity (`btree_gist`).

**activity_assignments**
`id`, `activity_id`, `user_id`, `status ('active'|'paused'|'left')`, `share_level share_level`, `materialized_through date NULL`, `joined_at`, `left_at`.
`UNIQUE (activity_id, user_id)`. Index `(user_id, status)`.

**assignment_pauses**: `id`, `assignment_id`, `from_date`, `to_date NULL`, `reason NULL`, `created_at`. Occurrences inside a pause get override `paused`.

**scheduled_occurrences**
| column | type | notes |
|---|---|---|
| id | uuid PK | |
| assignment_id | uuid FK NOT NULL | |
| activity_id | uuid NOT NULL | denormalized for RLS and indexes (immutable) |
| user_id | uuid NOT NULL | denormalized (immutable) |
| schedule_id | uuid FK NOT NULL | which schedule version produced it |
| period_start | date NOT NULL | in the member's (floating) or anchor (anchored) zone |
| period_end | date NOT NULL | inclusive. CHECK ≥ period_start |
| slot | smallint NOT NULL default 0 | |
| due_at | timestamptz NULL | anchored / timed |
| target_value | numeric NULL | snapshot of the target at generation time |
| target_count | smallint NULL | times_per_period |
| override | occurrence_override NULL | |
| override_reason | text NULL | private to the user |
| created_at | timestamptz | |

**`UNIQUE (assignment_id, period_start, slot)`** is the anti-duplication guarantee.
Indexes: `(user_id, period_start)`, `(activity_id, period_start)`.

**activity_completions**
`id`, `occurrence_id UNIQUE NOT NULL`, `user_id NOT NULL`, `activity_id NOT NULL` (denormalized), `status completion_status`, `value numeric NULL` (sum of entries, maintained by trigger), `completed_at timestamptz` (the moment it counts for), `logged_at timestamptz default now()`, `client_id uuid UNIQUE NULL` (offline idempotency), `updated_at`.
Index `(user_id, completed_at)`, `(activity_id, completed_at)`.
"Logged later" = `logged_at - period_end > 24h`, computed rather than stored.

**completion_entries**: `id`, `completion_id`, `delta numeric NOT NULL`, `client_id uuid UNIQUE NULL`, `created_at`. Append-only. "Undo" inserts a negative delta.

**checklist_item_checks**: `PK (completion_id, item_id)`, `checked_at`.

**completion_notes**: `completion_id PK`, `body text ≤ 2000`, `shared boolean default false`. *A separate table because RLS is row-level: notes need stricter visibility than the completion itself.* (Same pattern for evidence.)

**completion_events** (audit, append-only)
`id bigint identity`, `completion_id`, `occurrence_id`, `actor_id`, `action ('create'|'update'|'undo'|'override')`, `before jsonb`, `after jsonb`, `reason text NULL`, `created_at`.
Written by a SECURITY DEFINER trigger. UPDATE/DELETE are revoked from every role.

**completion_evidence** [P2]: `id`, `completion_id`, `storage_path`, `mime`, `bytes`, `created_at`.

**activity_shares**: personal activity shared outward
`id`, `activity_id`, `target_workspace_id NULL`, `target_user_id NULL`, `share_level`, `created_by`, `created_at`.
CHECK exactly one target. `UNIQUE (activity_id, target_workspace_id, target_user_id)`.

### 3.5 Social [MVP]

**feed_items**: privacy-filtered snapshots, written by triggers *(a documented derived table: it decides at write time what is shareable, so the feed can never leak values the member chose to hide, and it keeps feed reads O(1))*.
`id`, `workspace_id`, `actor_id`, `kind ('completion'|'joined'|'activity_created'|'announcement'|'milestone')`, `activity_id NULL`, `completion_id NULL`, `payload jsonb` (only shareable fields), `created_at`, `hidden_at NULL`.
Index `(workspace_id, created_at DESC)`. Deleting or undoing a completion hides its feed item.

**reactions**: `PK (feed_item_id, user_id, kind)`, `created_at`.
**comments**: `id`, `feed_item_id`, `author_id`, `body ≤ 500`, `created_at`, `edited_at`, `deleted_at`.
**announcements**: modelled as `feed_items(kind='announcement')` with `payload {title, body, pinned}`, created by admins only.
**accountability_partners** [P2]: `id`, `user_a`, `user_b`, `status`, `created_at`, plus `CHECK user_a < user_b`.

### 3.6 Notifications [MVP]

**notifications**: `id`, `user_id`, `type`, `workspace_id NULL`, `payload jsonb` (message key + params, localized at render time), `dedupe_key text UNIQUE`, `read_at`, `created_at`. Index `(user_id, created_at DESC)`, partial `(user_id) WHERE read_at IS NULL`.
**notification_preferences**: `PK (user_id, event_type, channel)`, `enabled`.
**reminders**: `id`, `assignment_id`, `user_id`, `local_time time`, `weekdays smallint[] NULL`, `enabled`, `next_fire_at timestamptz`, index `(next_fire_at) WHERE enabled`.
**push_subscriptions**: `id`, `user_id`, `kind ('webpush'|'fcm'|'apns')`, `endpoint UNIQUE`, `keys jsonb`, `user_agent`, `created_at`, `last_success_at`, `failed_count`.
**notification_deliveries**: `id`, `notification_id`, `channel`, `status`, `error`, `attempted_at` (an outbox for retries and debugging).

### 3.7 Entitlements [MVP structure, no payments]

**plans** (`key PK`: free/pro/family/team), **plan_features** (`PK (plan_key, feature_key)`, `enabled`, `limit_value int NULL`), **subscriptions** (`id`, `subject_type ('user'|'workspace'|'organization')`, `subject_id`, `plan_key`, `status`, `current_period_end`, `provider NULL`, `provider_ref NULL`). The function `private.entitlement(subject, feature)` is the only reader. **feature_entitlements**: overrides and grants (beta testers, promos).

### 3.8 Security and admin [MVP]

**audit_logs**: `id bigint identity`, `actor_id NULL`, `workspace_id NULL`, `action text`, `target_type`, `target_id`, `metadata jsonb`, `ip_hash bytea NULL`, `created_at`. Append-only. Covers membership changes, role changes, invitation use, admin actions, exports, deletions.
**reports**: `id`, `reporter_id`, `target_type ('comment'|'feed_item'|'user'|'workspace')`, `target_id`, `reason`, `details`, `status report_status`, `handled_by`, `handled_at`, `created_at`.
**moderation_records** [P2]: actions taken (warn, hide, suspend), linked to reports.
**platform_admins**: `user_id PK`, `granted_by`, `granted_at`. *(Admin status is never a JWT claim the client can influence.)*
**rate_limits**: `PK (bucket_key, window_start)`, `count`. Used by `private.rate_limit(key, max, window)` in RPCs (invites, joins, comments, reports).

### 3.9 Phase 2 / 3 (outline)

- **Family [P2]:** `workspaces(type='family')`, `guardianships(guardian_id, supervised_profile_id)`. Supervised profiles have no auth login in v1, no social features and no free-text sharing.
- **Organizations [P2]:** `organizations`, `departments(organization_id)`, teams = `workspaces(type='team', organization_id, department_id)`, `organization_members`, `workspace_roles`.
- **Reading [P2]:** `books` (shared catalog: title, authors, isbn, language, page_count, cover_url, source), `user_books` (status, current_page, start/target dates), `reading_sessions` (from/to page, minutes), `book_notes`, `reading_clubs` (= group workspace + book + plan), `reading_club_members`, `reading_milestones`.
- **Challenges [P2]:** `challenge_templates`, `challenges` (workspace, dates, rules jsonb, privacy), `challenge_members`, `challenge_activities` (links to activities), `challenge_milestones`.
- **Achievements [P2]:** `achievements` (key, criteria jsonb, category, `public_allowed`), `user_achievements`.
- **Religious [P3]:** `quran_text` (imported read-only from a verified source with a checksum, never edited), `quran_reading_plans`, `prayer_settings` (method, madhab for Asr, adjustments, location: city ID or coarse lat/long rounded to 2 decimals).

## 4. RLS policy summary

All tables: `ENABLE ROW LEVEL SECURITY` + `FORCE`. No table is readable by `anon` except published `activity_categories`, `activity_templates` and their translations.

Helper functions (`private` schema, `SECURITY DEFINER`, `STABLE`, `search_path = ''`):
- `private.is_member(ws uuid)`: an active membership for `(select auth.uid())`
- `private.has_role(ws uuid, roles member_role[])`
- `private.can_view_activity(activity uuid)`: owner, OR assignee, OR (visibility='workspace' AND is_member(ws)), OR shared with the user or a workspace they belong to
- `private.can_view_member_progress(activity uuid, member uuid)`: can_view_activity AND the member's assignment is shared (or the member is the viewer)

| Table | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| profiles | self; members who share a workspace (limited columns via the view `public_profiles`) | trigger only | self | via account-deletion RPC |
| workspaces | is_member | authenticated (type ≠ personal) + entitlement | owner/admin | owner (archive) |
| workspace_members | is_member(ws) | RPC accept_invitation / owner-admin | owner/admin (role); self (leave) | — |
| invitations | owner/admin of ws | owner/admin + rate limit | owner/admin (revoke) | — |
| activities | can_view_activity | is_member + has_permission('activity.create') | owner OR ws admin | owner OR ws admin (archive) |
| activity_assignments | self, or can_view_activity | self (opt in) or admin (for_all_members) | self (pause, share level) | — |
| scheduled_occurrences | self, or can_view_member_progress | materializer (service role) + creation RPC | self (override only) | — |
| activity_completions | self, or can_view_member_progress | self, occurrence.user_id = uid, inside the correction window | self, inside the window | self (= undo, audited) |
| completion_entries | same as completion; `delta` hidden when share_level = status_only (via view) | self | — | — |
| completion_notes | self; others only if shared AND can_view_member_progress | self | self | self |
| completion_events | self; ws admins for group activities | trigger only | never | never |
| feed_items | is_member(ws) AND hidden_at IS NULL | trigger only | actor (hide) | — |
| reactions / comments | is_member(ws of item) | is_member + rate limit | author | author / ws admin |
| notifications | self | service role | self (read_at) | self |
| audit_logs, reports (all) | platform_admins | trigger / RPC | admins | never |

Performance rules: wrap `auth.uid()` as `(select auth.uid())`, index every column a policy uses, and keep helper functions free of recursion through RLS (they read base tables as definer).

## 5. Key DB functions (RPC)

`accept_invitation(text)`, `create_group_workspace(name, …)`, `create_activity(payload)` (activity + schedule + assignments + first materialization in one transaction), `log_completion(occurrence_id, delta|status, client_id)`, `set_occurrence_override(occurrence_id, override, reason)`, `transfer_ownership(ws, user)`, `request_data_export()`, `request_account_deletion()`.

## 6. Retention and deletion

- Account deletion: a 14-day grace period (`deleted_at`), then a hard delete via job. Group feed items by the user are removed. Audit logs keep `actor_id = NULL` and an opaque hash.
- Leaving a group: the user chooses to keep their records privately (assignments detach into their personal space) or to delete them.
- Push subscriptions are pruned after repeated 404/410 responses.
