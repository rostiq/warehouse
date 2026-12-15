import { z } from 'zod';

/**
 * Shared UUID validator aligned with Prisma's `sql.UuidString`.
 */
export const UuidSchema = z.uuid();
export type Uuid = z.infer<typeof UuidSchema>;

/**
 * Warehouse access roles ordered from highest to lowest privilege.
 * Using `as const` lets `z.enum` infer a literal union instead of `string`.
 */
export const USER_ROLES = ['admin', 'manager', 'staff'] as const;
export const UserRoleSchema = z.enum(USER_ROLES);
export type UserRole = z.infer<typeof UserRoleSchema>;

/**
 * Odoo-style location hierarchy types:
 * warehouse -> rack -> bin, plus `virtual` for external/scrap/transit zones.
 */
export const LOCATION_TYPES = ['warehouse', 'rack', 'bin', 'virtual'] as const;
export const LocationTypeSchema = z.enum(LOCATION_TYPES);
export type LocationType = z.infer<typeof LocationTypeSchema>;

// ---------------------------------------------------------------------------
// Auth & User contracts
// ---------------------------------------------------------------------------

export const LoginSchema = z.object({
  email: z.email('Invalid email address').trim().toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const CreateUserSchema = z.object({
  email: z.email('Invalid email address').trim().toLowerCase(),
  name: z.string().trim().min(1, 'Name is required').max(120),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: UserRoleSchema.default('staff'),
  isActive: z.boolean().default(true),
});
export type CreateUserInput = z.infer<typeof CreateUserSchema>;

/**
 * Safe public User DTO (explicitly excludes `passwordHash`).
 */
export const UserDtoSchema = z.object({
  id: UuidSchema,
  email: z.email(),
  name: z.string(),
  role: UserRoleSchema,
  isActive: z.boolean(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type UserDto = z.infer<typeof UserDtoSchema>;

// ---------------------------------------------------------------------------
// Location contracts (tree: Warehouse -> Rack -> Bin)
// ---------------------------------------------------------------------------

export const CreateLocationSchema = z.object({
  code: z.string().trim().min(1, 'Location code is required').max(64),
  name: z.string().trim().min(1, 'Location name is required').max(120),
  type: LocationTypeSchema,
  // `.nullish()` accepts both `undefined` (omitted in form) and `null` (explicit root node)
  parentId: UuidSchema.nullish(),
});
export type CreateLocationInput = z.infer<typeof CreateLocationSchema>;

export const LocationDtoSchema = z.object({
  id: UuidSchema,
  code: z.string(),
  name: z.string(),
  type: LocationTypeSchema,
  parentId: UuidSchema.nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type LocationDto = z.infer<typeof LocationDtoSchema>;

// ---------------------------------------------------------------------------
// Item contracts (nested containment: Pallet -> Box -> Unit)
// ---------------------------------------------------------------------------

export const CreateItemSchema = z.object({
  sku: z.string().trim().min(1, 'SKU is required').max(64),
  name: z.string().trim().min(1, 'Item name is required').max(200),
  unit: z.string().trim().min(1, 'Unit of measure is required').max(32),
  quantity: z.number().finite().nonnegative('Quantity cannot be negative'),
  locationId: UuidSchema,
  parentItemId: UuidSchema.nullish(),
});
export type CreateItemInput = z.infer<typeof CreateItemSchema>;

export const ItemDtoSchema = z.object({
  id: UuidSchema,
  sku: z.string(),
  name: z.string(),
  unit: z.string(),
  quantity: z.number(),
  locationId: UuidSchema,
  parentItemId: UuidSchema.nullable(),
  createdById: UuidSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type ItemDto = z.infer<typeof ItemDtoSchema>;

// ---------------------------------------------------------------------------
// StockMove contracts (receipts, internal transfers, dispatches)
// ---------------------------------------------------------------------------

export const CreateStockMoveSchema = z
  .object({
    itemId: UuidSchema,
    fromLocationId: UuidSchema.nullish(),
    toLocationId: UuidSchema.nullish(),
    quantity: z.number().finite().positive('Quantity must be greater than 0'),
    note: z.string().trim().max(500).optional(),
  })
  .refine(
    (data) => Boolean(data.fromLocationId ?? data.toLocationId),
    {
      message: 'At least one of fromLocationId or toLocationId must be provided',
      path: ['fromLocationId'],
    },
  )
  .refine(
    (data) =>
      data.fromLocationId == null ||
      data.toLocationId == null ||
      data.fromLocationId !== data.toLocationId,
    {
      message: 'Source and destination locations must be different',
      path: ['toLocationId'],
    },
  );
export type CreateStockMoveInput = z.infer<typeof CreateStockMoveSchema>;

export const StockMoveDtoSchema = z.object({
  id: UuidSchema,
  itemId: UuidSchema,
  fromLocationId: UuidSchema.nullable(),
  toLocationId: UuidSchema.nullable(),
  quantity: z.number(),
  note: z.string().nullable(),
  performedById: UuidSchema,
  createdAt: z.iso.datetime(),
});
export type StockMoveDto = z.infer<typeof StockMoveDtoSchema>;

// ---------------------------------------------------------------------------
// Query filters & expanded relation DTOs
// ---------------------------------------------------------------------------

export const ItemsQuerySchema = z.object({
  locationId: UuidSchema.optional(),
  search: z.string().trim().min(1).max(120).optional(),
});
export type ItemsQueryInput = z.infer<typeof ItemsQuerySchema>;

export const LocationSummaryDtoSchema = z.object({
  id: UuidSchema,
  code: z.string(),
  name: z.string(),
  type: LocationTypeSchema,
});
export type LocationSummaryDto = z.infer<typeof LocationSummaryDtoSchema>;

export const ItemParentSummaryDtoSchema = z.object({
  id: UuidSchema,
  sku: z.string(),
  name: z.string(),
});
export type ItemParentSummaryDto = z.infer<typeof ItemParentSummaryDtoSchema>;

export const ItemWithRelationsDtoSchema = ItemDtoSchema.extend({
  location: LocationSummaryDtoSchema,
  parentItem: ItemParentSummaryDtoSchema.nullable(),
});
export type ItemWithRelationsDto = z.infer<typeof ItemWithRelationsDtoSchema>;

export const ItemSummaryDtoSchema = z.object({
  id: UuidSchema,
  sku: z.string(),
  name: z.string(),
  unit: z.string(),
});
export type ItemSummaryDto = z.infer<typeof ItemSummaryDtoSchema>;

export const UserSummaryDtoSchema = z.object({
  id: UuidSchema,
  name: z.string(),
  email: z.email(),
  role: UserRoleSchema,
});
export type UserSummaryDto = z.infer<typeof UserSummaryDtoSchema>;

export const StockMoveWithRelationsDtoSchema = StockMoveDtoSchema.extend({
  item: ItemSummaryDtoSchema,
  fromLocation: LocationSummaryDtoSchema.nullable(),
  toLocation: LocationSummaryDtoSchema.nullable(),
  performedBy: UserSummaryDtoSchema,
});
export type StockMoveWithRelationsDto = z.infer<
  typeof StockMoveWithRelationsDtoSchema
>;
