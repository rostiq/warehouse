const UNIQUE_VIOLATION_SQLSTATE = '23505';

export const UNIQUE_CONSTRAINT = {
  ITEM_SKU: 'Item_sku_key',
  LOCATION_CODE: 'Location_code_key',
  USER_EMAIL: 'User_email_key',
  STOCK_MOVE_ID: 'StockMove_pkey',
} as const;

type UniqueConstraint = (typeof UNIQUE_CONSTRAINT)[keyof typeof UNIQUE_CONSTRAINT];

export function isUniqueConstraintViolation(
  error: unknown,
  constraint: UniqueConstraint,
): boolean {
  const visited = new Set<object>();
  let current = error;

  while (typeof current === 'object' && current !== null && !visited.has(current)) {
    visited.add(current);

    if (
      'code' in current &&
      current.code === UNIQUE_VIOLATION_SQLSTATE &&
      'constraint' in current &&
      current.constraint === constraint
    ) {
      return true;
    }

    current = 'cause' in current ? current.cause : undefined;
  }

  return false;
}
