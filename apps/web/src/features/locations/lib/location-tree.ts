import type { LocationDto, LocationType } from '@warehouse/shared';
export interface LocationTreeNode {
  location: LocationDto;
  children: LocationTreeNode[];
  depth: number;
}

export const LOCATION_TYPE_LABELS: Record<LocationType, string> = {
  warehouse: 'Склад',
  rack: 'Стелаж',
  bin: 'Комірка',
  virtual: 'Віртуальна',
};

export function buildLocationTree(
  locations: readonly LocationDto[],
): LocationTreeNode[] {
  const byId = new Map<string, LocationDto>();
  const childrenByParent = new Map<string | null, LocationDto[]>();

  for (const loc of locations) {
    byId.set(loc.id, loc);
  }

  for (const loc of locations) {
    const parentKey =
      loc.parentId !== null && byId.has(loc.parentId) ? loc.parentId : null;
    const bucket = childrenByParent.get(parentKey);
    if (bucket) {
      bucket.push(loc);
    } else {
      childrenByParent.set(parentKey, [loc]);
    }
  }

  const visited = new Set<string>();

  function attach(parentKey: string | null, depth: number): LocationTreeNode[] {
    const group = childrenByParent.get(parentKey) ?? [];
    return group
      .filter((loc) => !visited.has(loc.id))
      .map((loc) => {
        visited.add(loc.id);
        return {
          location: loc,
          depth,
          children: attach(loc.id, depth + 1),
        };
      });
  }

  return attach(null, 0);
}
