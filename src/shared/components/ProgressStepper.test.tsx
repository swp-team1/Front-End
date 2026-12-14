import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProgressStepper, type ProgressStepItem } from '@/shared/components/ProgressStepper';

const SAMPLE_STEPS: ProgressStepItem[] = [
  {
    id: 'select-package',
    label: 'Chọn gói tập',
    description: 'Đã tạo đăng ký #104',
    status: 'completed',
  },
  {
    id: 'payos-checkout',
    label: 'Thanh toán PayOS',
    description: 'Đang chờ xác nhận webhook từ BE',
    status: 'current',
  },
  {
    id: 'activate-membership',
    label: 'Kích hoạt gói',
    description: 'Chờ thanh toán hoàn tất',
    status: 'upcoming',
  },
];

describe('ProgressStepper', () => {
  it('hiển thị đúng các trạng thái completed, current, upcoming, error và không tự đánh dấu hoàn thành', () => {
    const stepsWithError: ProgressStepItem[] = [
      { id: 's1', label: 'Chọn gói tập', status: 'completed' },
      {
        id: 's2',
        label: 'Thanh toán PayOS',
        status: 'error',
        errorText: 'Giao dịch #88 thất bại — cần đối soát trước khi thử lại',
      },
      { id: 's3', label: 'Kích hoạt gói', status: 'upcoming' },
      { id: 's4', label: 'Đặt lớp học', status: 'current' },
    ];

    render(
      <ProgressStepper
        ariaLabel="Tiến trình đăng ký gói tập"
        steps={stepsWithError}
        orientation="horizontal"
      />,
    );

    const nav = screen.getByRole('navigation', { name: 'Tiến trình đăng ký gói tập' });
    const items = nav.querySelectorAll('li');
    expect(items).toHaveLength(4);
    expect(items[0]).toHaveAttribute('data-step-status', 'completed');
    expect(items[1]).toHaveAttribute('data-step-status', 'error');
    expect(items[2]).toHaveAttribute('data-step-status', 'upcoming');
    expect(items[3]).toHaveAttribute('data-step-status', 'current');
    expect(items[3]).toHaveAttribute('aria-current', 'step');
    expect(items[0]).not.toHaveAttribute('aria-current');

    expect(
      screen.getByText('Giao dịch #88 thất bại — cần đối soát trước khi thử lại'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('hỗ trợ tương tác chuột và bàn phím (Arrow, Home, End, Enter, Space), bỏ qua bước bị khóa', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    const interactiveSteps: ProgressStepItem[] = [
      { id: 'step-1', label: 'Chọn gói tập', status: 'completed' },
      { id: 'step-2', label: 'Thanh toán', status: 'current' },
      { id: 'step-3', label: 'Xác nhận hóa đơn', status: 'upcoming', disabled: true },
      { id: 'step-4', label: 'Đặt lớp đầu tiên', status: 'upcoming' },
    ];

    render(
      <ProgressStepper
        ariaLabel="Tiến trình tương tác"
        steps={interactiveSteps}
        onStepSelect={onSelect}
      />,
    );

    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(4);
    expect(buttons[1]).toHaveAttribute('aria-current', 'step');
    expect(buttons[2]).toBeDisabled();

    buttons[0].focus();
    expect(buttons[0]).toHaveFocus();

    await user.keyboard('{ArrowRight}');
    expect(buttons[1]).toHaveFocus();

    // Bỏ qua step-3 đang disabled → nhảy sang step-4
    await user.keyboard('{ArrowRight}');
    expect(buttons[3]).toHaveFocus();

    // Vòng về đầu
    await user.keyboard('{ArrowRight}');
    expect(buttons[0]).toHaveFocus();

    // End / Home
    await user.keyboard('{End}');
    expect(buttons[3]).toHaveFocus();
    await user.keyboard('{Home}');
    expect(buttons[0]).toHaveFocus();

    // Enter & click kích hoạt callback đúng id/index
    await user.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledWith('step-1', 0);

    await user.click(buttons[1]);
    expect(onSelect).toHaveBeenCalledWith('step-2', 1);

    // Bước disabled không gọi callback
    await user.click(buttons[2]);
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it('trả về null khi danh sách bước rỗng và giữ cấu trúc responsive mặc định', () => {
    const { container, rerender } = render(<ProgressStepper steps={[]} />);
    expect(container.firstChild).toBeNull();

    rerender(<ProgressStepper steps={SAMPLE_STEPS} />);
    const list = screen.getByRole('list');
    expect(list.className).toContain('flex-col');
    expect(list.className).toContain('md:grid');
    expect(list.className).toContain('md:auto-cols-fr');

    // Mọi vòng tròn marker đều dùng border-2 đồng nhất kích thước giữa các trạng thái
    const markers = list.querySelectorAll('li > div > span:first-child');
    expect(markers).toHaveLength(3);
    markers.forEach((marker) => {
      expect(marker.className).toContain('border-2');
      expect(marker.className).toContain('h-9');
      expect(marker.className).toContain('w-9');
    });
  });
});
