import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import { AccountStatus, UserRole } from '@/shared/constants/enums';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import { formatDateTimeVN } from '@/shared/utils/format';
import { cn } from '@/shared/utils/cn';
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
  [UserRole.MEMBER]: 'bg-blue-50 text-blue-600',
  [UserRole.COACH]: 'bg-violet-50 text-violet-600',
  [UserRole.RECEPTIONIST]: 'bg-amber-50 text-amber-700',
  [UserRole.MANAGER]: 'bg-emerald-50 text-emerald-700',
};

const ACCOUNT_STATUS_CONFIG: Record<AccountStatus, { label: string; className: string }> = {
  [AccountStatus.ACTIVE]: { label: 'Đang hoạt động', className: 'bg-emerald-50 text-emerald-600' },
  [AccountStatus.INACTIVE]: { label: 'Ngừng hoạt động', className: 'bg-rose-50 text-rose-600' },
  [AccountStatus.LOCKED]: { label: 'Đã khóa', className: 'bg-slate-100 text-slate-600' },
};

// Mỗi tab danh sách tương ứng một giá trị role gửi lên GET /api/v1/users
const TAB_ROLE: Record<'members' | 'coaches', UserRole> = {
  members: UserRole.MEMBER,
  coaches: UserRole.COACH,
};

const selectClass =
  'rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15';

export function UserManagementPage() {
  const currentUser = useAuthStore((s) => s.user);
  // Phân quyền trên giao diện: chỉ Manager được tạo, đổi vai trò, đổi trạng thái, xem nhật ký.
  // BE vẫn chặn bằng @PreAuthorize("hasRole('MANAGER')"); ẩn nút ở FE chỉ để tránh lỗi 403.
  const isManager = currentUser?.role === UserRole.MANAGER;

  const [activeTab, setActiveTab] = useState<UserTab>('members');
  const [staffRole, setStaffRole] = useState<UserRole>(UserRole.RECEPTIONIST);
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<AccountStatus | ''>('');
  const [page, setPage] = useState(0); // Spring Pageable đếm từ 0
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);

  const listRole =
    activeTab === 'members' || activeTab === 'coaches' ? TAB_ROLE[activeTab] : staffRole;

  const { data: userList, isLoading } = useUsersList({
    role: listRole,
    status: statusFilter || undefined, // không gửi tham số khi chọn "Tất cả"
    keyword: keyword.trim() || undefined,
    page,
    size: PAGE_SIZE,
  });
  const updateStatus = useUpdateUserStatus();

  // BE dev chưa có API đọc nhật ký.
  const showAuditLog = isManager && USE_MOCK_API;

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
  };

  // Nút "Vô hiệu hóa" / "Kích hoạt" → PATCH /api/v1/users/{id}/status
  const handleToggleStatus = (user: UserItem) => {
    const nextStatus =
      user.accountStatus === AccountStatus.ACTIVE ? AccountStatus.INACTIVE : AccountStatus.ACTIVE;
    const question =
      nextStatus === AccountStatus.INACTIVE
        ? `Vô hiệu hóa tài khoản ${user.fullName}? Người này sẽ không đăng nhập được nữa.`
        : `Kích hoạt lại tài khoản ${user.fullName}?`;
    if (!window.confirm(question)) return;
    updateStatus.mutate({ userId: user.id, accountStatus: nextStatus });
  };

  const items = userList?.items ?? [];
  const totalElements = userList?.totalElements ?? 0;
  const totalPages = userList?.totalPages ?? 1;
  const rangeStart = totalElements === 0 ? 0 : page * PAGE_SIZE + 1;
  const rangeEnd = Math.min((page + 1) * PAGE_SIZE, totalElements);
  const isDirectoryTab = activeTab !== 'audit';

  return (
    <div className="mx-auto max-w-[1360px] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200">
        <nav
          className="-mb-px flex items-center gap-6 overflow-x-auto"
          aria-label="Danh mục quản lý người dùng"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleTabChange(tab.key)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-2 border-b-2 pb-3 text-sm font-medium transition',
                  isActive
                    ? 'border-emerald-600 text-emerald-600'
                    : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800',
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {isDirectoryTab && (
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4 sm:p-5">
            <div className="relative min-w-[240px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={keyword}
                onChange={(e) => {
                  setKeyword(e.target.value);
                  setPage(0);
                }}
                placeholder="Tìm theo tên hoặc email"
                aria-label="Tìm kiếm người dùng"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/40 py-2 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/15"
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

            {isManager && (
              <button
                type="button"
                onClick={() => {
                  setEditingUser(null);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-emerald-700"
              >
                <Plus className="h-4 w-4" />
                Thêm người dùng
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3 font-medium">Người dùng</th>
                  <th className="px-4 py-3 font-medium">Email / Số điện thoại</th>
                  <th className="px-4 py-3 font-medium">Vai trò</th>
                  <th className="px-4 py-3 font-medium">Trạng thái tài khoản</th>
                  <th className="px-4 py-3 font-medium">Đăng nhập gần nhất</th>
                  {isManager && <th className="px-5 py-3 text-right font-medium">Thao tác</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-400">
                      Đang tải danh sách người dùng...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-400">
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
                      <tr key={user.id} className="transition hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <UserAvatar fullName={user.fullName} />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900">
                                {user.fullName}
                              </p>
                              <p className="text-xs text-slate-400">#{user.id}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-sm text-slate-700">{user.email}</p>
                          <p className="text-xs text-slate-400">{user.phone ?? '—'}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
                              ROLE_BADGE_CLASSES[user.role],
                            )}
                          >
                            {ROLE_LABELS[user.role]}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
                              statusBadge.className,
                            )}
                          >
                            {statusBadge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-sm text-slate-600">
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
                                  className="text-slate-600 transition hover:text-slate-900"
                                >
                                  Đổi vai trò
                                </button>
                                <button
                                  type="button"
                                  disabled={updateStatus.isPending}
                                  onClick={() => handleToggleStatus(user)}
                                  className={cn(
                                    'transition',
                                    isActive
                                      ? 'text-rose-600 hover:text-rose-700'
                                      : 'text-emerald-600 hover:text-emerald-700',
                                  )}
                                >
                                  {isActive ? 'Vô hiệu hóa' : 'Kích hoạt'}
                                </button>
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

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5 text-xs text-slate-500">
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
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Trang sau"
                  disabled={userList?.last ?? true}
                  onClick={() => setPage((prev) => prev + 1)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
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

      {showAuditLog && activeTab === 'audit' && <RecentAuditLogsCard limit={50} expanded />}

      {isManager && (
        <UserFormModal
          open={modalOpen}
          editingUser={editingUser}
          defaultRole={listRole}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}
