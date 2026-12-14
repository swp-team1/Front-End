import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { UserRole } from '@/shared/constants/enums';
import { resetClassesMockStore } from '@/mocks/classesMock';
import { ClassesPage } from '@/features/classes/pages/ClassesPage';
import type { ClassesViewer } from '@/features/classes/types';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true');
});

function renderClassesPage(viewer: ClassesViewer) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ClassesPage viewer={viewer} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const MANAGER_VIEWER: ClassesViewer = {
  id: 1,
  fullName: 'Nguyễn Quản Lý',
  role: UserRole.MANAGER,
};

const MEMBER_VIEWER: ClassesViewer = {
  id: 4,
  fullName: 'Trần Học Viên',
  role: UserRole.MEMBER,
};

describe('ClassesPage', () => {
  beforeEach(() => {
    resetClassesMockStore();
  });

  it('allows MANAGER to create a new sport class in the Classes tab', async () => {
    renderClassesPage(MANAGER_VIEWER);

    expect(await screen.findByText('Hatha Yoga Cơ Bản')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Thêm lớp học/i }));
    const dialog = await screen.findByRole('dialog');

    fireEvent.change(within(dialog).getByLabelText(/Tên lớp học/i), {
      target: { value: 'Yoga Trị Liệu Cột Sống' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Sĩ số tối đa/i), {
      target: { value: '18' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Tạo lớp học/i }));

    expect(await screen.findByText('Yoga Trị Liệu Cột Sống')).toBeInTheDocument();
    expect(screen.getByText(/Đã tạo lớp học mới "Yoga Trị Liệu Cột Sống"/i)).toBeInTheDocument();
  });

  it('prevents MANAGER from reducing maxCapacity below booked count of upcoming sessions', async () => {
    renderClassesPage(MANAGER_VIEWER);

    expect(await screen.findByText('Hatha Yoga Cơ Bản')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Chỉnh sửa lớp học Hatha Yoga Cơ Bản/i }));

    const dialog = await screen.findByRole('dialog');
    // Chờ load thông tin 6 học viên đã đặt ở buổi tương lai
    expect(await within(dialog).findByRole('note')).toHaveTextContent(/6 học viên đã đặt chỗ/i);

    fireEvent.change(within(dialog).getByLabelText(/Sĩ số tối đa/i), {
      target: { value: '2' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Lưu thay đổi/i }));

    expect(
      await within(dialog).findByText(/Sĩ số tối đa không được thấp hơn 6/i),
    ).toBeInTheDocument();

    // Lưu hợp lệ với sức chứa >= 6
    fireEvent.change(within(dialog).getByLabelText(/Sĩ số tối đa/i), {
      target: { value: '15' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Lưu thay đổi/i }));

    expect(await screen.findByText(/Đã cập nhật lớp học "Hatha Yoga Cơ Bản"/i)).toBeInTheDocument();
  });

  it('allows MANAGER to switch to Disciplines tab, create a discipline, and surfaces 409 duplicates', async () => {
    renderClassesPage(MANAGER_VIEWER);

    fireEvent.click(screen.getByRole('tab', { name: /Bộ môn/i }));
    expect(await screen.findByText('Yoga & Pilates')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Thêm bộ môn/i }));
    const dialog = await screen.findByRole('dialog');

    // Duplicate name should trigger 409 field error on name
    fireEvent.change(within(dialog).getByLabelText(/Tên bộ môn/i), {
      target: { value: 'Yoga & Pilates' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Tạo bộ môn/i }));

    expect(await within(dialog).findByText(/Tên bộ môn đã tồn tại/i)).toBeInTheDocument();

    // Unique name succeeds
    fireEvent.change(within(dialog).getByLabelText(/Tên bộ môn/i), {
      target: { value: 'Pickleball' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Tạo bộ môn/i }));

    expect(await screen.findByText('Pickleball')).toBeInTheDocument();
  });

  it('allows MANAGER to create and soft-delete a room in the Rooms tab', async () => {
    renderClassesPage(MANAGER_VIEWER);

    fireEvent.click(screen.getByRole('tab', { name: /Phòng tập & Sân/i }));
    expect(await screen.findByText('Studio A — Tầng 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Thêm phòng tập/i }));
    const createDialog = await screen.findByRole('dialog');
    fireEvent.change(within(createDialog).getByLabelText(/Tên phòng tập/i), {
      target: { value: 'Sân Pickleball 01' },
    });
    fireEvent.change(within(createDialog).getByLabelText(/Sức chứa tối đa/i), {
      target: { value: '8' },
    });
    fireEvent.click(within(createDialog).getByRole('button', { name: /Tạo phòng tập/i }));

    expect(await screen.findByText('Sân Pickleball 01')).toBeInTheDocument();

    // Soft delete newly created room
    fireEvent.click(screen.getByRole('button', { name: /Xóa phòng tập Sân Pickleball 01/i }));
    const deleteDialog = await screen.findByRole('dialog');
    fireEvent.click(within(deleteDialog).getByRole('button', { name: /Xác nhận xóa/i }));

    await waitFor(() => {
      expect(screen.queryByText('Sân Pickleball 01')).not.toBeInTheDocument();
    });
  });

  it('prevents MANAGER from reducing room capacity below booked count of upcoming sessions', async () => {
    renderClassesPage(MANAGER_VIEWER);

    fireEvent.click(screen.getByRole('tab', { name: /Phòng tập & Sân/i }));
    expect(await screen.findByText('Studio A — Tầng 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Chỉnh sửa phòng tập Studio A — Tầng 2/i }));
    const dialog = await screen.findByRole('dialog');
    // Studio A có buổi #9101 với 6 học viên đã đặt
    expect(await within(dialog).findByRole('note')).toHaveTextContent(/6 học viên đã đặt chỗ/i);

    fireEvent.change(within(dialog).getByLabelText(/Sức chứa tối đa/i), {
      target: { value: '4' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Lưu thay đổi/i }));

    expect(
      await within(dialog).findByText(/Sức chứa phòng không được thấp hơn 6/i),
    ).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText(/Sức chứa tối đa/i), {
      target: { value: '12' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Lưu thay đổi/i }));
    expect(
      await within(dialog).findByText(/Sức chứa phòng không được thấp hơn 20/i),
    ).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText(/Sức chứa tối đa/i), {
      target: { value: '20' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Lưu thay đổi/i }));

    expect(
      await screen.findByText(/Đã cập nhật phòng tập "Studio A — Tầng 2"/i),
    ).toBeInTheDocument();
  });

  it('renders a read-only active catalog for MEMBER with no CRUD actions', async () => {
    renderClassesPage(MEMBER_VIEWER);

    expect(await screen.findByText('Hatha Yoga Cơ Bản')).toBeInTheDocument();
    // Inactive seed class must be hidden for MEMBER
    expect(screen.queryByText('Cầu Lông Thi Đấu Cuối Tuần')).not.toBeInTheDocument();
    // No Manager CRUD buttons
    expect(screen.queryByRole('button', { name: /Thêm lớp học/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Chỉnh sửa lớp học/i })).not.toBeInTheDocument();

    // Switch to Rooms tab: inactive maintenance room hidden, no CRUD buttons
    fireEvent.click(screen.getByRole('tab', { name: /Phòng tập & Sân/i }));
    expect(await screen.findByText('Studio A — Tầng 2')).toBeInTheDocument();
    expect(screen.queryByText('Sân Cầu lông 03 — Khu C')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Thêm phòng tập/i })).not.toBeInTheDocument();
  });
});
