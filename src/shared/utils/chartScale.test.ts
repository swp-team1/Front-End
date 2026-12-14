import { expect, it } from 'vitest';
import { chartTicks, shortMoney, shortPeriod } from '@/shared/utils/chartScale';

it('chia trục doanh thu thành các mốc tròn và luôn phủ hết giá trị lớn nhất', () => {
  expect(chartTicks(0)).toEqual([0]);
  expect(chartTicks(12_400_000)).toEqual([0, 5_000_000, 10_000_000, 15_000_000]);
  expect(chartTicks(1_950_000)).toEqual([0, 1_000_000, 2_000_000]);
});

it('rút gọn tiền và nhãn ngày', () => {
  expect(shortMoney(12_400_000)).toBe('12,4 tr');
  expect(shortMoney(350_000)).toBe('350 k');
  expect(shortPeriod('2026-12-05')).toBe('05/12');
  expect(shortPeriod('T2')).toBe('T2');
});
