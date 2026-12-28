# ADR 0004: Enforce single-location inventory semantics

- Status: Accepted
- Date: 2026-12-28

## Context

Each item stores one location and one aggregate quantity. A partial transfer
previously changed the location of the entire balance while recording only the
requested quantity. A receipt into another location also relocated any existing
balance without a corresponding transfer.

## Decision

A transfer must move the entire positive balance. A receipt for a nonempty item
must use its current location. An empty item may receive stock at a different
location. Dispatch may still remove part or all of the balance.

The backend validates these constraints using the item state under the row lock
defined in ADR 0003, before changing inventory or inserting a movement. Rejected
operations return HTTP 400 and leave inventory and history unchanged. The UI
shows the transfer quantity as read-only and limits receipt destinations while
stock remains.

## Consequences

- Inventory location and movement quantity stay consistent without a migration.
- Partial transfers and simultaneous inventory of the same item across locations
  are not supported by the current model. A separate inventory-balance design
  is required to support them.
- Existing history is not rewritten.
