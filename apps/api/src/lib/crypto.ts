import {
  createHmac,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from 'node:crypto';
import type { CookieOptions } from 'express';
import { UserRoleSchema, type UserRole } from '@warehouse/shared';

export const SESSION_COOKIE_NAME = 'warehouse_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

const SESSION_TOKEN_MAX_LENGTH = 1_024;
const COOKIE_HEADER_MAX_LENGTH = 16 * 1_024;
const SESSION_TOKEN_PATTERN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const COOKIE_OPTIONAL_WHITESPACE = /^[ \t]+|[ \t]+$/g;

const SCRYPT_KEY_LENGTH = 64;
const PASSWORD_SALT_BYTES = 16;
const MISSING_PASSWORD_SALT = "missing-user-verification";
const MISSING_PASSWORD_KEY = Buffer.alloc(SCRYPT_KEY_LENGTH);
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
    if (process.env.NODE_ENV === 'production' && configured === DEV_FALLBACK_SECRET) {
      throw new Error('The development session fallback cannot be used in production');
    }
    return configured;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'SESSION_SECRET or JWT_SECRET must be configured in production',
    );
  }

  return DEV_FALLBACK_SECRET;
}

export function assertSessionConfiguration(): void {
  getSessionSecret();
}

function derivePassword(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, SCRYPT_KEY_LENGTH, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(PASSWORD_SALT_BYTES).toString('hex');
  const derivedKey = await derivePassword(password, salt);
  return `${salt}:${derivedKey.toString('hex')}`;
}

function parsePasswordHash(storedHash: string | null) {
  const parts = storedHash?.split(':') ?? [];
  const [salt, keyHex] = parts;
  if (parts.length !== 2 || !salt || !keyHex ||
      keyHex.length !== SCRYPT_KEY_LENGTH * 2 || !/^[a-f0-9]+$/i.test(keyHex)) {
    return null;
  }
  return { salt, key: Buffer.from(keyHex, 'hex') };
}

export async function verifyPassword(password: string, storedHash: string | null): Promise<boolean> {
  const stored = parsePasswordHash(storedHash);
  const derived = await derivePassword(password, stored?.salt ?? MISSING_PASSWORD_SALT);
  const matches = timingSafeEqual(stored?.key ?? MISSING_PASSWORD_KEY, derived);
  return stored !== null && matches;
}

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

function isSessionTokenShape(token: string): boolean {
  return token.length <= SESSION_TOKEN_MAX_LENGTH && token === token.trim() &&
    SESSION_TOKEN_PATTERN.test(token);
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!isSessionTokenShape(token)) return null;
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

export type SessionCookie =
  | { kind: 'missing' }
  | { kind: 'invalid' }
  | { kind: 'present'; token: string };

export function readSessionCookie(cookieHeader: string | undefined): SessionCookie {
  if (!cookieHeader) return { kind: 'missing' };
  if (cookieHeader.length > COOKIE_HEADER_MAX_LENGTH) return { kind: 'invalid' };

  let token: string | undefined;
  for (const pair of cookieHeader.split(';')) {
    const equals = pair.indexOf('=');
    const name = (equals < 0 ? pair : pair.slice(0, equals)).replace(COOKIE_OPTIONAL_WHITESPACE, '');
    if (name !== SESSION_COOKIE_NAME) continue;
    if (equals < 0 || token !== undefined) return { kind: 'invalid' };
    const value = pair.slice(equals + 1).replace(COOKIE_OPTIONAL_WHITESPACE, '');
    if (!isSessionTokenShape(value)) return { kind: 'invalid' };
    token = value;
  }

  return token === undefined ? { kind: 'missing' } : { kind: 'present', token };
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
