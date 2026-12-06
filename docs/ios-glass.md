# iOS-glass UI pass

Visual and motion only; no logic, routes, data fetching or component APIs changed.

## Tokens (`src/styles/tokens.css`)

| Token | Value |
| --- | --- |
| `--radius-sm / md / lg / xl / pill` | 12 / 20 / 28 / 36 / 999px |
| `--glass-bg / --glass-strong` | `rgba(28,32,48,.55)` / `rgba(28,32,48,.72)` (dark) |
| `--glass-border` | `rgba(255,255,255,.08)` |
| `--glass-blur` | `saturate(180%) blur(24px)` |
| `--shadow-float` | `0 10px 30px rgba(0,0,0,.35), 0 2px 8px rgba(0,0,0,.25)` |
| `--bg` | `#0B0E17` + fixed indigo/violet radial glows |
| Surfaces | `#121624`, `#1A1F31`, `#232940` |
| Text | `#F4F6FB` / `#A3ABC2` / `#6B7390` |
| Accent | gradient `#818CF8 → #A78BFA` |
| Semantic | success `#34D399`, warning `#FBBF24`, danger `#FB7185`, info `#60A5FA` + 14% tints |
| Motion | `--ease-ios: cubic-bezier(.32,.72,0,1)`, 150/250/320ms |

Attendance mapping: Present = success, Late = warning, Excused/Other = info, Absent = danger. Role mapping: Student = success, Instructor = accent, Admin = danger.

## System

- Fixed dual radial glows with a 30s drift and a 2% noise overlay (`body::before/::after`), disabled under `prefers-reduced-motion`.
- Glass utilities (`.glass`, `.glass-strong`, `.glass-card`), floating shadow, accent gradient, text gradient, faded dividers, sheet grabber, press scale `.97`.
- `@supports` fallback to an opaque surface without `backdrop-filter`.
- Global faded list dividers; tap highlight removed; 44px touch targets.

## Components

| Component | Change |
| --- | --- |
| Button | accent gradient + colored shadow (primary), glass (secondary), 20px radius, press .97 |
| Card | glass gradient, 28px radius, inset highlight, lift on hover |
| Input | translucent glass fill, 20px radius, accent focus ring |
| Modal | bottom sheet on mobile (`items-end`, top radius 36, grabber, blurred dim backdrop), centered at `sm+`, iOS easing |
| StatCard | no left border; tinted icon chip, diagonal semantic wash, gradient ring, text-gradient value |
| Badge / StatusChip | pill, semantic tint, icon + text |
| Toast | glass-strong, floating shadow, 300ms iOS easing, above the nav |
| SyncStatus | glass sheet + visible state label and distinct icons |
| Navbar | glass-strong top bar, rounded bottom 36, safe-area top padding, no divider |
| FloatingDock | floating glass pill (16px sides, 12px + safe area bottom, max 480), spring indicator, 60% inactive opacity |
| AppLoading | glass backdrop, accent-gradient mark |
| PageHeader | H1 collapses on scroll with `transform: scale(.75)` only, description fades (no font-size animation) |
| Modal / MenuSheet | drag-to-dismiss from the grabber (offset > 100–120px or velocity > 700–800) |

## Feature screens restyled

All `m3-sys-*` utility classes were removed from `src/client/features` and `src/client/components/schedule` (18 files) and replaced with token classes: translucent inputs/selects (`--glass-bg` + 12px blur + `--glass-border`), glass card containers, 12/20/28px radii, and token shadows. This covers AuthPage, DashboardPage + DashboardStats/RecentActivityList, ClassesPage + ClassCard/ClassFormModal/SectionDetailModal/TakeAttendanceModal/ViewExcuseModal, AttendancePage + AttendanceTable/ExcuseRequestModal/JustificationModal/ManualCheckInModal, UsersPage + UserTable/AddUserModal, ScheduleModal and ScheduleNotice.

## Contrast (dark)

| Pair | Ratio |
| --- | --- |
| `#F4F6FB` on `#121624` | 16.66 |
| `#A3ABC2` on `#0B0E17` | 8.41 |
| `#A3ABC2` on `#121624` | 7.86 |
| `#0B0E17` on `#818CF8` | 6.46 |
| `#0B0E17` on `#A78BFA` | 7.08 |
| present `#34D399` on `#102A22` | 7.94 |
| late `#FBBF24` on `#2E2413` | 9.13 |
| absent `#FB7185` on `#2E1418` | 6.35 |
| excused `#60A5FA` on `#14202E` | 6.47 |

`#6B7390` (3.84 on `#121624`) is reserved for non-text decoration; body text uses `#A3ABC2` or `#F4F6FB`.

## Screens covered (audit)

Common: AppLoading, Badge, Button, Card, EmptyState, ErrorState, Input, Modal, OfflineBanner, Skeleton, StatCard, StatusChip, SyncStatus, Toast.
Layout: FloatingDock, Navbar, PageHeader.
Schedule: ScheduleModal, ScheduleNotice.
Attendance: AttendanceTable, ExcuseRequestModal, JustificationModal, ManualCheckInModal, AttendancePage.
Auth: AuthPage.
Dashboard: DashboardStats, RecentActivityList, DashboardPage.
Events: ClassCard, ClassFormModal, SectionDetailModal, TakeAttendanceModal, ViewExcuseModal, ClassesPage.
Users: AddUserModal, UserTable, UsersPage.

States covered: loading skeletons, empty states, error states, toasts, sheets, menus, tabs, tables and their card-row variants, chips, forms, offline/sync banners.

## Changelog

- Replaced the Glow palette with the iOS-glass token set and added glass/gradient/shadow/motion tokens.
- Rooted the canvas on fixed radial glows and a noise overlay.
- Restyled all shared components, the shell (top bar + floating dock) and the modal system into glass sheets.
- Deterministic two-tone gradient avatars (directory, attendance).
- Route transitions are slide + fade on the iOS curve; stat rings animate from zero.
- 40ms list stagger (capped at 8) via `.stagger-item` + `--stagger` on dashboard sessions/absences/excuses, directory cards, attendance cards, Take Attendance rows and class section rows.
- CSS transitions are restricted to `transform` and `opacity`; height/margin reveals were replaced with translate + fade.
- Large titles collapse in place on scroll (transform/opacity only) and modal sheets can be dragged down to dismiss.
- Menus are glass bottom sheets on mobile and popovers at `sm+`: the page-header actions, account/profile menu, sync status and section overflow menus.

## Verification

- `tsc --noEmit`, `npm test` (31/31), `npm audit` (0 vulnerabilities).
- `node scripts/shots.mjs` for public/student/instructor/admin at 360/768/1280 in light and dark; `axe.json` records the axe result and horizontal-overflow check for every capture.
- `src/styles/tokens.contrast.test.ts` still passes unchanged.
- No page-level horizontal scroll at 360px.
