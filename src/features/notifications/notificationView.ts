import {
  CalendarClock,
  CalendarX,
  CreditCard,
  Dumbbell,
  Headphones,
  Info,
  Package,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { NotificationType, UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { formatLocalDate } from '@/shared/utils/format';

interface TypeView {
  icon: LucideIcon;
  to: string | null;
  linkLabel: string;
}

const CLASS: TypeView = { icon: CalendarClock, to: ROUTES.SCHEDULE, linkLabel: 'Xem lịch học' };
const PACKAGE: TypeView = { icon: Package, to: ROUTES.MEMBERSHIPS, linkLabel: 'Xem gói tập' };
const PAYMENT: TypeView = { icon: CreditCard, to: ROUTES.PAYMENTS, linkLabel: 'Xem thanh toán' };
const SUPPORT: TypeView = { icon: Headphones, to: ROUTES.SUPPORT, linkLabel: 'Xem yêu cầu hỗ trợ' };
const PT: TypeView = { icon: Dumbbell, to: ROUTES.PT, linkLabel: 'Xem lịch PT' };
const GENERAL: TypeView = { icon: Info, to: null, linkLabel: '' };

const VIEWS: Record<NotificationType, TypeView> = {
  CLASS_SCHEDULE: CLASS,
  CLASS_RESCHEDULED: CLASS,
  CLASS_CANCELLED: { ...CLASS, icon: CalendarX },
  SUBSCRIPTION_EXPIRING: PACKAGE,
  SUBSCRIPTION_ACTIVATED: PACKAGE,
  SUBSCRIPTION_EXPIRED: PACKAGE,
  PAYMENT_CONFIRMED: PAYMENT,
  PAYMENT_FAILED: PAYMENT,
  PAYMENT_RECONCILIATION_REQUIRED: PAYMENT,
  SUPPORT_REQUEST_CREATED: SUPPORT,
  SUPPORT_REQUEST_UPDATED: SUPPORT,
  PT_BOOKING_CONFIRMED: PT,
  PT_BOOKING_CANCELLED: { ...PT, icon: CalendarX },
  GENERAL,
};

/** Trang Coach được vào trong các trang trên. */
const COACH_PAGES = new Set<string>([ROUTES.SCHEDULE, ROUTES.PT]);

/** BE không trả id đối tượng nên chỉ dẫn tới trang của module, chưa mở thẳng được đúng bản ghi. */
export function notificationView(type: NotificationType, role: UserRole): TypeView {
  const view = VIEWS[type] ?? GENERAL;
  return role === UserRole.COACH && view.to && !COACH_PAGES.has(view.to)
    ? { ...view, to: null }
    : view;
}

const SUPPORT_STATUS: Record<string, string> = {
  OPEN: 'mới tiếp nhận',
  IN_PROGRESS: 'đang xử lý',
  RESOLVED: 'đã giải quyết',
  CLOSED: 'đã đóng',
};

const TITLES: Record<string, string> = {
  'Class session cancelled': 'Buổi học bị hủy',
  'Class session rescheduled': 'Buổi học đổi lịch',
  'Payment confirmed': 'Đã xác nhận thanh toán',
  'Payment expired': 'Giao dịch hết hạn',
  'Payment was not completed': 'Thanh toán chưa hoàn tất',
  'Late online payment received': 'Nhận tiền sau khi giao dịch đã đóng',
  'Late payment requires reconciliation': 'Cần đối soát khoản tiền đến muộn',
  'PayOS payment requires reconciliation': 'Cần đối soát giao dịch PayOS (cũ)',
  'Online payment requires reconciliation': 'Cần đối soát giao dịch trực tuyến',
  'Legacy online payment requires reconciliation': 'Cần đối soát giao dịch cổng cũ',
  'Subscription activated': 'Gói tập đã kích hoạt',
  'Subscription expired': 'Gói tập đã hết hạn',
  'Support request received': 'Đã nhận yêu cầu hỗ trợ',
  'Support request updated': 'Yêu cầu hỗ trợ có cập nhật',
  'PT session booked': 'Đã đặt buổi PT',
  'PT session cancelled': 'Buổi PT bị hủy',
};

/** Mẫu câu tiếng Anh trong các service của BE → câu tiếng Việt. */
const MESSAGES: [RegExp, (...parts: string[]) => string][] = [
  [
    /^Your booked session for (.+) on ([\d-]+) was cancelled\.$/,
    (name, date) => `Buổi ${name} ngày ${formatLocalDate(date)} bạn đã đặt bị hủy.`,
  ],
  [
    /^(.+) has been updated to ([\d-]+) (\d\d:\d\d)\S*-(\d\d:\d\d)\S* in (.+)\.$/,
    (name, date, start, end, room) =>
      `${name} chuyển sang ${start}–${end} ngày ${formatLocalDate(date)} tại ${room}.`,
  ],
  [
    /^Payment (\d+) has been confirmed\. Your subscription starts on ([\d-]+)\.$/,
    (id, date) => `Giao dịch #${id} đã được xác nhận. Gói tập bắt đầu từ ${formatLocalDate(date)}.`,
  ],
  [
    /^Payment (\d+) has been confirmed and your subscription is active\.$/,
    (id) => `Giao dịch #${id} đã được xác nhận và gói tập đang hoạt động.`,
  ],
  [
    /^Pending payment (\d+) expired\./,
    (id) => `Giao dịch #${id} đã quá hạn. Bạn có thể thanh toán lại.`,
  ],
  [
    /^Your (?:online|VNPAY) payment for subscription (\d+) was not completed\.$/,
    (id) => `Khoản thanh toán online cho đăng ký #${id} chưa hoàn tất.`,
  ],
  [
    /^A late SePay payment for subscription (\d+) /,
    (id) =>
      `Trung tâm nhận được tiền chuyển khoản (SePay) cho đăng ký #${id} sau khi phiên thanh toán đã đóng. Quản lý sẽ đối soát và hoàn tiền nếu cần.`,
  ],
  [
    /^Payment (\d+) has no supported gateway\./,
    (id) =>
      `Giao dịch #${id} không còn cổng thanh toán được hỗ trợ. Quản lý cần đối chiếu sao kê trước khi đóng giao dịch.`,
  ],
  [
    /^Payment (\d+) was pending when its gateway was replaced\./,
    (id) =>
      `Giao dịch #${id} đang chờ khi hệ thống đổi cổng thanh toán. Quản lý cần đối chiếu sao kê trước khi đóng giao dịch.`,
  ],
  [
    /^A late PayOS payment for subscription (\d+) /,
    (id) =>
      `Trung tâm nhận được tiền PayOS cho đăng ký #${id} sau khi giao dịch đã đóng. Quản lý sẽ đối soát.`,
  ],
  [
    /^PayOS reports payment (\d+) as paid/,
    (id) =>
      `PayOS báo giao dịch #${id} đã trả tiền nhưng hệ thống chưa ghi nhận. Kiểm tra trước khi cho thanh toán lại.`,
  ],
  [
    /^Payment (\d+) for subscription (\d+) arrived after/,
    (id, subscription) =>
      `Giao dịch #${id} của đăng ký #${subscription} đến sau khi đã đóng. Cần đối soát.`,
  ],
  [
    /^Your membership subscription (\d+) is now active\.$/,
    (id) => `Đăng ký gói #${id} đã bắt đầu có hiệu lực.`,
  ],
  [
    /^Your membership subscription (\d+) has expired\.$/,
    (id) => `Đăng ký gói #${id} đã hết hạn. Gia hạn để tiếp tục đặt buổi.`,
  ],
  [
    /^A PT session with (.+) was booked for you on ([\d-]+) at (\d\d:\d\d)\S*\.$/,
    (coach, date, time) =>
      `Trung tâm đã đặt cho bạn buổi PT với ${coach} lúc ${time} ngày ${formatLocalDate(date)}.`,
  ],
  [
    /^Your PT session on ([\d-]+) at (\d\d:\d\d)\S* was cancelled and your credit has been refunded\.$/,
    (date, time) =>
      `Buổi PT lúc ${time} ngày ${formatLocalDate(date)} đã bị hủy. Bạn được hoàn lại 1 buổi.`,
  ],
  [
    /^Your support request "(.+)" has been received\.$/,
    (subject) => `Trung tâm đã nhận yêu cầu “${subject}”.`,
  ],
  [
    /^Your support request "(.+)" is now (\w+)\.$/,
    (subject, status) => `Yêu cầu “${subject}” ${SUPPORT_STATUS[status] ?? status}.`,
  ],
];

/** Câu nào BE thêm sau này mà chưa có mẫu thì hiện nguyên văn. */
export function translateNotification(title: string, message: string) {
  for (const [pattern, render] of MESSAGES) {
    const match = pattern.exec(message);
    if (match) return { title: TITLES[title] ?? title, message: render(...match.slice(1)) };
  }
  return { title: TITLES[title] ?? title, message };
}
