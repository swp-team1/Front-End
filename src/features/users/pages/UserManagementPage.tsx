import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import {
  AccountStatus,
  SubscriptionStatus,
  UserRole,
} from '@/shared/constants/enums';
import { formatLocalDate } from '@/shared/utils/format';
import { cn } from '@/shared/utils/cn';
import {
  useToggleUserStatus,
  useUsersList,
  useUserSummary,
} from '@/features/users/hooks/useUsers';
import { UserAvatar } from '@/features/users/components/UserAvatar';
import { RolesPermissionsCard } from '@/features/users/components/RolesPermissionsCard';
import { RecentAuditLogsCard } from '@/features/users/components/RecentAuditLogsCard';
import { UserFormModal } from '@/features/users/components/UserFormModal';
import type { UserItem, UserTab } from '@/features/users/types';

const PAGE_SIZE = 4;

const SHORT_ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.MEMBER]: 'Thành viên',
  [UserRole.COACH]: 'Huấn luyện viên',
  [UserRole.RECEPTIONIST]: 'Lễ tân',
  [UserRole.CENTER_MANAGER]: 'Quản lý',
};

const ROLE_BADGE_CLASSES: Record<UserRole, string> = {
  [UserRole.MEMBER]: 'bg-blue-50 text-blue-600',
  [UserRole.COACH]: 'bg-violet-50 text-violet-600',
  [UserRole.RECEPTIONIST]: 'bg-amber-50 text-amber-700',
  [UserRole.CENTER_MANAGER]: 'bg-emerald-50 text-emerald-700',
};

const SUBSCRIPTION_STATUS_CONFIG: Record<
  SubscriptionStatus,
  { label: string; className: string }
> = {
  [SubscriptionStatus.ACTIVE]: {
    label: 'Đang hoạt động',
    className: 'bg-emerald-50 text-emerald-600',
  },
  [SubscriptionStatus.EXPIRED]: {
    label: 'Hết hạn',
    className: 'bg-rose-50 text-rose-600',
  },
  [SubscriptionStatus.PENDING_PAYMENT]: {
    label: 'Chờ thanh toán',
    className: 'bg-amber-50 text-amber-700',
  },
  [SubscriptionStatus.CANCELLED]: {
    label: 'Đã hủy',
    className: 'bg-slate-100 text-slate-600',
  },
};

const ACCOUNT_STATUS_CONFIG: Record<AccountStatus, { label: string; className: string }> = {
  [AccountStatus.ACTIVE]: {
    label: 'Đang hoạt động',
    className: 'bg-emerald-50 text-emerald-600',
  },
  [AccountStatus.INACTIVE]: {
    label: 'Ngừng hoạt động',
    className: 'bg-rose-50 text-rose-600',
  },
  [AccountStatus.LOCKED]: {
    label: 'Đã khóa',
    className: 'bg-slate-100 text-slate-600',
  },
};

export function UserManagementPage() {
  const [activeTab, setActiveTab] = useState<UserTab>('members');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<SubscriptionStatus | AccountStatus | 'ALL'>(
    'ALL',
  );
  const [page, setPage] = useState(1);

  const [selectedPermissionRole, setSelectedPermissionRole] = useState<UserRole>(
    UserRole.RECEPTIONIST,
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);

  const listTab: 'members' | 'coaches' | 'staff' =
    activeTab === 'coaches' || activeTab === 'staff' ? activeTab : 'members';

  const { data: summary } = useUserSummary();
  const { data: userList, isLoading } = useUsersList({
    tab: listTab,
    search,
    role: roleFilter,
    status: statusFilter,
    page,
    size: PAGE_SIZE,
  });
  const toggleStatus = useToggleUserStatus();

  const tabs: { key: UserTab; label: string; count?: number }[] = [
    { key: 'members', label: 'Thành viên', count: summary?.totalMembers },
    { key: 'coaches', label: 'Huấn luyện viên', count: summary?.totalCoaches },
    { key: 'staff', label: 'Nhân viên', count: summary?.totalStaff },
    { key: 'roles', label: 'Vai trò & Phân quyền' },
    { key: 'audit', label: 'Nhật ký hoạt động' },
  ];

  const handleTabChange = (nextTab: UserTab) => {
    setActiveTab(nextTab);
    setRoleFilter('ALL');
    setStatusFilter('ALL');
    setPage(1);
  };

  const handleOpenCreateModal = () => {
    setEditingUser(null);
    setModalOpen(true);
  };

  const handleOpenEditModal = (user: UserItem) => {
    setEditingUser(user);
    setModalOpen(true);
  };

  const defaultModalRole: UserRole =
    activeTab === 'coaches'
      ? UserRole.COACH
      : activeTab === 'staff'
        ? UserRole.RECEPTIONIST
        : UserRole.MEMBER;

  const items = userList?.items ?? [];
  const totalItems = userList?.totalItems ?? 0;
  const totalPages = userList?.totalPages ?? 1;
  const currentPage = userList?.page ?? page;
  const rangeStart = totalItems === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, totalItems);

  const entityLabel =
    listTab === 'members'
      ? 'thành viên'
      : listTab === 'coaches'
        ? 'huấn luyện viên'
        : 'nhân viên';

  const isDirectoryTab =
    activeTab === 'members' || activeTab === 'coaches' || activeTab === 'staff';

  return (
    <div className="mx-auto max-w-[1360px] space-y-6">
      {/* Tabs Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200">
        <nav className="-mb-px flex items-center gap-6 overflow-x-auto" aria-label="Danh mục quản lý người dùng">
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
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-xs font-semibold',
                      isActive
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-600',
                    )}
                  >
                    {tab.count.toLocaleString('vi-VN')}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <p className="pb-3 text-sm font-semibold text-emerald-600">
          {(summary?.activeMembers ?? 0).toLocaleString('vi-VN')} thành viên đang hoạt động
        </p>
      </div>

      {isDirectoryTab && (
        <>
          {/* Main Users Table Card */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4 sm:p-5">
              <div className="relative min-w-[240px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Tìm kiếm tên, email hoặc số điện thoại..."
                  aria-label="Tìm kiếm người dùng"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/40 py-2 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/15"
                />
              </div>

              <select
                aria-label="Lọc theo vai trò"
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value as UserRole | 'ALL');
                  setPage(1);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
              >
                <option value="ALL">Vai trò: Tất cả</option>
                {listTab === 'members' && (
                  <option value={UserRole.MEMBER}>Vai trò: Thành viên</option>
                )}
                {listTab === 'coaches' && (
                  <option value={UserRole.COACH}>Vai trò: Huấn luyện viên</option>
                )}
                {listTab === 'staff' && (
                  <>
                    <option value={UserRole.CENTER_MANAGER}>Vai trò: Quản lý</option>
                    <option value={UserRole.RECEPTIONIST}>Vai trò: Lễ tân</option>
                  </>
                )}
              </select>

              <select
                aria-label="Lọc theo trạng thái"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(
                    e.target.value as SubscriptionStatus | AccountStatus | 'ALL',
                  );
                  setPage(1);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
              >
                <option value="ALL">Trạng thái: Tất cả</option>
                {listTab === 'members' ? (
                  <>
                    <option value={SubscriptionStatus.ACTIVE}>Đang hoạt động</option>
                    <option value={SubscriptionStatus.EXPIRED}>Hết hạn</option>
                    <option value={SubscriptionStatus.PENDING_PAYMENT}>Chờ thanh toán</option>
                    <option value={SubscriptionStatus.CANCELLED}>Đã hủy</option>
                  </>
                ) : (
                  <>
                    <option value={AccountStatus.ACTIVE}>Đang hoạt động</option>
                    <option value={AccountStatus.INACTIVE}>Ngừng hoạt động</option>
                    <option value={AccountStatus.LOCKED}>Đã khóa</option>
                  </>
                )}
              </select>

              <button
                type="button"
                onClick={handleOpenCreateModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-emerald-700"
              >
                <Plus className="h-4 w-4" />
                Thêm người dùng
              </button>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-medium text-slate-500">
                    <th className="px-5 py-3 font-medium">Người dùng</th>
                    <th className="px-4 py-3 font-medium">Email / Số điện thoại</th>
                    <th className="px-4 py-3 font-medium">Vai trò</th>
                    <th className="px-4 py-3 font-medium">
                      {listTab === 'members' ? 'Trạng thái gói tập' : 'Trạng thái tài khoản'}
                    </th>
                    <th className="px-4 py-3 font-medium">Ngày tham gia</th>
                    <th className="px-5 py-3 text-right font-medium">Thao tác</th>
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
                      const statusBadge =
                        user.role === UserRole.MEMBER && user.membershipStatus
                          ? SUBSCRIPTION_STATUS_CONFIG[user.membershipStatus]
                          : ACCOUNT_STATUS_CONFIG[user.accountStatus];

                      const isAccountActive = user.accountStatus === AccountStatus.ACTIVE;

                      return (
                        <tr key={user.id} className="transition hover:bg-slate-50/70">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <UserAvatar fullName={user.fullName} colorClass={user.avatarColor} />
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-slate-900">
                                  {user.fullName}
                                </p>
                                <p className="text-xs text-slate-400">#{user.code}</p>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3.5">
                            <p className="text-sm text-slate-700">{user.email}</p>
                            <p className="text-xs text-slate-400">{user.phone}</p>
                          </td>

                          <td className="px-4 py-3.5">
                            <span
                              className={cn(
                                'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
                                ROLE_BADGE_CLASSES[user.role],
                              )}
                            >
                              {SHORT_ROLE_LABELS[user.role]}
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
                            {formatLocalDate(user.joinedDate)}
                          </td>

                          <td className="px-5 py-3.5 text-right">
                            <div className="inline-flex items-center gap-3 text-xs font-medium">
                              <button
                                type="button"
                                onClick={() => handleOpenEditModal(user)}
                                className="text-slate-600 transition hover:text-slate-900"
                              >
                                Chỉnh sửa
                              </button>
                              <button
                                type="button"
                                disabled={toggleStatus.isPending}
                                onClick={() => toggleStatus.mutate(user.id)}
                                className={cn(
                                  'transition',
                                  isAccountActive
                                    ? 'text-rose-600 hover:text-rose-700'
                                    : 'text-emerald-600 hover:text-emerald-700',
                                )}
                              >
                                {isAccountActive ? 'Vô hiệu hóa' : 'Kích hoạt'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5 text-xs text-slate-500">
              <span>
                Hiển thị {rangeStart}–{rangeEnd} trên {totalItems.toLocaleString('vi-VN')}{' '}
                {entityLabel}
              </span>

              <div className="flex items-center gap-2">
                <span>
                  Trang {currentPage} / {totalPages}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Trang trước"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Trang sau"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Bottom 2-Column Section: Roles & Permissions + Recent Audit Logs */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <RolesPermissionsCard
                selectedRole={selectedPermissionRole}
                onSelectRole={setSelectedPermissionRole}
                onManageRoles={() => setActiveTab('roles')}
              />
            </div>
            <div className="lg:col-span-5">
              <RecentAuditLogsCard
                limit={3}
                onViewAll={() => setActiveTab('audit')}
              />
            </div>
          </div>
        </>
      )}

      {activeTab === 'roles' && (
        <RolesPermissionsCard
          selectedRole={selectedPermissionRole}
          onSelectRole={setSelectedPermissionRole}
          expanded
        />
      )}

      {activeTab === 'audit' && <RecentAuditLogsCard expanded />}

      <UserFormModal
        open={modalOpen}
        editingUser={editingUser}
        defaultRole={defaultModalRole}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
