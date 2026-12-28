import { z } from 'zod';

export const UuidSchema = z.uuid();
export type Uuid = z.infer<typeof UuidSchema>;

export const USER_ROLES = ['admin', 'manager', 'staff'] as const;
export const UserRoleSchema = z.enum(USER_ROLES);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const LOCATION_TYPES = ['warehouse', 'rack', 'bin', 'virtual'] as const;
export const LocationTypeSchema = z.enum(LOCATION_TYPES);
export type LocationType = z.infer<typeof LocationTypeSchema>;

export const PASSWORD_MIN_LENGTH = 8;
const EmailInputSchema = z.email('Invalid email address').trim().toLowerCase();
const PasswordInputSchema = z.string().min(
  PASSWORD_MIN_LENGTH,
  `Password must be at least ${PASSWORD_MIN_LENGTH} characters`,
);

export const LoginSchema = z.object({
  email: EmailInputSchema,
  password: PasswordInputSchema,
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const CreateUserSchema = z.object({
  email: EmailInputSchema,
  name: z.string().trim().min(1, 'Name is required').max(120),
  password: PasswordInputSchema,
  role: UserRoleSchema.default('staff'),
  isActive: z.boolean().default(true),
});
export type CreateUserInput = z.infer<typeof CreateUserSchema>;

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

export const CreateLocationSchema = z.object({
  code: z.string().trim().min(1, 'Location code is required').max(64),
  name: z.string().trim().min(1, 'Location name is required').max(120),
  type: LocationTypeSchema,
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

export const STOCK_MOVE_ERROR = {
  FULL_TRANSFER_REQUIRED: 'Transfer quantity must equal the entire item balance',
  RECEIPT_LOCATION_MISMATCH: 'Receipt must use the current location while stock remains',
} as const;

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

export const UserResponseSchema = z.object({ user: UserDtoSchema });
export type UserResponse = z.infer<typeof UserResponseSchema>;

export const UsersResponseSchema = z.object({ users: z.array(UserDtoSchema) });
export type UsersResponse = z.infer<typeof UsersResponseSchema>;

export const LocationResponseSchema = z.object({ location: LocationDtoSchema });
export type LocationResponse = z.infer<typeof LocationResponseSchema>;

export const LocationsResponseSchema = z.object({ locations: z.array(LocationDtoSchema) });
export type LocationsResponse = z.infer<typeof LocationsResponseSchema>;

export const ItemResponseSchema = z.object({ item: ItemWithRelationsDtoSchema });
export type ItemResponse = z.infer<typeof ItemResponseSchema>;

export const ItemsResponseSchema = z.object({ items: z.array(ItemWithRelationsDtoSchema) });
export type ItemsResponse = z.infer<typeof ItemsResponseSchema>;

export const StockMoveResponseSchema = z.object({ stockMove: StockMoveWithRelationsDtoSchema });
export type StockMoveResponse = z.infer<typeof StockMoveResponseSchema>;

export const StockMovesResponseSchema = z.object({ stockMoves: z.array(StockMoveWithRelationsDtoSchema) });
export type StockMovesResponse = z.infer<typeof StockMovesResponseSchema>;

export const OkResponseSchema = z.object({ ok: z.literal(true) });
export type OkResponse = z.infer<typeof OkResponseSchema>;

export const DemoStatusResponseSchema = z.object({ enabled: z.boolean() });
export type DemoStatusResponse = z.infer<typeof DemoStatusResponseSchema>;
