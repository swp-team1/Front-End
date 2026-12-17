import { AIConversationType, AIMessageSenderType } from '@/shared/constants/enums';
import type { AiConversation, AiMessage } from '@/features/ai/types';

/** Độ dài tối đa theo AIChatRequest và WorkoutRecommendationRequest của BE. */
export const AI_MAX_LENGTH: Record<AIConversationType, number> = {
  ASSISTANT: 4000,
  RECOMMENDATION: 1000,
};
/** AIService chỉ gửi 20 tin gần nhất cho mô hình. */
export const AI_MEMORY_MESSAGES = 20;

export const AI_ERRORS: Record<string, string> = {
  'AI assistant is not configured': 'Trung tâm chưa bật trợ lý AI. Bạn vẫn xem được lịch sử cũ.',
  'AI model is not configured': 'Trung tâm chưa bật trợ lý AI. Bạn vẫn xem được lịch sử cũ.',
  // BE b32d263: AI_ENABLED=false → 503 "AI assistant is disabled".
  'AI assistant is disabled': 'Trung tâm đang tạm tắt trợ lý AI. Bạn vẫn xem được lịch sử cũ.',
  'AI provider request failed':
    'Dịch vụ AI đang lỗi. Câu hỏi chưa được lưu, hãy gửi lại sau ít phút.',
  'AI provider returned an empty response': 'AI không trả lời được câu này. Hãy thử hỏi cách khác.',
  'Assistant conversation not found':
    'Không tìm thấy cuộc trò chuyện này. Hãy mở cuộc trò chuyện mới.',
  'AI conversation not found': 'Không tìm thấy cuộc trò chuyện này. Hãy mở cuộc trò chuyện mới.',
};

export const conversationTitle = (conversation: AiConversation) =>
  // BE đặt cứng tiêu đề "Workout recommendation" cho mọi gợi ý.
  conversation.type === AIConversationType.RECOMMENDATION ? 'Gợi ý buổi tập' : conversation.title;

/**
 * Với gợi ý buổi tập, BE lưu nguyên câu lệnh tiếng Anh gửi cho mô hình, nên chỉ hiện phần người dùng
 * đã nhập (nằm sau "Member preferences:").
 */
export function messageText(message: AiMessage, type: AIConversationType): string {
  if (type !== AIConversationType.RECOMMENDATION || message.sender !== AIMessageSenderType.USER) {
    return message.content;
  }
  const marker = '\nMember preferences:\n';
  const start = message.content.indexOf(marker);
  return start === -1
    ? 'Gợi ý buổi tập theo hồ sơ của tôi'
    : message.content.slice(start + marker.length);
}
