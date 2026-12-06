# Local UI screenshots and axe (Termux / Puppeteer)

Playwright is unsupported on Android/Termux. This repo uses `scripts/shots.mjs` with Puppeteer + axe. The script stubs the API, so it works against a built preview and does not mutate data.

## Option A: local build + preview

Needs a Node runtime that can run Vite (Termux/Android may not load the Rolldown native binding).

```sh
cd /storage/emulated/0/AttendEase/AttendEase
VITE_ENABLE_DEMO_LOGINS=true npm run build
npx vite preview --port 4173 --strictPort &
BASE_URL=http://localhost:4173 ROLE=public node scripts/shots.mjs
```

## Option B: CI (recommended on Termux)

Run the **UI screenshots + a11y** workflow manually. It builds with demo logins, serves with `vite preview`, captures public/student/instructor/admin at 360/768/1280 in light and dark, runs axe, and uploads `ui-screenshots` (`*.png` + `axe-*.json`).

## Option C: live public page only

```sh
cd /storage/emulated/0/AttendEase/AttendEase
CHROME_PATH=/data/data/com.termux/files/usr/bin/chromium-browser \
  BASE_URL=https://attendease-nusg.onrender.com ROLE=public node scripts/shots.mjs
```

## Env

- `BASE_URL` default `http://localhost:4173`.
- `ROLE` = `public` | `student` | `instructor` | `admin`.
- `SIZES` = `360x780,768x1024,1280x800`.
- `THEMES` = `light,dark`.
- `OUT_DIR` default `screenshots/` (gitignored).
- `CHROME_PATH` optional; common Termux/CI paths are auto-detected.

## Output

`screenshots/<role>-<screen>-<width>-<theme>.png`, `screenshots/axe-<role>.json`, and a combined `screenshots/axe.json`. Axe runs on every capture; the script exits non-zero when any violation is found.

For the full design contract see `docs/design-system.md`.
