export type ReportPeriod = 'this_month' | 'this_quarter' | 'this_year' | 'custom';

export interface CustomReportDateRange {
  startDate: string;
  endDate: string;
}

export type ChartGranularity = 'monthly' | 'weekly';

/** BE query enum for /api/v1/reports/{revenue,registrations}/series */
export type ReportSeriesGranularityDto = 'DAY' | 'MONTH';

/** GET /api/v1/reports/revenue */
export interface RevenueSummaryDto {
  startDate: string;
  endDate: string;
  currency: string;
  paidRevenue: number;
  paidTransactions: number;
  activeMembers: number;
  confirmedBookings: number;
}

/** GET /api/v1/reports/revenue/series */
export interface RevenueSeriesPointDto {
  period: string;
  revenue: number;
  transactionCount: number;
}

/** GET /api/v1/reports/registrations/series */
export interface RegistrationSeriesPointDto {
  period: string;
  newMembers: number;
  newSubscriptions: number;
}

/** GET /api/v1/reports/revenue/by-package */
export interface RevenueByPackageDto {
  packageId: number;
  packageName: string;
  transactionCount: number;
  revenue: number;
}

/** GET /api/v1/reports/revenue/by-payment-method */
export interface RevenueByPaymentMethodDto {
  paymentMethod: string;
  transactionCount: number;
  revenue: number;
}

/** GET /api/v1/reports/classes/occupancy */
export interface ClassOccupancyDto {
  sportClassId: number;
  sportClassName: string;
  sessionCount: number;
  totalCapacity: number;
  totalBookings: number;
  occupancyRatePercent: number;
}

export interface RevenueKpiSummary {
  totalActiveMembers: number;
  activeMembersGrowthPct: number | null;
  newMembersInPeriod?: number;
  newSubscriptionsInPeriod?: number;
  monthlyRevenueVnd: number;
  revenueGrowthPct: number | null;
  paidTransactions?: number;
  confirmedBookings?: number;
  classOccupancyRatePct: number;
  activeClassesToday: number;
  sessionsLabel?: string;
  sessionsUnit?: string;
}

export interface RevenueSignupPoint {
  label: string;
  revenueVnd: number;
  newSignups: number;
  newSubscriptions?: number;
}

export interface MembershipPlanSlice {
  id: string;
  name: string;
  membersCount: number;
  revenueVnd?: number;
  percentage: number;
}

export interface PaymentMethodBreakdownItem {
  paymentMethod: string;
  transactionCount: number;
  revenueVnd: number;
  percentage: number;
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
  sessionCount?: number;
  occupancyRatePercent?: number;
}

export interface ManagerAnalyticsReport {
  period: ReportPeriod;
  periodLabel: string;
  dateRangeLabel: string;
  kpi: RevenueKpiSummary;
  revenueSeries: Record<ChartGranularity, RevenueSignupPoint[]>;
  seriesFootnote: Record<ChartGranularity, string>;
  granularityLabels?: Record<ChartGranularity, string>;
  revenueComparisonText: string;
  membershipDistribution: MembershipPlanSlice[];
  totalMembersInDistribution: number;
  distributionUnitLabel?: string;
  revenueByPaymentMethod?: PaymentMethodBreakdownItem[];
  classEnrollments: ClassEnrollmentItem[];
  totalScheduledClassesToday: number;
  isMockData?: boolean;
}
