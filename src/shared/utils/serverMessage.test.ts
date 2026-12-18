import { describe, expect, it } from 'vitest';
import { ApiClientError } from '@/shared/types/api';
import { localizeValidationMessage, serverMessage } from '@/shared/utils/serverMessage';

describe('serverMessage & localizeValidationMessage', () => {
  it.each([
    ['Email is already registered', 'Email đã được đăng ký. Vui lòng dùng email khác hoặc đăng nhập.'],
    ['Phone is already registered', 'Số điện thoại đã được đăng ký. Vui lòng dùng số điện thoại khác.'],
    [
      'Phone number is already registered',
      'Số điện thoại đã được đăng ký. Vui lòng dùng số điện thoại khác.',
    ],
    [
      'Duplicate phone number',
      'Số điện thoại đã được đăng ký. Vui lòng dùng số điện thoại khác.',
    ],
    [
      'Data integrity conflict',
      'Dữ liệu bị trùng hoặc xung đột trong hệ thống. Vui lòng kiểm tra lại.',
    ],
    ['Validation failed', 'Thông tin nhập chưa hợp lệ. Vui lòng kiểm tra lại.'],
    ['Invalid email or password', 'Email hoặc mật khẩu không đúng.'],
    ['Account is locked', 'Tài khoản đã bị khóa. Vui lòng liên hệ trung tâm.'],
    ['Account is inactive', 'Tài khoản hiện đang ngừng hoạt động.'],
    [
      'Email is not verified. Please verify your email with OTP before logging in',
      'Email chưa được xác thực. Vui lòng xác thực mã OTP trong email trước khi đăng nhập.',
    ],
    [
      'Invalid or expired password reset token',
      'Mã đặt lại mật khẩu không đúng hoặc đã hết hạn. Vui lòng yêu cầu mã mới.',
    ],
    ['Receptionists can only create MEMBER accounts', 'Lễ tân chỉ được tạo tài khoản thành viên.'],
    ['Network Error', 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'],
    ['timeout of 30000ms exceeded', 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.'],
  ])('Việt hóa lỗi server "%s"', (raw, expected) => {
    expect(serverMessage(new ApiClientError(400, raw))).toBe(expected);
  });

  it.each([
    ['Email is required', 'email', 'Vui lòng nhập email.'],
    ['Email must be valid', 'email', 'Email không hợp lệ.'],
    ['Email must not exceed 255 characters', 'email', 'Email không được vượt quá 255 ký tự.'],
    ['Password is required', 'password', 'Vui lòng nhập mật khẩu.'],
    ['Password must be between 8 and 72 characters', 'password', 'Mật khẩu phải có từ 8 đến 72 ký tự.'],
    ['Full name is required', 'fullName', 'Vui lòng nhập họ và tên.'],
    ['Full name must not exceed 150 characters', 'fullName', 'Họ và tên không được vượt quá 150 ký tự.'],
    ['Phone must not exceed 30 characters', 'phone', 'Số điện thoại không được vượt quá 30 ký tự.'],
    ['Invalid phone number', 'phone', 'Số điện thoại không hợp lệ.'],
    ['Phone number already exists', 'phone', 'Số điện thoại đã được đăng ký. Vui lòng dùng số khác.'],
    ['size must be between 8 and 72', 'newPassword', 'Mật khẩu mới phải có từ 8 đến 72 ký tự.'],
  ])('Việt hóa lỗi validation "%s" cho trường %s', (raw, field, expected) => {
    expect(localizeValidationMessage(raw, field)).toBe(expected);
  });
});
