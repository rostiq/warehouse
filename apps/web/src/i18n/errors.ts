import { useState } from 'react';
import { STOCK_MOVE_ERROR } from '@warehouse/shared';
import { ApiError } from '@/lib/api-client';
import { INVALID_API_RESPONSE_MESSAGE } from '@/lib/api.constants';
import type { Messages } from './messages';
import { LANGUAGE, type Language } from './language.constants';
import { useLanguage } from './useLanguage';

const ukrainianErrors = new Map<string, string>([
  [INVALID_API_RESPONSE_MESSAGE, 'Некоректна відповідь сервера. Оновіть сторінку перед повторною спробою.'],
  ['Invalid email address', 'Введіть коректну електронну адресу'],
  [
    'Password must be at least 8 characters',
    'Пароль має містити щонайменше 8 символів',
  ],
  ['Demo unavailable', 'Деморежим наразі недоступний'],
  ['Invalid email or password', 'Неправильна електронна адреса або пароль'],
  ['Account is deactivated', 'Обліковий запис деактивовано'],
  ['Authentication required', 'Увійдіть у систему'],
  ['Invalid or expired session', 'Сесія недійсна або завершилася'],
  ['Invalid or inactive user session', 'Сесія недійсна або неактивна'],
  ['Insufficient permissions', 'Недостатньо прав'],
  ['Location code is required', 'Введіть код локації'],
  ['Location name is required', 'Введіть назву локації'],
  ['Location code already exists', 'Локація з таким кодом уже існує'],
  ['Parent location not found', 'Батьківську локацію не знайдено'],
  ['Location not found', 'Локацію не знайдено'],
  ['SKU is required', 'Введіть SKU'],
  ['Item name is required', 'Введіть назву айтема'],
  ['Unit of measure is required', 'Введіть одиницю виміру'],
  ['Quantity cannot be negative', 'Кількість не може бути від’ємною'],
  ['Item SKU already exists', 'Айтем із таким SKU уже існує'],
  ['Parent item not found', 'Батьківський айтем не знайдено'],
  [
    'Cyclic parent item nesting detected',
    'Виявлено циклічну вкладеність айтемів',
  ],
  ['Item not found', 'Айтем не знайдено'],
  ['Source location not found', 'Локацію відправлення не знайдено'],
  ['Destination location not found', 'Локацію призначення не знайдено'],
  ['Performing user not found', 'Виконавця не знайдено'],
  [
    'Item is not currently stored at the specified source location',
    'Айтем відсутній у вказаній локації відправлення',
  ],
  [
    'Insufficient stock: negative item quantity is not allowed',
    'Недостатньо запасів для проведення руху',
  ],
  [STOCK_MOVE_ERROR.FULL_TRANSFER_REQUIRED, 'Переміщення можливе лише для всього залишку айтема'],
  [STOCK_MOVE_ERROR.RECEIPT_LOCATION_MISMATCH, 'За наявності залишку надходження можливе лише в поточну локацію'],
  ['Quantity must be greater than 0', 'Кількість має бути більшою за нуль'],
  [
    'At least one of fromLocationId or toLocationId must be provided',
    'Вкажіть локацію відправлення або призначення',
  ],
  [
    'Source and destination locations must be different',
    'Локації відправлення та призначення мають відрізнятися',
  ],
]);

function translate(message: string, language: Language) {
  return language === LANGUAGE.UK
    ? (ukrainianErrors.get(message) ?? message)
    : message;
}

export function getErrorMessage(error: unknown, language: Language) {
  return error instanceof ApiError ? translate(error.message, language) : null;
}

type FallbackKey = Extract<
  keyof Messages,
  `check${string}` | `${string}Failed` | 'chooseLocation'
>;

type FormError =
  | { message: string | undefined; fallback: FallbackKey }
  | { error: unknown; fallback: FallbackKey };

export function useFormError() {
  const { language, t } = useLanguage();
  const [issue, setFormError] = useState<FormError | null>(null);
  if (!issue) {
    return { formError: null, setFormError };
  }

  const message =
    'error' in issue
      ? getErrorMessage(issue.error, language)
      : issue.message && language === LANGUAGE.UK
        ? ukrainianErrors.get(issue.message)
        : issue.message;
  return { formError: message ?? t[issue.fallback], setFormError };
}
