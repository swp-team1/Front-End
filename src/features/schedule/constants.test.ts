import { describe, expect, it } from 'vitest';
import { ClassSessionStatus } from '@/shared/constants/enums';
import {
  getDefaultFutureSessionSlotVN,
  getSessionEditability,
} from '@/features/schedule/constants';

describe('schedule past-time rules (Asia/Ho_Chi_Minh)', () => {
  it('khóa sửa, hủy và đặt chỗ ngay khi buổi học đã bắt đầu (khớp BE ClassSessionService.update)', () => {
    const inProgress = {
      status: ClassSessionStatus.SCHEDULED,
      sessionDate: '2026-12-18',
      startTime: '15:00:00',
      endTime: '16:00:00',
    };
    const nowDuring = new Date('2026-12-18T15:30:00+07:00');
    const result = getSessionEditability(inProgress, nowDuring);
    expect(result.canEdit).toBe(false);
    expect(result.canCancel).toBe(false);
    expect(result.canBook).toBe(false);
    expect(result.isPast).toBe(true);
    expect(result.reason).toMatch(/đã bắt đầu/);

    const nowAfter = new Date('2026-12-18T16:05:00+07:00');
    const afterResult = getSessionEditability(inProgress, nowAfter);
    expect(afterResult.canEdit).toBe(false);
    expect(afterResult.isPast).toBe(true);
    expect(afterResult.reason).toMatch(/đã qua/);

    const nowBefore = new Date('2026-12-18T14:59:00+07:00');
    const beforeResult = getSessionEditability(inProgress, nowBefore);
    expect(beforeResult).toEqual({
      canEdit: true,
      canCancel: true,
      canBook: true,
      isPast: false,
      reason: null,
    });
  });

  it('tính khung giờ mặc định tương lai theo giờ Việt Nam cho form tạo buổi học', () => {
    expect(getDefaultFutureSessionSlotVN(new Date('2026-12-18T05:30:00+07:00'))).toEqual({
      sessionDate: '2026-12-18',
      startTime: '07:00',
      endTime: '08:00',
    });
    expect(getDefaultFutureSessionSlotVN(new Date('2026-12-18T15:20:00+07:00'))).toEqual({
      sessionDate: '2026-12-18',
      startTime: '16:00',
      endTime: '17:00',
    });
    expect(getDefaultFutureSessionSlotVN(new Date('2026-12-18T22:15:00+07:00'))).toEqual({
      sessionDate: '2026-12-19',
      startTime: '07:00',
      endTime: '08:00',
    });
  });
});
