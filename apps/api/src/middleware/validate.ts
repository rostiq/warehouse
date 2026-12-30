import { z } from 'zod';
import { API_ERROR_CODE, API_ERROR_MESSAGE, type ValidationErrorDetails } from '@warehouse/shared';

export type ValidationResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: ValidationErrorDetails;
    };

export function validateWithSchema<T>(
  schema: z.ZodType<T>,
  input: unknown,
): ValidationResult<T> {
  const parsed = schema.safeParse(input);
  if (parsed.success) {
    return { ok: true, data: parsed.data };
  }

  const flattened = z.flattenError(parsed.error);
  const fieldErrors: Record<string, string[]> = {};
  for (const [field, messages] of Object.entries(flattened.fieldErrors)) {
    if (Array.isArray(messages)) fieldErrors[field] = messages;
  }
  return {
    ok: false,
    error: {
      message: API_ERROR_MESSAGE[API_ERROR_CODE.VALIDATION_FAILED],
      fieldErrors,
      formErrors: flattened.formErrors,
    },
  };
}
