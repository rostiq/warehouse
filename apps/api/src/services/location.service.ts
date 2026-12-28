import type { CreateLocationInput, LocationDto } from '@warehouse/shared';
import type { Scalars } from '@prisma/orm-postgres/family-contract/types';
import type { Models } from '../prisma/contract.d.js';
import { db } from '../prisma/db.js';
import { isUniqueConstraintViolation, UNIQUE_CONSTRAINT } from '../prisma/unique-constraint.js';

type LocationRow = Scalars<Models.public_Location>;

export type CreateLocationResult =
  | { ok: true; location: LocationDto }
  | { ok: false; reason: 'code_taken' | 'parent_not_found' };

export function toLocationDto(row: LocationRow): LocationDto {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    type: row.type,
    parentId: row.parentId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listLocations(): Promise<LocationDto[]> {
  const locations = await db.orm.public.Location.orderBy((loc) =>
    loc.code.asc(),
  ).all();

  return locations.map(toLocationDto);
}

export async function createLocation(
  input: CreateLocationInput,
): Promise<CreateLocationResult> {
  const existing = await db.orm.public.Location.select('id')
    .where({ code: input.code })
    .first();

  if (existing) {
    return { ok: false, reason: 'code_taken' };
  }

  const parentId = input.parentId ?? null;
  if (parentId !== null) {
    const parent = await db.orm.public.Location.select('id')
      .where({ id: parentId })
      .first();

    if (!parent) {
      return { ok: false, reason: 'parent_not_found' };
    }
  }

  try {
    const created = await db.orm.public.Location.create({
      code: input.code,
      name: input.name,
      type: input.type,
      parentId,
    });

    return { ok: true, location: toLocationDto(created) };
  } catch (error: unknown) {
    if (isUniqueConstraintViolation(error, UNIQUE_CONSTRAINT.LOCATION_CODE)) {
      return { ok: false, reason: 'code_taken' };
    }
    throw error;
  }
}
