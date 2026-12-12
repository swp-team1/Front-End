import { useState, type ComponentProps } from 'react';
import { Eye, EyeOff, TriangleAlert } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

interface TextFieldProps extends ComponentProps<'input'> {
  id: string;
  label: string;
  error?: string;
  /** Tên dùng trong nút ẩn/hiện mật khẩu, ví dụ "mật khẩu mới". */
  passwordName?: string;
}

/** Ô nhập có nhãn phía trên, lỗi hiện ngay bên dưới. type="password" có thêm nút ẩn/hiện. */
export function TextField({
  id,
  label,
  error,
  type = 'text',
  passwordName = 'mật khẩu',
  className,
  ...inputProps
}: TextFieldProps) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';
  const errorId = `${id}-error`;
  const ToggleIcon = visible ? EyeOff : Eye;

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={isPassword && visible ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn('field field-lg w-full', isPassword && 'pr-13', className)}
          {...inputProps}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={`${visible ? 'Ẩn' : 'Hiện'} ${passwordName}`}
            className="icon-btn absolute top-1 right-1"
          >
            <ToggleIcon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>
      {error && (
        <p id={errorId} className="mt-1.5 flex items-center gap-1.5 text-sm text-danger">
          <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}
