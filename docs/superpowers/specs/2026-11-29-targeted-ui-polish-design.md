# Targeted UI polish design

## Intent

Improve AttendEase’s visual hierarchy, readability, responsive reliability, and accessible interaction feedback without changing routes, product behavior, factual copy, roles, data flow, or adding dependencies. This is refinement, not a rebrand.

## Scope

A small pass over:

- `src/index.css`
- shared `Button`, `Card`, `StatCard`, navigation, and loading primitives
- the app shell in `src/App.tsx`
- `src/client/features/dashboard/pages/DashboardPage.tsx` and its stats/activity components
- `src/client/features/auth/pages/AuthPage.tsx`

## Goals

- Preserve current product truth and controls.
- Make primary actions and current navigation clearer.
- Use existing Material 3 semantic tokens with consistent spacing, radii, focus, hover, active, disabled, loading, empty, error, and success states.
- Improve mobile layout, safe areas, touch targets, long-content wrapping, and prevent navigation from covering content.
- Render the already-loaded dashboard loading, active-session, and empty states instead of leaving blank regions.
- Remove incidental empty regions and reduce decorative noise.
- Keep keyboard focus visible and make motion respect `prefers-reduced-motion`.
- Preserve scrolling; stop hiding scrollbars globally.
- Keep React rendering lightweight; no new data fetching or client state beyond presentation state.

## Non-goals

- No full-site redesign, replacement visual world, palette/type replacement, rebrand, or new illustration/image requirements.
- No changes to authentication, offline sync, attendance rules, Supabase schema, excuses, roles, or APIs.
- No removal or rework of unrelated screens.
- No new controls, claims, analytics, or copy promises.
- No dependency additions.

## Constraints

- Current Roboto/Material 3 visual identity and existing routes remain.
- Current factual labels and content remain; spacing/casing fixes must not change meaning.
- Testing-only login flags and behavior remain unchanged.
- The app must remain usable without animation, on keyboard, and at mobile widths.
- No secrets or database changes.

## Approaches considered

1. **Targeted polish — selected.** Refine shared primitives and the highest-value dashboard/auth/app-shell paths. Lowest regression risk and preserves the incumbent identity.
2. **Scoped visual rework.** Replace visual styling for app shell, dashboard, and auth. More novelty, but requires a new design system and broader QA.
3. **Single-screen pass.** Polish only `AuthPage`. Smaller footprint, but leaves dashboard/app-shell issues unchanged.

## Calls for the builder

- Keep existing tokens; only introduce reusable semantic aliases if repetition requires it.
- Use explicit transition properties instead of `transition-all`.
- Replace infinite notification/nav motion with static or one-shot feedback.
- Keep current page layouts rather than introducing a new information architecture.
- Add active-session presentation using existing `ClassSession` data; do not alter fetching.
- Surface existing `isLoading` and error states in the dashboard.
- Keep the bottom nav, but make padding, safe areas, scrollbars, and focus not overlap.
- Leave already-working app behavior and unrelated pages untouched.

## Acceptance

- TypeScript type checking and production build pass.
- Keyboard navigation, visible focus, names/labels, hierarchy, contrast, and `aria-live` behavior are checked.
- No horizontal overflow at 390 px, 768 px, and 1440 px widths.
- Loading, empty, error, disabled, hover, active, and success states are represented where applicable.
- Reduced-motion preference removes nonessential movement.
- Impeccable detector runs once on changed UI files; rendered output is checked where supported.
- No temporary screenshots/artifacts or accidental code churn are committed.

## Open questions

None. Approval of this document authorizes targeted polish only, not unrelated fixes or redesign.
