import type { ItemWithRelationsDto } from '@warehouse/shared';
export interface ItemTreeNode {
  item: ItemWithRelationsDto;
  children: ItemTreeNode[];
  depth: number;
}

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

export function flattenItemTree(
  nodes: readonly ItemTreeNode[],
): ItemTreeNode[] {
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
