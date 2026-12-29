# ADR: Make opt-in stock movement retries idempotent

- Status: Accepted
- Date: 2026-12-29

## Context

The per-item lock prevents lost updates but intentionally allows independent
receipts. A client that loses the response after a committed receipt cannot
distinguish that response failure from a failed transaction; submitting the
same intent again without an operation identifier creates a second movement.

## Decision

Accept an optional client-generated UUID v4 operationId, normalized to lowercase,
on the existing stock movement creation endpoint. Use it as the immutable
StockMove primary key for that operation, not a new field or migration. Legacy
callers that omit it retain server-generated IDs and existing behavior.

Under the existing item lock, read any committed movement with that ID before
validating the current stock/location. Return the same movement for exactly the
same performer and normalized movement details. Return a generic 409 for
different details or performer, with no movement payload. If distinct item
transactions race on the same ID, the primary-key violation rolls back the
losing transaction and the committed record is checked outside that transaction.
The replay returns immutable movement facts with the existing current related
label DTOs, not a byte-for-byte historical response snapshot.

The web form retains one operation ID for an unchanged submitted payload during
the lifetime of that open form. A changed payload creates a new operation ID;
success closes the form. This protects an explicit retry after an uncertain
response and concurrent duplicate submission of the same intent within the
same form. It does not persist private drafts or deduplicate a new form opened
after a page reload. For network or unconfirmed server responses, the form shows a localized warning
to retry unchanged or check movement history before starting a new operation.

## Consequences

No migration, dependency, cleanup or change to quantity/transfer rules is
needed. Each keyed attempt adds a primary-key lookup; the existing transaction
and uniqueness constraint enforce a single movement. API contract, integration
and browser regression tests must cover a committed response lost in transit,
matching replay, changed details, actor isolation, concurrent same-item and
different-item operation IDs and unchanged legacy behavior.
