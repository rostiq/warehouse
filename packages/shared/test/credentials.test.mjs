import test from 'node:test';
import assert from 'node:assert/strict';
import { LoginSchema, CreateUserSchema, PASSWORD_MIN_LENGTH } from '../dist/index.js';

for (const [name, schema] of [['login', LoginSchema], ['create user', CreateUserSchema]]) {
  test(`${name} shares credential validation`, () => {
    const input = { email: 'USER@example.com', name: 'Test User', password: 'x'.repeat(PASSWORD_MIN_LENGTH) };
    assert.equal(schema.parse(input).email, 'user@example.com');
    const result = schema.safeParse({ ...input, password: 'x'.repeat(PASSWORD_MIN_LENGTH - 1) });
    assert.equal(result.success, false);
    assert.equal(result.error.issues[0].message, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`);
    assert.equal(schema.safeParse({ ...input, email: 'invalid' }).success, false);
  });
}
