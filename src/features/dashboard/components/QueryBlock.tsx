import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { ErrorState, LoadingRows } from '@/shared/components/StateBlock';

interface QueryBlockProps<T> {
  query: UseQueryResult<T>;
  rows?: number;
  children: (data: T) => ReactNode;
}

/** Mỗi khối tự xử lý đang tải và lỗi, nên một API hỏng không làm hỏng cả trang. */
export function QueryBlock<T>({ query, rows, children }: QueryBlockProps<T>) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.isError) {
    return (
      <ErrorState
        message={query.error.message || 'Không tải được dữ liệu.'}
        onRetry={() => void query.refetch()}
      />
    );
  }
  return <LoadingRows rows={rows} />;
}
