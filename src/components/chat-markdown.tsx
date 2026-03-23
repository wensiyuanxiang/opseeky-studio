import { Copy } from "lucide-react";
import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import type { Components } from "react-markdown";

const markdownComponents: Components = {
  a: ({ href, children, ...props }) => {
    const h = typeof href === "string" ? href.trim() : "";
    const unsafe =
      !h ||
      h.toLowerCase().startsWith("javascript:") ||
      h.toLowerCase().startsWith("data:");
    if (unsafe) return <span {...props}>{children}</span>;
    return (
      <a {...props} href={h} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  },
};

type ChatMarkdownContentProps = {
  content: string;
  className?: string;
};

/** Renders assistant/user message text as GitHub-flavored Markdown (sanitized). Raw markdown remains in state for API / copy. */
export function ChatMarkdownContent({ content, className }: ChatMarkdownContentProps) {
  if (!content.trim()) return null;
  return (
    <div className={className ? `chat-markdown ${className}` : "chat-markdown"}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]} components={markdownComponents}>
        {content}
      </ReactMarkdown>
    </div>
  );
}

type ChatMessageMarkdownBlockProps = {
  content: string;
  isZh: boolean;
  /** Show a control to copy the original markdown source (clipboard). */
  showCopyMd?: boolean;
  className?: string;
};

export function ChatMessageMarkdownBlock({ content, isZh, showCopyMd, className }: ChatMessageMarkdownBlockProps) {
  const copyLabel = isZh ? "复制 Markdown 原文" : "Copy markdown source";
  return (
    <div className={`chat-md-block ${className ?? ""}`.trim()}>
      {showCopyMd && content.trim() ? (
        <button
          type="button"
          className="chat-md-copy-btn icon-btn"
          title={copyLabel}
          aria-label={copyLabel}
          onClick={() => void navigator.clipboard.writeText(content)}
        >
          <Copy size={14} />
        </button>
      ) : null}
      <ChatMarkdownContent content={content} />
    </div>
  );
}
