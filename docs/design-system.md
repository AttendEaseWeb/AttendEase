# AttendEase "Glow" design system

Dark-first, light alternate. Visual and layout only: data flow and behavior are unchanged.

## Palette (`src/styles/tokens.css`)

One CSS-variable source. Light is the default (`:root`), dark overrides under `.dark`. Components must use the role tokens, never raw hex.

| Role | Dark (default) | Light |
| --- | --- | --- |
| `--color-background` | `#0E1116` | `#F5F6FF` |
| `--color-surface` | `#151A22` | `#FFFFFF` |
| `--color-surface-2` | `#1C2330` | `#ECEFFF` |
| `--color-border` | `#2A3342` | `#D9DEF5` |
| `--color-text` | `#E8ECF4` | `#151A2E` |
| `--color-text-muted` | `#9AA6BA` | `#55607A` |
| `--color-primary` | `#7C8CFF` | `#4F5BE8` |
| `--color-primary-glow` | `rgba(124,140,255,0.25)` | `rgba(79,91,232,0.18)` |
| `--color-secondary` | `#3DDBB0` | `#0E9F7E` |
| `--color-on-primary` | `#0B0F1A` | `#FFFFFF` |
| `--color-primary-container` | `#232A4A` | `#E7E9FF` |
| `--color-on-primary-container` | `#DDE1FF` | `#1B2170` |

`--color-surface-variant`, `--color-outline`, `--color-on-surface` and the existing `m3-sys-*` Tailwind names alias these roles so all screens share one theme.

## Status system

Status is always **color + icon + text label**. The vivid hex is the accent; the text token is the accessible variant used on the tinted surface.

| Meaning | Accent | Light text / tint | Dark text / tint | Icon |
| --- | --- | --- | --- | --- |
| Present | `#3DDC97` | `#0B6B4A` / `#E6FBF2` | `#3DDC97` / `#102A22` | `CheckCircle2` |
| Late | `#FFB547` | `#8A5200` / `#FFF3DE` | `#FFB547` / `#2E2413` | `Clock` |
| Absent | `#FF5C70` | `#B3122E` / `#FFE7EA` | `#FF5C70` / `#2E1418` | `XCircle` |
| Excused | `#5AA9FF` | `#1E5FA8` / `#E7F1FF` | `#5AA9FF` / `#14202E` | `FileText` |

`StatusChip`, `Badge`, `StatCard`, the attendance table and Take Attendance all read `--color-status-<state>` for text and `--color-status-<state>-accent` for fills/borders.

## Type, spacing, shape, motion

- **Type:** self-hosted "AttendEase Sans" (`public/fonts/Roboto-Regular.ttf`, Roboto, Apache-2.0) with a system fallback, no remote fonts. Scale 12 / 14 / 16 / 20 / 24 / 32 (nothing below 12px); weights 400 / 600 / 700.
- **Spacing:** 4px grid (`--space-1…8`).
- **Radii:** 12 / 16 / 24 (`--radius-sm/md/lg`).
- **Elevation:** 3 tonal shadows plus one primary-glow shadow. Cards use a 1px border + faint top highlight (`--card-highlight`).
- **Motion:** 150–220ms ease, pressed buttons scale to 0.98, screen changes fade/slide. `prefers-reduced-motion` collapses animation and transition durations.

## Components

| Component | Rules |
| --- | --- |
| Button | 48px min height, 16px/pill radius, subtle primary→lighter gradient for primary, tonal fill for secondary, `active:scale-[0.98]`, visible 2px focus ring. |
| Input / Select | Filled `surface-2`, 1px border, 2px primary focus ring, always a visible label. |
| Card | `surface` + 1px `border` + top highlight; hover adds the primary glow. |
| StatCard | Big number, small label, left status accent, optional progress ring. |
| Badge / StatusChip | Tinted status surface + accessible text + icon; never color-only. |
| Modal | `role="dialog"`, `aria-modal`, labelled title, focus trap, Escape, scroll lock, focus restore. |
| Toast | `aria-live` region, icon tile, surface + outline, auto-dismiss. |
| Skeleton / Empty / Error | Skeleton shimmer; friendly copy plus icon; error keeps `role="alert"`. |
| Offline / Sync | Persistent pill/banner with icon + text; status remains available to screen readers. |
| Navigation | Bottom dock with icon + label for every item, one animated active pill, max 5 items per role. |

## Layout rules

- 360px first: no horizontal overflow; user directory is cards on mobile and a table at `md+`.
- Headers are large bold titles on surface cards, not flat white bars.
- Lists use 56px+ rows, initials avatars from a fixed five-tone palette, status chip on the right.
- Take Attendance has a sticky counts header, large status buttons, "Mark all present", and an always-visible Save bar.

## Contrast (computed from `tokens.css`)

WCAG AA needs 4.5:1 for body text.

| Pair | Light | Dark |
| --- | --- | --- |
| text / surface | 17.23 | 14.75 |
| text / background | 16.00 | 15.97 |
| muted / surface | 6.29 | 7.10 |
| muted / surface-2 | 5.50 | 6.41 |
| on-primary / primary | 5.26 | 6.43 |
| on-primary / gradient end | 4.60 | 8.45 |
| on-primary-container / primary-container | 11.68 | 10.85 |
| on-secondary / secondary | 4.97 | 9.46 |
| on-secondary-container / secondary-container | 11.17 | 11.26 |
| on-error / error | 6.90 | 6.24 |
| on-error-container / error-container | 11.98 | 12.46 |
| present text / tint | 6.05 | 8.63 |
| late text / tint | 5.82 | 8.67 |
| absent text / tint | 5.87 | 5.71 |
| excused text / tint | 5.66 | 6.70 |

`src/styles/tokens.contrast.test.ts` enforces the text pairs so drift fails `npm test`.

## Screen coverage

Auth (role cards), Dashboard (compact greeting, attendance ring, recent absences, admin stats, pending excuses), Classes (list, grade groups, class detail), Schedule, Sessions (styled inside class detail + dashboard "Today"; no standalone Sessions route), Attendance records, Take Attendance, Excuses (submit/list/approve/reject), Users/Directory, Settings/profile menu, Notifications/toasts, Offline banner, Sync status, modals.

## Verification

- `node node_modules/typescript/bin/tsc --noEmit`
- `npm test`
- `npm audit`
- `.github/workflows/ui-screenshots.yml` (manual dispatch): builds with `VITE_ENABLE_DEMO_LOGINS=true`, serves with `vite preview`, runs `scripts/shots.mjs` for public/student/instructor/admin at 360/768/1280 in light and dark, and uploads `screenshots/` + combined `axe.json`.
- Locally: `node scripts/shots.mjs` (Termux uses the system Chromium).
