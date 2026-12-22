import type { LoginInput, UserDto } from '@warehouse/shared';
import { ApiError, apiRequest } from '@/lib/api-client';

export async function fetchCurrentUser(): Promise<UserDto | null> {
  try {
    const data = await apiRequest<{ user: UserDto }>('/api/auth/me');
    return data.user;
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }
    throw error;
  }
}

export async function loginUser(input: LoginInput): Promise<UserDto> {
  const data = await apiRequest<{ user: UserDto }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.user;
}

export async function logoutUser(): Promise<void> {
  await apiRequest<{ ok: boolean }>('/api/auth/logout', {
    method: 'POST',
  });
}
