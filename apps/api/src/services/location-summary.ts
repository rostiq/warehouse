import type { LocationSummaryDto } from '@warehouse/shared';

export function toLocationSummaryDto(row: LocationSummaryDto): LocationSummaryDto {
  return { id: row.id, code: row.code, name: row.name, type: row.type };
}
