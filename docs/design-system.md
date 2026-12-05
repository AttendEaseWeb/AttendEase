# AttendEase Soft Material design system

Visual-only system formalizing the existing Material 3-style look. Behavior unchanged.

## Tokens (`src/styles/tokens.css`)
Single source of truth as CSS variables, light defaults on `:root`, dark overrides on `.dark`.

- **Color roles:** `--color-surface`, `--color-surface-variant`, `--color-on-surface`, `--color-on-surface-variant`, `--color-primary`, `--color-on-primary`, `--color-primary-container`, `--color-on-primary-container`, `--color-outline`, `--color-outline-variant`, `--color-error` (+ on/container). Text/background pairs are chosen for >= 4.5:1 contrast (body text on surface/containers).
- **Status (color + icon + text label, never color alone):** present (`#1b6e3a` / bg `#dceddf`, check icon, "Present"), late (`#8a5a00` / `#ffefcf`, clock, "Late"), absent (`#b3261e` / `#f9dedc`, x-circle, "Absent"), excused (`#4f5f7a` / `#e3e8f2`, file icon, "Excused"). Dark values keep the same meaning with lightened foregrounds.
- **Type:** one family (`Roboto, Noto Sans, Segoe UI, system-ui, -apple-system, sans-serif`, no remote fetch). 6 sizes: display 36, title 22, subtitle 16, body 14, label 13, caption 12.
- **Spacing:** 4px grid (`--space-1..8` = 4/8/12/16/20/24/32px).
- **Radii:** sm 8px, md 16px, lg 28px.
- **Elevation:** 3 flat tonal shadows (`--elevation-1..3`), no glass/gradient.
- **Motion:** 150–200ms (`--motion-fast/base`); disabled under `prefers-reduced-motion`.

## Theme
`ThemeProvider` (`src/client/context/ThemeContext.tsx`) supports `system | light | dark`, persisted in `localStorage` (`attendease-theme`). `system` follows `prefers-color-scheme`. Toggle in the navbar.

## Components (shared)
- **Button:** min 48px tap target, variants primary/secondary/tonal/outline/danger/ghost, visible focus ring.
- **Input/Select:** min 48px height, label/placeholder contrast, focus ring.
- **Card:** flat tonal surface, outline, elevation-1; no blur gradient.
- **Badge / StatusChip:** StatusChip shows icon + label + color for attendance states.
- **Modal:** dialog semantics, focus trap, Escape closes, body scroll lock, focus restore.
- **Toast:** `aria-live="polite"` status region.
- **Skeleton / EmptyState / ErrorState / OfflineBanner / SyncStatus:** tokenized, calm, labeled.

## Do / don't
- Do use tokens/roles; don't hardcode hex colors in components.
- Do show status as icon + label + color; don't rely on color alone.
- Do keep tap targets >= 48px and visible focus.
- Do keep motion <= 200ms and respect `prefers-reduced-motion`.
- Don't use heavy gradients/glass or remote images/fonts.
- Don't change behavior/data flow for visual work.

## Accessibility
- Text/role pairs target WCAG AA (>= 4.5:1) for body text.
- Manual + automated checks: Playwright screenshots (`.github/workflows/ui-screenshots.yml`) capture 360/768/1280 light+dark; axe checks run in the same workflow (add/extend `tests/ui-screenshots.spec.ts` as the UI stabilizes).
