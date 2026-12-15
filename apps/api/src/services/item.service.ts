import type {
  CreateItemInput,
  ItemsQueryInput,
  ItemWithRelationsDto,
  LocationSummaryDto,
} from '@warehouse/shared';
import type { Scalars } from '@prisma/orm-postgres/family-contract/types';
import { and, or } from '@prisma/orm-postgres/orm-client';
import type { Models } from '../prisma/contract.d.js';
import { db } from '../prisma/db.js';

type ItemWithRelationsRow = Scalars<Models.public_Item> & {
  location: LocationSummaryDto | null;
  parentItem: { id: string; sku: string; name: string } | null;
};

export type CreateItemResult =
  | { ok: true; item: ItemWithRelationsDto }
  | {
      ok: false;
      reason:
        | 'sku_taken'
        | 'location_not_found'
        | 'parent_item_not_found'
        | 'cyclic_parent';
    };

const MAX_ITEM_HIERARCHY_DEPTH = 64;

export function toItemWithRelationsDto(
  row: ItemWithRelationsRow,
): ItemWithRelationsDto {
  if (!row.location) {
    throw new Error(`Invariant violation: item ${row.id} is missing location`);
  }

  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    unit: row.unit,
    quantity: row.quantity,
    locationId: row.locationId,
    parentItemId: row.parentItemId,
    createdById: row.createdById,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    location: {
      id: row.location.id,
      code: row.location.code,
      name: row.location.name,
      type: row.location.type,
    },
    parentItem: row.parentItem
      ? {
          id: row.parentItem.id,
          sku: row.parentItem.sku,
          name: row.parentItem.name,
        }
      : null,
  };
}

/**
 * Walks the `parentItemId` chain upward to ensure there is no self-reference or cycle.
 */
async function hasParentItemCycle(
  parentItemId: string,
  targetItemId?: string,
): Promise<boolean> {
  if (targetItemId !== undefined && parentItemId === targetItemId) {
    return true;
  }

  const visited = new Set<string>();
  let cursorId: string | null = parentItemId;

  for (let depth = 0; depth < MAX_ITEM_HIERARCHY_DEPTH; depth += 1) {
    if (cursorId === null) {
      return false;
    }

    if (
      visited.has(cursorId) ||
      (targetItemId !== undefined && cursorId === targetItemId)
    ) {
      return true;
    }

    visited.add(cursorId);

    const lookupId: string = cursorId;
    const ancestor: { id: string; parentItemId: string | null } | null =
      await db.orm.public.Item.select('id', 'parentItemId')
        .where({ id: lookupId })
        .first();

    if (!ancestor) {
      return false;
    }

    cursorId = ancestor.parentItemId;
  }

  // Exceeding max depth guards against runaway/corrupted hierarchies.
  return true;
}

export async function listItems(
  filters: ItemsQueryInput,
): Promise<ItemWithRelationsDto[]> {
  const baseQuery = db.orm.public.Item.include('location', (loc) =>
    loc.select('id', 'code', 'name', 'type'),
  ).include('parentItem', (parent) => parent.select('id', 'sku', 'name'));

  const { locationId, search } = filters;
  const searchPattern = search !== undefined ? `%${search}%` : undefined;

  const filteredQuery =
    locationId !== undefined && searchPattern !== undefined
      ? baseQuery.where((item) =>
          and(
            item.locationId.eq(locationId),
            or(item.sku.like(searchPattern), item.name.like(searchPattern)),
          ),
        )
      : locationId !== undefined
        ? baseQuery.where({ locationId })
        : searchPattern !== undefined
          ? baseQuery.where((item) =>
              or(item.sku.like(searchPattern), item.name.like(searchPattern)),
            )
          : baseQuery;

  const items = await filteredQuery
    .orderBy((item) => item.createdAt.desc())
    .all();

  return items.map(toItemWithRelationsDto);
}

export async function createItem(
  input: CreateItemInput,
  createdById: string,
): Promise<CreateItemResult> {
  const existingBySku = await db.orm.public.Item.select('id')
    .where({ sku: input.sku })
    .first();

  if (existingBySku) {
    return { ok: false, reason: 'sku_taken' };
  }

  const location = await db.orm.public.Location.select('id', 'code', 'name', 'type')
    .where({ id: input.locationId })
    .first();

  if (!location) {
    return { ok: false, reason: 'location_not_found' };
  }

  const parentItemId = input.parentItemId ?? null;
  let parentItemSummary: { id: string; sku: string; name: string } | null =
    null;

  if (parentItemId !== null) {
    const parent = await db.orm.public.Item.select('id', 'sku', 'name')
      .where({ id: parentItemId })
      .first();

    if (!parent) {
      return { ok: false, reason: 'parent_item_not_found' };
    }

    const cyclic = await hasParentItemCycle(parentItemId);
    if (cyclic) {
      return { ok: false, reason: 'cyclic_parent' };
    }

    parentItemSummary = parent;
  }

  const created = await db.orm.public.Item.create({
    sku: input.sku,
    name: input.name,
    unit: input.unit,
    quantity: input.quantity,
    locationId: input.locationId,
    parentItemId,
    createdById,
  });

  return {
    ok: true,
    item: toItemWithRelationsDto({
      ...created,
      location,
      parentItem: parentItemSummary,
    }),
  };
}
