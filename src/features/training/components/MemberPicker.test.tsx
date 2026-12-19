import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiClientError } from '@/shared/types/api';
import { trainingApi } from '@/features/training/api/trainingApi';
import { MemberPicker } from '@/features/training/components/MemberPicker';

const MEMBERS = [
  { id: 8, fullName: 'Đặng Ngọc Linh' },
  { id: 5, fullName: 'Lê Hoàng Nam' },
  { id: 6, fullName: 'Phạm Thu Hà' },
];

function renderPicker(sportClassId: number | null = null) {
  const onChange = vi.fn();
  const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
  function Form() {
    const [value, setValue] = useState('');
    return (
      <form onSubmit={onSubmit}>
        <MemberPicker
          id="member"
          sportClassId={sportClassId}
          value={value}
          onChange={(next) => {
            onChange(next);
            setValue(next);
          }}
        />
      </form>
    );
  }
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Form />
    </QueryClientProvider>,
  );
  return { input: screen.getByRole('combobox', { name: 'Hội viên' }), onChange, onSubmit };
}

const names = () => screen.queryAllByRole('option').map((item) => item.textContent);

describe('MemberPicker', () => {
  afterEach(() => vi.restoreAllMocks());

  it('bấm vào ô là hiện danh sách, tìm theo tên không dấu hoặc mã, chọn xong trả mã', async () => {
    const list = vi.spyOn(trainingApi, 'listMembers').mockResolvedValue(MEMBERS);
    const user = userEvent.setup({ delay: null });
    const { input, onChange } = renderPicker();
    await user.click(input);
    await waitFor(() => expect(names()).toHaveLength(3));
    expect(list.mock.calls[0][0]).toBeNull();

    await user.type(input, 'dang');
    expect(names()).toEqual(['Đặng Ngọc Linh#8']);
    await user.clear(input);
    await user.type(input, '6');
    expect(names()).toEqual(['Phạm Thu Hà#6']);

    await user.click(screen.getByRole('option'));
    expect(onChange).toHaveBeenLastCalledWith('6');
    expect(input).toHaveValue('Phạm Thu Hà (#6)');
    expect(names()).toEqual([]);

    // Mở lại vẫn thấy đủ người, không bị lọc theo người đang chọn.
    await user.click(input);
    expect(names()).toHaveLength(3);
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('Phạm Thu Hà');
  });

  it('sửa chữ sau khi chọn thì bỏ lựa chọn cũ, không giữ ngầm người trước', async () => {
    vi.spyOn(trainingApi, 'listMembers').mockResolvedValue(MEMBERS);
    const user = userEvent.setup({ delay: null });
    const { input, onChange } = renderPicker();
    await user.click(input);
    await user.click(await screen.findByRole('option', { name: /Lê Hoàng Nam/ }));
    await user.click(input);
    await user.keyboard('phạm');
    expect(onChange).toHaveBeenLastCalledWith('');
    expect(names()).toEqual(['Phạm Thu Hà#6']);
    await user.tab();
    expect(input).toHaveValue('');
  });

  it('dùng được bằng bàn phím, Enter chọn người chứ không gửi form', async () => {
    vi.spyOn(trainingApi, 'listMembers').mockResolvedValue(MEMBERS);
    const user = userEvent.setup({ delay: null });
    const { input, onChange, onSubmit } = renderPicker();
    await user.tab();
    await waitFor(() => expect(trainingApi.listMembers).toHaveBeenCalled());
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith('5');
    expect(onSubmit).not.toHaveBeenCalled();
    await user.keyboard('{ArrowDown}{Escape}');
    expect(names()).toEqual([]);
    expect(input).toHaveValue('Lê Hoàng Nam (#5)');
    await user.clear(input);
    await user.type(input, 'không có ai{Enter}');
    expect(screen.getByRole('status')).toHaveTextContent('Không có hội viên nào khớp');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('lớp chưa ai đặt buổi thì báo trống, đang tải thì báo đang tải', async () => {
    let finish: (value: []) => void = () => {};
    const list = vi
      .spyOn(trainingApi, 'listMembers')
      .mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { input } = renderPicker(9);
    fireEvent.click(input);
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải danh sách hội viên');
    finish([]);
    expect(await screen.findByText('Lớp này chưa có hội viên nào đặt buổi.')).toBeInTheDocument();
    expect(list.mock.calls[0][0]).toBe(9);
  });

  it('lỗi tải thì hiện câu tiếng Việt và thử lại được', async () => {
    vi.spyOn(trainingApi, 'listMembers')
      .mockRejectedValueOnce(
        new ApiClientError(403, 'Coach is not assigned to the target sport class'),
      )
      .mockResolvedValue(MEMBERS);
    const user = userEvent.setup({ delay: null });
    const { input } = renderPicker(9);
    expect(await screen.findByRole('alert')).toHaveTextContent('Bạn chưa được phân công dạy lớp');
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    await user.click(input);
    expect(names()).toHaveLength(3);
  });
});
