# Repo cleanup inventory — 2026-12-10 (branch: chore/repo-cleanup off feat/install-app-icons)

Read-only inventory. Nothing deleted yet. Method: `git ls-files` + sizes,
`.gitignore` vs tracked check, import-graph grep over `src/**` (ts/tsx),
dependency usage grep over src + scripts + workflows, `git log` dates.

## Headline findings

- **Tracked tree is already clean.** No `dist/`, `coverage/`, `*.log`,
  `tmp/`, or `test-results/` files are tracked. `.gitignore` already covers
  `node_modules/ build/ dist/ dist-server/ coverage/ .DS_Store *.log .env*`
  (except `.env.example`), `screenshots/`, `.tools/`.
- **Untracked local junk (not in git, not deleted by this task):**
  `screenshots/` 8.8 MB (audit PNGs/JSON, gitignored), `.tools/` 33 MB
  (local tool installs, gitignored), `.impeccable/` 23 KB (gitignored),
  `attendease-dec-10-2026-6-07-29-am.zip` (not ignored — see REVIEW).
- **`.env` is NOT in history** (`git log --all -- .env` empty; only
  `.env.example` tracked). No secrets found in tracked files by name scan.
- **Dead code scan:** zero unreferenced source files under `src/` (only
  `vite.config.ts`, which is tool-loaded, flagged). No zero-byte tracked files.
- Largest tracked files: `public/fonts/Roboto-Regular.ttf` (306 KB,
  referenced by `@font-face` in `src/index.css` — KEEP), old root icons
  (`/icon-512.png` 217 KB — REVIEW, see below), `package-lock.json` (KEEP).

## Candidate table

| Path | Size | Category | Class | Evidence |
|---|---|---|---|---|
| `public/icon-192.png`, `public/icon-512.png`, `public/favicon.ico` (root) | 290 KB | b old assets | REVIEW | Zero references since `feat/install-app-icons` moved wiring to `public/icons/*` (grep: only `/icons/…` paths remain). Kept last commit as rollback fallback. Deleting is safe *after* PR #34 merges; deleting now removes the fallback if icons PR is reverted. |
| `tests/ui-screenshots.spec.ts` + `playwright.config.ts` | 12 KB | e tests | REVIEW | Imports `@playwright/test` + `@axe-core/playwright`, neither in `package.json` deps; `npm test` (node --test) does not run it. CI `ui-screenshots.yml` installs puppeteer + `@axe-core/puppeteer` --no-save and runs `scripts/shots.mjs` (puppeteer-core), not this spec. Orphaned/duplicated harness — but it's a named test file; owner decision needed. |
| `scripts/shots.mjs`, `scripts/bench.ts`, `scripts/bundle-metrics.mjs`, `scripts/verify-*.ts` if any | ~20 KB | d scripts | KEEP* | Referenced by npm scripts (`shots`, `bench`, `metrics:bundle`) and manual-dispatch workflow. `bench.ts`/`bundle-metrics.mjs` usage not verified in CI — REVIEW individually if owner wants. |
| Docs (moved to `docs/archive/` 2026-12-10): `PROJECT_ANALYSIS.md` (61 KB), `STATUS.md`, `REMEDIATION.md`, `OVERNIGHT.md`, `BLOCKERS.md`, `MANUAL_TEST.md`, `DEPLOY.md` | ~130 KB | docs | REVIEW | Audit/handoff docs, explicitly protected-adjacent (task says don't delete docs audit reports). Last touched 2026-12-08 (STATUS). Keep unless owner says stale. |
| `docs/baselines/bundle-{before,after}.json`, `docs/superpowers/**`, `docs/ios-glass.md`, `docs/layout-guide.md`, `docs/local-first-design.md`, `docs/local-testing.md`, `docs/design-system.md` | 82 KB total | docs | KEEP | Protected category (docs). Baselines referenced by bundle-metrics script presumably. |
| `.impeccable/`, `.tools/`, `screenshots/` | 42 MB local | a artifacts | KEEP (untracked) | Already gitignored, never tracked. Local disk only; deleting locally is owner's machine, not repo. |
| `attendease-dec-10-2026-6-07-29-am.zip` | ? (untracked) | a artifact | REVIEW | Untracked, NOT gitignored → would be committed by `git add -A`. Add `*.zip` to .gitignore or remove locally. Evidence: `git status` shows `??`. |
| `@axe-core/puppeteer`, `puppeteer-core` (devDeps) | — | f deps | REVIEW (report only) | Used only by `scripts/shots.mjs` (dynamic import) + manual workflow installs its own copies --no-save. Removing from package.json breaks `npm run shots` locally. Report-only per task rules. |
| `esbuild`, `typescript` (devDeps) | — | f deps | KEEP | No src imports, but used by `build`/`lint` scripts (`esbuild server.ts`, `tsc`). Grep-only false positives. |
| `@types/*` (devDeps) | — | f deps | KEEP | Type-only; invisible to import grep. Required by tsc. |
| `metadata.json` | 231 B | d config | REVIEW | AI-Studio-era scaffolding (`MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`); no code references found (grep). Tiny; owner call. |
| `public/OneSignalSDKWorker.js` | 194 B | b asset | KEEP | Precached by SW (`CORE_ASSETS`); referenced by OneSignal disabled-block comments. Dynamic/string reference → KEEP per rules. |
| Both sync stacks (`src/server/routes/sync.routes.ts`, `src/server/localfirst/**`, `src/client/localfirst/**`, SW queue code) | — | — | KEEP (protected) | Consolidation plan awaiting approval. |
| `docs/sync-consolidation-plan.md`, `docs/offline-audit-2026-12-09.md` | — | docs | KEEP (protected) | Explicit. |
| `public/icons/*` (new set) | 232 KB | b asset | KEEP (protected) | Explicit. |
| `.env`, `.env.example`, `supabase/migrations/*`, `package-lock.json`, `.github/workflows/*`, `public/manifest.json`, `public/sw.js` | — | — | KEEP (protected) | Explicit safety rules. |

## Step 2 outcome

No SAFE deletions found in the tracked tree. The only SAFE-class action
available is a `.gitignore` addition (`*.zip`) to stop the untracked export
zip from being swept up by `git add -A` — that is a prevention fix, not a
deletion. Everything else is REVIEW or KEEP.

If the owner approves the REVIEW items, the safe deletion order is:
1. Root old icons (`public/icon-192.png`, `public/icon-512.png`,
   `public/favicon.ico`) — safest after PR #34 (icons) merges; separate commit.
2. `tests/ui-screenshots.spec.ts` + `playwright.config.ts` — only if the
   puppeteer `shots.mjs` harness is confirmed as the replacement.
3. `metadata.json` — trivial either way.
