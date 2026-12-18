import { useRef } from 'react';

interface Props {
  digits: string[];
  onChange: (digits: string[]) => void;
  disabled?: boolean;
}

export function OtpDigitsInput({ digits, onChange, disabled }: Props) {
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  function focus(index: number) {
    inputs.current[index]?.focus();
    inputs.current[index]?.select();
  }
  function insert(index: number, text: string) {
    const numbers = text.replace(/\D/g, '').slice(0, 6);
    if (!numbers) return;
    const start = numbers.length === 6 ? 0 : index;
    const next = [...digits];
    next.splice(start, numbers.length, ...numbers);
    onChange(next.slice(0, 6));
    focus(Math.min(5, start + numbers.length));
  }
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-2 font-semibold">Mã xác thực gồm 6 chữ số</legend>
      <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
        {digits.map((value, i) => (
          <input
            key={i}
            ref={(el) => {
              inputs.current[i] = el;
            }}
            aria-label={`Chữ số ${i + 1} trên 6`}
            className="field field-lg min-w-0 w-full px-0 text-center text-xl font-bold tabular-nums focus-visible:ring-2 focus-visible:ring-brand"
            autoFocus={i === 0}
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            inputMode="numeric"
            value={value}
            onFocus={(event) => event.target.select()}
            onPaste={(event) => {
              event.preventDefault();
              insert(i, event.clipboardData.getData('text'));
            }}
            onChange={(event) => {
              const text = event.target.value;
              if (!text) onChange(digits.map((digit, j) => (i === j ? '' : digit)));
              else insert(i, text.length === 2 && value ? text.slice(-1) : text);
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault();
                focus(i + (event.key === 'ArrowLeft' ? -1 : 1));
              } else if (event.key === 'Backspace') {
                event.preventDefault();
                const target = value ? i : Math.max(0, i - 1);
                onChange(digits.map((digit, j) => (j === target ? '' : digit)));
                focus(target);
              }
            }}
          />
        ))}
      </div>
    </fieldset>
  );
}
