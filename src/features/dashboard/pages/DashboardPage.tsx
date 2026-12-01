import { Calendar, CreditCard, Dumbbell, Users } from 'lucide-react';
import { USER_ROLE_LABELS, UserRole } from '@/shared/constants/enums';
import { formatCurrencyVND, formatDateTimeVN } from '@/shared/utils/format';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { useAuthStore } from '@/features/auth/store/authStore';

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;

  const cards = [
    {
      label: 'Hội viên đang hoạt động',
      value: '248',
      hint: 'Flow 1 — Membership',
      icon: Users,
    },
    {
      label: 'Buổi học hôm nay',
      value: '18',
      hint: 'Flow 2 — Schedule',
      icon: Calendar,
    },
    {
      label: 'Doanh thu tháng (Mock)',
      value: formatCurrencyVND(184500000),
      hint: 'Flow 3 — Payment & Report',
      icon: CreditCard,
    },
    {
      label: 'Kế hoạch tập đang chạy',
      value: '64',
      hint: 'Flow 4 — Training',
      icon: Dumbbell,
    },
  ];

  const roleTasks: Record<UserRole, string[]> = {
    [UserRole.CENTER_MANAGER]: [
      'Quản lý tài khoản học viên, huấn luyện viên, nhân viên & phân quyền RBAC',
      'Quản lý bộ môn, phòng tập, lớp học & phân công huấn luyện viên',
      'Quản lý gói thành viên, theo dõi báo cáo doanh thu & Audit Log',
    ],
    [UserRole.COACH]: [
      'Xem lịch dạy và danh sách học viên theo từng buổi học',
      'Tạo kế hoạch tập luyện, điểm danh và đánh giá tiến độ học viên',
      'Sử dụng AI gợi ý bài tập theo mục tiêu và lịch sử tập luyện',
    ],
    [UserRole.RECEPTIONIST]: [
      'Đăng ký học viên mới tại quầy và gia hạn gói thành viên',
      'Check-in điểm danh, hỗ trợ đặt/hủy lớp và tiếp nhận yêu cầu hỗ trợ',
      'Ghi nhận thanh toán và in/xuất hóa đơn cho thành viên',
    ],
    [UserRole.MEMBER]: [
      'Xem gói thành viên, đăng ký/gia hạn gói tập và theo dõi thời hạn',
      'Xem lịch lớp, đăng ký/hủy lớp và theo dõi lịch tập cá nhân',
      'Xem kế hoạch tập luyện, nhận xét của HLV và hỏi đáp AI Assistant',
    ],
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Xin chào, {user.fullName}</h1>
          <p className="mt-1 text-sm text-slate-600">
            Cập nhật lúc {formatDateTimeVN(new Date().toISOString())} (Asia/Ho_Chi_Minh)
          </p>
        </div>
        <StatusBadge label={USER_ROLE_LABELS[user.role]} tone="info" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">{card.label}</p>
                <Icon className="h-4 w-4 text-indigo-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">{card.value}</p>
              <p className="mt-1 text-xs text-slate-500">{card.hint}</p>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">
          Nhiệm vụ chính của vai trò {USER_ROLE_LABELS[user.role]}
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-700">
          {roleTasks[user.role].map((task) => (
            <li key={task}>{task}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
