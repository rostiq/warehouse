import { z } from './schema-runtime.js';
export * from './api-errors.js';
export * from './http-security.js';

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

export const ItemMoveOptionDtoSchema = ItemDtoSchema.pick({
  id: true, sku: true, name: true, unit: true, quantity: true, locationId: true,
});
export type ItemMoveOptionDto = z.infer<typeof ItemMoveOptionDtoSchema>;

export const CreateStockMoveSchema = z
  .object({
    operationId: z.uuidv4().toLowerCase().optional(),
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

export const ITEM_SEARCH_MAX_LENGTH = 120;
export const ItemsQuerySchema = z.object({
  locationId: UuidSchema.optional(),
  search: z.string().trim().min(1).max(ITEM_SEARCH_MAX_LENGTH).optional(),
});
export type ItemsQueryInput = z.infer<typeof ItemsQuerySchema>;

export const CURSOR_PAGE_SIZE = { DEFAULT: 50, MAX: 100 } as const;
export const ITEM_LEVEL_PAGE_SIZE = CURSOR_PAGE_SIZE;
export const CreatedAtCursorSchema = z.object({
  createdAt: z.iso.datetime(),
  id: UuidSchema,
});
export type CreatedAtCursor = z.infer<typeof CreatedAtCursorSchema>;
export const ItemLevelCursorSchema = CreatedAtCursorSchema;
export type ItemLevelCursor = CreatedAtCursor;

const cursorQueryFields = {
  limit: z.string().regex(/^[1-9]\d*$/).transform(Number)
    .pipe(z.number().int().min(1).max(CURSOR_PAGE_SIZE.MAX))
    .default(CURSOR_PAGE_SIZE.DEFAULT),
  afterCreatedAt: CreatedAtCursorSchema.shape.createdAt.optional(),
  afterId: CreatedAtCursorSchema.shape.id.optional(),
};
const hasCompleteCursor = ({ afterCreatedAt, afterId }: { afterCreatedAt?: string; afterId?: string }) =>
  (afterCreatedAt === undefined) === (afterId === undefined);
const cursorError = { message: 'Both cursor fields are required together', path: ['afterId'] };

export const ItemLevelQuerySchema = z.strictObject({
  parentItemId: UuidSchema.optional(),
  ...ItemsQuerySchema.shape,
  ...cursorQueryFields,
}).refine(hasCompleteCursor, cursorError);
export type ItemLevelQueryInput = z.infer<typeof ItemLevelQuerySchema>;

export const ItemOptionsPageQuerySchema = z.strictObject({
  search: ItemsQuerySchema.shape.search,
  ...cursorQueryFields,
}).refine(hasCompleteCursor, cursorError);
export const ItemParentOptionsPageQuerySchema = ItemOptionsPageQuerySchema;
export type ItemParentOptionsPageQueryInput = z.infer<typeof ItemParentOptionsPageQuerySchema>;

export const ItemMoveOptionsPageQuerySchema = ItemOptionsPageQuerySchema;
export type ItemMoveOptionsPageQueryInput = z.infer<typeof ItemMoveOptionsPageQuerySchema>;
export const ItemMoveOptionParamsSchema = z.object({ id: UuidSchema });

export const StockMovesPageQuerySchema = z.strictObject(cursorQueryFields).refine(hasCompleteCursor, cursorError);
export type StockMovesPageQueryInput = z.infer<typeof StockMovesPageQuerySchema>;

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

export const ItemParentOptionsResponseSchema = z.object({ items: z.array(ItemParentSummaryDtoSchema) });
export type ItemParentOptionsResponse = z.infer<typeof ItemParentOptionsResponseSchema>;

export const ItemParentOptionsPageResponseSchema = ItemParentOptionsResponseSchema.extend({
  nextCursor: ItemLevelCursorSchema.nullable(),
});
export type ItemParentOptionsPageResponse = z.infer<typeof ItemParentOptionsPageResponseSchema>;

export const ItemLevelRowSchema = ItemWithRelationsDtoSchema.extend({
  hasChildren: z.boolean(),
});
export type ItemLevelRow = z.infer<typeof ItemLevelRowSchema>;

export const ItemLevelResponseSchema = z.object({
  items: z.array(ItemLevelRowSchema),
  nextCursor: ItemLevelCursorSchema.nullable(),
});
export type ItemLevelResponse = z.infer<typeof ItemLevelResponseSchema>;

export const StockMoveResponseSchema = z.object({ stockMove: StockMoveWithRelationsDtoSchema });
export type StockMoveResponse = z.infer<typeof StockMoveResponseSchema>;

export const StockMovesResponseSchema = z.object({ stockMoves: z.array(StockMoveWithRelationsDtoSchema) });
export type StockMovesResponse = z.infer<typeof StockMovesResponseSchema>;

export const OkResponseSchema = z.object({ ok: z.literal(true) });
export type OkResponse = z.infer<typeof OkResponseSchema>;

export const DemoStatusResponseSchema = z.object({ enabled: z.boolean() });
export type DemoStatusResponse = z.infer<typeof DemoStatusResponseSchema>;

export const StockMovesPageResponseSchema = StockMovesResponseSchema.extend({
  nextCursor: CreatedAtCursorSchema.nullable(),
});
export type StockMovesPageResponse = z.infer<typeof StockMovesPageResponseSchema>;

export const ItemMoveOptionsPageResponseSchema = z.object({
  items: z.array(ItemMoveOptionDtoSchema),
  nextCursor: CreatedAtCursorSchema.nullable(),
});
export type ItemMoveOptionsPageResponse = z.infer<typeof ItemMoveOptionsPageResponseSchema>;
export const ItemMoveOptionResponseSchema = z.object({ item: ItemMoveOptionDtoSchema });
export type ItemMoveOptionResponse = z.infer<typeof ItemMoveOptionResponseSchema>;
