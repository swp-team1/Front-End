import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import type { ApiResponse } from '@/shared/types/api';
import type { AiConversation, AiMessage, AiReply, AiRequest } from '@/features/ai/types';

const PATH = '/api/v1/ai';
/** Mô hình trả lời chậm hơn API thường (mặc định 15 giây). */
const REPLY_TIMEOUT_MS = 60_000;

/** FE chỉ gọi BE. API key và nhà cung cấp mô hình nằm ở BE (AIService). */
export const aiApi = {
  /** POST /ai/chat hoặc POST /ai/recommendations/workout */
  async send(userId: number, request: AiRequest): Promise<AiReply> {
    if (USE_MOCK_API) {
      const { mockSendAiMessage } = await import('@/mocks/aiMock');
      return unwrapApiResponse(await mockSendAiMessage(userId, request));
    }
    const { data } =
      request.type === 'ASSISTANT'
        ? await httpClient.post<ApiResponse<AiReply>>(
            `${PATH}/chat`,
            { conversationId: request.conversationId, message: request.text },
            { timeout: REPLY_TIMEOUT_MS },
          )
        : await httpClient.post<ApiResponse<AiReply>>(
            `${PATH}/recommendations/workout`,
            { preferences: request.text || null },
            { timeout: REPLY_TIMEOUT_MS },
          );
    return unwrapApiResponse(data);
  },

  /** GET /ai/conversations: chỉ của người đang đăng nhập, mới nhất trước */
  async listConversations(userId: number, signal?: AbortSignal): Promise<AiConversation[]> {
    if (USE_MOCK_API) {
      const { mockListAiConversations } = await import('@/mocks/aiMock');
      return unwrapApiResponse(await mockListAiConversations(userId));
    }
    const { data } = await httpClient.get<ApiResponse<AiConversation[]>>(`${PATH}/conversations`, {
      signal,
    });
    return unwrapApiResponse(data);
  },

  /** GET /ai/conversations/{id}/messages */
  async listMessages(
    userId: number,
    conversationId: number,
    signal?: AbortSignal,
  ): Promise<AiMessage[]> {
    if (USE_MOCK_API) {
      const { mockListAiMessages } = await import('@/mocks/aiMock');
      return unwrapApiResponse(await mockListAiMessages(userId, conversationId));
    }
    const { data } = await httpClient.get<ApiResponse<AiMessage[]>>(
      `${PATH}/conversations/${conversationId}/messages`,
      { signal },
    );
    return unwrapApiResponse(data);
  },
};
