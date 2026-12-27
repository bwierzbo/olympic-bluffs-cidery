# API Contract & Data Model Spec -- Orders Ops Cockpit

**Author**: Backend/API Engineer
**Date**: 2026-02-26 (brought up to date with the code on `main`, 2026-12-04)
**Status**: Implemented. This document now describes the code as it is; where it records a gap between the original plan and the code, it says so.

---

## Table of Contents

1. [Overview](#1-overview)
2. [Data Model](#2-data-model)
3. [API Endpoints](#3-api-endpoints)
4. [Authentication](#4-authentication)
5. [Error Contract](#5-error-contract)
6. [Migrations](#6-migrations)
7. [Other API Surfaces](#7-other-api-surfaces)

---

## 1. Overview

This spec defines the API contract and data model for the Orders Ops Cockpit (the lavender shop's admin order tools at `/admin/orders`). It covers:

- The Prisma schema for orders and the audit log
- The order list endpoint with pagination, filtering, sorting and CSV export
- The status update endpoint with transition validation
- Tracking, notes, bulk status and audit log endpoints
- Admin authentication
- The error response contract

Since this spec was written the site has grown events with registration, a newsletter and a social pipeline, each with its own admin API. Section 7 lists those endpoints and where their code lives; their contracts are not specified here.

Orders in this spec are **lavender shop** orders only (Square). Cider sells through VinoShipper and never creates an `Order` row.

### Design Principles

- **Backward compatible**: Customer-facing endpoints (`GET /api/orders/[orderId]`, `POST /api/process-payment`) keep their original shapes.
- **Admin endpoints namespaced**: Ops cockpit endpoints live under `/api/admin/orders/*`.
- **Server-side filtering**: Pagination and filters execute in Postgres, not in the browser.
- **Audit by default**: Every admin status change, tracking change and note creates an audit log entry.

---

## 2. Data Model

### 2.1 Order

```prisma
model Order {
  id               String   @id
  items            Json     // Array of OrderItem objects
  customerInfo     Json     // CustomerInfo object
  fulfillmentMethod String  // "pickup" or "shipping"
  shippingAddress  Json?    // ShippingAddress object (optional)
  subtotal         Int      // in cents
  shippingCost     Int      // in cents
  tax              Int      // in cents
  total            Int      // in cents
  paymentId        String
  status           String   // OrderStatus enum as string
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt
  statusHistory    Json     // Array of OrderStatusUpdate objects
  trackingNumber   String?  // tracking number for shipped orders
  adminNotes       String?  // internal notes (not shown to customer)
  auditLog         OrderAuditLog[]

  @@index([status])
  @@index([createdAt])
  @@index([fulfillmentMethod])
  @@index([paymentId])
  @@map("orders")
}
```

**Order IDs**: `POST /api/process-payment` generates `OB-<Date.now()>-<16 random hex chars>` (for example `OB-1766434629197-3f9a0c27b14e8d65`) and sends the same value to Square as the order's `referenceId`. The random part keeps the customer-facing order page unguessable (see Section 4). Orders placed before 2026-12-04 have the older timestamp-only form `OB-<Date.now()>` and keep it.

**Statuses** (`lib/types.ts`): `confirmed`, `processing`, `ready` (pickup only), `shipped` (shipping only), `on_hold`, `completed`, `cancelled`. Checkout creates every order as `confirmed`.

**Shipping cost**: a flat `1995` cents for shipping orders (`LAVENDER_SHIPPING_CENTS` in `lib/promo.ts`), or `0` while the `lavenderFreeShipping` promotion in `config/site-config.json` is running. `lavenderShippingCents()` in `lib/promo.ts` decides it for both the checkout page and `app/api/process-payment/route.ts`; a page opened within an hour of the promotion's first or last midnight is charged what it showed. `tax` is always `0`.

### 2.2 OrderAuditLog Model

A dedicated table for the audit trail. It sits alongside the JSON `statusHistory` field, which is still written on every status change (see 6.3).

```prisma
model OrderAuditLog {
  id          String   @id @default(uuid())
  orderId     String
  order       Order    @relation(fields: [orderId], references: [id], onDelete: Cascade)
  action      String   // "status_change", "tracking_added", "note_added", "bulk_status_change"
  actor       String   // "admin", "system", "customer"
  fromStatus  String?  // previous status (null for non-status actions)
  toStatus    String?  // new status (null for non-status actions)
  note        String?  // optional note or reason
  metadata    Json?    // extra data (tracking number, previous note, etc.)
  createdAt   DateTime @default(now())

  @@index([orderId])
  @@index([createdAt])
  @@index([action])
  @@map("order_audit_log")
}
```

Who writes what:

| Writer | `action` | `actor` | `metadata` |
|--------|----------|---------|------------|
| `POST /api/admin/orders/:orderId/status` | `status_change` | `admin` | none |
| `POST /api/admin/orders/bulk/status` | `bulk_status_change` | `admin` | `{ bulkOperationId }`, shared by every entry of one request |
| `POST /api/admin/orders/:orderId/tracking`, and `…/status` when it carries a `trackingNumber` | `tracking_added` | `admin` | `{ trackingNumber, previousTracking }` |
| `POST /api/admin/orders/:orderId/notes` | `note_added` | `admin` | `{ previousNote }` when a note was replaced, else null |
| `scripts/backfill-audit-log.ts` | `status_change` | `system` | none |

Checkout (`createOrder` in `lib/orders.ts`) does **not** write an audit entry; the initial `confirmed` step exists only in `statusHistory`. Only backfilled orders have a `system` "confirmed" entry in the audit log. Nothing writes `actor: "customer"`.

### 2.3 Other Models

The same schema (`prisma/schema.prisma`) now also holds:

| Model | Table | Purpose | Code |
|-------|-------|---------|------|
| `Event` | `events` | Ticketed events: capacity, price per seat, 21+, waitlist; `status` draft / published / cancelled | `lib/events/*` |
| `EventRegistration` | `event_registrations` | Seats bought or held; `status` pending / confirmed / waitlist / cancelled / refunded; `holdExpiresAt` while pending | `lib/events/service.ts` |
| `NewsletterSubscriber` | `newsletter_subscribers` | Subscribed / unsubscribed, unique `unsubscribeToken`. `list` is `olympic-bluffs` or `salt-and-cedar`; an address is unique per list | `lib/newsletter/*` |
| `NewsletterCampaign` | `newsletter_campaigns` | Markdown body; `status` draft / sending / sent / paused; sent and failed counts | `lib/newsletter/send.ts` |
| `NewsletterDelivery` | `newsletter_deliveries` | One row per campaign and subscriber; `status` pending / sent / failed, and `skipped` when the address unsubscribed before delivery | `lib/newsletter/send.ts` |
| `SocialPost` | `social_posts` | Instagram posts mirrored to Vercel Blob; `hidden` flag | `lib/social/*` |
| `SocialDelivery` | `social_deliveries` | Cross-post per platform (facebook, tiktok); `status` pending / publishing / done / failed / skipped; `attempts` | `lib/social/sync.ts` |
| `SocialSetting` | `social_settings` | Rotating tokens and watcher state. Server only, never sent to the browser | `lib/social/settings.ts` |

### 2.4 TypeScript Types

In `lib/types.ts`:

```typescript
export interface OrderAuditEntry {
  id: string;
  orderId: string;
  action: 'status_change' | 'tracking_added' | 'note_added' | 'bulk_status_change';
  actor: 'admin' | 'system' | 'customer';
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus | null;
  note: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string; // ISO date string
}
```

In `lib/orders.ts` (the shapes the list endpoint actually returns):

```typescript
export interface OrderSummary {
  id: string;
  status: OrderStatus;
  fulfillmentMethod: FulfillmentMethod;
  customerName: string;      // "firstName lastName"
  customerEmail: string;
  itemCount: number;         // sum of item quantities
  total: number;             // cents
  trackingNumber: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedOrdersResult {
  data: OrderSummary[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
  counts: Record<string, number>; // order count per status, across all orders
}
```

`lib/types.ts` also still declares `PaginatedResponse<T>`, `OrderListFilters`, `BulkStatusUpdateRequest` and `BulkStatusUpdateResponse` from the original plan. Nothing imports them; the routes use the types above and inline body types.

The allowed status transitions live in `lib/status-transitions.ts`:

| From | Allowed to |
|------|-----------|
| `confirmed` | `processing`, `on_hold`, `cancelled` |
| `processing` | `ready` (pickup only), `shipped` (shipping only), `on_hold`, `cancelled` |
| `ready` | `completed`, `on_hold`, `cancelled` |
| `shipped` | `completed`, `on_hold`, `cancelled` |
| `on_hold` | `confirmed`, `processing`, `cancelled` |
| `completed`, `cancelled` | none (terminal) |

A note is required when moving to `on_hold` or `cancelled`.

---

## 3. API Endpoints

All `/api/admin/*` endpoints require authentication (see Section 4).

### 3.1 List Orders (with pagination + filters)

**Replaces**: the old `GET /api/orders`, now removed (see 6.3)

```
GET /api/admin/orders
```

**Query Parameters**:

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | int | `1` | Page number (1-based) |
| `pageSize` | int | `20` | Items per page, clamped to 1..100 |
| `status` | string | -- | Comma-separated statuses (`confirmed,processing`); unknown values are dropped. Also accepts `active` or `archived` as shorthand |
| `fulfillment` | string | -- | `pickup` or `shipping`; anything else is ignored |
| `search` | string | -- | Order ID (case-insensitive), or customer email, first name, last name, phone (case-sensitive substring of the JSON field) |
| `dateFrom` | string | -- | ISO date. Orders created on or after |
| `dateTo` | string | -- | ISO date. Orders created on or before the **end** of that day (server time) |
| `sortBy` | string | `createdAt` | `createdAt`, `updatedAt`, `total`, `status`; anything else falls back to `createdAt` |
| `sortOrder` | string | `desc` | `asc` or `desc` |
| `tab` | string | -- | `active` = `confirmed,processing,ready,shipped,on_hold`; `completed` = `completed,cancelled`. Overrides `status` if both are given |

**Response** `200 OK`:

```json
{
  "data": [
    {
      "id": "OB-1708900000000-3f9a0c27b14e8d65",
      "status": "confirmed",
      "fulfillmentMethod": "shipping",
      "customerName": "Jane Doe",
      "customerEmail": "jane@example.com",
      "itemCount": 2,
      "total": 3495,
      "trackingNumber": null,
      "createdAt": "2026-02-20T10:00:00.000Z",
      "updatedAt": "2026-02-20T10:00:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "totalItems": 47,
    "totalPages": 3,
    "hasNextPage": true,
    "hasPrevPage": false
  },
  "counts": {
    "confirmed": 5,
    "processing": 4,
    "shipped": 3,
    "completed": 33,
    "cancelled": 2
  }
}
```

**Notes**:
- The list returns a **summary view** (no `items`, no `shippingAddress`, no `statusHistory`). Use the detail endpoint for full data.
- `counts` is the number of orders per status across **all** orders, regardless of filters. Statuses with no orders are absent. The UI adds them up for its tab badges.
- Implementation: `getOrdersPaginated()` in `lib/orders.ts` runs `findMany`, `count` and a `groupBy` on status in parallel.

#### 3.1a CSV Export

```
GET /api/admin/orders/export
```

Takes the same query parameters as the list (pagination ignored, up to 10,000 rows) and returns `text/csv` as `orders-export-YYYY-MM-DD.csv`, built from the summary view by `lib/csv-export.ts`.

---

### 3.2 Get Order Detail

**Replaces**: `GET /api/orders/[orderId]` for admin use

```
GET /api/admin/orders/:orderId
```

**Response** `200 OK`:

```json
{
  "order": {
    "id": "OB-1708900000000-3f9a0c27b14e8d65",
    "items": [...],
    "customerInfo": {...},
    "fulfillmentMethod": "shipping",
    "shippingAddress": {...},
    "subtotal": 1500,
    "shippingCost": 1995,
    "tax": 0,
    "total": 3495,
    "paymentId": "sq_pay_abc123",
    "status": "confirmed",
    "createdAt": "2026-02-20T10:00:00.000Z",
    "updatedAt": "2026-02-20T10:00:00.000Z",
    "statusHistory": [...],
    "trackingNumber": null,
    "adminNotes": null
  },
  "auditLog": [
    {
      "id": "uuid-1",
      "orderId": "OB-1708900000000-3f9a0c27b14e8d65",
      "action": "status_change",
      "actor": "admin",
      "fromStatus": "confirmed",
      "toStatus": "processing",
      "note": null,
      "metadata": null,
      "createdAt": "2026-02-21T09:00:00.000Z"
    }
  ]
}
```

**Notes**:
- `auditLog` is a sibling of `order`, not nested in it, ordered by `createdAt` ascending.
- `404` with `{ "error": "NOT_FOUND", "detail": "Order '<id>' not found" }` when the order does not exist.
- The customer-facing `GET /api/orders/[orderId]` returns `{ order }` without `trackingNumber`, `adminNotes` or the audit log. The order page (`app/orders/[orderId]/page.tsx`) shows progress from `statusHistory`.

---

### 3.3 Update Order Status

**Replaces**: the old `POST /api/orders/[orderId]/status`, now removed (see 6.3)

```
POST /api/admin/orders/:orderId/status
```

**Request Body**:

```json
{
  "status": "processing",
  "note": "Starting to prepare order"
}
```

Marking a shipping order shipped, with its tracking number:

```json
{
  "status": "shipped",
  "trackingNumber": "1Z999AA10123456784"
}
```

**Validation Rules** (`validateTransition()` in `lib/status-transitions.ts`):
- `status` is required (`400 MISSING_FIELD`).
- The order must exist (`404 NOT_FOUND`).
- The transition must be in the table in 2.4 (`422 INVALID_TRANSITION`, with `allowedTransitions`). Terminal statuses return an empty list.
- `ready` only for pickup orders, `shipped` only for shipping orders (`422 FULFILLMENT_MISMATCH`).
- A note is required for `on_hold` and `cancelled` (`422 NOTE_REQUIRED`).
- `trackingNumber` is optional and accepted only with `status: "shipped"`. A non-string or blank value, or one sent with another status, returns `400 INVALID_FIELD` and changes nothing.

**Response** `200 OK`:

```json
{
  "order": { ...full order, as in 3.2 without adminNotes... },
  "transition": { "from": "confirmed", "to": "processing" }
}
```

**Error** `422 Unprocessable Entity` (invalid transition):

```json
{
  "error": "INVALID_TRANSITION",
  "detail": "Cannot transition from 'completed' to 'processing'",
  "allowedTransitions": []
}
```

**Side Effects**, in this order:
1. If a `trackingNumber` was sent, saves it and writes its `tracking_added` audit entry, exactly as 3.4 does (`setTrackingNumber()` in `lib/orders.ts`).
2. Updates `orders.status` and `orders.updatedAt`, and appends to `orders.statusHistory` (`updateOrderStatus()` in `lib/orders.ts`).
3. Creates an `OrderAuditLog` row (`status_change`, `admin`).
4. Sends the customer an email for `processing`, `ready`, `shipped` and `completed` through `sendStatusEmail()` in `lib/email.ts` (fire-and-forget; a failure is logged and does not fail the request). No email for `on_hold` or `cancelled`.

**Tracking in the shipped email**: the shipped email includes the order's tracking number when it has one: the one sent in this request, or one saved earlier through 3.4. Because step 1 runs before step 4, a tracking number entered in the admin UI's "mark shipped" dialog (sent with this request) is in the email. Without any tracking number the email is sent without one.

---

### 3.4 Update Tracking Number

```
POST /api/admin/orders/:orderId/tracking
```

**Request Body**:

```json
{
  "trackingNumber": "1Z999AA10123456784"
}
```

**Validation**:
- `trackingNumber` must be a non-empty string (`400 MISSING_FIELD`).
- Order must exist (`404 NOT_FOUND`).
- Order `fulfillmentMethod` must be `shipping` (`422 FULFILLMENT_MISMATCH`).

**Response** `200 OK`:

```json
{
  "orderId": "OB-1708900000000-3f9a0c27b14e8d65",
  "trackingNumber": "1Z999AA10123456784"
}
```

**Notes**:
- The value is trimmed and replaces any earlier tracking number. The audit entry's note is generated ("Tracking number set to '…'" or "updated from '…' to '…'"), and `metadata` holds `{ trackingNumber, previousTracking }`. A `note` in the body is ignored.
- This does NOT change status to `shipped`. The admin UI's status dialog for `shipped` has a tracking field; on confirm the UI sends the tracking number with the status change (3.3) rather than calling this endpoint, so the shipped email includes it. The Tracking box in the order panel still calls this endpoint, and setting tracking after the order is marked shipped sends no email.

---

### 3.5 Add Admin Note

```
POST /api/admin/orders/:orderId/notes
```

**Request Body**:

```json
{
  "note": "Customer called about delivery window. Prefers morning."
}
```

**Response** `200 OK`:

```json
{
  "orderId": "OB-1708900000000-3f9a0c27b14e8d65",
  "adminNotes": "Customer called about delivery window. Prefers morning."
}
```

**Notes**:
- `note` is required (`400 MISSING_FIELD`); the order must exist (`404 NOT_FOUND`).
- `adminNotes` on the order holds the latest note and is overwritten by each new one. The audit entry (`note_added`) keeps the new note, and `metadata.previousNote` keeps the one it replaced, so the full history is in the audit log.

---

### 3.6 Bulk Status Update

```
POST /api/admin/orders/bulk/status
```

**Request Body**:

```json
{
  "orderIds": ["OB-123", "OB-456", "OB-789"],
  "status": "processing",
  "note": "Batch processing started"
}
```

**Validation**:
- `orderIds` must be a non-empty array (`400 MISSING_FIELD`), max 50 items (`400 LIMIT_EXCEEDED`).
- `status` is required (`400 MISSING_FIELD`).
- Each order is validated individually with the same rules as 3.3.

**Response** `200 OK` (partial success is possible):

```json
{
  "succeeded": ["OB-123", "OB-456"],
  "failed": [
    {
      "orderId": "OB-789",
      "error": "Cannot transition from terminal status 'completed'"
    }
  ],
  "emailsQueued": 2
}
```

**Implementation Notes**:
- Orders are processed one after another, each on its own; there is no wrapping database transaction.
- Each successful update appends to `statusHistory` and creates its own `OrderAuditLog` entry with `action: "bulk_status_change"` and `metadata: { bulkOperationId: "<uuid>" }`, the same id for every order in the request.
- Customers get the same status email as in 3.3 (`sendStatusEmail()`), for `processing`, `ready`, `shipped` and `completed`. The emails go out after the response (Next.js `after()`), one at a time; a failure is logged and does not affect the others. `emailsQueued` is the number of emails scheduled: the count of `succeeded` when the status sends an email, else `0`. Bulk takes no tracking numbers; a bulk shipped email includes each order's tracking number if one was saved earlier.

---

### 3.7 Get Audit Log for Order

```
GET /api/admin/orders/:orderId/audit
```

**Query Parameters**:

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | int | `1` | Page number |
| `pageSize` | int | `50` | Items per page, clamped to 1..100 |
| `action` | string | -- | Only entries with this `action` |

**Response** `200 OK`:

```json
{
  "data": [
    {
      "id": "uuid-1",
      "orderId": "OB-1708900000000-3f9a0c27b14e8d65",
      "action": "status_change",
      "actor": "system",
      "fromStatus": null,
      "toStatus": "confirmed",
      "note": "Order confirmed and payment received",
      "metadata": null,
      "createdAt": "2026-02-20T10:00:00.000Z"
    },
    {
      "id": "uuid-2",
      "orderId": "OB-1708900000000-3f9a0c27b14e8d65",
      "action": "status_change",
      "actor": "admin",
      "fromStatus": "confirmed",
      "toStatus": "processing",
      "note": null,
      "metadata": null,
      "createdAt": "2026-02-21T09:00:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 50,
    "totalItems": 2,
    "totalPages": 1,
    "hasNextPage": false,
    "hasPrevPage": false
  }
}
```

Entries are ordered by `createdAt` ascending. `404 NOT_FOUND` when the order does not exist. (The `system` entry above appears only on orders that were backfilled; see 2.2.)

---

## 4. Authentication

### Admin session

**Cookie-based session** for all `/api/admin/*` endpoints (`lib/admin-auth.ts`). No external auth provider and no session table.

#### Flow:

1. `POST /api/admin/verify` with `{ "password": "..." }`. If it equals `ADMIN_PASSWORD`, the response is `{ "success": true }` and sets:
   ```
   Set-Cookie: admin_session=<token>; HttpOnly; Secure (production only); SameSite=Strict; Path=/api/admin; Max-Age=28800
   ```
   Token: `base64("<timestamp>:" + HMAC-SHA256("admin:<timestamp>", ADMIN_PASSWORD))`, valid for 8 hours. A wrong password returns `401 { "error": "Invalid password" }`; an unset `ADMIN_PASSWORD` returns `500`.

2. Every `/api/admin/*` route except `verify` and `logout` calls `requireAdmin()` first:
   ```typescript
   // lib/admin-auth.ts
   export function requireAdmin(request: NextRequest): NextResponse | null {
     // null when the cookie is valid; otherwise the 401 response to return
   }
   ```
   The signature check is timing-safe, and tokens older than 8 hours are rejected.

3. Missing cookie: `401 { "error": "AUTH_REQUIRED", "detail": "Authentication required" }`. Invalid or expired cookie: `401 { "error": "AUTH_INVALID", "detail": "Session expired or invalid. Please log in again." }`.

4. `POST /api/admin/logout` clears the cookie.

Because the cookie path is `/api/admin`, server-rendered pages under `/admin` cannot read it; the admin pages are client components that call the API. Changing `ADMIN_PASSWORD` invalidates every session.

### Cron routes

`/api/cron/*` do not use the admin cookie. They require `Authorization: Bearer $CRON_SECRET` and answer `401 { "error": "Unauthorized" }` otherwise (see Section 7).

### Unauthenticated order routes

**Customer-facing** `GET /api/orders/[orderId]` (used by the order tracking page) is unauthenticated by design. It returns the customer's name, email, phone and address, so it relies on order IDs being unguessable: since 2026-12-04 each ID carries 64 random bits (see 2.1). Orders placed before then have timestamp-only IDs and stay guessable by anyone who knows roughly when they were placed.

It is the only order route outside `/api/admin`; the legacy unauthenticated list and status routes were removed (see 6.3).

---

## 5. Error Contract

The **order** admin endpoints (Section 3) and `requireAdmin()` use this error shape:

```typescript
interface ApiError {
  error: string;           // machine-readable error code
  detail?: string;         // human-readable description
  [key: string]: unknown;  // additional context (e.g., allowedTransitions)
}
```

Error codes in use: `INVALID_JSON`, `MISSING_FIELD`, `INVALID_FIELD`, `LIMIT_EXCEEDED`, `NOT_FOUND`, `INVALID_TRANSITION`, `FULFILLMENT_MISMATCH`, `NOTE_REQUIRED`, `UPDATE_FAILED`, `AUTH_REQUIRED`, `AUTH_INVALID`. No endpoint returns a `field` key.

The newer areas (events, newsletter, social, `square-mode`, `test-email`) do not follow this contract. They return `{ "error": "<plain sentence for the owner>" }`. Public event registration adds a `code` (`INVALID`, `UNDER_21`, `CLOSED`, `SOLD_OUT`, `NOT_ENOUGH_SEATS`, `DECLINED`) and sometimes `seatsLeft`.

### HTTP Status Codes

| Code | Usage |
|------|-------|
| `200` | Success |
| `400` | Bad request (malformed JSON, missing required fields, too many orders in a bulk request) |
| `401` | Not authenticated |
| `402` | Card declined (event registration) |
| `404` | Order (or event) not found |
| `409` | Conflict in the newer areas (event closed or sold out, newsletter already sending) |
| `422` | Order validation error (invalid transition, fulfillment mismatch, note required) |
| `500` | Internal server error |
| `503` | Not configured (newsletter AI drafting without AI Gateway credentials) |

### Example Error Responses

**400 Bad Request**:
```json
{
  "error": "LIMIT_EXCEEDED",
  "detail": "Maximum 50 orders per bulk operation"
}
```

**401 Unauthorized**:
```json
{
  "error": "AUTH_REQUIRED",
  "detail": "Authentication required"
}
```

**422 Unprocessable Entity**:
```json
{
  "error": "INVALID_TRANSITION",
  "detail": "Cannot transition from 'confirmed' to 'shipped'",
  "allowedTransitions": ["processing", "on_hold", "cancelled"]
}
```

---

## 6. Migrations

### 6.1 Prisma Migrations

All in `prisma/migrations/`:

| Migration | What it adds |
|-----------|--------------|
| `20251222223135_init` | `orders` |
| `20260226000000_add_audit_log_and_order_fields` | `order_audit_log`; `orders.trackingNumber`, `orders.adminNotes`; indexes on `fulfillmentMethod` and `paymentId` (this spec) |
| `20260922000000_add_events_and_newsletter` | `events`, `event_registrations`, `newsletter_subscribers`, `newsletter_campaigns`, `newsletter_deliveries` |
| `20260924000000_event_registration_holds` | `holdExpiresAt`, `refundId`, `reminderSentAt`, `cancelledAt` on `event_registrations`; `imageAlt`, `cancelledAt` on `events` |
| `20261030000000_add_social_pipeline` | `social_posts`, `social_deliveries`, `social_settings` |
| `20261227000000_newsletter_lists` | `newsletter_subscribers.list`, unique (`email`, `list`) |
| `20261227000001_newsletter_lists_drop_email_unique` | Drops the unique index on `email` alone |

Migrations are applied to the live database by hand, each time with the owner's go-ahead.

### 6.2 Scripts

- `scripts/backfill-audit-log.ts` (`npx tsx scripts/backfill-audit-log.ts`): one-time conversion of each order's `statusHistory` into `OrderAuditLog` rows (`action: status_change`, `actor: system`, timestamps kept). It also extracts tracking numbers from notes of the form `Tracking: …` into `Order.trackingNumber`. It skips orders that already have audit entries, so it is safe to run again.
- `scripts/migrate-orders.ts`: imports the JSON order files in `data/orders/` into the `orders` table, skipping orders that already exist.

Both write to whatever database `DATABASE_URL` points at.

### 6.3 Backward Compatibility

- The `statusHistory` JSON field is **kept** and still appended to on every status change (single and bulk), so the customer-facing order tracking page works without changes.
- The `OrderAuditLog` table is the authoritative source for the admin dashboard.
- The old `GET /api/orders` and `POST /api/orders/[orderId]/status` routes were **removed** on 2026-12-04. They were unauthenticated, nothing called them any more, and the admin UI uses the `/api/admin/orders/*` routes. `GET /api/orders/[orderId]` stays for the customer order page.

---

## 7. Other API Surfaces

Endpoints outside the orders cockpit, for orientation. Each area's contract lives in its code (DTO types in `lib/events/types.ts` and `lib/newsletter/types.ts`). All `/api/admin/*` routes need the admin cookie (Section 4).

### 7.1 Checkout and catalog (public)

| Endpoint | Purpose | Code |
|----------|---------|------|
| `POST /api/process-payment` | Lavender checkout: creates a Square order, charges the card token, saves the `Order`, emails the customer and the farm. If saving fails after the charge, the order is still emailed and the farm email says it is missing from the dashboard | `lib/payments.ts`, `lib/orders.ts`, `lib/email.ts` |
| `GET /api/square-config` | `applicationId`, `locationId`, `environment` and SDK `cdnUrl` for the Web Payments SDK, following the current Square mode (7.5) | `lib/square.ts` |
| `GET /api/products/lavender` | Lavender products from the Square catalog (items in the "Online Sales \| Lavender Shop" category) | `lib/lavender-products.ts` |
| `GET /api/ciders` | Slim cider list (name to slug) from the VinoShipper feed | `lib/ciders.ts` |

### 7.2 Events

| Endpoint | Purpose |
|----------|---------|
| `GET /api/events/:slug` | Public event details with live seat count |
| `POST /api/events/:slug/register` | Register: holds seats in a locked transaction, charges the card through a Square order, then confirms; also waitlist and free RSVPs. Holds expire after 10 minutes |
| `GET /api/events/:slug/ics` | Calendar file |
| `GET, POST /api/admin/events` | List and create events |
| `GET, PATCH, DELETE /api/admin/events/:id` | Read, edit, delete (drafts with no registrations only) |
| `POST /api/admin/events/:id/{publish,unpublish,duplicate,cancel,message}` | Lifecycle; `cancel` emails everyone and refunds payments unless `{ refund: false }`; `message` emails registrants |
| `POST /api/admin/events/:id/registrations` | Add a registration by hand (no email) |
| `PATCH /api/admin/events/:id/registrations/:rid` | `{ action }`: `check_in`, `undo_check_in`, `note`, `refund`, `cancel`, `confirm_waitlist` |
| `GET /api/admin/events/:id/export` | Registrations as CSV |
| `GET /api/admin/events/images`, `POST /api/admin/events/upload` | Pick a farm photo, or upload one to Vercel Blob |
| `GET /api/cron/events` | Daily: releases expired seat holds and sends reminders for events in the next 36 hours |

Code: `lib/events/service.ts` (seat holds, payment, refunds), `lib/events/email.ts`, `lib/payments.ts`.

### 7.3 Newsletter

| Endpoint | Purpose |
|----------|---------|
| `POST /api/newsletter` | Public signup, `{ email, source?, list? }` (`list` defaults to `olympic-bluffs`; the Salt & Cedar site sends `salt-and-cedar`); signing up again resubscribes |
| `POST /api/newsletter/unsubscribe` | Unsubscribe by token, including one-click (RFC 8058); always `200` |
| `GET, POST /api/admin/newsletter/subscribers`, `PATCH, DELETE …/:id`, `GET …/export` | Manage subscribers of one list (`list`, default `olympic-bluffs`) |
| `GET, POST /api/admin/newsletter/campaigns`, `GET, PATCH, DELETE …/:id` | Manage campaigns |
| `POST /api/admin/newsletter/campaigns/:id/send` | Start or resume a send: snapshots the `olympic-bluffs` list into deliveries, sends in batches of 100 through Resend, pauses with the reason if Resend refuses. Resuming sends only what is still pending |
| `POST /api/admin/newsletter/campaigns/:id/test` | Send a test copy |
| `POST /api/admin/newsletter/draft`, `POST …/preview`, `GET …/status` | AI draft (Vercel AI Gateway), rendered preview, sending configuration status |

Code: `lib/newsletter/*`.

Journal (both websites): `GET /api/journal/feed/:site` is the public article feed the Salt & Cedar site builds from; `GET /api/admin/journal` lists every article for the dashboard; `/api/keystatic/*` serves the editor. Code: `lib/journal/*`, `keystatic.config.ts`.

### 7.4 Social pipeline

| Endpoint | Purpose |
|----------|---------|
| `GET /api/cron/social` | Instagram watcher, every 30 minutes from GitHub Actions plus a daily Vercel cron: refreshes the token, mirrors new posts, cross-posts to Facebook and TikTok. Can publish for real |
| `GET /api/social/feed` | Public JSON feed for partner sites (`?limit`, max 50; `?tag`). See `docs/social-feed-for-partners.md` |
| `GET /api/social/tiktok/callback` | TikTok OAuth redirect (outside `/api/admin` because the SameSite cookie is not sent on the redirect; a signed `state` proves the flow started in the admin) |
| `GET /api/admin/social` | Connection status and the last 20 posts, without token values |
| `POST /api/admin/social/sync` | "Sync now": the same run as the cron |
| `PATCH /api/admin/social/posts/:id` | `{ hidden }` |
| `POST /api/admin/social/deliveries/:id/retry` | Retry a cross-post, ignoring the automatic attempt limit |
| `GET /api/admin/social/tiktok/connect` | Start the TikTok connection |

Code: `lib/social/*`. A delivery is claimed with a conditional update (`pending|failed` to `publishing`) before sending, so overlapping runs cannot double-post.

### 7.5 Admin utilities

| Endpoint | Purpose |
|----------|---------|
| `GET /api/admin/overview` | Everything the admin home page shows, in one request (`lib/admin-overview.ts`) |
| `GET, POST /api/admin/square-mode` | Read or switch Square between `sandbox` and `production`. The switch is held in memory by the server instance that handled the request (`setSquareMode()` in `lib/square.ts`). It does not change `SQUARE_ENVIRONMENT` and is lost when that instance restarts |
| `POST /api/admin/test-email` | Send a sample order confirmation and farm notification to `{ customerEmail }` |

### 7.6 Cron schedule

`vercel.json`: `/api/cron/events` daily at 16:00 UTC; `/api/cron/social` daily at 17:30 UTC (backstop for the 30-minute GitHub Actions run in `.github/workflows/social-sync.yml`).

---

## Appendix: File Mapping

| Spec Section | File |
|--------------|------|
| Prisma schema | `prisma/schema.prisma` |
| Order and audit log types | `lib/types.ts` |
| Status transition rules | `lib/status-transitions.ts` |
| Admin auth | `lib/admin-auth.ts` |
| Order data access (pagination, filters, audit queries) | `lib/orders.ts` |
| CSV export | `lib/csv-export.ts` |
| Order emails (incl. `sendStatusEmail()`) | `lib/email.ts` |
| Login / logout | `app/api/admin/verify/route.ts`, `app/api/admin/logout/route.ts` |
| List orders endpoint | `app/api/admin/orders/route.ts` |
| Export endpoint | `app/api/admin/orders/export/route.ts` |
| Order detail endpoint | `app/api/admin/orders/[orderId]/route.ts` |
| Status update endpoint | `app/api/admin/orders/[orderId]/status/route.ts` |
| Tracking endpoint | `app/api/admin/orders/[orderId]/tracking/route.ts` |
| Notes endpoint | `app/api/admin/orders/[orderId]/notes/route.ts` |
| Bulk status endpoint | `app/api/admin/orders/bulk/status/route.ts` |
| Audit log endpoint | `app/api/admin/orders/[orderId]/audit/route.ts` |
| Customer order endpoint | `app/api/orders/[orderId]/route.ts` |
| Backfill script | `scripts/backfill-audit-log.ts` |
| JSON order import | `scripts/migrate-orders.ts` |
| Migration | `prisma/migrations/20260226000000_add_audit_log_and_order_fields/` |
