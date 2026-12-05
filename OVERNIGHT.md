# OVERNIGHT — Soft Material design system (visual-only pass)

## What changed
- **Tokens (single source):** `src/styles/tokens.css` — color roles (surface/surface-variant/on-surface/primary/on-primary/primary-container/outline/error), status colors (present/late/absent/excused) with paired bg, type scale (6 sizes, one family + system fallbacks), 4px spacing scale, radii 8/16/28, 3 elevations, motion 150/200ms.
- **Theme:** `src/client/context/ThemeContext.tsx` — manual toggle `system | light | dark`, persisted in `localStorage` (`attendease-theme`), defaults to system (`prefers-color-scheme`), applies `.dark` on `<html>`. Wired in `src/App.tsx`. Toggle in navbar (cycles system/light/dark).
- **Base/styles:** `src/index.css` — removed remote Google Fonts import (no remote fonts/images), imported tokens, mapped existing `m3-sys-*` Tailwind vars to tokens, flattened gradients/glass to tonal surfaces/elevation.
- **Shared components rebuilt on tokens:** `Button`, `Input` (48px min height, token border/focus/error), `Card` (flat tonal, radius/elevation tokens), `Badge` (token tones), `StatCard` (token tones), `Modal` (kept dialog semantics/focus trap/Escape/focus restore; flat backdrop), `SyncStatus` (“Saved on device / Syncing / Synced / Failed + last synced”), `StatusChip` (icon+label+color; never color-only), `Skeleton`, `EmptyState`, `ErrorState`, `OfflineBanner`, `Toast` (aria-live polite).
- **Navbar:** removed dead search/notification UI, added real theme toggle, removed remote avatar (initials). Kept role/online/profile/logout/schedule behavior.
- **Users screen:** `UserTable` renders mobile cards (<md) and table (md+), fixing mobile overflow; removed remote avatar; tokenized inputs.
- **Scroll/clip:** removed `no-scrollbar` from `FloatingDock` (scrollbars visible where content scrolls); dock tokenized/flat.
- **Docs:** `docs/design-system.md` (tokens, status system, component rules, do/don’t).
- **Workflow/spec:** `.github/workflows/ui-screenshots.yml` installs Playwright+axe, captures screenshots, uploads `ui-screenshots` artifact. `tests/ui-screenshots.spec.ts` covers auth/dashboard/classes/attendance/users/take-attendance at 360/768/1280 in light+dark and runs `AxeBuilder` (no violations asserted). `playwright.config.ts` included (excluded from tsc).

## Screenshot artifacts
- Workflow: `.github/workflows/ui-screenshots.yml` uploads `ui-screenshots` artifact from `test-results/screenshots/*`. Not executed locally (Playwright browsers/deps not installed in Termux).

## Axe / contrast
- Axe: spec runs `@axe-core/playwright` `AxeBuilder().analyze()` and asserts zero violations for each captured screen. **Not run locally** (deps/browsers not installed here).
- Contrast (by token choice): body/on-surface pairs use dark-on-light / light-on-dark roles (target >=4.5:1). Status fg/bg pairs chosen for label readability; status also carries icon+text. **No automated contrast report generated locally.**

## Verify (local)
- `tsc --noEmit`: pass
- `npm test`: 29/29 pass
- `npm audit`: 0 vulnerabilities

## Needs review / not finished (blockers)
- **Playwright screenshots/axe not executed here (blocked in Termux):** no browser binaries, and lockfile cannot be updated here (`npm EALLOWREMOTE`), so workflow installs Playwright/axe with `npm install --no-save`. I cannot produce screenshot artifacts or an axe pass report from this environment. Action needed: run `.github/workflows/ui-screenshots.yml` (workflow_dispatch) or run `npm ci && npm install --no-save @playwright/test@1.53.0 @axe-core/playwright@4.10.2 && npx playwright install --with-deps chromium && npx playwright test tests/ui-screenshots.spec.ts` in CI/desktop; artifact `ui-screenshots` will contain `test-results/screenshots/*`.
- **Contrast:** token pairs were chosen for >=4.5:1 (documented in `docs/design-system.md`), but no automated contrast measurement was run.
- **Screen refactor pass applied mechanically** to Dashboard/Classes/Attendance/Take Attendance/Auth/Users/App (removed gradients/backdrop blur/no-scrollbar/bg-white hardcodes; token-mapped surfaces). Some residual palette utility classes may remain in deeper components; visual QA on CI screenshots/manual browser needed.
- No `scroll-mask` found in code; scrollbar visibility ensured by removing `no-scrollbar` on content containers. Visual clip behavior not browser-verified.

## Token contrast pairs (design values; not tool-measured)
- Light: on-surface `#1c1b1f` on surface `#fbf8fd` (high contrast); on-surface-variant `#49454f` on surface; on-primary `#ffffff` on primary `#6750a4`; status fg on status bg (present `#1b6e3a`/`#dceddf`, late `#8a5a00`/`#ffefcf`, absent `#b3261e`/`#f9dedc`, excused `#4f5f7a`/`#e3e8f2`).
- Dark: on-surface `#e6e1e5` on surface `#1c1b1f`; on-primary `#381e72` on primary `#d0bcff`; status fg on dark bg (present `#7dd89a`/`#1f3a2a`, late `#f5c86a`/`#3d2f12`, absent `#f2b8b5`/`#3b1a19`, excused `#b8c7dd`/`#2a3342`).
- Status meaning is never color-only (icon + text label in `StatusChip`).

## Final blocker (environment)
- Authenticated screenshots/axe for Dashboard/Classes/Attendance/Take Attendance/Users cannot be produced here: Termux local dev fails (`rolldown-binding.wasi.cjs` missing) and live prod has demo logins disabled/old code. `scripts/shots.mjs` updated to click demo role and capture tabs + best-effort Take Attendance (read-only). Run on CI/dev with `VITE_ENABLE_DEMO_LOGINS=true` and record artifact/axe results here.
- Axe probe on current live login (Puppeteer) showed `aria-allowed-role` minor, `landmark-one-main` moderate, `region` moderate (no color-contrast reproduced on that probe); earlier shot run reported `color-contrast serious (1 node)` on light login. Light `on-surface-variant` darkened to `#3f3a45` for safety.

## Contrast results (measured, automated)
`src/styles/tokens.contrast.test.ts` parses `src/styles/tokens.css` and asserts every text/background role pair >= 4.5:1. `npm test` passes both theme tests (31/31 total). Measured ratios:
- Light: on-surface 16.27, on-surface-variant 10.48 (on surface) / 8.55 (on surface-variant), on-primary 6.44, on-primary-container 13.32, on-secondary-container 13.24, on-error 6.54, on-error-container 12.77; present 5.16, late 5.22, absent 5.14, excused 5.26.
- Dark: on-surface 13.27, on-surface-variant 10.05 / 5.48, on-primary 7.71, on-primary-container 7.23, on-secondary-container 7.19, on-error 7.66, on-error-container 7.17; present 7.17, late 8.27, absent 9.13, excused 7.42.
