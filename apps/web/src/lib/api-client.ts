import { API_BASE_URL, CONTENT_TYPE_HEADER, JSON_MEDIA_TYPE } from './api.constants';

export class ApiError extends Error {
  public readonly status: number;
  public readonly fieldErrors: Record<string, string[] | undefined>;

  constructor(
    status: number,
    message: string,
    fieldErrors: Record<string, string[] | undefined> = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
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
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has(CONTENT_TYPE_HEADER)) {
    headers.set(CONTENT_TYPE_HEADER, JSON_MEDIA_TYPE);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  let parsedBody: unknown = null;
  const contentType = response.headers.get(CONTENT_TYPE_HEADER) ?? '';
  if (contentType.includes(JSON_MEDIA_TYPE)) {
    parsedBody = (await response.json()) as unknown;
  }

  if (!response.ok) {
    throw extractApiError(response.status, parsedBody);
  }

  return parsedBody as T;
}
