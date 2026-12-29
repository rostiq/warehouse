import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID, scryptSync } from 'node:crypto';
import { getSessionCookieOptions, signSessionToken, verifySessionToken, hashPassword, verifyPassword } from '../../src/lib/crypto.ts';

test('session tokens reject tampering and expired sessions', () => {
  const id = randomUUID();
  const token = signSessionToken(id, 'staff');
  assert.equal(verifySessionToken(token)?.sub, id);
  assert.equal(verifySessionToken(token)?.role, 'staff');
  const [payload, signature] = token.split('.');
  const modified = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(payload, 'base64url').toString()), role: 'admin' })).toString('base64url');
  assert.equal(verifySessionToken(`${modified}.${signature}`), null);
  assert.equal(verifySessionToken(signSessionToken(id, 'staff', -1)), null);
});

test('production session cookies are secure and passwords are independently salted', async () => {
  const previous = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = 'production';
    const options = getSessionCookieOptions();
    assert.equal(options.httpOnly, true);
    assert.equal(options.secure, true);
    assert.equal(options.sameSite, 'lax');
    assert.equal(options.path, '/');
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
  const password = 'test-password';
  const first = await hashPassword(password);
  const second = await hashPassword(password);
  assert.notEqual(first, second);
  assert.equal(await verifyPassword(password, first), true);
  assert.equal(await verifyPassword('incorrect', first), false);
  assert.equal(await verifyPassword(password, null), false);
  assert.equal(await verifyPassword(password, first + 'x'), false);
  assert.equal(await verifyPassword(password, 'malformed'), false);
  const oldSalt = 'legacy-test-salt';
  const oldHash = oldSalt + ':' + scryptSync(password, oldSalt, 64).toString('hex');
  assert.equal(await verifyPassword(password, oldHash), true);
});
