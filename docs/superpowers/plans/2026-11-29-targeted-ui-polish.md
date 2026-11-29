# Targeted UI Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply a targeted, accessible visual polish to the app shell, shared UI primitives, dashboard, and sign-in page without changing product behavior or data.

**Architecture:** Keep the existing React/Material 3 structure. Refine global CSS and shared components first, then apply them to app shell and dashboard/auth without introducing new state, APIs, routes, or dependencies.

**Tech Stack:** React 19, TypeScript, Tailwind CSS v4, Motion, Lucide, Vite.

**Spec:** `docs/superpowers/specs/2026-11-29-targeted-ui-polish-design.md`

## Global Constraints

- Current Roboto/Material 3 visual identity and existing routes remain.
- Current factual labels and content remain; spacing/casing fixes must not change meaning.
- Testing-only login flags and behavior remain unchanged.
- The app must remain usable without animation, on keyboard, and at mobile widths.
- No secrets or database changes.
- No full-site redesign, replacement visual world, palette/type replacement, rebrand, or new illustration/image requirements.
- No changes to authentication, offline sync, attendance rules, Supabase schema, excuses, roles, or APIs.
- No removal or rework of unrelated screens.
- No new controls, claims, analytics, or copy promises.
- No dependency additions.

## Review Focus

- **Mobile overflow:** at 390 px, no horizontal overflow; long names, roles, dates, and class titles wrap; bottom navigation and safe areas do not cover content or focus.
- **Keyboard-only access:** all controls remain native `<button>`, have visible `:focus-visible`, labels/names, sensible order, and no keyboard trap; navigation uses `aria-current`.
- **Reduced motion:** `prefers-reduced-motion` removes nonessential animation; no infinite notification or navigation movement; no layout shift from motion.
- **Async states:** dashboard loading, empty, active-session, pending-excuse, and error states remain understandable; no blank blocks; async changes use polite live regions.
- **Preserved behavior:** authentication, testing-only quick login, role-based rendering, excuse approval/rejection, existing labels, and routes remain unchanged.

---

## File structure

- `src/index.css`: semantic reuse of current tokens; explicit transitions; restore scrollbars; reduced-motion and safe-area defaults; no global hidden overflow changes.
- `src/client/components/common/Button.tsx`: stable shared button states, visible focus, minimum target, no incidental scale; existing API unchanged.
- `src/client/components/common/Card.tsx`: explicit transitions and cleaner hierarchy; existing API unchanged.
- `src/client/components/common/StatCard.tsx`: readable metric layout and optional progress; no perpetual hover motion; existing API unchanged.
- `src/client/components/common/AppLoading.tsx`: existing loading presentation, reduced-motion already global; no API changes.
- `src/client/components/layout/FloatingDock.tsx`: accessible labels, safe areas, no auto-collapse/infinite motion; existing `activeTab`/`setActiveTab` unchanged.
- `src/client/components/layout/Navbar.tsx`: stable header spacing and no infinite notification motion; existing behavior unchanged.
- `src/App.tsx`: app-shell spacing/scrollbar/mask cleanup; existing providers/routes unchanged.
- `src/client/features/dashboard/pages/DashboardPage.tsx`: render loading/error/empty/active-session states; retain existing data fetching and excuse actions.
- `src/client/features/dashboard/components/DashboardStats.tsx`: clean responsive stat layout; existing props unchanged.
- `src/client/features/dashboard/components/RecentActivityList.tsx`: readable activity layout if touched; existing props unchanged.
- `src/client/features/auth/pages/AuthPage.tsx`: accessible tabs/form, hierarchy, responsive spacing, stable labels; existing auth/testing behavior unchanged.
- `src/client/features/auth/pages/AuthPage.tsx` testing login block: do not alter flags or auth logic.
- `src/index.css` motion section: explicit safe defaults; no global layout changes.

No automated UI test infrastructure exists. Because this pass preserves public interfaces and makes no authentication/data logic changes, verification uses TypeScript, production build, Impeccable, browser accessibility/DOM checks, and rendered viewport checks rather than adding a dependency or inventing source-string tests. If a production helper is added, add a Node test at its public boundary first and watch it fail; no helper is currently required.

---

### Task 1: Capture baseline and read craft constraints

**Files:**
- Modify: none
- Test: `git diff --check`, TypeScript baseline, browser snapshots

**Interfaces:**
- Consumes: existing app and `@playwright` MCP
- Produces: baseline screenshots/snapshots at 390×844, 768×1024, 1440×900 and known existing issues

- [ ] **Step 1: Run baseline type checking**

Run: `node node_modules/typescript/bin/tsc --noEmit`
Expected: no output; if existing errors, record names and do not claim a clean baseline.

- [ ] **Step 2: Read Impeccable craft rules immediately before UI edits**

Read `/data/data/com.termux/files/home/.agents/skills/impeccable/reference/craft-floor.md`.
Expected: apply all absolute bans and quality floor.

- [ ] **Step 3: Capture current rendered output**

Capture full-page screenshots and accessibility snapshots for sign-in and authenticated dashboard at mobile, tablet, and desktop where possible.
Expected: baseline artifacts outside the committed source tree; no source changes.

### Task 2: Refine shared global and component foundations

**Files:**
- Modify: `src/index.css`
- Modify: `src/client/components/common/Button.tsx`
- Modify: `src/client/components/common/Card.tsx`
- Modify: `src/client/components/common/StatCard.tsx`
- Test: TypeScript + rendered keyboard/focus checks + Impeccable

**Interfaces:**
- Consumes: existing component props unchanged
- Produces: existing `ButtonProps`, `CardProps`, `StatCardProps`; no new required props

- [ ] **Step 1: Record failing rendered checks**

Use browser checks for `transition: all`, hidden global scrollbars, missing `:focus-visible`, incidental hover scaling, and reduced-motion. Expected baseline: current violations in `index.css`, `Button`, `Card`, `StatCard`, nav.
- [ ] **Step 2: Refine global CSS**

Replace `transition: all` with explicit properties; restore scrollbars; keep existing tokens; retain reduced-motion; add safe-area-compatible base spacing only where it cannot alter layout; do not change palette/type.
- [ ] **Step 3: Refine shared components**

Use existing props; minimum 44 px targets where appropriate; `focus-visible:ring-2`, `focus-visible:ring-offset-2`, no `outline-none` without replacement; no `hover:scale`; no `transition-all`; explicit `disabled`/loading behavior; clean truncation/wrapping.
- [ ] **Step 4: Run type checking and focused rendered checks**

Run `node node_modules/typescript/bin/tsc --noEmit`, keyboard/focus inspection, mobile render inspection.
Expected: no TS errors; all controls named; visible focus; no horizontal overflow introduced.
- [ ] **Step 5: Commit**

```bash
git add src/index.css src/client/components/common/Button.tsx src/client/components/common/Card.tsx src/client/components/common/StatCard.tsx
git commit -m "Polish shared UI foundations"
```

### Task 3: Clean up app shell and navigation

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/client/components/layout/Navbar.tsx`
- Modify: `src/client/components/layout/FloatingDock.tsx`
- Test: type checking + mobile/desktop snapshots + keyboard checks

**Interfaces:**
- Consumes: `activeTab`, `setActiveTab`, `effectiveTab`, `onNavigateToTab` unchanged
- Produces: no new navigation API

- [ ] **Step 1: Record failing layout checks**

At 390 px verify no horizontal overflow, no content/focus under bottom nav, no obscured header, no global scrollbar hiding, no transparent-content fade mask, no infinite nav/notification animation. Expected baseline violations.
- [ ] **Step 2: Simplify app shell spacing**

Remove incidental masks/empty regions; keep `main-scroll-container`, `ScheduleNotice`, `ScheduleModal`, `FloatingDock`, `Suspense`; preserve role guard `effectiveTab`; add bottom padding for safe area; retain `min-w-0`.
- [ ] **Step 3: Make navigation stable and accessible**

Keep native buttons and `aria-current`; add `aria-label`; use title only as supplement; remove auto-collapse timer and infinite notification motion; use safe-area spacing; no layout shift from labels; do not change routes.
- [ ] **Step 4: Verify shell and navigation**

Run type checking; inspect mobile/tablet/desktop; keyboard navigate; check no overlap/overflow; check reduced motion.
Expected: no TS errors; stable navigation; no regressions.
- [ ] **Step 5: Commit**

```bash
git add src/App.tsx src/client/components/layout/Navbar.tsx src/client/components/layout/FloatingDock.tsx
git commit -m "Polish responsive app shell navigation"
```

### Task 4: Polish dashboard and expose existing states

**Files:**
- Modify: `src/client/features/dashboard/pages/DashboardPage.tsx`
- Modify: `src/client/features/dashboard/components/DashboardStats.tsx`
- Modify: `src/client/features/dashboard/components/RecentActivityList.tsx` (only if needed)
- Test: type checking + rendered state checks + excuse approve/reject smoke check

**Interfaces:**
- Consumes: `AttendanceStats`, `ClassSession`, `ExcuseRequest`, `onNavigateToTab` unchanged
- Produces: no API/prop changes

- [ ] **Step 1: Record failing rendered state checks**

At mobile verify blank regions, hidden loading, no active-session rendering, no error/empty state, and weak hierarchy. Expected baseline violations.
- [ ] **Step 2: Render existing `isLoading`, active sessions, and errors**

Keep `Promise.all` fetching and `offlineCapableFetch`; preserve existing filter `ACTIVE || UPCOMING`; render `activeSessions` without new API; show explicit loading/empty/error states; keep `aria-live="polite"`. Do not invent analytics.
- [ ] **Step 3: Polish dashboard composition**

Use current `DashboardStats`, `Card`, `Button`, `Badge`; improve welcome hierarchy/spacing; preserve pending-excuse filtering and approval/rejection; preserve role checks; remove empty `shrink-0` block and incidental `motion` noise; no changed factual copy.
- [ ] **Step 4: Verify dashboard**

Run type checking; inspect 390 px/768 px/1440 px; test loading/empty/populated states where possible; verify approve/reject still calls same endpoint; verify no horizontal overflow.
Expected: no TS errors; no blank dashboard; no behavior regression.
- [ ] **Step 5: Commit**

```bash
git add src/client/features/dashboard/pages/DashboardPage.tsx src/client/features/dashboard/components/DashboardStats.tsx src/client/features/dashboard/components/RecentActivityList.tsx
git commit -m "Polish dashboard states and composition"
```

### Task 5: Polish authentication without changing auth

**Files:**
- Modify: `src/client/features/auth/pages/AuthPage.tsx`
- Test: type checking + keyboard/form checks + testing-only login smoke check

**Interfaces:**
- Consumes: `login`, `register`, `showToast`, `UserRole`, existing `VITE_ENABLE_DEMO_LOGINS`, `VITE_ENABLE_FAKE_LOGIN_FALLBACK`
- Produces: no new props or auth API

- [ ] **Step 1: Record failing accessibility/layout checks**

Verify heading order, `role=tablist`/`role=tab`/`aria-selected`, controlled labels, `name`, `autocomplete`, `spellCheck`, password rules, LRN input mode, required semantics, visible focus, no incidental scale, mobile spacing. Expected baseline gaps.
- [ ] **Step 2: Polish form hierarchy without changing copy or behavior**

Keep `handleSubmit`, `changeMode`, `handleQuickLogin`, all fields and testing-only quick login; do not change passwords, roles, generated LRN behavior, requests, toasts, or flags; improve labels/placeholders formatting and responsive spacing; no new claims.
- [ ] **Step 3: Make tabs keyboard-accessible**

Use semantic tab semantics and keyboard support while preserving click behavior; preserve `motion` only as optional nonessential feedback; reduced motion must leave fully usable UI.
- [ ] **Step 4: Verify auth**

Run type checking; test sign-in/sign-up keyboard and labels; verify testing-only login still works when enabled and is unchanged when disabled; verify no API changes; inspect mobile/desktop.
Expected: no TS errors; no auth regression.
- [ ] **Step 5: Commit**

```bash
git add src/client/features/auth/pages/AuthPage.tsx
git commit -m "Polish accessible sign-in experience"
```

### Task 6: Full verification, review, and finish

**Files:**
- Modify: none unless fixing verified issues
- Test: full checks

**Interfaces:**
- Consumes: changed UI files from Tasks 2–5
- Produces: verified branch

- [ ] **Step 1: Run type checking**

Run `node node_modules/typescript/bin/tsc --noEmit`
Expected: no output.
- [ ] **Step 2: Run production build**

Run project build on supported Node 22 CI or clean environment with executable native dependencies.
Expected: type checking, Vite build, and server bundle succeed.
- [ ] **Step 3: Run Impeccable once**

Run `/data/data/com.termux/files/home/.agents/skills/impeccable/scripts/impeccable detect --json --changed` after all UI edits; without Git support, pass changed files.
Expected: fix real findings; document only narrow exceptions.
- [ ] **Step 4: Review against web guidelines**

Apply `web-design-guidelines`; check accessibility, focus, forms, typography, content, performance, responsive layout, reduced motion, native controls, safe areas.
Expected: no accidental regressions.
- [ ] **Step 5: Rendered QA**

Check 390 px, 768 px, 1440 px; keyboard; reduced motion; long content; dark/light; mobile safe areas; no console errors; no horizontal overflow; no accidental changed copy/behavior.
- [ ] **Step 6: Review source diff**

Run `git diff --check`, inspect full diff, remove temporary artifacts, no generated screenshots/build output committed.
- [ ] **Step 7: Stage, commit, push**

```bash
git add -A
git commit -m "Polish targeted UI"
git push -u origin HEAD
```
Use repository Git config name `John Renon Asuncion`, email `johnrenonasuncion@gmail.com`; never push directly to `main`; no force-push.

## Self-review

- Spec coverage: global system, shared components, shell, dashboard states, auth accessibility, responsive/reduced-motion, no behavior/data changes, verification, and Git completion each have a task.
- Step scan: every step has an exact action and checkable result; no `TBD`.
- Type consistency: no public interfaces or data types change; `DashboardPageProps`, `ClassSession`, `ExcuseRequest`, `ButtonProps`, `CardProps`, `StatCardProps`, `activeTab`, and `setActiveTab` remain unchanged.
- Review Focus: mobile overflow, keyboard focus, reduced motion, async states, and preserved behavior each have explicit checks in Review Focus and relevant tasks.
- Proportion: plan is scoped to existing targeted surfaces; no new abstractions or dependencies.
