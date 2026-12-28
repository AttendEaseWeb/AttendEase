<div align="center">

<img src="./public/icons/icon-192.png" alt="AttendEase app icon" width="108" height="108" />

# AttendEase

**Offline-ready attendance management PWA for junior and senior high school classes.**

Fast mobile-first roll calls, resilient offline caching with automatic background sync, role-aware dashboards, excuse workflows, and PDF exports — built as an installable Progressive Web App.

[![License: MIT](https://img.shields.io/badge/License-MIT-0a8a96?style=for-the-badge)](./LICENSE)
[![PWA Ready](https://img.shields.io/badge/PWA-Offline%20Ready-3ef0d8?style=for-the-badge&logo=pwa&logoColor=04323a)](#pwa--offline-first-architecture)
[![Node](https://img.shields.io/badge/Node-%3E%3D22-339933?style=for-the-badge&logo=node.js&logoColor=white)](./package.json)
[![React 19](https://img.shields.io/badge/React-19-149eca?style=for-the-badge&logo=react&logoColor=white)](./package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](./tsconfig.json)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%26%20Auth-3ecf8e?style=for-the-badge&logo=supabase&logoColor=04323a)](./supabase)

<br />

[Features](#-features) •
[PWA & Offline](#-pwa--offline-first-architecture) •
[Tech Stack](#-tech-stack) •
[Quick Start](#-getting-started) •
[Environment](#-environment-variables) •
[Deployment](#-deployment) •
[Docs](#-documentation) •
[License](#-license)

</div>

---

## ✨ Overview

**AttendEase** streamlines daily classroom attendance for **Grades 7–12** (Junior High & Senior High School). It installs cleanly onto Android, iOS, and desktop home screens with edge-to-edge standalone chrome, caches authenticated snapshots locally so teachers and students can keep working without a signal, and syncs queued changes automatically the moment connectivity returns.

### Role-Based Experience

| Role | Primary Workflows |
| :--- | :--- |
| **Admin** | Full school overview, class & section management (Grades 7–12), student/staff directory accounts, attendance ledger & overrides, excuse review, PDF reports |
| **Instructor** | Today's sessions, swipe & list-based attendance taking (`Present`, `Late`, `Absent`, `Excused`), own-section management, excuse approval, class attendance exports |
| **Student** | LRN sign-in, personal attendance history & statistics, excuse/justification submission with evidence photo attachments |

---

## 📱 Features

- **Swipe & List Roll Calls** — Record attendance rapidly via card gestures or quick-adjust lists inside `TakeAttendanceModal`, with wake-lock support and instant haptic feedback.
- **Role-Aware Dashboards** — Live daily attendance metrics (`Present today`, `Absent / late today`, overall attendance rate) paired with explicit loading skeletons, true-empty states, and error retry controls.
- **Installable Standalone PWA** — Full web app manifest (`display: standalone`), adaptive maskable icons, Apple touch icons, dark/light theme synchronization, and edge-to-edge `dvh` / safe-area inset layouts.
- **Collapsible Floating Dock Navigation** — Mobile-friendly floating dock bar with responsive sizing and safe bottom spacing so list items remain fully reachable.
- **30-Day Sliding Sessions** — Signed HMAC session tokens default to a 30-day TTL and silently renew past halfway via the `X-Refreshed-Token` header so teachers aren't forced to re-login daily.
- **Notifications & Excuses** — Integrated EmailJS (primary + backup credentials) and OneSignal push notification hooks, plus excuse request submission and photo review.
- **Exports & Accessibility** — Client-side PDF report generation (`jsPDF` + `jspdf-autotable`), WCAG-conscious contrast pairs verified by automated tests, keyboard focus management, and `prefers-reduced-motion` support.

---

## 📶 PWA & Offline-First Architecture

AttendEase is engineered to stay useful on unreliable school Wi-Fi or completely offline connections:

```text
  Online Request  ──►  Express API (Supabase / Auth)
        │                      │
        ▼ (GET 200)            ▼ (Token past halfway)
  User-Scoped IDB       X-Refreshed-Token
  (`read-cache`)        adopted automatically
        │
  Offline / Lie-Fi
        ├─► Service Worker (`public/sw.js`, attendease-cache-v16)
        │     • Precaches app shell, manifest, and all /icons/* assets
        │     • Serves cached navigation routes (ignoreSearch) & lazy JS chunks
        │     • Blocks PII API responses from Cache Storage (keeps only classes/sessions)
        │
        └─► IndexedDB (`AttendEaseOfflineDB` v2)
              • `read-cache`: per-user JSON snapshots + cross-endpoint fallbacks
              • `sync-queue`: serialized durable mutation queue with deterministic IDs
              • `sync-meta`: per-user last-synced timestamps
              • Optimistic overlay merges pending edits into offline views immediately
              • Auto-replays sequentially on `online`, `visibilitychange`, or SW sync
              • Wiped cleanly on logout to prevent cross-account data leaks
```

| Layer | Responsibility |
| :--- | :--- |
| **`public/manifest.json`** | Standalone install metadata, theme/background colors (`#16161a` / `#09090b`), maskable & standard icons |
| **`public/icons/`** | `icon.svg`, `favicon-32.png`, `apple-touch-icon-180.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-{192,512}.png` |
| **`public/sw.js`** | App-shell precaching, offline navigation fallback, `SET_AUTH_TOKEN` cache cleanup on logout, and background sync handoff (`SW_SYNC_REQUEST`) |
| **`src/client/utils/offlineDb.ts`** | Singleton IndexedDB v2 handle with `onversionchange` / `onclose` lifecycle management |
| **`src/client/utils/offlineCache.ts`** | User-scoped snapshot storage, optimistic mutation overlay, synthesized offline stats, and role-aware cache warming |
| **`src/client/utils/sync.ts`** | Offline mutation queue, sequential REST replay preserving RBAC, ID remapping, retry controls, and sliding-token adoption |
| **`src/client/components/common/SyncStatus.tsx`** | Unified status icon, detail sheet/popover, and banner (`Offline`, `Pending`, `Syncing`, `Synced`, `Failed`) |

---

## 🛠 Tech Stack

| Category | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript 5.8, Vite 8, Tailwind CSS 4, Motion (`motion/react`), Lucide Icons |
| **Typography** | Self-hosted variable fonts: Plus Jakarta Sans, DM Sans, JetBrains Mono |
| **Backend** | Node.js ≥ 22, Express 4, Zod validation, `esbuild` production bundle |
| **Database & Auth** | Supabase (PostgreSQL + Staff Auth), HMAC-SHA256 sliding sessions, LRN sign-in for students |
| **Offline & PWA** | Service Worker, Web App Manifest, IndexedDB (`AttendEaseOfflineDB` v2) |
| **Integrations** | EmailJS (primary & backup), OneSignal push notifications, jsPDF / AutoTable |
| **Testing** | Node test runner (`tsx --test`), `supertest`, `fake-indexeddb`, `puppeteer-core`, `@axe-core/puppeteer` |

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** `>= 22.0.0` (see [`.nvmrc`](./.nvmrc))
- **npm** (ships with Node.js)
- A **Supabase** project for persistent production storage & staff authentication

### 1. Clone & install dependencies

```bash
git clone https://github.com/AttendEaseWeb/AttendEase.git
cd AttendEase
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Fill in the variables described in [Environment Variables](#-environment-variables).

### 3. Run in development mode

```bash
npm run dev
```

Starts Express with Vite middleware mounted on **`http://localhost:3000`**.

### 4. Build & run for production

```bash
npm run build   # tsc --noEmit + vite build + esbuild server bundle
npm start       # runs node dist-server/server.cjs
```

### 5. Run checks & tests

```bash
npm run lint            # TypeScript check (tsc --noEmit)
npm test                # Unit, security, RBAC, offline cache, SW, contrast & session tests
npm run metrics:bundle  # Inspect built JS/CSS bundle sizes
npm run shots           # Capture responsive light/dark screenshots & axe checks
```

> **Installing as a PWA locally:** Service Workers require a secure context (`https://` or `http://localhost`). Build and serve production assets (`npm run build && npm start`), then use your browser's **Install AttendEase** / **Add to Home Screen** prompt.

---

## 🔐 Environment Variables

See [`.env.example`](./.env.example) for the complete template. **Never commit `.env` or expose server-only secrets with the `VITE_` prefix.**

| Variable | Scope | Description |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Client | Public Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Client | Public Supabase anon key |
| `SUPABASE_URL` | Server | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server **(secret)** | Service role key; **required in production** (no anon fallback) |
| `AUTH_TOKEN_SECRET` | Server **(secret)** | Secret used to sign HMAC session tokens; **required in production** |
| `AUTH_TOKEN_TTL_SECONDS` | Server | Session lifetime in seconds (default: `2592000` — 30-day sliding window) |
| `CORS_ALLOWED_ORIGINS` | Server | Comma-separated allowlist (same-origin is always allowed) |
| `JSON_BODY_LIMIT` | Server | Max JSON body size for base64 evidence photos (default: `8mb`) |
| `EMAILJS_*` | Server **(secret)** | Optional primary EmailJS credentials (`SERVICE_ID`, `TEMPLATE_ID`, `PUBLIC_KEY`, `PRIVATE_KEY`) |
| `EMAILJS_*_BACKUP` | Server **(secret)** | Optional backup EmailJS credentials used on primary failure |
| `VITE_ONESIGNAL_APP_ID` | Client | Optional public OneSignal App ID |
| `ONESIGNAL_REST_API_KEY` | Server **(secret)** | Optional server-only OneSignal REST API key |
| `VITE_ENABLE_DEMO_LOGINS` | Client | Dev/testing only — keep `false` in production |
| `VITE_ENABLE_FAKE_LOGIN_FALLBACK` | Client | Dev/testing only — keep `false` in production |

---

## 📁 Project Structure

```text
AttendEase/
├── public/
│   ├── icons/                # App icon SVG, favicons, Apple touch & maskable PNGs
│   ├── manifest.json         # PWA installation manifest
│   ├── sw.js                 # Service Worker (shell precache, offline fallback, sync)
│   └── sw.test.ts            # Service Worker security/PII cache policy tests
├── src/
│   ├── App.tsx               # App shell, lazy tab prefetching & health check timeout
│   ├── index.css             # Tailwind v4 entry, font definitions & utilities
│   ├── client/
│   │   ├── components/       # Shared UI (EmptyState, ErrorState, SyncStatus, FloatingDock, Modal)
│   │   ├── context/          # Auth, Theme, Notification & Schedule providers
│   │   ├── features/         # attendance, auth, dashboard, events (classes), users
│   │   ├── localfirst/       # Optional local-first sync engine & SyncState store
│   │   └── utils/            # offlineDb, offlineCache, sync queue, viewState, haptics
│   ├── server/
│   │   ├── db/               # DataStore (Supabase + in-memory fallback)
│   │   ├── middleware/       # Auth (sliding renewal), RBAC guards & error handler
│   │   ├── routes/           # REST endpoints (/api/auth, classes, sessions, attendance, excuses, users, sync)
│   │   └── services/         # Auth, attendance, class, user, email & OneSignal services
│   ├── shared/               # Shared TypeScript types & helpers
│   └── styles/               # Design tokens & glass surface styles
├── docs/                     # Design system, layout, testing, local-first & archived reports
├── supabase/                 # Database schema & setup assets
├── tests/                    # Playwright screenshot specs
├── render.yaml               # Render deployment blueprint
└── server.ts                 # Express entry point (Vite dev middleware / static prod server)
```

---

## ☁️ Deployment

AttendEase includes a ready-to-use [`render.yaml`](./render.yaml) blueprint for **Render**:

- **Build Command:** `npm ci --include=dev && npm run build`
- **Start Command:** `npm start`
- **Health Check:** `/api/health`
- **Runtime:** Node 22 with `NODE_ENV=production`

Configure the `sync: false` secrets listed in [`render.yaml`](./render.yaml) (`SUPABASE_SERVICE_ROLE_KEY`, `AUTH_TOKEN_SECRET`, Supabase URLs/keys, optional EmailJS & OneSignal keys) in your hosting dashboard before deploying.

---

## 📚 Documentation

Start in [`docs/README.md`](./docs/README.md) for the full documentation index:

- [`docs/design-system.md`](./docs/design-system.md) — Color tokens, typography scale, and UI components
- [`docs/layout-guide.md`](./docs/layout-guide.md) — Responsive layout and safe-area patterns
- [`docs/local-testing.md`](./docs/local-testing.md) — Local development and testing instructions
- [`docs/local-first-design.md`](./docs/local-first-design.md) — Local-first synchronization design notes
- [`docs/ios-glass.md`](./docs/ios-glass.md) — Surface blur and glass styling notes
- [`docs/archive/`](./docs/archive/) — Historical audits, remediation logs, and deployment notes

---

## 🤝 Contributing

1. Fork or branch from `main` (e.g. `feat/your-change` or `fix/your-change`).
2. Keep changes focused and ensure `npm run lint`, `npm test`, and `npm run build` pass.
3. Open a pull request against `main`.

---

## 📄 License

This project is licensed under the **MIT License** — see the [`LICENSE`](./LICENSE) file for details.

<div align="center">
  <sub>Built with care by <strong>John Renon Asuncion</strong> • <a href="https://github.com/AttendEaseWeb/AttendEase">AttendEaseWeb/AttendEase</a></sub>
</div>
