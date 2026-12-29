import { useState } from 'react';
import { API_ERROR_CODE, API_ERROR_MESSAGE, type ApiErrorCode } from '@warehouse/shared';
import { ApiError } from '@/lib/api-client';
import { INVALID_API_RESPONSE_MESSAGE } from '@/lib/api.constants';
import type { Messages } from './messages';
import { LANGUAGE, type Language } from './language.constants';
import { useLanguage } from './useLanguage';

const ukrainianApiErrors = {
  [API_ERROR_CODE.VALIDATION_FAILED]: "Перевірте введені дані",
  [API_ERROR_CODE.INVALID_JSON]: "Некоректний JSON",
  [API_ERROR_CODE.REQUEST_TOO_LARGE]: "Розмір запиту перевищує дозволений",
  [API_ERROR_CODE.DATABASE_UNAVAILABLE]: "База даних недоступна",
  [API_ERROR_CODE.NOT_FOUND]: "Ресурс не знайдено",
  [API_ERROR_CODE.INTERNAL_ERROR]: "Внутрішня помилка сервера",
  [API_ERROR_CODE.AUTH_REQUIRED]: "Увійдіть у систему",
  [API_ERROR_CODE.INVALID_SESSION]: "Сесія недійсна або завершилася",
  [API_ERROR_CODE.INACTIVE_SESSION]: "Сесія недійсна або неактивна",
  [API_ERROR_CODE.INSUFFICIENT_PERMISSIONS]: "Недостатньо прав",
  [API_ERROR_CODE.ACCOUNT_DEACTIVATED]: "Обліковий запис деактивовано",
  [API_ERROR_CODE.INVALID_CREDENTIALS]: "Неправильна електронна адреса або пароль",
  [API_ERROR_CODE.LOGIN_RATE_LIMITED]: "Забагато спроб входу. Спробуйте пізніше",
  [API_ERROR_CODE.CSRF_REJECTED]: "Джерело запиту не дозволено",
  [API_ERROR_CODE.SKU_TAKEN]: "Айтем із таким SKU уже існує",
  [API_ERROR_CODE.LOCATION_NOT_FOUND]: "Локацію не знайдено",
  [API_ERROR_CODE.PARENT_ITEM_NOT_FOUND]: "Батьківський айтем не знайдено",
  [API_ERROR_CODE.CYCLIC_PARENT]: "Виявлено циклічну вкладеність айтемів",
  [API_ERROR_CODE.LOCATION_CODE_TAKEN]: "Локація з таким кодом уже існує",
  [API_ERROR_CODE.PARENT_LOCATION_NOT_FOUND]: "Батьківську локацію не знайдено",
  [API_ERROR_CODE.ITEM_NOT_FOUND]: "Айтем не знайдено",
  [API_ERROR_CODE.SOURCE_LOCATION_NOT_FOUND]: "Локацію відправлення не знайдено",
  [API_ERROR_CODE.DESTINATION_LOCATION_NOT_FOUND]: "Локацію призначення не знайдено",
  [API_ERROR_CODE.PERFORMER_NOT_FOUND]: "Виконавця не знайдено",
  [API_ERROR_CODE.SOURCE_LOCATION_MISMATCH]: "Айтем відсутній у вказаній локації відправлення",
  [API_ERROR_CODE.FULL_TRANSFER_REQUIRED]: "Переміщення можливе лише для всього залишку айтема",
  [API_ERROR_CODE.RECEIPT_LOCATION_MISMATCH]: "За наявності залишку надходження можливе лише в поточну локацію",
  [API_ERROR_CODE.INSUFFICIENT_STOCK]: "Недостатньо запасів для проведення руху",
  [API_ERROR_CODE.STOCK_QUANTITY_OUT_OF_RANGE]: "Кількість або зміна залишку виходить за межі допустимої точності",
  [API_ERROR_CODE.STOCK_MOVE_OPERATION_CONFLICT]: "Ідентифікатор руху вже використано з іншими даними. Перевірте історію рухів.",
  [API_ERROR_CODE.EMAIL_TAKEN]: "Користувач із таким email уже існує",
  [API_ERROR_CODE.DEMO_UNAVAILABLE]: "Деморежим наразі недоступний",
} satisfies Record<ApiErrorCode, string>;

const ukrainianErrors = new Map<string, string>(
  Object.values(API_ERROR_CODE).map((code) => [API_ERROR_MESSAGE[code], ukrainianApiErrors[code]]),
);

const ukrainianValidationErrors = new Map<string, string>([
  [INVALID_API_RESPONSE_MESSAGE, 'Некоректна відповідь сервера. Оновіть сторінку перед повторною спробою.'],
  ['Invalid email address', 'Введіть коректну електронну адресу'],
  ['Password must be at least 8 characters', 'Пароль має містити щонайменше 8 символів'],
  ['Location code is required', 'Введіть код локації'],
  ['Location name is required', 'Введіть назву локації'],
  ['SKU is required', 'Введіть SKU'],
  ['Item name is required', 'Введіть назву айтема'],
  ['Unit of measure is required', 'Введіть одиницю виміру'],
  ['Quantity cannot be negative', 'Кількість не може бути від’ємною'],
  ['Quantity must be greater than 0', 'Кількість має бути більшою за нуль'],
  ['At least one of fromLocationId or toLocationId must be provided', 'Вкажіть локацію відправлення або призначення'],
  ['Source and destination locations must be different', 'Локації відправлення та призначення мають відрізнятися'],
]);

function translate(message: string, language: Language) {
  return language === LANGUAGE.UK
    ? (ukrainianValidationErrors.get(message) ?? ukrainianErrors.get(message) ?? message)
    : message;
}

export function getErrorMessage(error: unknown, language: Language) {
  if (!(error instanceof ApiError)) return null;
  if (error.code && error.code !== API_ERROR_CODE.VALIDATION_FAILED) {
    return language === LANGUAGE.UK ? ukrainianApiErrors[error.code] : API_ERROR_MESSAGE[error.code];
  }
  return translate(error.message, language);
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
        ? (ukrainianValidationErrors.get(issue.message) ?? ukrainianErrors.get(issue.message))
        : issue.message;
  return { formError: message ?? t[issue.fallback], setFormError };
}
