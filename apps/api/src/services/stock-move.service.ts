import type {
  CreateStockMoveInput,
  ItemSummaryDto,
  LocationSummaryDto,
  StockMoveWithRelationsDto,
  UserSummaryDto,
} from '@warehouse/shared';
import type { Scalars } from '@prisma/orm-postgres/family-contract/types';
import type { Models } from '../prisma/contract.d.js';
import { db } from '../prisma/db.js';

type StockMoveWithRelationsRow = Scalars<Models.public_StockMove> & {
  item: ItemSummaryDto | null;
  fromLocation: LocationSummaryDto | null;
  toLocation: LocationSummaryDto | null;
  performedBy: UserSummaryDto | null;
};

export type CreateStockMoveResult =
  | {
      ok: true;
      stockMove: StockMoveWithRelationsDto;
    }
  | {
      ok: false;
      reason:
        | 'item_not_found'
        | 'from_location_not_found'
        | 'to_location_not_found'
        | 'source_location_mismatch'
        | 'insufficient_stock'
        | 'user_not_found';
    };

export function toStockMoveWithRelationsDto(
  row: StockMoveWithRelationsRow,
): StockMoveWithRelationsDto {
  if (!row.item || !row.performedBy) {
    throw new Error(
      `Invariant violation: stock move ${row.id} is missing required relations`,
    );
  }

  return {
    id: row.id,
    itemId: row.itemId,
    fromLocationId: row.fromLocationId,
    toLocationId: row.toLocationId,
    quantity: row.quantity,
    note: row.note,
    performedById: row.performedById,
    createdAt: row.createdAt.toISOString(),
    item: {
      id: row.item.id,
      sku: row.item.sku,
      name: row.item.name,
      unit: row.item.unit,
    },
    fromLocation: row.fromLocation
      ? {
          id: row.fromLocation.id,
          code: row.fromLocation.code,
          name: row.fromLocation.name,
          type: row.fromLocation.type,
        }
      : null,
    toLocation: row.toLocation
      ? {
          id: row.toLocation.id,
          code: row.toLocation.code,
          name: row.toLocation.name,
          type: row.toLocation.type,
        }
      : null,
    performedBy: {
      id: row.performedBy.id,
      name: row.performedBy.name,
      email: row.performedBy.email,
      role: row.performedBy.role,
    },
  };
}

export async function listStockMoves(): Promise<StockMoveWithRelationsDto[]> {
  const moves = await db.orm.public.StockMove.include('item', (item) =>
    item.select('id', 'sku', 'name', 'unit'),
  )
    .include('fromLocation', (loc) => loc.select('id', 'code', 'name', 'type'))
    .include('toLocation', (loc) => loc.select('id', 'code', 'name', 'type'))
    .include('performedBy', (user) =>
      user.select('id', 'name', 'email', 'role'),
    )
    .orderBy((move) => move.createdAt.desc())
    .all();

  return moves.map(toStockMoveWithRelationsDto);
}

export async function createStockMove(
  input: CreateStockMoveInput,
  performedById: string,
): Promise<CreateStockMoveResult> {
  const fromLocationId = input.fromLocationId ?? null;
  const toLocationId = input.toLocationId ?? null;

  return db.transaction(async (tx): Promise<CreateStockMoveResult> => {
    const item = await tx.orm.public.Item.select(
      'id',
      'sku',
      'name',
      'unit',
      'quantity',
      'locationId',
    )
      .where({ id: input.itemId })
      .first();

    if (!item) {
      return { ok: false, reason: 'item_not_found' };
    }

    let fromLocation: LocationSummaryDto | null = null;
    if (fromLocationId !== null) {
      const foundFrom = await tx.orm.public.Location.select(
        'id',
        'code',
        'name',
        'type',
      )
        .where({ id: fromLocationId })
        .first();

      if (!foundFrom) {
        return { ok: false, reason: 'from_location_not_found' };
      }

      if (item.locationId !== fromLocationId) {
        return { ok: false, reason: 'source_location_mismatch' };
      }

      fromLocation = foundFrom;
    }

    let toLocation: LocationSummaryDto | null = null;
    if (toLocationId !== null) {
      const foundTo = await tx.orm.public.Location.select(
        'id',
        'code',
        'name',
        'type',
      )
        .where({ id: toLocationId })
        .first();

      if (!foundTo) {
        return { ok: false, reason: 'to_location_not_found' };
      }

      toLocation = foundTo;
    }

    const performer = await tx.orm.public.User.select('id', 'name', 'email', 'role')
      .where({ id: performedById })
      .first();

    if (!performer) {
      return { ok: false, reason: 'user_not_found' };
    }

    let nextQuantity: number;
    let nextLocationId: string;

    if (fromLocationId === null && toLocationId !== null) {
      // Inbound receipt: increases quantity and places the item at `toLocationId`.
      nextQuantity = item.quantity + input.quantity;
      nextLocationId = toLocationId;
    } else if (fromLocationId !== null && toLocationId === null) {
      // Outbound dispatch: subtracts quantity and forbids negative stock.
      nextQuantity = item.quantity - input.quantity;
      if (nextQuantity < 0) {
        return { ok: false, reason: 'insufficient_stock' };
      }
      nextLocationId = item.locationId;
    } else if (fromLocationId !== null && toLocationId !== null) {
      // Internal transfer: ensures enough stock exists, then relocates to `toLocationId`.
      if (item.quantity - input.quantity < 0) {
        return { ok: false, reason: 'insufficient_stock' };
      }
      nextQuantity = item.quantity;
      nextLocationId = toLocationId;
    } else {
      // Should be unreachable due to `CreateStockMoveSchema` refinement.
      return { ok: false, reason: 'to_location_not_found' };
    }

    await tx.orm.public.Item.where({ id: item.id }).update({
      quantity: nextQuantity,
      locationId: nextLocationId,
    });

    const createdMove = await tx.orm.public.StockMove.create({
      itemId: item.id,
      fromLocationId,
      toLocationId,
      quantity: input.quantity,
      note: input.note ?? null,
      performedById,
    });

    return {
      ok: true,
      stockMove: toStockMoveWithRelationsDto({
        ...createdMove,
        item: {
          id: item.id,
          sku: item.sku,
          name: item.name,
          unit: item.unit,
        },
        fromLocation,
        toLocation,
        performedBy: performer,
      }),
    };
  });
}
