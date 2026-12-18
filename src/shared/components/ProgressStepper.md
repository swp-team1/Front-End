# ProgressStepper — Tài liệu sử dụng & Ví dụ tích hợp

Component dùng chung tại `src/shared/components/ProgressStepper.tsx` cho các luồng nhiều bước của **Membership**, **Payment** và **Booking**.

## 1. Nguyên tắc bắt buộc (Truthful Business State)

- **`ProgressStepper` không tự suy diễn bước hoàn thành theo chỉ số (index).**
- Mỗi bước bắt buộc nhận trường `status` được ánh xạ trực tiếp từ trạng thái nghiệp vụ thật của BE (`SubscriptionStatus`, `PaymentStatus`, `BookingStatus`, kết quả mutation).
- Tuyệt đối không dùng trạng thái URL query (ví dụ `?status=PAID`) để chuyển bước thanh toán sang `completed` (BR14).

## 2. Props & API

```ts
export type ProgressStepStatus = 'completed' | 'current' | 'upcoming' | 'error';

export interface ProgressStepItem {
  id: string;
  label: string;
  description?: string;
  status: ProgressStepStatus;
  errorText?: string; // Hiển thị rõ lỗi khi status === 'error'
  disabled?: boolean; // Khóa bước cụ thể khi có onStepSelect
  interactive?: boolean; // false → giữ bước dạng tĩnh dù có onStepSelect
}

export interface ProgressStepperProps {
  steps: readonly ProgressStepItem[];
  ariaLabel?: string;
  orientation?: 'responsive' | 'horizontal' | 'vertical'; // mặc định: 'responsive'
  size?: 'sm' | 'md'; // mặc định: 'md'
  onStepSelect?: (stepId: string, index: number) => void;
  className?: string;
}
```

### Accessibility & Bàn phím
- Render `<nav aria-label="...">` + `<ol>` + `<li>` chuẩn ngữ nghĩa; gán `aria-current="step"` cho bước `current` và văn bản `sr-only` cho trạng thái từng bước.
- Khi không truyền `onStepSelect` (chỉ hiển thị tiến trình đọc): bước render dạng tĩnh, không tạo `<button>` giả.
- Khi có `onStepSelect`: các bước khả dụng hỗ trợ `ArrowRight` / `ArrowDown` (bước kế tiếp), `ArrowLeft` / `ArrowUp` (bước trước), `Home` / `End`, và `Enter` / `Space`, tự động bỏ qua bước `disabled`.
- Chế độ `orientation="responsive"` tự xếp dọc ở mobile (`< 768px`) và xếp ngang ở tablet/desktop (`>= 768px`).

---

## 3. Ví dụ tích hợp theo từng module

### A. Membership (`PENDING_PAYMENT` → `ACTIVE` / `SCHEDULED`)

```tsx
import { SubscriptionStatus } from '@/shared/constants/enums';
import { ProgressStepper, type ProgressStepItem } from '@/shared/components/ProgressStepper';

function buildMembershipSteps(status?: SubscriptionStatus): ProgressStepItem[] {
  const isActivated =
    status === SubscriptionStatus.ACTIVE || status === SubscriptionStatus.SCHEDULED;
  const isCancelled = status === SubscriptionStatus.CANCELLED;

  return [
    {
      id: 'choose-plan',
      label: 'Chọn gói thành viên',
      status: status ? 'completed' : 'current',
    },
    {
      id: 'payment',
      label: 'Thanh toán gói',
      description: status === SubscriptionStatus.PENDING_PAYMENT ? 'Đang chờ thanh toán' : undefined,
      status: isActivated
        ? 'completed'
        : isCancelled
          ? 'error'
          : status === SubscriptionStatus.PENDING_PAYMENT
            ? 'current'
            : 'upcoming',
      errorText: isCancelled ? 'Đăng ký đã bị hủy trước khi kích hoạt' : undefined,
    },
    {
      id: 'active',
      label: 'Kích hoạt quyền lợi',
      description: status === SubscriptionStatus.SCHEDULED ? 'Đã lên lịch kích hoạt' : undefined,
      status: isActivated ? 'completed' : 'upcoming',
    },
  ];
}
```

### B. Payment (VietQR SePay & xác nhận webhook theo BR14)

```tsx
import { PaymentStatus } from '@/shared/constants/enums';
import { ProgressStepper, type ProgressStepItem } from '@/shared/components/ProgressStepper';

function buildPaymentSteps(paymentStatus?: PaymentStatus, failureReason?: string | null): ProgressStepItem[] {
  const isPaid = paymentStatus === PaymentStatus.PAID;
  const isFailed = paymentStatus === PaymentStatus.FAILED;

  return [
    {
      id: 'order',
      label: 'Tạo đơn đăng ký',
      status: 'completed',
    },
    {
      id: 'gateway',
      label: 'Chuyển khoản & xác nhận',
      description: paymentStatus === PaymentStatus.PENDING ? 'Chờ webhook xác thực từ máy chủ' : undefined,
      status: isPaid ? 'completed' : isFailed ? 'error' : 'current',
      errorText: isFailed ? (failureReason ?? 'Thanh toán chưa hoàn tất') : undefined,
    },
    {
      id: 'invoice',
      label: 'Phát hành hóa đơn PDF',
      status: isPaid ? 'completed' : 'upcoming',
    },
  ];
}
```

### C. Booking (Chọn buổi → Kiểm tra điều kiện → Xác nhận đặt chỗ)

```tsx
import { ProgressStepper, type ProgressStepItem } from '@/shared/components/ProgressStepper';

interface BookingFlowState {
  selectedSessionId: number | null;
  eligibilityError: string | null;
  bookingStatus: 'IDLE' | 'CONFIRMED' | 'CANCELLED';
}

function buildBookingSteps(state: BookingFlowState): ProgressStepItem[] {
  const isConfirmed = state.bookingStatus === 'CONFIRMED';

  return [
    {
      id: 'session',
      label: 'Chọn lớp & khung giờ',
      status: state.selectedSessionId ? 'completed' : 'current',
    },
    {
      id: 'eligibility',
      label: 'Kiểm tra gói tập & chỗ trống',
      status: state.eligibilityError
        ? 'error'
        : isConfirmed
          ? 'completed'
          : state.selectedSessionId
            ? 'current'
            : 'upcoming',
      errorText: state.eligibilityError ?? undefined,
    },
    {
      id: 'confirmed',
      label: 'Xác nhận đặt chỗ',
      status: isConfirmed ? 'completed' : 'upcoming',
    },
  ];
}
```
