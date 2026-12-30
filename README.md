# Petnook (V3.3)

Petnook is a global MERN pet adoption, rehoming, and marketplace application. Users can browse approved listings, save favorites, submit adoption or sale-interest applications, message listing owners, and manage their own listings. Admins can review listings, manage users, monitor applications, handle reports, and inspect server-aggregated analytics.

## Features

- **Authentication & profile:** Register, log in (JWT Bearer auth with `tokenVersion` revocation), update profile details, and change password.
- **International platform support (V3.3):**
  - **Phone numbers:** Validated and normalized with `libphonenumber-js` into E.164 format (`+<country><number>`). Legacy 10-digit numbers are preserved without silently assigning any country code.
  - **Currencies:** Searchable ISO 4217 currency selector for `SALE` listings, backed by `Intl.supportedValuesOf('currency')` validation and currency-specific decimal precision (e.g., JPY = 0 decimals, USD/EUR/GBP/INR = up to 2). Legacy sale listings without currency are preserved.
  - **Worldwide locations:** Backward-compatible `city`, optional `region` (state/province), optional `country`, and optional 2-letter ISO `countryCode` + `locationId`. Public browse supports case-insensitive `city` and `countryCode` filtering.
- **Pet listings:** Browse and filter approved `ADOPTION`, `REHOMING`, and `SALE` listings by species, city, country code, search query, and page. Owners can create listings with 1–5 images (validated via `file-type` and uploaded to ImageKit), edit listings (returns them to `PENDING` for admin review), close listings, or soft-delete them.
- **Applications:** Submit `ADOPTION` or `SALE_INTEREST` applications, withdraw them, and reapply after withdrawing. Owners can approve or reject pending applications; only one `APPROVED` application is allowed per pet. Closing or removing a listing rejects its `PENDING` applications.
- **Favorites:** Save and remove favorite approved listings (unique per user and pet).
- **Messaging:** Listing-based buyer/seller conversations over REST endpoints (no WebSockets). Includes idempotent `clientMessageId` retry handling, incremental `after` polling (paused when tab is hidden), race-safe unread count recounting, archiving, and reporting.
- **Admin dashboard & monitoring (V3.3):**
  - Server-side search, filtering, deterministic sorting, and pagination for **Listings** (`ALL`, `PENDING`, `APPROVED`, `REJECTED`, `CLOSED`, `REMOVED`), **Users**, **Reports**, and **Applications** (read-only monitoring with masked applicant phone numbers).
  - Exact server-side MongoDB aggregations via `GET /api/admin/analytics/overview` and `GET /api/admin/analytics/activity?range=7d|30d|90d|all` (UTC timezone).
- **Blocked users:** Blocking a user revokes their tokens, hides their listings from public browse/detail/favorites, and blocks new applications, favorites, conversations, and new chat messages involving them (existing chat history stays readable).

## Tech Stack

- **Backend:** Node.js, Express 5, Mongoose 9, MongoDB, JWT (`jsonwebtoken`), `bcrypt`, `helmet`, `express-rate-limit`, `libphonenumber-js`, `multer`, `file-type`, ImageKit (`@imagekit/nodejs`).
- **Frontend:** React 19, Vite 8, `libphonenumber-js` (in `frontend/`).
- **Testing:** Node.js built-in test runner (`node:test`), `mongodb-memory-server`, `supertest`.

## Setup

### 1. Backend

```bash
npm install
cp .env.example .env
```

Fill in `.env` with your MongoDB URL, JWT secret, and ImageKit private key. Then start the server:

```bash
npm start
```

The API defaults to `http://localhost:4000`.

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

For production verification:

```bash
npm --prefix frontend run lint
npm --prefix frontend run build
npm --prefix frontend run preview
```

### 3. Tests

```bash
npm test
```

Tests run against an in-memory MongoDB instance with dummy secrets and direct model seeding. They do not connect to your configured database or ImageKit account.

### 4. Migration & Maintenance Scripts

- **Favorites deduplication** (run before enforcing unique `{ user, pet }` index):
  ```bash
  node scripts/dedupeFavorites.js
  ```
- **International fields audit & safe normalization** (dry-run by default; never guesses missing countries, phone codes, or currencies):
  ```bash
  node scripts/migrateInternationalFields.js
  node scripts/migrateInternationalFields.js --apply
  ```
  Always back up MongoDB before running `--apply`:
  ```bash
  mongodump --uri="$MONGO_URI" --out="./backup-petnook-pre-v3.3"
  ```

## Key API Additions / Extensions (V3.3)

- `GET /api/pets?listingType=&species=&city=&countryCode=&q=&page=` — added `countryCode` filtering and deterministic secondary sort (`_id`).
- `GET /api/admin/pets?status=ALL|PENDING|APPROVED|REJECTED|CLOSED|REMOVED&page=1&limit=10&q=&species=&listingType=&city=&countryCode=&sort=newest|oldest|name` — owner-name search, country/city filtering, deterministic sorting, validated pagination (max `limit=50`).
- `GET /api/admin/users?page=1&limit=10&q=&role=USER|ADMIN&status=ACTIVE|BLOCKED&sort=newest|oldest|name` — server-side user search, filtering, sorting, pagination.
- `GET /api/admin/applications?status=ALL|PENDING|APPROVED|REJECTED|WITHDRAWN&applicationType=ADOPTION|SALE_INTEREST&q=&sort=newest|oldest&page=1&limit=10` — returns masked `contactPhoneMasked` and `byStatus` counts.
- `GET /api/admin/analytics/overview` — returns exact MongoDB totals including `applicationsByStatus`, `applicationsByType`, and `timezone: "UTC"`.
- `GET /api/admin/analytics/activity?range=7d|30d|90d|all` — returns UTC-grouped `users`, `listings`, `approvals`, and `reports` series.
- `GET /api/conversations/:conversationId/messages?after=<ISO>` — incremental polling support.

## Known Limitations

- Remote SonarCloud Quality Gate status updates only after pushing these commits to GitHub and waiting for SonarCloud CI analysis to complete.
- Full two-user live UI messaging and admin drawer browser checks depend on running a seeded local MongoDB + backend API instance with real credentials.
