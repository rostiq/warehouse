import type { LocationTreeNode } from '@/lib/hierarchy';

export function filterLocationTree(
  nodes: readonly LocationTreeNode[],
  search: string,
): readonly LocationTreeNode[] {
  const query = search.trim().toLowerCase();
  if (!query) return nodes;

  function filter(branch: readonly LocationTreeNode[]): LocationTreeNode[] {
    return branch.flatMap((node) => {
      const children = filter(node.children);
      const matches = node.location.name.toLowerCase().includes(query) ||
        node.location.code.toLowerCase().includes(query);
      return matches || children.length > 0 ? [{ ...node, children }] : [];
    });
  }
  return filter(nodes);
}
