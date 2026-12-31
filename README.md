# Petnook

**Petnook** is an international MERN pet adoption, rehoming, and marketplace platform featuring the **Motion Playground** visual identity, interactive 3D elements, role-based moderation, and real-time-style buyer/seller messaging.

## Overview

Petnook connects pet owners, prospective adopters, and buyers worldwide with a unified discovery and listing lifecycle:

- **Adoption & Rehoming** — Discover companion animals looking for homes, submit applications, and track decisions.
- **Marketplace** — Browse and list pets for sale with ISO 4217 currency validation and currency-specific decimal precision.
- **Listing Management** — Create and edit listings with 1–5 validated photographs uploaded to ImageKit, cover photo selection, and owner lifecycle controls (`PENDING`, `APPROVED`, `REJECTED`, `CLOSED`, `REMOVED`).
- **Messaging** — Listing-scoped buyer/seller conversations with idempotent message delivery, incremental polling, unread indicators, archiving, and reporting.
- **Admin Workspace** — Server-side search, filtering, deterministic sorting, pagination, moderation drawers, user blocking, report review, and UTC-aggregated analytics.

## Tech Stack

- **Frontend:** React 19, Vite 8, Three.js, React Three Fiber, `libphonenumber-js`
- **Backend:** Node.js, Express 5, Mongoose 9, MongoDB, JWT (`jsonwebtoken`), `bcrypt`, `helmet`, `express-rate-limit`, `multer`, `file-type`, `libphonenumber-js`, ImageKit (`@imagekit/nodejs`)
- **Testing & CI:** Node.js built-in test runner (`node:test`), `mongodb-memory-server`, `supertest`, ESLint, GitHub Actions

## Architecture & Folder Structure

```text
Petnook/
├── .github/workflows/ci.yml   # Backend test/audit & frontend lint/build/audit CI
├── Controller/                # Express route controllers
├── Middleware/                # Auth, validation, upload, and error middleware
├── Model/                     # Mongoose schemas (User, Pet, Application, Conversation, Message, Favorite, Report)
├── Routes/                    # REST API route definitions
├── scripts/                   # Idempotent maintenance and dev seed scripts
├── test/                      # Backend integration tests (node:test + mongodb-memory-server)
├── frontend/
│   ├── public/assets/v5/      # V5 Motion Playground artwork & hero macaw asset
│   └── src/
│       ├── components/        # Header, Footer, 3D scenes, admin workspace, discovery, UI primitives
│       ├── context/           # Auth, Router, and Messages contexts
│       ├── hooks/             # Pointer tracking, motion preference, performance tier, focus trap
│       ├── pages/             # Lazy-loaded routes (Adopt, PetProfile, Auth, Account, ListingEditor, Messages, Admin)
│       ├── services/          # API client layer
│       ├── styles/            # Design tokens, typography, reset, utilities, motion
│       └── utils/             # Species fallback artwork resolution & helpers
├── app.js                     # Express app configuration, CORS, trust proxy, health/readiness endpoints
├── server.js                  # Production env validation, DB connection, graceful shutdown
├── .env.example               # Backend environment variable template
├── frontend/.env.example      # Frontend environment variable template
└── render.yaml                # Backend service blueprint reference
```

## Key Features

- **Authentication & Authorization:** Registration, login, logout, JWT Bearer auth with `tokenVersion` revocation, protected routes, profile editing, password changes, and server-side admin role enforcement.
- **International Support:**
  - **Locations:** Case-insensitive `city` and 2-letter ISO `countryCode` filtering, optional `region`, `country`, and `locationId`.
  - **Currencies:** Searchable ISO 4217 currency selector for `SALE` listings backed by `Intl.supportedValuesOf('currency')`.
  - **Phone Numbers:** International validation and E.164 normalization via `libphonenumber-js`.
- **Interactive Media & Motion:**
  - **Real-time 3D:** Procedural Three.js WebGL `YarnBall` (on Auth) and interactive `CollarTag3D` (on Pet Profile).
  - **Hero Macaw:** Approved transparent photorealistic macaw (`frontend/public/assets/v5/hero-macaw.png`) with seamless 14-second rigid-body glide choreography and reduced-motion fallback.
  - **Species Fallbacks:** Breed-aware pastel vector illustrations displayed when real photographs are unavailable.
- **Code Splitting & Accessibility:** Route-level `React.lazy()` loading for secondary pages, accessible native `<button>` controls for hero characters, focus-trapped dialogs, and `prefers-reduced-motion` support.
- **Security & Reliability:**
  - Production startup validation in `server.js` for `MONGO_URL`, `JWT_CODE` (minimum 32 characters), and `IMAGEKIT_PRIVATE_KEY`.
  - Blocked users have tokens revoked, listings hidden from public discovery, and new applications/favorites/messages blocked.
  - Dev seed scripts refuse execution in production.

## Roles

- **User:** Browse approved listings, save favorites, submit/withdraw applications, message owners, create/edit/close/remove own listings, and manage profile/password.
- **Admin:** Moderate listings (approve/reject with reason), manage users (block/unblock), review reports, monitor applications (with masked applicant phone numbers), and inspect UTC analytics.

## Local Setup

### Prerequisites

- Node.js 20+
- npm
- MongoDB (local or remote instance)
- ImageKit private key (for live listing image uploads)

### Environment Variables

**Backend (`.env`, copied from `.env.example`):**

| Variable | Description |
| --- | --- |
| `PORT` | API server port (default `4000`) |
| `NODE_ENV` | `development`, `test`, or `production` |
| `MONGO_URL` | MongoDB connection string |
| `JWT_CODE` | Secret used to sign JWTs (32+ chars required in production) |
| `JWT_EXPIRES_IN` | JWT lifetime (e.g., `1h`) |
| `IMAGEKIT_PRIVATE_KEY` | ImageKit private API key for photo uploads |
| `CORS_ORIGINS` | Comma-separated allowed origins (optional) |
| `TRUST_PROXY` | Enable when deployed behind a reverse proxy (`true`/`false`) |
| `SEED_SAMPLE_PASSWORD` | Password used only by `scripts/seedSampleData.js` in dev/test |

**Frontend (`frontend/.env`, copied from `frontend/.env.example`):**

| Variable | Description |
| --- | --- |
| `VITE_API_BASE_URL` | Leave empty in dev to use Vite proxy; set to API origin in production |
| `VITE_PROXY_TARGET` | Dev proxy target for `/api` and `/uploads` (default `http://localhost:4000`) |

### 1. Start the Backend

```bash
npm ci --ignore-scripts
npm rebuild bcrypt
cp .env.example .env
# Edit .env with your MongoDB URL, JWT_CODE, and IMAGEKIT_PRIVATE_KEY
npm start
```

The API defaults to `http://localhost:4000`. Health endpoints: `GET /api/health` and `GET /api/ready`.

### 2. Start the Frontend

```bash
npm --prefix frontend ci --ignore-scripts
cp frontend/.env.example frontend/.env
npm --prefix frontend run dev
```

For production build verification:

```bash
npm --prefix frontend run lint
npm --prefix frontend run build
npm --prefix frontend run preview
```

## Testing & Verification

```bash
npm test
npm --prefix frontend run lint
npm --prefix frontend run build
npm audit --omit=dev
npm --prefix frontend audit --omit=dev
```

Backend tests run with Node's built-in test runner against an isolated in-memory MongoDB (`mongodb-memory-server`) and do not touch your configured database or ImageKit account.

## Maintenance Scripts

- **Seed sample data (dev/test only; refuses production):**
  ```bash
  node scripts/seedSampleData.js
  ```
- **Backfill country codes for confirmed sample fixtures (dry-run by default; refuses `--apply` in production):**
  ```bash
  node scripts/backfillCountryCodes.js
  node scripts/backfillCountryCodes.js --apply
  ```
- **Deduplicate favorites before enforcing unique `{ user, pet }` index:**
  ```bash
  node scripts/dedupeFavorites.js
  ```
- **Audit and safely normalize international fields (dry-run by default):**
  ```bash
  node scripts/migrateInternationalFields.js
  node scripts/migrateInternationalFields.js --apply
  ```

## API Overview

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health`, `GET /api/ready` | Service health and readiness checks |
| `POST /api/auth/register`, `POST /api/auth/login` | Account registration and authentication |
| `GET /api/pets` | Public browse with `listingType`, `species`, `city`, `countryCode`, `q`, `page` |
| `GET /api/pets/:id` | Public listing details |
| `POST /api/pets`, `PATCH /api/pets/:id` | Owner listing creation and editing (1–5 images) |
| `POST /api/applications` | Submit `ADOPTION` or `SALE_INTEREST` application |
| `GET/POST /api/conversations/:conversationId/messages` | Listing-based messaging with incremental `after` polling |
| `GET /api/admin/pets` | Admin listing moderation with filtering, sorting, pagination |
| `GET /api/admin/users` | Admin user management |
| `GET /api/admin/applications` | Read-only application monitoring with masked phone numbers |
| `GET /api/admin/analytics/overview` | Exact MongoDB totals (UTC) |
| `GET /api/admin/analytics/activity?range=7d\|30d\|90d\|all` | UTC-grouped activity series |

## Known Limitations & Release Notes

- **Messaging transport:** Uses authenticated HTTP polling (`20s` unread poll + incremental `createdAt` polling when a conversation is open). WebSockets / Socket.IO are not currently used.
- **3D & hero assets:** `YarnBall` and `CollarTag3D` are real-time procedural Three.js WebGL models. The hero macaw (`hero-macaw.png`) uses restrained 14-second rigid-body glide choreography (`data-scene-mode="photographic-glide"`), and the hero puppy/kitten use high-resolution static rendered images. The `modelUrl` props support future drop-in licensed rigged `.glb`/`.gltf` models.
- **Database backfill:** Existing local/development databases may require running `node scripts/backfillCountryCodes.js` (dry-run first) so legacy sample listings have explicit `countryCode` metadata.
- **Credentials:** Rotate any previously shared development administrator credentials before public deployment.
- **Remote CI / SonarCloud:** Final GitHub Actions and SonarCloud Quality Gate status must be confirmed on GitHub after pushing the release branch.

## Future Improvements

- Drop-in licensed rigged `.glb`/`.gltf` 3D character models for the hero puppy, kitten, and flying macaw.
- WebSocket / Socket.IO upgrade for push-based real-time messaging and typing indicators.
- Dedicated staging and production hosting deployment (external infrastructure configured separately).
