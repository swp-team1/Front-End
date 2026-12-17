import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountStatus, SubscriptionStatus, UserRole } from '@/shared/constants/enums';
import { httpClient } from '@/shared/api/httpClient';
import { membershipsApi } from '@/features/memberships/api/membershipsApi';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'false');
});

describe('membershipsApi (Real API mode)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('hủy gói chờ thanh toán gọi POST /api/v1/subscriptions/{id}/cancel, không body, memberId không đi vào URL', async () => {
    const cancelled = {
      id: 501,
      membershipPackageId: 2,
      membershipPackageName: 'Gói Quý Pro (90 ngày)',
      status: SubscriptionStatus.CANCELLED,
      price: 1_950_000,
      startDate: '2026-12-20',
      endDate: '2027-03-19',
      remainingSessions: null,
    };
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValue({
      data: { code: 200, message: 'Subscription cancelled', data: cancelled },
    });

    const result = await membershipsApi.cancelPendingSubscription(4, 501);

    expect(postSpy).toHaveBeenCalledExactlyOnceWith('/api/v1/subscriptions/501/cancel');
    expect(result.status).toBe(SubscriptionStatus.CANCELLED);
  });

  it('gọi đúng endpoint BE cho CRUD gói thành viên của Manager và Member', async () => {
    const getSpy = vi.spyOn(httpClient, 'get').mockResolvedValue({
      data: { code: 200, message: 'OK', data: [] },
    });
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValue({
      data: {
        code: 201,
        message: 'Created',
        data: {
          id: 11,
          name: 'Gói mới',
          description: null,
          price: 500000,
          durationDays: 30,
          sessionLimit: null,
          isActive: true,
        },
      },
    });
    const putSpy = vi.spyOn(httpClient, 'put').mockResolvedValue({
      data: {
        code: 200,
        message: 'Updated',
        data: {
          id: 11,
          name: 'Gói cập nhật',
          description: 'Mô tả',
          price: 600000,
          durationDays: 30,
          sessionLimit: 10,
          isActive: true,
        },
      },
    });
    const deleteSpy = vi.spyOn(httpClient, 'delete').mockResolvedValue({
      data: { code: 200, message: 'Deleted', data: null },
    });

    await membershipsApi.listActivePackages();
    expect(getSpy).toHaveBeenCalledWith('/api/v1/membership-packages');

    await membershipsApi.listPackagesForManager();
    expect(getSpy).toHaveBeenCalledWith('/api/v1/membership-packages/manage');

    const payload = {
      name: 'Gói mới',
      description: null,
      price: 500000,
      durationDays: 30,
      sessionLimit: null,
      isActive: true,
    };
    await membershipsApi.createPackage(payload);
    expect(postSpy).toHaveBeenCalledWith('/api/v1/membership-packages', payload);

    await membershipsApi.updatePackage(11, { ...payload, name: 'Gói cập nhật' });
    expect(putSpy).toHaveBeenCalledWith('/api/v1/membership-packages/11', {
      ...payload,
      name: 'Gói cập nhật',
    });

    await membershipsApi.deletePackage(11);
    expect(deleteSpy).toHaveBeenCalledWith('/api/v1/membership-packages/11');
  });

  it('gọi đúng endpoint BE cho Member và Staff mua/gia hạn subscription & tìm học viên', async () => {
    const sampleSub = {
      id: 700,
      membershipPackageId: 2,
      membershipPackageName: 'Gói Quý Pro',
      status: SubscriptionStatus.PENDING_PAYMENT,
      price: 1950000,
      startDate: '2026-12-10',
      endDate: '2027-03-09',
      remainingSessions: null,
    };

    const getSpy = vi.spyOn(httpClient, 'get').mockImplementation(async (url) => {
      if (url === '/api/v1/users') {
        return {
          data: {
            code: 200,
            message: 'OK',
            data: {
              items: [
                {
                  id: 99,
                  fullName: 'Học Viên A',
                  email: 'a@sportcore.vn',
                  phone: '0909000001',
                  accountStatus: AccountStatus.ACTIVE,
                },
              ],
              page: 0,
              size: 20,
              totalElements: 1,
              totalPages: 1,
            },
          },
        };
      }
      return { data: { code: 200, message: 'OK', data: [sampleSub] } };
    });

    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValue({
      data: { code: 201, message: 'Created', data: sampleSub },
    });

    await membershipsApi.listMySubscriptions(4);
    expect(getSpy).toHaveBeenCalledWith('/api/v1/subscriptions/me');

    await membershipsApi.createMySubscription(4, { membershipPackageId: 2 });
    expect(postSpy).toHaveBeenCalledWith('/api/v1/subscriptions', { membershipPackageId: 2 });

    await membershipsApi.renewMySubscription(4, 500);
    expect(postSpy).toHaveBeenCalledWith('/api/v1/subscriptions/500/renew');

    await membershipsApi.listMemberSubscriptions(99);
    expect(getSpy).toHaveBeenCalledWith('/api/v1/subscriptions/members/99');

    await membershipsApi.createSubscriptionForMember(99, { membershipPackageId: 2 });
    expect(postSpy).toHaveBeenCalledWith('/api/v1/subscriptions/members/99', {
      membershipPackageId: 2,
    });

    await membershipsApi.renewSubscriptionForMember(99, 500);
    expect(postSpy).toHaveBeenCalledWith('/api/v1/subscriptions/members/99/500/renew');

    const members = await membershipsApi.searchMembers('Học Viên');
    expect(getSpy).toHaveBeenCalledWith('/api/v1/users', {
      params: {
        role: UserRole.MEMBER,
        status: AccountStatus.ACTIVE,
        keyword: 'Học Viên',
        page: 0,
        size: 20,
      },
    });
    expect(members).toHaveLength(1);
    expect(members[0].id).toBe(99);
  });
});
