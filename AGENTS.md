---
description: Backend route validation, service layer, and Prisma conventions
globs:
  - "apps/api/**/*.ts"
  - "apps/server/**/*.ts"
alwaysApply: false
---

# Backend API & Prisma Rules

- Keep route handlers thin: validate incoming requests and query params with shared Zod schemas before running business logic or database queries.
- Delegate business logic to service/domain modules rather than putting heavy logic directly inside route handlers.
- Map Prisma models/queries to explicit DTOs or response shapes instead of leaking raw database internals across boundaries.---
description: Strict TypeScript discipline, monorepo boundaries, and clear explanations for learning
alwaysApply: true
---

# Core Engineering & TypeScript Rules

- Keep clean monorepo separation between `apps/web` (frontend), `apps/api` or `apps/server` (backend), and `packages/shared` (shared Zod schemas, inferred types, constants). Do not duplicate data shapes across packages when they belong in `packages/shared`.
- Always work under strict TypeScript (`"strict": true`). Avoid `any` unless there is a clear, unavoidable boundary with a brief comment explaining why; prefer `unknown` and explicit narrowing.
- Use `interface` for extensible object/component contracts and `type` for unions, intersections, mapped types, and `z.infer<typeof ...>`.
- Use discriminated unions for mutually exclusive states (request states, UI modes, filter variants) instead of loosely coupled boolean flags.
- Narrow nullable or union values explicitly (`typeof`, `in`, type guards) rather than relying on non-null assertions (`!`).
- Prefer clear, readable code over clever tricks or premature abstractions.
- When introducing non-obvious TypeScript patterns (generics, utility types, discriminated unions, Zod refinements) or architectural decisions, briefly explain *why* that choice makes sense so I can learn and maintain it confidently.
- Do not silently invent APIs, env variables, or database fields—ask or state assumptions clearly when something is unspecified.---
description: React, Vite, Tailwind CSS, shadcn/ui, and TanStack Query rules for the dashboard
globs:
  - "apps/web/src/**/*.tsx"
  - "apps/web/src/**/*.ts"
alwaysApply: false
---

# Frontend Dashboard Rules

- Use functional components with explicit, clean prop types.
- Keep UI components decoupled from raw API fetching and database details: presentation and local UI state live in components/widgets, while server data hooks live in dedicated query/service modules.
- Build UI primitives and layout blocks with Tailwind CSS and `shadcn/ui`; avoid ad-hoc inline style overrides when Tailwind utilities fit.
- Use TanStack Query for server state: keep query keys structured and consistent, and explicitly handle loading/pending, error, and empty states on dashboard views.
- Extract complex state or reusable logic into custom hooks as components grow.---
description: Schema-first Zod validation and shared TypeScript types across monorepo
globs:
  - "packages/shared/**/*.ts"
alwaysApply: false
---

# Shared Zod Contracts

- Define request payloads, query filters, and API response schemas with Zod in `packages/shared`.
- Export inferred TypeScript types via `z.infer<typeof Schema>` alongside the schema.
- Keep schemas reusable and explicit about optional/nullable fields and validation constraints.