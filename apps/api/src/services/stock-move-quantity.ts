import type { CreateStockMoveInput } from '@warehouse/shared';

interface StockState {
  quantity: number;
  locationId: string;
}

type Movement = Pick<CreateStockMoveInput, 'quantity' | 'fromLocationId' | 'toLocationId'>;

export type StockTransitionFailureReason =
  | 'insufficient_stock'
  | 'to_location_not_found'
  | 'full_transfer_required'
  | 'receipt_location_mismatch';

export type StockTransition =
  | { ok: true; quantity: number; locationId: string }
  | { ok: false; reason: StockTransitionFailureReason };

export function calculateStockTransition(
  item: StockState,
  movement: Movement,
): StockTransition {
  const from = movement.fromLocationId ?? null;
  const to = movement.toLocationId ?? null;

  if (from === null && to !== null) {
    if (item.quantity > 0 && to !== item.locationId) {
      return { ok: false, reason: 'receipt_location_mismatch' };
    }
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

  if (movement.quantity !== item.quantity) {
    return { ok: false, reason: 'full_transfer_required' };
  }

  return { ok: true, quantity: item.quantity, locationId: to };
}
