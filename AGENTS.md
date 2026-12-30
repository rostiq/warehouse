# Warehouse ERP — AGENTS.md

Development guide for AI agents working in this repository.

## Project Overview

Warehouse ERP is an Odoo-inspired Warehouse Management System (WMS). It runs as an npm-workspaces monorepo: an Express API, a React SPA dashboard, and a shared Zod contract package.

## Tech Stack

- **Monorepo:** npm workspaces (`apps/*`, `packages/*`), Node.js >= 22
- **Frontend (`apps/web`):** React 19, TypeScript (strict), Vite 8, Tailwind CSS 4, shadcn/ui (`@base-ui/react`), TanStack Query 5, lucide-react
- **Backend (`apps/api`):** Express 5, TypeScript, Prisma 8 (`src/prisma/contract.prisma`), PostgreSQL (`pg`)
- **Shared (`packages/shared`):** Zod 4 schemas and `z.infer` types
- **Deployment:** Stage on Render Free + Neon Free (Frankfurt), `https://stage.reservoir.pp.ua`; production on Northflank (`europe-west`), `https://reservoir.pp.ua`.

## Project Structure

```
warehouse/
├── apps/
│   ├── api/
│   │   ├── src/
│   │   │   ├── routes/        # Thin Express route handlers
│   │   │   ├── services/      # Business logic / domain modules
│   │   │   ├── middleware/    # Auth, Zod validation
│   │   │   ├── prisma/        # contract.prisma, db client, seed
│   │   │   ├── lib/           # crypto and helpers
│   │   │   ├── app.ts
│   │   │   └── index.ts
│   │   └── prisma.config.ts
│   └── web/
│       ├── src/
│       │   ├── app/           # App.tsx, providers
│       │   ├── pages/         # Login and warehouse screens
│       │   ├── layouts/       # Page shells and navigation
│       │   ├── features/      # auth, items, locations, stock-moves
│       │   ├── components/    # Reusable UI primitives
│       │   ├── queries/       # TanStack Query hooks and keys
│       │   ├── services/      # API call functions
│       │   ├── lib/           # api-client, hierarchy, utils
│       │   ├── styles/        # Global CSS
│       │   └── main.tsx
│       ├── server.mjs         # Production static server and request routing
│       ├── server-proxy.mjs   # Same-origin API proxy and header filtering
│       └── server.constants.mjs # Web server limits and static types
├── packages/
│   └── shared/src/index.ts    # Shared Zod schemas, types, constants
├── Procfile
└── package.json
```

## Architecture & Code Organization

- **Scalability & Extensibility**: Keep business/domain logic isolated from UI components and transport/API layers. Design services, hooks, and shared contracts (`@warehouse/shared`) so new features can be added without modifying unrelated modules or creating tight coupling.
- **Maintainability**: Keep functions, React components, and route handlers small with a single clear responsibility, explicit TypeScript types/interfaces, and predictable data/state flow. Respect workspace boundaries between `packages/shared`, `apps/api`, and `apps/web`.
- **File Organization & Navigation**: Group files by feature/domain or clear architectural role rather than dumping unrelated code into catch-all folders. Use consistent, descriptive naming for files, components, routes, schemas, and utilities, and keep entry points concise so both humans and agents can locate logic quickly.
- **Change Guidelines**: Follow existing repository conventions, avoid duplicating logic across workspaces (move shared types/schemas/helpers into `@warehouse/shared` when reused), keep changes scoped to the task, and update `AGENTS.md` whenever new directory conventions or architectural patterns are introduced.

## Commands

```bash
npm install                          # Install and link workspaces
npm run build                        # Build shared -> api -> web
npm run dev -w apps/api              # API on http://localhost:3001
npm run dev -w apps/web              # Vite dev server
npm run typecheck -w apps/web        # tsc --noEmit for web
npm run typecheck -w apps/api        # tsc --noEmit for api
npm run db:seed -w apps/api          # Seed test data
npm exec -w apps/api -- prisma db migrate   # Apply DB migrations
```

CI must pass the runtime dependency audit (`npm audit --omit=dev --audit-level=high`) in addition to lint, build and tests. Keep the required CI job name stable because GitHub enforces it on `main` and `production`.

Before finishing any change, run the smallest check that covers it: `npm run build` for cross-package edits, or the typecheck/build of the one workspace you touched.

## Environment Setup

`apps/api/.env` (see `apps/api/.env.example`, never commit real values):

```env
DATABASE_URL="postgresql://user:password@localhost:5432/warehouse?sslmode=require"
SESSION_SECRET="replace-with-long-random-secret"
CORS_ORIGIN="http://localhost:5173"
```

- Auth uses an `httpOnly` session cookie signed with HMAC-SHA256 (`SESSION_SECRET`). Passwords use `scrypt`.
- The web dev server proxies `/api` to the API. In production `apps/web/server.mjs` serves `dist/`, does SPA fallback, and proxies `/api/*` to `API_ORIGIN`, so the cookie is first-party.

## Development Guidelines

### Monorepo boundaries

- `packages/shared` owns request payloads, query filters, and response shapes as Zod schemas with inferred types. Do not duplicate a data shape in another package.
- `apps/api` must not import web code; `apps/web` must not import API code.
- Do not invent APIs, env variables, or database fields. Ask or state assumptions clearly.

### TypeScript discipline

- Strict mode everywhere. Avoid `any`; use `unknown` and narrow explicitly (`typeof`, `in`, type guards). No non-null assertions (`!`).
- Use `interface` for extensible object/component contracts and `type` for unions, intersections, mapped types, and `z.infer`.
- Use discriminated unions for mutually exclusive states instead of loosely related booleans.
- Prefer readable code over clever tricks or premature abstractions.
- Do not leave explanatory comments in code. Make the code clear through names and structure. Explain non-obvious TypeScript patterns or architectural decisions in the PR description or chat instead.
- Extract constants to a separate file instead of hard-coding values inside components or modules.

### Backend rules (`apps/api`)

- Keep route handlers thin: validate inputs and query params with shared Zod schemas (via `middleware/validate.ts`) before business logic.
- Put business logic in `services/` modules.
- Map Prisma models/queries to explicit DTOs; do not leak raw database records across the API boundary.
- Use shared response schemas from `@warehouse/shared` with `z.infer`.

### Frontend rules (`apps/web`)

- Functional components with explicit prop interfaces. Use PascalCase; file name matches the component.
- Reuse existing components before creating new ones. Build reusable components instead of copy-pasting similar markup.
- **Declarative Configs Outside JSX** — Define structured configurations such as table columns, form schemas, filters, actions, navigation items, and chart series outside JSX props. Use module-level constants for static values and dedicated builders or memoized variables for dynamic values. Keep dependencies stable so unrelated renders reuse the configuration.
- **Extract Large Functions & Constants to Sibling Files** — Move large helpers, complex configuration, formatting logic, and non-trivial builders into sibling modules such as `constants.ts`, `utils.ts`, or `item-columns.tsx`. Keep component files focused on rendering and interaction. Share helpers across siblings when reused.
- Put shared constants in `apps/web/src/lib/constants.ts` (or next to the feature if used in one place only).
- Keep components free of raw fetch and database logic. Local UI state stays in components; server state lives in `queries/` and `services/`.
- Import shadcn primitives from `@/components/ui/*` throughout the app, including in `components/common/`. For example, `FormDialog` imports `DialogContent` from `@/components/ui/dialog`.
- If a primitive is missing, use the shadcn CLI with the `base-nova` preset in `apps/web/components.json` to add it under `apps/web/src/components/ui/`. This preset uses Base UI internally. Only files in that directory may import or re-export `@base-ui/react` or its subpaths.
- Use only Tailwind CSS and shadcn/ui primitives for styling. Do not add other UI or CSS libraries, custom CSS files, or inline style overrides.
- Use TanStack Query with structured, consistent keys. Always handle pending, error, and empty states.
- Extract complex state or reusable logic into custom hooks as components grow.
- Keep Ukrainian (default) and English UI copy in `apps/web/src/i18n/`. Use `useLanguage()` for translated labels and keep domain values unchanged.

### Frontend navigation (`apps/web/src`)

- Keep startup and providers in `app/`. Compose features in `pages/<screen>/<Name>Page.tsx`. Keep page structure and navigation in `layouts/<layout>/`.
- Keep `MainLayout` mounted in the authenticated branch of `App`. Switch pages inside its children so `MainHeader` retains state across navigation.
- Start with the owning domain under `features/<domain>/`. For example, `items/components/ItemsPanel.tsx` opens `items/modals/CreateItemModal.tsx`. Add folders only when used.
- Export only cross-module entry points from each feature's `index.ts`. Import from `@/features/items` outside the feature and use relative paths inside it to avoid circular imports.
- Keep `components/ui/` for shadcn primitives and `components/common/` for reusable UI independent of features and pages.
- Use `Table` from `@/components/common/Table` for data tables. Supply stable column IDs and a `getRowKey` callback. Type column definitions with `TableColumn<Row>`.

### Shared contracts (`packages/shared`)

- Define schemas with Zod; export `z.infer<typeof Schema>` types next to them.
- Be explicit about optional and nullable fields and validation limits.

## Code Quality and Engineering Principles

### Single Source of Truth (SSOT)
- Define reusable domain values, configuration constants, statuses, roles, and supported options in a single authoritative location.
- Derive TypeScript types from constant definitions whenever possible.
- Reuse existing constants instead of duplicating literal values.
- Keep shared frontend and backend domain definitions in the shared package.

### Don't Repeat Yourself (DRY)
- Avoid duplicating business logic, validation rules, and configuration values.
- Extract reusable logic into appropriately scoped functions, hooks, or modules.
- Do not introduce abstractions solely to eliminate incidental duplication.

### Type Safety
- Prefer `as const`, union types, and type guards over loosely typed strings.
- Derive types from existing definitions rather than maintaining parallel declarations.
- Validate external data at application boundaries.
- Avoid unnecessary type assertions and `any`.

### No Magic Values
- Extract meaningful repeated strings and numbers into descriptive constants.
- Centralize default values, limits, timeouts, storage keys, and configuration parameters.
- Use semantic design tokens instead of hardcoded colors in UI components.
- Keep obvious, local, and context-independent literals inline when extraction provides no meaningful benefit.

### KISS and YAGNI
- Prefer simple, readable, and maintainable solutions.
- Avoid premature abstraction and unnecessary dependencies.
- Do not implement functionality without a current requirement.
- Balance consistency and reusability against implementation complexity.

### Refactoring Policy
- Before introducing new constants, types, or utilities, check whether equivalent definitions already exist.
- Improve duplicated logic when modifying related code.
- Avoid unrelated refactoring within feature or bug-fix pull requests.
- Preserve existing behavior unless a behavioral change is explicitly required.
- Cover refactored logic with appropriate automated tests.

### Definition of Done
Before submitting a pull request, verify that:
- Domain values have a single source of truth.
- No unnecessary duplication or magic values have been introduced.
- Type safety is preserved.
- Existing architectural boundaries are respected.
- The implementation is not unnecessarily complex.
- All required lint, build, and automated tests pass.

## Testing

Run `npm test` for shared schema and API unit/contract tests. API tests live in
`apps/api/test/unit` and `apps/api/test/integration`; shared contract tests live in
`packages/shared/test`. Browser tests live in root `e2e/` with the Playwright
configuration at the repository root. Integration and E2E tests require the
disposable local `warehouse_test` database, as described in README.md. Never
point these suites at a real inventory database or production account. Keep
architecture decisions in `docs/adr/`. Run `npm run lint -w apps/web -- --max-warnings=0`
for frontend changes. Root TypeScript 6 is pinned for ESLint compatibility; API
and shared retain TypeScript 7 in their own workspaces. Health monitor scripts
and tests live in `scripts/` and `scripts/test/`. Standalone web proxy contract
tests also live in `scripts/test/` and use isolated local HTTP fixtures.

## Performance

- Do not add memoization (`memo`, `useMemo`, `useCallback`) or code splitting by default. Reserve memoization for stable structured configurations and measured performance problems. Use code splitting only for measured problems.
- Keep Vite chunks reasonable; the build warns above 500 kB.

## Git Strategy and Deployment

Stage deploys automatically from `main` on Render after CI checks pass. Production deploys only from `production` on Northflank. Work in `feat/*` or `fix/*` and open a PR to `main`.

Release flow:

1. After successful CI and user approval, squash-merge feature/fix PRs into `main`.
2. Verify main CI, the Render Stage deployment, and `/api/ready` at `https://stage.reservoir.pp.ua`. See `docs/stage.md` for configuration and verification.
3. With separate user approval, open a release PR `main` -> `production` and merge using a merge commit.
4. Northflank deploys the new commit of `production` on both services (`warehouse`, `warehouse-web`) as combined services; CI+CD runs the root `npm run build`.
5. Rollback: revert the relevant commit through a PR, or with user approval deploy a previous commit in the corresponding hosting panel.

Rules:
- Never commit directly to `main` or `production`; always use a PR.
- Stage uses its own Neon `warehouse_stage` database, credentials, and session secret. Never copy production data or secrets to Stage. Shared demo access is Stage-only.
- Stage approval does not authorize a production release.
- Do not push, deploy, or change external services without the user's permission.
- Env: `API_ORIGIN` on `warehouse-web`; `DATABASE_URL`, `SESSION_SECRET`, `CORS_ORIGIN` on `warehouse`.
- Domain `reservoir.pp.ua` is managed in Cloudflare (DNS only, not proxied) and routed through the `http` (8080) port of `warehouse-web`.

## Common Issues

- **401 on production API:** check that `warehouse-web` proxies `/api` to `API_ORIGIN` and the cookie domain matches the front domain.
- **Domain not opening for one user:** stale DNS cache after a Northflank LB change; flush DNS or wait for TTL expiry.
- **Type errors across packages:** rebuild `@warehouse/shared` first, then run `npm run build`.
- **Prisma contract errors:** run `npm exec -w apps/api -- prisma contract emit` before building the API.

## Post-Task GitHub PR

After completing any task:
1. Ensure all changes are cleanly scoped, linted, and pass relevant type checks/builds/tests.
2. Create a new feature branch (if currently on `main`/`master`), commit the changes with a clear, descriptive commit message, and push the branch to GitHub.
3. Open a Pull Request on GitHub (e.g., using `gh pr create`) with a concise summary of the changes and how they were verified.
4. Return the Pull Request link in the final response.
