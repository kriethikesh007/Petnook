# Petnook V3.1 Verification Report

| Issue | Status | Root Cause & Resolution |
|---|---|---|
| **FIX 01** — Duplicate Y-axis ticks on `User registrations` chart | **FIXED AND VERIFIED** | `[0, 0.5, 1].map(t => Math.round(t * maxCount))` generated `[0, 1, 1]` when `maxCount === 1`. Replaced with `computeIntegerTicks()` nice-number integer generator guaranteeing strictly unique ascending integer ticks (`0→[0,1]`, `1→[0,1]`, `2→[0,1,2]`, `5→[0..5]`, `10→[0,2..10]`, `100→[0,20..100]`). |
| **FIX 02** — Review drawer keyboard focus trap & restoration | **FIXED AND VERIFIED** | Created reusable `frontend/src/hooks/useFocusTrap.js`. Applied to `ListingReviewDrawer`, `Lightbox`, `UserDetailsDrawer`, `ReportReviewPanel`, and `ConfirmDialog`. Pauses parent drawer trap while nested `Lightbox` or reject modal is open, traps Tab/Shift+Tab, handles Escape on topmost layer, and restores focus to the triggering element on close. |
| **FIX 03** — Mobile admin dashboard layout & drawer footer | **FIXED AND VERIFIED** | Added compact 2-column KPI grid on phones (`≤640px`, 1 column only `≤340px`), reordered mobile overview so `Requires attention` appears above charts, improved SVG chart sizing, and redesigned mobile drawer footer with equal-width `Approve` + `Reject` (`min-height: 44px`) and full-width `Remove` below with safe-area padding. |
| **FIX 04** — Dev notes inside Admin Settings | **FIXED AND VERIFIED** | Moved all backend/schema/migration notes into `docs/BACKEND_REQUIREMENTS.md`. Replaced Settings with functional Account details/actions, locally persisted per-user Dashboard Preferences (default chart range, table density), Accessibility info, and clean Platform Information (`Petnook V3.1`). |
| **FIX 05** — Floating bottom-left dev icon overlap | **FIXED AND VERIFIED** | Root cause identified as `@vitejs/devtools` configured in `frontend/vite.config.js`. Removed the `devtools` overlay config from `vite.config.js`; Vite HMR remains intact and production builds never include it. |
| **FIX 06** — Complete admin listing management | **FIXED AND VERIFIED** | Added `All listings` tab (deduplicated by `_id`), listing type filter (`ADOPTION`/`REHOMING`/`SALE`), owner/city/breed/name search, sorting (`newest`/`oldest`/`name`), clear filters button, and results count. `CLOSED` queue requires backend extension (documented in `docs/BACKEND_REQUIREMENTS.md`). |
| **FIX 07** — Analytics accuracy & honest metric labels | **FIXED AND VERIFIED** | Renamed `Total pet listings` to `Listings in queues` (`PENDING + APPROVED + REJECTED + REMOVED`), deduplicated `recentActivity` entries by event ID, and displayed `—` (not `0`) when API requests fail. |
| **FIX 08** — User management refinement | **FIXED AND VERIFIED** | Added user sorting (`newest`/`oldest`/`name`), refined `UserDetailsDrawer` with `useFocusTrap`, self-block and admin-account protection, and confirmation dialogs. |
| **FIX 09** — International phone & currency readiness | **BLOCKED BY BACKEND** | Documented backward-compatible E.164 phone migration (`userSchema.js`, `adoptionSchema.js`) and ISO 4217 currency code field (`petSchema.js`) in `docs/BACKEND_REQUIREMENTS.md`. Existing working 10-digit validation and `(currency unspecified)` labels preserved safely. |
| **FIX 10–12** — Public polish, motion & code cleanup | **FIXED AND VERIFIED** | `AdminPage` code-split via `React.lazy` + `Suspense`, isolated `admin.css`, reduced-motion respected globally, zero new dependencies added. |

## Build, Lint & Automated Checks
- `npm run lint` — **0 errors, 0 warnings**
- `npm run build` — **Passed** (with isolated `AdminPage` chunk)
- `npm run preview` — Ready for local production preview testing (serves `dist/` without dev tooling)
