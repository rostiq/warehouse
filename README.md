# Warehouse Management System (WMS)

A closed-source, Odoo-inspired Warehouse Management System designed for granular inventory control, nested item tracking, and full stock movement auditing.

## Core Features

- **Role-Based Access Control (RBAC):** Secure, stateless session authentication via `httpOnly` cookies and `scrypt` password hashing with role enforcement (`admin`, `manager`, `staff`).
- **Granular Location Hierarchy:** Tree-structured storage locations supporting multi-level nesting (e.g., `Warehouse → Rack → Bin`).
- **Nested Inventory Tracking:** Parent-child item relationships (`parentItemId`) enabling container-level tracking such as pallets holding boxes or individual SKUs.
- **Stock Movement Auditing:** Transactional inventory transfers (`StockMove`) that enforce non-negative stock levels and maintain an immutable chronological audit log with user attribution.
- **End-to-End Type Safety:** Shared Zod validation schemas and TypeScript contracts across backend and frontend via `@warehouse/shared`.

## Tech Stack

- **Monorepo:** `npm` workspaces
- **Frontend (`apps/web`):** React, TypeScript, Vite
- **Backend (`apps/api`):** Node.js, Express 5, TypeScript, Prisma 8 (`contract.prisma`), PostgreSQL
- **Shared (`packages/shared`):** TypeScript types & Zod validation schemas

## Web entry points

- `/` — public bilingual Warehouse ERP landing page and product preview.
- `/login` — regular authentication.
- `/app` — authenticated warehouse workspace; signed-out visitors are redirected to login.
- The landing page's demo action uses the existing Stage-only API capability. On deployments without it, the demo link points to the separate Stage website; it never grants a local account.

The landing preview uses illustrative, non-production data.

## Quick Start

```bash
# 1. Install dependencies & link workspaces
npm install

# 2. Set DATABASE_URL in apps/api/.env, then apply migrations and seed
npm exec -w apps/api -- prisma db migrate
npm run db:seed -w apps/api

# 3. Start API server (http://localhost:3001)
npm run dev -w apps/api

# 4. Start Web client
npm run dev -w apps/web
```

## Release Process

Production deploys only from the `production` branch. Merging into `main` triggers Stage after CI passes; it never deploys production. See [Stage environment](docs/stage.md).

1. Work in `feat/*` or `fix/*` and open a PR to `main`.
2. Merge the PR into `main` (CI, then Stage deploy on Render).
3. Release: open a PR `main` -> `production` and merge it. Northflank deploys both services.
4. Rollback: revert the commit in `production`, or deploy a previous commit in the Northflank panel.

## Testing and quality gates

The required CI check blocks merges into `main` and `production` until lint,
build, unit, integration, browser tests and the runtime dependency audit pass.
Run `npm audit --omit=dev --audit-level=high` for the blocking audit and
`npm audit` to review the full development toolchain separately. See
[dependency security](docs/security.md) for the known toolchain finding.


```bash
npm test                      # shared validation + API unit/contract tests
npm run build                 # shared, API and web build/typecheck
```

Integration and browser tests use PostgreSQL 18 and a dedicated, disposable
local database named `warehouse_test`. Do not use production credentials or
data. Create the database locally, then run:

```bash
export WAREHOUSE_TEST_DATABASE_URL='postgresql://user:password@127.0.0.1:5432/warehouse_test'
export DATABASE_URL="$WAREHOUSE_TEST_DATABASE_URL"
npm exec -w apps/api -- prisma db migrate --no-advance-ref
npm run db:seed -w apps/api
npm run test:integration
npm run build
npx playwright install chromium
npm run test:e2e
```

Discard the test database when finished. Tests create unique fixtures and use the
existing development seed account; never seed a real deployment. Pull-request
CI provisions a fresh PostgreSQL service and runs the build plus unit,
integration and Chromium browser tests. A failed browser run retains diagnostics
as a GitHub Actions artifact. The Playwright report is also available locally
via `npx playwright show-report`.

## API reference and operations

Login is rate-limited, unsafe browser API requests are origin-checked, and
private responses are not cached. See [security controls](docs/security.md)
for limits, direct API client requirements and remaining limitations.

- `GET /api/docs` — self-hosted Swagger UI for browsing the contract and running GET requests.\n  Sign in via the regular application in the same browser before using protected\n  endpoints; write operations are documented but cannot be executed in the UI.\n  The UI does not use external CDNs or an external validator.\n- `GET /api/openapi.json` — OpenAPI 3.1 contract (import the running API's URL or
  downloaded JSON into Swagger-compatible tools).
- `GET /api/health` — liveness, independent of PostgreSQL.
- `GET /api/ready` — database readiness (HTTP 503 when unavailable).
- HTTP responses carry `X-Request-Id`. JSON logs emit request ID, method, status
  and duration in milliseconds, without request bodies, query strings or cookies.

For deployment, configure the platform to check `/api/ready` and collect stdout
and stderr. Alerting and external dashboards are deployment-level configuration,
not installed by this application.

Architecture decisions: [test strategy](docs/adr/0001-test-strategy.md) and
[API contract and observability](docs/adr/0002-api-contract-and-observability.md).

### Availability monitoring

The [availability workflow](.github/workflows/health-monitor.yml) checks
`https://reservoir.pp.ua/api/health` twice an hour from GitHub Actions, with a
five-second request timeout and up to three attempts. It checks HTTP status and
the JSON health payload, writes a run summary, and creates a single GitHub
incident issue assigned to the repository owner on a persistent failure. It
closes its own incident automatically after recovery. The issue and run history
are visible according to repository visibility; no request bodies or secrets are
included.

After the readiness endpoint is deployed to production, set repository Actions
variable `WAREHOUSE_MONITOR_READINESS` to `true` to check `/api/ready` as well.
Until then, only the existing liveness endpoint is probed. Trigger the workflow
manually from the Actions tab to validate it immediately. GitHub scheduled
workflows are best-effort; for tight uptime SLAs, use a dedicated monitoring
service.

### Concurrent stock movements

Each stock transaction acquires a PostgreSQL `FOR NO KEY UPDATE` row lock before
reading the item's quantity and location. Competing movements of the same item
are serialized; operations on different items need not acquire the same lock.
Integration tests hold a database row lock to force overlapping HTTP requests
and verify receipts, competing dispatches and conflicting transfers.

See [ADR 0003](docs/adr/0003-concurrent-stock-movements.md).
