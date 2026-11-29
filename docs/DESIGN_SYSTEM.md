# RIFQ — Design System & Information Architecture

Status: Draft v0.1. Stage 2 turns this into an interactive component library and primary screens, reviewed in Arabic first.

---

## 1. Design principles

1. **Calm over busy.** One primary action per screen. Whitespace does the grouping, not boxes. Cards appear only when an item is truly a discrete, actionable object.
2. **The check-in is the product.** Completing today's activity must be the fastest, most satisfying interaction in the app: one thumb, under a second, with a quiet, tactile response.
3. **Progress without pressure.** Visualizations show what you did, not how much you failed. A missed day is a neutral gap, never red.
4. **Bilingual by birth.** Every component is designed in Arabic and Latin scripts at the same time.
5. **Warm, not cute.** Human copy, subtle texture and restrained gold. No mascots and no confetti explosions.

## 2. Color tokens

Semantic tokens map to raw palette values. Components use **semantic tokens only**.

### 2.1 Palette
| Token | Light | Use |
|---|---|---|
| forest-900 | `#123329` | headings on light, pressed states |
| forest-700 | `#1E4D3F` | **primary**: buttons, active nav, completed state |
| forest-500 | `#3E7A63` | hover, secondary fills |
| sage-300 | `#B7C8B4` | partial progress, chart secondary |
| sage-100 | `#E3EBDF` | subtle selection, completed-day tint |
| ivory-50 | `#FBF8F1` | **app background** |
| ivory-100 | `#F4EFE3` | sunken areas, sidebar |
| paper | `#FFFDF8` | raised surfaces (sheets, popovers) |
| line | `#E4DED1` | hairline borders, dividers |
| gold-500 | `#B8924A` | **accent, sparingly**: milestones, focus of celebration |
| gold-700 | `#8A6A2C` | gold text on light (AA contrast) |
| charcoal-900 | `#1E2220` | primary text |
| charcoal-600 | `#4B524E` | secondary text |
| charcoal-400 | `#7D857F` | tertiary / placeholders (large text only) |
| amber-600 | `#A86B12` | warnings |
| clay-600 | `#A8443A` | destructive actions only (**never** for missed activities) |
| ink-blue-600 | `#35617F` | info, links in long text |

### 2.2 Dark theme (not a simple inversion)
bg `#0E1412` · sunken `#121A17` · surface `#18211D` · line `#26312C` · text `#ECE7DC` · text-2 `#B4B9B3` · primary `#7DB69A` · primary-fill `#24533F` · gold `#D3AE66`.

### 2.3 Semantic tokens
`bg.app, bg.sunken, bg.surface, bg.selected · fg.primary, fg.secondary, fg.muted, fg.onPrimary · border.subtle, border.strong, border.focus · action.primary(.hover/.pressed), action.secondary, action.destructive · state.done, state.partial, state.excused (sage, dotted), state.rest (ivory-100, hatched), state.empty (line) · accent.milestone`.

All text/background pairs are checked against WCAG 2.2 AA (4.5:1 body, 3:1 large text and UI components) by an automated token test.

## 3. Typography

| Role | Latin (en/fr) | Arabic |
|---|---|---|
| UI / body | **IBM Plex Sans** | **IBM Plex Sans Arabic** (same family, so weights and rhythm match) |
| Editorial accents (greetings, review headlines) | **Fraunces** (soft optical serif) | **Noto Naskh Arabic** |
| Numerals in stats | Plex Sans tabular figures | Plex Sans Arabic. Digits follow the user's numeral setting |
| Quran text (P3) | — | A verified Uthmani script font from the text source (e.g. KFGQPC), used only for Quranic text |

All fonts are OFL-licensed and self-hosted via `next/font` (no third-party font requests).

**Scale (rem, 16 px base):** 12 · 13 · 14 · 16 · 18 · 20 · 24 · 30 · 36 · 44.
**Arabic adjustments:** +1 step size for body text on small screens, line-height 1.7 (Latin 1.5), **no letter-spacing, no uppercase or small-caps styles** (Latin labels use sentence case too, so both scripts share one style), and no italics for Arabic emphasis (use weight).

## 4. Space, shape, elevation, motion

- **Spacing:** 4-pt base: 4, 8, 12, 16, 20, 24, 32, 40, 56, 72.
- **Radius:** 6 (inputs, chips), 10 (buttons, list groups), 16 (sheets, dialogs), full (avatars, check control).
- **Elevation:** mostly borders + tone. Shadows only for floating layers: `0 1px 2px rgb(30 34 32 / .06), 0 8px 24px rgb(30 34 32 / .08)`.
- **Motion:** 120 ms (state), 200 ms (enter), 280 ms (sheets), easing `cubic-bezier(.2,.8,.2,1)`. Honors `prefers-reduced-motion` (everything becomes a fade). The completion animation is a short ring-fill plus a soft haptic (`navigator.vibrate(10)` where supported), once per check-in. Nothing loops.

## 5. Iconography
One outline icon set at 1.5 px stroke (candidate: Lucide, tree-shaken; verified at Stage 2) plus about 20 custom icons in the same style for things the set lacks (prayer mat, Quran stand, crescent, water drop with level, family). Activity icons are chosen from a curated list of ~120, not free-form. Directional icons (arrows, chevrons, progress direction) **mirror in RTL**. Clocks, checkmarks and media "play" icons do **not**.

## 6. Components

**Primitives** (built on accessible headless primitives, candidate Radix UI, verified at Stage 2): Button, IconButton, Input, Textarea, Select, Combobox, Checkbox, Switch, RadioGroup, SegmentedControl, Slider, DatePicker (locale and week-start aware, optional Hijri sub-labels), TimePicker (12/24 h by locale), Dialog, Sheet (bottom on mobile, side on desktop), Popover, Tooltip, Toast, Tabs, Avatar, AvatarStack, Badge, Skeleton, EmptyState.

**Domain patterns**
- **CheckControl**: the core control. A 48 px circle (minimum 44 px target):
  - binary: tap → fills forest with a check. Long-press / ⋯ → excuse / rest / note.
  - quantity/counter/duration: a progress ring plus a `+` quick-add. Tap the ring → precise entry sheet.
  - checklist: a ring segmented by item count.
  - States: empty · partial · done · excused · rest · paused · locked (outside the correction window). Every state is distinguishable **without color** (fill pattern + icon + label).
- **ActivityRow**: icon · name (`<bdi>`) · schedule hint · CheckControl at the trailing edge (the right edge in LTR, the left edge in RTL, so it stays under the thumb in both).
- **TodayGroup**: activities grouped by space (Personal, each group) with a subtle progress fraction.
- **WeekStrip**: 7 days with density dots. Swipe direction follows the reading direction.
- **MonthHeatmap**: calendar grid. Intensity in sage → forest tones. Excused days dotted, rest days hatched, future days empty.
- **MemberGrid**: members × days for a group activity. Respects share levels ("status only" members show done / not done, no values).
- **FeedItem**: actor, sentence from a message key, time, supportive reactions (encourage 👏, heart 💚, dua 🤲 if religious content is on), comment count.
- **ProgressArc**: weekly completion as an arc, not a full ring. The unfilled part is `line`, never red.
- **StreakBadge**: counts "days kept" with rest and excused days preserved. Flame imagery is avoided (it signals pressure). A small growing-sprout motif instead.
- **InviteCard**: code in monospace, copy and share (Web Share API), expiry.
- **EmptyStates**: illustrated with simple line art in sage/gold plus one clear action.

## 7. Layout

**Mobile (< 768 px)**
- Bottom navigation: **Today · Calendar · [+] · Spaces · Me**. The center `+` opens "New activity / New group / Join with code".
- Primary actions sit in the bottom third. Sheets instead of new pages for quick edits.
- Safe-area insets respected (installed PWA).

**Tablet (768–1199 px):** a sidebar collapsed to icons. Content max-width 720 px.

**Desktop (≥ 1200 px)**
- Collapsible sidebar (inline-start): workspace switcher, Today, Calendar, Activities, Spaces (list), Notifications, Settings.
- Main column max 760 px for lists. Optional context panel (inline-end, 360 px) for activity detail and the member grid.
- Keyboard: `c` complete the focused row, `n` new activity, `g t` / `g c` navigation, `⌘K` command palette (P2).

## 8. RTL rules
- Use only logical properties (`margin-inline-start`, `inset-inline-end`, `text-align: start`).
- Mirror: navigation order, chevrons, progress-fill direction, carousels and swipes, the sidebar side.
- Keep left-to-right: numbers, times, phone numbers, charts' time axes (*decision: charts flow in the reading direction for Arabic. Validated with Arabic users in Stage 2*), media controls, brand logo.
- Mixed content: user strings in `<bdi>`, `dir="auto"` on inputs.
- Arabic digits follow the user preference (Maghreb users mostly use 0-9, Mashriq users often use ٠-٩).

## 9. Voice and tone (all three languages)
- Encouraging, never shaming. ✅ "Pick up where you left off." ❌ "You broke your streak!"
- Religious phrases (e.g. "Taqabbal Allah", "Barak Allah fik") appear **only** when religious content is enabled, and only in reviewed microcopy.
- French: *tutoiement* or *vouvoiement*? Recommend **vous** at launch (international, respectful). Revisit later.
- Arabic: Modern Standard Arabic for the UI. Gender-inclusive phrasing where possible (verbal nouns, imperative avoided where gendered). Optionally a gender preference for addressing the user, to be decided in Stage 2.

## 10. Accessibility
WCAG 2.2 AA. Visible focus ring (2 px `border.focus` + offset). Screen-reader labels from i18n keys ("Mark *Read 10 pages* as done for today"). Live regions for check-in results. Status is never conveyed by color alone. Text scales to 200 % without loss. All flows can be completed by keyboard.

---

## 11. Navigation and screen hierarchy (MVP)

```
/[locale]
├─ (public)      /            landing (minimal)  · /privacy · /terms
├─ (auth)        /sign-in · /sign-up · /forgot · /reset · /auth/callback
├─ (onboarding)  /welcome → language → name → interests → religious-content → timezone → first-activity → done
├─ (app)
│  ├─ /today                   ★ default home: today across all spaces
│  ├─ /calendar                month/week · day detail sheet
│  ├─ /activities              all my activities (filter by space/category/status)
│  │   ├─ /new                 template picker → configure → schedule → reminder → sharing
│  │   └─ /[activityId]        overview · history · stats · (edit, pause, archive)
│  ├─ /spaces                  personal + groups list · create · join with code
│  │   └─ /s/[workspaceId]     tabs: Today · Feed · Activities · Members · Settings
│  │        └─ /activities/[activityId]   member grid · my record
│  ├─ /notifications
│  ├─ /me                      profile · weekly/monthly overview · streaks
│  └─ /settings                account · language & region · privacy · notifications · religious content · data export · delete account
├─ /join/[token]               invitation preview → (auth) → accept
└─ /admin                      (platform admins) reports · templates · categories · users · workspaces · audit · health
```

**Primary screens for Stage 2:** Onboarding (6), Today, Activity creation (4 steps), Activity detail, Calendar, Group home (Today + Feed), Member grid, Join preview, Notifications, Settings/Privacy, plus empty, loading, error and offline states for each. Each is delivered in **ar, en, fr × mobile, desktop × light, dark**.
