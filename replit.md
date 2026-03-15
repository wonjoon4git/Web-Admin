# Workspace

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
- `src/schema/index.ts` — ALL table definitions in single file: shopsTable, expertsTable, membershipsTable, serviceTemplatesTable, reservationsTable, inquiriesTable, usersTable, reviewsTable, expertServicesTable, favoritesTable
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

Expo React Native expert app (수선집 전문가 앱). JWT-based auth for experts. 5-tab layout: 대시보드 (dashboard), 예약 (reservations), 문의 (chat stub), 서비스 (services CRUD), MY (profile). Additional screens: reservation detail with status actions, service add/edit form.

- Auth: JWT token stored in AsyncStorage, auto-cleared on 401 with redirect to login
- API calls: `lib/api.ts` authFetch helper with `EXPO_PUBLIC_DOMAIN` base URL
- Screens: login, dashboard (approval status gating), reservations list/detail, chat placeholder, services list with toggle/delete/edit, MY profile with logout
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
