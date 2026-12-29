export const MAX_ITEM_HIERARCHY_DEPTH = 64;

interface ParentChainRow {
  id: string;
  parentItemId: string | null;
}

type FindAncestor = (id: string) => Promise<ParentChainRow | null>;

export async function hasParentItemCycle(
  parent: ParentChainRow,
  findAncestor: FindAncestor,
): Promise<boolean> {
  const visited = new Set<string>();
  let cursorId: string | null = parent.id;

  for (let depth = 0; depth < MAX_ITEM_HIERARCHY_DEPTH; depth += 1) {
    if (cursorId === null) return false;
    if (visited.has(cursorId)) return true;
    visited.add(cursorId);

    const ancestor: ParentChainRow | null = depth === 0 ? parent : await findAncestor(cursorId);
    if (!ancestor) return false;
    cursorId = ancestor.parentItemId;
  }

  return true;
}
