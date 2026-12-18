import { useState, type FormEvent } from 'react';
import { AlertCircle, CalendarPlus, CheckCircle2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Modal } from '@/shared/components/Modal';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import { cn } from '@/shared/utils/cn';
import { formatLocalDate, formatLocalTime, toDateKeyVN } from '@/shared/utils/format';
import { serverMessage } from '@/shared/utils/serverMessage';
import { addDaysToDateKey, DAY_OF_WEEK_LABELS } from '@/features/schedule/constants';
import {
  useDeleteScheduleRule,
  useGenerateSessionsFromRule,
  useScheduleRules,
  useScheduleSportClasses,
} from '@/features/schedule/hooks/useSchedule';
import { ScheduleRuleFormModal } from '@/features/schedule/components/ScheduleRuleFormModal';
import type { ClassScheduleRule } from '@/features/schedule/types';

const SCHEDULE_RULE_ERRORS: Record<string, string> = {
  'Generation window cannot exceed 90 days': 'Khoảng thời gian sinh buổi tối đa 90 ngày.',
  'Valid fromDate and toDate are required': 'Vui lòng chọn khoảng ngày hợp lệ.',
  'toDate must not be in the past': 'Ngày kết thúc sinh buổi không được nằm trong quá khứ.',
  'Active schedule rule not found': 'Quy tắc lịch học không tồn tại hoặc đã tạm ngưng.',
};

export function ScheduleRulesPanel() {
  const [sportClassFilter, setSportClassFilter] = useState<string>('');
  const [createOpen, setCreateOpen] = useState(false);
  const [generatingRule, setGeneratingRule] = useState<ClassScheduleRule | null>(null);
  const [deletingRule, setDeletingRule] = useState<ClassScheduleRule | null>(null);
  const [fromDate, setFromDate] = useState<string>(() => toDateKeyVN());
  const [toDate, setToDate] = useState<string>(() => addDaysToDateKey(toDateKeyVN(), 27));
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: sportClasses = [] } = useScheduleSportClasses();
  const rulesQuery = useScheduleRules(sportClassFilter ? Number(sportClassFilter) : undefined);
  const generateSessions = useGenerateSessionsFromRule();
  const deleteRule = useDeleteScheduleRule();

  const rules = rulesQuery.data ?? [];

  const handleOpenGenerate = (rule: ClassScheduleRule) => {
    const todayKey = toDateKeyVN();
    const clampedFrom = todayKey < rule.effectiveFrom ? rule.effectiveFrom : todayKey;
    const defaultTo = addDaysToDateKey(clampedFrom, 27);
    const clampedTo = defaultTo > rule.effectiveUntil ? rule.effectiveUntil : defaultTo;

    setFromDate(clampedFrom);
    setToDate(clampedTo >= clampedFrom ? clampedTo : clampedFrom);
    setGenerateError(null);
    setGeneratingRule(rule);
  };

  const handleSubmitGenerate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!generatingRule) return;
    const todayKey = toDateKeyVN();
    if (!fromDate || !toDate || fromDate > toDate) {
      setGenerateError('Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.');
      return;
    }
    if (fromDate < todayKey) {
      setGenerateError('Ngày bắt đầu sinh buổi không được nằm trong quá khứ.');
      return;
    }
    if (toDate > addDaysToDateKey(fromDate, 90)) {
      setGenerateError('Khoảng thời gian sinh buổi tối đa 90 ngày.');
      return;
    }

    setGenerateError(null);
    setActionError(null);
    try {
      const createdSessions = await generateSessions.mutateAsync({
        ruleId: generatingRule.id,
        fromDate,
        toDate,
      });
      setNotice(
        `Đã sinh ${createdSessions.length} buổi học cho lớp "${generatingRule.sportClassName}" (${formatLocalDate(fromDate)} – ${formatLocalDate(toDate)}).`,
      );
      setGeneratingRule(null);
    } catch (err) {
      setGenerateError(
        serverMessage(err, SCHEDULE_RULE_ERRORS, 'Không thể sinh buổi học từ quy tắc này.'),
      );
    }
  };

  const handleConfirmDeleteRule = async () => {
    if (!deletingRule) return;
    setActionError(null);
    setNotice(null);
    try {
      await deleteRule.mutateAsync(deletingRule.id);
      setNotice(`Đã xóa quy tắc lịch #${deletingRule.id} (${deletingRule.sportClassName}).`);
      setDeletingRule(null);
    } catch (err) {
      setActionError(
        serverMessage(err, SCHEDULE_RULE_ERRORS, 'Không thể xóa quy tắc lịch học. Vui lòng thử lại.'),
      );
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Lọc quy tắc theo lớp học"
            value={sportClassFilter}
            onChange={(e) => setSportClassFilter(e.target.value)}
            className="field field-sm"
          >
            <option value="">Tất cả lớp học</option>
            {sportClasses.map((item) => (
              <option key={item.id} value={String(item.id)}>
                {item.name}
              </option>
            ))}
          </select>
          <span className="text-xs font-medium text-muted">{rules.length} quy tắc</span>
        </div>

        <button
          type="button"
          onClick={() => {
            setNotice(null);
            setActionError(null);
            setCreateOpen(true);
          }}
          className="btn btn-primary btn-sm"
        >
          <Plus className="h-4 w-4" />
          Tạo quy tắc lịch
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-md border border-ok/40 bg-ok-soft px-4 py-2.5 text-xs font-medium text-ok"
        >
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-ink" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-semibold text-brand-ink underline hover:text-content"
          >
            Đóng
          </button>
        </div>
      )}

      {(rulesQuery.isError || actionError) && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
            <p className="text-xs font-medium text-danger">
              {actionError ??
                (rulesQuery.error instanceof Error
                  ? rulesQuery.error.message
                  : 'Không thể tải danh sách quy tắc lịch học.')}
            </p>
          </div>
          {rulesQuery.isError && (
            <button
              type="button"
              onClick={() => void rulesQuery.refetch()}
              className="btn btn-danger btn-sm"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Thử lại
            </button>
          )}
        </div>
      )}

      <section
        aria-label="Danh sách quy tắc lịch học"
        className="overflow-hidden rounded-lg border border-line bg-surface"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-raised text-xs font-semibold text-muted">
                <th className="px-5 py-3">Lớp học</th>
                <th className="px-4 py-3">Thứ &amp; Khung giờ</th>
                <th className="px-4 py-3">Hiệu lực</th>
                <th className="px-4 py-3">Phòng &amp; HLV</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-5 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rulesQuery.isLoading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-xs text-muted">
                    Đang tải quy tắc lịch học...
                  </td>
                </tr>
              ) : rules.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-xs text-muted">
                    Chưa có quy tắc lịch học nào. Nhấn &quot;Tạo quy tắc lịch&quot; để thiết lập
                    lịch lặp.
                  </td>
                </tr>
              ) : (
                rules.map((rule) => (
                  <tr key={rule.id} className="transition hover:bg-raised">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-content">{rule.sportClassName}</p>
                      <p className="text-xs text-muted">Quy tắc #{rule.id}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-brand-ink">
                        {DAY_OF_WEEK_LABELS[rule.dayOfWeek]}
                      </p>
                      <p className="text-xs text-muted tabular-nums">
                        {formatLocalTime(rule.startTime)} – {formatLocalTime(rule.endTime)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted tabular-nums">
                      {formatLocalDate(rule.effectiveFrom)} → {formatLocalDate(rule.effectiveUntil)}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <p className="font-medium text-content">{rule.roomName}</p>
                      <p className="text-muted">{rule.coachName}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={cn(
                          'inline-flex rounded-md px-2.5 py-0.5 text-xs font-semibold',
                          rule.isActive ? 'bg-ok-soft text-ok' : 'bg-raised text-muted',
                        )}
                      >
                        {rule.isActive ? 'Đang áp dụng' : 'Tạm ngưng'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenGenerate(rule)}
                          className="btn btn-secondary btn-sm"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" />
                          Sinh buổi học
                        </button>
                        <button
                          type="button"
                          disabled={deleteRule.isPending}
                          onClick={() => setDeletingRule(rule)}
                          aria-label={`Xóa quy tắc ${rule.sportClassName}`}
                          className="btn btn-danger btn-sm"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <ScheduleRuleFormModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(created) =>
          setNotice(
            `Đã tạo quy tắc lịch #${created.id} (${created.sportClassName} — ${DAY_OF_WEEK_LABELS[created.dayOfWeek]}).`,
          )
        }
      />

      {generatingRule && (
        <Modal
          title="Sinh buổi học hàng loạt"
          description={
            <>
              {generatingRule.sportClassName} • {DAY_OF_WEEK_LABELS[generatingRule.dayOfWeek]} (
              {formatLocalTime(generatingRule.startTime)}–{formatLocalTime(generatingRule.endTime)})
            </>
          }
          onClose={() => setGeneratingRule(null)}
          busy={generateSessions.isPending}
          closeLabel="Đóng hộp thoại sinh buổi học"
          className="max-w-md"
        >
          <form onSubmit={handleSubmitGenerate} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="generate-from-date"
                  className="block text-xs font-semibold text-content"
                >
                  Từ ngày
                </label>
                <input
                  id="generate-from-date"
                  type="date"
                  min={toDateKeyVN()}
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="field mt-1 w-full"
                />
              </div>
              <div>
                <label
                  htmlFor="generate-to-date"
                  className="block text-xs font-semibold text-content"
                >
                  Đến ngày
                </label>
                <input
                  id="generate-to-date"
                  type="date"
                  min={fromDate || toDateKeyVN()}
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="field mt-1 w-full"
                />
              </div>
            </div>

            {generateError && (
              <p
                role="alert"
                className="rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
              >
                {generateError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setGeneratingRule(null)}
                className="btn btn-secondary btn-sm"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={generateSessions.isPending}
                className="btn btn-primary btn-sm"
              >
                {generateSessions.isPending ? 'Đang sinh buổi học...' : 'Xác nhận sinh buổi học'}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {deletingRule && (
        <Modal
          title={<>Xác nhận xóa quy tắc lịch #{deletingRule.id}</>}
          description={
            <>
              {deletingRule.sportClassName} • {DAY_OF_WEEK_LABELS[deletingRule.dayOfWeek]} (
              {formatLocalTime(deletingRule.startTime)}–{formatLocalTime(deletingRule.endTime)})
            </>
          }
          onClose={() => setDeletingRule(null)}
          busy={deleteRule.isPending}
          closeLabel="Đóng hộp thoại xóa quy tắc"
          className="max-w-md"
        >
          <div className="mt-4 rounded-lg border border-warn/40 bg-warn-soft p-3.5 text-xs text-warn">
            <p className="font-semibold">Lưu ý về các buổi học đã sinh</p>
            <p className="mt-1 leading-relaxed text-warn">
              {USE_MOCK_API
                ? 'Các buổi học tương lai đã được sinh từ quy tắc này vẫn giữ nguyên trong dữ liệu demo.'
                : 'Các buổi học tương lai đã được sinh từ quy tắc này và chưa bắt đầu sẽ bị hủy. Hệ thống hủy chỗ đã xác nhận và hoàn lượt tập nếu đã trừ.'}
            </p>
          </div>

          <div className="mt-5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeletingRule(null)}
              className="btn btn-secondary btn-sm"
            >
              Quay lại
            </button>
            <button
              type="button"
              disabled={deleteRule.isPending}
              onClick={() => void handleConfirmDeleteRule()}
              className="btn btn-danger-solid btn-sm"
            >
              {deleteRule.isPending ? 'Đang xóa...' : 'Xác nhận xóa quy tắc'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
