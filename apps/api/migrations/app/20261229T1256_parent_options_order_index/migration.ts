#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/988263efc4b8dfd1ad59eab91b694aa8d1b4fecc858fb0a5ffbafdee917553b4/contract';
import endContract from '../../snapshots/988263efc4b8dfd1ad59eab91b694aa8d1b4fecc858fb0a5ffbafdee917553b4/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/f235d7ece4599a04850510550d57d34ef249f5343258f50267729207da9dd893/contract';
import startContract from '../../snapshots/f235d7ece4599a04850510550d57d34ef249f5343258f50267729207da9dd893/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createIndex({
        schema: 'public',
        table: 'Item',
        index: 'Item_created_id_idx_3855cff1',
        columns: ['createdAt', 'id'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
