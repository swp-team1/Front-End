import { useState, type FormEvent } from 'react';
import { Search } from 'lucide-react';
import { PtBookingStatus, UserRole } from '@/shared/constants/enums';
import { serverMessage } from '@/shared/utils/serverMessage';
import { addDaysToDateKey } from '@/shared/utils/week';
import { Button } from '@/shared/components/Button';
import { Notice } from '@/shared/components/Notice';
import { Panel } from '@/shared/components/Panel';
import { EmptyState, ErrorState, LoadingRows } from '@/shared/components/StateBlock';
import { Tabs } from '@/shared/components/Tabs';
import { AvailabilityWeek } from '@/features/pt/components/AvailabilityWeek';
import { BookPtForm } from '@/features/pt/components/BookPtForm';
import { PtBookingList } from '@/features/pt/components/PtBookingList';
import { usePtBookings, usePtSubscriptions, usePtUserSearch } from '@/features/pt/hooks/usePt';
import { PT_ERRORS, PT_STATUS, usablePtSubscriptions } from '@/features/pt/ptRules';
import type { PtBookingFilters, PtUserOption } from '@/features/pt/types';

type StaffTab = 'bookings' | 'book' | 'availability';

/** Lễ tân và quản lý: xem lịch hẹn toàn trung tâm, đặt hộ. Quản lý thêm phần lịch rảnh của HLV. */
export function StaffPt({
  role,
  userId,
  todayKey,
}: {
  role: UserRole;
  userId: number;
  todayKey: string;
}) {
  const isManager = role === UserRole.MANAGER;
  const [tab, setTab] = useState<StaffTab>('bookings');
  const tabs = [
    { id: 'bookings', label: 'Lịch hẹn' },
    { id: 'book', label: 'Đặt hộ hội viên' },
    ...(isManager ? [{ id: 'availability', label: 'Lịch rảnh HLV' } as const] : []),
  ] as const;

  return (
    <div className="space-y-4">
      <Tabs ariaLabel="Mục PT" items={tabs} value={tab} onChange={setTab} />
      {tab === 'bookings' && <BookingsTab role={role} userId={userId} todayKey={todayKey} />}
      {tab === 'book' && <BookForMember role={role} todayKey={todayKey} />}
      {tab === 'availability' && isManager && (
        <CoachAvailability userId={userId} todayKey={todayKey} />
      )}
    </div>
  );
}

function CoachSelect({
  id,
  value,
  onChange,
  allLabel,
}: {
  id: string;
  value: number | undefined;
  onChange: (id: number | undefined) => void;
  allLabel: string;
}) {
  const coaches = usePtUserSearch(UserRole.COACH, '');
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        Huấn luyện viên
      </label>
      <select
        id={id}
        className="field w-full"
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value ? Number(event.target.value) : undefined)}
      >
        <option value="">{coaches.isPending ? 'Đang tải…' : allLabel}</option>
        {coaches.data?.map((coach) => (
          <option key={coach.id} value={coach.id}>
            {coach.fullName}
          </option>
        ))}
      </select>
      {coaches.isError && (
        <ErrorState
          message="Không tải được danh sách HLV."
          onRetry={() => void coaches.refetch()}
        />
      )}
    </div>
  );
}

function BookingsTab({
  role,
  userId,
  todayKey,
}: {
  role: UserRole;
  userId: number;
  todayKey: string;
}) {
  const [filters, setFilters] = useState<PtBookingFilters>({
    fromDate: addDaysToDateKey(todayKey, -7),
    toDate: addDaysToDateKey(todayKey, 30),
  });
  const bookings = usePtBookings(role, userId, filters);
  const set = (patch: Partial<PtBookingFilters>) =>
    setFilters((current) => ({ ...current, ...patch }));

  return (
    <Panel title="Lịch hẹn PT toàn trung tâm">
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="pt-from" className="mb-1.5 block font-semibold">
            Từ ngày
          </label>
          <input
            id="pt-from"
            type="date"
            className="field w-full"
            value={filters.fromDate ?? ''}
            onChange={(e) => set({ fromDate: e.target.value || undefined })}
          />
        </div>
        <div>
          <label htmlFor="pt-to" className="mb-1.5 block font-semibold">
            Đến ngày
          </label>
          <input
            id="pt-to"
            type="date"
            className="field w-full"
            value={filters.toDate ?? ''}
            onChange={(e) => set({ toDate: e.target.value || undefined })}
          />
        </div>
        <CoachSelect
          id="pt-filter-coach"
          value={filters.coachId}
          onChange={(coachId) => set({ coachId })}
          allLabel="Tất cả HLV"
        />
        <div>
          <label htmlFor="pt-status" className="mb-1.5 block font-semibold">
            Trạng thái
          </label>
          <select
            id="pt-status"
            className="field w-full"
            value={filters.status ?? ''}
            onChange={(e) =>
              set({ status: (e.target.value || undefined) as PtBookingStatus | undefined })
            }
          >
            <option value="">Tất cả</option>
            {Object.values(PtBookingStatus).map((status) => (
              <option key={status} value={status}>
                {PT_STATUS[status].label}
              </option>
            ))}
          </select>
        </div>
      </div>
      {filters.fromDate && filters.toDate && filters.fromDate > filters.toDate ? (
        <p role="alert">Ngày kết thúc không được trước ngày bắt đầu.</p>
      ) : bookings.isPending ? (
        <LoadingRows rows={4} label="Đang tải lịch hẹn…" />
      ) : bookings.isError ? (
        <ErrorState
          message={serverMessage(bookings.error, PT_ERRORS, 'Không tải được lịch hẹn.')}
          onRetry={() => void bookings.refetch()}
        />
      ) : (
        <PtBookingList
          role={role}
          bookings={bookings.data}
          emptyTitle="Không có lịch hẹn khớp bộ lọc"
        />
      )}
    </Panel>
  );
}

function BookForMember({ role, todayKey }: { role: UserRole; todayKey: string }) {
  const [input, setInput] = useState('');
  const [keyword, setKeyword] = useState<string | null>(null);
  const [member, setMember] = useState<PtUserOption | null>(null);
  const results = usePtUserSearch(UserRole.MEMBER, keyword ?? '', keyword !== null);
  const subscriptions = usePtSubscriptions(member?.id ?? null, false);
  const [receipt, setReceipt] = useState<string | null>(null);
  const usable = usablePtSubscriptions(subscriptions.data ?? [], todayKey);

  const search = (event: FormEvent) => {
    event.preventDefault();
    setReceipt(null);
    setMember(null);
    setKeyword(input.trim());
  };

  return (
    <Panel title="Đặt PT hộ hội viên">
      <form onSubmit={search} className="mb-4 flex flex-wrap items-end gap-2" role="search">
        <div className="min-w-60 flex-1">
          <label htmlFor="pt-member-search" className="mb-1.5 block font-semibold">
            Tìm hội viên
          </label>
          <input
            id="pt-member-search"
            className="field field-lg w-full"
            placeholder="Tên, email hoặc số điện thoại"
            value={input}
            onChange={(event) => setInput(event.target.value)}
          />
        </div>
        <Button type="submit">
          <Search className="h-4 w-4" aria-hidden="true" />
          Tìm
        </Button>
      </form>

      {!member &&
        keyword !== null &&
        (results.isPending ? (
          <LoadingRows rows={3} label="Đang tìm hội viên…" />
        ) : results.isError ? (
          <ErrorState message="Không tìm được hội viên." onRetry={() => void results.refetch()} />
        ) : results.data.length === 0 ? (
          <EmptyState icon={Search} title="Không thấy hội viên nào khớp" />
        ) : (
          <ul aria-label="Kết quả tìm hội viên">
            {results.data.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2.5 first:border-0"
              >
                <div className="min-w-0">
                  <p className="font-semibold">{item.fullName}</p>
                  <p className="text-sm text-muted">{item.phone ?? item.email}</p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setReceipt(null);
                    setMember(item);
                  }}
                >
                  Chọn
                </Button>
              </li>
            ))}
          </ul>
        ))}

      {member && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-raised px-3 py-2">
            <p>
              Đặt cho <b>{member.fullName}</b>
              <span className="text-muted"> · {member.phone ?? member.email}</span>
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setMember(null);
                setReceipt(null);
              }}
            >
              Đổi hội viên
            </Button>
          </div>
          {receipt && (
            <Notice tone="success" onClose={() => setReceipt(null)}>
              {receipt}
            </Notice>
          )}
          {subscriptions.isPending ? (
            <LoadingRows rows={3} label="Đang tải gói của hội viên…" />
          ) : subscriptions.isError ? (
            <ErrorState
              message={serverMessage(
                subscriptions.error,
                PT_ERRORS,
                'Không tải được gói của hội viên.',
              )}
              onRetry={() => void subscriptions.refetch()}
            />
          ) : usable.length === 0 ? (
            <EmptyState icon={Search} title="Hội viên chưa có gói PT còn buổi">
              <p>Bán gói PT ở trang Gói tập, thu tiền xong mới đặt được.</p>
            </EmptyState>
          ) : (
            <BookPtForm
              onBooked={setReceipt}
              key={member.id}
              role={role}
              memberId={member.id}
              memberName={member.fullName}
              subscriptions={usable}
              todayKey={todayKey}
            />
          )}
        </div>
      )}
    </Panel>
  );
}

function CoachAvailability({ userId, todayKey }: { userId: number; todayKey: string }) {
  const [coachId, setCoachId] = useState<number | undefined>(undefined);
  const bookings = usePtBookings(UserRole.MANAGER, userId, { coachId });
  return (
    <Panel title="Lịch rảnh của HLV">
      <div className="mb-4 max-w-sm">
        <CoachSelect
          id="pt-availability-coach"
          value={coachId}
          onChange={setCoachId}
          allLabel="Chọn HLV"
        />
      </div>
      {coachId === undefined ? (
        <p className="text-muted">Chọn HLV để xem và sửa lịch rảnh.</p>
      ) : bookings.isPending ? (
        <LoadingRows rows={3} label="Đang tải lịch hẹn…" />
      ) : bookings.isError ? (
        <ErrorState
          message="Không tải được lịch hẹn của HLV."
          onRetry={() => void bookings.refetch()}
        />
      ) : (
        <AvailabilityWeek
          key={coachId}
          coachId={coachId}
          todayKey={todayKey}
          bookings={bookings.data ?? []}
        />
      )}
    </Panel>
  );
}
