# RIFQ — Security & Privacy

Status: Draft v0.1. *This is an engineering plan, not legal advice. Before launch, have a qualified lawyer review compliance for each market.*

---

## 1. Security model in one paragraph
Every request is made as an identified user (Supabase JWT). PostgreSQL decides what that user can read and write through Row Level Security, constraints, triggers and a small set of audited RPC functions. The Next.js server, the PWA and future native apps are all treated as **untrusted clients**. The service role key exists only in Edge Functions and admin handlers, with narrow, reviewed queries.

## 2. Assets and threats

| Asset | Threats | Primary controls |
|---|---|---|
| Private activities, notes, religious practice data (sensitive: it can reveal religious belief) | Cross-workspace leaks, IDOR, over-broad feed | RLS everywhere, notes in a separate table, feed snapshots built under share-level rules, pgTAP leak tests |
| Group membership | Invite brute force, link leaks, privilege escalation | Hashed 256-bit tokens, rate-limited codes, expiry and revocation, role changes only by owner/admin, audit |
| Accounts | Credential stuffing, session theft | Supabase Auth, leaked-password protection, rate limits, HttpOnly secure cookies, short JWT expiry + refresh rotation |
| Admin console | Escalation | `platform_admins` table (not client claims), separate layout + server check + RLS, MFA required for admins, every action audited |
| Uploads (avatars, P2 evidence) | Malware, oversized files, EXIF location leaks | Private buckets, signed URLs, MIME and size allow-list, server-side re-encode to strip EXIF |
| Notifications | Spam, phishing look-alikes | Server-generated content from message keys only, no user-provided URLs in push |
| Minors (P2) | Exposure to adults, data over-collection | Supervised profiles: no login, no social, no free text, guardian-only visibility |

## 3. Authorization

- **Roles (MVP):** `owner`, `admin`, `member` per workspace. Platform admin is separate.
- **Permission matrix** (single source: `private.has_permission(ws, permission)` mirrored in `packages/domain/permissions.ts` for UI hints only):

| Permission | owner | admin | member |
|---|---|---|---|
| workspace.update / archive | ✓ / ✓ | ✓ / — | — |
| members.invite | ✓ | ✓ | configurable |
| members.remove / change role | ✓ | ✓ (members only) | — |
| activity.create | ✓ | ✓ | configurable (default ✓) |
| activity.edit / archive (others') | ✓ | ✓ | — |
| announcement.create | ✓ | ✓ | — |
| comment.moderate | ✓ | ✓ | — |
| completions.edit (others') | **nobody** | **nobody** | **nobody** |

Nobody can create, edit or delete another person's completion. Supervised-child records (P2) are the only exception, and only for their guardian.

## 4. RLS implementation rules
1. RLS is enabled **and forced** on every table in `public`. CI fails on any table without policies.
2. Helper functions are `SECURITY DEFINER`, `STABLE`, `SET search_path = ''`, live in the non-exposed `private` schema, and are owned by a role with no other privileges.
3. Always `(select auth.uid())`, never bare `auth.uid()` (lets Postgres cache it per statement).
4. RPCs that bypass RLS (`accept_invitation`, account deletion) re-check every condition explicitly and are covered by dedicated tests.
5. Views exposed to clients use `security_invoker = true`.
6. Denormalized columns used by policies (`activity_id`, `user_id` on occurrences/completions) are immutable (trigger-enforced).

## 5. Input validation
- zod schemas in `packages/domain` are shared by client forms and Server Actions.
- The same rules are repeated as DB `CHECK` constraints and validation functions (length limits, enum values, JSONB shape for `config` and `rule`). The DB is the final authority.
- Text is stored as given and **escaped at render** (React default). No `dangerouslySetInnerHTML` with user content. Lint rule.
- Bidi safety: user-generated names and notes render inside `<bdi>` so a malicious RTL override can't spoof surrounding UI.

## 6. Rate limiting
`private.rate_limit(bucket, max, window)` (Postgres, no extra infrastructure) is applied in RPCs:

| Action | Limit (initial) |
|---|---|
| Invitation code attempts | 10 / 10 min per user + 50 / hour per IP hash |
| Invitation creation | 30 / day per user |
| Group creation | 10 / day per user |
| Comments | 30 / 10 min per user |
| Reports | 20 / day per user |
| Data export | 2 / day per user |

Supabase Auth's built-in rate limits cover sign-in, sign-up and OTP. Vercel's firewall covers coarse request flooding. A dedicated limiter (e.g. Upstash) is added only if measurements show a need *(ADR-013)*.

## 7. Secrets and configuration
- No secrets in the repo. `.env.example` documents every variable. Vercel and Supabase secret stores hold the real values.
- Keys: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (public by design, safe only because of RLS), `SUPABASE_SERVICE_ROLE_KEY` (server/Edge only), `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`, `SMTP_*`, `GOOGLE_OAUTH_*`, `SENTRY_DSN` (optional).
- CI secret scanning (gitleaks or GitHub secret scanning). An import guard (`server-only`) on modules that read the service role key.

## 8. Web security headers
Strict CSP with nonces (no `unsafe-inline` scripts), `frame-ancestors 'none'`, HSTS, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (geolocation off until the P3 prayer module asks for it), and CSRF protection through Server Actions' origin checks plus SameSite=Lax cookies.

## 9. Privacy by design
- **Data minimization:** MVP collects email, display name, optional avatar, time zone, language and the activity data the user creates. No birth date, phone, precise location, contacts or ad identifiers.
- **Religious data is sensitive personal data** under many regimes (GDPR Art. 9, and similar categories elsewhere). It is opt-in, private by default, never used for marketing, and never sent to third-party analytics.
- **Defaults:** activities private. Group share level `status_only`. Notes private. Not discoverable by username. Streaks hidden from others.
- **Data export:** a JSON archive (profile, activities, schedules, completions, notes, memberships), generated by an Edge Function and delivered via a signed URL that expires in 24 h.
- **Account deletion:** in-app, two-step confirmation, a 14-day grace period, then a hard delete job. An audit entry records that the deletion happened, without personal data.
- **Analytics:** server-side aggregate counters only in the MVP. Any future analytics tool must be privacy-preserving and consent-gated where the law requires.

## 10. Minors (Phase 2 design, fixed now)
- MVP: sign-up requires the user to confirm they are at least 16 (age of digital consent varies by country: 13–16). Under-age users are directed to ask a parent to create a family space later.
- P2 **supervised profiles:** created by a guardian inside a family workspace. No email, no password, no login of their own in v1. Visible only to that family's guardians. No comments, reactions, feeds outside the family, rankings, public anything or free-text sharing. Deleted on guardian request.
- A later version may add child logins with verified parental consent, only after legal review per market.

## 11. Compliance checklist (to be validated by counsel)
- EU/EEA + France: GDPR (lawful basis, Art. 9 explicit consent for religious data, DPA with Supabase/Vercel/email provider, records of processing).
- Algeria: Law No. 18-07 on personal data protection (registration and authorization with the national authority may be required).
- Morocco: Law 09-08 (CNDP). Tunisia, Gulf states: check at expansion.
- US users: COPPA (no under-13 accounts), CCPA if thresholds are met.
- App stores (P3): account deletion inside the app (already planned), privacy labels.

## 12. Security testing (see TESTING_STRATEGY.md)
- pgTAP cross-tenant matrix: for each table × each role (anon, outsider, member, admin, owner, other-workspace member) × each operation → expected allow or deny.
- Playwright negative tests: direct URL access to another group, tampered IDs in Server Action payloads, expired, revoked and over-used invites.
- Automated checks: dependency audit, secret scan, CSP check, `supabase db lint`, Supabase security advisors.
- A manual review of every migration that touches policies or SECURITY DEFINER functions (PR template checkbox).

## 13. Incident basics
Audit logs + Supabase logs are kept 90 days. A documented key-rotation runbook (service role, VAPID, SMTP). A user-facing security contact (`security@` + `/.well-known/security.txt`).
