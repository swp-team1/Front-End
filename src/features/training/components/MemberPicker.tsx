import { useId, useState, type KeyboardEvent, type Ref } from 'react';
import { ChevronDown, RefreshCw, TriangleAlert } from 'lucide-react';
import { cn } from '@/shared/utils/cn';
import { serverMessage } from '@/shared/utils/serverMessage';
import { Button } from '@/shared/components/Button';
import { useTrainingMembers } from '@/features/training/hooks/useTraining';
import { normalize } from '@/features/training/library/exerciseLibrary';
import { TRAINING_ERRORS } from '@/features/training/trainingRules';
import type { TrainingMember } from '@/features/training/types';

const labelOf = (member: TrainingMember) => `${member.fullName} (#${member.id})`;

/** Tìm trên đúng chuỗi đang hiện, nên gõ "ha", "Hà", "6" hay "#6" đều ra Phạm Thu Hà (#6). */
function searchMembers(members: TrainingMember[], keyword: string) {
  const words = normalize(keyword).split(' ');
  return members.filter((member) => {
    const text = normalize(labelOf(member));
    return words.every((word) => text.includes(word));
  });
}

interface MemberPickerProps {
  id: string;
  /** null: mọi hội viên đang hoạt động. Có mã lớp: chỉ hội viên đã đặt buổi của lớp đó. */
  sportClassId: number | null;
  /** Mã hội viên đang chọn, '' khi chưa chọn. Giữ dạng chuỗi như các ô khác của form. */
  value: string;
  onChange: (memberId: string) => void;
  error?: string;
  /** Để React Hook Form đưa con trỏ về ô này khi chưa chọn ai. */
  inputRef?: Ref<HTMLInputElement>;
}

/**
 * Ô chọn hội viên có tìm kiếm, dùng chung cho form giáo án, giao bài và nhận xét.
 * Form chỉ nhận mã khi Coach chọn một người trong danh sách, không nhận chữ gõ dở.
 */
export function MemberPicker({
  id,
  sportClassId,
  value,
  onChange,
  error,
  inputRef,
}: MemberPickerProps) {
  const members = useTrainingMembers(sportClassId);
  const [open, setOpen] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();

  const all = members.data ?? [];
  const selected = all.find((item) => String(item.id) === value);
  const shown = searchMembers(all, keyword);
  const failed = members.isError && !members.data;
  const optionId = (index: number) => `${listId}-${index}`;

  const openList = () => {
    if (open) return;
    setActive(Math.max(0, selected ? shown.indexOf(selected) : 0));
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    setKeyword('');
  };
  const choose = (memberId: number) => {
    onChange(String(memberId));
    close();
  };
  const moveTo = (index: number) => {
    setActive(index);
    document.getElementById(optionId(index))?.scrollIntoView?.({ block: 'nearest' });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) openList();
      else if (shown.length > 0) {
        const step = event.key === 'ArrowDown' ? 1 : -1;
        moveTo((active + step + shown.length) % shown.length);
      }
    } else if (event.key === 'Enter' && open) {
      event.preventDefault(); // Enter để chọn người, không gửi form
      if (shown[active]) choose(shown[active].id);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      close();
    }
  };

  let message: string | null = null;
  if (members.isPending) message = 'Đang tải danh sách hội viên…';
  else if (all.length === 0) {
    message =
      sportClassId === null
        ? 'Trung tâm chưa có hội viên nào đang hoạt động.'
        : 'Lớp này chưa có hội viên nào đặt buổi.';
  } else if (shown.length === 0) message = `Không có hội viên nào khớp “${keyword.trim()}”.`;

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        Hội viên
      </label>
      <div className="relative">
        <input
          id={id}
          ref={inputRef}
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          placeholder="Tìm theo họ tên hoặc mã"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && shown[active] ? optionId(active) : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="field field-lg w-full pr-11"
          value={keyword || (selected ? labelOf(selected) : '')}
          onClick={(event) => {
            openList();
            if (selected) event.currentTarget.select(); // gõ tên mới là thay luôn tên cũ
          }}
          onBlur={close}
          onKeyDown={onKeyDown}
          onChange={(event) => {
            // Sửa chữ là bỏ lựa chọn cũ, để không giao nhầm cho người đã chọn trước đó.
            setKeyword(event.target.value);
            onChange('');
            setActive(0);
            setOpen(true);
          }}
        />
        <ChevronDown
          className="pointer-events-none absolute top-4 right-3.5 h-5 w-5 text-muted"
          aria-hidden="true"
        />
        {open && !failed && (
          <div
            // Giữ focus ở ô nhập khi bấm hoặc kéo thanh cuộn của danh sách.
            onMouseDown={(event) => event.preventDefault()}
            className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded border border-line bg-raised py-1 shadow-lg"
          >
            {message && (
              <p role="status" className="px-3.5 py-3 text-muted">
                {message}
              </p>
            )}
            <ul id={listId} role="listbox" aria-label="Danh sách hội viên">
              {shown.map((member, index) => (
                <li
                  key={member.id}
                  id={optionId(index)}
                  role="option"
                  aria-selected={String(member.id) === value}
                  onClick={() => choose(member.id)}
                  onMouseMove={() => setActive(index)}
                  className={cn(
                    'flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3.5 py-2',
                    index === active && 'bg-brand/12',
                    String(member.id) === value && 'font-bold',
                  )}
                >
                  <span className="min-w-0 break-words">{member.fullName}</span>
                  <span className="shrink-0 text-muted tabular-nums">#{member.id}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 flex items-center gap-1.5 text-sm text-danger">
          <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
      {failed && (
        <div role="alert" className="mt-2 flex flex-wrap items-center gap-3 text-sm text-danger">
          {serverMessage(members.error, TRAINING_ERRORS, 'Không tải được danh sách hội viên.')}
          <Button
            variant="secondary"
            size="sm"
            disabled={members.isFetching}
            onClick={() => void members.refetch()}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Thử lại
          </Button>
        </div>
      )}
    </div>
  );
}
