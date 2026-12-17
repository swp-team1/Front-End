import { pendingForMember, PENDING_CONFLICT } from '@/shared/utils/pendingSubscription';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Package,
  RefreshCw,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { paymentCounterCollectPath } from '@/shared/constants/routes';
import { ApiClientError } from '@/shared/types/api';
import { formatCurrencyVND, formatLocalDate } from '@/shared/utils/format';
import {
  canRenewSubscription,
  formatPackageTypeSummary,
  formatSessionLimit,
} from '@/features/memberships/constants';
import {
  useActivePackages,
  useCreateSubscriptionForMember,
  useMemberLookup,
  useMemberSubscriptions,
  useRenewSubscriptionForMember,
} from '@/features/memberships/hooks/useMemberships';
import { CancelPendingSubscriptionDialog } from '@/features/memberships/components/CancelPendingSubscriptionDialog';
import { SubscriptionStatusBadge } from '@/features/memberships/components/SubscriptionStatusBadge';
import { canCancelPendingSubscription } from '@/features/memberships/subscriptionCancel';
import type {
  MemberLookupOption,
  MembershipPackage,
  MemberSubscription,
} from '@/features/memberships/types';

export interface StaffPaymentHandoffState {
  from: 'memberships';
  memberId: number;
  memberName: string;
  subscription: MemberSubscription;
}

export function StaffCounterSubscriptionsPanel() {
  const navigate = useNavigate();
  const [memberKeyword, setMemberKeyword] = useState('');
  const [selectedMember, setSelectedMember] = useState<MemberLookupOption | null>(null);
  const [selectedPackageId, setSelectedPackageId] = useState<string>('');
  const [actionFeedback, setActionFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
    handoff?: {
      memberId: number;
      memberName: string;
      subscription: MemberSubscription;
    };
  } | null>(null);
  const [busyRenewSubId, setBusyRenewSubId] = useState<number | null>(null);

  const membersQuery = useMemberLookup(memberKeyword);
  const packagesQuery = useActivePackages();
  const memberSubsQuery = useMemberSubscriptions(selectedMember?.id ?? null);

  const createForMember = useCreateSubscriptionForMember();
  const renewForMember = useRenewSubscriptionForMember();

  const members = membersQuery.data ?? [];
  const activePackages = packagesQuery.data ?? [];
  const memberSubscriptions = memberSubsQuery.data ?? [];
  const { subscription: pendingSubscription, conflict } = pendingForMember(memberSubscriptions);
  const isMutating = createForMember.isPending || renewForMember.isPending;

  const selectedPackage: MembershipPackage | undefined = activePackages.find(
    (pkg) => String(pkg.id) === selectedPackageId,
  );

  const goToCounterPayments = (
    member: { id: number; fullName: string },
    subscription: MemberSubscription,
  ) => {
    const state: StaffPaymentHandoffState = {
      from: 'memberships',
      memberId: member.id,
      memberName: member.fullName,
      subscription,
    };
    navigate(paymentCounterCollectPath(member.id, subscription.id), { state });
  };

  const handleSelectMember = (member: MemberLookupOption) => {
    if (isMutating) return;
    setSelectedMember(member);
    setActionFeedback(null);
  };

  const handleCreateForMember = async () => {
    const targetMember = selectedMember;
    if (!targetMember || !selectedPackage || isMutating) return;
    setActionFeedback(null);

    if (pendingSubscription) {
      setActionFeedback({
        tone: 'error',
        message: `Học viên đã có gói chờ thanh toán (#${pendingSubscription.id}). Vui lòng xử lý thanh toán gói này trước khi tạo thêm.`,
        handoff: {
          memberId: targetMember.id,
          memberName: targetMember.fullName,
          subscription: pendingSubscription,
        },
      });
      return;
    }

    try {
      const created = await createForMember.mutateAsync({
        memberId: targetMember.id,
        payload: { membershipPackageId: selectedPackage.id },
      });
      setActionFeedback({
        tone: 'success',
        message: `Đã tạo gói "${created.membershipPackageName}" (#${created.id}) chờ thanh toán cho ${targetMember.fullName}.`,
        handoff: {
          memberId: targetMember.id,
          memberName: targetMember.fullName,
          subscription: created,
        },
      });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === 409) {
        await memberSubsQuery.refetch();
      }
      setActionFeedback({
        tone: 'error',
        message:
          error instanceof ApiClientError
            ? error.message
            : 'Không thể tạo gói hộ học viên. Vui lòng thử lại.',
      });
    }
  };

  const handleRenewForMember = async (subscription: MemberSubscription) => {
    const targetMember = selectedMember;
    if (!targetMember || isMutating) return;
    setActionFeedback(null);

    if (pendingSubscription) {
      setActionFeedback({
        tone: 'error',
        message: `Học viên đang có gói chờ thanh toán (#${pendingSubscription.id}). Không thể tạo thêm lượt gia hạn mới.`,
        handoff: {
          memberId: targetMember.id,
          memberName: targetMember.fullName,
          subscription: pendingSubscription,
        },
      });
      return;
    }

    setBusyRenewSubId(subscription.id);
    try {
      const renewed = await renewForMember.mutateAsync({
        memberId: targetMember.id,
        subscriptionId: subscription.id,
      });
      setActionFeedback({
        tone: 'success',
        message: `Đã tạo lượt gia hạn "${renewed.membershipPackageName}" (#${renewed.id}) chờ thanh toán cho ${targetMember.fullName}.`,
        handoff: {
          memberId: targetMember.id,
          memberName: targetMember.fullName,
          subscription: renewed,
        },
      });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === 409) {
        await memberSubsQuery.refetch();
      }
      setActionFeedback({
        tone: 'error',
        message:
          error instanceof ApiClientError
            ? error.message
            : 'Không thể gia hạn gói hộ học viên. Vui lòng thử lại.',
      });
    } finally {
      setBusyRenewSubId(null);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Cột trái: Tìm & chọn học viên */}
      <section className="overflow-hidden rounded-lg border border-line bg-surface lg:col-span-4">
        <div className="border-b border-line p-4 sm:p-5">
          <h2 className="text-base font-semibold text-content">1. Chọn học viên</h2>
          <p className="mt-0.5 text-xs text-muted">
            Tìm theo họ tên, email hoặc số điện thoại để xem và đăng ký gói hộ.
          </p>
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={memberKeyword}
              onChange={(e) => setMemberKeyword(e.target.value)}
              disabled={isMutating}
              placeholder="Tìm học viên..."
              className="field w-full pr-3.5 pl-9 disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>
        </div>

        <div className="max-h-[480px] divide-y divide-line overflow-y-auto">
          {membersQuery.isLoading ? (
            <div className="space-y-2.5 p-4">
              {[1, 2, 3].map((row) => (
                <div key={row} className="h-14 animate-pulse rounded-md bg-line/60" />
              ))}
            </div>
          ) : membersQuery.isError ? (
            <div className="p-6 text-center">
              <p className="text-xs text-danger">
                {membersQuery.error instanceof ApiClientError
                  ? membersQuery.error.message
                  : 'Không thể tải danh sách học viên.'}
              </p>
              <button
                type="button"
                onClick={() => void membersQuery.refetch()}
                className="btn btn-secondary btn-sm mt-2.5"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Thử lại
              </button>
            </div>
          ) : members.length === 0 ? (
            <div className="p-8 text-center">
              <Users className="mx-auto h-7 w-7 text-muted" />
              <p className="mt-2 text-xs text-muted">Không tìm thấy học viên phù hợp.</p>
            </div>
          ) : (
            members.map((member) => {
              const isSelected = selectedMember?.id === member.id;
              return (
                <button
                  key={member.id}
                  type="button"
                  disabled={isMutating}
                  onClick={() => handleSelectMember(member)}
                  className={
                    isSelected
                      ? 'flex w-full items-start justify-between gap-2 bg-brand/12 px-4 py-3.5 text-left transition disabled:cursor-not-allowed disabled:opacity-75'
                      : 'flex w-full items-start justify-between gap-2 px-4 py-3.5 text-left transition hover:bg-raised disabled:cursor-not-allowed disabled:opacity-50'
                  }
                >
                  <div className="min-w-0">
                    <p
                      className={
                        isSelected
                          ? 'truncate text-sm font-semibold text-brand-ink'
                          : 'truncate text-sm font-semibold text-content'
                      }
                    >
                      {member.fullName}
                    </p>
                    <p className="truncate text-xs text-muted">{member.email}</p>
                    {member.phone && <p className="mt-0.5 text-xs text-muted">{member.phone}</p>}
                  </div>
                  {isSelected && <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-ink" />}
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Cột phải: Gói hiện tại & đăng ký / gia hạn hộ */}
      <div className="space-y-5 lg:col-span-8">
        {conflict ? (
          <p role="alert">{PENDING_CONFLICT}</p>
        ) : !selectedMember ? (
          <div className="flex min-h-[320px] flex-col items-center justify-center rounded-lg border border-dashed border-line bg-surface p-8 text-center">
            <Users className="h-10 w-10 text-muted" />
            <p className="mt-3 text-sm font-semibold text-content">
              Chọn một học viên ở cột bên trái để bắt đầu
            </p>
            <p className="mt-1 max-w-md text-xs text-muted">
              Bạn có thể xem lịch sử gói tập của học viên, tạo gói mới hoặc gia hạn hộ tại quầy rồi
              chuyển sang mục Thanh toán & Hóa đơn.
            </p>
          </div>
        ) : (
          <>
            {/* Thông báo kết quả thao tác */}
            {actionFeedback && (
              <div
                role={actionFeedback.tone === 'error' ? 'alert' : 'status'}
                className={
                  actionFeedback.tone === 'success'
                    ? 'flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ok/40 bg-ok-soft p-4'
                    : 'rounded-lg border border-danger/40 bg-danger-soft p-4 text-sm text-danger'
                }
              >
                <div className="flex items-start gap-2.5">
                  {actionFeedback.tone === 'success' && (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-ink" />
                  )}
                  <div className="text-sm">
                    <p
                      className={
                        actionFeedback.tone === 'success'
                          ? 'font-semibold text-brand-ink'
                          : 'font-medium text-danger'
                      }
                    >
                      {actionFeedback.message}
                    </p>
                    {actionFeedback.tone === 'success' && actionFeedback.handoff && (
                      <p className="mt-0.5 text-xs text-brand-ink">
                        Hiệu lực dự kiến:{' '}
                        {formatLocalDate(actionFeedback.handoff.subscription.startDate)} –{' '}
                        {formatLocalDate(actionFeedback.handoff.subscription.endDate)} · Số tiền:{' '}
                        {formatCurrencyVND(actionFeedback.handoff.subscription.price)}. Học viên
                        cũng có thể tự thanh toán bằng mã VietQR trên tài khoản cá nhân.
                      </p>
                    )}
                  </div>
                </div>

                {actionFeedback.tone === 'success' && actionFeedback.handoff && (
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() =>
                      goToCounterPayments(
                        {
                          id: actionFeedback.handoff!.memberId,
                          fullName: actionFeedback.handoff!.memberName,
                        },
                        actionFeedback.handoff!.subscription,
                      )
                    }
                    className="btn btn-primary btn-sm"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    Sang Thanh toán & Hóa đơn
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Banner cảnh báo nếu học viên đã có PENDING_PAYMENT */}
            {pendingSubscription && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warn/40 bg-warn-soft p-4"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warn" />
                  <div>
                    <p className="text-sm font-semibold text-warn">
                      Học viên đang có gói chờ thanh toán (#{pendingSubscription.id})
                    </p>
                    <p className="mt-0.5 text-xs text-warn">
                      <strong>{pendingSubscription.membershipPackageName}</strong> —{' '}
                      {formatCurrencyVND(pendingSubscription.price)} (
                      {formatLocalDate(pendingSubscription.startDate)} –{' '}
                      {formatLocalDate(pendingSubscription.endDate)}). Dùng lại mã gói này để ghi
                      nhận thanh toán, không tạo thêm gói mới tránh lỗi 409.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => goToCounterPayments(selectedMember, pendingSubscription)}
                    className="btn btn-primary btn-sm"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    Xử lý thanh toán (#{pendingSubscription.id})
                  </button>
                  {canCancelPendingSubscription(pendingSubscription) && (
                    <CancelPendingSubscriptionDialog
                      key={pendingSubscription.id}
                      subscription={pendingSubscription}
                      memberId={selectedMember.id}
                      memberName={selectedMember.fullName}
                      disabled={isMutating}
                      className="btn btn-danger btn-sm"
                      onCancelled={(cancelled) =>
                        setActionFeedback({
                          tone: 'success',
                          message: `Đã hủy gói "${cancelled.membershipPackageName}" (#${cancelled.id}) của ${selectedMember.fullName}. Có thể đăng ký gói khác cho học viên.`,
                        })
                      }
                      onStateChanged={(message) => setActionFeedback({ tone: 'error', message })}
                    />
                  )}
                </div>
              </div>
            )}

            {/* Form đăng ký gói mới hộ học viên */}
            <section className="rounded-lg border border-line bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-content">
                    2. Đăng ký gói mới hộ {selectedMember.fullName}
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    {selectedMember.email}
                    {selectedMember.phone ? ` · ${selectedMember.phone}` : ''}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label
                    htmlFor="staff-package-select"
                    className="block text-xs font-medium text-content"
                  >
                    Chọn gói thành viên đang mở bán
                  </label>
                  <select
                    id="staff-package-select"
                    value={selectedPackageId}
                    onChange={(e) => setSelectedPackageId(e.target.value)}
                    disabled={packagesQuery.isLoading || isMutating || Boolean(pendingSubscription)}
                    className="field mt-1 w-full"
                  >
                    <option value="">-- Chọn gói tập --</option>
                    {activePackages.map((pkg) => (
                      <option key={pkg.id} value={pkg.id}>
                        [{formatPackageTypeSummary(pkg.packageType, pkg.sessionDurationMinutes)}]{' '}
                        {pkg.name} — {formatCurrencyVND(pkg.price)} ({pkg.durationDays} ngày,{' '}
                        {formatSessionLimit(pkg.sessionLimit)})
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCreateForMember()}
                  disabled={!selectedPackage || isMutating || Boolean(pendingSubscription)}
                  className="btn btn-primary shrink-0"
                >
                  <Package className="h-4 w-4" />
                  {createForMember.isPending ? 'Đang tạo...' : 'Đăng ký hộ học viên'}
                </button>
              </div>
            </section>

            {/* Danh sách gói của học viên + nút gia hạn hộ */}
            <section className="overflow-hidden rounded-lg border border-line bg-surface">
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <div>
                  <h2 className="text-base font-semibold text-content">
                    3. Danh sách gói của {selectedMember.fullName}
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Gia hạn trực tiếp gói đang hoạt động, đã lên lịch hoặc đã hết hạn.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void memberSubsQuery.refetch()}
                  disabled={memberSubsQuery.isFetching}
                  className="btn btn-secondary btn-sm"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${memberSubsQuery.isFetching ? 'animate-spin' : ''}`}
                  />
                  Làm mới
                </button>
              </div>

              {memberSubsQuery.isLoading ? (
                <div className="space-y-3 p-5">
                  {[1, 2].map((row) => (
                    <div key={row} className="h-14 animate-pulse rounded-md bg-line/60" />
                  ))}
                </div>
              ) : memberSubsQuery.isError ? (
                <div className="p-8 text-center">
                  <p className="text-sm text-danger">
                    {memberSubsQuery.error instanceof ApiClientError
                      ? memberSubsQuery.error.message
                      : 'Không thể tải danh sách gói của học viên.'}
                  </p>
                </div>
              ) : memberSubscriptions.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted">
                  Học viên này chưa có gói thành viên nào.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-line bg-raised text-xs font-semibold text-muted">
                        <th className="px-5 py-3">Gói đăng ký</th>
                        <th className="px-4 py-3">Hiệu lực</th>
                        <th className="px-4 py-3">Giá</th>
                        <th className="px-4 py-3">Trạng thái</th>
                        <th className="px-5 py-3 text-right">Hành động</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {memberSubscriptions.map((sub) => {
                        const renewable = canRenewSubscription(sub);
                        const isRenewingThis = busyRenewSubId === sub.id;
                        return (
                          <tr key={sub.id} className="transition hover:bg-raised">
                            <td className="px-5 py-3.5">
                              <p className="font-semibold text-content">
                                {sub.membershipPackageName}
                              </p>
                              <p className="mt-0.5 text-xs text-muted">
                                Mã gói #{sub.id} ·{' '}
                                {formatPackageTypeSummary(
                                  sub.packageType,
                                  sub.sessionDurationMinutes,
                                )}{' '}
                                ·{' '}
                                {sub.remainingSessions === null
                                  ? 'Không giới hạn buổi'
                                  : `Còn ${sub.remainingSessions} buổi`}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap text-content">
                              {formatLocalDate(sub.startDate)} – {formatLocalDate(sub.endDate)}
                            </td>
                            <td className="px-4 py-3.5 font-semibold whitespace-nowrap text-content">
                              {formatCurrencyVND(sub.price)}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <SubscriptionStatusBadge status={sub.status} />
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                              {sub.id === pendingSubscription?.id ? (
                                <button
                                  type="button"
                                  disabled={isMutating}
                                  onClick={() => goToCounterPayments(selectedMember, sub)}
                                  className="btn btn-primary btn-sm"
                                >
                                  <CreditCard className="h-3.5 w-3.5" />
                                  Thanh toán
                                </button>
                              ) : renewable ? (
                                <button
                                  type="button"
                                  onClick={() => void handleRenewForMember(sub)}
                                  disabled={isMutating || Boolean(pendingSubscription)}
                                  title={
                                    pendingSubscription
                                      ? 'Học viên đang có gói chờ thanh toán'
                                      : 'Gia hạn thêm kỳ mới hộ học viên'
                                  }
                                  className="btn btn-secondary btn-sm"
                                >
                                  <RefreshCw
                                    className={`h-3.5 w-3.5 ${isRenewingThis ? 'animate-spin' : ''}`}
                                  />
                                  {isRenewingThis ? 'Đang tạo...' : 'Gia hạn hộ'}
                                </button>
                              ) : (
                                <span className="text-xs text-muted">—</span>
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
          </>
        )}
      </div>
    </div>
  );
}
