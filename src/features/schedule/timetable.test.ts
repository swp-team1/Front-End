import { describe, expect, it } from 'vitest';
import { buildAxis, columnTrack, layoutLanes } from '@/features/schedule/timetable';

const session = (startTime: string, endTime: string) => ({ startTime, endTime });

describe('trục giờ của lịch tuần', () => {
  it('chỉ kéo dài trong khoảng có buổi học và gộp các giờ trống thành một dải mỏng', () => {
    const axis = buildAxis([session('07:00:00', '08:00:00'), session('18:00:00', '19:00:00')]);

    expect(axis.rows).toEqual([
      { fromHour: 7, toHour: 8, top: 0, height: 80, busy: true },
      { fromHour: 8, toHour: 18, top: 80, height: 28, busy: false },
      { fromHour: 18, toHour: 19, top: 108, height: 80, busy: true },
    ]);
    expect(axis.height).toBe(188);
    expect(axis.position(7 * 60 + 30)).toBe(40);
    expect(axis.position(18 * 60)).toBe(108);
    expect(axis.position(19 * 60)).toBe(188);
  });

  it('không lỗi khi tuần không có buổi nào', () => {
    const axis = buildAxis([]);
    expect(axis.rows).toEqual([]);
    expect(axis.position(600)).toBe(0);
  });
});

describe('xếp buổi trùng giờ', () => {
  it('đặt buổi trùng giờ vào làn riêng, buổi nối tiếp dùng lại làn cũ', () => {
    const lanes = layoutLanes([
      session('09:00:00', '10:00:00'),
      session('09:30:00', '10:30:00'),
      session('10:00:00', '11:00:00'),
      session('18:00:00', '19:00:00'),
    ]);

    expect(lanes.map(({ lane, laneCount }) => [lane, laneCount])).toEqual([
      [0, 2],
      [1, 2],
      [0, 2],
      [0, 1],
    ]);
  });

  it('ngày càng nhiều buổi trùng giờ thì cột càng rộng', () => {
    expect(columnTrack(0)).toBe('minmax(83px, 1fr)');
    expect(columnTrack(3)).toBe('minmax(192px, 2.4fr)');
  });
});
