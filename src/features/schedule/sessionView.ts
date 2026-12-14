import { ClassSessionStatus } from '@/shared/constants/enums';
import type { StatusTone } from '@/shared/components/StatusBadge';
import { getSessionEditability } from '@/features/schedule/constants';
import type { ClassSession } from '@/features/schedule/types';

export type SessionTone = 'open' | 'mine' | 'full' | 'done' | 'cancelled';

export interface SessionView {
  tone: SessionTone;
  label: string;
  badge: StatusTone;
}

/** Trạng thái hiển thị của một buổi: gộp status, giờ kết thúc, số chỗ và buổi người xem đã đặt / phụ trách. */
export function getSessionView(
  session: ClassSession,
  isBooked: boolean,
  isTeaching = false,
): SessionView {
  if (session.status === ClassSessionStatus.CANCELLED) {
    return { tone: 'cancelled', label: 'Đã hủy', badge: 'danger' };
  }
  if (session.status === ClassSessionStatus.COMPLETED) {
    return { tone: 'done', label: 'Hoàn thành', badge: 'neutral' };
  }
  if (getSessionEditability(session).isPast) {
    return { tone: 'done', label: 'Đã qua', badge: 'neutral' };
  }
  if (isTeaching) return { tone: 'mine', label: 'Tôi dạy', badge: 'info' };
  if (isBooked) return { tone: 'mine', label: 'Đã đặt', badge: 'success' };
  if (session.availableSpots <= 0) return { tone: 'full', label: 'Hết chỗ', badge: 'neutral' };
  return { tone: 'open', label: `Còn ${session.availableSpots}`, badge: 'success' };
}
