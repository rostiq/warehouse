export function toCreatedAtCursor({ afterCreatedAt, afterId }: { afterCreatedAt?: string; afterId?: string }) {
  return afterCreatedAt !== undefined && afterId !== undefined
    ? { createdAt: new Date(afterCreatedAt), id: afterId }
    : null;
}

export function toCreatedAtPage<Row extends { id: string; createdAt: Date }, Dto>(
  rows: readonly Row[],
  limit: number,
  toDto: (row: Row) => Dto,
) {
  const items = rows.slice(0, limit).map(toDto);
  const last = rows[items.length - 1];
  return {
    items,
    nextCursor: rows.length > limit && last
      ? { createdAt: last.createdAt.toISOString(), id: last.id }
      : null,
  };
}
