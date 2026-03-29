# Workspace

## Customer App Reservation Detail + Notifications (Task #30, 2026-03-29)
- **DB**: Added `user_notifications` table (`userNotificationsTable`) for customer-side notifications
  - Fields: id, userId, type (RESERVATION_CONFIRMED|RESERVATION_CANCELED|REPAIR_STEP_CHANGED|PAYMENT_REQUESTED|REPAIR_COMPLETED), title, body, relatedId, isRead, createdAt
- **API (`notificationHelper.ts`)**: Added `createUserNotification()` helper
- **API (`notifications.ts`)**: Added `GET /notifications/list`, `PATCH /notifications/read-all`, `PATCH /notifications/:id/read`, `DELETE /notifications/:id`. Updated `GET /notifications/unread-count` to count unread user notifications.
- **API (`expert.ts`)**: Triggers `createUserNotification()` on CONFIRMED/CANCELLED/repairStep change/payment request creation
- **Customer `reservation/[id].tsx`**:
  - Added `serviceItems`, `totalPrice`, `repairStep`, `completionDate` to `ReservationDetail` interface
  - Service section: shows individual `serviceItems` rows with price if available, otherwise shows `serviceTitle` split as chips
  - Progress bar `RepairProgressBar` shown for CONFIRMED/COMPLETED reservations
  - Completion date shown for COMPLETED reservations
  - Removed "수정하기" button from 예약자 정보 section
- **Customer `notifications.tsx`**: New screen with per-notification swipe-to-delete, mark-all-read, notification type icons
- **Customer `_layout.tsx`**: Added `notifications` route
- **Customer `index.tsx`**: Bell icon now navigates to `/notifications` (was `/chat/list`)
- **Customer `my.tsx`**: Added "알림" menu item
- **DB Schema `index.ts`**: Added `serviceItems` field to `reservationsTable`

## Escrow Payment Request Feature (2026-03-29)
- **DB**: Added `payment_requests` table (`paymentRequestsTable`) in `lib/db/src/schema/index.ts`
  - Fields: id, reservationId, basePrice, extraAmount, extraReason, totalAmount, status (PENDING|HELD|RELEASED|CANCELLED|REFUNDED), requestedAt, paidAt, releasedAt, cancelledAt
- **API (Expert)**:
  - `POST /api/app/expert/reservations/:id/payment-request` — creates payment request (수거완료+ step required)
  - `DELETE /api/app/expert/reservations/:id/payment-request` — cancels PENDING payment request
  - `GET /api/app/expert/reservations` — now includes `paymentRequestStatus` per reservation
- **API (Customer)**:
  - `PATCH /api/app/reservations/:id/payment/pay` — pays a PENDING request (→ HELD)
  - `GET /api/app/reservations/:id` — now includes `paymentRequest` object
  - `PATCH /api/app/reservations/:id/cancel` — blocks cancellation if HELD payment exists
  - `GET /api/app/my/reservations` — now includes `paymentRequestStatus` per reservation
- **Expert app `in-progress.tsx`**: Cards with repairStep >= 수거완료 show payment section
  - null status → "결제 요청 보내기" green button
  - PENDING → "결제 대기중" chip + "요청 취소" button
  - HELD → "✓ 결제 완료 · 에스크로 보관중" chip
- **Customer app `reservations.tsx`**: CONFIRMED cards with PENDING payment show orange banner "결제 요청이 도착했습니다"
- **Customer app `reservation/[id].tsx`**: New payment section with basePrice/extraAmount/total + "결제하기" button or status chip

## Expert App Design Status (2026-03-21)
- **Complete UI redesign done** — all 19 Figma screens implemented
- Primary color changed from blue (#4A6CF7) to green (#2DB25E) — matches customer app
- New shared `Header` component at `artifacts/expert-app/components/Header.tsx`
- New screen: `app/business-hours.tsx` (영업시간 설정: 평일동일/요일별 + 시간픽커)
- All screens: index (홈), reservations (2탭), chat list, chat room, my, reservation detail, expert-info, reviews (+ dispute modal), business-info, business-hours, services, service-form

## Repair Result Feature (2026-03-21)
- **DB**: Added `repairContent` (text) + `repairImageUrls` (jsonb `string[]`) columns to `reservationsTable`
- **API**: `PUT /api/app/expert/reservations/:id/repair-result` — saves text + image URL array
- **API**: `POST /api/app/expert/upload` — accepts base64 image JSON, saves to `artifacts/api-server/uploads/`, returns URL
- **Static serving**: `/api/uploads/*` serves files from the uploads directory
- **Expert app screen**: `app/repair-result/[id].tsx` — accordion cards for 요청 서비스, 예약자 정보, 수선 내용 (text + multi-image up to 10)
- **Navigation**: `completed-repairs.tsx` cards now navigate to `/repair-result/:id` instead of `/reservation/:id`
- **Route registered**: `repair-result/[id]` added to `_layout.tsx` Stack Navigator


## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   └── api-server/         # Express API server
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts (single workspace package)
│   └── src/                # Individual .ts scripts, run via `pnpm --filter @workspace/scripts run <script>`
├── pnpm-workspace.yaml     # pnpm workspace (artifacts/*, lib/*, lib/integrations/*, scripts)
├── tsconfig.base.json      # Shared TS options (composite, bundler resolution, es2022)
├── tsconfig.json           # Root TS project references
└── package.json            # Root package with hoisted devDeps
```

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references. This means:

- **Always typecheck from the root** — run `pnpm run typecheck` (which runs `tsc --build --emitDeclarationOnly`). This builds the full dependency graph so that cross-package imports resolve correctly. Running `tsc` inside a single package will fail if its dependencies haven't been built yet.
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck; actual JS bundling is handled by esbuild/tsx/vite...etc, not `tsc`.
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array. `tsc --build` uses this to determine build order and skip up-to-date packages.

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages that define it
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## Packages

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server. Routes live in `src/routes/` and use `@workspace/api-zod` for request and response validation and `@workspace/db` for persistence.

- Entry: `src/index.ts` — reads `PORT`, starts Express
- App setup: `src/app.ts` — mounts CORS, JSON/urlencoded parsing, admin routes at `/api`, app routes at `/api/app`
- Admin routes: `src/routes/index.ts` (session auth via `requireAuth`) — shops, experts, memberships, reservations, inquiries, dashboard, users
- App routes: `src/routes/app/index.ts` (JWT auth via `requireAppAuth/requireUserAuth/requireExpertAuth`) — auth, shops, experts, reservations, favorites, reviews, my, expert
- JWT middleware: `src/middleware/jwt.ts` — signs/verifies JWT tokens, role-based auth (user/expert)
- Admin auth: `src/routes/auth.ts` — session-based admin login
- App auth: `src/routes/app/auth.ts` — JWT-based register/login for users, login for experts
- Depends on: `@workspace/db`, `@workspace/api-zod`, bcryptjs, jsonwebtoken
- `pnpm --filter @workspace/api-server run dev` — run the dev server
- `pnpm --filter @workspace/api-server run build` — production esbuild bundle (`dist/index.cjs`)
- Build bundles an allowlist of deps (express, cors, pg, drizzle-orm, zod, etc.) and externalizes the rest

### `lib/db` (`@workspace/db`)

Database layer using Drizzle ORM with PostgreSQL. Exports a Drizzle client instance and schema models.

- `src/index.ts` — creates a `Pool` + Drizzle instance, exports schema
- `src/schema/index.ts` — ALL table definitions in single file: shopsTable, expertsTable, membershipsTable, serviceTemplatesTable, reservationsTable, inquiriesTable, usersTable, reviewsTable, expertServicesTable, favoritesTable, chatRoomsTable, messagesTable, userAddressesTable, noticesTable, expertSchedulesTable, reviewDisputesTable
- New in expert redesign: `expertSchedulesTable` (per-date slot availability with isHoliday flag, availableSlots jsonb), `reviewDisputesTable` (expert review dispute requests)
- expertsTable new columns: `careerStartYear`, `bio`, `schedulingInterval` (default 60 min), `businessHoursJson`
- reservationsTable new columns: `totalPrice`, `repairStep`, `completionDate`
- After schema changes: run `pnpm --filter @workspace/db run push` to apply DB migration, then `cd lib/db && npx tsc -p tsconfig.json` to rebuild declaration files
- `drizzle.config.ts` — Drizzle Kit config (requires `DATABASE_URL`, automatically provided by Replit)
- Exports: `.` (pool, db, schema), `./schema` (schema only)

Production migrations are handled by Replit when publishing. In development, we just use `pnpm --filter @workspace/db run push`, and we fallback to `pnpm --filter @workspace/db run push-force`.

### `lib/api-spec` (`@workspace/api-spec`)

Owns the OpenAPI 3.1 spec (`openapi.yaml`) and the Orval config (`orval.config.ts`). Running codegen produces output into two sibling packages:

1. `lib/api-client-react/src/generated/` — React Query hooks + fetch client
2. `lib/api-zod/src/generated/` — Zod schemas

Run codegen: `pnpm --filter @workspace/api-spec run codegen`

### `lib/api-zod` (`@workspace/api-zod`)

Generated Zod schemas from the OpenAPI spec (e.g. `HealthCheckResponse`). Used by `api-server` for response validation.

### `lib/api-client-react` (`@workspace/api-client-react`)

Generated React Query hooks and fetch client from the OpenAPI spec (e.g. `useHealthCheck`, `healthCheck`).

### `artifacts/admin` (`@workspace/admin`)

React + Vite admin panel (수선집 어드민). Session-based auth with credentials `suseonzip` / `A15410a0!!`. Provides list pages for shops, experts, memberships, reservations, inquiries, and detail pages with filter panels.

### `artifacts/expert-app` (`@workspace/expert-app`)

Expo React Native expert app (수선집 전문가 앱). JWT-based auth for experts. 3-tab layout (Figma redesign): 예약관리 (home + calendar + schedule), 채팅 (chat list), MY (profile + sub-pages). Additional sub-pages under MY: expert-info, reviews, business-info, services (hidden tab). Additional screens: reservation detail with 5-step repair flow, chat room, service form.

- Auth: JWT token stored in AsyncStorage, auto-cleared on 401 with redirect to login
- API calls: `lib/api.ts` authFetch helper with `EXPO_PUBLIC_DOMAIN` base URL
- Tab layout: `(tabs)/_layout.tsx` — 3 visible tabs (index/chat/my), services and reservations tabs hidden via `href: null`
- **Home (index.tsx)**: Dashboard stats (pending/in-progress/completed counts) + monthly calendar + per-date time slot availability toggle + holiday toggle
- **Reservations (reservations.tsx)**: Hidden tab, shows PENDING and CONFIRMED lists with confirm/reject actions. Navigated from home screen stats cards.
- **Chat (chat.tsx)**: Expert-side chat room list. Route: `/api/app/expert/chat/rooms`
- **Chat room (chat/[id].tsx)**: Full chat room with messages + send. Polls every 5 seconds. Route: `/api/app/expert/chat/rooms/:id/messages`
- **MY (my.tsx)**: Profile card + career years + bio + menu items linking to sub-pages
- **Expert Info (expert-info.tsx)**: View/edit careerStartYear + bio + specialties
- **Reviews (reviews.tsx)**: Review list + dispute submission modal. Route: `/api/app/expert/reviews`
- **Business Info (business-info.tsx)**: Per-day open/close hours + scheduling interval. Route: `/api/app/expert/business-hours`
- **Reservation Detail (reservation/[id].tsx)**: Status change, 5-step repair progress (방문전→수거완료→수리중→수거대기→수선완료), completion date setting
- **Services (tabs/services.tsx)**: Services CRUD (accessed from MY → 서비스 관리)
- API routes in `/api/app/expert/`: dashboard, me, profile (PATCH), schedule/:date (GET/PATCH), business-hours (GET/PATCH), reviews (GET), reviews/:id/dispute (POST), reservations (GET), reservations/:id (GET), reservations/:id/status (PATCH), reservations/:id/repair-step (PATCH), reservations/:id/completion-date (PATCH), chat/rooms (GET), chat/rooms/:id/messages (GET/POST), chat/rooms/:id/read (PATCH), services (GET/POST/PATCH/DELETE)
- Test credentials: `kim@example.com` / `test1234` (expert with APPROVED status)

### `artifacts/customer-app` (`@workspace/customer-app`)

Expo React Native customer app (수선집 이용자 앱). JWT-based auth for customers. 5-tab bottom navigation: 홈 (home/browse), 지도 (map), 찜 (favorites), 마이수선 (reservations), MY (profile).

- Auth: JWT token stored in SecureStore (native) / AsyncStorage (web), auto-cleared on 401 with redirect to login
- API calls: `lib/api.ts` apiFetch helper with 401 interceptor, base URL from `EXPO_PUBLIC_DOMAIN`
- Cart: AsyncStorage-based cart context with add/remove/clear
- Screens: login, register, home (category grid + shop list), category shops, shop detail (experts + favorites), expert detail (services + add-to-cart), booking (date/time picker), cart, map (placeholder), favorites list, reservations list/detail, review write, chat (placeholder), MY profile with logout, my reviews, address management, recent experts, notices
- Test credentials: `customer@example.com` / `test1234`
- Preview path: `/customer-app/` — served via `dev-proxy.js` which spawns Expo web bundler internally
- Dev proxy: `dev-proxy.js` on PORT, Expo on PORT+100; rewrites HTML script src attributes to add `/customer-app/` prefix
- Metro config: `metro.config.js` uses `rewriteRequestUrl` to strip `/customer-app/` prefix before Metro processes requests
- Expo Router baseUrl: `app.json` `experiments.baseUrl: "/customer-app"` + postinstall patch (`scripts/patch-expo-router.js`) enables baseUrl in dev mode and fixes Metro publicPath for assets
- Build/serve: `scripts/build.js` for production web export, `server/serve.js` for static serving with landing page

### `scripts` (`@workspace/scripts`)

Utility scripts package. Each script is a `.ts` file in `src/` with a corresponding npm script in `package.json`. Run scripts via `pnpm --filter @workspace/scripts run <script>`. Scripts can import any workspace package (e.g., `@workspace/db`) by adding it as a dependency in `scripts/package.json`.
