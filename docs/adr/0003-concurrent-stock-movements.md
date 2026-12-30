# ADR 0003: Serialize competing stock movements per item

- Status: Accepted
- Date: 2026-12-28

## Context

Stock moves read the current quantity and then update it inside a transaction.
Atomicity alone does not prevent lost updates: concurrent receipts of seven and
five units against a zero balance reproduced an incorrect final balance of five,
despite both requests reporting success. Competing dispatches can also both
validate against stale stock.

## Decision

At the start of the stock movement transaction, read the item using PostgreSQL
`FOR NO KEY UPDATE`. Use explicit `ReadCommitted` isolation so a waiting
transaction reads the latest committed version of the item after the lock is
released. Keep validation, quantity/location changes and the immutable movement
record in the same transaction.

A no-key-update lock is sufficient for updates that do not modify the item's
primary key and does not unnecessarily block foreign-key key-share checks.
The lock scope is one item rather than the entire inventory table.

Integration tests use a separate PostgreSQL connection to hold the item lock,
then wait until both real HTTP transactions are blocked before releasing it.
They assert two receipts are additive, two insufficient combined dispatches
cannot both succeed, and two moves from the same source to different locations
cannot both succeed. Each scenario verifies persisted balances and audit history.

## Consequences

- Stock-level checks run against the latest committed item state.
- Requests contending for the same item wait for the existing transaction to
  finish; there is no guarantee of strict ordering between clients.
- The existing inventory model stores a single location per item. Partial
  transfer semantics are unchanged and require a separate domain-model decision.
- This corrects the concurrency gap recorded in ADR 0001.
