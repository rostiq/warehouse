# ADR 0001: Test the stock movement workflow at three levels

- Status: Accepted
- Date: 2026-12-28

## Context

Warehouse ERP has shared Zod request/response contracts, an Express service layer,
and PostgreSQL-backed inventory. A successful build does not prove that inventory
balances and movement history remain consistent.

## Decision

Use the Node test runner with the existing TypeScript loader for unit and contract
tests. Separate deterministic stock-state calculations from persistence. Test
the live HTTP API and actual PostgreSQL in an integration suite that creates
isolated fixtures, and exercise the browser-to-database path with Playwright
Chromium. Run these checks on pull requests to `main` and `production`.

Integration and browser tests require an explicitly selected, disposable local
database named `warehouse_test`. They must not target production or reuse a live
inventory database. The GitHub Actions PostgreSQL service is recreated for every
job.

## Consequences

- Invalid dispatches, invalid endpoints and invalid requests are tested for both
  rejection and unchanged stock/history.
- Browser automation covers login, an inventory receipt, persistence after
  reload, and logout.
- Test data persists within the disposable database until it is discarded.
- CI gains database and browser dependencies and therefore takes longer.
- These checks cover sequential operations. An injected audit-write database constraint failure verifies that the stock
  update is rolled back. Concurrent updates are now covered by [ADR 0003](0003-concurrent-stock-movements.md);
  partial-transfer semantics still need a dedicated domain decision.
