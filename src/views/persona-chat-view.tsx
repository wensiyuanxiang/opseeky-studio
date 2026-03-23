import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2, ChevronDown, ChevronUp } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";

import { ChatMarkdownContent, ChatMessageMarkdownBlock } from "../components/chat-markdown";
import { getPersonaInterviewPrompts } from "../data/persona-interview-prompts";
import { getOpportunitySession } from "../lib/storage-api";
import { parsePersonaFromStep3, type PersonaInfo } from "../lib/persona-chat";
import { useGlobalChatOptional } from "../contexts/global-chat-context";

type Message = { id: string; role: "user" | "assistant"; content: string };

export function PersonaChatView({ isZh }: { isZh: boolean }) {
  const { id: opportunityId, personaId } = useParams<{ id: string; personaId: string }>();
  const navigate = useNavigate();
  const globalChat = useGlobalChatOptional();
  const [persona, setPersona] = useState<PersonaInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [promptsExpanded, setPromptsExpanded] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!opportunityId || !personaId) {
      navigate("/opportunities", { replace: true });
      return;
    }
    setLoading(true);
    getOpportunitySession(opportunityId)
      .then((s) => {
        if (!s) {
          navigate("/opportunities", { replace: true });
          return;
        }
        const data = (() => {
          try {
            const parsed = JSON.parse(s.dataJson) as Record<string, unknown>;
            return parsed && typeof parsed === "object" ? parsed : {};
          } catch {
            return {};
          }
        })();
        const p = parsePersonaFromStep3(data.step_3, personaId);
        if (!p) {
          navigate(`/opportunities/${opportunityId}`, { replace: true });
          return;
        }
        setPersona(p);
      })
      .catch(() => navigate("/opportunities", { replace: true }))
      .finally(() => setLoading(false));
  }, [opportunityId, personaId, navigate]);

  const state = opportunityId && personaId && globalChat
    ? globalChat.getPersonaChatState(opportunityId, personaId)
    : { messages: [], streaming: "" };
  const greeting: Message = persona
    ? {
        id: "greeting",
        role: "assistant",
        content: isZh
          ? `你好！我是${persona.name}，${persona.occupation}。很高兴和你聊聊，我可以从我的角度分享一些想法和真实感受。`
          : `Hi! I'm ${persona.name}, ${persona.occupation}. Happy to share my perspective and real thoughts with you.`,
      }
    : { id: "greeting", role: "assistant" as const, content: "" };
  const messages: Message[] = greeting.content ? [greeting, ...state.messages] : [...state.messages];
  const streamed = state.streaming;
  const lastMsg = state.messages[state.messages.length - 1];
  const sending = lastMsg?.role === "assistant" && lastMsg.content === "";

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamed]);

  const sendMessage = useCallback(
    async (content: string) => {
      const text = content.trim();
      if (!text || !opportunityId || !personaId) return;
      if (globalChat) {
        setInput("");
        await globalChat.sendPersonaMessage(opportunityId, personaId, text);
      }
    },
    [opportunityId, personaId, globalChat]
  );

  const prompts = getPersonaInterviewPrompts(isZh);

  if (loading || !persona) {
    return (
      <div className="persona-chat-root">
        <div className="persona-chat-loading">
          <Loader2 size={24} className="spin" />
          {isZh ? "加载中…" : "Loading…"}
        </div>
      </div>
    );
  }

  const demographics = [
    persona.age != null ? (isZh ? `${persona.age} 岁` : `${persona.age} y/o`) : null,
    persona.location,
    persona.incomeRange,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="persona-chat-root">
      <header className="persona-chat-header">
        <div className="persona-chat-header-inner">
          <button
            type="button"
            className="persona-chat-back"
            onClick={() => navigate(`/opportunities/${opportunityId}`)}
            title={isZh ? "返回" : "Back"}
          >
            <ArrowLeft size={20} />
          </button>
          <div className="persona-chat-avatar">{persona.name.charAt(0)}</div>
          <div className="persona-chat-meta">
            <h1 className="persona-chat-name">{persona.name}</h1>
            <p className="persona-chat-role">
              {persona.occupation}
              {demographics ? ` · ${demographics}` : ""}
            </p>
          </div>
        </div>
      </header>

      <div className="persona-chat-messages">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`persona-chat-msg persona-chat-msg--${m.role}`}
          >
            {m.role === "assistant" && (
              <div className="persona-chat-msg-avatar persona-chat-msg-avatar--logo">
                <img src="/opseeky-logo.svg" alt="" />
              </div>
            )}
            <div className="persona-chat-bubble">
              <div className="persona-chat-bubble-text">
                <ChatMessageMarkdownBlock content={m.content} isZh={isZh} showCopyMd />
              </div>
            </div>
          </div>
        ))}
        {sending && streamed && (
          <div className="persona-chat-msg persona-chat-msg--assistant">
            <div className="persona-chat-msg-avatar persona-chat-msg-avatar--logo">
              <img src="/opseeky-logo.svg" alt="" />
            </div>
            <div className="persona-chat-bubble">
              <div className="persona-chat-bubble-text">
                <div className="chat-md-stream-wrap">
                  <ChatMarkdownContent content={streamed} />
                  <span className="persona-chat-caret" />
                </div>
              </div>
            </div>
          </div>
        )}
        {sending && !streamed && (
          <div className="persona-chat-msg persona-chat-msg--assistant">
            <div className="persona-chat-msg-avatar persona-chat-msg-avatar--logo">
              <img src="/opseeky-logo.svg" alt="" />
            </div>
            <div className="persona-chat-bubble persona-chat-bubble--typing">
              <span className="persona-chat-dot" />
              <span className="persona-chat-dot" />
              <span className="persona-chat-dot" />
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      <div className="persona-chat-footer">
        <div className={`persona-chat-prompts ${promptsExpanded ? "persona-chat-prompts--expanded" : "persona-chat-prompts--collapsed"}`}>
          <div className="persona-chat-prompts-list">
            {prompts.map((q) => (
              <button
                key={q}
                type="button"
                className="persona-chat-prompt-btn"
                onClick={() => sendMessage(q)}
                disabled={sending}
              >
                {q}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="persona-chat-prompts-toggle"
            onClick={() => setPromptsExpanded((e) => !e)}
            aria-expanded={promptsExpanded}
          >
            {promptsExpanded ? (isZh ? "收起" : "Collapse") : (isZh ? "展开" : "Expand")}
            {promptsExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
        <div className="persona-chat-input-row">
          <input
            type="text"
            className="persona-chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage(input)}
            placeholder={isZh ? "输入问题…" : "Type a question…"}
            disabled={sending}
          />
          <button
            type="button"
            className="persona-chat-send"
            onClick={() => sendMessage(input)}
            disabled={sending || !input.trim()}
          >
            {sending ? <Loader2 size={18} className="spin" /> : (isZh ? "发送" : "Send")}
          </button>
        </div>
      </div>
    </div>
  );
}
