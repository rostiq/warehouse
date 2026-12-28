import assert from 'node:assert/strict';
import { test } from 'node:test';
import { API_ERROR_CODE, API_ERROR_MESSAGE, ApiErrorResponseSchema, createApiErrorResponse, createValidationErrorResponse } from '../dist/index.js';

test('domain errors have stable codes and preserve legacy messages', () => {
  for (const code of Object.values(API_ERROR_CODE).filter((code) => code !== API_ERROR_CODE.VALIDATION_FAILED)) {
    const result = createApiErrorResponse(code);
    assert.deepEqual(ApiErrorResponseSchema.parse(result), { code, error: API_ERROR_MESSAGE[code] });
  }
});

test('structured validation errors keep field and form messages', () => {
  const details = { message: 'Validation failed', fieldErrors: { email: ['Invalid email address'] }, formErrors: [] };
  assert.deepEqual(ApiErrorResponseSchema.parse(createValidationErrorResponse(details)), { code: API_ERROR_CODE.VALIDATION_FAILED, error: details });
});

test('typed contract rejects unknown codes and incompatible error shapes', () => {
  for (const value of [
    { code: 'UNKNOWN', error: 'oops' },
    { code: API_ERROR_CODE.VALIDATION_FAILED, error: 'Invalid' },
    { code: API_ERROR_CODE.SKU_TAKEN, error: { message: 'Invalid', fieldErrors: {}, formErrors: [] } },
    { code: API_ERROR_CODE.VALIDATION_FAILED, error: { message: 'Invalid', fieldErrors: { sku: 1 }, formErrors: [] } },
  ]) {
    assert.equal(ApiErrorResponseSchema.safeParse(value).success, false);
  }
});
