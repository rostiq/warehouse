import type {
  CreateItemInput,
  ItemsQueryInput,
  ItemWithRelationsDto,
  ItemLevelQueryInput,
  ItemLevelResponse,
  LocationSummaryDto,
  ItemParentSummaryDto,
  ItemParentOptionsPageQueryInput,
  ItemParentOptionsPageResponse,
  ItemMoveOptionDto,
  ItemMoveOptionsPageQueryInput,
  ItemMoveOptionsPageResponse,
} from '@warehouse/shared';
import type { Scalars } from '@prisma/orm-postgres/family-contract/types';
import { and, or } from '@prisma/orm-postgres/orm-client';
import type { Models } from '../prisma/contract.d.js';
import { db } from '../prisma/db.js';
import { isUniqueConstraintViolation, UNIQUE_CONSTRAINT } from '../prisma/unique-constraint.js';
import { toLocationSummaryDto } from './location-summary.js';
import { toCreatedAtCursor, toCreatedAtPage } from './created-at-cursor.js';
import { hasParentItemCycle } from './item-parent-chain.js';

type ItemWithRelationsRow = Scalars<Models.public_Item> & {
  location: LocationSummaryDto | null;
  parentItem: ItemParentSummaryDto | null;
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
    location: toLocationSummaryDto(row.location),
    parentItem: row.parentItem
      ? {
          id: row.parentItem.id,
          sku: row.parentItem.sku,
          name: row.parentItem.name,
        }
      : null,
  };
}

function itemWithRelationsQuery() {
  return db.orm.public.Item.include('location', (loc) =>
    loc.select('id', 'code', 'name', 'type'),
  ).include('parentItem', (parent) => parent.select('id', 'sku', 'name'));
}

export async function listItems(
  filters: ItemsQueryInput,
): Promise<ItemWithRelationsDto[]> {
  const baseQuery = itemWithRelationsQuery();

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

export async function listItemParentOptions(): Promise<ItemParentSummaryDto[]> {
  return db.orm.public.Item.select('id', 'sku', 'name')
    .orderBy([(item) => item.createdAt.desc(), (item) => item.id.desc()])
    .all();
}

export async function listItemParentOptionsPage({
  search, limit, afterCreatedAt, afterId,
}: ItemParentOptionsPageQueryInput): Promise<ItemParentOptionsPageResponse> {
  const query = db.orm.public.Item.select('id', 'sku', 'name', 'createdAt')
    .orderBy([(item) => item.createdAt.desc(), (item) => item.id.desc()]);
  const searchPattern = search !== undefined ? `%${search}%` : undefined;
  const filtered = searchPattern === undefined ? query : query.where((item) =>
    or(item.sku.like(searchPattern), item.name.like(searchPattern)));
  const cursor = toCreatedAtCursor({ afterCreatedAt, afterId });
  const page = cursor
    ? filtered.where((item) => item.createdAt.lte(cursor.createdAt)).cursor(cursor)
    : filtered;
  const rows = await page.limit(limit + 1).all();
  return toCreatedAtPage(rows, limit, ({ id, sku, name }) => ({ id, sku, name }));
}

function itemMoveOptionQuery() {
  return db.orm.public.Item.select('id', 'sku', 'name', 'unit', 'quantity', 'locationId', 'createdAt');
}

function toMoveOption({ id, sku, name, unit, quantity, locationId }: ItemMoveOptionDto): ItemMoveOptionDto {
  return { id, sku, name, unit, quantity, locationId };
}

export async function getItemMoveOption(id: string): Promise<ItemMoveOptionDto | null> {
  const row = await itemMoveOptionQuery().where({ id }).first();
  return row ? toMoveOption(row) : null;
}

export async function listItemMoveOptionsPage({
  search, limit, afterCreatedAt, afterId,
}: ItemMoveOptionsPageQueryInput): Promise<ItemMoveOptionsPageResponse> {
  const query = itemMoveOptionQuery().orderBy([(item) => item.createdAt.desc(), (item) => item.id.desc()]);
  const searchPattern = search !== undefined ? `%${search}%` : undefined;
  const filtered = searchPattern === undefined ? query : query.where((item) =>
    or(item.sku.like(searchPattern), item.name.like(searchPattern)));
  const cursor = toCreatedAtCursor({ afterCreatedAt, afterId });
  const page = cursor
    ? filtered.where((item) => item.createdAt.lte(cursor.createdAt)).cursor(cursor)
    : filtered;
  const rows = await page.limit(limit + 1).all();
  return toCreatedAtPage(rows, limit, toMoveOption);
}

export async function listItemLevel({
  parentItemId, limit, afterCreatedAt, afterId,
}: ItemLevelQueryInput): Promise<ItemLevelResponse> {
  const query = itemWithRelationsQuery()
    .where({ parentItemId: parentItemId ?? null })
    .include('childItems', (children) => children.count())
    .orderBy([(item) => item.createdAt.desc(), (item) => item.id.desc()]);
  const cursor = toCreatedAtCursor({ afterCreatedAt, afterId });
  const pageQuery = cursor
    ? query.where((item) => item.createdAt.lte(cursor.createdAt)).cursor(cursor)
    : query;
  const rows = await pageQuery.limit(limit + 1).all();
  const items = rows.slice(0, limit).map((row) => ({
    ...toItemWithRelationsDto(row),
    hasChildren: row.childItems > 0,
  }));
  const last = items.at(-1);
  return {
    items,
    nextCursor: rows.length > limit && last
      ? { createdAt: last.createdAt, id: last.id }
      : null,
  };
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
  let parentItemSummary: ItemParentSummaryDto | null =
    null;

  if (parentItemId !== null) {
    const parent = await db.orm.public.Item.select('id', 'sku', 'name', 'parentItemId')
      .where({ id: parentItemId })
      .first();

    if (!parent) {
      return { ok: false, reason: 'parent_item_not_found' };
    }

    const cyclic = await hasParentItemCycle(parent, async (id) =>
      db.orm.public.Item.select('id', 'parentItemId').where({ id }).first(),
    );
    if (cyclic) {
      return { ok: false, reason: 'cyclic_parent' };
    }

    parentItemSummary = { id: parent.id, sku: parent.sku, name: parent.name };
  }

  try {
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
  } catch (error: unknown) {
    if (isUniqueConstraintViolation(error, UNIQUE_CONSTRAINT.ITEM_SKU)) {
      return { ok: false, reason: 'sku_taken' };
    }
    throw error;
  }
}
