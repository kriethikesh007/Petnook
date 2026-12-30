# Petnook

Petnook is a MERN pet adoption, rehoming, and marketplace application. Users can browse approved listings, save favorites, submit adoption or sale-interest applications, message listing owners, and manage their own listings. Admins can review listings, manage users, and handle reports.

## Features

- **Authentication & profile:** Register, log in (JWT Bearer auth with `tokenVersion` revocation), update profile details, and change password.
- **Pet listings:** Browse and filter approved `ADOPTION`, `REHOMING`, and `SALE` listings by species, city (case-insensitive), search query, and page. Owners can create listings with 1–5 images (uploaded to ImageKit), edit listings (returns them to `PENDING` for admin review), close listings, or soft-delete them.
- **Applications:** Submit `ADOPTION` or `SALE_INTEREST` applications, withdraw them, and reapply after withdrawing. Owners can approve or reject pending applications; only one `APPROVED` application is allowed per pet. Closing or removing a listing rejects its `PENDING` applications.
- **Favorites:** Save and remove favorite approved listings (unique per user and pet).
- **Messaging:** Listing-based buyer/seller conversations over REST endpoints (not real-time; no WebSockets). Supports unread counts, marking conversations as read, archiving, and reporting.
- **Reports & moderation:** Users can report approved listings (one report per user per listing). Admin endpoints manage user blocking, listing approval/rejection/removal, reported listings, applications, and analytics aggregations.
- **Blocked users:** Blocking a user revokes their tokens, hides their listings from public browse/detail/favorites, and blocks new applications, favorites, new conversations, and new chat messages involving them (existing chat history stays readable). Unblocking restores their listings without changing listing status.

## Tech Stack

- **Backend:** Node.js, Express 5, Mongoose 9, MongoDB, JWT (`jsonwebtoken`), `bcrypt`, `helmet`, `express-rate-limit`, `multer`, `file-type`, ImageKit (`@imagekit/nodejs`).
- **Frontend:** React 19, Vite 8 (in `frontend/`).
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

The Vite dev server proxies `/api` and `/uploads` to `http://localhost:4000` (configurable via `VITE_PROXY_TARGET`).

### 3. Tests

```bash
npm test
```

Tests run against an in-memory MongoDB instance with dummy secrets and direct model seeding. They do not connect to your configured database or ImageKit account.

### 4. One-off Favorites Deduplication Script

If you have existing duplicate favorites in MongoDB, run this script **before** starting the server with the unique `{ user, pet }` index:

```bash
node scripts/dedupeFavorites.js
```

## Screenshots

- _Home page:_ `<!-- Add screenshot here -->`
- _Adopt / Browse page:_ `<!-- Add screenshot here -->`
- _Pet profile page:_ `<!-- Add screenshot here -->`
- _Messages:_ `<!-- Add screenshot here -->`
- _Admin dashboard:_ `<!-- Add screenshot here -->`
