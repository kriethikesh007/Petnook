# Petnook Backend Requirements & Migration Notes

This document captures backend extensions and schema migrations needed to complete upcoming international and administrative capabilities without altering the currently working Express API contracts.

---

## 1. Route Ordering Collision (`GET /api/pets/sent`)

- **File**: `Routes/petRouter.js`
- **Issue**: `GET /api/pets/:id` is registered before `GET /api/pets/sent`, so requests to `/api/pets/sent` are captured by the `:id` handler.
- **Current Frontend Mitigation**: The frontend calls `GET /api/applications/sent` instead.
- **Recommended Fix**: Move `router.get("/sent", user_middleware, GetSentApplications);` above `router.get("/:id", GetPetById);` (or remove the duplicate route if `/api/applications/sent` is canonical).

---

## 2. International Phone Number Support (E.164 Migration)

- **Files**:
  - `Model/userSchema.js`
  - `Model/adoptionSchema.js`
  - `Controller/userController.js`
  - `Controller/adoptionController.js`
- **Current Constraint**: Both `userSchema.phone` and `adoptionSchema.contactPhone` enforce:
  - `minlength: 10`, `maxlength: 10`
  - `match: /^[0-9]{10}$/`
- **Required Backend Changes**:
  1. Replace the 10-digit regex with E.164 validation (e.g. `/^\+[1-9]\d{6,14}$/`) or store `{ countryCode, nationalNumber, e164 }`.
  2. Use a backward-compatible migration script for existing 10-digit records without silently assuming a country code — prompt existing users to confirm their calling code on profile edit.
  3. Validate submitted numbers server-side using `libphonenumber-js`.
- **Frontend Readiness**: Existing forms preserve the 10-digit validation until the backend schema accepts international formats.

---

## 3. Explicit Currency Codes for Sale Listings

- **File**: `Model/petSchema.js`
- **Current Constraint**: `price` is stored as a bare `Number` without a currency field.
- **Required Backend Changes**:
  1. Add an explicit `currency` field (`String`, uppercase ISO 4217 code, e.g. `USD`, `EUR`, `GBP`, `INR`, `JPY`, required when `listingType === "SALE"` for new listings).
  2. Keep legacy `SALE` records readable when `currency` is absent.
  3. Never infer currency from `city`.
- **Frontend Readiness**: The UI already displays `(currency unspecified)` whenever `currency` is absent.

---

## 4. Admin `CLOSED` Listing Status Queue

- **File**: `Controller/adminController.js` (`GetAdminPets`)
- **Current Constraint**: `allowedStatuses` includes only `["PENDING", "APPROVED", "REJECTED", "REMOVED"]`.
- **Required Backend Changes**:
  1. Add `"CLOSED"` to `allowedStatuses` in `GetAdminPets`.
  2. Optionally support `status=ALL`, server-side `q` (search), `species`, `listingType`, `city`, and `sort` query parameters so pagination works globally across large datasets.
- **Frontend Readiness**: The admin dashboard honestly labels the metric **"Listings in queues"** (`PENDING + APPROVED + REJECTED + REMOVED`) rather than claiming a platform-wide total including `CLOSED`.

---

## 5. Admin-Wide Adoption Applications Endpoint

- **File**: `Routes/adminRouter.js`
- **Missing Endpoint**: `GET /api/admin/applications?status=&page=`
- **Purpose**: Allow administrators to monitor adoption and sale-interest inquiries platform-wide (with pagination and status filtering).

---

## 6. Server-Side Historical Analytics Aggregation

- **Missing Endpoints**:
  - `GET /api/admin/analytics/overview` — exact counts by status, species, and listing type across the entire collection.
  - `GET /api/admin/analytics/activity?range=7d|30d|90d|all` — daily/weekly grouped registration, listing submission, approval, and report counts.
- **Schema Addition**: Add `approvedAt`, `rejectedAt`, `removedAt`, and `closedAt` timestamps on `petSchema` so approval trends are never inferred from `updatedAt`.
