import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLoginAttemptLimiter } from '../../src/lib/login-attempt-limiter.ts';
import { LOGIN_LIMIT } from '../../src/lib/security.constants.ts';

test('account reservations normalize identities and expire without affecting other accounts', () => {
  let now = 0;
  const limiter = createLoginAttemptLimiter(() => now);
  for (let i = 0; i < LOGIN_LIMIT.account.attempts; i++) {
    assert.equal(limiter.reserveAccount('User@example.test'), null);
  }
  assert.equal(limiter.reserveAccount('user@example.test'), LOGIN_LIMIT.account.windowMs / 1000);
  assert.equal(limiter.reserveAccount('other@example.test'), null);
  now = LOGIN_LIMIT.account.windowMs;
  assert.equal(limiter.reserveAccount('user@example.test'), null);
});

test('successful authentication clears only the corresponding account counter', () => {
  const limiter = createLoginAttemptLimiter(() => 0);
  for (let i = 0; i < LOGIN_LIMIT.account.attempts; i++) {
    limiter.reserveAccount('a@example.test');
    limiter.reserveAccount('b@example.test');
  }
  limiter.resetAccount('A@example.test');
  assert.equal(limiter.reserveAccount('a@example.test'), null);
  assert.ok(limiter.reserveAccount('b@example.test') > 0);
});

test('process-wide quota applies even with many different login identities', () => {
  let now = 0;
  const limiter = createLoginAttemptLimiter(() => now);
  for (let i = 0; i < LOGIN_LIMIT.global.attempts; i++) {
    assert.equal(limiter.reserveGlobal(), null);
    limiter.reserveAccount(`account-${i}@example.test`);
  }
  assert.equal(limiter.reserveGlobal(), LOGIN_LIMIT.global.windowMs / 1000);
  now = LOGIN_LIMIT.global.windowMs;
  assert.equal(limiter.reserveGlobal(), null);
});


test('in-flight login admission bounds work and releases capacity exactly once', () => {
  let now = 0;
  const limiter = createLoginAttemptLimiter(() => now);
  const releases = Array.from({ length: LOGIN_LIMIT.concurrent.maxActive }, () => limiter.reserveInFlight());
  assert.ok(releases.every((release) => typeof release === 'function'));
  assert.equal(limiter.reserveInFlight(), null);
  now = LOGIN_LIMIT.global.windowMs;
  assert.equal(limiter.reserveInFlight(), null);
  releases[0]();
  releases[0]();
  const next = limiter.reserveInFlight();
  assert.equal(typeof next, 'function');
  assert.equal(limiter.reserveInFlight(), null);
  next();
  releases.slice(1).forEach((release) => release());
  assert.equal(typeof limiter.reserveInFlight(), 'function');
});
