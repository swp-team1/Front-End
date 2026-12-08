import { beforeEach, describe, expect, it } from 'vitest';
import { UserRole } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import {
  DEMO_USERS,
  mockLogin,
  mockLogout,
  mockRefresh,
  mockRegister,
  resetAuthMock,
} from '@/mocks/authMock';

describe('authMock (in-memory registration, login & refresh)', () => {
  beforeEach(() => {
    resetAuthMock();
    sessionStorage.clear();
    window.localStorage?.clear();
  });

  it('lưu tài khoản đăng ký trong bộ nhớ mock, chuẩn hóa email và cho phép đăng nhập lại bằng đúng mật khẩu', async () => {
    const reg = await mockRegister({
      fullName: '  Nguyễn Học Viên Mới  ',
      email: '  New.Member@SportCenter.VN  ',
      phone: '  0909123456  ',
      password: 'SecretPass123!',
    });

    expect(reg.data.user.email).toBe('new.member@sportcenter.vn');
    expect(reg.data.user.fullName).toBe('Nguyễn Học Viên Mới');
    expect(reg.data.user.role).toBe(UserRole.MEMBER);
    expect(reg.data.user.id).not.toBe(DEMO_USERS[UserRole.MEMBER].id);

    // Không lưu mật khẩu plaintext vào Web Storage
    expect(sessionStorage.length).toBe(0);
    expect(window.localStorage?.length ?? 0).toBe(0);

    // Đăng nhập lại với email viết hoa/có khoảng trắng và đúng mật khẩu
    const login = await mockLogin({
      email: '  NEW.MEMBER@sportcenter.vn ',
      password: 'SecretPass123!',
    });
    expect(login.data.user.id).toBe(reg.data.user.id);
    expect(login.data.user.email).toBe('new.member@sportcenter.vn');
    expect(login.data.user.fullName).toBe('Nguyễn Học Viên Mới');
  });

  it('từ chối đăng nhập bằng 401 khi sai mật khẩu hoặc email không tồn tại', async () => {
    await mockRegister({
      fullName: 'Học Viên Test',
      email: 'member.pass@sportcenter.vn',
      phone: '0909000111',
      password: 'CorrectPassword1!',
    });

    const wrongPassError = await mockLogin({
      email: 'member.pass@sportcenter.vn',
      password: 'WrongPassword1!',
    }).catch((e: unknown) => e);
    expect(wrongPassError).toBeInstanceOf(ApiClientError);
    expect((wrongPassError as ApiClientError).code).toBe(401);

    const unknownEmailError = await mockLogin({
      email: 'khongtontai@sportcenter.vn',
      password: 'CorrectPassword1!',
    }).catch((e: unknown) => e);
    expect(unknownEmailError).toBeInstanceOf(ApiClientError);
    expect((unknownEmailError as ApiClientError).code).toBe(401);
  });

  it('trả lỗi 409 khi đăng ký trùng email (không phân biệt hoa thường) với tài khoản mới hoặc DEMO_USERS', async () => {
    await mockRegister({
      fullName: 'Người Dùng 1',
      email: 'dup@sportcenter.vn',
      phone: '0909000222',
      password: 'Password123!',
    });

    const dupRegistered = await mockRegister({
      fullName: 'Người Dùng 2',
      email: '  DUP@SPORTCENTER.VN ',
      phone: '0909000333',
      password: 'Password456!',
    }).catch((e: unknown) => e);
    expect(dupRegistered).toBeInstanceOf(ApiClientError);
    expect((dupRegistered as ApiClientError).code).toBe(409);

    const dupDemo = await mockRegister({
      fullName: 'Trùng Demo',
      email: 'MEMBER@sportcenter.vn',
      phone: '0909000444',
      password: 'Password789!',
    }).catch((e: unknown) => e);
    expect(dupDemo).toBeInstanceOf(ApiClientError);
    expect((dupDemo as ApiClientError).code).toBe(409);
  });

  it('refresh token luôn trả đúng user vừa đăng ký, xoay token và thu hồi sau logout', async () => {
    const reg = await mockRegister({
      fullName: 'Học Viên Refresh',
      email: 'refresh.member@sportcenter.vn',
      phone: '0909000555',
      password: 'Password123!',
    });

    const refreshed = await mockRefresh(reg.data.refreshToken);
    expect(refreshed.data.user.id).toBe(reg.data.user.id);
    expect(refreshed.data.user.email).toBe('refresh.member@sportcenter.vn');
    expect(refreshed.data.user.id).not.toBe(DEMO_USERS[UserRole.MEMBER].id);
    expect(refreshed.data.refreshToken).not.toBe(reg.data.refreshToken);

    // Refresh token cũ đã bị xoay không dùng lại được
    await expect(mockRefresh(reg.data.refreshToken)).rejects.toMatchObject({ code: 401 });

    // Sau logout, refresh token hiện hành cũng bị thu hồi
    await mockLogout(refreshed.data.refreshToken);
    await expect(mockRefresh(refreshed.data.refreshToken)).rejects.toMatchObject({ code: 401 });
  });

  it('giữ nguyên 4 tài khoản demo đăng nhập nhanh và tương thích token switchDemoRole', async () => {
    for (const role of Object.values(UserRole)) {
      const demo = DEMO_USERS[role];
      const login = await mockLogin({ email: demo.email, password: 'demopassword' });
      expect(login.data.user.id).toBe(demo.id);
      expect(login.data.user.role).toBe(role);

      // Token tĩnh của switchDemoRole vẫn refresh đúng vai trò
      const refreshed = await mockRefresh(`mock-jwt-refresh-${role.toLowerCase()}`);
      expect(refreshed.data.user.id).toBe(demo.id);
      expect(refreshed.data.user.role).toBe(role);
    }

    // Mật khẩu demo < 8 ký tự vẫn trả 401
    await expect(
      mockLogin({ email: DEMO_USERS[UserRole.MANAGER].email, password: 'short' }),
    ).rejects.toMatchObject({ code: 401 });
  });
});
