import { Link } from 'react-router-dom';
import { AIConversationType } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { buttonClass } from '@/shared/components/buttonClass';
import { PageHeader } from '@/shared/components/PageHeader';
import { useAuthStore } from '@/features/auth/store/authStore';
import { AiWorkspace } from '@/features/ai/components/AiWorkspace';

/**
 * Huấn luyện viên xin gợi ý bài tập (FR-44). BE chỉ đọc hồ sơ của người gọi, không nhận memberId,
 * nên Coach phải tự mô tả học viên trong ô nhập.
 */
export function AiWorkoutPage() {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  return (
    <div className="space-y-5">
      <PageHeader
        title="Gợi ý bài tập"
        description="Mô tả học viên để AI soạn buổi tập tham khảo. Bạn duyệt lại trước khi đưa vào giáo án."
        actions={
          <Link to={`${ROUTES.TRAINING}?plan=new`} className={buttonClass('secondary')}>
            Tạo giáo án
          </Link>
        }
      />
      <AiWorkspace
        userId={user.id}
        type={AIConversationType.RECOMMENDATION}
        inputLabel="Mô tả học viên và yêu cầu buổi tập"
        placeholder="Mục tiêu, trình độ, dụng cụ có sẵn, thời lượng"
        emptyTitle="AI chưa biết học viên của bạn"
        emptyText="AI không đọc được hồ sơ học viên. Ghi mục tiêu, trình độ và điều cần tránh, không ghi tên thật."
        suggestions={[
          'Người mới, muốn tăng sức mạnh chân, có tạ đơn, 45 phút',
          'Đã tập 1 năm, giảm mỡ, không dùng máy, 30 phút',
        ]}
      />
    </div>
  );
}
