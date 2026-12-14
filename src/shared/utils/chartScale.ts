/** Mốc trục tung: bước tròn 1, 2 hoặc 5 nhân lũy thừa của 10, khoảng 3 bước. */
export function chartTicks(maxValue: number): number[] {
  if (maxValue <= 0) return [0];
  const rough = maxValue / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5].map((n) => n * power).find((n) => n >= rough) ?? 10 * power;
  const count = Math.ceil(maxValue / step);
  return Array.from({ length: count + 1 }, (_, index) => index * step);
}

/** 12400000 → "12,4 tr", 350000 → "350 k". */
export function shortMoney(value: number): string {
  const format = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
  if (value === 0) return '0';
  if (value >= 1e9) return `${format.format(value / 1e9)} tỷ`;
  return value >= 1e6 ? `${format.format(value / 1e6)} tr` : `${format.format(value / 1e3)} k`;
}

/** "2026-12-05" → "05/12". Nhãn khác định dạng ngày thì giữ nguyên. */
export function shortPeriod(period: string): string {
  const match = /^\d{4}-(\d{2})-(\d{2})$/.exec(period);
  return match ? `${match[2]}/${match[1]}` : period;
}
