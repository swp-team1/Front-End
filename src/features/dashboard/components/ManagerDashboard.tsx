import { CircleCheck, Headphones, Receipt, TriangleAlert, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BarChart } from '@/shared/components/BarChart';
import { buttonClass } from '@/shared/components/buttonClass';
import { Panel } from '@/shared/components/Panel';
import { EmptyState, ErrorState, LoadingRows } from '@/shared/components/StateBlock';
import { PaymentStatus } from '@/shared/constants/enums';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import { ROUTES } from '@/shared/constants/routes';
import { shortMoney, shortPeriod } from '@/shared/utils/chartScale';
import { cn } from '@/shared/utils/cn';
import { formatCurrencyVND, formatDateTimeVN } from '@/shared/utils/format';
import { getMondayOfDateKey } from '@/shared/utils/week';
import { MoreLink } from '@/features/dashboard/components/MoreLink';
import { QueryBlock } from '@/features/dashboard/components/QueryBlock';
import { SessionList } from '@/features/dashboard/components/SessionList';
import {
  useOccupancy,
  useOpenSupport,
  usePaymentQueue,
  useRevenueOverview,
  useWeekSessions,
} from '@/features/dashboard/hooks/useDashboard';
import type { ClassOccupancy } from '@/features/dashboard/types';

interface TodoItem {
  icon: LucideIcon;
  title: string;
  detail: string;
  to?: string;
  action: string;
  urgent?: boolean;
}

/** Gộp 3 nguồn việc: giao dịch cần đối soát, giao dịch đang chờ và yêu cầu hỗ trợ mới. */
function TodoList() {
  const reconciling = usePaymentQueue(PaymentStatus.RECONCILIATION_REQUIRED);
  const pending = usePaymentQueue(PaymentStatus.PENDING);
  const support = useOpenSupport();
  const queries = [reconciling, pending, support];

  if (queries.some((query) => query.isPending)) return <LoadingRows />;

  const items: TodoItem[] = [];
  if (reconciling.data && reconciling.data.total > 0) {
    items.push({
      icon: TriangleAlert,
      title: `${reconciling.data.total} giao dịch cần đối soát`,
      detail: 'Không thu thêm tiền cho các gói này.',
      to: ROUTES.PAYMENTS,
      action: 'Kiểm tra',
      urgent: true,
    });
  }
  if (pending.data && pending.data.total > 0) {
    const newest = pending.data.items[0];
    items.push({
      icon: Receipt,
      title: `${pending.data.total} khoản đang chờ thanh toán`,
      detail: `Mới nhất: ${newest.memberName ?? 'học viên'}, ${formatCurrencyVND(newest.amount)}`,
      to: ROUTES.PAYMENTS,
      action: 'Xem',
    });
  }
  if (support.data && support.data.length > 0) {
    const oldest = support.data.map((request) => request.createdAt).sort()[0];
    items.push({
      icon: Headphones,
      title: `${support.data.length} yêu cầu hỗ trợ đang mở`,
      detail: `Cũ nhất từ ${formatDateTimeVN(oldest)}`,
      to: USE_MOCK_API ? undefined : ROUTES.SUPPORT,
      action: 'Xem',
    });
  }
  const failed = queries.filter((query) => query.isError);

  return (
    <>
      {items.length === 0 && failed.length === 0 && (
        <EmptyState icon={CircleCheck} title="Không có giao dịch chờ hoặc yêu cầu hỗ trợ đang mở" />
      )}
      <ul>
        {items.map(({ icon: Icon, title, detail, to, action, urgent }) => (
          <li
            key={title}
            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-t border-line py-3.5 first:border-0 first:pt-1"
          >
            <Icon
              className={cn('h-5 w-5', urgent && 'text-danger')}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <b>{title}</b>
              <p className="text-sm text-muted">{detail}</p>
            </div>
            {to && (
              <Link
                to={to}
                aria-label={`${action}: ${title}`}
                className={buttonClass('secondary', 'sm')}
              >
                {action}
              </Link>
            )}
          </li>
        ))}
      </ul>
      {failed.length > 0 && (
        <ErrorState
          message="Một số việc cần xử lý chưa tải được."
          onRetry={() => failed.forEach((query) => void query.refetch())}
        />
      )}
    </>
  );
}

function OccupancyList({ classes }: { classes: ClassOccupancy[] }) {
  if (classes.length === 0) return <p className="text-muted">Tuần này chưa có buổi học nào.</p>;

  const topClasses = [...classes]
    .sort((a, b) => b.occupancyRatePercent - a.occupancyRatePercent)
    .slice(0, 5);

  return (
    <ul>
      {topClasses.map((item) => {
        const percent = Math.round(item.occupancyRatePercent);
        return (
          <li key={item.sportClassId} className="py-2.5">
            <div className="flex justify-between gap-3">
              <span className="min-w-0 truncate">{item.sportClassName}</span>
              <span className="shrink-0 text-sm text-muted tabular-nums">
                {item.totalBookings}/{item.totalCapacity} chỗ
                <b className="ml-3 text-content">{percent}%</b>
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded bg-raised">
              <div
                className="h-full rounded-r bg-bar"
                style={{ width: `${Math.min(percent, 100)}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function ManagerDashboard({ todayKey }: { todayKey: string }) {
  const weekStart = getMondayOfDateKey(todayKey);
  const revenue = useRevenueOverview();
  const week = useWeekSessions(weekStart);
  const occupancy = useOccupancy(weekStart);
  const summary = revenue.data?.summary;

  const kpis = [
    { label: 'Giao dịch thành công', value: summary?.paidTransactions },
    { label: 'Học viên đang hoạt động', value: summary?.activeMembers },
    { label: 'Lượt đặt buổi', value: summary?.confirmedBookings },
  ].filter((item) => typeof item.value === 'number');

  return (
    <div className="grid gap-5 xl:grid-cols-12">
      <Panel title="Cần xử lý" className="xl:col-span-5">
        <TodoList />
      </Panel>

      <Panel
        title={`Doanh thu đã thu${revenue.data ? `, ${revenue.data.rangeLabel}` : ''}`}
        action={<MoreLink to={ROUTES.REPORTS}>Báo cáo đầy đủ</MoreLink>}
        className="xl:col-span-7"
      >
        <QueryBlock query={revenue} rows={4}>
          {(data) => (
            <>
              <p className="mb-4 font-display text-[44px] leading-none font-extrabold tabular-nums sm:text-[52px]">
                {formatCurrencyVND(data.summary.paidRevenue)}
              </p>
              <BarChart
                label={USE_MOCK_API ? 'Doanh thu theo nhóm ngày' : 'Doanh thu theo ngày'}
                points={data.points.map((point) => ({
                  label: shortPeriod(point.period),
                  value: point.revenue,
                }))}
                formatValue={formatCurrencyVND}
                formatTick={shortMoney}
              />
            </>
          )}
        </QueryBlock>
      </Panel>

      {kpis.length > 0 && (
        <dl className="flex flex-wrap rounded-lg border border-line bg-surface xl:col-span-12">
          {kpis.map((item) => (
            <div
              key={item.label}
              className="min-w-40 flex-1 border-l border-line px-5 py-4 first:border-0"
            >
              <dt className="text-sm text-muted">{item.label}</dt>
              <dd className="font-display text-4xl leading-tight font-extrabold tabular-nums">
                {new Intl.NumberFormat('vi-VN').format(item.value ?? 0)}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <Panel
        title="Hôm nay"
        action={<MoreLink to={ROUTES.SCHEDULE}>Lịch tuần</MoreLink>}
        className="xl:col-span-7"
      >
        <QueryBlock query={week}>
          {(sessions) => (
            <SessionList
              sessions={sessions.filter((session) => session.sessionDate === todayKey)}
              emptyText="Hôm nay không có buổi học"
            />
          )}
        </QueryBlock>
      </Panel>

      <Panel title="Lớp kín chỗ nhất tuần này" className="xl:col-span-5">
        <QueryBlock query={occupancy}>
          {(classes) => <OccupancyList classes={classes} />}
        </QueryBlock>
      </Panel>
    </div>
  );
}
