import type { CreateUserInput, UserDto } from '@warehouse/shared';
import type { Scalars } from '@prisma/orm-postgres/family-contract/types';
import type { Models } from '../prisma/contract.d.js';
import { db } from '../prisma/db.js';
import { isUniqueConstraintViolation, UNIQUE_CONSTRAINT } from '../prisma/unique-constraint.js';
import { hashPassword, verifyPassword } from '../lib/crypto.js';

const USER_PUBLIC_FIELDS = ['id', 'email', 'name', 'role', 'isActive', 'createdAt', 'updatedAt'] as const;

type UserRowWithoutPassword = Omit<Scalars<Models.public_User>, 'passwordHash'>;

export type AuthenticateUserResult =
  | { ok: true; user: UserDto }
  | { ok: false; reason: 'invalid_credentials' | 'inactive_user' };

export type CreateUserResult =
  | { ok: true; user: UserDto }
  | { ok: false; reason: 'email_taken' };

export function toUserDto(row: UserRowWithoutPassword): UserDto {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function authenticateUser(
  email: string,
  password: string,
): Promise<AuthenticateUserResult> {
  const user = await db.orm.public.User.where({ email }).first();
  if (!user) {
    return { ok: false, reason: 'invalid_credentials' };
  }

  const passwordValid = verifyPassword(password, user.passwordHash);
  if (!passwordValid) {
    return { ok: false, reason: 'invalid_credentials' };
  }

  if (!user.isActive) {
    return { ok: false, reason: 'inactive_user' };
  }

  return { ok: true, user: toUserDto(user) };
}

export async function getActiveUserById(id: string): Promise<UserDto | null> {
  const user = await db.orm.public.User.select(...USER_PUBLIC_FIELDS)
    .where({ id })
    .first();

  if (!user || !user.isActive) {
    return null;
  }

  return toUserDto(user);
}

export async function listUsers(): Promise<UserDto[]> {
  const users = await db.orm.public.User.select(...USER_PUBLIC_FIELDS)
    .orderBy((u) => u.createdAt.asc())
    .all();

  return users.map(toUserDto);
}

export async function createUser(
  input: CreateUserInput,
): Promise<CreateUserResult> {
  const existing = await db.orm.public.User.select('id')
    .where({ email: input.email })
    .first();

  if (existing) {
    return { ok: false, reason: 'email_taken' };
  }

  try {
    const created = await db.orm.public.User.select(...USER_PUBLIC_FIELDS).create({
      email: input.email,
      name: input.name,
      passwordHash: hashPassword(input.password),
      role: input.role,
      isActive: input.isActive,
    });

    return { ok: true, user: toUserDto(created) };
  } catch (error: unknown) {
    if (isUniqueConstraintViolation(error, UNIQUE_CONSTRAINT.USER_EMAIL)) {
      return { ok: false, reason: 'email_taken' };
    }
    throw error;
  }
}
