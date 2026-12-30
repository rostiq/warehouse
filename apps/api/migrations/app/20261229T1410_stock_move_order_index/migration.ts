#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/988263efc4b8dfd1ad59eab91b694aa8d1b4fecc858fb0a5ffbafdee917553b4/contract';
import startContract from '../../snapshots/988263efc4b8dfd1ad59eab91b694aa8d1b4fecc858fb0a5ffbafdee917553b4/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/99a5357c9882eb1dc44120f5769697ba23bcb9776d94d8f37e3d9dcddc202fa4/contract';
import endContract from '../../snapshots/99a5357c9882eb1dc44120f5769697ba23bcb9776d94d8f37e3d9dcddc202fa4/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createIndex({
        schema: 'public',
        table: 'StockMove',
        index: 'StockMove_created_id_idx_3855cff1',
        columns: ['createdAt', 'id'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
