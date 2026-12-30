#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/f235d7ece4599a04850510550d57d34ef249f5343258f50267729207da9dd893/contract';
import endContract from '../../snapshots/f235d7ece4599a04850510550d57d34ef249f5343258f50267729207da9dd893/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/f78df5a1e768fc16aa8b98b16421236b1b598958ac483cf2d65a37f099941cb5/contract';
import startContract from '../../snapshots/f78df5a1e768fc16aa8b98b16421236b1b598958ac483cf2d65a37f099941cb5/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createIndex({
        schema: 'public',
        table: 'Item',
        index: 'Item_parent_created_id_idx_ea3afba5',
        columns: ['parentItemId', 'createdAt', 'id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Item',
        index: 'Item_root_created_id_idx_18522f49',
        columns: ['createdAt', 'id'],
        extras: { where: sql`"parentItemId" IS NULL` },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
