import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  CreditCard,
  Download,
  FileSpreadsheet,
  Printer,
} from 'lucide-react';
import { Notice } from '@/shared/components/Notice';
import { PageHeader } from '@/shared/components/PageHeader';
import { ErrorState } from '@/shared/components/StateBlock';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import { formatCurrencyVND } from '@/shared/utils/format';
import {
  resolveReportPeriod,
  validateCustomReportRange,
} from '@/features/reports/api/reportsApi';
import { useManagerAnalyticsReport } from '@/features/reports/hooks/useReports';
import { AnalyticsKpiGrid } from '@/features/reports/components/AnalyticsKpiGrid';
import { RevenueSignupsChartCard } from '@/features/reports/components/RevenueSignupsChartCard';
import { MembershipDistributionCard } from '@/features/reports/components/MembershipDistributionCard';
import { ClassEnrollmentTableCard } from '@/features/reports/components/ClassEnrollmentTableCard';
import type {
  CustomReportDateRange,
  ManagerAnalyticsReport,
  ReportPeriod,
} from '@/features/reports/types';

const PERIOD_OPTIONS: { value: ReportPeriod; label: string }[] = [
  { value: 'this_month', label: 'Tháng này' },
  { value: 'this_quarter', label: 'Quý này' },
  { value: 'this_year', label: 'Năm nay' },
  { value: 'custom', label: 'Tùy chọn khoảng ngày' },
];

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  ONLINE: 'Thanh toán trực tuyến',
  CASH: 'Tiền mặt',
  BANK_TRANSFER: 'Chuyển khoản ngân hàng',
};

function buildReportCsv(report: ManagerAnalyticsReport): string {
  const title = report.isMockData
    ? 'Báo cáo & Thống kê SportCore (Mock UI)'
    : 'Báo cáo & Thống kê SportCore';

  const rows: string[][] = [
    [title, report.periodLabel, report.dateRangeLabel],
    [],
    ['Chỉ số KPI', 'Giá trị'],
    ['Tổng hội viên hoạt động', String(report.kpi.totalActiveMembers)],
    ...(report.kpi.newMembersInPeriod !== undefined
      ? [['Hội viên mới trong kỳ', String(report.kpi.newMembersInPeriod)]]
      : []),
    ...(report.kpi.newSubscriptionsInPeriod !== undefined
      ? [['Gói đăng ký mới trong kỳ', String(report.kpi.newSubscriptionsInPeriod)]]
      : []),
    ['Doanh thu (VNĐ)', String(report.kpi.monthlyRevenueVnd)],
    ...(report.kpi.paidTransactions !== undefined
      ? [['Số giao dịch đã thanh toán', String(report.kpi.paidTransactions)]]
      : []),
    ['Tỷ lệ lấp đầy lớp học (%)', String(report.kpi.classOccupancyRatePct)],
    [
      report.kpi.sessionsLabel ?? 'Lớp học hoạt động hôm nay',
      String(report.kpi.activeClassesToday),
    ],
    [],
    report.membershipDistribution.some((s) => s.revenueVnd !== undefined)
      ? ['Phân bổ gói thành viên', report.distributionUnitLabel ?? 'Số hội viên', 'Doanh thu (VNĐ)', 'Tỷ lệ (%)']
      : ['Phân bổ gói thành viên', report.distributionUnitLabel ?? 'Số hội viên', 'Tỷ lệ (%)'],
    ...report.membershipDistribution.map((s) =>
      s.revenueVnd !== undefined
        ? [s.name, String(s.membersCount), String(s.revenueVnd), `${s.percentage}%`]
        : [s.name, String(s.membersCount), `${s.percentage}%`],
    ),
  ];

  if (report.revenueByPaymentMethod && report.revenueByPaymentMethod.length > 0) {
    rows.push(
      [],
      ['Phương thức thanh toán', 'Số giao dịch', 'Doanh thu (VNĐ)', 'Tỷ lệ (%)'],
      ...report.revenueByPaymentMethod.map((item) => [
        PAYMENT_METHOD_LABELS[item.paymentMethod] ?? item.paymentMethod,
        String(item.transactionCount),
        String(item.revenueVnd),
        `${item.percentage}%`,
      ]),
    );
  }

  rows.push(
    [],
    report.isMockData
      ? ['Tên lớp học', 'Bộ môn', 'Huấn luyện viên', 'Sĩ số', 'Sức chứa', 'Trạng thái']
      : ['Tên lớp học', 'Số buổi học', 'Lượt đặt', 'Sức chứa', 'Tỷ lệ lấp đầy (%)', 'Trạng thái'],
    ...report.classEnrollments.map((c) =>
      report.isMockData
        ? [
            c.className,
            c.sportCategory,
            c.coachName,
            String(c.enrolled),
            String(c.capacity),
            c.status === 'FULL' ? 'Đã đầy' : 'Còn chỗ',
          ]
        : [
            c.className,
            String(c.sessionCount ?? 0),
            String(c.enrolled),
            String(c.capacity),
            String(c.occupancyRatePercent ?? 0),
            c.status === 'FULL' ? 'Đã đầy' : 'Còn chỗ',
          ],
    ),
  );

  const escaped = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(','));
  return `\uFEFF${escaped.join('\r\n')}`;
}

export function ReportsAnalyticsPage() {
  const [period, setPeriod] = useState<ReportPeriod>('this_month');
  const [customRange, setCustomRange] = useState<CustomReportDateRange>(
    () => resolveReportPeriod('this_month').current,
  );
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  const customRangeError = period === 'custom' ? validateCustomReportRange(customRange) : null;
  const {
    data: report,
    isLoading,
    isError,
    error,
    refetch,
  } = useManagerAnalyticsReport(
    period,
    period === 'custom' ? customRange : undefined,
    customRangeError === null,
  );
  const isMockMode = report?.isMockData ?? USE_MOCK_API;

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [exportMenuOpen]);

  const handleExportCsv = () => {
    if (!report) return;
    const csvContent = buildReportCsv(report);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sportcore-bao-cao-${report.period}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setExportMenuOpen(false);
    setExportNotice(`Đã xuất báo cáo CSV (${report.periodLabel}).`);
  };

  const handlePrintPdf = () => {
    setExportMenuOpen(false);
    window.print();
  };

  return (
    <div className="mx-auto max-w-[1360px] space-y-6">
      <PageHeader
        title="Tổng quan doanh thu"
        description={report ? report.dateRangeLabel : undefined}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {isMockMode && <StatusBadge label="Dữ liệu mock" tone="warning" />}
            <div className="relative flex items-center">
              <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-muted" />
              <select
                aria-label="Chọn kỳ báo cáo"
                value={period}
                onChange={(e) => {
                  setPeriod(e.target.value as ReportPeriod);
                  setExportNotice(null);
                }}
                className="field field-sm appearance-none pr-8 pl-9"
              >
                {PERIOD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-muted" />
            </div>

            <div ref={exportMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setExportMenuOpen((prev) => !prev)}
                disabled={!report}
                className="btn btn-primary btn-sm"
              >
                <Download className="h-3.5 w-3.5" />
                Xuất CSV / PDF
              </button>

              {exportMenuOpen && (
                <div className="absolute right-0 z-20 mt-2 w-48 overflow-hidden rounded-lg border border-line bg-surface py-1 shadow-lg">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-content transition hover:bg-raised"
                  >
                    <FileSpreadsheet className="h-4 w-4 text-brand-ink" />
                    Tải xuống CSV
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintPdf}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-content transition hover:bg-raised"
                  >
                    <Printer className="h-4 w-4 text-muted" />
                    In / Lưu PDF
                  </button>
                </div>
              )}
            </div>
          </div>
        }
      />

      {period === 'custom' && (
        <div className="flex flex-wrap items-end gap-3 rounded-lg border border-line bg-surface px-4 py-3">
          <div>
            <label
              htmlFor="report-custom-start"
              className="mb-1 block text-xs font-medium text-muted"
            >
              Từ ngày
            </label>
            <input
              id="report-custom-start"
              type="date"
              value={customRange.startDate}
              onChange={(e) => {
                setCustomRange((prev) => ({ ...prev, startDate: e.target.value }));
                setExportNotice(null);
              }}
              className="field field-sm"
            />
          </div>
          <div>
            <label
              htmlFor="report-custom-end"
              className="mb-1 block text-xs font-medium text-muted"
            >
              Đến ngày
            </label>
            <input
              id="report-custom-end"
              type="date"
              value={customRange.endDate}
              onChange={(e) => {
                setCustomRange((prev) => ({ ...prev, endDate: e.target.value }));
                setExportNotice(null);
              }}
              className="field field-sm"
            />
          </div>
          {customRangeError && (
            <p role="alert" className="text-xs font-medium text-danger">
              {customRangeError}
            </p>
          )}
        </div>
      )}

      {exportNotice && (
        <Notice tone="success" onClose={() => setExportNotice(null)}>
          {exportNotice}
        </Notice>
      )}

      {isError ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Không tải được báo cáo.'}
          onRetry={() => void refetch()}
        />
      ) : isLoading || !report ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-28 animate-pulse rounded-lg border border-line bg-surface p-5"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="h-80 animate-pulse rounded-md border border-line bg-surface lg:col-span-8" />
            <div className="h-80 animate-pulse rounded-md border border-line bg-surface lg:col-span-4" />
          </div>
          <div className="h-64 animate-pulse rounded-md border border-line bg-surface" />
        </div>
      ) : (
        <>
          <AnalyticsKpiGrid kpi={report.kpi} period={report.period} />

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <RevenueSignupsChartCard
                series={report.revenueSeries}
                footnote={report.seriesFootnote}
                granularityLabels={report.granularityLabels}
                comparisonText={report.revenueComparisonText}
              />
            </div>
            <div className="lg:col-span-4">
              <MembershipDistributionCard
                slices={report.membershipDistribution}
                totalMembers={report.totalMembersInDistribution}
                unitLabel={report.distributionUnitLabel}
              />
            </div>
          </div>

          {report.revenueByPaymentMethod && report.revenueByPaymentMethod.length > 0 && (
            <section className="rounded-lg border border-line bg-surface p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-content">
                  Doanh thu theo phương thức thanh toán
                </h2>
                <CreditCard className="h-4 w-4 text-muted" />
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {report.revenueByPaymentMethod.map((item) => (
                  <div
                    key={item.paymentMethod}
                    className="rounded-lg border border-line bg-raised p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-muted">
                        {PAYMENT_METHOD_LABELS[item.paymentMethod] ?? item.paymentMethod}
                      </span>
                      <span className="rounded bg-ok-soft px-1.5 py-0.5 text-xs font-semibold text-ok tabular-nums">
                        {item.percentage}%
                      </span>
                    </div>
                    <p className="mt-2 text-lg font-bold text-content tabular-nums">
                      {formatCurrencyVND(item.revenueVnd)}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {new Intl.NumberFormat('vi-VN').format(item.transactionCount)} giao dịch
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <ClassEnrollmentTableCard
            items={report.classEnrollments}
            totalScheduledClassesToday={report.totalScheduledClassesToday}
            isMockData={report.isMockData}
          />
        </>
      )}
    </div>
  );
}
