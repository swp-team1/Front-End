import { AttendanceStatus, BookingStatus, ClassSessionStatus } from '@/shared/constants/enums';
import { ApiClientError, type ApiResponse } from '@/shared/types/api';
import { toDateKeyVN } from '@/shared/utils/format';
import { addDaysToDateKey } from '@/shared/utils/week';
import { canCheckIn } from '@/features/attendance/attendanceRules';
import type {
  AttendanceBooking,
  AttendanceRecord,
  AttendanceSession,
  MarkAttendanceRequest,
  SessionStudent,
} from '@/features/attendance/types';

const SLOTS = [
  { name: 'Functional Strength', room: 'Phòng tạ tầng 1', start: '07:00:00', end: '08:00:00' },
  { name: 'Yoga phục hồi', room: 'Studio A', start: '18:00:00', end: '19:00:00' },
];
/** Coach demo (id 2) dạy buổi sáng, buổi tối do người khác dạy. */
const COACHES = [
  { id: 2, name: 'Trần Hoàng Huấn' },
  { id: 4, name: 'Trần Lan Anh' },
];
const MEMBERS = [
  { id: 4, name: 'Phạm Văn Học Viên', phone: '0901000004', fitnessGoal: 'Tăng sức bền và giảm mỡ' },
  {
    id: 101,
    name: 'Nguyễn Thảo Linh',
    phone: '0901000101',
    fitnessGoal: 'Cải thiện độ dẻo dai cột sống',
  },
  { id: 102, name: 'Trần Minh Khang', phone: null, fitnessGoal: 'Tăng cơ toàn thân' },
  { id: 104, name: 'Phạm Quốc Bảo', phone: '0901000104', fitnessGoal: null },
];
type MockMember = (typeof MEMBERS)[number];

let nextId = 1;
let records: AttendanceRecord[] = [];

// id buổi học = ngày (yyyymmdd) + số thứ tự, nên suy ngược được ngày từ id.
function makeSession(dateKey: string, slot: number): AttendanceSession {
  const { name, room, start, end } = SLOTS[slot];
  return {
    id: Number(dateKey.replaceAll('-', '')) * 10 + slot,
    sportClassName: name,
    coachName: COACHES[slot].name,
    substituteCoachName: null,
    roomName: room,
    sessionDate: dateKey,
    startTime: start,
    endTime: end,
    capacity: 12,
    currentBookings: MEMBERS.length,
    status: dateKey < toDateKeyVN() ? ClassSessionStatus.COMPLETED : ClassSessionStatus.SCHEDULED,
  };
}

function findSession(id: number): AttendanceSession {
  const [match, year, month, day, slot] = /^(\d{4})(\d\d)(\d\d)([01])$/.exec(String(id)) ?? [];
  if (!match) throw new ApiClientError(404, 'Class session not found');
  return makeSession(`${year}-${month}-${day}`, Number(slot));
}

const success = <T>(data: T): ApiResponse<T> => ({ code: 200, message: 'Success', data });
const wait = () => new Promise((resolve) => setTimeout(resolve, 120));

function addRecord(
  session: AttendanceSession,
  member: MockMember,
  checkedAt: string,
  status: AttendanceStatus = AttendanceStatus.PRESENT,
) {
  const record: AttendanceRecord = {
    id: nextId++,
    classSessionId: session.id,
    sessionDate: session.sessionDate,
    startTime: session.startTime,
    memberId: member.id,
    memberName: member.name,
    status,
    checkedAt,
  };
  records = [record, ...records];
  return record;
}

/** Vài tuần lịch sử cho trang của học viên. Buổi cách đây 9 ngày cố ý để chưa ai ghi nhận. */
const PAST_DAYS = [2, 4, 9, 11, 16, 18, 23, 30, 32, 37, 44];
const UNRECORDED_DAY = 9;
const pastSession = (daysAgo: number) =>
  makeSession(addDaysToDateKey(toDateKeyVN(), -daysAgo), daysAgo % 2);

export function resetAttendanceMock() {
  nextId = 1;
  records = [];
  for (const daysAgo of PAST_DAYS) {
    if (daysAgo === UNRECORDED_DAY) continue;
    const session = pastSession(daysAgo);
    addRecord(
      session,
      MEMBERS[0],
      new Date(`${session.sessionDate}T${session.startTime}+07:00`).toISOString(),
    );
  }
}
resetAttendanceMock();

export async function mockAttendanceSessions(dateKey: string, coachId?: number) {
  await wait();
  return success(
    SLOTS.map((_, slot) => makeSession(dateKey, slot)).filter(
      (_, slot) => coachId === undefined || COACHES[slot].id === coachId,
    ),
  );
}

const bookingOf = (session: AttendanceSession, member: MockMember): AttendanceBooking => ({
  id: session.id * 1000 + member.id,
  classSessionId: session.id,
  className: session.sportClassName,
  sessionDate: session.sessionDate,
  startTime: session.startTime,
  endTime: session.endTime,
  memberId: member.id,
  memberName: member.name,
  status: BookingStatus.CONFIRMED,
});

/** Giống SessionRosterService: mỗi chỗ CONFIRMED một dòng, ghép kết quả điểm danh, xếp theo tên. */
export async function mockSessionStudents(sessionId: number) {
  await wait();
  const session = findSession(sessionId);
  const rows: SessionStudent[] = MEMBERS.map((member) => {
    const record = records.find(
      (item) => item.classSessionId === session.id && item.memberId === member.id,
    );
    return {
      bookingId: session.id * 1000 + member.id,
      memberId: member.id,
      memberName: member.name,
      memberEmail: `hocvien${member.id}@example.com`,
      memberPhone: member.phone,
      fitnessGoal: member.fitnessGoal,
      bookingStatus: BookingStatus.CONFIRMED,
      bookedAt: new Date(`${session.sessionDate}T00:00:00+07:00`).toISOString(),
      attendanceStatus: record?.status ?? null,
      checkedAt: record?.checkedAt ?? null,
    };
  });
  return success(rows.sort((a, b) => a.memberName.localeCompare(b.memberName, 'vi')));
}

/** Cùng điều kiện và câu lỗi với AttendanceService.markAttendanceLocked của BE. */
export async function mockMarkAttendance({
  classSessionId,
  memberId,
  status,
}: MarkAttendanceRequest) {
  await wait();
  const session = findSession(classSessionId);
  if (!canCheckIn(session, toDateKeyVN())) {
    throw new ApiClientError(409, 'Check-in is only available on a scheduled session date');
  }
  const member = MEMBERS.find((item) => item.id === memberId);
  if (!member) throw new ApiClientError(409, 'Member has no confirmed booking for this session');
  if (
    records.some((item) => item.classSessionId === classSessionId && item.memberId === memberId)
  ) {
    throw new ApiClientError(409, 'Attendance has already been recorded');
  }
  return success(addRecord(session, member, new Date().toISOString(), status));
}

export async function mockMyAttendance(memberId: number) {
  await wait();
  return success(records.filter((item) => item.memberId === memberId));
}

export async function mockMyAttendanceBookings(memberId: number) {
  const member = MEMBERS.find((item) => item.id === memberId);
  return success(member ? PAST_DAYS.map((daysAgo) => bookingOf(pastSession(daysAgo), member)) : []);
}
