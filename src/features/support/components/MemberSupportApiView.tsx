import { useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Plus, RefreshCw, Search } from 'lucide-react';
import { type SupportRequestStatus } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import { cn } from '@/shared/utils/cn';
import { formatDateTimeVN } from '@/shared/utils/format';
import { localizeValidationMessage, serverMessage } from '@/shared/utils/serverMessage';
import { PageHeader } from '@/shared/components/PageHeader';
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

const inputBaseClass = 'field w-full';
const MAX_SUBJECT_LENGTH = 200;
const MAX_DESCRIPTION_LENGTH = 10000;

function formatApiError(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError) {
    if (error.errors && error.errors.length > 0) {
      return error.errors
        .map((item) => localizeValidationMessage(item.message, item.field))
        .join(' • ');
    }
    return serverMessage(error, {}, fallback);
  }
  return serverMessage(error, {}, fallback);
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
    const trimmedSubject = subject.trim();
    if (!trimmedSubject) {
      setFormError('Vui lòng nhập tiêu đề yêu cầu hỗ trợ.');
      return;
    }
    if (trimmedSubject.length > MAX_SUBJECT_LENGTH) {
      setFormError(`Tiêu đề không được vượt quá ${MAX_SUBJECT_LENGTH} ký tự.`);
      return;
    }
    const trimmedDescription = description.trim();
    if (!trimmedDescription) {
      setFormError('Vui lòng nhập mô tả chi tiết yêu cầu của bạn.');
      return;
    }
    if (trimmedDescription.length > MAX_DESCRIPTION_LENGTH) {
      setFormError(`Mô tả chi tiết không được vượt quá ${MAX_DESCRIPTION_LENGTH} ký tự.`);
      return;
    }

    setFormError(null);
    createMyRequest.mutate(
      {
        subject: trimmedSubject,
        description: trimmedDescription,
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm mã phiếu hoặc tiêu đề..."
              aria-label="Tìm yêu cầu hỗ trợ của tôi"
              className="field w-full pr-3 pl-9"
            />
          </div>

          <div
            className="inline-flex flex-wrap items-center rounded-md bg-raised p-1"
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

        <button
          type="button"
          onClick={() => {
            setPanelMode('create');
            setFormError(null);
            setSuccessNotice(null);
          }}
          className="btn btn-primary"
        >
          <Plus className="h-4 w-4" />
          Gửi yêu cầu hỗ trợ
        </button>
      </div>

      {successNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-md border border-ok/40 bg-ok-soft px-4 py-2.5 text-xs font-medium text-ok"
        >
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-ink" />
            {successNotice}
          </span>
          <button
            type="button"
            onClick={() => setSuccessNotice(null)}
            className="font-semibold text-brand-ink underline hover:text-content"
          >
            Đóng
          </button>
        </div>
      )}

      {isError && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
            <div>
              <p className="text-xs font-semibold text-danger">
                Không thể tải danh sách yêu cầu hỗ trợ của bạn
              </p>
              <p className="mt-0.5 text-xs text-danger">
                {formatApiError(error, 'Đã xảy ra lỗi khi kết nối máy chủ.')}
              </p>
            </div>
          </div>
          <button type="button" onClick={() => void refetch()} className="btn btn-danger btn-sm">
            <RefreshCw className="h-3.5 w-3.5" />
            Thử lại
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <section
          aria-label="Yêu cầu hỗ trợ của tôi"
          className="overflow-hidden rounded-lg border border-line bg-surface"
        >
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <PageHeader title="Yêu cầu hỗ trợ của tôi" />
            <span className="text-xs font-medium text-muted">{filteredTickets.length} yêu cầu</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-raised text-xs font-semibold text-muted">
                  <th className="px-5 py-3">Mã phiếu</th>
                  <th className="px-4 py-3">Tiêu đề &amp; Phân loại</th>
                  <th className="px-4 py-3">Ưu tiên</th>
                  <th className="px-4 py-3">Ngày gửi</th>
                  <th className="px-5 py-3 text-right">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-sm text-muted">
                      Đang tải yêu cầu hỗ trợ của bạn...
                    </td>
                  </tr>
                ) : filteredTickets.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-sm text-muted">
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
                          isSelected ? 'bg-brand/12' : 'bg-surface hover:bg-raised',
                        )}
                      >
                        <td className="px-5 py-3.5 text-xs font-semibold text-content whitespace-nowrap">
                          {ticket.ticketCode}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="line-clamp-1 text-sm font-medium text-content">
                            {ticket.subject}
                          </p>
                          <span
                            className={cn(
                              'mt-1 inline-flex rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap',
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
                        <td className="px-4 py-3.5 text-xs text-muted whitespace-nowrap">
                          {formatDateTimeVN(ticket.createdAt)}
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

        {/* Right Panel: Create or Read-Only Detail */}
        {panelMode === 'create' || !selectedTicket ? (
          <aside
            aria-label="Gửi yêu cầu hỗ trợ mới"
            className="self-start rounded-lg border border-line bg-surface p-5"
          >
            <h2 className="text-base font-bold text-content">Gửi yêu cầu hỗ trợ mới</h2>
            <p className="mt-0.5 text-xs text-muted">
              Bộ phận lễ tân &amp; quản lý sẽ tiếp nhận và phản hồi yêu cầu của bạn.
            </p>

            <form onSubmit={handleSubmitCreate} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="member-support-subject"
                  className="mb-1.5 block text-xs font-semibold text-content"
                >
                  Tiêu đề <span className="text-danger">*</span>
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
                    className="mb-1.5 block text-xs font-semibold text-content"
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
                    className="mb-1.5 block text-xs font-semibold text-content"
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
                  className="mb-1.5 block text-xs font-semibold text-content"
                >
                  Mô tả chi tiết <span className="text-danger">*</span>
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
                  className="rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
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
                    className="btn btn-secondary"
                  >
                    Hủy
                  </button>
                )}
                <button
                  type="submit"
                  disabled={createMyRequest.isPending}
                  className="btn btn-primary flex-1"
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
            className="self-start rounded-lg border border-line bg-surface p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-content">
                  Phiếu {selectedTicket.ticketCode}
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Gửi lúc {formatDateTimeVN(selectedTicket.createdAt)}
                </p>
              </div>
              <span
                className={cn(
                  'shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold',
                  SUPPORT_STATUS_CONFIG[selectedTicket.status].badgeClass,
                )}
              >
                {SUPPORT_STATUS_CONFIG[selectedTicket.status].label}
              </span>
            </div>

            <div className="mt-4 space-y-4 text-sm">
              <div>
                <p className="text-xs font-semibold text-muted">Tiêu đề</p>
                <p className="mt-1 font-semibold text-content">{selectedTicket.subject}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <span
                  className={cn(
                    'inline-flex rounded-md px-2.5 py-1 text-xs font-medium',
                    getSupportCategoryMeta(selectedTicket.category).badgeClass,
                  )}
                >
                  {getSupportCategoryMeta(selectedTicket.category).label}
                </span>
                <span
                  className={cn(
                    'inline-flex rounded-md px-2.5 py-1 text-xs font-semibold',
                    getSupportPriorityMeta(selectedTicket.priority).badgeClass,
                  )}
                >
                  Ưu tiên: {getSupportPriorityMeta(selectedTicket.priority).label}
                </span>
              </div>

              <div>
                <p className="text-xs font-semibold text-muted">Nội dung yêu cầu</p>
                <p className="mt-1 whitespace-pre-wrap rounded-md border border-line bg-raised p-3 text-xs leading-relaxed text-content">
                  {selectedTicket.description}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold text-muted">Nhân viên phụ trách</p>
                <p className="mt-1 text-xs font-medium text-content">
                  {selectedTicket.assignedStaffName ?? 'Đang chờ tiếp nhận'}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold text-muted">Kết quả xử lý / Phản hồi</p>
                <p
                  className={cn(
                    'mt-1 whitespace-pre-wrap rounded-md border p-3 text-xs leading-relaxed',
                    selectedTicket.resolution?.trim()
                      ? 'border-ok/40 bg-ok-soft text-content'
                      : 'border-line bg-raised text-muted',
                  )}
                >
                  {selectedTicket.resolution?.trim() || 'Chưa có phản hồi xử lý từ trung tâm.'}
                </p>
              </div>

              <p className="border-t border-line pt-3 text-xs text-muted">
                Cập nhật lần cuối: {formatDateTimeVN(selectedTicket.updatedAt)}
              </p>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
