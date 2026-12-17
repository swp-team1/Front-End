import type { FieldPath, FieldValues, UseFormSetError } from 'react-hook-form';
import { ApiClientError } from '@/shared/types/api';
import { localizeValidationMessage, serverMessage } from '@/shared/utils/serverMessage';

const VIETNAMESE_CHARS =
  /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

export function authFormError<Values extends FieldValues>(
  error: unknown,
  fields: readonly FieldPath<Values>[],
  setError: UseFormSetError<Values>,
  fallback: string,
  fieldMessages?: Partial<Record<FieldPath<Values>, string>>,
): string {
  if (!(error instanceof ApiClientError)) {
    return serverMessage(error, {}, fallback);
  }

  for (const detail of error.errors ?? []) {
    const field = fields.find((name) => name === detail.field);
    if (field) {
      const translated = localizeValidationMessage(
        detail.message,
        detail.field,
        fieldMessages?.[field] ?? fallback,
      );
      setError(field, {
        type: 'server',
        message: VIETNAMESE_CHARS.test(translated)
          ? translated
          : (fieldMessages?.[field] ?? fallback),
      });
    }
  }

  if (error.message === 'Validation failed') {
    return fallback;
  }

  const localized = serverMessage(error, {}, fallback);
  return VIETNAMESE_CHARS.test(localized) ? localized : fallback;
}
