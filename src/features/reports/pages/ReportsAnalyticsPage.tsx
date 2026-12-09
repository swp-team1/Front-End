import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  ChevronDown,
  CreditCard,
  Download,
  FileSpreadsheet,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import { formatCurrencyVND } from '@/shared/utils/format';
import { useManagerAnalyticsReport } from '@/features/reports/hooks/useReports';
import { AnalyticsKpiGrid } from '@/features/reports/components/AnalyticsKpiGrid';
import { RevenueSignupsChartCard } from '@/features/reports/components/RevenueSignupsChartCard';
import { MembershipDistributionCard } from '@/features/reports/components/MembershipDistributionCard';
import { ClassEnrollmentTableCard } from '@/features/reports/components/ClassEnrollmentTableCard';
import type { ManagerAnalyticsReport, ReportPeriod } from '@/features/reports/types';

const PERIOD_OPTIONS: { value: ReportPeriod; label: string }[] = [
  { value: 'this_month', label: 'Tháng này' },
  { value: 'this_quarter', label: 'Quý này' },
  { value: 'this_year', label: 'Năm nay' },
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
    ['Doanh thu (VNĐ)', String(report.kpi.monthlyRevenueVnd)],
    ['Tỷ lệ lấp đầy lớp học (%)', String(report.kpi.classOccupancyRatePct)],
    [
      report.kpi.sessionsLabel ?? 'Lớp học hoạt động hôm nay',
      String(report.kpi.activeClassesToday),
    ],
    [],
    ['Phân bổ gói thành viên', report.distributionUnitLabel ?? 'Số hội viên', 'Tỷ lệ (%)'],
    ...report.membershipDistribution.map((s) => [s.name, String(s.membersCount), `${s.percentage}%`]),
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

  const escaped = rows.map((row) =>
    row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(','),
  );
  return `\uFEFF${escaped.join('\r\n')}`;
}

export function ReportsAnalyticsPage() {
  const [period, setPeriod] = useState<ReportPeriod>('this_month');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  const { data: report, isLoading, isError, error, refetch } = useManagerAnalyticsReport(period);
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
      {/* Header + Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Tổng quan doanh thu
            </h1>
            {isMockMode && (
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                Mock UI
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Theo dõi hiệu suất trung tâm, tăng trưởng hội viên và nhu cầu lớp học.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {report && (
            <span className="hidden text-xs font-medium text-slate-500 xl:inline">
              {report.dateRangeLabel}
            </span>
          )}

          <div className="relative flex items-center">
            <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
            <select
              aria-label="Chọn kỳ báo cáo"
              value={period}
              onChange={(e) => {
                setPeriod(e.target.value as ReportPeriod);
                setExportNotice(null);
              }}
              className="appearance-none rounded-xl border border-slate-200 bg-white py-2 pr-8 pl-9 text-xs font-medium text-slate-700 shadow-xs outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
            >
              {PERIOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-slate-400" />
          </div>

          <div ref={exportMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setExportMenuOpen((prev) => !prev)}
              disabled={!report}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              Xuất CSV / PDF
            </button>

            {exportMenuOpen && (
              <div className="absolute right-0 z-20 mt-2 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                  Tải xuống CSV
                </button>
                <button
                  type="button"
                  onClick={handlePrintPdf}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  <Printer className="h-4 w-4 text-slate-500" />
                  In / Lưu PDF
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {exportNotice && (
        <div
          role="status"
          className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800"
        >
          <span>{exportNotice}</span>
          <button
            type="button"
            onClick={() => setExportNotice(null)}
            className="text-emerald-700 underline hover:text-emerald-900"
          >
            Đóng
          </button>
        </div>
      )}

      {isError ? (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50/70 p-5 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="text-sm font-semibold text-rose-900">
                Không thể tải dữ liệu báo cáo &amp; thống kê
              </p>
              <p className="mt-0.5 text-xs text-rose-700">
                {error instanceof Error
                  ? error.message
                  : 'Đã xảy ra lỗi khi kết nối máy chủ báo cáo.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 shadow-xs transition hover:bg-rose-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Thử lại
          </button>
        </div>
      ) : isLoading || !report ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-8" />
            <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-4" />
          </div>
          <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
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
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  Doanh thu theo phương thức thanh toán
                </h2>
                <CreditCard className="h-4 w-4 text-slate-400" />
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {report.revenueByPaymentMethod.map((item) => (
                  <div
                    key={item.paymentMethod}
                    className="rounded-lg border border-slate-100 bg-slate-50/60 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-600">
                        {PAYMENT_METHOD_LABELS[item.paymentMethod] ?? item.paymentMethod}
                      </span>
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700 tabular-nums">
                        {item.percentage}%
                      </span>
                    </div>
                    <p className="mt-2 text-lg font-bold text-slate-900 tabular-nums">
                      {formatCurrencyVND(item.revenueVnd)}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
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
