# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users are junior-high and senior-high school teachers and instructors. They need to start or resume classes, take attendance quickly and accurately, review exceptions, approve excuses, manage their sessions, and export records. Administrators manage class sections, rosters, users, and oversight; students can check in and review their own attendance. No specific school district, staffing model, or accessibility standard beyond broad inclusive web access has been confirmed.

## Product Purpose

AttendEase is an offline-ready school attendance management PWA. It supports junior-high and senior-high class sections, rosters, live sessions, geofenced and manual check-ins, attendance states, absence justifications, excuses with evidence, role-aware workflows, offline mutation sync, and CSV/PDF/XLSX reporting. Success for the primary user is fast, reliable attendance with clear class and session state, low ambiguity, and minimal friction.

## Positioning

A single offline-ready attendance workspace for instructors and school staff, combining live class-session control, rostering, geofenced or manual check-in, exception handling, excuse review, and reporting. No competitor-comparison or quantified performance claim is confirmed.

## Operating Context

Instructors work on phones, tablets, and desktops, often during class and sometimes with unreliable network access. The app is installable as a PWA and queues mutations for offline synchronization. Class work involves real student names and attendance data. Current testing-only quick/fake login behavior exists but is disabled by default and is not production security.

## Capabilities and Constraints

- Current React 19 + TypeScript + Vite + Tailwind CSS v4 + Motion + Lucide implementation; no new dependency is required for visual rework.
- Current routes, component APIs, factual copy, product name, roles, authentication behavior, testing flags, data flow, offline behavior, and accessibility semantics must remain intact.
- Scope is visual rework only; preserve working controls, states, and native affordances.
- Existing AttendEase icons and logo/name are available. No new evidence, testimonials, benchmarks, pricing, or commercial claims may be invented.
- No binding typography, palette, or visual-world restriction has been confirmed; the current Material 3/Roboto styling is incumbent evidence, not necessarily the replacement.
- Responsive down to mobile, keyboard access, visible focus, sufficient contrast, reduced-motion support, long-content handling, and safe-area behavior are required.
- No `DESIGN.md`, `PRODUCT.md` brand guidance, or prior `.impeccable` configuration existed before this rework.

## Product Principles

- Make the current task and class state immediately obvious.
- Preserve fast, reliable attendance capture and exception recovery.
- Keep role-appropriate information and controls without hiding critical states.
- Remain readable and operable offline, on mobile, and without animation.
- Use clear wording and avoid inventing facts or claims.

## Accessibility & Inclusion

Inclusive web accessibility is required: semantic controls, logical order, accessible names, keyboard support, visible focus, sufficient contrast, non-color-only status, responsive layout, safe areas, and `prefers-reduced-motion`. No particular assistive-technology certification is claimed.
