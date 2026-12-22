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

Production deploys only from the `production` branch. Merging into `main` does not deploy.

1. Work in `feat/*` or `fix/*` and open a PR to `main`.
2. Merge the PR into `main` (checked, not deployed).
3. Release: open a PR `main` -> `production` and merge it. Northflank deploys both services.
4. Rollback: revert the commit in `production`, or deploy a previous commit in the Northflank panel.
