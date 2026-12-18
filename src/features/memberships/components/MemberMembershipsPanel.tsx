import { pendingForMember, PENDING_CONFLICT } from '@/shared/utils/pendingSubscription';
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CreditCard, Package } from 'lucide-react';
import { Modal } from '@/shared/components/Modal';
import { Notice } from '@/shared/components/Notice';
import { EmptyState, ErrorState, LoadingRows } from '@/shared/components/StateBlock';
import { PackageType, SubscriptionStatus } from '@/shared/constants/enums';
import { PHOTOS } from '@/shared/constants/photos';
import { paymentSubscriptionCheckoutPath, ROUTES } from '@/shared/constants/routes';
import { ApiClientError } from '@/shared/types/api';
import { cn } from '@/shared/utils/cn';
import { formatCurrencyVND, formatLocalDate } from '@/shared/utils/format';
import { isPtPackage } from '@/shared/utils/packageType';
import {
  canRenewSubscription,
  formatPackageTypeSummary,
  formatSessionLimit,
  resolvePackageType,
} from '@/features/memberships/constants';
import {
  useActivePackages,
  useCancelSubscription,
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
  const location = useLocation();
  const packagesQuery = useActivePackages();
  const subscriptionsQuery = useMySubscriptions(memberId);
  const createSubscription = useCreateMySubscription(memberId);
  const renewSubscription = useRenewMySubscription(memberId);
  const cancelSubscription = useCancelSubscription();

  const [actionError, setActionError] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<MemberSubscription | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [busyPackageId, setBusyPackageId] = useState<number | null>(null);
  const [busyRenewSubId, setBusyRenewSubId] = useState<number | null>(null);
  const [catalogTypeFilter, setCatalogTypeFilter] = useState<'ALL' | PackageType>('ALL');

  const packages = useMemo(() => packagesQuery.data ?? [], [packagesQuery.data]);
  const filteredPackages = useMemo(
    () =>
      catalogTypeFilter === 'ALL'
        ? packages
        : packages.filter((pkg) => resolvePackageType(pkg.packageType) === catalogTypeFilter),
    [packages, catalogTypeFilter],
  );
  const subscriptions = subscriptionsQuery.data ?? [];
  const { subscription: pendingSubscription, conflict } = pendingForMember(subscriptions);
  const isMutating =
    createSubscription.isPending || renewSubscription.isPending || cancelSubscription.isPending;

  const openCancelModal = (subscription: MemberSubscription) => {
    setCancelError(null);
    setCancelTarget(subscription);
  };

  const closeCancelModal = () => {
    if (cancelSubscription.isPending) return;
    setCancelError(null);
    setCancelTarget(null);
  };

  const confirmCancelPending = async () => {
    if (!cancelTarget || cancelSubscription.isPending) return;
    setCancelError(null);
    setActionError(null);
    try {
      await cancelSubscription.mutateAsync(cancelTarget.id);
      setCancelTarget(null);
    } catch (error) {
      setCancelError(
        error instanceof Error
          ? error.message
          : 'Không thể hủy gói chờ thanh toán. Vui lòng thử lại.',
      );
    }
  };

  const goToCheckout = (subscription: MemberSubscription) => {
    const state: MembershipCheckoutState = {
      from: 'memberships',
      subscription,
    };
    // background: checkout mở dạng cửa sổ nổi trên trang này.
    navigate(paymentSubscriptionCheckoutPath(subscription.id), {
      state: { ...state, background: location },
    });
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

  if (conflict) return <p role="alert">{PENDING_CONFLICT}</p>;

  const renewButton = (subscription: MemberSubscription) => (
    <button
      type="button"
      onClick={() => void handleRenew(subscription)}
      disabled={isMutating || Boolean(pendingSubscription)}
      className="btn btn-secondary"
    >
      {busyRenewSubId === subscription.id ? 'Đang tạo…' : 'Gia hạn'}
    </button>
  );

  const active = subscriptions.filter((sub) => sub.status === SubscriptionStatus.ACTIVE);
  const scheduled = subscriptions.filter((sub) => sub.status === SubscriptionStatus.SCHEDULED);
  const past = subscriptions.filter(
    (sub) =>
      sub.status === SubscriptionStatus.EXPIRED || sub.status === SubscriptionStatus.CANCELLED,
  );

  return (
    <div className="space-y-5">
      {/* Đang có gói chờ thanh toán thì dùng lại đúng gói đó, không tạo gói mới (BE trả 409). */}
      {pendingSubscription && (
        <section
          role="status"
          className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg bg-warn-soft px-5 py-4 text-warn"
        >
          <CreditCard className="h-6 w-6 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <div className="min-w-0 flex-1 basis-60">
            <p className="font-bold">Bạn đang có gói chờ thanh toán (#{pendingSubscription.id})</p>
            <p className="text-sm">
              {pendingSubscription.membershipPackageName} (
              {formatPackageTypeSummary(
                pendingSubscription.packageType,
                pendingSubscription.sessionDurationMinutes,
              )}
              ), {formatCurrencyVND(pendingSubscription.price)}, dùng từ{' '}
              {formatLocalDate(pendingSubscription.startDate)} đến{' '}
              {formatLocalDate(pendingSubscription.endDate)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openCancelModal(pendingSubscription)}
              disabled={isMutating}
              className="btn btn-secondary"
            >
              Hủy gói chờ này
            </button>
            <button
              type="button"
              onClick={() => goToCheckout(pendingSubscription)}
              disabled={isMutating}
              className="btn btn-primary"
            >
              Tiếp tục thanh toán
            </button>
          </div>
        </section>
      )}

      {actionError && <Notice tone="danger">{actionError}</Notice>}

      {subscriptionsQuery.isPending ? (
        <LoadingRows rows={4} label="Đang tải gói của bạn…" />
      ) : subscriptionsQuery.isError ? (
        <ErrorState
          message={
            subscriptionsQuery.error instanceof ApiClientError
              ? subscriptionsQuery.error.message
              : 'Không thể tải danh sách gói thành viên của bạn.'
          }
          onRetry={() => void subscriptionsQuery.refetch()}
        />
      ) : (
        <div className={cn('grid gap-5', scheduled.length > 0 && 'lg:grid-cols-[1.8fr_1fr]')}>
          <div className="grid gap-5">
            {active.length === 0 && (
              <EmptyState
                icon={Package}
                title="Bạn chưa có gói nào đang dùng"
                className="content-center rounded-lg border border-line bg-surface py-12"
              >
                Chọn một gói bên dưới để bắt đầu đặt lớp và tập luyện.
              </EmptyState>
            )}
            {active.map((sub) => {
              const pt = isPtPackage(sub.packageType);
              return (
                <CurrentPass
                  key={sub.id}
                  subscription={sub}
                  action={
                    <div className="flex flex-wrap items-center gap-2.5">
                      {renewButton(sub)}
                      {pt && (
                        <Link to={ROUTES.PT} className="btn btn-primary">
                          Đặt lịch PT 1-1
                        </Link>
                      )}
                    </div>
                  }
                  hint={
                    pendingSubscription
                      ? 'Trả xong gói đang chờ thì mới gia hạn được.'
                      : pt
                        ? 'Gói PT 1-1 hoạt động song song với gói lớp nhóm; thời lượng buổi đã cố định lúc mua.'
                        : 'Gói gia hạn nối tiếp ngay sau ngày hết hạn.'
                  }
                />
              );
            })}
          </div>
          {scheduled.length > 0 && (
            <div className="grid gap-5">
              {scheduled.map((sub) => (
                <section
                  key={sub.id}
                  className="grid content-center gap-2 rounded-lg border-2 border-dashed border-line p-6"
                >
                  <SubscriptionStatusBadge status={sub.status} className="justify-self-start" />
                  <h2 className="text-2xl leading-tight font-bold">{sub.membershipPackageName}</h2>
                  <p>
                    Tự kích hoạt ngày {formatLocalDate(sub.startDate)}, dùng đến{' '}
                    {formatLocalDate(sub.endDate)}. {sessionsText(sub)}.
                  </p>
                  <p className="text-sm text-muted">Mã gói #{sub.id}</p>
                  <div className="mt-2">{renewButton(sub)}</div>
                </section>
              ))}
            </div>
          )}
        </div>
      )}

      <section className="pt-5">
        <header className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h2 className="text-lg font-bold">Gói đang mở bán</h2>
            <p className="text-muted">
              {pendingSubscription
                ? 'Bạn cần hoàn tất gói đang chờ trước khi mua thêm.'
                : 'Gói lớp nhóm tự nối tiếp khi còn hạn; gói PT 1-1 kích hoạt ngay và chạy song song.'}
            </p>
          </div>
          <select
            aria-label="Lọc loại gói mở bán"
            value={catalogTypeFilter}
            onChange={(e) => setCatalogTypeFilter(e.target.value as 'ALL' | PackageType)}
            className="field field-sm"
          >
            <option value="ALL">Tất cả loại gói</option>
            <option value={PackageType.GROUP_CLASS}>Gói lớp nhóm</option>
            <option value={PackageType.PERSONAL_TRAINING}>Gói PT 1-1</option>
          </select>
        </header>

        {packagesQuery.isPending ? (
          <LoadingRows rows={4} label="Đang tải gói mở bán…" />
        ) : packagesQuery.isError ? (
          <ErrorState
            message={
              packagesQuery.error instanceof ApiClientError
                ? packagesQuery.error.message
                : 'Không thể tải danh sách gói đang mở bán.'
            }
            onRetry={() => void packagesQuery.refetch()}
          />
        ) : filteredPackages.length === 0 ? (
          <EmptyState icon={Package} title="Hiện chưa có gói nào đang mở bán" />
        ) : (
          <ul>
            {filteredPackages.map((pkg) => {
              const pt = isPtPackage(pkg.packageType);
              return (
                <li
                  key={pkg.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 border-t border-line py-4 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_130px_auto]"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold">{pkg.name}</h3>
                      <span
                        className={
                          pt
                            ? 'inline-flex items-center rounded-md bg-brand/15 px-2 py-0.5 text-xs font-medium text-brand-ink ring-1 ring-brand/40 ring-inset'
                            : 'inline-flex items-center rounded-md bg-info-soft px-2 py-0.5 text-xs font-medium text-info ring-1 ring-info/40 ring-inset'
                        }
                      >
                        {formatPackageTypeSummary(pkg.packageType, pkg.sessionDurationMinutes)}
                      </span>
                    </div>
                    {pkg.description && <p className="text-sm text-muted">{pkg.description}</p>}
                  </div>
                  <p className="text-sm text-muted max-md:col-start-1">
                    {pkg.durationDays} ngày, {formatSessionLimit(pkg.sessionLimit).toLowerCase()}
                  </p>
                  <p className="text-lg font-bold whitespace-nowrap tabular-nums max-md:col-start-1 md:text-right">
                    {formatCurrencyVND(pkg.price)}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handlePurchase(pkg)}
                    disabled={isMutating || Boolean(pendingSubscription)}
                    aria-label={`Mua gói ngay: ${pkg.name}`}
                    className="btn btn-secondary max-md:col-start-2 max-md:row-span-3 max-md:row-start-1"
                  >
                    {busyPackageId === pkg.id ? 'Đang tạo…' : 'Mua gói'}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {past.length > 0 && (
        <details className="border-t border-line pt-4" open={active.length === 0}>
          <summary className="cursor-pointer py-1 font-semibold">
            Gói đã kết thúc ({past.length})
          </summary>
          <ul className="mt-2">
            {past.map((sub) => (
              <li
                key={sub.id}
                className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line py-3 first:border-0"
              >
                <div>
                  <p className="font-semibold">{sub.membershipPackageName}</p>
                  <p className="text-sm text-muted">
                    Mã gói #{sub.id} ·{' '}
                    {formatPackageTypeSummary(sub.packageType, sub.sessionDurationMinutes)}
                  </p>
                </div>
                <p className="text-sm text-muted tabular-nums">
                  {formatLocalDate(sub.startDate)} đến {formatLocalDate(sub.endDate)}
                </p>
                <p className="font-semibold tabular-nums">{formatCurrencyVND(sub.price)}</p>
                <SubscriptionStatusBadge status={sub.status} />
                {canRenewSubscription(sub) && renewButton(sub)}
              </li>
            ))}
          </ul>
        </details>
      )}

      {cancelTarget && (
        <Modal
          title="Hủy gói chờ thanh toán"
          description={`Đơn đăng ký #${cancelTarget.id} · ${formatCurrencyVND(cancelTarget.price)}`}
          onClose={closeCancelModal}
          busy={cancelSubscription.isPending}
          className="max-w-md"
        >
          <div className="space-y-4">
            <p className="text-sm">
              Hủy đơn đăng ký gói <strong>{cancelTarget.membershipPackageName}</strong> (
              {formatLocalDate(cancelTarget.startDate)} đến {formatLocalDate(cancelTarget.endDate)})
              để chọn gói khác? Sau khi hủy, bạn sẽ không thể thanh toán tiếp cho đơn này.
            </p>
            {cancelError && <Notice tone="danger">{cancelError}</Notice>}
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={cancelSubscription.isPending}
                onClick={closeCancelModal}
                className="btn btn-secondary"
              >
                Quay lại
              </button>
              <button
                type="button"
                disabled={cancelSubscription.isPending}
                onClick={() => void confirmCancelPending()}
                className="btn btn-danger-solid"
              >
                {cancelSubscription.isPending ? 'Đang hủy…' : 'Xác nhận hủy'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

const sessionsText = (subscription: MemberSubscription) =>
  subscription.remainingSessions === null
    ? 'Không giới hạn số buổi'
    : `Còn ${subscription.remainingSessions} buổi`;

/** Thẻ gói đang dùng: thông tin bên trái, ảnh mờ dần ở bên phải. */
function CurrentPass({
  subscription,
  action,
  hint,
}: {
  subscription: MemberSubscription;
  action: ReactNode;
  hint: string;
}) {
  return (
    <section className="relative flex overflow-hidden rounded-lg bg-shell text-shell-content max-md:flex-col md:min-h-[300px] md:items-center">
      <img
        src={PHOTOS.squat}
        alt=""
        className="h-48 w-full object-cover object-[50%_25%] md:absolute md:inset-y-0 md:right-0 md:h-full md:w-[55%] md:[mask-image:linear-gradient(90deg,transparent,#000_45%)]"
      />
      <div className="relative max-w-xl p-6 sm:p-7">
        <div className="flex flex-wrap items-center gap-2">
          <SubscriptionStatusBadge status={subscription.status} />
          <span className="inline-flex items-center rounded-md bg-white/10 px-2.5 py-0.5 text-xs font-medium text-shell-content">
            {formatPackageTypeSummary(
              subscription.packageType,
              subscription.sessionDurationMinutes,
            )}
          </span>
        </div>
        <h2 className="mt-3 font-display text-4xl leading-tight font-extrabold sm:text-5xl">
          {subscription.membershipPackageName}
        </h2>
        <p className="text-sm text-shell-muted">Mã gói #{subscription.id}</p>
        <dl className="mt-4 mb-5 flex flex-wrap gap-x-8 gap-y-3">
          <div>
            <dt className="text-sm text-shell-muted">Số buổi</dt>
            <dd className="text-lg font-bold">{sessionsText(subscription)}</dd>
          </div>
          <div>
            <dt className="text-sm text-shell-muted">Hết hạn</dt>
            <dd className="text-lg font-bold tabular-nums">
              {formatLocalDate(subscription.endDate)}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-shell-muted">Giá lúc mua</dt>
            <dd className="text-lg font-bold tabular-nums">
              {formatCurrencyVND(subscription.price)}
            </dd>
          </div>
        </dl>
        {action}
        <p className="mt-2 text-sm text-shell-muted">{hint}</p>
      </div>
    </section>
  );
}
