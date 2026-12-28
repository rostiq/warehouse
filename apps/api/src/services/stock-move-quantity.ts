import type { CreateStockMoveInput } from '@warehouse/shared';

interface StockState {
  quantity: number;
  locationId: string;
}

type Movement = Pick<CreateStockMoveInput, 'quantity' | 'fromLocationId' | 'toLocationId'>;

export type StockTransition =
  | { ok: true; quantity: number; locationId: string }
  | { ok: false; reason: 'insufficient_stock' | 'to_location_not_found' };

export function calculateStockTransition(
  item: StockState,
  movement: Movement,
): StockTransition {
  const from = movement.fromLocationId ?? null;
  const to = movement.toLocationId ?? null;

  if (from === null && to !== null) {
    return { ok: true, quantity: item.quantity + movement.quantity, locationId: to };
  }

  if (from === null) {
    return { ok: false, reason: 'to_location_not_found' };
  }

  const remaining = item.quantity - movement.quantity;
  if (remaining < 0) {
    return { ok: false, reason: 'insufficient_stock' };
  }

  if (to === null) {
    return { ok: true, quantity: remaining, locationId: item.locationId };
  }

  return { ok: true, quantity: item.quantity, locationId: to };
}
