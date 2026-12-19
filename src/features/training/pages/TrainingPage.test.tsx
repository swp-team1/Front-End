import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { UserRole } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import { useAuthStore } from '@/features/auth/store/authStore';
import { resetTrainingMock } from '@/mocks/trainingMock';
import { TrainingPage } from '@/features/training/pages/TrainingPage';
import { trainingApi } from '@/features/training/api/trainingApi';
import { emptyExercise, serializeWorkout } from '@/features/training/workoutText';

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
  afterEach(() => vi.restoreAllMocks());

  it('Coach soạn giáo án bằng Workout Builder rồi kích hoạt', async () => {
    const user = userEvent.setup({ delay: null });
    renderAs(UserRole.COACH);
    await user.click(await screen.findByRole('button', { name: 'Tạo giáo án' }));

    await user.click(screen.getByRole('button', { name: 'Tạo bản nháp' }));
    expect(await screen.findByText('Chọn một hội viên')).toBeInTheDocument();
    expect(screen.getByText('Vui lòng nhập tên giáo án')).toBeInTheDocument();

    await user.click(screen.getByRole('combobox', { name: 'Hội viên' }));
    await user.click(await screen.findByRole('option', { name: /Phạm Văn Học Viên/ }));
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
    // Hội viên vừa hủy buổi sau khi danh sách đã tải: BE vẫn là nơi quyết định.
    vi.spyOn(trainingApi, 'createAssignment').mockRejectedValueOnce(
      new ApiClientError(403, 'Member is not enrolled in the target sport class'),
    );
    const user = userEvent.setup({ delay: null });
    renderAs(UserRole.COACH, '/training?plan=2');
    const panel = (await screen.findByText('Giao bài tập về nhà')).closest('section')!;
    await user.click(within(panel).getByRole('combobox', { name: 'Hội viên' }));
    await user.click(await within(panel).findByRole('option', { name: /Trần Minh Khang/ }));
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

  it('Coach chọn cơ trên bản đồ, thêm bài từ thư viện, lưu rồi mở lại vẫn đủ', async () => {
    const user = userEvent.setup({ delay: null });
    renderAs(UserRole.COACH, '/training?plan=new');
    await user.click(await screen.findByRole('combobox', { name: 'Hội viên' }));
    await user.click(await screen.findByRole('option', { name: /Phạm Văn Học Viên/ }));
    await user.type(screen.getByLabelText('Tên giáo án'), 'Tay và vai');

    // Bấm thẳng vào bắp tay trên hình.
    const map = screen.getByRole('region', { name: 'Nhóm cơ trong giáo án' });
    await user.click(map.querySelector('[data-muscle="biceps"] path')!);
    const dialog = screen.getByRole('dialog', { name: 'Thư viện bài tập' });
    expect(within(dialog).getByLabelText('Nhóm cơ')).toHaveValue('biceps');
    await user.click(within(dialog).getByRole('button', { name: 'Thêm Barbell Curl vào giáo án' }));
    expect(within(dialog).getByText('Đã thêm Barbell Curl vào Buổi 1')).toBeInTheDocument();

    // Enter trong ô tìm không được gửi form giáo án bên dưới.
    await user.selectOptions(within(dialog).getByLabelText('Nhóm cơ'), '');
    await user.selectOptions(within(dialog).getByLabelText('Thêm vào'), 'Buổi mới');
    await user.type(within(dialog).getByRole('searchbox'), 'dang ta don{Enter}');
    await user.click(
      within(dialog).getByRole('button', { name: 'Thêm Lateral Raise vào giáo án' }),
    );
    await user.click(within(dialog).getByRole('button', { name: 'Xong' }));

    // Dòng trống ban đầu được thay bằng bài vừa chọn, kèm mức gợi ý sửa được.
    expect(screen.getByText('2 buổi, 2 bài, 6 hiệp')).toBeInTheDocument();
    const levelOf = (muscle: string) =>
      map.querySelector(`[data-muscle="${muscle}"]`)?.getAttribute('data-level');
    expect(levelOf('biceps')).toBe('primary');
    expect(levelOf('forearms')).toBe('secondary');
    expect(levelOf('quads')).toBe('idle');
    await user.type(screen.getByLabelText('Ghi chú của Barbell Curl'), 'hạ 3 giây | giữ vai');
    const rest = screen.getByRole('textbox', { name: 'Nghỉ của Barbell Curl' });
    await user.clear(rest);
    await user.type(rest, '45 giây');

    await user.click(screen.getByRole('button', { name: 'Tạo bản nháp' }));
    expect(await screen.findByRole('heading', { name: 'Tay và vai' })).toBeInTheDocument();
    const day = screen.getByRole('region', { name: 'Buổi 1' });
    expect(within(day).getByRole('cell', { name: '45 giây' })).toBeInTheDocument();
    expect(within(day).getByText('hạ 3 giây | giữ vai')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Sửa nội dung' }));
    expect(screen.getByLabelText('Ghi chú của Barbell Curl')).toHaveValue('hạ 3 giây | giữ vai');
    expect(screen.getByLabelText('Tên bài tập 1 của Buổi 2')).toHaveValue('Lateral Raise');
  });

  it('không lưu khi một dòng có số liệu mà chưa có tên bài', async () => {
    const user = userEvent.setup({ delay: null });
    renderAs(UserRole.COACH, '/training?plan=1');
    await user.click(await screen.findByRole('button', { name: 'Sửa nội dung' }));
    const name = screen.getByLabelText('Tên bài tập 1 của Thân dưới');
    await user.clear(name);
    await user.click(screen.getByRole('button', { name: 'Lưu giáo án' }));
    expect(await screen.findByText(/Có bài tập chưa nhập tên/)).toBeInTheDocument();

    await user.type(name, 'Bài riêng của tôi');
    expect(screen.queryByText(/Có bài tập chưa nhập tên/)).not.toBeInTheDocument();
    expect(screen.getByText(/Không có trong thư viện/)).toHaveTextContent('Bài riêng của tôi');
    await user.click(screen.getByRole('button', { name: 'Lưu giáo án' }));
    expect(await screen.findByRole('cell', { name: /Bài riêng của tôi/ })).toBeInTheDocument();
  });

  it('giữ nguyên giáo án cũ chưa đủ tên bài khi Coach chỉ sửa tiêu đề', async () => {
    const original = trainingApi.listPlans;
    const description = serializeWorkout({
      notes: '# Nội dung | cũ\nGhi chú',
      days: [{ name: 'Buổi đã lưu', exercises: [{ ...emptyExercise(), sets: '4' }] }],
    });
    vi.spyOn(trainingApi, 'listPlans').mockImplementation(async (...args) =>
      (await original(...args)).map((plan) => (plan.id === 1 ? { ...plan, description } : plan)),
    );
    const save = vi.spyOn(trainingApi, 'savePlan');
    const user = userEvent.setup({ delay: null });
    renderAs(UserRole.COACH, '/training?plan=1');
    await user.click(await screen.findByRole('button', { name: 'Sửa nội dung' }));
    const title = screen.getByLabelText('Tên giáo án');
    await user.clear(title);
    await user.type(title, 'Tiêu đề mới');
    await user.click(screen.getByRole('button', { name: 'Lưu giáo án' }));
    expect(await screen.findByRole('heading', { name: 'Tiêu đề mới' })).toBeInTheDocument();
    expect(save).toHaveBeenCalledOnce();
    expect(save.mock.calls[0][2].description).toBe(description);
  });

  it('Học viên xem cơ của giáo án và kỹ thuật từng bài', async () => {
    const user = userEvent.setup({ delay: null });
    renderAs(UserRole.MEMBER);
    const map = await screen.findByRole('region', { name: 'Nhóm cơ trong giáo án' });
    expect(within(map).getByRole('img', { name: /mặt sau.*Cơ chính: .*Xô/ })).toBeInTheDocument();
    await user.click(within(map).getByRole('button', { name: 'Đùi sau' }));
    expect(within(map).getByRole('status')).toHaveTextContent(
      'Đùi sau: Back Squat, Romanian Deadlift',
    );

    await user.click(screen.getByRole('button', { name: 'Back Squat' }));
    const dialog = screen.getByRole('dialog', { name: 'Back Squat' });
    expect(within(dialog).getByText('Nhấc gót chân.')).toBeInTheDocument();
    // Ba vai trò cơ tách riêng, số hiệp số lần ghi rõ là gợi ý, có nguồn để đối chiếu.
    const fact = (label: string) =>
      within(dialog).getByText(label, { selector: 'dt' }).nextElementSibling;
    expect(fact('Cơ hỗ trợ')).toHaveTextContent('Đùi trong');
    expect(fact('Cơ ổn định')).toHaveTextContent('Lưng dưới, Bụng, Đùi sau');
    expect(fact('Gợi ý ban đầu')).toHaveTextContent('4 hiệp × 8 lần, nghỉ 120 giây');
    expect(within(dialog).getByText(/chỉ là gợi ý để bắt đầu/)).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: /Kubo 2019/ })).toHaveAttribute(
      'href',
      'https://pubmed.ncbi.nlm.nih.gov/31230110/',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Đóng hộp thoại' }));

    await user.click(screen.getByRole('tab', { name: 'Thư viện bài tập' }));
    expect(screen.getByText(/không phải dữ liệu do trung tâm nhập/)).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Dụng cụ'), 'Xà');
    expect(screen.getByRole('status')).toHaveTextContent('3 bài tập');
    expect(screen.queryByRole('button', { name: /vào giáo án/ })).not.toBeInTheDocument();
  });
});
