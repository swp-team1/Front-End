export type ReportPeriod = 'this_month' | 'this_quarter' | 'this_year';

export type ChartGranularity = 'monthly' | 'weekly';

export interface RevenueKpiSummary {
  totalActiveMembers: number;
  activeMembersGrowthPct: number;
  monthlyRevenueVnd: number;
  revenueGrowthPct: number;
  classOccupancyRatePct: number;
  activeClassesToday: number;
}

export interface RevenueSignupPoint {
  label: string;
  revenueVnd: number;
  newSignups: number;
}

export interface MembershipPlanSlice {
  id: string;
  name: string;
  membersCount: number;
  percentage: number;
  color: string;
}

export type ClassEnrollmentState = 'OPEN' | 'FULL';

export interface ClassEnrollmentItem {
  id: number;
  className: string;
  sportCategory: string;
  coachName: string;
  enrolled: number;
  capacity: number;
  status: ClassEnrollmentState;
}

export interface ManagerAnalyticsReport {
  period: ReportPeriod;
  periodLabel: string;
  dateRangeLabel: string;
  kpi: RevenueKpiSummary;
  revenueSeries: Record<ChartGranularity, RevenueSignupPoint[]>;
  seriesFootnote: Record<ChartGranularity, string>;
  revenueComparisonText: string;
  membershipDistribution: MembershipPlanSlice[];
  totalMembersInDistribution: number;
  classEnrollments: ClassEnrollmentItem[];
  totalScheduledClassesToday: number;
}
