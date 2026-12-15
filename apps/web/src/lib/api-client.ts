const API_BASE_URL =
  import.meta.env.VITE_API_URL ?? 'http://localhost:3001';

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function extractApiError(
  status: number,
  payload: unknown,
): ApiError {
  if (!isRecord(payload)) {
    return new ApiError(status, `HTTP ${status}`);
  }

  const rawError = payload.error;
  if (typeof rawError === 'string') {
    return new ApiError(status, rawError);
  }

  if (isRecord(rawError)) {
    const message =
      typeof rawError.message === 'string'
        ? rawError.message
        : `HTTP ${status}`;

    const fieldErrors: Record<string, string[] | undefined> = {};
    if (isRecord(rawError.fieldErrors)) {
      for (const [key, val] of Object.entries(rawError.fieldErrors)) {
        if (Array.isArray(val)) {
          fieldErrors[key] = val.filter(
            (item): item is string => typeof item === 'string',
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

  return new ApiError(status, `HTTP ${status}`);
}

/**
 * Typed fetch wrapper that always includes httpOnly session cookies (`credentials: 'include'`).
 */
export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  let parsedBody: unknown = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    parsedBody = (await response.json()) as unknown;
  }

  if (!response.ok) {
    throw extractApiError(response.status, parsedBody);
  }

  return parsedBody as T;
}
