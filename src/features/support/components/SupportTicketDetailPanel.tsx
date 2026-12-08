import { useState, type FormEvent } from 'react';
import { CheckCircle2, Lock, Plus, Save, User } from 'lucide-react';
import { SupportRequestStatus } from '@/shared/constants/enums';
import { cn } from '@/shared/utils/cn';
import {
  EDITABLE_SUPPORT_STATUSES,
  isAllowedSupportStatusTransition,
  requiresResolutionNote,
  SUPPORT_CATEGORY_CONFIG,
  SUPPORT_MEMBER_OPTIONS,
  SUPPORT_PRIORITY_CONFIG,
  SUPPORT_STAFF_OPTIONS,
  SUPPORT_STATUS_CONFIG,
} from '@/features/support/constants';
import type {
  CreateSupportTicketRequest,
  SupportTicketCategory,
  SupportTicketItem,
  SupportTicketPriority,
  UpdateSupportTicketRequest,
} from '@/features/support/types';

interface SupportTicketDetailPanelProps {
  mode: 'edit' | 'create';
  ticket: SupportTicketItem | null;
  isSubmitting: boolean;
  feedbackMessage: string | null;
  mutationError: string | null;
  onCreate: (payload: CreateSupportTicketRequest) => void;
  onUpdate: (payload: UpdateSupportTicketRequest) => void;
  onCancelCreate: () => void;
}

function formatMemberLookup(name: string, code: string): string {
  return code ? `${name} - ${code}` : name;
}

function parseMemberLookup(value: string): { memberName: string; memberCode: string } {
  const trimmed = value.trim();
  const matched = SUPPORT_MEMBER_OPTIONS.find(
    (m) => formatMemberLookup(m.memberName, m.memberCode).toLowerCase() === trimmed.toLowerCase(),
  );
  if (matched) {
    return { memberName: matched.memberName, memberCode: matched.memberCode };
  }

  const dashParts = trimmed.split(/\s+-\s+/);
  if (dashParts.length >= 2) {
    const codePart = dashParts[dashParts.length - 1].trim();
    const namePart = dashParts.slice(0, -1).join(' - ').trim();
    return {
      memberName: namePart,
      memberCode: codePart.startsWith('#') ? codePart : `#${codePart}`,
    };
  }

  return { memberName: trimmed, memberCode: '' };
}

const inputBaseClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/15 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500';

export function SupportTicketDetailPanel({
  mode,
  ticket,
  isSubmitting,
  feedbackMessage,
  mutationError,
  onCreate,
  onUpdate,
  onCancelCreate,
}: SupportTicketDetailPanelProps) {
  const isCreateMode = mode === 'create' || !ticket;
  const isClosed = !isCreateMode && ticket.status === SupportRequestStatus.CLOSED;

  const [memberLookup, setMemberLookup] = useState(() =>
    !isCreateMode && ticket ? formatMemberLookup(ticket.memberName, ticket.memberCode) : '',
  );
  const [category, setCategory] = useState<SupportTicketCategory>(() =>
    !isCreateMode && ticket ? ticket.category : 'LOCKER_ISSUE',
  );
  const [priority, setPriority] = useState<SupportTicketPriority>(() =>
    !isCreateMode && ticket ? ticket.priority : 'MEDIUM',
  );
  const [assignedStaff, setAssignedStaff] = useState<string>(() =>
    !isCreateMode && ticket ? ticket.assignedStaff : SUPPORT_STAFF_OPTIONS[0],
  );
  const [description, setDescription] = useState<string>(() =>
    !isCreateMode && ticket ? ticket.description : '',
  );
  const [resolutionNote, setResolutionNote] = useState<string>(() =>
    !isCreateMode && ticket ? ticket.resolutionNote : '',
  );
  const [status, setStatus] = useState<SupportRequestStatus>(() =>
    !isCreateMode && ticket ? ticket.status : SupportRequestStatus.OPEN,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const statusMeta = SUPPORT_STATUS_CONFIG[status];
  const displayedError = errorMessage ?? mutationError;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isClosed) return;

    const parsedMember = parseMemberLookup(memberLookup);

    if (!parsedMember.memberName) {
      setErrorMessage('Vui lòng nhập hoặc chọn thành viên cần hỗ trợ.');
      return;
    }
    if (!description.trim()) {
      setErrorMessage('Vui lòng nhập mô tả chi tiết yêu cầu hỗ trợ.');
      return;
    }

    if (isCreateMode || !ticket) {
      setErrorMessage(null);
      onCreate({
        memberName: parsedMember.memberName,
        memberCode: parsedMember.memberCode,
        category,
        priority,
        assignedStaff,
        description: description.trim(),
        status: SupportRequestStatus.OPEN,
      });
      return;
    }

    if (!isAllowedSupportStatusTransition(ticket.status, status)) {
      setErrorMessage(
        'Chuyển trạng thái không đúng thứ tự (Mới → Đang xử lý → Đã giải quyết → Đã đóng).',
      );
      return;
    }

    if (requiresResolutionNote(status) && !resolutionNote.trim()) {
      setErrorMessage(
        'Vui lòng nhập kết quả xử lý trước khi chuyển sang trạng thái Đã giải quyết.',
      );
      return;
    }

    setErrorMessage(null);
    onUpdate({
      id: ticket.id,
      memberName: parsedMember.memberName,
      memberCode: parsedMember.memberCode || ticket.memberCode,
      category,
      priority,
      assignedStaff,
      description: description.trim(),
      resolutionNote: resolutionNote.trim(),
      status,
    });
  };

  return (
    <aside
      aria-label="Chi tiết yêu cầu hỗ trợ"
      className="self-start rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            {isCreateMode ? 'Tạo yêu cầu hỗ trợ mới' : `Phiếu ${ticket.ticketCode}`}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {isCreateMode
              ? 'Ghi nhận yêu cầu hỗ trợ của thành viên tại quầy lễ tân.'
              : isClosed
                ? 'Phiếu đã hoàn tất và đóng, chỉ xem lại thông tin xử lý.'
                : 'Cập nhật phân công, trạng thái hoặc ghi nhận kết quả xử lý.'}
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

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="support-member-lookup"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Tra cứu thành viên
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="support-member-lookup"
              type="text"
              list="support-member-options"
              value={memberLookup}
              disabled={isClosed}
              onChange={(e) => setMemberLookup(e.target.value)}
              placeholder="Nhập tên hoặc mã thành viên (VD: Trần Thị Minh - #MB1089)"
              className={cn(inputBaseClass, 'pl-9')}
            />
            <datalist id="support-member-options">
              {SUPPORT_MEMBER_OPTIONS.map((member) => (
                <option
                  key={member.memberCode}
                  value={formatMemberLookup(member.memberName, member.memberCode)}
                />
              ))}
            </datalist>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="support-category"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Phân loại sự cố
            </label>
            <select
              id="support-category"
              value={category}
              disabled={isClosed}
              onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
              className={inputBaseClass}
            >
              {(Object.keys(SUPPORT_CATEGORY_CONFIG) as SupportTicketCategory[]).map((key) => (
                <option key={key} value={key}>
                  {SUPPORT_CATEGORY_CONFIG[key].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="support-assigned-staff"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Nhân viên phụ trách
            </label>
            <select
              id="support-assigned-staff"
              value={assignedStaff}
              disabled={isClosed}
              onChange={(e) => setAssignedStaff(e.target.value)}
              className={inputBaseClass}
            >
              {SUPPORT_STAFF_OPTIONS.map((staff) => (
                <option key={staff} value={staff}>
                  {staff}
                </option>
              ))}
            </select>
          </div>
        </div>

        {isCreateMode && (
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Mức độ ưu tiên
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(['HIGH', 'MEDIUM', 'LOW'] as const).map((level) => {
                const active = priority === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setPriority(level)}
                    className={cn(
                      'rounded-xl border px-3 py-2 text-xs font-medium transition',
                      active
                        ? 'border-emerald-500 bg-emerald-50 font-semibold text-emerald-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                    )}
                  >
                    {SUPPORT_PRIORITY_CONFIG[level].label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="support-description"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Mô tả chi tiết
          </label>
          <textarea
            id="support-description"
            rows={3}
            value={description}
            disabled={isClosed}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ghi rõ nội dung yêu cầu, vị trí tủ đồ hoặc chi tiết sự cố..."
            className={cn(inputBaseClass, 'resize-none leading-relaxed')}
          />
        </div>

        {!isCreateMode && (
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="support-resolution-note"
                className="block text-xs font-semibold text-slate-700"
              >
                Kết quả xử lý
              </label>
              <span
                className={cn(
                  'text-[11px]',
                  requiresResolutionNote(status)
                    ? 'font-semibold text-emerald-700'
                    : 'text-slate-400',
                )}
              >
                Bắt buộc khi chuyển Đã giải quyết
              </span>
            </div>
            <textarea
              id="support-resolution-note"
              rows={3}
              value={resolutionNote}
              disabled={isClosed}
              onChange={(e) => {
                setResolutionNote(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="Nhập kết quả xử lý hoặc phản hồi đã xác nhận với thành viên..."
              className={cn(inputBaseClass, 'resize-none leading-relaxed')}
            />
          </div>
        )}

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-slate-700">Trạng thái</span>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Trạng thái phiếu hỗ trợ">
            {EDITABLE_SUPPORT_STATUSES.map((itemStatus) => {
              const active = status === itemStatus;
              const allowed = isCreateMode
                ? itemStatus === SupportRequestStatus.OPEN
                : isAllowedSupportStatusTransition(ticket.status, itemStatus);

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
                    setErrorMessage(null);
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
            {isCreateMode
              ? 'Phiếu mới luôn khởi tạo ở trạng thái Mới (BR30).'
              : isClosed
                ? 'Phiếu đã đóng và không thể chuyển trạng thái hoặc chỉnh sửa thêm.'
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

        <div className="flex items-center gap-2 pt-1">
          {isCreateMode && ticket && (
            <button
              type="button"
              onClick={onCancelCreate}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Hủy
            </button>
          )}
          <button
            type="submit"
            disabled={isSubmitting || isClosed}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isCreateMode ? (
              <>
                <Plus className="h-4 w-4" />
                Tạo yêu cầu
              </>
            ) : isClosed ? (
              <>
                <Lock className="h-4 w-4" />
                Phiếu đã đóng
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Lưu &amp; Cập nhật
              </>
            )}
          </button>
        </div>
      </form>
    </aside>
  );
}
