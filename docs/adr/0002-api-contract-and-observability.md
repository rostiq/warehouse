# ADR 0002: Publish API contracts and expose operational signals

- Status: Accepted
- Date: 2026-12-28

## Context

The shared Zod schemas describe request and response payloads, but external
clients have no machine-readable API reference. The API exposes liveness without
checking database availability and emits unstructured server errors.

## Decision

Expose OpenAPI 3.1 at `GET /api/openapi.json`. Derive payload schemas from the
existing shared Zod package and describe endpoint methods, status codes and
session cookie authentication. Cross-field domain rules that JSON Schema cannot
fully express remain documented and enforced by Zod and service code.

Keep `/api/health` as process liveness and add `/api/ready` to check the database.
Emit JSON request-completion logs with a server-generated request ID, method,
status and duration. Include the request ID in the response header and on
unexpected-error logs. Do not log bodies, cookies, passwords, or query strings.

## Consequences

- Swagger-compatible tooling can consume the API contract without an extra
  documentation runtime dependency.
- Logs can be collected by the deployment platform without additional services.
- Readiness reveals whether database-backed traffic can be served; liveness can
  remain successful during a temporary database outage.
- External alert rules, uptime checks and dashboards are separate deployment
  configuration. They are not provisioned by this repository.
