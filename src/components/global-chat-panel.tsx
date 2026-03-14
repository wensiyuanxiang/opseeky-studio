import { useRef, useEffect, useState } from "react";
import { ArrowLeft, Lightbulb, Briefcase, Send, X, Loader2 } from "lucide-react";
import { useGlobalChat } from "../contexts/global-chat-context";
import { getChatExperts } from "../prompts/experts";
import { getPersonaInterviewPrompts } from "../data/persona-interview-prompts";

type GlobalChatPanelProps = { isZh: boolean; onClose: () => void };

export function GlobalChatPanel({ isZh, onClose }: GlobalChatPanelProps) {
  const {
    view,
    selectedRole,
    messages,
    pageContext,
    selectRole,
    goBack,
    sendMessage,
    getPersonaChatState,
  } = useGlobalChat();
  const experts = getChatExperts();
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const isPersonaMode =
    view === "chat" &&
    selectedRole?.type === "persona" &&
    !!pageContext.opportunityId;
  const personaState =
    isPersonaMode && pageContext.opportunityId && selectedRole.type === "persona"
      ? getPersonaChatState(pageContext.opportunityId, selectedRole.personaId)
      : { messages: [], streaming: "" };
  const personaGreeting =
    isPersonaMode && selectedRole?.type === "persona"
      ? isZh
        ? `你好！我是${selectedRole.name}，${selectedRole.occupation}。很高兴和你聊聊，我可以从我的角度分享一些想法和真实感受。`
        : `Hi! I'm ${selectedRole.name}, ${selectedRole.occupation}. Happy to share my perspective and real thoughts with you.`
      : "";
  const displayMessages = isPersonaMode
    ? personaGreeting
      ? [{ id: "greeting", role: "assistant" as const, content: personaGreeting }, ...personaState.messages]
      : personaState.messages
    : messages;
  const personaStreaming = isPersonaMode ? personaState.streaming : "";
  const personaSending =
    isPersonaMode &&
    personaState.messages.length > 0 &&
    personaState.messages[personaState.messages.length - 1]?.role === "assistant" &&
    personaState.messages[personaState.messages.length - 1]?.content === "";
  const personaPrompts = getPersonaInterviewPrompts(isZh);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, displayMessages, personaStreaming]);

  const handleSend = async () => {
    const t = input.trim();
    if (!t) return;
    if (isPersonaMode && personaSending) return;
    if (!isPersonaMode && sending) return;
    setInput("");
    if (isPersonaMode) {
      await sendMessage(t);
      return;
    }
    setSending(true);
    await sendMessage(t);
    setSending(false);
  };

  const roleLabel =
    selectedRole?.type === "advisor"
      ? isZh ? "AI 顾问" : "AI Advisor"
      : selectedRole?.type === "persona"
        ? selectedRole.name
        : selectedRole?.type === "expert"
          ? isZh ? selectedRole.titleZh : selectedRole.titleEn
          : "";

  return (
    <div className="global-chat-panel">
      <div className="global-chat-panel-header">
        <span className="global-chat-panel-title">
          {view === "role-select"
            ? isZh ? "选择对话角色" : "Choose role"
            : roleLabel}
        </span>
        <button type="button" className="global-chat-panel-close" onClick={onClose} aria-label={isZh ? "关闭" : "Close"}>
          <X size={18} />
        </button>
      </div>

      <div className="global-chat-panel-body">
        {view === "role-select" && (
          <div className="global-chat-role-list">
            <button
              type="button"
              className="global-chat-role-btn"
              onClick={() => selectRole({ type: "advisor" })}
            >
              <Lightbulb size={20} className="global-chat-role-icon" />
              <div>
                <p className="global-chat-role-title">{isZh ? "当前主题 · AI 顾问" : "Topic · AI Advisor"}</p>
                <p className="global-chat-role-desc">
                  {isZh ? "基于当前页面的综合咨询与探索" : "Context-aware advice for current page"}
                </p>
              </div>
            </button>

            {pageContext.personas.length > 0 && (
              <>
                <p className="global-chat-role-section">{isZh ? "目标角色" : "Personas"}</p>
                {pageContext.personas.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="global-chat-role-btn"
                    onClick={() =>
                      selectRole({
                        type: "persona",
                        personaId: p.id,
                        name: p.name,
                        occupation: p.occupation,
                      })
                    }
                  >
                    <span className={`global-chat-role-avatar ${p.type === "investor" ? "is-investor" : ""}`}>
                      {p.type === "investor" ? <Briefcase size={16} /> : p.name.charAt(0)}
                    </span>
                    <div>
                      <p className="global-chat-role-title">
                        {p.name}
                        {p.type === "investor" && (isZh ? " · 投资人" : " · Investor")}
                      </p>
                      <p className="global-chat-role-desc">{p.occupation}</p>
                    </div>
                  </button>
                ))}
              </>
            )}

            <p className="global-chat-role-section">{isZh ? "我的专家" : "My Experts"}</p>
            {experts.map((ex) => (
              <button
                key={ex.key}
                type="button"
                className="global-chat-role-btn"
                onClick={() =>
                  selectRole({
                    type: "expert",
                    expertKey: ex.key,
                    titleZh: ex.titleZh,
                    titleEn: ex.titleEn,
                  })
                }
              >
                <span className="global-chat-role-avatar is-expert">
                  {ex.titleZh.charAt(0)}
                </span>
                <div>
                  <p className="global-chat-role-title">{isZh ? ex.titleZh : ex.titleEn}</p>
                  <p className="global-chat-role-desc">{isZh ? ex.descriptionZh : ex.descriptionEn}</p>
                </div>
              </button>
            ))}
          </div>
        )}

        {view === "chat" && selectedRole && (
          <div className="global-chat-chat">
            <div className="global-chat-chat-bar">
              <button type="button" className="global-chat-back" onClick={goBack}>
                <ArrowLeft size={18} />
              </button>
              <span className="global-chat-chat-role">{roleLabel}</span>
            </div>
            <div className="global-chat-messages">
              {!isPersonaMode && displayMessages.length === 0 && (
                <p className="global-chat-empty">
                  {isZh ? "发送消息开始对话" : "Send a message to start"}
                </p>
              )}
              {displayMessages.map((m) => (
                <div key={m.id} className={`global-chat-msg global-chat-msg-${m.role}`}>
                  <span className="global-chat-msg-label">{m.role === "user" ? (isZh ? "你" : "You") : (isPersonaMode ? (selectedRole?.type === "persona" ? selectedRole.name : "AI") : "AI")}</span>
                  <span className="global-chat-msg-content">{m.content}</span>
                </div>
              ))}
              {isPersonaMode && personaSending && personaStreaming && (
                <div className="global-chat-msg global-chat-msg-assistant">
                  <span className="global-chat-msg-label">{selectedRole?.type === "persona" ? selectedRole.name : "AI"}</span>
                  <span className="global-chat-msg-content">{personaStreaming}<span className="persona-chat-caret" /></span>
                </div>
              )}
              {isPersonaMode && personaSending && !personaStreaming && (
                <div className="global-chat-msg global-chat-msg-assistant">
                  <span className="global-chat-msg-label">{selectedRole?.type === "persona" ? selectedRole.name : "AI"}</span>
                  <span className="global-chat-msg-content global-chat-msg-typing">
                    <span className="persona-chat-dot" /><span className="persona-chat-dot" /><span className="persona-chat-dot" />
                  </span>
                </div>
              )}
              <div ref={endRef} />
            </div>
            {isPersonaMode && personaPrompts.length > 0 && (
              <div className="global-chat-prompts">
                {personaPrompts.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="global-chat-prompt-btn"
                    onClick={() => { setInput(""); sendMessage(q); }}
                    disabled={personaSending}
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
            <div className="global-chat-input-row">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), handleSend())}
                placeholder={isZh ? "输入问题..." : "Type a question..."}
                rows={2}
                disabled={isPersonaMode ? personaSending : sending}
              />
              <button type="button" className="global-chat-send" onClick={handleSend} disabled={(isPersonaMode ? personaSending : sending) || !input.trim()}>
                {(isPersonaMode ? personaSending : sending) ? <Loader2 size={18} className="spin" /> : <Send size={18} />}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
