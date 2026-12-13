// Mock data cho trang Báo cáo & Thống kê (chỉ dành cho vai trò MANAGER).
// Hiện tại BE chưa có endpoint analytics/reports nên dữ liệu được mô phỏng qua ApiResponse<T>.
import type { ApiResponse } from '@/shared/types/api';
import type {
  ClassEnrollmentItem,
  CustomReportDateRange,
  ManagerAnalyticsReport,
  ReportPeriod,
} from '@/features/reports/types';

const CLASS_ENROLLMENTS_TODAY: ClassEnrollmentItem[] = [
  {
    id: 1,
    className: 'Bơi lội buổi sáng',
    sportCategory: 'Bơi lội',
    coachName: 'Nguyễn Minh Tuấn',
    enrolled: 18,
    capacity: 20,
    status: 'OPEN',
  },
  {
    id: 2,
    className: 'Power Yoga',
    sportCategory: 'Yoga',
    coachName: 'Trần Lan Anh',
    enrolled: 20,
    capacity: 20,
    status: 'FULL',
  },
  {
    id: 3,
    className: 'Bóng rổ cơ bản',
    sportCategory: 'Bóng rổ',
    coachName: 'Phạm Quốc Bảo',
    enrolled: 12,
    capacity: 16,
    status: 'OPEN',
  },
  {
    id: 4,
    className: 'Tennis trung cấp',
    sportCategory: 'Tennis',
    coachName: 'Lê Hoàng Nam',
    enrolled: 24,
    capacity: 24,
    status: 'FULL',
  },
];

const MOCK_REPORTS_BY_PERIOD: Record<Exclude<ReportPeriod, 'custom'>, ManagerAnalyticsReport> = {
  this_month: {
    period: 'this_month',
    periodLabel: 'Tháng này',
    dateRangeLabel: '01/12 – 31/12/2026',
    kpi: {
      totalActiveMembers: 1248,
      activeMembersGrowthPct: 12,
      monthlyRevenueVnd: 184500000,
      revenueGrowthPct: 8.4,
      classOccupancyRatePct: 84,
      activeClassesToday: 18,
    },
    revenueSeries: {
      monthly: [
        { label: '01/12', revenueVnd: 24500000, newSignups: 24 },
        { label: '06/12', revenueVnd: 28200000, newSignups: 34 },
        { label: '11/12', revenueVnd: 29800000, newSignups: 29 },
        { label: '16/12', revenueVnd: 31500000, newSignups: 40 },
        { label: '21/12', revenueVnd: 34200000, newSignups: 46 },
        { label: '26/12', revenueVnd: 36300000, newSignups: 58 },
      ],
      weekly: [
        { label: 'T2', revenueVnd: 4800000, newSignups: 7 },
        { label: 'T3', revenueVnd: 5400000, newSignups: 9 },
        { label: 'T4', revenueVnd: 6100000, newSignups: 11 },
        { label: 'T5', revenueVnd: 5750000, newSignups: 8 },
        { label: 'T6', revenueVnd: 7200000, newSignups: 14 },
        { label: 'T7', revenueVnd: 8600000, newSignups: 19 },
        { label: 'CN', revenueVnd: 7900000, newSignups: 16 },
      ],
    },
    seriesFootnote: {
      monthly: 'Tổng hợp doanh thu & đăng ký theo chu kỳ 5 ngày',
      weekly: 'Tổng hợp doanh thu & đăng ký theo từng ngày trong tuần',
    },
    revenueComparisonText: 'Doanh thu +8,4% so với tháng trước',
    membershipDistribution: [
      { id: 'basic', name: 'Cơ bản (Basic)', membersCount: 624, percentage: 50 },
      { id: 'pro', name: 'Nâng cao (Pro)', membersCount: 436, percentage: 35 },
      { id: 'vip', name: 'VIP', membersCount: 188, percentage: 15 },
    ],
    totalMembersInDistribution: 1248,
    classEnrollments: CLASS_ENROLLMENTS_TODAY,
    totalScheduledClassesToday: 18,
  },
  this_quarter: {
    period: 'this_quarter',
    periodLabel: 'Quý này',
    dateRangeLabel: '01/10 – 31/12/2026',
    kpi: {
      totalActiveMembers: 1248,
      activeMembersGrowthPct: 18.5,
      monthlyRevenueVnd: 526400000,
      revenueGrowthPct: 14.2,
      classOccupancyRatePct: 86,
      activeClassesToday: 18,
    },
    revenueSeries: {
      monthly: [
        { label: 'T10 (N1)', revenueVnd: 78000000, newSignups: 62 },
        { label: 'T10 (N2)', revenueVnd: 84500000, newSignups: 74 },
        { label: 'T11 (N1)', revenueVnd: 88200000, newSignups: 79 },
        { label: 'T11 (N2)', revenueVnd: 91200000, newSignups: 88 },
        { label: 'T12 (N1)', revenueVnd: 90500000, newSignups: 92 },
        { label: 'T12 (N2)', revenueVnd: 94000000, newSignups: 105 },
      ],
      weekly: [
        { label: 'T2', revenueVnd: 14200000, newSignups: 18 },
        { label: 'T3', revenueVnd: 16500000, newSignups: 22 },
        { label: 'T4', revenueVnd: 18100000, newSignups: 26 },
        { label: 'T5', revenueVnd: 17400000, newSignups: 24 },
        { label: 'T6', revenueVnd: 21500000, newSignups: 33 },
        { label: 'T7', revenueVnd: 25800000, newSignups: 42 },
        { label: 'CN', revenueVnd: 23400000, newSignups: 38 },
      ],
    },
    seriesFootnote: {
      monthly: 'Tổng hợp theo nửa tháng trong Quý IV/2026',
      weekly: 'Trung bình doanh thu & đăng ký theo ngày trong tuần',
    },
    revenueComparisonText: 'Doanh thu +14,2% so với quý trước',
    membershipDistribution: [
      { id: 'basic', name: 'Cơ bản (Basic)', membersCount: 600, percentage: 48 },
      { id: 'pro', name: 'Nâng cao (Pro)', membersCount: 449, percentage: 36 },
      { id: 'vip', name: 'VIP', membersCount: 199, percentage: 16 },
    ],
    totalMembersInDistribution: 1248,
    classEnrollments: CLASS_ENROLLMENTS_TODAY,
    totalScheduledClassesToday: 18,
  },
  this_year: {
    period: 'this_year',
    periodLabel: 'Năm nay',
    dateRangeLabel: '01/01 – 31/12/2026',
    kpi: {
      totalActiveMembers: 1248,
      activeMembersGrowthPct: 26.4,
      monthlyRevenueVnd: 1985000000,
      revenueGrowthPct: 21.8,
      classOccupancyRatePct: 82,
      activeClassesToday: 18,
    },
    revenueSeries: {
      monthly: [
        { label: 'T1–T2', revenueVnd: 265000000, newSignups: 145 },
        { label: 'T3–T4', revenueVnd: 298000000, newSignups: 172 },
        { label: 'T5–T6', revenueVnd: 324000000, newSignups: 198 },
        { label: 'T7–T8', revenueVnd: 342000000, newSignups: 210 },
        { label: 'T9–T10', revenueVnd: 368000000, newSignups: 234 },
        { label: 'T11–T12', revenueVnd: 388000000, newSignups: 265 },
      ],
      weekly: [
        { label: 'T2', revenueVnd: 46000000, newSignups: 52 },
        { label: 'T3', revenueVnd: 51500000, newSignups: 61 },
        { label: 'T4', revenueVnd: 55800000, newSignups: 68 },
        { label: 'T5', revenueVnd: 53200000, newSignups: 64 },
        { label: 'T6', revenueVnd: 64900000, newSignups: 85 },
        { label: 'T7', revenueVnd: 74200000, newSignups: 102 },
        { label: 'CN', revenueVnd: 69400000, newSignups: 94 },
      ],
    },
    seriesFootnote: {
      monthly: 'Tổng hợp doanh thu & đăng ký theo từng cặp 2 tháng năm 2026',
      weekly: 'Tổng hợp theo ngày trong tuần xuyên suốt năm 2026',
    },
    revenueComparisonText: 'Doanh thu +21,8% so với năm trước',
    membershipDistribution: [
      { id: 'basic', name: 'Cơ bản (Basic)', membersCount: 649, percentage: 52 },
      { id: 'pro', name: 'Nâng cao (Pro)', membersCount: 412, percentage: 33 },
      { id: 'vip', name: 'VIP', membersCount: 187, percentage: 15 },
    ],
    totalMembersInDistribution: 1248,
    classEnrollments: CLASS_ENROLLMENTS_TODAY,
    totalScheduledClassesToday: 18,
  },
};

export async function mockFetchManagerAnalyticsReport(
  period: ReportPeriod,
  customRange?: CustomReportDateRange,
): Promise<ApiResponse<ManagerAnalyticsReport>> {
  if (period === 'custom') {
    const base = MOCK_REPORTS_BY_PERIOD.this_month;
    const label =
      customRange?.startDate && customRange?.endDate
        ? `${customRange.startDate.split('-').reverse().join('/')} – ${customRange.endDate.split('-').reverse().join('/')}`
        : base.dateRangeLabel;
    return {
      code: 200,
      message: 'Success',
      data: {
        ...base,
        period: 'custom',
        periodLabel: 'Khoảng tùy chọn',
        dateRangeLabel: label,
      },
    };
  }
  return {
    code: 200,
    message: 'Success',
    data: MOCK_REPORTS_BY_PERIOD[period],
  };
}
