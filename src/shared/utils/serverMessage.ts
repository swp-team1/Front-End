import { ApiClientError } from '@/shared/types/api';

const VIETNAMESE_CHARS =
  /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

const FIELD_LABELS: Record<string, string> = {
  email: 'Email',
  password: 'Mật khẩu',
  newPassword: 'Mật khẩu mới',
  fullName: 'Họ và tên',
  phone: 'Số điện thoại',
  token: 'Mã xác thực',
  role: 'Vai trò',
  accountStatus: 'Trạng thái tài khoản',
  fitnessGoal: 'Mục tiêu tập luyện',
  experienceLevel: 'Trình độ',
  specialization: 'Chuyên môn',
  bio: 'Giới thiệu',
  name: 'Tên',
  price: 'Giá',
  durationDays: 'Thời hạn',
  sessionLimit: 'Số buổi',
  sessionDurationMinutes: 'Thời lượng buổi',
  subject: 'Tiêu đề',
  description: 'Nội dung',
  resolutionNote: 'Ghi chú xử lý',
};

const VALIDATION_EXACT_TRANSLATIONS: Record<string, string> = {
  'Email is required': 'Vui lòng nhập email.',
  'Email must be valid': 'Email không hợp lệ.',
  'Email must not exceed 255 characters': 'Email không được vượt quá 255 ký tự.',
  'Email is already registered': 'Email đã được đăng ký. Vui lòng dùng email khác.',
  'Password is required': 'Vui lòng nhập mật khẩu.',
  'New password is required': 'Vui lòng nhập mật khẩu mới.',
  'Password must be between 8 and 72 characters': 'Mật khẩu phải có từ 8 đến 72 ký tự.',
  'Full name is required': 'Vui lòng nhập họ và tên.',
  'Full name must not exceed 150 characters': 'Họ và tên không được vượt quá 150 ký tự.',
  'Full name must be between 1 and 150 characters': 'Họ và tên phải có từ 1 đến 150 ký tự.',
  'Phone is required': 'Vui lòng nhập số điện thoại.',
  'Phone number is required': 'Vui lòng nhập số điện thoại.',
  'Phone must not exceed 30 characters': 'Số điện thoại không được vượt quá 30 ký tự.',
  'Phone number must not exceed 30 characters': 'Số điện thoại không được vượt quá 30 ký tự.',
  'Phone must be valid': 'Số điện thoại không hợp lệ.',
  'Phone number is invalid': 'Số điện thoại không hợp lệ.',
  'Invalid phone number': 'Số điện thoại không hợp lệ.',
  'Phone is already registered': 'Số điện thoại đã được đăng ký. Vui lòng dùng số khác.',
  'Phone number is already registered': 'Số điện thoại đã được đăng ký. Vui lòng dùng số khác.',
  'Phone number already exists': 'Số điện thoại đã được đăng ký. Vui lòng dùng số khác.',
  'Reset token is required': 'Vui lòng nhập mã xác thực.',
  'Token is required': 'Vui lòng nhập mã xác thực.',
  'Role is required': 'Vui lòng chọn vai trò.',
  'Fitness goal must not exceed 255 characters':
    'Mục tiêu tập luyện không được vượt quá 255 ký tự.',
  'Experience level must not exceed 50 characters': 'Trình độ không được vượt quá 50 ký tự.',
  'Specialization must not exceed 255 characters': 'Chuyên môn không được vượt quá 255 ký tự.',
  'Invalid value': 'Giá trị không hợp lệ.',
  'must not be blank': 'Vui lòng nhập thông tin này.',
  'must not be null': 'Vui lòng nhập thông tin này.',
  'must not be empty': 'Vui lòng nhập thông tin này.',
  'must be a well-formed email address': 'Email không hợp lệ.',
};

const COMMON_SERVER_ERRORS: Record<string, string> = {
  'Email is already registered': 'Email đã được đăng ký. Vui lòng dùng email khác hoặc đăng nhập.',
  'Phone is already registered': 'Số điện thoại đã được đăng ký. Vui lòng dùng số điện thoại khác.',
  'Phone number is already registered':
    'Số điện thoại đã được đăng ký. Vui lòng dùng số điện thoại khác.',
  'Phone number already exists': 'Số điện thoại đã được đăng ký. Vui lòng dùng số điện thoại khác.',
  'Phone already exists': 'Số điện thoại đã được đăng ký. Vui lòng dùng số điện thoại khác.',
  'Data integrity conflict': 'Dữ liệu bị trùng hoặc xung đột trong hệ thống. Vui lòng kiểm tra lại.',
  'Validation failed': 'Thông tin nhập chưa hợp lệ. Vui lòng kiểm tra lại.',
  'Invalid email or password': 'Email hoặc mật khẩu không đúng.',
  'Account is locked': 'Tài khoản đã bị khóa. Vui lòng liên hệ trung tâm.',
  'Account is inactive': 'Tài khoản hiện đang ngừng hoạt động.',
  'Account is no longer available': 'Tài khoản không còn khả dụng.',
  'Email is not verified. Please verify your email with OTP before logging in':
    'Email chưa được xác thực. Vui lòng xác thực mã OTP trong email trước khi đăng nhập.',
  'Invalid or expired password reset token':
    'Mã đặt lại mật khẩu không đúng hoặc đã hết hạn. Vui lòng yêu cầu mã mới.',
  'Account cannot reset password in its current state':
    'Tài khoản hiện không thể đặt lại mật khẩu.',
  'Invalid or expired OTP code': 'Mã xác thực không đúng hoặc đã hết hạn.',
  'Maximum OTP attempts exceeded; please request a new code':
    'Bạn đã nhập sai mã quá số lần quy định. Vui lòng yêu cầu mã mới.',
  'Invalid refresh token': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  'Refresh token has expired': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  'Refresh token has been revoked': 'Phiên đăng nhập đã bị thu hồi. Vui lòng đăng nhập lại.',
  'Receptionists can only create MEMBER accounts': 'Lễ tân chỉ được tạo tài khoản thành viên.',
  'You cannot change your own role': 'Bạn không thể tự thay đổi vai trò của chính mình.',
  'You cannot change your own account status':
    'Bạn không thể tự thay đổi trạng thái tài khoản của chính mình.',
  'You cannot delete your own account': 'Bạn không thể tự xóa tài khoản của chính mình.',
  'Malformed JSON request': 'Dữ liệu gửi lên không đúng định dạng.',
  'Access denied': 'Bạn không có quyền thực hiện thao tác này.',
  'Access Denied': 'Bạn không có quyền thực hiện thao tác này.',
  'Authentication failed': 'Xác thực không thành công. Vui lòng đăng nhập lại.',
  'Resource not found': 'Không tìm thấy dữ liệu yêu cầu.',
  'Internal server error': 'Máy chủ gặp sự cố. Vui lòng thử lại sau.',
  'Unexpected network error': 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.',
  'A pending subscription already exists for this member':
    'Hội viên đang có một gói chờ thanh toán. Vui lòng hoàn tất hoặc hủy gói đó trước.',
  'Membership package name already exists': 'Tên gói thành viên đã tồn tại.',
  'Membership package is inactive': 'Gói thành viên này hiện đã ngừng bán.',
  'Paid subscriptions require a positive package price': 'Giá gói thành viên phải lớn hơn 0.',
  'A resolution note is required': 'Vui lòng nhập ghi chú xử lý trước khi hoàn tất phiếu.',
  'Support requests must belong to a member': 'Phiếu hỗ trợ phải thuộc về một hội viên.',
  'Assigned staff must be MANAGER or RECEPTIONIST':
    'Nhân viên phụ trách phải là Quản lý hoặc Lễ tân.',
};

const COMMON_SERVER_PATTERNS: readonly [RegExp, string][] = [
  [
    /phone.*already\s*(registered|exists|in use|taken)|duplicate.*phone/i,
    'Số điện thoại đã được đăng ký. Vui lòng dùng số điện thoại khác.',
  ],
  [
    /email.*already\s*(registered|exists|in use|taken)|duplicate.*email/i,
    'Email đã được đăng ký. Vui lòng dùng email khác hoặc đăng nhập.',
  ],
  [
    /email is not verified/i,
    'Email chưa được xác thực. Vui lòng xác thực mã OTP trong email trước khi đăng nhập.',
  ],
  [/invalid phone|phone.*(invalid|format|pattern)/i, 'Số điện thoại không hợp lệ.'],
  [/cannot change.*own role/i, 'Bạn không thể tự thay đổi vai trò của chính mình.'],
  [
    /cannot (change|update|lock|deactivate).*own.*status/i,
    'Bạn không thể tự thay đổi trạng thái tài khoản của chính mình.',
  ],
  [/cannot delete.*own/i, 'Bạn không thể tự xóa tài khoản của chính mình.'],
];

/**
 * Việt hóa thông báo lỗi validation theo từng trường trả về từ Bean Validation của BE,
 * giữ nguyên API contract (chỉ dịch ở tầng hiển thị FE).
 */
export function localizeValidationMessage(
  rawMessage: string,
  field?: string,
  fallback?: string,
): string {
  const trimmed = rawMessage.trim();
  if (!trimmed) return fallback ?? 'Giá trị không hợp lệ.';
  if (VIETNAMESE_CHARS.test(trimmed)) return trimmed;

  const exact = VALIDATION_EXACT_TRANSLATIONS[trimmed];
  if (exact) return exact;

  const fieldLabel = field ? FIELD_LABELS[field] : undefined;

  if (/phone.*already\s*(registered|exists|in use|taken)|duplicate.*phone/i.test(trimmed)) {
    return 'Số điện thoại đã được đăng ký. Vui lòng dùng số khác.';
  }
  if (/email.*already\s*(registered|exists|in use|taken)|duplicate.*email/i.test(trimmed)) {
    return 'Email đã được đăng ký. Vui lòng dùng email khác.';
  }
  if (/invalid phone|phone.*(invalid|format|pattern)/i.test(trimmed)) {
    return 'Số điện thoại không hợp lệ.';
  }
  if (/email.*(valid|format|well-formed)/i.test(trimmed)) {
    return 'Email không hợp lệ.';
  }

  const maxMatch = /must not exceed (\d+) characters/i.exec(trimmed);
  if (maxMatch) {
    return fieldLabel
      ? `${fieldLabel} không được vượt quá ${maxMatch[1]} ký tự.`
      : `Không được vượt quá ${maxMatch[1]} ký tự.`;
  }

  const betweenCharsMatch = /must be between (\d+) and (\d+) characters/i.exec(trimmed);
  if (betweenCharsMatch) {
    return fieldLabel
      ? `${fieldLabel} phải có từ ${betweenCharsMatch[1]} đến ${betweenCharsMatch[2]} ký tự.`
      : `Độ dài phải từ ${betweenCharsMatch[1]} đến ${betweenCharsMatch[2]} ký tự.`;
  }

  const sizeMatch = /size must be between (\d+) and (\d+)/i.exec(trimmed);
  if (sizeMatch) {
    return fieldLabel
      ? `${fieldLabel} phải có từ ${sizeMatch[1]} đến ${sizeMatch[2]} ký tự.`
      : `Độ dài phải từ ${sizeMatch[1]} đến ${sizeMatch[2]} ký tự.`;
  }

  if (/is required$/i.test(trimmed) || /^must not be (blank|null|empty)$/i.test(trimmed)) {
    return fieldLabel ? `Vui lòng nhập ${fieldLabel.toLowerCase()}.` : 'Vui lòng nhập thông tin này.';
  }

  return fallback ?? trimmed;
}

/**
 * BE trả message tiếng Anh. Mỗi module đưa vào bảng dịch các câu mà service của module đó trả về;
 * các thông báo phổ biến (trùng email/SĐT, validation, tài khoản, mạng...) được dịch tập trung.
 */
export function serverMessage(
  error: unknown,
  translations: Record<string, string> = {},
  fallback = 'Có lỗi xảy ra. Vui lòng thử lại.',
): string {
  if (!(error instanceof ApiClientError)) {
    if (error instanceof Error) {
      if (error.message === 'Network Error') {
        return 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.';
      }
      if (error.message.startsWith('timeout of')) {
        return 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.';
      }
    }
    return fallback;
  }

  if (error.message === 'Network Error') {
    return 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.';
  }
  if (error.message.startsWith('timeout of')) {
    return 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.';
  }
  // ResourceNotFoundException của BE: "Member not found with identifier: 99".
  const missing = /^(.+) not found with identifier: /.exec(error.message);
  if (missing) {
    return (
      translations[`${missing[1]} not found`] ?? 'Không tìm thấy dữ liệu này. Có thể đã bị xóa.'
    );
  }

  if (translations[error.message]) {
    return translations[error.message];
  }
  if (COMMON_SERVER_ERRORS[error.message]) {
    return COMMON_SERVER_ERRORS[error.message];
  }
  const matchedPattern = COMMON_SERVER_PATTERNS.find(([pattern]) => pattern.test(error.message));
  if (matchedPattern) {
    return matchedPattern[1];
  }
  return error.message || fallback;
}
