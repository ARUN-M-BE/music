# Baseline Report (`pre-api-split`)

Recorded on branch `chore/api-split` at tag `pre-api-split` (`f89ec9c`) before any API-split changes.

---

## 1. Automated Baseline Checks

| Check | Command | Result | Notes |
|---|---|---|---|
| TypeScript | `npm run typecheck` (`tsc --noEmit`) | **PASS** (exit 0) | Clean |
| ESLint | `npm run lint` (`eslint .`) | **PASS** (exit 0) | 0 errors, 42 warnings |
| Secret Scan | `npm run secrets:scan` | **PASS** (exit 0) | 185 files scanned, 0 leaks |
| Secret Self-Test | `npm run secrets:test` | **PASS** (exit 0) | All 9 AES-256-GCM / WebCrypto checks passed |
| Next.js Build | `npm run build:next` (`next build --webpack`) | **PASS** (exit 0) | Compiled in 15.3s, TypeScript 10.7s, 10 static pages + dynamic/API routes |

---

## 2. Manual Smoke Checklist (§6)

> **Status:** Pending manual verification against local/current deployment before Stage A cutover.

- [ ] Home loads; catalog lists, filters by language/category, "Clear Filter" works
- [ ] Search returns local + JioSaavn + iTunes results; artwork renders
- [ ] Play, pause, seek, volume, mute, repeat (off/all/one), shuffle; queue add/remove/reorder
- [ ] Playback starts promptly; play counter increments
- [ ] Guest session works; Google sign-in works; profile page shows favorites
- [ ] Favorite toggle persists after reload
- [ ] `pending` user is restricted; admin can approve and change role in `/admin`
- [ ] Admin: KPI cards, single upload (audio <= 25 MB + art <= 5 MB), bulk upload (>= 250 rows -> multiple batches), edit, delete (ImageKit file removed)
- [ ] Secret Box encrypts/decrypts in the browser
- [ ] `/api-monitor` shows health, CRUD test, integrations
- [ ] English <-> Arabic (RTL) switch; dark/light theme
- [ ] Browser console: no CORS errors, no CSP violations; network tab shows calls to the API origin
- [ ] With API deliberately unreachable (wrong URL): UI degrades gracefully, no blank page
