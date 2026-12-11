import { useState } from 'react';
import { CheckCircle2, Plus, Search } from 'lucide-react';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import { type SupportRequestStatus, UserRole } from '@/shared/constants/enums';
import { cn } from '@/shared/utils/cn';
import { ModulePlaceholderPage } from '@/shared/components/ModulePlaceholderPage';
import { useAuthStore } from '@/features/auth/store/authStore';
import {
  SUPPORT_CATEGORY_CONFIG,
  SUPPORT_FILTER_TABS,
  SUPPORT_PRIORITY_CONFIG,
  SUPPORT_STATUS_CONFIG,
} from '@/features/support/constants';
import {
  useCreateSupportTicket,
  useSupportTickets,
  useUpdateSupportTicket,
} from '@/features/support/hooks/useSupportTickets';
import { MemberSupportApiView } from '@/features/support/components/MemberSupportApiView';
import { StaffSupportApiView } from '@/features/support/components/StaffSupportApiView';
import { SupportTicketDetailPanel } from '@/features/support/components/SupportTicketDetailPanel';
import type {
  CreateSupportTicketRequest,
  SupportTicketItem,
  UpdateSupportTicketRequest,
} from '@/features/support/types';

const DEFAULT_SELECTED_TICKET_ID = 2047;
const SUPPORT_ALLOWED_ROLES = [UserRole.RECEPTIONIST, UserRole.MANAGER, UserRole.MEMBER] as const;

interface PanelFeedback {
  ticketId: number;
  message: string;
}

function ReceptionistSupportView() {
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<SupportRequestStatus | 'ALL'>('ALL');
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(
    DEFAULT_SELECTED_TICKET_ID,
  );
  const [panelMode, setPanelMode] = useState<'edit' | 'create'>('edit');
  const [panelFeedback, setPanelFeedback] = useState<PanelFeedback | null>(null);
  const [pageNotice, setPageNotice] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);

  const { data: tickets = [], isLoading } = useSupportTickets({
    status: statusFilter,
    keyword: keyword.trim() || undefined,
  });

  const createTicket = useCreateSupportTicket();
  const updateTicket = useUpdateSupportTicket();

  const selectedTicket: SupportTicketItem | null =
    (selectedTicketId !== null
      ? tickets.find((item) => item.id === selectedTicketId)
      : undefined) ??
    tickets[0] ??
    null;

  const handleSelectTicket = (ticket: SupportTicketItem) => {
    setSelectedTicketId(ticket.id);
    setPanelMode('edit');
    setPanelFeedback(null);
    setPageNotice(null);
    setMutationError(null);
  };

  const handleOpenCreate = () => {
    setPanelMode('create');
    setPanelFeedback(null);
    setPageNotice(null);
    setMutationError(null);
  };

  const handleStatusFilterChange = (nextStatus: SupportRequestStatus | 'ALL') => {
    setStatusFilter(nextStatus);
    setSelectedTicketId(null);
    setPanelFeedback(null);
    setPageNotice(null);
    setMutationError(null);
  };

  const handleCreate = (payload: CreateSupportTicketRequest) => {
    setMutationError(null);
    createTicket.mutate(payload, {
      onSuccess: (created) => {
        setStatusFilter('ALL');
        setKeyword('');
        setSelectedTicketId(created.id);
        setPanelMode('edit');
        setPageNotice(null);
        setPanelFeedback({
          ticketId: created.id,
          message: `Đã tạo phiếu ${created.ticketCode} thành công.`,
        });
      },
      onError: (error) => {
        setPanelFeedback(null);
        setMutationError(
          error instanceof Error
            ? error.message
            : 'Không thể tạo yêu cầu hỗ trợ. Vui lòng thử lại.',
        );
      },
    });
  };

  const handleUpdate = (payload: UpdateSupportTicketRequest) => {
    setMutationError(null);
    updateTicket.mutate(payload, {
      onSuccess: (updated) => {
        const remainsInCurrentTab = statusFilter === 'ALL' || updated.status === statusFilter;
        if (remainsInCurrentTab) {
          setSelectedTicketId(updated.id);
          setPageNotice(null);
          setPanelFeedback({
            ticketId: updated.id,
            message: `Đã lưu cập nhật cho phiếu ${updated.ticketCode}.`,
          });
        } else {
          // Phiếu đã chuyển sang trạng thái khác tab đang lọc → tránh gắn thông báo nhầm sang phiếu kế tiếp.
          setSelectedTicketId(null);
          setPanelFeedback(null);
          setPageNotice(
            `Đã lưu cập nhật cho phiếu ${updated.ticketCode} (chuyển sang ${SUPPORT_STATUS_CONFIG[updated.status].label}).`,
          );
        }
      },
      onError: (error) => {
        setPanelFeedback(null);
        setMutationError(
          error instanceof Error
            ? error.message
            : 'Không thể cập nhật yêu cầu hỗ trợ. Vui lòng thử lại.',
        );
      },
    });
  };

  const activePanelFeedback =
    panelMode === 'edit' && selectedTicket && panelFeedback?.ticketId === selectedTicket.id
      ? panelFeedback.message
      : null;

  const panelKey =
    panelMode === 'create'
      ? 'create-new'
      : `edit-${selectedTicket?.id ?? 'none'}-${selectedTicket?.status ?? 'none'}`;

  return (
    <div className="mx-auto max-w-[1360px] space-y-5">
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setPanelFeedback(null);
                setMutationError(null);
              }}
              placeholder="Tìm mã phiếu hoặc thành viên..."
              aria-label="Tìm mã phiếu hoặc thành viên"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-3 pl-9 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/15"
            />
          </div>

          <div
            className="inline-flex flex-wrap items-center rounded-xl bg-slate-100 p-1"
            role="tablist"
            aria-label="Lọc theo trạng thái yêu cầu"
          >
            {SUPPORT_FILTER_TABS.map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleStatusFilterChange(tab.key)}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-medium transition',
                    active
                      ? 'bg-white font-semibold text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900',
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          Tạo yêu cầu mới
        </button>
      </div>

      {pageNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800"
        >
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            {pageNotice}
          </span>
          <button
            type="button"
            onClick={() => setPageNotice(null)}
            className="font-semibold text-emerald-700 underline hover:text-emerald-900"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Main 2-column content */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_390px]">
        {/* Support Tickets Table */}
        <section
          aria-label="Danh sách yêu cầu hỗ trợ"
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h1 className="text-base font-bold text-slate-900">Danh sách yêu cầu hỗ trợ</h1>
            <span className="text-xs font-medium text-slate-500">{tickets.length} yêu cầu</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-semibold text-slate-500">
                  <th className="px-5 py-3">Mã phiếu</th>
                  <th className="px-4 py-3">Thành viên</th>
                  <th className="px-4 py-3">Phân loại</th>
                  <th className="px-4 py-3">Ưu tiên</th>
                  <th className="px-4 py-3">Thời gian</th>
                  <th className="px-5 py-3 text-right">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-400">
                      Đang tải danh sách yêu cầu hỗ trợ...
                    </td>
                  </tr>
                ) : tickets.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-400">
                      Không có yêu cầu hỗ trợ nào phù hợp bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  tickets.map((ticket) => {
                    const isSelected = panelMode === 'edit' && selectedTicket?.id === ticket.id;
                    const categoryMeta = SUPPORT_CATEGORY_CONFIG[ticket.category];
                    const priorityMeta = SUPPORT_PRIORITY_CONFIG[ticket.priority];
                    const statusMeta = SUPPORT_STATUS_CONFIG[ticket.status];

                    return (
                      <tr
                        key={ticket.id}
                        onClick={() => handleSelectTicket(ticket)}
                        aria-selected={isSelected}
                        className={cn(
                          'cursor-pointer transition',
                          isSelected ? 'bg-emerald-50/75' : 'bg-white hover:bg-slate-50/80',
                        )}
                      >
                        <td className="px-5 py-3.5 text-xs font-semibold text-slate-800">
                          {ticket.ticketCode}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-sm font-semibold text-slate-900">
                            {ticket.memberName}
                          </p>
                          <p className="text-xs text-slate-400">{ticket.memberCode}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              'inline-flex rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap',
                              categoryMeta.badgeClass,
                            )}
                          >
                            {categoryMeta.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              'inline-flex rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap',
                              priorityMeta.badgeClass,
                            )}
                          >
                            {priorityMeta.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs font-medium whitespace-nowrap text-slate-500">
                          {ticket.createdDisplay}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <span
                            className={cn(
                              'inline-flex rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap',
                              statusMeta.badgeClass,
                            )}
                          >
                            {statusMeta.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right Detail / Create Panel */}
        <SupportTicketDetailPanel
          key={panelKey}
          mode={panelMode}
          ticket={selectedTicket}
          isSubmitting={createTicket.isPending || updateTicket.isPending}
          feedbackMessage={activePanelFeedback}
          mutationError={mutationError}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
          onCancelCreate={() => {
            setPanelMode('edit');
            setPanelFeedback(null);
            setMutationError(null);
          }}
        />
      </div>
    </div>
  );
}

export function SupportRequestsPage() {
  const user = useAuthStore((s) => s.user);
  const role = user?.role;

  if (!user || !role) {
    return null;
  }

  if (!USE_MOCK_API) {
    if (role === UserRole.MEMBER) {
      return <MemberSupportApiView key={user.id} />;
    }
    if (role === UserRole.MANAGER || role === UserRole.RECEPTIONIST) {
      return (
        <StaffSupportApiView
          key={`${role}:${user.id}`}
          viewerId={user.id}
          viewerRole={role}
        />
      );
    }
    return null;
  }

  if (role === UserRole.MANAGER) {
    return (
      <ModulePlaceholderPage
        title="Quản lý yêu cầu hỗ trợ"
        flow="Flow 3 — Payment & Report"
        priority="Must-have"
        description="Giao diện xem và theo dõi phân công yêu cầu hỗ trợ cho Quản lý trung tâm chưa được triển khai. Quản lý không thao tác chỉnh sửa trực tiếp phiếu xử lý tại quầy lễ tân ở màn hình này."
        beEntities={['SupportRequest']}
        allowedRoles={SUPPORT_ALLOWED_ROLES}
      />
    );
  }

  if (role === UserRole.MEMBER) {
    return (
      <ModulePlaceholderPage
        title="Yêu cầu hỗ trợ của tôi"
        flow="Flow 3 — Payment & Report"
        priority="Must-have"
        description="Giao diện xem danh sách yêu cầu hỗ trợ cá nhân của Học viên chưa được triển khai. Học viên không có quyền tạo hoặc chỉnh sửa phiếu xử lý của lễ tân."
        beEntities={['SupportRequest']}
        allowedRoles={SUPPORT_ALLOWED_ROLES}
      />
    );
  }

  if (role !== UserRole.RECEPTIONIST) {
    return null;
  }

  return <ReceptionistSupportView />;
}
