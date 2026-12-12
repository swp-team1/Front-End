import {
  BarChart3,
  Bell,
  Bot,
  CalendarCheck,
  CalendarDays,
  CheckSquare,
  ClipboardList,
  Contact,
  CreditCard,
  Dumbbell,
  FileSearch,
  Headphones,
  LayoutDashboard,
  Package,
  Sparkles,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';

export interface NavItem {
  label: string;
  /** Tên riêng theo vai trò, khi cùng một trang nhưng mỗi vai trò dùng vào việc khác nhau. */
  roleLabels?: Partial<Record<UserRole, string>>;
  to: string;
  icon: LucideIcon;
  roles: readonly UserRole[];
  /** Trang chưa làm xong, gom riêng xuống cuối menu để không lẫn với trang dùng được. */
  upcoming?: boolean;
}

const { MANAGER, COACH, MEMBER, RECEPTIONIST } = UserRole;
const ALL_ROLES: readonly UserRole[] = [MANAGER, COACH, MEMBER, RECEPTIONIST];

export const NAV_ITEMS: NavItem[] = [
  {
    label: 'Tổng quan',
    roleLabels: { [RECEPTIONIST]: 'Quầy lễ tân', [COACH]: 'Hôm nay' },
    to: ROUTES.DASHBOARD,
    icon: LayoutDashboard,
    roles: ALL_ROLES,
  },
  {
    label: 'Lịch học',
    roleLabels: { [COACH]: 'Lịch dạy' },
    to: ROUTES.SCHEDULE,
    icon: CalendarDays,
    roles: ALL_ROLES,
  },
  {
    label: 'Đặt buổi tập',
    roleLabels: { [RECEPTIONIST]: 'Đặt hộ' },
    to: ROUTES.BOOKINGS,
    icon: CalendarCheck,
    roles: [MEMBER, RECEPTIONIST],
  },
  {
    label: 'PT 1-1',
    roleLabels: { [COACH]: 'Lịch PT' },
    to: ROUTES.PT,
    icon: Contact,
    roles: ALL_ROLES,
  },
  { label: 'Lớp & phòng', to: ROUTES.CLASSES, icon: Dumbbell, roles: ALL_ROLES },
  {
    label: 'Gói tập',
    to: ROUTES.MEMBERSHIPS,
    icon: Package,
    roles: [MANAGER, RECEPTIONIST, MEMBER],
  },
  {
    label: 'Thanh toán',
    to: ROUTES.PAYMENTS,
    icon: CreditCard,
    roles: [MANAGER, RECEPTIONIST, MEMBER],
  },
  {
    label: 'Người dùng',
    roleLabels: { [RECEPTIONIST]: 'Thành viên' },
    to: ROUTES.USERS,
    icon: Users,
    roles: [MANAGER, RECEPTIONIST],
  },
  { label: 'Báo cáo', to: ROUTES.REPORTS, icon: BarChart3, roles: [MANAGER] },
  {
    label: 'Hỗ trợ',
    to: ROUTES.SUPPORT,
    icon: Headphones,
    roles: [RECEPTIONIST, MANAGER, MEMBER],
  },

  // Các trang chưa làm giao diện chi tiết
  {
    label: 'Nhật ký hệ thống',
    to: ROUTES.AUDIT_LOGS,
    icon: FileSearch,
    roles: [MANAGER],
    upcoming: true,
  },
  {
    label: 'Điểm danh',
    to: ROUTES.ATTENDANCE,
    icon: CheckSquare,
    roles: ALL_ROLES,
  },
  {
    label: 'Kế hoạch tập luyện',
    to: ROUTES.TRAINING,
    icon: ClipboardList,
    roles: [COACH, MEMBER],
  },
  { label: 'Thông báo', to: ROUTES.NOTIFICATIONS, icon: Bell, roles: ALL_ROLES },
  {
    label: 'Gợi ý bài tập (AI)',
    to: ROUTES.AI_WORKOUT,
    icon: Sparkles,
    roles: [COACH],
  },
  {
    label: 'Trợ lý tập luyện (AI)',
    to: ROUTES.AI_ASSISTANT,
    icon: Bot,
    roles: [MEMBER],
  },
  {
    label: 'Hồ sơ cá nhân',
    to: ROUTES.PROFILE,
    icon: UserCheck,
    roles: ALL_ROLES,
  },
];
