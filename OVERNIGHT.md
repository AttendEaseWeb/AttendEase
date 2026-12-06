# OVERNIGHT — Soft Material design system (visual-only pass)

## What changed
- **Tokens (single source):** `src/styles/tokens.css` — color roles (surface/surface-variant/on-surface/primary/on-primary/primary-container/outline/error), status colors (present/late/absent/excused) with paired bg, type scale (6 sizes, one family + system fallbacks), 4px spacing scale, radii 8/16/28, 3 elevations, motion 150/200ms.
- **Theme:** `src/client/context/ThemeContext.tsx` — manual toggle `system | light | dark`, persisted in `localStorage` (`attendease-theme`), defaults to system (`prefers-color-scheme`), applies `.dark` on `<html>`. Wired in `src/App.tsx`. Toggle in navbar (cycles system/light/dark).
- **Base/styles:** `src/index.css` — removed remote Google Fonts import (no remote fonts/images), imported tokens, mapped existing `m3-sys-*` Tailwind vars to tokens, flattened gradients/glass to tonal surfaces/elevation.
- **Shared components rebuilt on tokens:** `Button`, `Input` (48px min height, token border/focus/error), `Card` (flat tonal, radius/elevation tokens), `Badge` (token tones), `StatCard` (token tones), `Modal` (kept dialog semantics/focus trap/Escape/focus restore; flat backdrop), `SyncStatus` (“Saved on device / Syncing / Synced / Failed + last synced”), `StatusChip` (icon+label+color; never color-only), `Skeleton`, `EmptyState`, `ErrorState`, `OfflineBanner`, `Toast` (aria-live polite).
- **Navbar:** removed dead search/notification UI, added real theme toggle, removed remote avatar (initials). Kept role/online/profile/logout/schedule behavior.
- **Users screen:** `UserTable` renders mobile cards (<md) and table (md+), fixing mobile overflow; removed remote avatar; tokenized inputs.
- **Scroll/clip:** removed `no-scrollbar` from `FloatingDock` (scrollbars visible where content scrolls); dock tokenized/flat. The screenshot spec asserts `#main-scroll-container` has no horizontal overflow (`scrollWidth - clientWidth <= 1`) and `overflow-y: auto` on every screen.
- **Flat surfaces:** removed the remaining decorative gradients/blur/mix-blend (Auth, Classes, Attendance, Users, Dashboard, AppLoading, SectionDetailModal) and the toast `backdrop-blur`; toasts now use surface/outline tokens.
- **Docs:** `docs/design-system.md` (tokens, status system, component rules, do/don’t).
- **Workflow/spec:** `.github/workflows/ui-screenshots.yml` installs Playwright+axe, captures screenshots, uploads `ui-screenshots` artifact. `tests/ui-screenshots.spec.ts` covers auth/dashboard/classes/attendance/users/take-attendance at 360/768/1280 in light+dark, seeds a class/roster fixture for the Take Attendance dialog, asserts no horizontal clipping, and runs `AxeBuilder` (no violations asserted). `playwright.config.ts` included (excluded from tsc).

## Screenshot artifacts (CI, measured)
- Workflow: `.github/workflows/ui-screenshots.yml` (pinned to `ubuntu-24.04`) runs `tests/ui-screenshots.spec.ts` and uploads the `ui-screenshots` artifact.
- Latest successful run: https://github.com/AttendEaseWeb/AttendEase/actions/runs/47585378770 (pull request on `feat/registration-hardening-rls`).
- Artifact contents: 36 PNGs at `test-results/screenshots/{auth,dashboard,classes,attendance,users,take-attendance}-{light,dark}-{360,768,1280}.png` plus matching `axe-*.json`.
- Dimensions verified from PNG headers: 360x800, 768x1024, 1280x800. All six screens present in both themes at all three widths.

## Axe results (CI, measured)
- 36/36 captures: **0 violations** (no minor, moderate, serious, or critical).
- Fixed during this pass: login/attendance/classes `color-contrast` (wait for entrance animations, status tokens instead of raw emerald/amber/purple, primary tokens for grade badges), `select-name` on Attendance filters, `aria-prohibited-attr` on the navbar online pill, `aria-allowed-role` on the auth form, `landmark-one-main`/`region` on auth (root is `<main>`), `page-has-heading-one` (h1 on Attendance/Classes/Users), and `heading-order` (grade cards h2 under the page h1).
- `take-attendance`: the spec stubs `/api/classes`, `/api/sessions`, `/api/users`, and `/api/excuses/class/*` with one class and two students (service workers blocked), then opens the modal and asserts `getByRole("dialog")`. The six captures are the open dialog and are distinct from the Classes captures in every viewport.

## Verify (local)
- `tsc --noEmit`: pass
- `npm test`: 31/31 pass (includes automated token contrast test)
- `npm audit`: 0 vulnerabilities

## Needs review
- Visual review of the 36 PNGs (screenshots are artifacts, not eyeballed here).
- Live prod still serves `main`; merge PR #12 to deploy the design system.
- Deeper feature components may retain palette utility classes; axe passes but visual consistency is worth a look.

## Contrast results (measured, automated)
`src/styles/tokens.contrast.test.ts` parses `src/styles/tokens.css` and asserts every text/background role pair >= 4.5:1. `npm test` passes both theme tests (31/31 total). Measured ratios:
- Light: on-surface 16.27, on-surface-variant 10.48 (on surface) / 8.55 (on surface-variant), on-primary 6.44, on-primary-container 13.32, on-secondary-container 13.24, on-error 6.54, on-error-container 12.77; present 5.16, late 5.22, absent 5.14, excused 5.26.
- Dark: on-surface 13.27, on-surface-variant 10.05 / 5.48, on-primary 7.71, on-primary-container 7.23, on-secondary-container 7.19, on-error 7.66, on-error-container 7.17; present 7.17, late 8.27, absent 9.13, excused 7.42.
