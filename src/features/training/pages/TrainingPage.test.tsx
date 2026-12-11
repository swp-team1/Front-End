import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { UserRole } from '@/shared/constants/enums';
import { useAuthStore } from '@/features/auth/store/authStore';
import { resetTrainingMock } from '@/mocks/trainingMock';
import { TrainingPage } from '@/features/training/pages/TrainingPage';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true');
});

function renderAs(role: UserRole, path = '/training') {
  useAuthStore.getState().switchDemoRole(role);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <TrainingPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('TrainingPage', () => {
  beforeEach(resetTrainingMock);

  it('Coach soạn giáo án bằng Workout Builder rồi kích hoạt', async () => {
    const user = userEvent.setup({ delay: null });
    renderAs(UserRole.COACH);
    await user.click(await screen.findByRole('button', { name: 'Tạo giáo án' }));

    await user.click(screen.getByRole('button', { name: 'Tạo bản nháp' }));
    expect(await screen.findByText('Nhập mã hội viên, chỉ gồm chữ số')).toBeInTheDocument();
    expect(screen.getByText('Vui lòng nhập tên giáo án')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Mã hội viên'), '4');
    await user.type(screen.getByLabelText('Tên giáo án'), 'Giảm mỡ 2 tuần');
    await user.type(screen.getByLabelText('Tên buổi 1'), 'Toàn thân');
    await user.type(screen.getByLabelText('Tên bài tập 1 của Toàn thân'), 'Burpee');
    await user.type(screen.getByRole('textbox', { name: /^Hiệp/ }), '3');
    expect(screen.getByText('1 buổi, 1 bài, 3 hiệp')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Nhân đôi Toàn thân' }));
    expect(screen.getByText('2 buổi, 2 bài, 6 hiệp')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tạo bản nháp' }));
    expect(await screen.findByRole('heading', { name: 'Giảm mỡ 2 tuần' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Toàn thân (bản sao)' })).toBeInTheDocument();
    expect(screen.queryByText('Ghi nhận xét buổi tập')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Kích hoạt giáo án' }));
    expect(await screen.findByText('Đang áp dụng')).toBeInTheDocument();
    expect(screen.getByText('Ghi nhận xét buổi tập')).toBeInTheDocument();
  });

  it('giáo án của lớp: báo lỗi tại form khi hội viên không thuộc lớp', async () => {
    const user = userEvent.setup({ delay: null });
    renderAs(UserRole.COACH, '/training?plan=2');
    const panel = (await screen.findByText('Giao bài tập về nhà')).closest('section')!;
    await user.type(within(panel).getByLabelText('Mã hội viên'), '999');
    await user.type(within(panel).getByLabelText('Bài tập'), 'Plank');
    await user.click(within(panel).getByRole('button', { name: 'Giao bài tập' }));
    expect(await within(panel).findByText(/chưa đặt buổi nào của lớp/)).toBeInTheDocument();
    expect(within(panel).getByLabelText('Bài tập')).toHaveValue('Plank');
  });

  it('Học viên xem giáo án, làm bài tập và thấy tiến độ tăng', async () => {
    const user = userEvent.setup({ delay: null });
    renderAs(UserRole.MEMBER);
    expect(await screen.findByText('Nền tảng sức mạnh 4 tuần')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: /Back Squat/ })).toBeInTheDocument();
    expect(screen.queryByText('Giáo án tháng của lớp sáng')).not.toBeInTheDocument(); // DRAFT

    await user.click(screen.getByRole('tab', { name: /Bài tập được giao/ }));
    expect(screen.getByText('Quá hạn')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Đánh dấu đã xong Plank 3 hiệp 45 giây' }));
    await screen.findByRole('tab', { name: 'Bài tập được giao 1' });

    await user.click(screen.getByRole('tab', { name: /Tiến độ/ }));
    expect(screen.getByText('4/5')).toBeInTheDocument();
    expect(screen.getByText('Squat 45 kg, 4 hiệp 8 lần.')).toBeInTheDocument();
  });
});
