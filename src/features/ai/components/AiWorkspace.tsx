import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Bot, Copy, Plus, SendHorizontal } from 'lucide-react';
import { AIConversationType, AIMessageSenderType } from '@/shared/constants/enums';
import { cn } from '@/shared/utils/cn';
import { formatDateTimeVN } from '@/shared/utils/format';
import { serverMessage } from '@/shared/utils/serverMessage';
import { Button } from '@/shared/components/Button';
import { Notice } from '@/shared/components/Notice';
import { EmptyState, ErrorState, LoadingRows } from '@/shared/components/StateBlock';
import { AiText } from '@/features/ai/components/AiText';
import { useAiConversations, useAiMessages, useSendAiMessage } from '@/features/ai/hooks/useAi';
import {
  AI_ERRORS,
  AI_MAX_LENGTH,
  AI_MEMORY_MESSAGES,
  conversationTitle,
  messageText,
} from '@/features/ai/aiRules';
import type { AiMessage } from '@/features/ai/types';

const { ASSISTANT, RECOMMENDATION } = AIConversationType;

interface AiWorkspaceProps {
  userId: number;
  /** Loại yêu cầu khi gửi từ ô nhập. */
  type: AIConversationType;
  inputLabel: string;
  placeholder: string;
  emptyTitle: string;
  emptyText: string;
  suggestions: string[];
  /** Học viên: thêm nút gợi ý buổi tập theo hồ sơ của chính mình. */
  profileWorkout?: boolean;
}

function Bubble({ message, type }: { message: AiMessage; type: AIConversationType }) {
  const [copied, setCopied] = useState(false);
  const mine = message.sender === AIMessageSenderType.USER;
  const text = messageText(message, type);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false); // Trình duyệt chặn clipboard: người dùng vẫn bôi đen và chép tay được.
    }
  }

  return (
    <li className={cn('flex flex-col', mine ? 'items-end' : 'items-start')}>
      <span className="sr-only">{mine ? 'Bạn hỏi:' : 'AI trả lời:'}</span>
      <div
        className={cn(
          'max-w-[min(100%,68ch)] rounded-lg px-4 py-3',
          mine ? 'bg-content whitespace-pre-line text-canvas' : 'border border-line bg-raised',
        )}
      >
        {mine ? <p className="break-words">{text}</p> : <AiText text={text} />}
      </div>
      <p className="mt-1 flex items-center gap-3 text-sm text-muted tabular-nums">
        {formatDateTimeVN(message.createdAt)}
        {!mine && (
          <button type="button" onClick={() => void copy()} className="text-link min-h-8 text-sm">
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            {copied ? 'Đã chép' : 'Chép'}
          </button>
        )}
      </p>
    </li>
  );
}

export function AiWorkspace({
  userId,
  type,
  inputLabel,
  placeholder,
  emptyTitle,
  emptyText,
  suggestions,
  profileWorkout = false,
}: AiWorkspaceProps) {
  const [params, setParams] = useSearchParams();
  const { key: locationKey } = useLocation();
  const [draft, setDraft] = useState('');
  const threadRef = useRef<HTMLDivElement>(null);
  const submission = useRef(false);
  const activeLocation = useRef<string | null>(null);
  const send = useSendAiMessage(userId);
  const conversations = useAiConversations(userId);

  const requestedId = Number(params.get('c'));
  const currentId = Number.isSafeInteger(requestedId) && requestedId > 0 ? requestedId : null;
  const messages = useAiMessages(userId, currentId);
  const current = conversations.data?.find((item) => item.id === currentId);
  const currentType = current?.type ?? type;
  // BE chỉ cho hỏi tiếp hội thoại ASSISTANT. Các trường hợp khác luôn mở hội thoại mới.
  const continueId = type === ASSISTANT && current?.type === ASSISTANT ? currentId : null;
  const unavailableConversation = currentId !== null && (!current || messages.isError);
  const maxLength = AI_MAX_LENGTH[type];
  const history = messages.data ?? [];

  useLayoutEffect(() => {
    activeLocation.current = locationKey;
    return () => {
      activeLocation.current = null;
    };
  }, [locationKey]);

  // Luôn kéo tới tin mới nhất khi mở hội thoại, khi gửi và khi có câu trả lời.
  useEffect(() => {
    const thread = threadRef.current;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [history.length, currentId, send.isPending]);

  const openConversation = (id: number | null) => {
    send.reset();
    setParams(id === null ? {} : { c: String(id) });
  };

  async function submit(text: string, requestType: AIConversationType) {
    if (submission.current || unavailableConversation) return;
    submission.current = true;
    try {
      const reply = await send.mutateAsync(
        requestType === ASSISTANT
          ? { type: 'ASSISTANT', conversationId: continueId, text }
          : { type: 'RECOMMENDATION', text },
      );
      if (activeLocation.current === locationKey) {
        setDraft('');
        setParams({ c: String(reply.conversationId) }, { replace: true });
      }
    } catch {
      // Giữ nguyên nội dung đã nhập để gửi lại. Lỗi hiện từ send.error.
    } finally {
      submission.current = false;
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (text) void submit(text, type);
  }

  // Enter để gửi, Shift+Enter để xuống dòng, bỏ qua Enter khi bộ gõ đang ghép chữ.
  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      handleSubmit(event);
    }
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
      <section
        aria-labelledby="ai-history"
        className="rounded-lg border border-line bg-surface p-4 max-lg:order-2"
      >
        <Button
          variant="secondary"
          className="mb-4 w-full"
          disabled={send.isPending || currentId === null}
          onClick={() => openConversation(null)}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {type === ASSISTANT ? 'Cuộc trò chuyện mới' : 'Gợi ý mới'}
        </Button>
        <h2 id="ai-history" className="mb-1 font-bold">
          Lịch sử
        </h2>
        {conversations.isPending ? (
          <LoadingRows rows={3} label="Đang tải lịch sử…" />
        ) : conversations.isError && !conversations.data ? (
          <ErrorState
            message={serverMessage(conversations.error, {}, 'Không tải được lịch sử.')}
            onRetry={() => void conversations.refetch()}
          />
        ) : conversations.data.length === 0 ? (
          <p className="text-muted">Chưa có cuộc trò chuyện nào.</p>
        ) : (
          <ul className="max-h-[46dvh] overflow-y-auto">
            {conversations.data.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  disabled={send.isPending}
                  aria-current={item.id === currentId ? 'true' : undefined}
                  onClick={() => openConversation(item.id)}
                  className={cn(
                    'w-full rounded px-3 py-2.5 text-left',
                    item.id === currentId ? 'bg-brand/12 font-semibold' : 'hover:bg-raised',
                  )}
                >
                  <span className="line-clamp-2 break-words">{conversationTitle(item)}</span>
                  <span className="text-sm font-normal text-muted tabular-nums">
                    {formatDateTimeVN(item.updatedAt)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Nội dung trao đổi" className="rounded-lg border border-line bg-surface">
        <div
          ref={threadRef}
          // Vùng cuộn cần nhận focus để cuộn được bằng bàn phím.
          tabIndex={0}
          className="h-[min(56dvh,600px)] overflow-y-auto p-4 sm:p-5"
        >
          {currentId !== null && messages.isPending ? (
            <LoadingRows rows={4} label="Đang tải cuộc trò chuyện…" />
          ) : currentId !== null && messages.isError && !messages.data ? (
            <ErrorState
              message={serverMessage(messages.error, AI_ERRORS)}
              onRetry={() => void messages.refetch()}
            />
          ) : (
            <>
              {currentId === null && !send.isPending && (
                <EmptyState icon={Bot} title={emptyTitle}>
                  {emptyText}
                </EmptyState>
              )}
              <ol className="grid gap-5" aria-live="polite">
                {currentId !== null &&
                  history
                    .filter((message) => message.sender !== AIMessageSenderType.SYSTEM)
                    .map((message) => (
                      <Bubble key={message.id} message={message} type={currentType} />
                    ))}
                {send.isPending && (
                  <>
                    <li className="max-w-[min(100%,68ch)] justify-self-end rounded-lg bg-content px-4 py-3 break-words whitespace-pre-line text-canvas">
                      {send.variables.text || 'Gợi ý buổi tập theo hồ sơ của tôi'}
                    </li>
                    <li className="text-muted">AI đang trả lời, có thể mất tới một phút…</li>
                  </>
                )}
              </ol>
            </>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 border-t border-line p-4 sm:p-5">
          {send.isError && <Notice tone="danger">{serverMessage(send.error, AI_ERRORS)}</Notice>}
          {currentId === null && (
            <div className="flex flex-wrap gap-2">
              {profileWorkout && (
                <Button
                  size="sm"
                  disabled={send.isPending}
                  onClick={() => void submit('', RECOMMENDATION)}
                >
                  Gợi ý buổi tập theo hồ sơ của tôi
                </Button>
              )}
              {suggestions.map((text) => (
                <Button
                  key={text}
                  size="sm"
                  variant="secondary"
                  className="text-left"
                  disabled={send.isPending}
                  onClick={() => setDraft(text)}
                >
                  {text}
                </Button>
              ))}
            </div>
          )}
          <div>
            <label htmlFor="ai-input" className="mb-1.5 block font-semibold">
              {inputLabel}
            </label>
            <textarea
              id="ai-input"
              rows={3}
              value={draft}
              maxLength={maxLength}
              placeholder={placeholder}
              aria-describedby="ai-input-note"
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleKeyDown}
              className="field w-full py-2.5"
            />
          </div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <p id="ai-input-note" className="max-w-[60ch] text-sm text-muted tabular-nums">
              {draft.length}/{maxLength} ký tự.{' '}
              {continueId !== null && history.length >= AI_MEMORY_MESSAGES
                ? `AI chỉ nhớ ${AI_MEMORY_MESSAGES} tin gần nhất của cuộc trò chuyện này. `
                : ''}
              Nội dung được gửi tới dịch vụ AI bên ngoài, đừng nhập thông tin nhạy cảm.
            </p>
            <Button
              type="submit"
              disabled={send.isPending || unavailableConversation || draft.trim() === ''}
            >
              <SendHorizontal className="h-4 w-4" aria-hidden="true" />
              {send.isPending ? 'Đang gửi…' : type === ASSISTANT ? 'Gửi' : 'Tạo gợi ý'}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
