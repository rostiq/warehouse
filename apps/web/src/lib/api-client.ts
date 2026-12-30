import { API_ERROR_CODE, ApiErrorResponseSchema, type ApiErrorCode } from '@warehouse/shared';
import { API_BASE_URL, CONTENT_TYPE_HEADER, INVALID_API_RESPONSE_MESSAGE, JSON_MEDIA_TYPE } from './api.constants';

interface ResponseSchema<T> {
  safeParse(input: unknown): { success: true; data: T } | { success: false };
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: ApiErrorCode | undefined;
  public readonly fieldErrors: Record<string, string[] | undefined>;

  constructor(
    status: number,
    message: string,
    fieldErrors: Record<string, string[] | undefined> = {},
    code?: ApiErrorCode,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function extractApiError(
  status: number,
  payload: unknown,
): ApiError {
  const fallbackMessage = `HTTP ${status}`;
  if (!isRecord(payload)) {
    return new ApiError(status, fallbackMessage);
  }

  const structured = ApiErrorResponseSchema.safeParse(payload);
  if (structured.success) {
    const { code, error } = structured.data;
    if (code !== API_ERROR_CODE.VALIDATION_FAILED && typeof error === 'string') {
      return new ApiError(status, error, {}, code);
    }
    if (typeof error !== 'string') {
      const firstFieldMsg = Object.values(error.fieldErrors).flat().find(Boolean);
      const firstFormMsg = error.formErrors.find(Boolean);
      return new ApiError(status, firstFieldMsg ?? firstFormMsg ?? error.message, error.fieldErrors, code);
    }
  }

  const rawError = payload.error;
  if (typeof rawError === 'string') {
    return new ApiError(status, rawError);
  }

  if (isRecord(rawError)) {
    const message =
      typeof rawError.message === 'string'
        ? rawError.message
        : fallbackMessage;

    const fieldErrors: Record<string, string[] | undefined> = {};
    if (isRecord(rawError.fieldErrors)) {
      for (const [key, val] of Object.entries(rawError.fieldErrors)) {
        if (Array.isArray(val)) {
          fieldErrors[key] = val.filter(
            isString,
          );
        }
      }
    }

    const firstFieldMsg = Object.values(fieldErrors).flat().find(Boolean);
    const firstFormMsg = Array.isArray(rawError.formErrors)
      ? rawError.formErrors.find(
          (item): item is string => typeof item === 'string',
        )
      : undefined;

    return new ApiError(
      status,
      firstFieldMsg ?? firstFormMsg ?? message,
      fieldErrors,
    );
  }

  return new ApiError(status, fallbackMessage);
}

export async function apiRequest<T>(
  path: string,
  schema: ResponseSchema<T>,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if ((init.body !== undefined || init.method === 'POST') && !headers.has(CONTENT_TYPE_HEADER)) {
    headers.set(CONTENT_TYPE_HEADER, JSON_MEDIA_TYPE);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  let parsedBody: unknown = null;
  const contentType = response.headers.get(CONTENT_TYPE_HEADER) ?? '';
  const isJson = contentType.toLowerCase().includes(JSON_MEDIA_TYPE);

  if (isJson) {
    try {
      parsedBody = await response.json();
    } catch {
      if (response.ok) {
        throw new ApiError(response.status, INVALID_API_RESPONSE_MESSAGE);
      }
    }
  }

  if (!response.ok) {
    throw extractApiError(response.status, parsedBody);
  }

  if (!isJson) {
    throw new ApiError(response.status, INVALID_API_RESPONSE_MESSAGE);
  }

  const parsed = schema.safeParse(parsedBody);
  if (!parsed.success) {
    throw new ApiError(response.status, INVALID_API_RESPONSE_MESSAGE);
  }

  return parsed.data;
}
