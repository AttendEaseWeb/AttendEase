# AttendEase layout guide

Mobile-first layout rules for every screen. Visual/layout only: behavior and routes are unchanged.

## Shell

- **Top bar:** 48px (`h-12`), logo + "AttendEase", sync icon (opens a sheet), avatar menu. Theme switch, install and schedule live inside the avatar menu.
- **Bottom nav:** 64px (`h-16` + safe area), max 4 items per role, icon + 12px label, animated active pill. At 1024px+ it becomes a 80px left rail.
- **Content:** top padding = bar + 16px, bottom padding = nav + 16px, 16px page padding, max width 1100px, never under either bar.

## Header pattern

Every page starts with a title row, not a hero card: H1 24px/700 on the left, one primary action on the right, one optional menu (`...`) for secondary actions. Description is one muted 14px line at most.

## Sync

`SyncStatus` is a top-bar icon with a details sheet. `SyncBanner` is a slim 28px strip that appears only when offline or when sync failed. No floating pill.

## Surfaces

- One card level per region. Lists inside a card use dividers, not nested boxes.
- Glow shadow only on the primary button and the app hero, never on every card.

## Stats

- 2x2 at 360px, value 20px/700, label 12px, left status accent, optional ring.
- When every value is zero, render a single "No data yet" line instead of the grid. The dashboard keeps one stats strip only (no duplicate ring).

## Empty / loading / error

- Empty: 32px icon, title, hint, one button, max 120px tall.
- Loading: `Skeleton` shimmer blocks that match the final layout.
- Error: `role="alert"` with friendly copy and an icon.

## Lists

- 56px minimum rows, dividers, initials avatar left, status chip or chevron right. Section rows: Launch Attendance primary, View section as text, edit/delete in an overflow menu.
- Tables become card rows below 640px.

## Search and filters

- One search field with placeholder + `aria-label`, no visible label and no keyboard hints on touch screens.
- Filters collapse into an icon that opens a bottom sheet below 640px (Classes, Attendance log, Directory).
- Chips scroll horizontally with hidden scrollbars, snap points, a right-edge fade, 44px minimum height, and the selected chip scrolled into view. Expand/Collapse all is one toggle.

## Forms

Single column, label above, 48px inputs, 2px primary focus ring, sticky bottom action bar. Applied to login, excuse request, schedule and directory sheets.

## Secondary screens

- **Excuses:** submit form with labeled 48px fields and a sticky action bar; list rows inside the dashboard card; approve/reject stays on the row.
- **Schedule:** 56px entry rows, labeled time fields, sticky Done bar.
- **Settings:** the avatar menu (theme, install, schedule, sign out) is the settings surface.
- **Notifications:** toasts sit above the bottom nav on mobile, use 200ms ease, and never cover the bars.
- **Login:** the identifier field follows the role (LRN for students, email for staff); the test-login row and Account Type picker are unchanged.

## Breakpoints

| Width | Behavior |
| --- | --- |
| 360px | Single column, max 2 stats, sheets for filters, card rows for tables, 44px chips |
| 640px | Tables may show, inline filters |
| 768px | Two columns where useful |
| 1024px | Left nav rail, max content 1100px |

## Polish

Dark theme with indigo primary, tinted light theme, self-hosted "AttendEase Sans" (`public/fonts/Roboto-Regular.ttf`, system fallback, no remote fonts), radii 12/16/24, motion 150–220ms (`--motion-fast/base/slow`) with `prefers-reduced-motion`, status always color + icon + text.

## Verification

- `node node_modules/typescript/bin/tsc --noEmit`
- `npm test`
- `npm audit`
- Muted text check: `#9AA6BA` on `#0E1116` = 7.69:1, on `#151A22` = 7.10:1.
- `node scripts/shots.mjs` (public/student/instructor/admin at 360/768/1280, light/dark) writes `screenshots/*.png` and `screenshots/axe.json`; the script also flags horizontal overflow.
- `.github/workflows/ui-screenshots.yml` (`workflow_dispatch`) builds with `VITE_ENABLE_DEMO_LOGINS=true`, serves with `vite preview`, and uploads artifacts. That build is never deployed.
