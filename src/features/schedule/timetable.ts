import type { ClassSession } from '@/features/schedule/types';

/** Chiều cao một giờ có buổi học và một dải giờ trống trên lịch tuần (px). */
const BUSY_HOUR_PX = 80;
const FOLDED_PX = 28;

type TimeRange = Pick<ClassSession, 'startTime' | 'endTime'>;

/** "07:30:00" → 450 phút. */
export function toMinutes(time: string): number {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

export interface AxisRow {
  fromHour: number;
  toHour: number;
  top: number;
  height: number;
  /** false: cả tuần không có buổi nào trong khoảng này nên dải được gập mỏng. */
  busy: boolean;
}

export interface TimeAxis {
  rows: AxisRow[];
  height: number;
  /** Đổi số phút trong ngày thành tọa độ dọc (px). */
  position: (minutes: number) => number;
}

/** Trục giờ lấy từ dữ liệu: bắt đầu ở buổi sớm nhất, kết thúc ở buổi muộn nhất, gập các giờ trống. */
export function buildAxis(sessions: readonly TimeRange[]): TimeAxis {
  const rows: AxisRow[] = [];
  let height = 0;

  if (sessions.length > 0) {
    const firstHour = Math.floor(Math.min(...sessions.map((s) => toMinutes(s.startTime))) / 60);
    const lastHour = Math.ceil(Math.max(...sessions.map((s) => toMinutes(s.endTime))) / 60);

    for (let hour = firstHour; hour < lastHour; hour += 1) {
      const busy = sessions.some(
        (s) => toMinutes(s.startTime) < (hour + 1) * 60 && toMinutes(s.endTime) > hour * 60,
      );
      const previous = rows.at(-1);
      if (!busy && previous && !previous.busy) {
        previous.toHour = hour + 1; // Các giờ trống liền nhau gộp thành một dải.
        continue;
      }
      const rowHeight = busy ? BUSY_HOUR_PX : FOLDED_PX;
      rows.push({ fromHour: hour, toHour: hour + 1, top: height, height: rowHeight, busy });
      height += rowHeight;
    }
  }

  return {
    rows,
    height,
    position: (minutes) => {
      const row = rows.find((r) => minutes < r.toHour * 60) ?? rows.at(-1);
      if (!row) return 0;
      const ratio = (minutes - row.fromHour * 60) / ((row.toHour - row.fromHour) * 60);
      return row.top + ratio * row.height;
    },
  };
}

export interface LaneItem<T> {
  session: T;
  /** Làn (cột con) của buổi học và tổng số làn của cụm trùng giờ. */
  lane: number;
  laneCount: number;
}

/** Buổi trùng giờ trong cùng một ngày được xếp cạnh nhau, không che mất buổi nào. */
export function layoutLanes<T extends TimeRange>(sessions: readonly T[]): LaneItem<T>[] {
  const result: LaneItem<T>[] = [];
  let cluster: T[] = [];
  let clusterEnd = -1;

  const closeCluster = () => {
    const laneEnds: number[] = [];
    const placed = cluster.map((session) => {
      const start = toMinutes(session.startTime);
      const freeLane = laneEnds.findIndex((end) => end <= start);
      const lane = freeLane === -1 ? laneEnds.length : freeLane;
      laneEnds[lane] = toMinutes(session.endTime);
      return { session, lane };
    });
    result.push(...placed.map((item) => ({ ...item, laneCount: laneEnds.length })));
  };

  const sorted = [...sessions].sort((a, b) => a.startTime.localeCompare(b.startTime));
  for (const session of sorted) {
    if (cluster.length > 0 && toMinutes(session.startTime) >= clusterEnd) {
      closeCluster();
      cluster = [];
      clusterEnd = -1;
    }
    cluster.push(session);
    clusterEnd = Math.max(clusterEnd, toMinutes(session.endTime));
  }
  if (cluster.length > 0) closeCluster();

  return result;
}

/** Độ rộng cột ngày theo số buổi trùng giờ nhiều nhất trong ngày. */
export function columnTrack(laneCount: number): string {
  if (laneCount <= 1) return 'minmax(83px, 1fr)';
  return `minmax(${laneCount * 64}px, ${Number((laneCount * 0.8).toFixed(1))}fr)`;
}
