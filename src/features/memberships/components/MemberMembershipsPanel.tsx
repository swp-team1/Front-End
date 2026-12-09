import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  Package,
  RefreshCw,
} from 'lucide-react';
import { SubscriptionStatus } from '@/shared/constants/enums';
import { paymentSubscriptionCheckoutPath } from '@/shared/constants/routes';
import { ApiClientError } from '@/shared/types/api';
import { formatCurrencyVND, formatLocalDate } from '@/shared/utils/format';
import {
  canRenewSubscription,
  findPendingPaymentSubscription,
  formatSessionLimit,
} from '@/features/memberships/constants';
import {
  useActivePackages,
  useCreateMySubscription,
  useMySubscriptions,
  useRenewMySubscription,
} from '@/features/memberships/hooks/useMemberships';
import { SubscriptionStatusBadge } from '@/features/memberships/components/SubscriptionStatusBadge';
import type {
  MembershipCheckoutState,
  MembershipPackage,
  MemberSubscription,
} from '@/features/memberships/types';

interface MemberMembershipsPanelProps {
  memberId: number;
}

export function MemberMembershipsPanel({ memberId }: MemberMembershipsPanelProps) {
  const navigate = useNavigate();
  const packagesQuery = useActivePackages();
  const subscriptionsQuery = useMySubscriptions(memberId);
  const createSubscription = useCreateMySubscription(memberId);
  const renewSubscription = useRenewMySubscription(memberId);

  const [actionError, setActionError] = useState<string | null>(null);
  const [busyPackageId, setBusyPackageId] = useState<number | null>(null);
  const [busyRenewSubId, setBusyRenewSubId] = useState<number | null>(null);

  const packages = packagesQuery.data ?? [];
  const subscriptions = subscriptionsQuery.data ?? [];
  const pendingSubscription = findPendingPaymentSubscription(subscriptions);
  const isMutating = createSubscription.isPending || renewSubscription.isPending;

  const goToCheckout = (subscription: MemberSubscription) => {
    const state: MembershipCheckoutState = {
      from: 'memberships',
      subscription,
    };
    navigate(paymentSubscriptionCheckoutPath(subscription.id), { state });
  };

  const handlePurchase = async (pkg: MembershipPackage) => {
    setActionError(null);

    // Contract Membership – Payment: đã có PENDING_PAYMENT thì dùng lại ID cũ, không POST tạo mới tránh 409
    if (pendingSubscription) {
      goToCheckout(pendingSubscription);
      return;
    }

    setBusyPackageId(pkg.id);
    try {
      const created = await createSubscription.mutateAsync({ membershipPackageId: pkg.id });
      goToCheckout(created);
    } catch (error) {
      if (error instanceof ApiClientError && error.code === 409) {
        await subscriptionsQuery.refetch();
      }
      setActionError(
        error instanceof ApiClientError
          ? error.message
          : 'Không thể tạo gói đăng ký. Vui lòng thử lại.',
      );
    } finally {
      setBusyPackageId(null);
    }
  };

  const handleRenew = async (subscription: MemberSubscription) => {
    setActionError(null);

    if (pendingSubscription) {
      goToCheckout(pendingSubscription);
      return;
    }

    setBusyRenewSubId(subscription.id);
    try {
      const renewed = await renewSubscription.mutateAsync(subscription.id);
      goToCheckout(renewed);
    } catch (error) {
      if (error instanceof ApiClientError && error.code === 409) {
        await subscriptionsQuery.refetch();
      }
      setActionError(
        error instanceof ApiClientError
          ? error.message
          : 'Không thể gia hạn gói thành viên. Vui lòng thử lại.',
      );
    } finally {
      setBusyRenewSubId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner cảnh báo gói PENDING_PAYMENT — tái sử dụng ID để chuyển sang Payment */}
      {pendingSubscription && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 sm:p-5"
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-amber-950">
                Bạn đang có gói chờ thanh toán (#{pendingSubscription.id})
              </p>
              <p className="mt-0.5 text-xs text-amber-900/90">
                <strong>{pendingSubscription.membershipPackageName}</strong> —{' '}
                {formatCurrencyVND(pendingSubscription.price)} (dự kiến hiệu lực{' '}
                {formatLocalDate(pendingSubscription.startDate)} –{' '}
                {formatLocalDate(pendingSubscription.endDate)}). Vui lòng hoàn tất thanh toán gói
                này trước khi đăng ký gói khác.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => goToCheckout(pendingSubscription)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
          >
            <CreditCard className="h-4 w-4" />
            Tiếp tục thanh toán
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {actionError}
        </div>
      )}

      {/* Phần 1: Gói thành viên của tôi */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Gói thành viên của tôi</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Theo dõi thời hạn sử dụng, số buổi còn lại và gia hạn nhanh chỉ với một chạm.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void subscriptionsQuery.refetch()}
            disabled={subscriptionsQuery.isFetching}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${subscriptionsQuery.isFetching ? 'animate-spin' : ''}`}
            />
            Làm mới
          </button>
        </div>

        {subscriptionsQuery.isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2].map((item) => (
              <div key={item} className="h-14 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : subscriptionsQuery.isError ? (
          <div className="p-8 text-center">
            <p className="text-sm text-rose-600">
              {subscriptionsQuery.error instanceof ApiClientError
                ? subscriptionsQuery.error.message
                : 'Không thể tải danh sách gói thành viên của bạn.'}
            </p>
            <button
              type="button"
              onClick={() => void subscriptionsQuery.refetch()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Thử lại
            </button>
          </div>
        ) : subscriptions.length === 0 ? (
          <div className="p-8 text-center">
            <Package className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              Bạn chưa đăng ký gói thành viên nào
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Chọn một gói tập phù hợp bên dưới để bắt đầu đặt lớp và tập luyện.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500 uppercase">
                  <th className="px-5 py-3">Gói đăng ký</th>
                  <th className="px-4 py-3">Hiệu lực</th>
                  <th className="px-4 py-3">Số buổi còn lại</th>
                  <th className="px-4 py-3">Giá lúc mua</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-5 py-3 text-right">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subscriptions.map((sub) => {
                  const isPendingPayment = sub.status === SubscriptionStatus.PENDING_PAYMENT;
                  const renewable = canRenewSubscription(sub);
                  const isRenewingThis = busyRenewSubId === sub.id;

                  return (
                    <tr key={sub.id} className="transition hover:bg-slate-50/60">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{sub.membershipPackageName}</p>
                        <p className="mt-0.5 text-xs text-slate-400">Mã gói #{sub.id}</p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-700">
                        {formatLocalDate(sub.startDate)} – {formatLocalDate(sub.endDate)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-700">
                        {sub.remainingSessions === null
                          ? 'Không giới hạn'
                          : `${sub.remainingSessions} buổi`}
                      </td>
                      <td className="px-4 py-3.5 font-semibold whitespace-nowrap text-slate-900">
                        {formatCurrencyVND(sub.price)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <SubscriptionStatusBadge status={sub.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {isPendingPayment ? (
                          <button
                            type="button"
                            onClick={() => goToCheckout(sub)}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                          >
                            <CreditCard className="h-3.5 w-3.5" />
                            Thanh toán ngay
                          </button>
                        ) : renewable ? (
                          <button
                            type="button"
                            onClick={() => void handleRenew(sub)}
                            disabled={isMutating || Boolean(pendingSubscription)}
                            title={
                              pendingSubscription
                                ? 'Vui lòng hoàn tất gói đang chờ thanh toán trước khi gia hạn'
                                : 'Gia hạn thêm kỳ mới cho gói này'
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`h-3.5 w-3.5 ${isRenewingThis ? 'animate-spin' : ''}`}
                            />
                            {isRenewingThis ? 'Đang tạo...' : 'Gia hạn'}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Phần 2: Danh sách gói tập đang mở bán */}
      <section className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Gói thành viên đang mở bán</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Khi mua gói mới, hệ thống tự động nối tiếp ngày hiệu lực nếu bạn vẫn còn gói đang hoạt
            động.
          </p>
        </div>

        {packagesQuery.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((card) => (
              <div
                key={card}
                className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              />
            ))}
          </div>
        ) : packagesQuery.isError ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm text-rose-600">
              {packagesQuery.error instanceof ApiClientError
                ? packagesQuery.error.message
                : 'Không thể tải danh sách gói đang mở bán.'}
            </p>
            <button
              type="button"
              onClick={() => void packagesQuery.refetch()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Thử lại
            </button>
          </div>
        ) : packages.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Hiện chưa có gói thành viên nào đang mở bán.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {packages.map((pkg) => {
              const isBuyingThis = busyPackageId === pkg.id;
              return (
                <article
                  key={pkg.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition hover:border-emerald-300"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-base font-bold text-slate-900">{pkg.name}</h3>
                      <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        {pkg.durationDays} ngày
                      </span>
                    </div>

                    <p className="mt-3 text-2xl font-bold tracking-tight text-emerald-700">
                      {formatCurrencyVND(pkg.price)}
                    </p>

                    {pkg.description && (
                      <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                        {pkg.description}
                      </p>
                    )}

                    <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                      <li className="flex items-center gap-2">
                        <CalendarDays className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span>Thời hạn sử dụng: {pkg.durationDays} ngày</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{formatSessionLimit(pkg.sessionLimit)}</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Clock className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span>Kích hoạt ngay sau khi thanh toán thành công</span>
                      </li>
                    </ul>
                  </div>

                  <div className="mt-5 pt-2">
                    {pendingSubscription ? (
                      <button
                        type="button"
                        onClick={() => goToCheckout(pendingSubscription)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
                      >
                        Thanh toán gói đang chờ (#{pendingSubscription.id})
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handlePurchase(pkg)}
                        disabled={isMutating}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {isBuyingThis ? 'Đang tạo đơn...' : 'Mua gói ngay'}
                        {!isBuyingThis && <ArrowRight className="h-4 w-4" />}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
