import { describe, expect, it } from 'vitest';
import {
  PackageType,
  PtBookingStatus,
  PtCreditStatus,
  SubscriptionStatus,
  UserRole,
} from '@/shared/constants/enums';
import {
  cancelBlockedReason,
  canCancelPt,
  canMarkPt,
  onTeamGrid,
  PT_ERRORS,
  usablePtSubscriptions,
} from '@/features/pt/ptRules';
import { ApiClientError } from '@/shared/types/api';
import { serverMessage } from '@/shared/utils/serverMessage';
import type { PtBooking, PtSubscription } from '@/features/pt/types';

const booking: PtBooking = {
  id: 1,
  memberId: 4,
  memberName: 'Phạm Văn Học Viên',
  coachId: 2,
  coachName: 'Trần Hoàng Huấn',
  subscriptionId: 901,
  bookingDate: '2026-12-20',
  startTime: '09:00:00',
  endTime: '10:00:00',
  status: PtBookingStatus.CONFIRMED,
  creditStatus: PtCreditStatus.DEDUCTED,
  bookedAt: '2026-12-10T02:00:00Z',
  completedAt: null,
  cancelledAt: null,
  cancellationReason: null,
  notes: null,
};
// 09:00 ngày 20/12 giờ Việt Nam = 02:00 UTC.
const START = Date.parse('2026-12-20T02:00:00Z');
const END = Date.parse('2026-12-20T03:00:00Z');
const H = 60 * 60 * 1000;

describe('PT08, PT09: ai được hủy và đến khi nào', () => {
  it('hội viên, lễ tân hủy được khi còn đủ 12 giờ', () => {
    for (const role of [UserRole.MEMBER, UserRole.RECEPTIONIST]) {
      expect(canCancelPt(role, booking, START - 12 * H)).toBe(true);
      expect(canCancelPt(role, booking, START - 12 * H + 1)).toBe(false);
    }
    expect(cancelBlockedReason(UserRole.MEMBER, booking, START - H)).toMatch(/dưới 12 giờ/);
  });

  it('HLV, quản lý hủy được đến khi buổi kết thúc', () => {
    for (const role of [UserRole.COACH, UserRole.MANAGER]) {
      expect(canCancelPt(role, booking, START + 30 * 60 * 1000)).toBe(true);
      expect(canCancelPt(role, booking, END)).toBe(false);
    }
  });

  it('lịch đã hủy hoặc đã có kết quả thì không hủy nữa', () => {
    const done = { ...booking, status: PtBookingStatus.COMPLETED };
    expect(canCancelPt(UserRole.MANAGER, done, START - 24 * H)).toBe(false);
  });
});

it('PT11: chỉ HLV, quản lý ghi kết quả và chỉ sau giờ bắt đầu', () => {
  expect(canMarkPt(UserRole.COACH, booking, START)).toBe(true);
  expect(canMarkPt(UserRole.COACH, booking, START - 1)).toBe(false);
  expect(canMarkPt(UserRole.MANAGER, booking, END + H)).toBe(true);
  expect(canMarkPt(UserRole.RECEPTIONIST, booking, END + H)).toBe(false);
  expect(canMarkPt(UserRole.MEMBER, booking, END + H)).toBe(false);
});

it('PT01–PT05: chỉ gói PT đã thanh toán, còn buổi; hết hạn sớm xếp trước', () => {
  const base: PtSubscription = {
    id: 1,
    memberId: 4,
    membershipPackageName: 'PT',
    status: SubscriptionStatus.ACTIVE,
    startDate: '2026-12-01',
    endDate: '2027-01-30',
    remainingSessions: 3,
    packageType: PackageType.PERSONAL_TRAINING,
  };
  const list = [
    base,
    { ...base, id: 8, endDate: '2026-12-09' },
    { ...base, id: 2, endDate: '2026-12-31', status: SubscriptionStatus.SCHEDULED },
    { ...base, id: 3, packageType: PackageType.GROUP_CLASS },
    { ...base, id: 4, packageType: undefined },
    { ...base, id: 5, status: SubscriptionStatus.PENDING_PAYMENT },
    { ...base, id: 6, remainingSessions: 0 },
    { ...base, id: 7, remainingSessions: null },
  ];
  expect(usablePtSubscriptions(list, '2026-12-10').map((item) => item.id)).toEqual([2, 1]);
});

it('PT16: chỉ hiện giờ bắt đầu ở phút 00 hoặc 30', () => {
  expect(onTeamGrid('06:00:00')).toBe(true);
  expect(onTeamGrid('06:30:00')).toBe(true);
  expect(onTeamGrid('06:15:00')).toBe(false);
});

it('Việt hóa lỗi PT availability quá khứ từ BE 7cfb19d', () => {
  expect(
    serverMessage(new ApiClientError(400, 'Availability window must not be in the past'), PT_ERRORS),
  ).toBe('Khung giờ đã qua. Chọn khung giờ kết thúc sau thời điểm hiện tại.');
  expect(
    serverMessage(new ApiClientError(400, 'Availability date must not be in the past'), PT_ERRORS),
  ).toBe('Không thêm khung giờ cho ngày đã qua.');
});
