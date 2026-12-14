import type { AIConversationType, AIMessageSenderType } from '@/shared/constants/enums';

/** AIConversationResponse */
export interface AiConversation {
  id: number;
  type: AIConversationType;
  title: string;
  updatedAt: string;
}

/** AIMessageResponse */
export interface AiMessage {
  id: number;
  sender: AIMessageSenderType;
  content: string;
  createdAt: string;
}

/** AIReplyResponse: kết quả của cả hỏi đáp lẫn gợi ý buổi tập. */
export interface AiReply {
  conversationId: number;
  reply: string;
  createdAt: string;
}

/** Một lượt gửi. RECOMMENDATION luôn tạo hội thoại mới nên không có conversationId. */
export type AiRequest =
  | { type: 'ASSISTANT'; conversationId: number | null; text: string }
  | { type: 'RECOMMENDATION'; text: string };
