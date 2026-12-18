import { useEffect, useMemo, useState, type FormEvent } from 'react';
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
import { localizeValidationMessage, serverMessage } from '@/shared/utils/serverMessage';
import { PageHeader } from '@/shared/components/PageHeader';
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

const inputBaseClass = 'field w-full';
const MAX_SUBJECT_LENGTH = 200;
const MAX_TEXT_LENGTH = 10000;

type AssigneeFilter = 'ALL' | 'MINE' | 'UNASSIGNED';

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

interface StaffCreateTicketPanelProps {
  isSubmitting: boolean;
  hasTickets: boolean;
  mutationError: string | null;
  onCancel: () => void;
  onSubmit: (
    memberId: number,
    payload: {
      subject: string;
      description: string;
      category: string;
      priority: SupportTicketPriority;
    },
  ) => void;
}

function StaffCreateTicketPanel({
  isSubmitting,
  hasTickets,
  mutationError,
  onCancel,
  onSubmit,
}: StaffCreateTicketPanelProps) {
  const [memberKeyword, setMemberKeyword] = useState('');
  const [debouncedMemberKeyword, setDebouncedMemberKeyword] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<string>('BOOKING');
  const [priority, setPriority] = useState<SupportTicketPriority>('MEDIUM');
  const [description, setDescription] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedMemberKeyword(memberKeyword.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [memberKeyword]);

  const {
    data: members = [],
    isLoading: isLoadingMembers,
    isError: isMemberLookupError,
  } = useSupportMemberLookup(debouncedMemberKeyword, true);

  const displayedError = validationError ?? mutationError;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const numericMemberId = Number(selectedMemberId);
    if (!Number.isInteger(numericMemberId) || numericMemberId <= 0) {
      setValidationError('Vui lòng chọn thành viên cần tạo yêu cầu hỗ trợ.');
      return;
    }
    const trimmedSubject = subject.trim();
    if (!trimmedSubject) {
      setValidationError('Vui lòng nhập tiêu đề yêu cầu hỗ trợ.');
      return;
    }
    if (trimmedSubject.length > MAX_SUBJECT_LENGTH) {
      setValidationError(`Tiêu đề không được vượt quá ${MAX_SUBJECT_LENGTH} ký tự.`);
      return;
    }
    const trimmedDescription = description.trim();
    if (!trimmedDescription) {
      setValidationError('Vui lòng nhập mô tả chi tiết yêu cầu hỗ trợ.');
      return;
    }
    if (trimmedDescription.length > MAX_TEXT_LENGTH) {
      setValidationError(`Mô tả chi tiết không được vượt quá ${MAX_TEXT_LENGTH} ký tự.`);
      return;
    }

    setValidationError(null);
    onSubmit(numericMemberId, {
      subject: trimmedSubject,
      description: trimmedDescription,
      category,
      priority,
    });
  };

  return (
    <aside
      aria-label="Tạo yêu cầu hỗ trợ hộ thành viên"
      className="self-start rounded-lg border border-line bg-surface p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-content">Tạo yêu cầu hỗ trợ mới</h2>
          <p className="mt-0.5 text-xs text-muted">
            Ghi nhận yêu cầu hỗ trợ hộ học viên tại quầy (khởi tạo trạng thái Mới).
          </p>
        </div>
        <span className="shrink-0 rounded-md bg-info-soft px-2.5 py-1 text-xs font-semibold text-info">
          Mới
        </span>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="staff-support-member-search"
            className="mb-1.5 block text-xs font-semibold text-content"
          >
            Tìm học viên
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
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
            className="mb-1.5 block text-xs font-semibold text-content"
          >
            Thành viên <span className="text-danger">*</span>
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
          {isMemberLookupError && (
            <p className="mt-1 text-xs text-danger">
              Không thể tải danh sách học viên. Vui lòng thử tìm lại.
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="staff-support-subject"
            className="mb-1.5 block text-xs font-semibold text-content"
          >
            Tiêu đề yêu cầu <span className="text-danger">*</span>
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
              className="mb-1.5 block text-xs font-semibold text-content"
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
              className="mb-1.5 block text-xs font-semibold text-content"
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
            className="mb-1.5 block text-xs font-semibold text-content"
          >
            Mô tả chi tiết <span className="text-danger">*</span>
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
            className="rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
          >
            {displayedError}
          </p>
        )}

        <div className="flex items-center gap-2 pt-1">
          {hasTickets && (
            <button type="button" onClick={onCancel} className="btn btn-secondary">
              Hủy
            </button>
          )}
          <button type="submit" disabled={isSubmitting} className="btn btn-primary flex-1">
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
    if (status === SupportRequestStatus.RESOLVED && trimmedResolution.length > MAX_TEXT_LENGTH) {
      setValidationError(`Kết quả xử lý không được vượt quá ${MAX_TEXT_LENGTH} ký tự.`);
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
      className="self-start rounded-lg border border-line bg-surface p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-content">Phiếu {ticket.ticketCode}</h2>
          <p className="mt-0.5 text-xs text-muted">
            {isClosed
              ? 'Phiếu đã đóng, chỉ xem lại lịch sử xử lý.'
              : isDetailRefreshing
                ? 'Đang đồng bộ chi tiết mới nhất từ máy chủ...'
                : 'Cập nhật phân công, trạng thái hoặc kết quả xử lý.'}
          </p>
        </div>
        <span
          className={cn(
            'shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold',
            statusMeta.badgeClass,
          )}
        >
          {statusMeta.label}
        </span>
      </div>

      {/* Read-only immutable ticket metadata (matching BE PATCH /status & /assign contract) */}
      <div className="mt-4 space-y-2.5 rounded-lg border border-line bg-raised p-3.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-content">
            {ticket.memberName}{' '}
            <span className="font-normal text-muted">({ticket.memberCode})</span>
          </span>
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                'inline-flex rounded-md px-2 py-0.5 text-xs font-medium',
                categoryMeta.badgeClass,
              )}
            >
              {categoryMeta.label}
            </span>
            <span
              className={cn(
                'inline-flex rounded-md px-2 py-0.5 text-xs font-semibold',
                priorityMeta.badgeClass,
              )}
            >
              {priorityMeta.label}
            </span>
          </div>
        </div>
        <div>
          <p className="font-semibold text-content">{ticket.subject}</p>
          <p className="mt-1 whitespace-pre-wrap leading-relaxed text-muted">
            {ticket.description}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-xs text-muted">
          <span>Tạo lúc: {formatDateTimeVN(ticket.createdAt)}</span>
          <span>Cập nhật: {formatDateTimeVN(ticket.updatedAt)}</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="staff-assigned-select"
              className="block text-xs font-semibold text-content"
            >
              Nhân viên phụ trách
            </label>
            {!isClosed && ticket.assignedStaffId !== viewerId && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onSelfAssign(ticket.id)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-ink transition hover:text-content disabled:opacity-50"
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
              className="block text-xs font-semibold text-content"
            >
              Kết quả xử lý
            </label>
            <span
              className={cn(
                'text-xs',
                canEditResolution ? 'font-semibold text-brand-ink' : 'text-muted',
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
              <p className="mt-1 text-xs text-muted">
                Khi đóng phiếu, hệ thống giữ nguyên kết quả xử lý đã ghi nhận trước đó.
              </p>
            )}
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-content">Trạng thái</span>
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
                    'rounded-md border px-2.5 py-2 text-xs font-medium transition',
                    active
                      ? 'border-content bg-raised font-semibold text-content'
                      : allowed
                        ? 'border-line bg-surface text-muted hover:bg-raised'
                        : 'cursor-not-allowed border-line bg-raised text-muted opacity-60',
                  )}
                >
                  {SUPPORT_STATUS_CONFIG[itemStatus].label}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-muted">
            {isClosed
              ? 'Phiếu đã đóng và không thể chỉnh sửa thêm.'
              : 'Quy trình bắt buộc: Mới → Đang xử lý → Đã giải quyết → Đã đóng.'}
          </p>
        </div>

        {displayedError && (
          <p
            role="alert"
            className="rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
          >
            {displayedError}
          </p>
        )}

        {feedbackMessage && !displayedError && (
          <p
            role="status"
            className="flex items-center gap-1.5 rounded-md border border-ok/40 bg-ok-soft px-3 py-2 text-xs font-medium text-ok"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedbackMessage}</span>
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting || isClosed || !hasActionableChange}
          className="btn btn-primary w-full"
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
  const [assigneeFilter, setAssigneeFilter] = useState<AssigneeFilter>('ALL');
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
    return rawTickets.filter((item) => {
      if (assigneeFilter === 'MINE' && item.assignedStaffId !== viewerId) return false;
      if (assigneeFilter === 'UNASSIGNED' && item.assignedStaffId !== null) return false;
      if (!q) return true;
      return (
        item.ticketCode.toLowerCase().includes(q) ||
        item.memberName.toLowerCase().includes(q) ||
        item.memberCode.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [rawTickets, keyword, assigneeFilter, viewerId]);

  const hasActiveFilters = Boolean(
    keyword.trim() ||
      statusFilter !== 'ALL' ||
      categoryFilter !== 'ALL' ||
      priorityFilter !== 'ALL' ||
      assigneeFilter !== 'ALL',
  );

  const handleResetFilters = () => {
    setKeyword('');
    setStatusFilter('ALL');
    setCategoryFilter('ALL');
    setPriorityFilter('ALL');
    setAssigneeFilter('ALL');
    setSelectedTicketId(null);
    setPanelFeedback(null);
    setMutationError(null);
  };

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

  const isMutating = createForMember.isPending || assignRequest.isPending || updateStatus.isPending;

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
          setAssigneeFilter('ALL');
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
    viewerRole === UserRole.MANAGER ? 'Quản lý yêu cầu hỗ trợ' : 'Danh sách yêu cầu hỗ trợ';

  return (
    <div className="mx-auto max-w-[1360px] space-y-5">
      {/* Top toolbar */}
      <div className="space-y-3 rounded-lg border border-line bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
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
                placeholder="Tìm mã phiếu, tiêu đề hoặc thành viên..."
                aria-label="Tìm mã phiếu hoặc thành viên"
                className="field w-full pr-3 pl-9"
              />
            </div>

            <select
              aria-label="Lọc theo phân loại"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setSelectedTicketId(null);
                setPanelFeedback(null);
                setMutationError(null);
              }}
              className="field field-sm"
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
                setPanelFeedback(null);
                setMutationError(null);
              }}
              className="field field-sm"
            >
              <option value="ALL">Tất cả ưu tiên</option>
              {SUPPORT_API_PRIORITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Ưu tiên: {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Lọc theo người phụ trách"
              value={assigneeFilter}
              onChange={(e) => {
                setAssigneeFilter(e.target.value as AssigneeFilter);
                setSelectedTicketId(null);
                setPanelFeedback(null);
                setMutationError(null);
              }}
              className="field field-sm"
            >
              <option value="ALL">Tất cả người xử lý</option>
              <option value="MINE">Phiếu của tôi</option>
              <option value="UNASSIGNED">Chưa phân công</option>
            </select>

            {hasActiveFilters && (
              <button type="button" onClick={handleResetFilters} className="btn btn-secondary btn-sm">
                Xóa bộ lọc
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setPanelMode('create');
              setPanelFeedback(null);
              setPageNotice(null);
              setMutationError(null);
            }}
            className="btn btn-primary"
          >
            <Plus className="h-4 w-4" />
            Tạo yêu cầu mới
          </button>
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
                onClick={() => {
                  setStatusFilter(tab.key);
                  setSelectedTicketId(null);
                  setPanelFeedback(null);
                  setPageNotice(null);
                  setMutationError(null);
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

      {isError && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
            <div>
              <p className="text-xs font-semibold text-danger">
                Không thể tải danh sách yêu cầu hỗ trợ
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

      {/* Main 2-column content */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section
          aria-label="Danh sách yêu cầu hỗ trợ"
          className="overflow-hidden rounded-lg border border-line bg-surface"
        >
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <PageHeader title={pageTitle} />
            <span className="text-xs font-medium text-muted">{tickets.length} yêu cầu</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-raised text-xs font-semibold text-muted">
                  <th className="px-5 py-3">Mã phiếu</th>
                  <th className="px-3 py-3">Thành viên</th>
                  <th className="px-3 py-3">Tiêu đề &amp; Phân loại</th>
                  <th className="px-3 py-3">Ưu tiên</th>
                  <th className="px-3 py-3">Phụ trách</th>
                  <th className="pr-4 pl-2 py-3 text-right">Trạng thái</th>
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
                          isSelected ? 'bg-brand/12' : 'bg-surface hover:bg-raised',
                        )}
                      >
                        <td className="px-5 py-3.5 text-xs font-semibold text-content whitespace-nowrap">
                          <p>{ticket.ticketCode}</p>
                          <p className="mt-0.5 text-xs font-normal text-muted">
                            {formatDateTimeVN(ticket.createdAt)}
                          </p>
                        </td>
                        <td className="px-3 py-3.5">
                          <p className="min-w-24 text-sm font-semibold text-content">
                            {ticket.memberName}
                          </p>
                          <p className="text-xs text-muted">{ticket.memberCode}</p>
                        </td>
                        <td className="px-3 py-3.5">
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
                        <td className="px-3 py-3.5">
                          <span
                            className={cn(
                              'inline-flex rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap',
                              priorityMeta.badgeClass,
                            )}
                          >
                            {priorityMeta.label}
                          </span>
                        </td>
                        <td className="px-3 py-3.5 text-xs font-medium text-muted">
                          {ticket.assignedStaffName ?? (
                            <span className="text-muted">Chưa phân công</span>
                          )}
                        </td>
                        <td className="pr-4 pl-2 py-3.5 text-right">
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
