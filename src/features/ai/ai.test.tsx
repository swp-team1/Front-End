import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { UserRole } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import { useAuthStore } from '@/features/auth/store/authStore';
import { aiApi } from '@/features/ai/api/aiApi';
import { AiAssistantPage } from '@/features/ai/pages/AiAssistantPage';
import { AiWorkoutPage } from '@/features/ai/pages/AiWorkoutPage';
import { resetAiMock } from '@/mocks/aiMock';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true');
});

function renderPage(role: UserRole) {
  useAuthStore.getState().switchDemoRole(role);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        {role === UserRole.COACH ? <AiWorkoutPage /> : <AiAssistantPage />}
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Trợ lý AI', () => {
  beforeEach(resetAiMock);
  afterEach(() => vi.restoreAllMocks());

  it('Học viên mở lại lịch sử và hỏi tiếp trong cùng cuộc trò chuyện', async () => {
    const user = userEvent.setup({ delay: null });
    const send = vi.spyOn(aiApi, 'send');
    renderPage(UserRole.MEMBER);
    await user.click(await screen.findByRole('button', { name: /Đau cơ sau buổi tập chân/ }));
    expect(await screen.findByText('Giãn cơ')).toBeInTheDocument(); // **chữ đậm** đã được đổi

    await user.type(screen.getByLabelText('Câu hỏi của bạn'), 'Còn bơi thì sao?{Enter}');
    expect(screen.getByText(/AI đang trả lời/)).toBeInTheDocument();
    expect(await screen.findByText(/câu trả lời mẫu của bản demo/)).toBeInTheDocument();
    expect(screen.getByLabelText('Câu hỏi của bạn')).toHaveValue('');
    expect(send.mock.calls[0][1]).toEqual({
      type: 'ASSISTANT',
      conversationId: 1,
      text: 'Còn bơi thì sao?',
    });
  });

  it('lỗi từ dịch vụ AI hiện tiếng Việt và giữ lại câu hỏi', async () => {
    const user = userEvent.setup({ delay: null });
    vi.spyOn(aiApi, 'send').mockRejectedValue(
      new ApiClientError(503, 'AI assistant is not configured'),
    );
    renderPage(UserRole.MEMBER);
    await user.type(screen.getByLabelText('Câu hỏi của bạn'), 'Xin chào');
    await user.click(screen.getByRole('button', { name: 'Gửi' }));
    expect(await screen.findByText(/Trung tâm chưa bật trợ lý AI/)).toBeInTheDocument();
    expect(screen.getByLabelText('Câu hỏi của bạn')).toHaveValue('Xin chào');
  });

  it('BE b32d263 tắt AI (503 "AI assistant is disabled") → thông báo tiếng Việt, không lộ chuỗi tiếng Anh', async () => {
    const user = userEvent.setup({ delay: null });
    vi.spyOn(aiApi, 'send').mockRejectedValue(new ApiClientError(503, 'AI assistant is disabled'));
    renderPage(UserRole.MEMBER);
    await user.type(screen.getByLabelText('Câu hỏi của bạn'), 'Xin chào');
    await user.click(screen.getByRole('button', { name: 'Gửi' }));
    expect(await screen.findByText(/Trung tâm đang tạm tắt trợ lý AI/)).toBeInTheDocument();
    expect(screen.queryByText(/AI assistant is disabled/)).toBeNull();
    expect(screen.getByLabelText('Câu hỏi của bạn')).toHaveValue('Xin chào');
  });

  it('hai lần submit trước khi render lại chỉ gửi một yêu cầu AI', async () => {
    const send = vi.spyOn(aiApi, 'send').mockReturnValue(new Promise(() => undefined));
    renderPage(UserRole.MEMBER);
    const input = screen.getByLabelText('Câu hỏi của bạn');
    fireEvent.change(input, { target: { value: 'Xin chào' } });
    const form = input.closest('form')!;
    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
  });

  it('Coach nhận gợi ý, chỉ thấy phần mình đã nhập chứ không thấy câu lệnh của BE', async () => {
    const user = userEvent.setup({ delay: null });
    renderPage(UserRole.COACH);
    const input = screen.getByLabelText('Mô tả học viên và yêu cầu buổi tập');
    expect(input).toHaveAttribute('maxlength', '1000');
    await user.type(input, 'Người mới, 30 phút');
    await user.click(screen.getByRole('button', { name: 'Tạo gợi ý' }));
    expect(await screen.findByText('Goblet Squat')).toBeInTheDocument();
    expect(screen.getByText('Người mới, 30 phút')).toBeInTheDocument();
    expect(screen.queryByText(/Create a safe workout/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Gợi ý buổi tập/ })).toHaveAttribute(
      'aria-current',
      'true',
    );
  });
});
