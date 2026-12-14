import { Fragment } from 'react';

/** Đổi **chữ** thành chữ đậm. Nội dung luôn là text của React nên HTML do AI trả về không chạy được. */
function Inline({ text }: { text: string }) {
  return text
    .split(/\*\*(.+?)\*\*/g)
    .map((part, index) =>
      index % 2 === 1 ? <b key={index}>{part}</b> : <Fragment key={index}>{part}</Fragment>,
    );
}

/** Hiển thị phần Markdown mà mô hình hay dùng: tiêu đề, gạch đầu dòng, chữ đậm. */
export function AiText({ text }: { text: string }) {
  return (
    <div className="space-y-1.5 break-words">
      {text.split('\n').map((line, index) => {
        if (line.trim() === '') return null;
        const heading = /^#{1,6}\s+(.*)$/.exec(line);
        if (heading) {
          return (
            <p key={index} className="pt-2 font-bold first:pt-0">
              <Inline text={heading[1]} />
            </p>
          );
        }
        const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
        if (bullet) {
          return (
            <p key={index} className="flex gap-2 pl-2">
              <span aria-hidden="true">•</span>
              <span className="min-w-0">
                <Inline text={bullet[1]} />
              </span>
            </p>
          );
        }
        return (
          <p key={index}>
            <Inline text={line} />
          </p>
        );
      })}
    </div>
  );
}
