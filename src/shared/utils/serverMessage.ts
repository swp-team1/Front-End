import { ApiClientError } from '@/shared/types/api';

/**
 * BE trả message tiếng Anh. Mỗi module đưa vào bảng dịch các câu mà service của module đó trả về;
 * câu lạ thì giữ nguyên để không che mất nguyên nhân.
 */
export function serverMessage(
  error: unknown,
  translations: Record<string, string> = {},
  fallback = 'Có lỗi xảy ra. Vui lòng thử lại.',
): string {
  if (!(error instanceof ApiClientError)) return fallback;
  if (error.message === 'Network Error')
    return 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.';
  if (error.message.startsWith('timeout of')) return 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.';
  // ResourceNotFoundException của BE: "Member not found with identifier: 99".
  const missing = /^(.+) not found with identifier: /.exec(error.message);
  if (missing) {
    return (
      translations[`${missing[1]} not found`] ?? 'Không tìm thấy dữ liệu này. Có thể đã bị xóa.'
    );
  }
  return translations[error.message] ?? error.message;
}
