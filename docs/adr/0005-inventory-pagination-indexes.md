# ADR 0005: Inventory pagination indexes

## Context

The inventory hierarchy loads root and child levels independently. The parent
picker also pages all eligible item labels and can filter by SKU or name.
These operations use descending creation time and ID as a stable cursor.
Filtered legacy inventory lists retain their existing behavior.

## Decision

Keep the existing indexes and add a global B-tree on `(createdAt, id)` for
parent option pages. The composite child and partial root indexes remain useful
for their more selective hierarchy queries.

A PostgreSQL 18 test of 60,000 synthetic rows measured these local block counts
for parent options (the results describe row-selection plans, not API latency):

| Query | Existing indexes | Global B-tree |
| --- | ---: | ---: |
| First page | 888 | 5 |
| Next page | 888 | 7 |
| Common substring | 888 | 7 |
| Rare substring | 888 | 888 |
| Deep cursor | 888 | 973 |

The candidate took approximately 4.1 MB on this synthetic table. Ordered IDs
were identical. The deep cursor still needs an efficient seek predicate; the
index is not a solution to every query. A separate trigram benchmark improved
rare substring searches but not all common or short searches, so neither
the extension nor trigram indexes are part of this migration.

## Release considerations

The generated migration adds only the global B-tree; no existing indexes,
constraints or data are removed. CI verifies the migration and regression
tests on an isolated database. Stage deployment is independent of production.
Before a production release, evaluate index-build locking and the current
table size; separately approve the deployment and migration plan.
