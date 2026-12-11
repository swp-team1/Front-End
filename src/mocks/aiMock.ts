import { AIConversationType, AIMessageSenderType } from '@/shared/constants/enums';
import { ApiClientError, type ApiResponse } from '@/shared/types/api';
import type { AiConversation, AiMessage, AiReply, AiRequest } from '@/features/ai/types';

interface MockConversation extends AiConversation {
  userId: number;
  messages: AiMessage[];
}

const MEMBER_ID = 4;
const success = <T>(data: T): ApiResponse<T> => ({ code: 200, message: 'Success', data });
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let nextId = 1;
let conversations: MockConversation[] = [];

const message = (sender: AIMessageSenderType, content: string, createdAt: string): AiMessage => ({
  id: nextId++,
  sender,
  content,
  createdAt,
});

export function resetAiMock() {
  nextId = 1;
  const at = new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString();
  const question = 'Đau cơ sau buổi tập chân thì hôm sau nên tập gì?';
  conversations = [
    {
      id: nextId++,
      userId: MEMBER_ID,
      type: AIConversationType.ASSISTANT,
      title: question,
      updatedAt: at,
      messages: [
        message(AIMessageSenderType.USER, question, at),
        message(
          AIMessageSenderType.ASSISTANT,
          'Bạn có thể tập thân trên hoặc vận động nhẹ:\n\n- **Đi bộ** 20–30 phút\n- **Giãn cơ** đùi và hông 10 phút\n- Kéo xô, đẩy ngực mức tạ vừa\n\nNếu đau nhói ở khớp, hãy dừng tập và hỏi huấn luyện viên.',
          at,
        ),
      ],
    },
  ];
}
resetAiMock();

// Bản demo không gọi mô hình AI, nên câu trả lời nói rõ đây là nội dung mẫu.
const CHAT_REPLY =
  'Đây là câu trả lời mẫu của bản demo, chưa gọi AI thật.\n\n- Khởi động 5–10 phút trước khi tập\n- Tăng tạ từng bước nhỏ, giữ đúng kỹ thuật\n- Dừng lại nếu thấy đau';
const WORKOUT_REPLY =
  'Đây là gợi ý mẫu của bản demo, chưa gọi AI thật.\n\n## Khởi động\n- Xoay khớp, đi bộ nhanh 8 phút\n\n## Bài chính\n- **Goblet Squat**: 3 hiệp, 10 lần, nghỉ 90 giây\n- **Chống đẩy**: 3 hiệp, 8 lần, nghỉ 60 giây\n- **Plank**: 3 hiệp, 30 giây\n\n## Thả lỏng\n- Giãn cơ đùi và ngực 5 phút\n\nLưu ý: Đây chỉ là gợi ý tập luyện chung, không thay thế tư vấn y tế hoặc huấn luyện viên.';

function findOwned(userId: number, id: number, resource: string): MockConversation {
  const found = conversations.find((item) => item.id === id && item.userId === userId);
  if (!found) throw new ApiClientError(404, `${resource} not found with identifier: ${id}`);
  return found;
}

export async function mockSendAiMessage(userId: number, request: AiRequest) {
  await wait(600);
  const now = new Date().toISOString();
  const isChat = request.type === 'ASSISTANT';
  const current =
    isChat && request.conversationId !== null
      ? findOwned(userId, request.conversationId, 'Assistant conversation')
      : {
          id: nextId++,
          userId,
          type: request.type,
          title: isChat ? request.text : 'Workout recommendation',
          updatedAt: now,
          messages: [],
        };
  const prompt = isChat
    ? request.text
    : `Create a safe workout.${request.text && `\nMember preferences:\n${request.text}`}`;
  const reply = isChat ? CHAT_REPLY : WORKOUT_REPLY;
  const updated: MockConversation = {
    ...current,
    updatedAt: now,
    messages: [
      ...current.messages,
      message(AIMessageSenderType.USER, prompt, now),
      message(AIMessageSenderType.ASSISTANT, reply, now),
    ],
  };
  conversations = [updated, ...conversations.filter((item) => item.id !== updated.id)];
  return success<AiReply>({ conversationId: updated.id, reply, createdAt: now });
}

export async function mockListAiConversations(userId: number) {
  await wait(120);
  return success<AiConversation[]>(
    conversations
      .filter((item) => item.userId === userId)
      .map(({ id, type, title, updatedAt }) => ({ id, type, title, updatedAt })),
  );
}

export async function mockListAiMessages(userId: number, conversationId: number) {
  await wait(120);
  return success<AiMessage[]>(findOwned(userId, conversationId, 'AI conversation').messages);
}
