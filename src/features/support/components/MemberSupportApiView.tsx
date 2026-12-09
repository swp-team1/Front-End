import { useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Plus, RefreshCw, Search } from 'lucide-react';
import { type SupportRequestStatus } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import { cn } from '@/shared/utils/cn';
import { formatDateTimeVN } from '@/shared/utils/format';
import {
  getSupportCategoryMeta,
  getSupportPriorityMeta,
  SUPPORT_API_CATEGORY_OPTIONS,
  SUPPORT_API_PRIORITY_OPTIONS,
  SUPPORT_FILTER_TABS,
  SUPPORT_STATUS_CONFIG,
} from '@/features/support/constants';
import {
  useCreateMySupportRequest,
  useMySupportRequests,
  useSupportRequestDetail,
} from '@/features/support/hooks/useSupportTickets';
import type { SupportRequestRecord, SupportTicketPriority } from '@/features/support/types';

const inputBaseClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/15';

function formatApiError(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError) {
    if (error.errors && error.errors.length > 0) {
      return error.errors.map((item) => item.message).join(' • ');
    }
    return error.message || fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

export function MemberSupportApiView() {
  const [statusFilter, setStatusFilter] = useState<SupportRequestStatus | 'ALL'>('ALL');
  const [keyword, setKeyword] = useState('');
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [panelMode, setPanelMode] = useState<'detail' | 'create'>('detail');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<string>('BOOKING');
  const [priority, setPriority] = useState<SupportTicketPriority>('MEDIUM');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const { data: myTickets = [], isLoading, isError, error, refetch } = useMySupportRequests();
  const createMyRequest = useCreateMySupportRequest();

  const filteredTickets = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return myTickets.filter((ticket) => {
      if (statusFilter !== 'ALL' && ticket.status !== statusFilter) return false;
      if (!q) return true;
      return (
        ticket.ticketCode.toLowerCase().includes(q) ||
        ticket.subject.toLowerCase().includes(q) ||
        ticket.description.toLowerCase().includes(q)
      );
    });
  }, [myTickets, statusFilter, keyword]);

  const activeFromList: SupportRequestRecord | null =
    (selectedTicketId !== null
      ? filteredTickets.find((item) => item.id === selectedTicketId)
      : undefined) ??
    filteredTickets[0] ??
    null;

  const detailQuery = useSupportRequestDetail(
    panelMode === 'detail' && activeFromList ? activeFromList.id : null,
  );

  const selectedTicket =
    detailQuery.data && activeFromList && detailQuery.data.id === activeFromList.id
      ? detailQuery.data
      : activeFromList;

  const handleSubmitCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!subject.trim()) {
      setFormError('Vui lòng nhập tiêu đề yêu cầu hỗ trợ.');
      return;
    }
    if (!description.trim()) {
      setFormError('Vui lòng nhập mô tả chi tiết yêu cầu của bạn.');
      return;
    }

    setFormError(null);
    createMyRequest.mutate(
      {
        subject: subject.trim(),
        description: description.trim(),
        category,
        priority,
      },
      {
        onSuccess: (created) => {
          setSubject('');
          setDescription('');
          setCategory('BOOKING');
          setPriority('MEDIUM');
          setStatusFilter('ALL');
          setKeyword('');
          setSelectedTicketId(created.id);
          setPanelMode('detail');
          setSuccessNotice(`Đã gửi yêu cầu hỗ trợ ${created.ticketCode} thành công.`);
        },
        onError: (err) => {
          setFormError(formatApiError(err, 'Không thể gửi yêu cầu hỗ trợ. Vui lòng thử lại.'));
        },
      },
    );
  };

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
              placeholder="Tìm mã phiếu hoặc tiêu đề..."
              aria-label="Tìm yêu cầu hỗ trợ của tôi"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-3 pl-9 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/15"
            />
          </div>

          <div
            className="inline-flex flex-wrap items-center rounded-xl bg-slate-100 p-1"
            role="tablist"
            aria-label="Lọc trạng thái yêu cầu của tôi"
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
                    setSelectedTicketId(null);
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
          onClick={() => {
            setPanelMode('create');
            setFormError(null);
            setSuccessNotice(null);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          Gửi yêu cầu hỗ trợ
        </button>
      </div>

      {successNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800"
        >
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            {successNotice}
          </span>
          <button
            type="button"
            onClick={() => setSuccessNotice(null)}
            className="font-semibold text-emerald-700 underline hover:text-emerald-900"
          >
            Đóng
          </button>
        </div>
      )}

      {isError && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <p className="text-xs font-semibold text-rose-900">
                Không thể tải danh sách yêu cầu hỗ trợ của bạn
              </p>
              <p className="mt-0.5 text-xs text-rose-700">
                {formatApiError(error, 'Đã xảy ra lỗi khi kết nối máy chủ.')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Thử lại
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <section
          aria-label="Yêu cầu hỗ trợ của tôi"
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h1 className="text-base font-bold text-slate-900">Yêu cầu hỗ trợ của tôi</h1>
            <span className="text-xs font-medium text-slate-500">
              {filteredTickets.length} yêu cầu
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-semibold text-slate-500">
                  <th className="px-5 py-3">Mã phiếu</th>
                  <th className="px-4 py-3">Tiêu đề &amp; Phân loại</th>
                  <th className="px-4 py-3">Ưu tiên</th>
                  <th className="px-4 py-3">Ngày gửi</th>
                  <th className="px-5 py-3 text-right">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-400">
                      Đang tải yêu cầu hỗ trợ của bạn...
                    </td>
                  </tr>
                ) : filteredTickets.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-400">
                      Bạn chưa có yêu cầu hỗ trợ nào phù hợp bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  filteredTickets.map((ticket) => {
                    const isSelected = panelMode === 'detail' && selectedTicket?.id === ticket.id;
                    const categoryMeta = getSupportCategoryMeta(ticket.category);
                    const priorityMeta = getSupportPriorityMeta(ticket.priority);
                    const statusMeta = SUPPORT_STATUS_CONFIG[ticket.status];

                    return (
                      <tr
                        key={ticket.id}
                        onClick={() => {
                          setSelectedTicketId(ticket.id);
                          setPanelMode('detail');
                        }}
                        aria-selected={isSelected}
                        className={cn(
                          'cursor-pointer transition',
                          isSelected ? 'bg-emerald-50/75' : 'bg-white hover:bg-slate-50/80',
                        )}
                      >
                        <td className="px-5 py-3.5 text-xs font-semibold text-slate-800 whitespace-nowrap">
                          {ticket.ticketCode}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="line-clamp-1 text-sm font-medium text-slate-900">
                            {ticket.subject}
                          </p>
                          <span
                            className={cn(
                              'mt-1 inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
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
                        <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                          {formatDateTimeVN(ticket.createdAt)}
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

        {/* Right Panel: Create or Read-Only Detail */}
        {panelMode === 'create' || !selectedTicket ? (
          <aside
            aria-label="Gửi yêu cầu hỗ trợ mới"
            className="self-start rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <h2 className="text-base font-bold text-slate-900">Gửi yêu cầu hỗ trợ mới</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Bộ phận lễ tân &amp; quản lý sẽ tiếp nhận và phản hồi yêu cầu của bạn.
            </p>

            <form onSubmit={handleSubmitCreate} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="member-support-subject"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Tiêu đề <span className="text-rose-500">*</span>
                </label>
                <input
                  id="member-support-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="VD: Không thể đặt lịch lớp Yoga"
                  className={inputBaseClass}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="member-support-category"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Phân loại
                  </label>
                  <select
                    id="member-support-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={inputBaseClass}
                  >
                    {SUPPORT_API_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="member-support-priority"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Mức ưu tiên
                  </label>
                  <select
                    id="member-support-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as SupportTicketPriority)}
                    className={inputBaseClass}
                  >
                    {SUPPORT_API_PRIORITY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="member-support-description"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Mô tả chi tiết <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="member-support-description"
                  rows={4}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Mô tả vấn đề bạn đang gặp phải..."
                  className={cn(inputBaseClass, 'resize-none leading-relaxed')}
                />
              </div>

              {formError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600"
                >
                  {formError}
                </p>
              )}

              <div className="flex items-center gap-2 pt-1">
                {filteredTickets.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setPanelMode('detail');
                      setFormError(null);
                    }}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                  >
                    Hủy
                  </button>
                )}
                <button
                  type="submit"
                  disabled={createMyRequest.isPending}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  {createMyRequest.isPending ? 'Đang gửi...' : 'Gửi yêu cầu'}
                </button>
              </div>
            </form>
          </aside>
        ) : (
          <aside
            aria-label="Chi tiết yêu cầu hỗ trợ"
            className="self-start rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Phiếu {selectedTicket.ticketCode}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Gửi lúc {formatDateTimeVN(selectedTicket.createdAt)}
                </p>
              </div>
              <span
                className={cn(
                  'shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold',
                  SUPPORT_STATUS_CONFIG[selectedTicket.status].badgeClass,
                )}
              >
                {SUPPORT_STATUS_CONFIG[selectedTicket.status].label}
              </span>
            </div>

            <div className="mt-4 space-y-4 text-sm">
              <div>
                <p className="text-xs font-semibold text-slate-500">Tiêu đề</p>
                <p className="mt-1 font-semibold text-slate-900">{selectedTicket.subject}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <span
                  className={cn(
                    'inline-flex rounded-lg px-2.5 py-1 text-xs font-medium',
                    getSupportCategoryMeta(selectedTicket.category).badgeClass,
                  )}
                >
                  {getSupportCategoryMeta(selectedTicket.category).label}
                </span>
                <span
                  className={cn(
                    'inline-flex rounded-lg px-2.5 py-1 text-xs font-semibold',
                    getSupportPriorityMeta(selectedTicket.priority).badgeClass,
                  )}
                >
                  Ưu tiên: {getSupportPriorityMeta(selectedTicket.priority).label}
                </span>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-500">Nội dung yêu cầu</p>
                <p className="mt-1 whitespace-pre-wrap rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs leading-relaxed text-slate-700">
                  {selectedTicket.description}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-500">Nhân viên phụ trách</p>
                <p className="mt-1 text-xs font-medium text-slate-800">
                  {selectedTicket.assignedStaffName ?? 'Đang chờ tiếp nhận'}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-500">Kết quả xử lý / Phản hồi</p>
                <p className="mt-1 whitespace-pre-wrap rounded-xl border border-emerald-100 bg-emerald-50/50 p-3 text-xs leading-relaxed text-slate-700">
                  {selectedTicket.resolution?.trim() || 'Chưa có phản hồi xử lý từ trung tâm.'}
                </p>
              </div>

              <p className="border-t border-slate-100 pt-3 text-[11px] text-slate-400">
                Cập nhật lần cuối: {formatDateTimeVN(selectedTicket.updatedAt)}
              </p>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
