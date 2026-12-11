import { AIConversationType } from '@/shared/constants/enums';
import { PageHeader } from '@/shared/components/PageHeader';
import { useAuthStore } from '@/features/auth/store/authStore';
import { AiWorkspace } from '@/features/ai/components/AiWorkspace';

/** Học viên hỏi đáp với AI (FR-45) và xin gợi ý buổi tập theo hồ sơ của chính mình. */
export function AiAssistantPage() {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  return (
    <div className="space-y-5">
      <PageHeader
        title="Trợ lý tập luyện"
        description="AI chỉ đưa gợi ý chung, không thay thế bác sĩ hoặc huấn luyện viên."
      />
      <AiWorkspace
        userId={user.id}
        type={AIConversationType.ASSISTANT}
        inputLabel="Câu hỏi của bạn"
        placeholder="Ví dụ: Tập tạ xong có nên chạy bộ không?"
        emptyTitle="Hỏi về bài tập, kỹ thuật hoặc lịch tập"
        emptyText="Chọn một câu gợi ý bên dưới hoặc tự nhập câu hỏi."
        suggestions={['Khởi động thế nào trước buổi tập chân?', 'Một tuần nên tập mấy buổi?']}
        profileWorkout
      />
    </div>
  );
}
