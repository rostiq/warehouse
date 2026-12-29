export function toCreatedAtCursor({ afterCreatedAt, afterId }: { afterCreatedAt?: string; afterId?: string }) {
  return afterCreatedAt !== undefined && afterId !== undefined
    ? { createdAt: new Date(afterCreatedAt), id: afterId }
    : null;
}
