import type { UserRole } from '@warehouse/shared';
export const USER_ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Адміністратор',
  manager: 'Менеджер',
  staff: 'Комірник',
};

export function canManageCatalog(role: UserRole): boolean {
  return role === 'admin' || role === 'manager';
}
