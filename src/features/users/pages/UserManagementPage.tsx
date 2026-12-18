import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, RefreshCw, Search, X } from 'lucide-react';
import { AccountStatus, UserRole } from '@/shared/constants/enums';
import { formatDateTimeVN } from '@/shared/utils/format';
import { serverMessage } from '@/shared/utils/serverMessage';
import { cn } from '@/shared/utils/cn';
import { Modal } from '@/shared/components/Modal';
import { PageHeader } from '@/shared/components/PageHeader';
import { Tabs } from '@/shared/components/Tabs';
import { useAuthStore } from '@/features/auth/store/authStore';
import { useUpdateUserStatus, useUsersList } from '@/features/users/hooks/useUsers';
import { UserAvatar } from '@/features/users/components/UserAvatar';
import { RecentAuditLogsCard } from '@/features/users/components/RecentAuditLogsCard';
import { UserFormModal } from '@/features/users/components/UserFormModal';
import type { UserItem, UserTab } from '@/features/users/types';

const PAGE_SIZE = 10;

const ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.MEMBER]: 'Thành viên',
  [UserRole.COACH]: 'Huấn luyện viên',
  [UserRole.RECEPTIONIST]: 'Lễ tân',
  [UserRole.MANAGER]: 'Quản lý',
};

const ROLE_BADGE_CLASSES: Record<UserRole, string> = {
  [UserRole.MEMBER]: 'bg-info-soft text-info',
  [UserRole.COACH]: 'bg-info-soft text-info',
  [UserRole.RECEPTIONIST]: 'bg-warn-soft text-warn',
  [UserRole.MANAGER]: 'bg-raised text-content',
};

const ACCOUNT_STATUS_CONFIG: Record<AccountStatus, { label: string; className: string }> = {
  [AccountStatus.ACTIVE]: { label: 'Đang hoạt động', className: 'bg-ok-soft text-ok' },
  [AccountStatus.INACTIVE]: { label: 'Ngừng hoạt động', className: 'bg-danger-soft text-danger' },
  [AccountStatus.LOCKED]: { label: 'Đã khóa', className: 'bg-raised text-muted' },
};

// Mỗi tab danh sách tương ứng một giá trị role gửi lên GET /api/v1/users
const TAB_ROLE: Record<'members' | 'coaches', UserRole> = {
  members: UserRole.MEMBER,
  coaches: UserRole.COACH,
};

const selectClass = 'field';

export function UserManagementPage() {
  const currentUser = useAuthStore((s) => s.user);
  // Phân quyền trên giao diện:
  // - Manager: tạo mọi vai trò, đổi vai trò, đổi trạng thái, xem nhật ký.
  // - Receptionist: xem thành viên (FR-06) và tạo tài khoản thành viên (FR-07).
  // BE vẫn chặn bằng @PreAuthorize; ẩn nút ở FE chỉ để tránh lỗi 403.
  const isManager = currentUser?.role === UserRole.MANAGER;
  const isReceptionist = currentUser?.role === UserRole.RECEPTIONIST;
  const canCreateUser = isManager || isReceptionist;

  const [activeTab, setActiveTab] = useState<UserTab>('members');
  const [staffRole, setStaffRole] = useState<UserRole>(UserRole.RECEPTIONIST);
  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<AccountStatus | ''>('');
  const [page, setPage] = useState(0); // Spring Pageable đếm từ 0
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [statusConfirm, setStatusConfirm] = useState<{
    user: UserItem;
    nextStatus: AccountStatus;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedKeyword(keyword.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [keyword]);

  const listRole =
    activeTab === 'members' || activeTab === 'coaches' ? TAB_ROLE[activeTab] : staffRole;

  const isDirectoryTab = activeTab !== 'audit';

  const {
    data: userList,
    isLoading,
    isError,
    error,
    refetch,
  } = useUsersList(
    {
      role: listRole,
      status: statusFilter || undefined, // không gửi tham số khi chọn "Tất cả"
      keyword: debouncedKeyword || undefined,
      page,
      size: PAGE_SIZE,
    },
    isDirectoryTab,
  );
  const updateStatus = useUpdateUserStatus();

  // FR-15: Chỉ Manager được xem nhật ký hoạt động (GET /api/v1/audit-logs)
  const showAuditLog = isManager;

  // Lễ tân chỉ tìm và xem thành viên (FR-06)
  const tabs: { key: UserTab; label: string }[] = isManager
    ? [
        { key: 'members', label: 'Thành viên' },
        { key: 'coaches', label: 'Huấn luyện viên' },
        { key: 'staff', label: 'Nhân viên' },
        ...(showAuditLog ? [{ key: 'audit' as const, label: 'Nhật ký hoạt động' }] : []),
      ]
    : [{ key: 'members', label: 'Thành viên' }];

  const handleTabChange = (nextTab: UserTab) => {
    setActiveTab(nextTab);
    setStatusFilter('');
    setPage(0);
    setActionError(null);
  };

  // Đổi trạng thái tài khoản → PATCH /api/v1/users/{id}/status (ACTIVE / INACTIVE / LOCKED)
  const handleChangeStatus = (user: UserItem, nextStatus: AccountStatus) => {
    setActionError(null);
    setStatusConfirm({ user, nextStatus });
  };

  const handleConfirmChangeStatus = () => {
    if (!statusConfirm || updateStatus.isPending) return;
    const { user, nextStatus } = statusConfirm;
    setActionError(null);
    updateStatus.mutate(
      { userId: user.id, accountStatus: nextStatus },
      {
        onSuccess: () => {
          setStatusConfirm(null);
        },
        onError: (err) => {
          setStatusConfirm(null);
          setActionError(serverMessage(err, {}, 'Không thể cập nhật trạng thái tài khoản.'));
        },
      },
    );
  };

  const items = userList?.items ?? [];
  const totalElements = userList?.totalElements ?? 0;
  const totalPages = Math.max(1, userList?.totalPages ?? 1);
  const rangeStart = totalElements === 0 ? 0 : page * PAGE_SIZE + 1;
  const rangeEnd = Math.min((page + 1) * PAGE_SIZE, totalElements);
  const columnCount = isManager ? 6 : 5;

  return (
    <div className="mx-auto max-w-[1360px] space-y-6">
      <PageHeader title={isManager ? 'Người dùng' : 'Thành viên'} />
      {tabs.length > 1 && (
        <Tabs
          ariaLabel="Danh mục quản lý người dùng"
          items={tabs.map(({ key, label }) => ({ id: key, label }))}
          value={activeTab}
          onChange={handleTabChange}
        />
      )}

      {isDirectoryTab && (
        <section className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="flex flex-wrap items-center gap-3 border-b border-line p-4 sm:p-5">
            <div className="relative min-w-[240px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={keyword}
                onChange={(e) => {
                  setKeyword(e.target.value);
                  setPage(0);
                }}
                placeholder="Tìm theo tên, email hoặc số điện thoại"
                aria-label="Tìm kiếm người dùng"
                className="field w-full pr-3.5 pl-10"
              />
            </div>

            {activeTab === 'staff' && (
              <select
                aria-label="Lọc theo vai trò"
                value={staffRole}
                onChange={(e) => {
                  setStaffRole(e.target.value as UserRole);
                  setPage(0);
                }}
                className={selectClass}
              >
                <option value={UserRole.RECEPTIONIST}>Vai trò: Lễ tân</option>
                <option value={UserRole.MANAGER}>Vai trò: Quản lý</option>
              </select>
            )}

            <select
              aria-label="Lọc theo trạng thái"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as AccountStatus | '');
                setPage(0);
              }}
              className={selectClass}
            >
              <option value="">Trạng thái: Tất cả</option>
              <option value={AccountStatus.ACTIVE}>Đang hoạt động</option>
              <option value={AccountStatus.INACTIVE}>Ngừng hoạt động</option>
              <option value={AccountStatus.LOCKED}>Đã khóa</option>
            </select>

            {canCreateUser && (
              <button
                type="button"
                onClick={() => {
                  setEditingUser(null);
                  setModalOpen(true);
                }}
                className="btn btn-primary"
              >
                <Plus className="h-4 w-4" />
                {isManager ? 'Thêm người dùng' : 'Thêm thành viên'}
              </button>
            )}
          </div>

          {actionError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 border-b border-danger/30 bg-danger-soft px-5 py-3 text-xs text-danger"
            >
              <span>{actionError}</span>
              <button
                type="button"
                aria-label="Đóng thông báo lỗi"
                onClick={() => setActionError(null)}
                className="inline-flex h-5 w-5 items-center justify-center rounded text-danger hover:bg-danger/10"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-raised text-xs font-medium text-muted">
                  <th className="px-5 py-3 font-medium">Người dùng</th>
                  <th className="px-4 py-3 font-medium">Email / Số điện thoại</th>
                  <th className="px-4 py-3 font-medium">Vai trò</th>
                  <th className="px-4 py-3 font-medium">Trạng thái tài khoản</th>
                  <th className="px-4 py-3 font-medium">Đăng nhập gần nhất</th>
                  {isManager && <th className="px-5 py-3 text-right font-medium">Thao tác</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-sm">
                {isLoading ? (
                  <tr>
                    <td colSpan={columnCount} className="px-5 py-10 text-center text-sm text-muted">
                      Đang tải danh sách người dùng...
                    </td>
                  </tr>
                ) : isError ? (
                  <tr>
                    <td colSpan={columnCount} className="px-5 py-10 text-center">
                      <p className="text-sm text-danger">
                        {serverMessage(
                          error,
                          {},
                          error instanceof Error &&
                            /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(
                              error.message,
                            )
                            ? error.message
                            : 'Không thể tải danh sách người dùng.',
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => void refetch()}
                        className="btn btn-secondary mt-3 inline-flex items-center gap-1.5 text-xs"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Thử lại
                      </button>
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={columnCount} className="px-5 py-10 text-center text-sm text-muted">
                      Không tìm thấy người dùng phù hợp với bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  items.map((user) => {
                    const statusBadge = ACCOUNT_STATUS_CONFIG[user.accountStatus];
                    const isActive = user.accountStatus === AccountStatus.ACTIVE;
                    // BR17: Manager không tự khóa hay tự đổi vai trò của mình
                    const isSelf = user.id === currentUser?.id;

                    return (
                      <tr key={user.id} className="transition hover:bg-raised">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <UserAvatar fullName={user.fullName} />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-content">{user.fullName}</p>
                              <p className="text-xs text-muted">#{user.id}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-sm text-content">{user.email}</p>
                          <p className="text-xs text-muted">{user.phone ?? '—'}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-medium',
                              ROLE_BADGE_CLASSES[user.role],
                            )}
                          >
                            {ROLE_LABELS[user.role]}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-medium',
                              statusBadge.className,
                            )}
                          >
                            {statusBadge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-sm text-muted">
                          {user.lastLoginAt ? formatDateTimeVN(user.lastLoginAt) : 'Chưa đăng nhập'}
                        </td>
                        {isManager && (
                          <td className="px-5 py-3.5 text-right">
                            {!isSelf && (
                              <div className="inline-flex items-center gap-3 text-xs font-medium">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingUser(user);
                                    setModalOpen(true);
                                  }}
                                  className="text-muted transition hover:text-content"
                                >
                                  Đổi vai trò
                                </button>
                                {isActive ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={updateStatus.isPending}
                                      onClick={() => handleChangeStatus(user, AccountStatus.LOCKED)}
                                      className="text-warn transition hover:text-content"
                                    >
                                      Khóa
                                    </button>
                                    <button
                                      type="button"
                                      disabled={updateStatus.isPending}
                                      onClick={() =>
                                        handleChangeStatus(user, AccountStatus.INACTIVE)
                                      }
                                      className="text-danger transition hover:text-danger"
                                    >
                                      Vô hiệu hóa
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={updateStatus.isPending}
                                    onClick={() => handleChangeStatus(user, AccountStatus.ACTIVE)}
                                    className="text-brand-ink transition hover:text-content"
                                  >
                                    {user.accountStatus === AccountStatus.LOCKED
                                      ? 'Mở khóa'
                                      : 'Kích hoạt'}
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3.5 text-xs text-muted">
            <span>
              Hiển thị {rangeStart}–{rangeEnd} trên {totalElements.toLocaleString('vi-VN')} người
              dùng
            </span>
            <div className="flex items-center gap-2">
              <span>
                Trang {page + 1} / {totalPages}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Trang trước"
                  disabled={page <= 0}
                  onClick={() => setPage((prev) => Math.max(0, prev - 1))}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-line bg-surface text-muted transition hover:bg-raised disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Trang sau"
                  disabled={userList?.last ?? true}
                  onClick={() => setPage((prev) => prev + 1)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-line bg-surface text-muted transition hover:bg-raised disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {showAuditLog && isDirectoryTab && (
        <RecentAuditLogsCard limit={3} onViewAll={() => handleTabChange('audit')} />
      )}

      {showAuditLog && activeTab === 'audit' && <RecentAuditLogsCard limit={10} expanded />}

      {canCreateUser && (
        <UserFormModal
          open={modalOpen}
          editingUser={isManager ? editingUser : null}
          defaultRole={isReceptionist ? UserRole.MEMBER : listRole}
          memberOnly={isReceptionist}
          onClose={() => setModalOpen(false)}
        />
      )}

      {statusConfirm && (
        <Modal
          title={
            statusConfirm.nextStatus === AccountStatus.LOCKED
              ? 'Khóa tài khoản'
              : statusConfirm.nextStatus === AccountStatus.INACTIVE
                ? 'Vô hiệu hóa tài khoản'
                : statusConfirm.user.accountStatus === AccountStatus.LOCKED
                  ? 'Mở khóa tài khoản'
                  : 'Kích hoạt tài khoản'
          }
          description={`${statusConfirm.user.fullName} · ${statusConfirm.user.email}`}
          onClose={() => {
            if (!updateStatus.isPending) setStatusConfirm(null);
          }}
          busy={updateStatus.isPending}
          className="max-w-md"
        >
          <div className="space-y-4">
            <p className="text-sm text-content">
              {statusConfirm.nextStatus === AccountStatus.LOCKED
                ? `Khóa tài khoản ${statusConfirm.user.fullName}? Người này sẽ không đăng nhập được nữa.`
                : statusConfirm.nextStatus === AccountStatus.INACTIVE
                  ? `Vô hiệu hóa tài khoản ${statusConfirm.user.fullName}? Người này sẽ không đăng nhập được nữa.`
                  : statusConfirm.user.accountStatus === AccountStatus.LOCKED
                    ? `Mở khóa tài khoản ${statusConfirm.user.fullName}?`
                    : `Kích hoạt lại tài khoản ${statusConfirm.user.fullName}?`}
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={updateStatus.isPending}
                onClick={() => setStatusConfirm(null)}
                className="btn btn-secondary"
              >
                Quay lại
              </button>
              <button
                type="button"
                disabled={updateStatus.isPending}
                onClick={handleConfirmChangeStatus}
                className={
                  statusConfirm.nextStatus === AccountStatus.ACTIVE
                    ? 'btn btn-primary'
                    : 'btn btn-danger-solid'
                }
              >
                {updateStatus.isPending ? 'Đang cập nhật…' : 'Xác nhận'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
