import { z } from 'zod';

export type ValidationResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: {
        message: string;
        fieldErrors: Record<string, string[] | undefined>;
        formErrors: string[];
      };
    };

/**
 * Validates an unknown request payload against a shared Zod schema.
 */
export function validateWithSchema<T>(
  schema: z.ZodType<T>,
  input: unknown,
): ValidationResult<T> {
  const parsed = schema.safeParse(input);
  if (parsed.success) {
    return { ok: true, data: parsed.data };
  }

  const flattened = z.flattenError(parsed.error);
  return {
    ok: false,
    error: {
      message: 'Validation failed',
      fieldErrors: flattened.fieldErrors as Record<string, string[] | undefined>,
      formErrors: flattened.formErrors,
    },
  };
}
