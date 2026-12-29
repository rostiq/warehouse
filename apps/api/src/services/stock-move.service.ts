import type {
  CreateStockMoveInput,
  ItemSummaryDto,
  LocationSummaryDto,
  StockMoveWithRelationsDto,
  StockMovesPageQueryInput,
  StockMovesPageResponse,
  UserSummaryDto,
} from '@warehouse/shared';
import type { Scalars } from '@prisma/orm-postgres/family-contract/types';
import type { Models } from '../prisma/contract.d.js';
import { db } from '../prisma/db.js';
import { toLocationSummaryDto } from './location-summary.js';
import { toCreatedAtCursor } from './created-at-cursor.js';
import { calculateStockTransition, type StockTransitionFailureReason } from './stock-move-quantity.js';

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
        | 'source_location_mismatch'
        | 'user_not_found'
        | StockTransitionFailureReason;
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
      ? toLocationSummaryDto(row.fromLocation)
      : null,
    toLocation: row.toLocation
      ? toLocationSummaryDto(row.toLocation)
      : null,
    performedBy: {
      id: row.performedBy.id,
      name: row.performedBy.name,
      email: row.performedBy.email,
      role: row.performedBy.role,
    },
  };
}

function stockMoveWithRelationsQuery() {
  return db.orm.public.StockMove.include('item', (item) =>
    item.select('id', 'sku', 'name', 'unit'),
  )
    .include('fromLocation', (loc) => loc.select('id', 'code', 'name', 'type'))
    .include('toLocation', (loc) => loc.select('id', 'code', 'name', 'type'))
    .include('performedBy', (user) =>
      user.select('id', 'name', 'email', 'role'),
    )
    .orderBy([(move) => move.createdAt.desc(), (move) => move.id.desc()]);
}

export async function listStockMoves(): Promise<StockMoveWithRelationsDto[]> {
  const moves = await stockMoveWithRelationsQuery().all();
  return moves.map(toStockMoveWithRelationsDto);
}

export async function listStockMovesPage({ limit, afterCreatedAt, afterId }: StockMovesPageQueryInput): Promise<StockMovesPageResponse> {
  const query = stockMoveWithRelationsQuery();
  const cursor = toCreatedAtCursor({ afterCreatedAt, afterId });
  const page = cursor
    ? query.where((move) => move.createdAt.lte(cursor.createdAt)).cursor(cursor)
    : query;
  const rows = await page.limit(limit + 1).all();
  const stockMoves = rows.slice(0, limit).map(toStockMoveWithRelationsDto);
  const last = stockMoves.at(-1);
  return {
    stockMoves,
    nextCursor: rows.length > limit && last ? { createdAt: last.createdAt, id: last.id } : null,
  };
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
      .forNoKeyUpdate()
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

    const transition = calculateStockTransition(item, input);
    if (!transition.ok) {
      return transition;
    }

    await tx.orm.public.Item.where({ id: item.id }).update({
      quantity: transition.quantity,
      locationId: transition.locationId,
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
  }, { isolationLevel: 'ReadCommitted' });
}
