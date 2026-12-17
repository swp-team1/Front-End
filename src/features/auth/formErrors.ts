import type { FieldPath, FieldValues, UseFormSetError } from 'react-hook-form';
import { ApiClientError } from '@/shared/types/api';

export function authFormError<Values extends FieldValues>(
  error: unknown,
  fields: readonly FieldPath<Values>[],
  setError: UseFormSetError<Values>,
  fallback: string,
  fieldMessages?: Partial<Record<FieldPath<Values>, string>>,
): string {
  if (!(error instanceof ApiClientError)) return fallback;

  for (const detail of error.errors ?? []) {
    const field = fields.find((name) => name === detail.field);
    if (field)
      setError(field, {
        type: 'server',
        message: fieldMessages ? (fieldMessages[field] ?? fallback) : detail.message,
      });
  }

  return fieldMessages ? fallback : error.message;
}
