export function planSummary(explain) {
  const { Plan: plan, 'Execution Time': executionMs } = explain[0];
  const nodes = [];
  function visit(node) {
    nodes.push({
      type: node['Node Type'],
      index: node['Index Name'],
      rows: node['Actual Rows'],
    });
    for (const child of node.Plans ?? []) visit(child);
  }
  visit(plan);
  return {
    executionMs,
    localBlocks: (plan['Local Hit Blocks'] ?? 0) + (plan['Local Read Blocks'] ?? 0),
    nodes,
  };
}
