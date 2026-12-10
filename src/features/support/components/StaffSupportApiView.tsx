import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Search,
  UserCheck,
} from 'lucide-react';
import { SupportRequestStatus, USER_ROLE_LABELS, UserRole } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import { cn } from '@/shared/utils/cn';
import { formatDateTimeVN } from '@/shared/utils/format';
import {
  canEditResolutionNote,
  EDITABLE_SUPPORT_STATUSES,
  getSupportCategoryMeta,
  getSupportPriorityMeta,
  isAllowedSupportStatusTransition,
  isStrictNextSupportStatus,
  SUPPORT_API_CATEGORY_OPTIONS,
  SUPPORT_API_PRIORITY_OPTIONS,
  SUPPORT_FILTER_TABS,
  SUPPORT_STATUS_CONFIG,
} from '@/features/support/constants';
import {
  useAssignSupportRequest,
  useCreateMemberSupportRequest,
  useStaffSupportRequests,
  useSupportAssignableStaff,
  useSupportMemberLookup,
  useSupportRequestDetail,
  useUpdateSupportRequestStatus,
} from '@/features/support/hooks/useSupportTickets';
import type {
  SupportRequestRecord,
  SupportTicketPriority,
  SupportUserOption,
} from '@/features/support/types';

interface StaffSupportApiViewProps {
  viewerId: number;
  viewerRole: UserRole;
}

const inputBaseClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/15 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500';

function formatApiError(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError) {
    if (error.errors && error.errors.length > 0) {
      return error.errors.map((item) => item.message).join(' • ');
    }
    return error.message || fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

interface StaffCreateTicketPanelProps {
  isSubmitting: boolean;
  hasTickets: boolean;
  mutationError: string | null;
  onCancel: () => void;
  onSubmit: (memberId: number, payload: {
    subject: string;
    description: string;
    category: string;
    priority: SupportTicketPriority;
  }) => void;
}

function StaffCreateTicketPanel({
  isSubmitting,
  hasTickets,
  mutationError,
  onCancel,
  onSubmit,
}: StaffCreateTicketPanelProps) {
  const [memberKeyword, setMemberKeyword] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<string>('BOOKING');
  const [priority, setPriority] = useState<SupportTicketPriority>('MEDIUM');
  const [description, setDescription] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const { data: members = [], isLoading: isLoadingMembers } = useSupportMemberLookup(
    memberKeyword,
    true,
  );

  const displayedError = validationError ?? mutationError;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const numericMemberId = Number(selectedMemberId);
    if (!Number.isInteger(numericMemberId) || numericMemberId <= 0) {
      setValidationError('Vui lòng chọn thành viên cần tạo yêu cầu hỗ trợ.');
      return;
    }
    if (!subject.trim()) {
      setValidationError('Vui lòng nhập tiêu đề yêu cầu hỗ trợ.');
      return;
    }
    if (!description.trim()) {
      setValidationError('Vui lòng nhập mô tả chi tiết yêu cầu hỗ trợ.');
      return;
    }

    setValidationError(null);
    onSubmit(numericMemberId, {
      subject: subject.trim(),
      description: description.trim(),
      category,
      priority,
    });
  };

  return (
    <aside
      aria-label="Tạo yêu cầu hỗ trợ hộ thành viên"
      className="self-start rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Tạo yêu cầu hỗ trợ mới</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Ghi nhận yêu cầu hỗ trợ hộ học viên tại quầy (khởi tạo trạng thái Mới).
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-600">
          Mới
        </span>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="staff-support-member-search"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Tìm học viên
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="staff-support-member-search"
              type="search"
              value={memberKeyword}
              onChange={(e) => setMemberKeyword(e.target.value)}
              placeholder="Lọc theo tên, email hoặc SĐT học viên..."
              className={cn(inputBaseClass, 'pl-9')}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="staff-support-member-select"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Thành viên <span className="text-rose-500">*</span>
          </label>
          <select
            id="staff-support-member-select"
            value={selectedMemberId}
            onChange={(e) => {
              setSelectedMemberId(e.target.value);
              if (validationError) setValidationError(null);
            }}
            className={inputBaseClass}
          >
            <option value="">
              {isLoadingMembers ? 'Đang tải danh sách học viên...' : '-- Chọn học viên --'}
            </option>
            {members.map((member) => (
              <option key={member.id} value={String(member.id)}>
                {member.fullName} (#MB{member.id}) — {member.email}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="staff-support-subject"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Tiêu đề yêu cầu <span className="text-rose-500">*</span>
          </label>
          <input
            id="staff-support-subject"
            type="text"
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              if (validationError) setValidationError(null);
            }}
            placeholder="VD: Không thể đặt lịch lớp Yoga sáng thứ 2"
            className={inputBaseClass}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="staff-support-category"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Phân loại
            </label>
            <select
              id="staff-support-category"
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
              htmlFor="staff-support-priority"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Mức độ ưu tiên
            </label>
            <select
              id="staff-support-priority"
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
            htmlFor="staff-support-description"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Mô tả chi tiết <span className="text-rose-500">*</span>
          </label>
          <textarea
            id="staff-support-description"
            rows={4}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (validationError) setValidationError(null);
            }}
            placeholder="Ghi rõ nội dung sự cố hoặc đề nghị cần hỗ trợ..."
            className={cn(inputBaseClass, 'resize-none leading-relaxed')}
          />
        </div>

        {displayedError && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600"
          >
            {displayedError}
          </p>
        )}

        <div className="flex items-center gap-2 pt-1">
          {hasTickets && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Hủy
            </button>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {isSubmitting ? 'Đang tạo...' : 'Tạo yêu cầu'}
          </button>
        </div>
      </form>
    </aside>
  );
}

interface StaffTicketProcessPanelProps {
  ticket: SupportRequestRecord;
  viewerId: number;
  staffOptions: SupportUserOption[];
  isDetailRefreshing: boolean;
  isSubmitting: boolean;
  feedbackMessage: string | null;
  mutationError: string | null;
  onSelfAssign: (requestId: number) => void;
  onAssignOnly: (requestId: number, staffId: number) => void;
  onUpdateStatus: (
    requestId: number,
    payload: {
      status: SupportRequestStatus;
      resolution: string | null;
      assignedStaffId: number | null;
    },
  ) => void;
}

function StaffTicketProcessPanel({
  ticket,
  viewerId,
  staffOptions,
  isDetailRefreshing,
  isSubmitting,
  feedbackMessage,
  mutationError,
  onSelfAssign,
  onAssignOnly,
  onUpdateStatus,
}: StaffTicketProcessPanelProps) {
  const isClosed = ticket.status === SupportRequestStatus.CLOSED;
  const [assignedStaffId, setAssignedStaffId] = useState<string>(() =>
    ticket.assignedStaffId !== null ? String(ticket.assignedStaffId) : '',
  );
  const [resolution, setResolution] = useState<string>(() => ticket.resolution ?? '');
  const [status, setStatus] = useState<SupportRequestStatus>(() => ticket.status);
  const [validationError, setValidationError] = useState<string | null>(null);

  const statusMeta = SUPPORT_STATUS_CONFIG[status];
  const categoryMeta = getSupportCategoryMeta(ticket.category);
  const priorityMeta = getSupportPriorityMeta(ticket.priority);
  const displayedError = validationError ?? mutationError;

  const nextStaffId = assignedStaffId ? Number(assignedStaffId) : null;
  const statusChanged = status !== ticket.status;
  const staffChanged = nextStaffId !== null && nextStaffId !== ticket.assignedStaffId;
  const canEditResolution = canEditResolutionNote(ticket.status, status);
  const hasActionableChange = statusChanged || staffChanged;

  const combinedStaffOptions = useMemo(() => {
    const map = new Map<number, string>();
    for (const user of staffOptions) {
      map.set(user.id, `${user.fullName} (${USER_ROLE_LABELS[user.role]})`);
    }
    if (ticket.assignedStaffId !== null && !map.has(ticket.assignedStaffId)) {
      map.set(
        ticket.assignedStaffId,
        ticket.assignedStaffName ?? `Nhân viên #${ticket.assignedStaffId}`,
      );
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [staffOptions, ticket.assignedStaffId, ticket.assignedStaffName]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isClosed) return;

    // Không đổi trạng thái → chỉ được phép phân công nhân viên qua PATCH /assign (tránh 409 từ PATCH /status).
    if (!statusChanged) {
      if (staffChanged && nextStaffId !== null) {
        setValidationError(null);
        onAssignOnly(ticket.id, nextStaffId);
        return;
      }
      setValidationError(
        'Vui lòng chọn trạng thái kế tiếp hoặc đổi nhân viên phụ trách trước khi lưu.',
      );
      return;
    }

    if (!isStrictNextSupportStatus(ticket.status, status)) {
      setValidationError(
        'Chuyển trạng thái không đúng thứ tự (Mới → Đang xử lý → Đã giải quyết → Đã đóng).',
      );
      return;
    }

    const trimmedResolution = resolution.trim();
    if (status === SupportRequestStatus.RESOLVED && !trimmedResolution) {
      setValidationError(
        'Vui lòng nhập kết quả xử lý trước khi chuyển sang trạng thái Đã giải quyết.',
      );
      return;
    }

    setValidationError(null);
    onUpdateStatus(ticket.id, {
      status,
      // BE chỉ lưu resolution khi chuyển IN_PROGRESS -> RESOLVED; các bước khác không gửi resolution mới.
      resolution: status === SupportRequestStatus.RESOLVED ? trimmedResolution : null,
      assignedStaffId: nextStaffId,
    });
  };

  return (
    <aside
      aria-label="Chi tiết yêu cầu hỗ trợ"
      className="self-start rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Phiếu {ticket.ticketCode}</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {isClosed
              ? 'Phiếu đã đóng, chỉ xem lại lịch sử xử lý.'
              : isDetailRefreshing
                ? 'Đang đồng bộ chi tiết mới nhất từ máy chủ...'
                : 'Cập nhật phân công, trạng thái hoặc kết quả xử lý.'}
          </p>
        </div>
        <span
          className={cn(
            'shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold',
            statusMeta.badgeClass,
          )}
        >
          {statusMeta.label}
        </span>
      </div>

      {/* Read-only immutable ticket metadata (matching BE PATCH /status & /assign contract) */}
      <div className="mt-4 space-y-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-slate-900">
            {ticket.memberName}{' '}
            <span className="font-normal text-slate-500">({ticket.memberCode})</span>
          </span>
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                'inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium',
                categoryMeta.badgeClass,
              )}
            >
              {categoryMeta.label}
            </span>
            <span
              className={cn(
                'inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold',
                priorityMeta.badgeClass,
              )}
            >
              {priorityMeta.label}
            </span>
          </div>
        </div>
        <div>
          <p className="font-semibold text-slate-800">{ticket.subject}</p>
          <p className="mt-1 whitespace-pre-wrap leading-relaxed text-slate-600">
            {ticket.description}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2 text-[11px] text-slate-500">
          <span>Tạo lúc: {formatDateTimeVN(ticket.createdAt)}</span>
          <span>Cập nhật: {formatDateTimeVN(ticket.updatedAt)}</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="staff-assigned-select"
              className="block text-xs font-semibold text-slate-700"
            >
              Nhân viên phụ trách
            </label>
            {!isClosed && ticket.assignedStaffId !== viewerId && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onSelfAssign(ticket.id)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 transition hover:text-emerald-700 disabled:opacity-50"
              >
                <UserCheck className="h-3.5 w-3.5" />
                Nhận xử lý
              </button>
            )}
          </div>
          <select
            id="staff-assigned-select"
            value={assignedStaffId}
            disabled={isClosed}
            onChange={(e) => {
              setAssignedStaffId(e.target.value);
              if (validationError) setValidationError(null);
            }}
            className={inputBaseClass}
          >
            {ticket.assignedStaffId === null && <option value="">Chưa phân công</option>}
            {combinedStaffOptions.map((staff) => (
              <option key={staff.id} value={String(staff.id)}>
                {staff.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="staff-resolution-note"
              className="block text-xs font-semibold text-slate-700"
            >
              Kết quả xử lý
            </label>
            <span
              className={cn(
                'text-[11px]',
                canEditResolution ? 'font-semibold text-emerald-700' : 'text-slate-400',
              )}
            >
              {canEditResolution
                ? 'Bắt buộc nhập khi chuyển Đã giải quyết'
                : ticket.status === SupportRequestStatus.RESOLVED || isClosed
                  ? 'Đã chốt ở bước Đã giải quyết'
                  : 'Chỉ nhập khi chuyển sang Đã giải quyết'}
            </span>
          </div>
          <textarea
            id="staff-resolution-note"
            rows={3}
            value={canEditResolution ? resolution : (ticket.resolution ?? '')}
            disabled={!canEditResolution}
            onChange={(e) => {
              setResolution(e.target.value);
              if (validationError) setValidationError(null);
            }}
            placeholder={
              canEditResolution
                ? 'Nhập kết quả xử lý hoặc phản hồi gửi tới thành viên...'
                : ticket.status === SupportRequestStatus.IN_PROGRESS
                  ? 'Chọn trạng thái "Đã giải quyết" bên dưới để nhập kết quả xử lý...'
                  : ticket.status === SupportRequestStatus.OPEN
                    ? 'Cần chuyển sang "Đang xử lý" trước, sau đó nhập kết quả ở bước "Đã giải quyết".'
                    : 'Chưa có ghi chú kết quả xử lý.'
            }
            className={cn(inputBaseClass, 'resize-none leading-relaxed')}
          />
          {ticket.status === SupportRequestStatus.RESOLVED &&
            status === SupportRequestStatus.CLOSED && (
              <p className="mt-1 text-[11px] text-slate-500">
                Khi đóng phiếu, hệ thống giữ nguyên kết quả xử lý đã ghi nhận trước đó.
              </p>
            )}
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-slate-700">Trạng thái</span>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Trạng thái phiếu hỗ trợ">
            {EDITABLE_SUPPORT_STATUSES.map((itemStatus) => {
              const active = status === itemStatus;
              const allowed = isAllowedSupportStatusTransition(ticket.status, itemStatus);

              return (
                <button
                  key={itemStatus}
                  type="button"
                  disabled={!allowed}
                  aria-pressed={active}
                  title={
                    allowed
                      ? undefined
                      : 'Chỉ chuyển theo thứ tự: Mới → Đang xử lý → Đã giải quyết → Đã đóng (BR30)'
                  }
                  onClick={() => {
                    if (!allowed) return;
                    setStatus(itemStatus);
                    setValidationError(null);
                  }}
                  className={cn(
                    'rounded-xl border px-2.5 py-2 text-xs font-medium transition',
                    active
                      ? 'border-emerald-500 bg-emerald-50 font-semibold text-emerald-700'
                      : allowed
                        ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        : 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400 opacity-60',
                  )}
                >
                  {SUPPORT_STATUS_CONFIG[itemStatus].label}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            {isClosed
              ? 'Phiếu đã đóng và không thể chỉnh sửa thêm.'
              : 'Quy trình bắt buộc: Mới → Đang xử lý → Đã giải quyết → Đã đóng.'}
          </p>
        </div>

        {displayedError && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600"
          >
            {displayedError}
          </p>
        )}

        {feedbackMessage && !displayedError && (
          <p
            role="status"
            className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedbackMessage}</span>
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting || isClosed || !hasActionableChange}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isClosed ? (
            <>
              <Lock className="h-4 w-4" />
              Phiếu đã đóng
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              {isSubmitting ? 'Đang lưu...' : 'Lưu & Cập nhật'}
            </>
          )}
        </button>
      </form>
    </aside>
  );
}

export function StaffSupportApiView({ viewerId, viewerRole }: StaffSupportApiViewProps) {
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<SupportRequestStatus | 'ALL'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [panelMode, setPanelMode] = useState<'edit' | 'create'>('edit');
  const [panelFeedback, setPanelFeedback] = useState<{ ticketId: number; message: string } | null>(
    null,
  );
  const [pageNotice, setPageNotice] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);

  const {
    data: rawTickets = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useStaffSupportRequests({
    status: statusFilter,
    category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
    priority: priorityFilter !== 'ALL' ? priorityFilter : undefined,
  });

  const { data: staffOptions = [] } = useSupportAssignableStaff(true);

  const tickets = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return rawTickets;
    return rawTickets.filter(
      (item) =>
        item.ticketCode.toLowerCase().includes(q) ||
        item.memberName.toLowerCase().includes(q) ||
        item.memberCode.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q),
    );
  }, [rawTickets, keyword]);

  const activeTicketFromList: SupportRequestRecord | null =
    (selectedTicketId !== null
      ? tickets.find((item) => item.id === selectedTicketId)
      : undefined) ??
    tickets[0] ??
    null;

  const detailQuery = useSupportRequestDetail(
    panelMode === 'edit' && activeTicketFromList ? activeTicketFromList.id : null,
  );

  const selectedTicket =
    detailQuery.data && activeTicketFromList && detailQuery.data.id === activeTicketFromList.id
      ? detailQuery.data
      : activeTicketFromList;

  const createForMember = useCreateMemberSupportRequest();
  const assignRequest = useAssignSupportRequest();
  const updateStatus = useUpdateSupportRequestStatus();

  const isMutating =
    createForMember.isPending || assignRequest.isPending || updateStatus.isPending;

  const handleSelectTicket = (ticket: SupportRequestRecord) => {
    setSelectedTicketId(ticket.id);
    setPanelMode('edit');
    setPanelFeedback(null);
    setPageNotice(null);
    setMutationError(null);
  };

  const handleCreateSubmit = (
    memberId: number,
    payload: {
      subject: string;
      description: string;
      category: string;
      priority: SupportTicketPriority;
    },
  ) => {
    setMutationError(null);
    createForMember.mutate(
      { memberId, payload },
      {
        onSuccess: (created) => {
          setStatusFilter('ALL');
          setCategoryFilter('ALL');
          setPriorityFilter('ALL');
          setKeyword('');
          setSelectedTicketId(created.id);
          setPanelMode('edit');
          setPageNotice(null);
          setPanelFeedback({
            ticketId: created.id,
            message: `Đã tạo phiếu ${created.ticketCode} thành công.`,
          });
        },
        onError: (err) => {
          setPanelFeedback(null);
          setMutationError(formatApiError(err, 'Không thể tạo yêu cầu hỗ trợ.'));
        },
      },
    );
  };

  const handleSelfAssign = (requestId: number) => {
    setMutationError(null);
    assignRequest.mutate(
      { requestId },
      {
        onSuccess: (updated) => {
          setSelectedTicketId(updated.id);
          setPanelFeedback({
            ticketId: updated.id,
            message: `Đã nhận xử lý phiếu ${updated.ticketCode}.`,
          });
        },
        onError: (err) => {
          setPanelFeedback(null);
          setMutationError(formatApiError(err, 'Không thể nhận xử lý phiếu hỗ trợ.'));
        },
      },
    );
  };

  const handleAssignOnly = (requestId: number, staffId: number) => {
    setMutationError(null);
    assignRequest.mutate(
      { requestId, staffId },
      {
        onSuccess: (updated) => {
          setSelectedTicketId(updated.id);
          setPanelFeedback({
            ticketId: updated.id,
            message: `Đã phân công phiếu ${updated.ticketCode} cho ${updated.assignedStaffName ?? 'nhân viên'}.`,
          });
        },
        onError: (err) => {
          setPanelFeedback(null);
          setMutationError(formatApiError(err, 'Không thể phân công nhân viên xử lý.'));
        },
      },
    );
  };

  const handleUpdateStatus = (
    requestId: number,
    payload: {
      status: SupportRequestStatus;
      resolution: string | null;
      assignedStaffId: number | null;
    },
  ) => {
    setMutationError(null);
    updateStatus.mutate(
      { requestId, payload },
      {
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
            setSelectedTicketId(null);
            setPanelFeedback(null);
            setPageNotice(
              `Đã lưu cập nhật cho phiếu ${updated.ticketCode} (chuyển sang ${SUPPORT_STATUS_CONFIG[updated.status].label}).`,
            );
          }
        },
        onError: (err) => {
          setPanelFeedback(null);
          setMutationError(formatApiError(err, 'Không thể cập nhật trạng thái phiếu hỗ trợ.'));
        },
      },
    );
  };

  const activePanelFeedback =
    panelMode === 'edit' && selectedTicket && panelFeedback?.ticketId === selectedTicket.id
      ? panelFeedback.message
      : null;

  const pageTitle =
    viewerRole === UserRole.MANAGER
      ? 'Quản lý yêu cầu hỗ trợ'
      : 'Danh sách yêu cầu hỗ trợ';

  return (
    <div className="mx-auto max-w-[1360px] space-y-5">
      {/* Top toolbar */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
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
                placeholder="Tìm mã phiếu, tiêu đề hoặc thành viên..."
                aria-label="Tìm mã phiếu hoặc thành viên"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-3 pl-9 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/15"
              />
            </div>

            <select
              aria-label="Lọc theo phân loại"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setSelectedTicketId(null);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 outline-none transition focus:border-emerald-500 focus:bg-white"
            >
              <option value="ALL">Tất cả phân loại</option>
              {SUPPORT_API_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Lọc theo mức ưu tiên"
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value);
                setSelectedTicketId(null);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 outline-none transition focus:border-emerald-500 focus:bg-white"
            >
              <option value="ALL">Tất cả ưu tiên</option>
              {SUPPORT_API_PRIORITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Ưu tiên: {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              setPanelMode('create');
              setPanelFeedback(null);
              setPageNotice(null);
              setMutationError(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Tạo yêu cầu mới
          </button>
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
                  setSelectedTicketId(null);
                  setPanelFeedback(null);
                  setPageNotice(null);
                  setMutationError(null);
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

      {isError && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <p className="text-xs font-semibold text-rose-900">
                Không thể tải danh sách yêu cầu hỗ trợ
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

      {/* Main 2-column content */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_410px]">
        <section
          aria-label="Danh sách yêu cầu hỗ trợ"
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h1 className="text-base font-bold text-slate-900">{pageTitle}</h1>
            <span className="text-xs font-medium text-slate-500">{tickets.length} yêu cầu</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-semibold text-slate-500">
                  <th className="px-5 py-3">Mã phiếu</th>
                  <th className="px-4 py-3">Thành viên</th>
                  <th className="px-4 py-3">Tiêu đề &amp; Phân loại</th>
                  <th className="px-4 py-3">Ưu tiên</th>
                  <th className="px-4 py-3">Phụ trách</th>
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
                    const categoryMeta = getSupportCategoryMeta(ticket.category);
                    const priorityMeta = getSupportPriorityMeta(ticket.priority);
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
                        <td className="px-5 py-3.5 text-xs font-semibold text-slate-800 whitespace-nowrap">
                          <p>{ticket.ticketCode}</p>
                          <p className="mt-0.5 text-[11px] font-normal text-slate-400">
                            {formatDateTimeVN(ticket.createdAt)}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-sm font-semibold text-slate-900">
                            {ticket.memberName}
                          </p>
                          <p className="text-xs text-slate-400">{ticket.memberCode}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="line-clamp-1 text-sm font-medium text-slate-800">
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
                        <td className="px-4 py-3.5 text-xs font-medium text-slate-600">
                          {ticket.assignedStaffName ?? (
                            <span className="text-slate-400">Chưa phân công</span>
                          )}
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

        {/* Right panel */}
        {panelMode === 'create' || !selectedTicket ? (
          <StaffCreateTicketPanel
            isSubmitting={isMutating}
            hasTickets={tickets.length > 0}
            mutationError={mutationError}
            onCancel={() => {
              setPanelMode('edit');
              setMutationError(null);
            }}
            onSubmit={handleCreateSubmit}
          />
        ) : (
          <StaffTicketProcessPanel
            key={`${selectedTicket.id}-${selectedTicket.updatedAt}-${selectedTicket.status}-${selectedTicket.assignedStaffId ?? 'none'}`}
            ticket={selectedTicket}
            viewerId={viewerId}
            staffOptions={staffOptions}
            isDetailRefreshing={detailQuery.isFetching}
            isSubmitting={isMutating}
            feedbackMessage={activePanelFeedback}
            mutationError={mutationError}
            onSelfAssign={handleSelfAssign}
            onAssignOnly={handleAssignOnly}
            onUpdateStatus={handleUpdateStatus}
          />
        )}
      </div>
    </div>
  );
}
