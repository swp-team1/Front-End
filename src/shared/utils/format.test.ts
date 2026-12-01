import { describe, expect, it } from 'vitest';
import {
  formatCurrencyVND,
  formatDateTimeVN,
  formatDateVN,
  formatLocalDate,
  formatLocalTime,
} from '@/shared/utils/format';

describe('format utils', () => {
  it('formats VND currency without decimals', () => {
    const formatted = formatCurrencyVND(1500000);
    expect(formatted).toContain('1.500.000');
  });

  it('converts UTC ISO string to Asia/Ho_Chi_Minh date and time', () => {
    // 2026-10-01T00:30:00Z -> 07:30 01/10/2026 in UTC+7
    expect(formatDateVN('2026-10-01T00:30:00Z')).toBe('01/10/2026');
    expect(formatDateTimeVN('2026-10-01T00:30:00Z')).toContain('07:30');
  });

  it('formats timezone-less DATE and TIME columns without timezone shift', () => {
    expect(formatLocalDate('2026-10-01')).toBe('01/10/2026');
    expect(formatLocalTime('07:30:00')).toBe('07:30');
    expect(formatLocalTime('18:45')).toBe('18:45');
  });
});
