import {
  BarChart3,
  Bell,
  Bot,
  CalendarDays,
  CheckSquare,
  CalendarCheck,
  ClipboardList,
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
  to: string;
  icon: LucideIcon;
  roles: readonly UserRole[];
  section: 'Tổng quan' | 'Must-have (Flow 1–3)' | 'Mở rộng (Flow 4–6)';
}

const ALL_ROLES: readonly UserRole[] = [
  UserRole.MANAGER,
  UserRole.COACH,
  UserRole.MEMBER,
  UserRole.RECEPTIONIST,
];

export const NAV_ITEMS: NavItem[] = [
  {
    label: 'Tổng quan',
    to: ROUTES.DASHBOARD,
    icon: LayoutDashboard,
    roles: ALL_ROLES,
    section: 'Tổng quan',
  },
  // Flow 1
  {
    label: 'Người dùng & Vai trò',
    to: ROUTES.USERS,
    icon: Users,
    roles: [UserRole.MANAGER, UserRole.RECEPTIONIST],
    section: 'Must-have (Flow 1–3)',
  },
  {
    label: 'Gói thành viên',
    to: ROUTES.MEMBERSHIPS,
    icon: Package,
    roles: [UserRole.MANAGER, UserRole.RECEPTIONIST, UserRole.MEMBER],
    section: 'Must-have (Flow 1–3)',
  },
  {
    label: 'Lịch sử hệ thống',
    to: ROUTES.AUDIT_LOGS,
    icon: FileSearch,
    roles: [UserRole.MANAGER],
    section: 'Must-have (Flow 1–3)',
  },
  // Flow 2
  {
    label: 'Lớp học & Phòng tập',
    to: ROUTES.CLASSES,
    icon: Dumbbell,
    roles: [UserRole.MANAGER, UserRole.COACH, UserRole.RECEPTIONIST, UserRole.MEMBER],
    section: 'Must-have (Flow 1–3)',
  },
  {
    label: 'Lịch học & Đặt lớp',
    to: ROUTES.SCHEDULE,
    icon: CalendarDays,
    roles: ALL_ROLES,
    section: 'Must-have (Flow 1–3)',
  },
  {
    label: 'Đặt chỗ',
    to: ROUTES.BOOKINGS,
    icon: CalendarCheck,
    roles: [UserRole.MEMBER, UserRole.RECEPTIONIST],
    section: 'Must-have (Flow 1–3)',
  },
  // Flow 3
  {
    label: 'Thanh toán & Hóa đơn',
    to: ROUTES.PAYMENTS,
    icon: CreditCard,
    roles: [UserRole.MANAGER, UserRole.RECEPTIONIST, UserRole.MEMBER],
    section: 'Must-have (Flow 1–3)',
  },
  {
    label: 'Báo cáo & Thống kê',
    to: ROUTES.REPORTS,
    icon: BarChart3,
    roles: [UserRole.MANAGER],
    section: 'Must-have (Flow 1–3)',
  },
  {
    label: 'Hỗ trợ thành viên',
    to: ROUTES.SUPPORT,
    icon: Headphones,
    roles: [UserRole.RECEPTIONIST, UserRole.MANAGER, UserRole.MEMBER],
    section: 'Must-have (Flow 1–3)',
  },
  // Flow 4
  {
    label: 'Điểm danh & Check-in',
    to: ROUTES.ATTENDANCE,
    icon: CheckSquare,
    roles: [UserRole.RECEPTIONIST, UserRole.COACH, UserRole.MEMBER],
    section: 'Mở rộng (Flow 4–6)',
  },
  {
    label: 'Kế hoạch tập luyện',
    to: ROUTES.TRAINING,
    icon: ClipboardList,
    roles: [UserRole.COACH, UserRole.MEMBER],
    section: 'Mở rộng (Flow 4–6)',
  },
  {
    label: 'Thông báo',
    to: ROUTES.NOTIFICATIONS,
    icon: Bell,
    roles: ALL_ROLES,
    section: 'Mở rộng (Flow 4–6)',
  },
  // Flow 5 & 6
  {
    label: 'AI Gợi ý bài tập',
    to: ROUTES.AI_WORKOUT,
    icon: Sparkles,
    roles: [UserRole.COACH],
    section: 'Mở rộng (Flow 4–6)',
  },
  {
    label: 'AI Trợ lý học viên',
    to: ROUTES.AI_ASSISTANT,
    icon: Bot,
    roles: [UserRole.MEMBER],
    section: 'Mở rộng (Flow 4–6)',
  },
  {
    label: 'Hồ sơ cá nhân',
    to: ROUTES.PROFILE,
    icon: UserCheck,
    roles: ALL_ROLES,
    section: 'Tổng quan',
  },
];
