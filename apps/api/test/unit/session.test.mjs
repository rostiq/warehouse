import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID, scryptSync } from 'node:crypto';
import { assertSessionConfiguration, getSessionCookieOptions, signSessionToken, verifySessionToken, hashPassword, verifyPassword, readSessionCookie, SESSION_COOKIE_NAME } from '../../src/lib/crypto.ts';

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


test('production session configuration fails closed before serving requests', () => {
  const previous={ NODE_ENV: process.env.NODE_ENV, SESSION_SECRET: process.env.SESSION_SECRET, JWT_SECRET: process.env.JWT_SECRET };
  try {
    process.env.NODE_ENV='production';
    delete process.env.SESSION_SECRET;
    delete process.env.JWT_SECRET;
    assert.throws(assertSessionConfiguration, /must be configured/);
    process.env.SESSION_SECRET='   ';
    assert.throws(assertSessionConfiguration, /must be configured/);
    process.env.SESSION_SECRET='dev-only-warehouse-session-secret-do-not-use-in-production';
    assert.throws(assertSessionConfiguration, /development session fallback/);
    delete process.env.SESSION_SECRET;
    process.env.JWT_SECRET='compatibility-test-key';
    assert.doesNotThrow(assertSessionConfiguration);
    process.env.SESSION_SECRET='test-primary-key';
    assert.doesNotThrow(assertSessionConfiguration);
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key]=value;
    }
  }
});

test('session cookie extraction accepts only one unambiguous raw credential', () => {
  const first = signSessionToken(randomUUID(), 'staff');
  const second = signSessionToken(randomUUID(), 'admin');
  const cookie = token => SESSION_COOKIE_NAME + '=' + token;
  assert.deepEqual(readSessionCookie(undefined), { kind: 'missing' });
  assert.deepEqual(readSessionCookie('theme=dark; locale=uk'), { kind: 'missing' });
  assert.deepEqual(readSessionCookie('theme=dark; ' + cookie(first) + '; locale=uk'), { kind: 'present', token: first });
  assert.deepEqual(readSessionCookie(cookie(second)), { kind: 'present', token: second });
  assert.deepEqual(readSessionCookie('theme=dark; \t' + cookie(first) + ' \t'), { kind: 'present', token: first });
  for (const header of [
    cookie(first) + '; ' + cookie(second),
    cookie(second) + '; ' + cookie(first),
    cookie(first) + '; ' + cookie(first),
    cookie(first) + '; ' + SESSION_COOKIE_NAME,
    SESSION_COOKIE_NAME + '; ' + cookie(second),
    cookie(first) + ', ' + cookie(second),
    cookie(''),
    cookie('"' + first + '"'),
    cookie(first.replace('.', '%2E')),
    cookie(first + '\n'),
    cookie('\u00a0' + first),
    cookie('malformed'),
    cookie('x'.repeat(1025) + '.x'),
    'theme=' + 'x'.repeat(16 * 1024) + '; ' + cookie(first),
  ]) {
    assert.deepEqual(readSessionCookie(header), { kind: 'invalid' });
  }
});

test('session verifier rejects oversized and noncanonical token shapes', () => {
  const token = signSessionToken(randomUUID(), 'staff');
  assert.equal(verifySessionToken(token + '\n'), null);
  assert.equal(verifySessionToken(token.replace('.', '%2E')), null);
  assert.equal(verifySessionToken(signSessionToken('x'.repeat(2000), 'staff')), null);
  assert.ok(verifySessionToken(token));
});
