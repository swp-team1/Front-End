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
  findPendingPaymentSubscription,
  formatSessionLimit,
} from '@/features/memberships/constants';
import {
  useActivePackages,
  useCreateSubscriptionForMember,
  useMemberLookup,
  useMemberSubscriptions,
  useRenewSubscriptionForMember,
} from '@/features/memberships/hooks/useMemberships';
import { SubscriptionStatusBadge } from '@/features/memberships/components/SubscriptionStatusBadge';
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
  const pendingSubscription = findPendingPaymentSubscription(memberSubscriptions);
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
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:col-span-4">
        <div className="border-b border-slate-100 p-4 sm:p-5">
          <h2 className="text-base font-semibold text-slate-900">1. Chọn học viên</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Tìm theo họ tên, email hoặc số điện thoại để xem và đăng ký gói hộ.
          </p>
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={memberKeyword}
              onChange={(e) => setMemberKeyword(e.target.value)}
              disabled={isMutating}
              placeholder="Tìm học viên..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3.5 pl-9 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
            />
          </div>
        </div>

        <div className="max-h-[480px] divide-y divide-slate-100 overflow-y-auto">
          {membersQuery.isLoading ? (
            <div className="space-y-2.5 p-4">
              {[1, 2, 3].map((row) => (
                <div key={row} className="h-14 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : membersQuery.isError ? (
            <div className="p-6 text-center">
              <p className="text-xs text-rose-600">
                {membersQuery.error instanceof ApiClientError
                  ? membersQuery.error.message
                  : 'Không thể tải danh sách học viên.'}
              </p>
              <button
                type="button"
                onClick={() => void membersQuery.refetch()}
                className="mt-2.5 inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Thử lại
              </button>
            </div>
          ) : members.length === 0 ? (
            <div className="p-8 text-center">
              <Users className="mx-auto h-7 w-7 text-slate-300" />
              <p className="mt-2 text-xs text-slate-500">Không tìm thấy học viên phù hợp.</p>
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
                      ? 'flex w-full items-start justify-between gap-2 bg-emerald-50/80 px-4 py-3.5 text-left transition disabled:cursor-not-allowed disabled:opacity-75'
                      : 'flex w-full items-start justify-between gap-2 px-4 py-3.5 text-left transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50'
                  }
                >
                  <div className="min-w-0">
                    <p
                      className={
                        isSelected
                          ? 'truncate text-sm font-semibold text-emerald-800'
                          : 'truncate text-sm font-semibold text-slate-900'
                      }
                    >
                      {member.fullName}
                    </p>
                    <p className="truncate text-xs text-slate-500">{member.email}</p>
                    {member.phone && (
                      <p className="mt-0.5 text-[11px] text-slate-400">{member.phone}</p>
                    )}
                  </div>
                  {isSelected && <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />}
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Cột phải: Gói hiện tại & đăng ký / gia hạn hộ */}
      <div className="space-y-5 lg:col-span-8">
        {!selectedMember ? (
          <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <Users className="h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-800">
              Chọn một học viên ở cột bên trái để bắt đầu
            </p>
            <p className="mt-1 max-w-md text-xs text-slate-500">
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
                    ? 'flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4'
                    : 'rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700'
                }
              >
                <div className="flex items-start gap-2.5">
                  {actionFeedback.tone === 'success' && (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  )}
                  <div className="text-sm">
                    <p
                      className={
                        actionFeedback.tone === 'success'
                          ? 'font-semibold text-emerald-900'
                          : 'font-medium text-rose-700'
                      }
                    >
                      {actionFeedback.message}
                    </p>
                    {actionFeedback.tone === 'success' && actionFeedback.handoff && (
                      <p className="mt-0.5 text-xs text-emerald-800">
                        Hiệu lực dự kiến:{' '}
                        {formatLocalDate(actionFeedback.handoff.subscription.startDate)} –{' '}
                        {formatLocalDate(actionFeedback.handoff.subscription.endDate)} · Số tiền:{' '}
                        {formatCurrencyVND(actionFeedback.handoff.subscription.price)}. Học viên
                        cũng có thể tự thanh toán PayOS trên tài khoản cá nhân.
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
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-55"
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
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                  <div>
                    <p className="text-sm font-semibold text-amber-950">
                      Học viên đang có gói chờ thanh toán (#{pendingSubscription.id})
                    </p>
                    <p className="mt-0.5 text-xs text-amber-900/90">
                      <strong>{pendingSubscription.membershipPackageName}</strong> —{' '}
                      {formatCurrencyVND(pendingSubscription.price)} (
                      {formatLocalDate(pendingSubscription.startDate)} –{' '}
                      {formatLocalDate(pendingSubscription.endDate)}). Dùng lại mã gói này để ghi
                      nhận thanh toán, không tạo thêm gói mới tránh lỗi 409.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => goToCounterPayments(selectedMember, pendingSubscription)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  Xử lý thanh toán (#{pendingSubscription.id})
                </button>
              </div>
            )}

            {/* Form đăng ký gói mới hộ học viên */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    2. Đăng ký gói mới hộ {selectedMember.fullName}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {selectedMember.email}
                    {selectedMember.phone ? ` · ${selectedMember.phone}` : ''}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label
                    htmlFor="staff-package-select"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Chọn gói thành viên đang mở bán
                  </label>
                  <select
                    id="staff-package-select"
                    value={selectedPackageId}
                    onChange={(e) => setSelectedPackageId(e.target.value)}
                    disabled={packagesQuery.isLoading || Boolean(pendingSubscription)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 disabled:bg-slate-50 disabled:text-slate-400"
                  >
                    <option value="">-- Chọn gói tập --</option>
                    {activePackages.map((pkg) => (
                      <option key={pkg.id} value={pkg.id}>
                        {pkg.name} — {formatCurrencyVND(pkg.price)} ({pkg.durationDays} ngày,{' '}
                        {formatSessionLimit(pkg.sessionLimit)})
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCreateForMember()}
                  disabled={
                    !selectedPackage || isMutating || Boolean(pendingSubscription)
                  }
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <Package className="h-4 w-4" />
                  {createForMember.isPending ? 'Đang tạo...' : 'Đăng ký hộ học viên'}
                </button>
              </div>
            </section>

            {/* Danh sách gói của học viên + nút gia hạn hộ */}
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    3. Danh sách gói của {selectedMember.fullName}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Gia hạn trực tiếp gói đang hoạt động, đã lên lịch hoặc đã hết hạn.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void memberSubsQuery.refetch()}
                  disabled={memberSubsQuery.isFetching}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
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
                    <div key={row} className="h-14 animate-pulse rounded-xl bg-slate-100" />
                  ))}
                </div>
              ) : memberSubsQuery.isError ? (
                <div className="p-8 text-center">
                  <p className="text-sm text-rose-600">
                    {memberSubsQuery.error instanceof ApiClientError
                      ? memberSubsQuery.error.message
                      : 'Không thể tải danh sách gói của học viên.'}
                  </p>
                </div>
              ) : memberSubscriptions.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  Học viên này chưa có gói thành viên nào.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500 uppercase">
                        <th className="px-5 py-3">Gói đăng ký</th>
                        <th className="px-4 py-3">Hiệu lực</th>
                        <th className="px-4 py-3">Giá</th>
                        <th className="px-4 py-3">Trạng thái</th>
                        <th className="px-5 py-3 text-right">Hành động</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {memberSubscriptions.map((sub) => {
                        const renewable = canRenewSubscription(sub);
                        const isRenewingThis = busyRenewSubId === sub.id;
                        return (
                          <tr key={sub.id} className="transition hover:bg-slate-50/60">
                            <td className="px-5 py-3.5">
                              <p className="font-semibold text-slate-900">
                                {sub.membershipPackageName}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-400">
                                Mã gói #{sub.id} ·{' '}
                                {sub.remainingSessions === null
                                  ? 'Không giới hạn buổi'
                                  : `Còn ${sub.remainingSessions} buổi`}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap text-slate-700">
                              {formatLocalDate(sub.startDate)} – {formatLocalDate(sub.endDate)}
                            </td>
                            <td className="px-4 py-3.5 font-semibold whitespace-nowrap text-slate-900">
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
                                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-55"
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
                                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <RefreshCw
                                    className={`h-3.5 w-3.5 ${isRenewingThis ? 'animate-spin' : ''}`}
                                  />
                                  {isRenewingThis ? 'Đang tạo...' : 'Gia hạn hộ'}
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
          </>
        )}
      </div>
    </div>
  );
}
