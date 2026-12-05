# Local UI screenshots (Termux / Puppeteer)

Playwright is unsupported on Android/Termux. Use Puppeteer + system Chromium.

## Prereqs
- `chromium` installed (`pkg install chromium` / Termux).
- `puppeteer-core` and `@axe-core/puppeteer` available (installed with `--no-save --no-bin-links`).
- Run from the inner `AttendEase/` folder (contains `package.json`).

## Commands (Termux)

Public page only (no login):
```sh
cd /storage/emulated/0/AttendEase/AttendEase
node ../scripts/shots.mjs
```

Demo role (one-click demo login button; no credentials typed/stored):
```sh
cd /storage/emulated/0/AttendEase/AttendEase
DEMO_ROLE=instructor BASE_URL=https://attendease-nusg.onrender.com PATHS=/ node ../scripts/shots.mjs
```

Options (env):
- `BASE_URL` (default `https://attendease-nusg.onrender.com`)
- `PATHS` comma-separated (default `/`)
- `DEMO_ROLE` = `student` | `instructor` | `admin` (unset = public only)
- `SIZES` = `360x780,768x1024,1280x800` (drop `1280x800` if Chromium is killed for memory)

Output: `screenshots/*.png` and `screenshots/axe.json`. The script is read-only (never creates/edits/deletes app records).
