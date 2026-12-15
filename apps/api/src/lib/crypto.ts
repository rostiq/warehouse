import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';
import type { CookieOptions } from 'express';
import { UserRoleSchema, type UserRole } from '@warehouse/shared';

export const SESSION_COOKIE_NAME = 'warehouse_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

const SCRYPT_KEY_LENGTH = 64;
const DEV_FALLBACK_SECRET =
  'dev-only-warehouse-session-secret-do-not-use-in-production';

export interface SessionPayload {
  sub: string;
  role: UserRole;
  iat: number;
  exp: number;
}

function getSessionSecret(): string {
  const configured =
    process.env.SESSION_SECRET?.trim() || process.env.JWT_SECRET?.trim();

  if (configured) {
    return configured;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'SESSION_SECRET or JWT_SECRET must be configured in production',
    );
  }

  return DEV_FALLBACK_SECRET;
}

/**
 * Hashes a plain-text password using Node's built-in scrypt with a random 16-byte salt.
 * Format: `<hexSalt>:<hexDerivedKey>`.
 */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = scryptSync(password, salt, SCRYPT_KEY_LENGTH).toString(
    'hex',
  );
  return `${salt}:${derivedKey}`;
}

/**
 * Verifies a password against a stored `<hexSalt>:<hexDerivedKey>` hash
 * using constant-time comparison (`timingSafeEqual`).
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) {
    return false;
  }

  const [salt, keyHex] = parts;
  if (!salt || !keyHex) {
    return false;
  }

  const storedBuffer = Buffer.from(keyHex, 'hex');
  const derivedBuffer = scryptSync(password, salt, SCRYPT_KEY_LENGTH);

  if (storedBuffer.length !== derivedBuffer.length) {
    return false;
  }

  return timingSafeEqual(storedBuffer, derivedBuffer);
}

/**
 * Signs an HMAC-SHA256 session token (`<base64urlPayload>.<base64urlSignature>`).
 */
export function signSessionToken(
  userId: string,
  role: UserRole,
  ttlSeconds: number = SESSION_TTL_SECONDS,
): string {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    sub: userId,
    role,
    iat: nowSeconds,
    exp: nowSeconds + ttlSeconds,
  };

  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url',
  );
  const signature = createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');

  return `${encodedPayload}.${signature}`;
}

function isSessionPayloadRecord(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Verifies token signature (timing-safe), payload structure, and expiration.
 * Returns `null` for any invalid, tampered, or expired token.
 */
export function verifySessionToken(token: string): SessionPayload | null {
  const dotIndex = token.indexOf('.');
  if (dotIndex <= 0 || dotIndex === token.length - 1) {
    return null;
  }

  const encodedPayload = token.slice(0, dotIndex);
  const providedSig = token.slice(dotIndex + 1);

  if (providedSig.includes('.')) {
    return null;
  }

  const expectedSig = createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');

  const providedBuffer = Buffer.from(providedSig, 'utf8');
  const expectedBuffer = Buffer.from(expectedSig, 'utf8');

  if (
    providedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    return null;
  }

  let parsed: unknown;
  try {
    const json = Buffer.from(encodedPayload, 'base64url').toString('utf8');
    parsed = JSON.parse(json) as unknown;
  } catch {
    return null;
  }

  if (!isSessionPayloadRecord(parsed)) {
    return null;
  }

  const { sub, role, iat, exp } = parsed;
  const parsedRole = UserRoleSchema.safeParse(role);

  if (
    typeof sub !== 'string' ||
    sub.length === 0 ||
    !parsedRole.success ||
    typeof iat !== 'number' ||
    !Number.isFinite(iat) ||
    typeof exp !== 'number' ||
    !Number.isFinite(exp)
  ) {
    return null;
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (exp <= nowSeconds) {
    return null;
  }

  return {
    sub,
    role: parsedRole.data,
    iat,
    exp,
  };
}

/**
 * Parses the HTTP `Cookie` header into a key/value map without external middleware.
 */
export function parseCookies(
  cookieHeader: string | undefined,
): Record<string, string> {
  if (!cookieHeader) {
    return {};
  }

  const cookies: Record<string, string> = {};
  for (const pair of cookieHeader.split(';')) {
    const eqIndex = pair.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }

    const key = pair.slice(0, eqIndex).trim();
    const rawValue = pair.slice(eqIndex + 1).trim();
    if (!key) {
      continue;
    }

    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  }

  return cookies;
}

export function getSessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS * 1000,
  };
}

export function getClearSessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
}
