# ADR 0006: Stock movement history ordering index

The new stock-history endpoint returns 50 rows by default (100 maximum), newest first by created time and ID. A full scan can still be expensive as movement history grows.

The PostgreSQL 18 benchmark in PR #59 used a disposable temporary 60,000-row stock movement table matching the current column widths and individual relation indexes. Ordered IDs matched exactly in every case.

| Row-selection query | Local blocks before | With global B-tree |
| --- | ---: | ---: |
| First page | 1819 | 14 |
| Next page | 1819 | 8 |
| Deep cursor | 1819 | 12 |

The candidate was 4,096,000 bytes. These are synthetic row-selection plan measurements, not observed API latency or production table size.

Add a global B-tree on `StockMove(createdAt, id)` without removing existing indexes. The generated migration must contain only the index creation. CI verifies it is ready and valid and repeats the synthetic equivalence benchmark. Stage is isolated; no production release without owner approval. Ordinary CREATE INDEX blocks writes while building; evaluate production table size and lock impact before separately approving a production migration window. Do not drop or replace existing data or indexes.
