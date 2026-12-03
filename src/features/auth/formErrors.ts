import type { FieldPath, FieldValues, UseFormSetError } from 'react-hook-form';
import { ApiClientError } from '@/shared/types/api';

export function authFormError<Values extends FieldValues>(
  error: unknown,
  fields: readonly FieldPath<Values>[],
  setError: UseFormSetError<Values>,
  fallback: string,
): string {
  if (!(error instanceof ApiClientError)) return fallback;

  for (const detail of error.errors ?? []) {
    const field = fields.find((name) => name === detail.field);
    if (field) setError(field, { type: 'server', message: detail.message });
  }

  return error.message;
}
