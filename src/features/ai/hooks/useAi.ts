import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { aiApi } from '@/features/ai/api/aiApi';
import type { AiRequest } from '@/features/ai/types';

const aiKeys = {
  all: (userId: number) => ['ai', userId] as const,
  conversations: (userId: number) => [...aiKeys.all(userId), 'conversations'] as const,
  messages: (userId: number, id: number | null) => [...aiKeys.all(userId), 'messages', id] as const,
};

export function useAiConversations(userId: number) {
  return useQuery({
    queryKey: aiKeys.conversations(userId),
    queryFn: ({ signal }) => aiApi.listConversations(userId, signal),
  });
}

export function useAiMessages(userId: number, conversationId: number | null) {
  return useQuery({
    queryKey: aiKeys.messages(userId, conversationId),
    queryFn: ({ signal }) => aiApi.listMessages(userId, conversationId as number, signal),
    enabled: conversationId !== null,
  });
}

export function useSendAiMessage(userId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: AiRequest) => aiApi.send(userId, request),
    // Tải lại cả khi lỗi: hết giờ chờ ở FE không có nghĩa là BE chưa lưu câu trả lời.
    onSettled: () => queryClient.invalidateQueries({ queryKey: aiKeys.all(userId) }),
  });
}
