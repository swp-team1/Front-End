import { useState } from 'react';
import { CheckCircle2, Plus, Search } from 'lucide-react';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import { type SupportRequestStatus, UserRole } from '@/shared/constants/enums';
import { cn } from '@/shared/utils/cn';
import { ModulePlaceholderPage } from '@/shared/components/ModulePlaceholderPage';
import { PageHeader } from '@/shared/components/PageHeader';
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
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
              className="field w-full pr-3 pl-9"
            />
          </div>

          <div
            className="inline-flex flex-wrap items-center rounded-md bg-raised p-1"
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
                    'rounded-md px-3 py-1.5 text-xs font-medium transition',
                    active
                      ? 'bg-surface font-semibold text-content'
                      : 'text-muted hover:text-content',
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <button type="button" onClick={handleOpenCreate} className="btn btn-primary">
          <Plus className="h-4 w-4" />
          Tạo yêu cầu mới
        </button>
      </div>

      {pageNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-md border border-ok/40 bg-ok-soft px-4 py-2.5 text-xs font-medium text-ok"
        >
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-ink" />
            {pageNotice}
          </span>
          <button
            type="button"
            onClick={() => setPageNotice(null)}
            className="font-semibold text-brand-ink underline hover:text-content"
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
          className="overflow-hidden rounded-lg border border-line bg-surface"
        >
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <PageHeader title="Danh sách yêu cầu hỗ trợ" />
            <span className="text-xs font-medium text-muted">{tickets.length} yêu cầu</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-raised text-xs font-semibold text-muted">
                  <th className="px-5 py-3">Mã phiếu</th>
                  <th className="px-4 py-3">Thành viên</th>
                  <th className="px-4 py-3">Phân loại</th>
                  <th className="px-4 py-3">Ưu tiên</th>
                  <th className="px-4 py-3">Thời gian</th>
                  <th className="px-5 py-3 text-right">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-sm text-muted">
                      Đang tải danh sách yêu cầu hỗ trợ...
                    </td>
                  </tr>
                ) : tickets.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-sm text-muted">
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
                          isSelected ? 'bg-brand/12' : 'bg-surface hover:bg-raised',
                        )}
                      >
                        <td className="px-5 py-3.5 text-xs font-semibold text-content">
                          {ticket.ticketCode}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-sm font-semibold text-content">{ticket.memberName}</p>
                          <p className="text-xs text-muted">{ticket.memberCode}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              'inline-flex rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap',
                              categoryMeta.badgeClass,
                            )}
                          >
                            {categoryMeta.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              'inline-flex rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap',
                              priorityMeta.badgeClass,
                            )}
                          >
                            {priorityMeta.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs font-medium whitespace-nowrap text-muted">
                          {ticket.createdDisplay}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <span
                            className={cn(
                              'inline-flex rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap',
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
        <StaffSupportApiView key={`${role}:${user.id}`} viewerId={user.id} viewerRole={role} />
      );
    }
    return null;
  }

  if (role === UserRole.MANAGER) {
    return (
      <ModulePlaceholderPage
        title="Quản lý yêu cầu hỗ trợ"
        description="Chế độ Mock chỉ có màn hình của lễ tân. Bật API thật để xem và phân công yêu cầu hỗ trợ."
      />
    );
  }

  if (role === UserRole.MEMBER) {
    return (
      <ModulePlaceholderPage
        title="Yêu cầu hỗ trợ của tôi"
        description="Chế độ Mock chỉ có màn hình của lễ tân. Bật API thật để gửi và theo dõi yêu cầu của bạn."
      />
    );
  }

  if (role !== UserRole.RECEPTIONIST) {
    return null;
  }

  return <ReceptionistSupportView />;
}
