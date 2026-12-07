import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import type { SupportRequestStatus } from '@/shared/constants/enums';
import { cn } from '@/shared/utils/cn';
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
import { SupportTicketDetailPanel } from '@/features/support/components/SupportTicketDetailPanel';
import type {
  CreateSupportTicketRequest,
  SupportTicketItem,
  UpdateSupportTicketRequest,
} from '@/features/support/types';

const DEFAULT_SELECTED_TICKET_ID = 2047;

export function SupportRequestsPage() {
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<SupportRequestStatus | 'ALL'>('ALL');
  const [selectedTicketId, setSelectedTicketId] = useState<number>(DEFAULT_SELECTED_TICKET_ID);
  const [panelMode, setPanelMode] = useState<'edit' | 'create'>('edit');
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const { data: tickets = [], isLoading } = useSupportTickets({
    status: statusFilter,
    keyword: keyword.trim() || undefined,
  });

  const createTicket = useCreateSupportTicket();
  const updateTicket = useUpdateSupportTicket();

  const selectedTicket: SupportTicketItem | null =
    tickets.find((item) => item.id === selectedTicketId) ?? tickets[0] ?? null;

  const handleSelectTicket = (ticket: SupportTicketItem) => {
    setSelectedTicketId(ticket.id);
    setPanelMode('edit');
    setFeedbackMessage(null);
  };

  const handleOpenCreate = () => {
    setPanelMode('create');
    setFeedbackMessage(null);
  };

  const handleCreate = (payload: CreateSupportTicketRequest) => {
    createTicket.mutate(payload, {
      onSuccess: (created) => {
        setStatusFilter('ALL');
        setKeyword('');
        setSelectedTicketId(created.id);
        setPanelMode('edit');
        setFeedbackMessage(`Đã tạo phiếu ${created.ticketCode} thành công.`);
      },
    });
  };

  const handleUpdate = (payload: UpdateSupportTicketRequest) => {
    updateTicket.mutate(payload, {
      onSuccess: (updated) => {
        setSelectedTicketId(updated.id);
        setFeedbackMessage(`Đã lưu cập nhật cho phiếu ${updated.ticketCode}.`);
      },
    });
  };

  const panelKey =
    panelMode === 'create' ? 'create-new' : `edit-${selectedTicket?.id ?? 'none'}`;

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
              onChange={(e) => setKeyword(e.target.value)}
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
                  onClick={() => {
                    setStatusFilter(tab.key);
                    setFeedbackMessage(null);
                  }}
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
                          isSelected
                            ? 'bg-emerald-50/75'
                            : 'bg-white hover:bg-slate-50/80',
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
                              'inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium',
                              categoryMeta.badgeClass,
                            )}
                          >
                            {categoryMeta.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              'inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium',
                              priorityMeta.badgeClass,
                            )}
                          >
                            {priorityMeta.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500">
                          {ticket.createdDisplay}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <span
                            className={cn(
                              'inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold',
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
          feedbackMessage={feedbackMessage}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
          onCancelCreate={() => {
            setPanelMode('edit');
            setFeedbackMessage(null);
          }}
        />
      </div>
    </div>
  );
}
