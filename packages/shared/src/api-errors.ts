import { z } from './schema-runtime.js';

export const API_ERROR_CODE = {
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  INVALID_JSON: 'INVALID_JSON',
  REQUEST_TOO_LARGE: 'REQUEST_TOO_LARGE',
  DATABASE_UNAVAILABLE: 'DATABASE_UNAVAILABLE',
  NOT_FOUND: 'NOT_FOUND',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  AUTH_REQUIRED: 'AUTH_REQUIRED',
  INVALID_SESSION: 'INVALID_SESSION',
  INACTIVE_SESSION: 'INACTIVE_SESSION',
  INSUFFICIENT_PERMISSIONS: 'INSUFFICIENT_PERMISSIONS',
  ACCOUNT_DEACTIVATED: 'ACCOUNT_DEACTIVATED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  LOGIN_RATE_LIMITED: 'LOGIN_RATE_LIMITED',
  CSRF_REJECTED: 'CSRF_REJECTED',
  SKU_TAKEN: 'SKU_TAKEN',
  LOCATION_NOT_FOUND: 'LOCATION_NOT_FOUND',
  PARENT_ITEM_NOT_FOUND: 'PARENT_ITEM_NOT_FOUND',
  CYCLIC_PARENT: 'CYCLIC_PARENT',
  LOCATION_CODE_TAKEN: 'LOCATION_CODE_TAKEN',
  PARENT_LOCATION_NOT_FOUND: 'PARENT_LOCATION_NOT_FOUND',
  ITEM_NOT_FOUND: 'ITEM_NOT_FOUND',
  SOURCE_LOCATION_NOT_FOUND: 'SOURCE_LOCATION_NOT_FOUND',
  DESTINATION_LOCATION_NOT_FOUND: 'DESTINATION_LOCATION_NOT_FOUND',
  PERFORMER_NOT_FOUND: 'PERFORMER_NOT_FOUND',
  SOURCE_LOCATION_MISMATCH: 'SOURCE_LOCATION_MISMATCH',
  FULL_TRANSFER_REQUIRED: 'FULL_TRANSFER_REQUIRED',
  RECEIPT_LOCATION_MISMATCH: 'RECEIPT_LOCATION_MISMATCH',
  INSUFFICIENT_STOCK: 'INSUFFICIENT_STOCK',
  STOCK_QUANTITY_OUT_OF_RANGE: 'STOCK_QUANTITY_OUT_OF_RANGE',
  STOCK_MOVE_OPERATION_CONFLICT: 'STOCK_MOVE_OPERATION_CONFLICT',
  EMAIL_TAKEN: 'EMAIL_TAKEN',
  DEMO_UNAVAILABLE: 'DEMO_UNAVAILABLE',
} as const;

export const ApiErrorCodeSchema = z.enum(API_ERROR_CODE);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

export const API_ERROR_MESSAGE = {
  [API_ERROR_CODE.VALIDATION_FAILED]: "Validation failed",
  [API_ERROR_CODE.INVALID_JSON]: "Invalid JSON payload",
  [API_ERROR_CODE.REQUEST_TOO_LARGE]: "Request payload is too large",
  [API_ERROR_CODE.DATABASE_UNAVAILABLE]: "Database unavailable",
  [API_ERROR_CODE.NOT_FOUND]: "Not found",
  [API_ERROR_CODE.INTERNAL_ERROR]: "Internal server error",
  [API_ERROR_CODE.AUTH_REQUIRED]: "Authentication required",
  [API_ERROR_CODE.INVALID_SESSION]: "Invalid or expired session",
  [API_ERROR_CODE.INACTIVE_SESSION]: "Invalid or inactive user session",
  [API_ERROR_CODE.INSUFFICIENT_PERMISSIONS]: "Insufficient permissions",
  [API_ERROR_CODE.ACCOUNT_DEACTIVATED]: "Account is deactivated",
  [API_ERROR_CODE.INVALID_CREDENTIALS]: "Invalid email or password",
  [API_ERROR_CODE.LOGIN_RATE_LIMITED]: "Too many login attempts. Try again later",
  [API_ERROR_CODE.CSRF_REJECTED]: "Request origin is not allowed",
  [API_ERROR_CODE.SKU_TAKEN]: "Item SKU already exists",
  [API_ERROR_CODE.LOCATION_NOT_FOUND]: "Location not found",
  [API_ERROR_CODE.PARENT_ITEM_NOT_FOUND]: "Parent item not found",
  [API_ERROR_CODE.CYCLIC_PARENT]: "Cyclic parent item nesting detected",
  [API_ERROR_CODE.LOCATION_CODE_TAKEN]: "Location code already exists",
  [API_ERROR_CODE.PARENT_LOCATION_NOT_FOUND]: "Parent location not found",
  [API_ERROR_CODE.ITEM_NOT_FOUND]: "Item not found",
  [API_ERROR_CODE.SOURCE_LOCATION_NOT_FOUND]: "Source location not found",
  [API_ERROR_CODE.DESTINATION_LOCATION_NOT_FOUND]: "Destination location not found",
  [API_ERROR_CODE.PERFORMER_NOT_FOUND]: "Performing user not found",
  [API_ERROR_CODE.SOURCE_LOCATION_MISMATCH]: "Item is not currently stored at the specified source location",
  [API_ERROR_CODE.FULL_TRANSFER_REQUIRED]: "Transfer quantity must equal the entire item balance",
  [API_ERROR_CODE.RECEIPT_LOCATION_MISMATCH]: "Receipt must use the current location while stock remains",
  [API_ERROR_CODE.INSUFFICIENT_STOCK]: "Insufficient stock: negative item quantity is not allowed",
  [API_ERROR_CODE.STOCK_QUANTITY_OUT_OF_RANGE]: "Stock quantity or movement is outside the representable range",
  [API_ERROR_CODE.STOCK_MOVE_OPERATION_CONFLICT]: "Movement operation ID was already used with different details",
  [API_ERROR_CODE.EMAIL_TAKEN]: "User with this email already exists",
  [API_ERROR_CODE.DEMO_UNAVAILABLE]: "Demo unavailable",
} satisfies Record<ApiErrorCode, string>;

export const ValidationErrorDetailsSchema = z.object({
  message: z.string(),
  fieldErrors: z.record(z.string(), z.array(z.string())),
  formErrors: z.array(z.string()),
});
export type ValidationErrorDetails = z.infer<typeof ValidationErrorDetailsSchema>;

export const ApiErrorResponseSchema = z.union([
  z.object({
    code: ApiErrorCodeSchema.exclude([API_ERROR_CODE.VALIDATION_FAILED]),
    error: z.string(),
  }),
  z.object({
    code: z.literal(API_ERROR_CODE.VALIDATION_FAILED),
    error: ValidationErrorDetailsSchema,
  }),
]);
export type ApiErrorResponse = z.infer<typeof ApiErrorResponseSchema>;

type DomainErrorCode = Exclude<ApiErrorCode, typeof API_ERROR_CODE.VALIDATION_FAILED>;

export function createApiErrorResponse(code: DomainErrorCode): ApiErrorResponse {
  return { code, error: API_ERROR_MESSAGE[code] };
}

export function createValidationErrorResponse(error: ValidationErrorDetails): ApiErrorResponse {
  return { code: API_ERROR_CODE.VALIDATION_FAILED, error };
}

export const STOCK_MOVE_ERROR = {
  FULL_TRANSFER_REQUIRED: API_ERROR_MESSAGE[API_ERROR_CODE.FULL_TRANSFER_REQUIRED],
  RECEIPT_LOCATION_MISMATCH: API_ERROR_MESSAGE[API_ERROR_CODE.RECEIPT_LOCATION_MISMATCH],
} as const;
