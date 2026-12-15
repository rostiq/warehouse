import type {
  ItemWithRelationsDto,
  LocationDto,
  LocationType,
  UserRole,
} from '@warehouse/shared';

export interface LocationTreeNode {
  location: LocationDto;
  children: LocationTreeNode[];
  depth: number;
}

export interface ItemTreeNode {
  item: ItemWithRelationsDto;
  children: ItemTreeNode[];
  depth: number;
}

export const LOCATION_TYPE_LABELS: Record<LocationType, string> = {
  warehouse: 'Склад',
  rack: 'Стелаж',
  bin: 'Комірка',
  virtual: 'Віртуальна',
};

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Адміністратор',
  manager: 'Менеджер',
  staff: 'Комірник',
};

export function canManageCatalog(role: UserRole): boolean {
  return role === 'admin' || role === 'manager';
}

/**
 * Builds an ordered tree of locations (`warehouse -> rack -> bin`) via `parentId`.
 */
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

/**
 * Builds a nested item tree (`Палета -> Коробка -> Одиниця`) via `parentItemId`.
 * Items whose parent is absent from the filtered result promote cleanly to root level.
 */
export function buildItemTree(
  items: readonly ItemWithRelationsDto[],
): ItemTreeNode[] {
  const byId = new Map<string, ItemWithRelationsDto>();
  const childrenByParent = new Map<string | null, ItemWithRelationsDto[]>();

  for (const item of items) {
    byId.set(item.id, item);
  }

  for (const item of items) {
    const parentKey =
      item.parentItemId !== null && byId.has(item.parentItemId)
        ? item.parentItemId
        : null;
    const bucket = childrenByParent.get(parentKey);
    if (bucket) {
      bucket.push(item);
    } else {
      childrenByParent.set(parentKey, [item]);
    }
  }

  const visited = new Set<string>();

  function attach(parentKey: string | null, depth: number): ItemTreeNode[] {
    const group = childrenByParent.get(parentKey) ?? [];
    return group
      .filter((item) => !visited.has(item.id))
      .map((item) => {
        visited.add(item.id);
        return {
          item,
          depth,
          children: attach(item.id, depth + 1),
        };
      });
  }

  return attach(null, 0);
}

/**
 * Flattens an item tree into depth-annotated rows for rendering tables with indentation.
 */
export function flattenItemTree(nodes: readonly ItemTreeNode[]): ItemTreeNode[] {
  const flat: ItemTreeNode[] = [];
  function walk(list: readonly ItemTreeNode[]): void {
    for (const node of list) {
      flat.push(node);
      walk(node.children);
    }
  }
  walk(nodes);
  return flat;
}
