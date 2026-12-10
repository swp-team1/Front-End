import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CalendarPlus,
  CheckCircle2,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from '@/shared/utils/cn';
import { formatLocalDate, formatLocalTime, toDateKeyVN } from '@/shared/utils/format';
import {
  addDaysToDateKey,
  DAY_OF_WEEK_LABELS,
  getMondayOfDateKey,
} from '@/features/schedule/constants';
import {
  useDeleteScheduleRule,
  useGenerateSessionsFromRule,
  useScheduleRules,
  useScheduleSportClasses,
} from '@/features/schedule/hooks/useSchedule';
import { ScheduleRuleFormModal } from '@/features/schedule/components/ScheduleRuleFormModal';
import type { ClassScheduleRule } from '@/features/schedule/types';

export function ScheduleRulesPanel() {
  const [sportClassFilter, setSportClassFilter] = useState<string>('');
  const [createOpen, setCreateOpen] = useState(false);
  const [generatingRule, setGeneratingRule] = useState<ClassScheduleRule | null>(null);
  const [deletingRule, setDeletingRule] = useState<ClassScheduleRule | null>(null);
  const [fromDate, setFromDate] = useState<string>(() => getMondayOfDateKey(toDateKeyVN()));
  const [toDate, setToDate] = useState<string>(() =>
    addDaysToDateKey(getMondayOfDateKey(toDateKeyVN()), 27),
  );
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: sportClasses = [] } = useScheduleSportClasses();
  const rulesQuery = useScheduleRules(sportClassFilter ? Number(sportClassFilter) : undefined);
  const generateSessions = useGenerateSessionsFromRule();
  const deleteRule = useDeleteScheduleRule();

  const rules = rulesQuery.data ?? [];

  const handleOpenGenerate = (rule: ClassScheduleRule) => {
    const defaultFrom = getMondayOfDateKey(toDateKeyVN());
    const clampedFrom = defaultFrom < rule.effectiveFrom ? rule.effectiveFrom : defaultFrom;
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
    if (!fromDate || !toDate || fromDate > toDate) {
      setGenerateError('Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.');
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
        err instanceof Error ? err.message : 'Không thể sinh buổi học từ quy tắc này.',
      );
    }
  };

  const handleConfirmDeleteRule = async () => {
    if (!deletingRule) return;
    setActionError(null);
    setNotice(null);
    try {
      await deleteRule.mutateAsync(deletingRule.id);
      setNotice(
        `Đã xóa quy tắc lịch #${deletingRule.id} (${deletingRule.sportClassName}). Lưu ý: các buổi học tương lai đã sinh sẵn và lượt đặt chỗ (nếu có) vẫn giữ nguyên — hãy hủy trực tiếp tại Lịch học theo tuần nếu cần.`,
      );
      setDeletingRule(null);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Không thể xóa quy tắc lịch học. Vui lòng thử lại.',
      );
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Lọc quy tắc theo lớp học"
            value={sportClassFilter}
            onChange={(e) => setSportClassFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/15"
          >
            <option value="">Tất cả lớp học</option>
            {sportClasses.map((item) => (
              <option key={item.id} value={String(item.id)}>
                {item.name}
              </option>
            ))}
          </select>
          <span className="text-xs font-medium text-slate-500">{rules.length} quy tắc</span>
        </div>

        <button
          type="button"
          onClick={() => {
            setNotice(null);
            setActionError(null);
            setCreateOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          Tạo quy tắc lịch
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800"
        >
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-semibold text-emerald-700 underline hover:text-emerald-900"
          >
            Đóng
          </button>
        </div>
      )}

      {(rulesQuery.isError || actionError) && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <p className="text-xs font-medium text-rose-700">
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Thử lại
            </button>
          )}
        </div>
      )}

      <section
        aria-label="Danh sách quy tắc lịch học"
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-semibold text-slate-500">
                <th className="px-5 py-3">Lớp học</th>
                <th className="px-4 py-3">Thứ &amp; Khung giờ</th>
                <th className="px-4 py-3">Hiệu lực</th>
                <th className="px-4 py-3">Phòng &amp; HLV</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-5 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rulesQuery.isLoading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-xs text-slate-400">
                    Đang tải quy tắc lịch học...
                  </td>
                </tr>
              ) : rules.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-xs text-slate-400">
                    Chưa có quy tắc lịch học nào. Nhấn &quot;Tạo quy tắc lịch&quot; để thiết lập
                    lịch lặp.
                  </td>
                </tr>
              ) : (
                rules.map((rule) => (
                  <tr key={rule.id} className="transition hover:bg-slate-50/60">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{rule.sportClassName}</p>
                      <p className="text-xs text-slate-400">Quy tắc #{rule.id}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-emerald-700">
                        {DAY_OF_WEEK_LABELS[rule.dayOfWeek]}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {formatLocalTime(rule.startTime)} – {formatLocalTime(rule.endTime)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                      {formatLocalDate(rule.effectiveFrom)} → {formatLocalDate(rule.effectiveUntil)}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <p className="font-medium text-slate-800">{rule.roomName}</p>
                      <p className="text-slate-500">{rule.coachName}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={cn(
                          'inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold',
                          rule.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600',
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
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" />
                          Sinh buổi học
                        </button>
                        <button
                          type="button"
                          disabled={deleteRule.isPending}
                          onClick={() => setDeletingRule(rule)}
                          aria-label={`Xóa quy tắc ${rule.sportClassName}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="generate-sessions-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="generate-sessions-modal-title"
                  className="text-base font-bold text-slate-900"
                >
                  Sinh buổi học hàng loạt
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {generatingRule.sportClassName} • {DAY_OF_WEEK_LABELS[generatingRule.dayOfWeek]} (
                  {formatLocalTime(generatingRule.startTime)}–
                  {formatLocalTime(generatingRule.endTime)})
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng hộp thoại sinh buổi học"
                onClick={() => setGeneratingRule(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitGenerate} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="generate-from-date"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Từ ngày
                  </label>
                  <input
                    id="generate-from-date"
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
                  />
                </div>
                <div>
                  <label
                    htmlFor="generate-to-date"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Đến ngày
                  </label>
                  <input
                    id="generate-to-date"
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
                  />
                </div>
              </div>

              {generateError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600"
                >
                  {generateError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGeneratingRule(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={generateSessions.isPending}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
                >
                  {generateSessions.isPending ? 'Đang sinh buổi học...' : 'Xác nhận sinh buổi học'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {deletingRule && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-rule-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="delete-rule-modal-title" className="text-base font-bold text-slate-900">
                  Xác nhận xóa quy tắc lịch #{deletingRule.id}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {deletingRule.sportClassName} • {DAY_OF_WEEK_LABELS[deletingRule.dayOfWeek]} (
                  {formatLocalTime(deletingRule.startTime)}–{formatLocalTime(deletingRule.endTime)})
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng hộp thoại xóa quy tắc"
                onClick={() => setDeletingRule(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900">
              <p className="font-semibold">Lưu ý về các buổi học đã sinh</p>
              <p className="mt-1 leading-relaxed text-amber-800">
                Xóa quy tắc chỉ ngừng sinh lịch lặp mới. Các buổi học tương lai đã được sinh từ quy
                tắc này (cùng các lượt đặt chỗ của học viên nếu có) vẫn sẽ tồn tại trên lịch tuần.
                Nếu cần hủy các buổi đó, vui lòng hủy trực tiếp trong tab{' '}
                <span className="font-semibold">Lịch học theo tuần</span>.
              </p>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingRule(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Quay lại
              </button>
              <button
                type="button"
                disabled={deleteRule.isPending}
                onClick={() => void handleConfirmDeleteRule()}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-rose-700 disabled:opacity-60"
              >
                {deleteRule.isPending ? 'Đang xóa...' : 'Xác nhận xóa quy tắc'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
