import { useRef, useEffect, useState } from "react";
import { ArrowLeft, Lightbulb, Briefcase, Send, X, Loader2, ChevronDown, ChevronUp, CheckCircle2, AlertCircle, Zap, MessageSquarePlus, Trash2 } from "lucide-react";
import { getToolLabel } from "../data/chat-tools";
import { useGlobalChat } from "../contexts/global-chat-context";
import { getChatExperts, getChatExpertByKey } from "../prompts/experts";
import { getPersonaInterviewPrompts } from "../data/persona-interview-prompts";
import { ChatMarkdownContent, ChatMessageMarkdownBlock } from "./chat-markdown";
import { RoleProfileModal, type RoleProfileModalPayload } from "./role-profile-modal";
import { getOpportunitySession } from "../lib/storage-api";
import { parsePersonaFromStep3 } from "../lib/persona-chat";

type GlobalChatPanelProps = { isZh: boolean; onClose: () => void };

export function GlobalChatPanel({ isZh, onClose }: GlobalChatPanelProps) {
  const {
    view,
    selectedRole,
    messages,
    advisorStreaming,
    pageContext,
    customPresets,
    selectRole,
    goBack,
    sendMessage,
    setMessages,
    getPersonaChatState,
    confirmPendingTools,
  } = useGlobalChat();
  const experts = getChatExperts(customPresets);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [promptsExpanded, setPromptsExpanded] = useState(false);
  const [profilePayload, setProfilePayload] = useState<RoleProfileModalPayload | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const lastScrollAtRef = useRef(0);
  const STREAM_SCROLL_THROTTLE_MS = 300;

  const handleShowExpertProfile = (expertKey: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const ex = getChatExpertByKey(expertKey, customPresets);
    setProfilePayload({ kind: "expert", expert: ex });
  };
  const handleShowPersonaProfile = (personaId: string) => async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const opportunityId = pageContext.opportunityId;
    if (!opportunityId) return;
    setProfilePayload(null);
    setProfileLoading(true);
    try {
      const session = await getOpportunitySession(opportunityId);
      if (!session) return;
      const data = (() => {
        try {
          const parsed = JSON.parse(session.dataJson) as Record<string, unknown>;
          return parsed && typeof parsed === "object" ? parsed : {};
        } catch {
          return {};
        }
      })();
      const persona = parsePersonaFromStep3(data.step_3, personaId);
      if (persona) setProfilePayload({ kind: "persona", persona });
    } finally {
      setProfileLoading(false);
    }
  };
  const handleShowAdvisorProfile = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setProfilePayload({
      kind: "advisor",
      descriptionZh: "基于当前页面的综合咨询与探索。对话时会自动注入当前页面主题与上下文摘要，帮助澄清想法、缩小目标用户、发现关键问题或推进分析。",
      descriptionEn: "Context-aware advice for the current page. The system injects the current page theme and context summary so the assistant can help clarify ideas, narrow target users, surface key issues, or advance analysis.",
    });
  };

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
  }, [messages, displayMessages]);

  useEffect(() => {
    const now = Date.now();
    if (now - lastScrollAtRef.current < STREAM_SCROLL_THROTTLE_MS) return;
    lastScrollAtRef.current = now;
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [personaStreaming, advisorStreaming]);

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

  const topicLabel = isZh ? pageContext.topicLabelZh : pageContext.topicLabelEn;
  const chatTitle = view === "chat" && selectedRole && topicLabel
    ? `${topicLabel} · ${roleLabel}`
    : roleLabel;

  return (
    <div className="global-chat-panel">
      <div className="global-chat-panel-header">
        {view === "chat" && selectedRole ? (
          <>
            <button type="button" className="global-chat-back" onClick={goBack} title={isZh ? "返回" : "Back"}>
              <ArrowLeft size={18} />
            </button>
            <span className="global-chat-panel-title" title={chatTitle}>{chatTitle}</span>
            <div className="global-chat-panel-header-actions">
              <button
                type="button"
                className="global-chat-bar-btn"
                onClick={() => {
                  if (!window.confirm(isZh ? "确定开始新会话？将返回角色选择。" : "Start a new session? You will return to role selection.")) return;
                  goBack();
                }}
                title={isZh ? "新建会话" : "New session"}
              >
                <MessageSquarePlus size={16} />
                <span>{isZh ? "新建会话" : "New"}</span>
              </button>
              <button
                type="button"
                className="global-chat-bar-btn"
                onClick={() => {
                  if (!window.confirm(isZh ? "确定清空当前对话？此操作不可恢复。" : "Clear this conversation? This cannot be undone.")) return;
                  setMessages([]);
                }}
                title={isZh ? "清理对话" : "Clear conversation"}
              >
                <Trash2 size={16} />
                <span>{isZh ? "清理对话" : "Clear"}</span>
              </button>
            </div>
            <button type="button" className="global-chat-panel-close" onClick={onClose} aria-label={isZh ? "关闭" : "Close"}>
              <X size={18} />
            </button>
          </>
        ) : (
          <>
            <span className="global-chat-panel-title">
              {isZh ? "选择对话角色" : "Choose role"}
            </span>
            <button type="button" className="global-chat-panel-close" onClick={onClose} aria-label={isZh ? "关闭" : "Close"}>
              <X size={18} />
            </button>
          </>
        )}
      </div>

      <div className="global-chat-panel-body">
        {view === "role-select" && (
          <div className="global-chat-role-list">
            <button
              type="button"
              className="global-chat-role-btn"
              onClick={() => selectRole({ type: "advisor" })}
            >
              <span
                className="global-chat-role-avatar global-chat-role-avatar--advisor"
                onClick={handleShowAdvisorProfile}
                      title={isZh ? "查看设定" : "View profile"}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleShowAdvisorProfile(e as unknown as React.MouseEvent);
                      }}
                    >
                <Lightbulb size={20} />
              </span>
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
                    <span
                      className={`global-chat-role-avatar ${p.type === "investor" ? "is-investor" : ""}`}
                      onClick={handleShowPersonaProfile(p.id)}
                      title={isZh ? "查看设定" : "View profile"}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => e.key === "Enter" && handleShowPersonaProfile(p.id)(e as unknown as React.MouseEvent)}
                    >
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
                <span
                  className="global-chat-role-avatar is-expert"
                  onClick={handleShowExpertProfile(ex.key)}
                  title={isZh ? "查看设定" : "View profile"}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && handleShowExpertProfile(ex.key)(e as unknown as React.MouseEvent)}
                >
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
            <div className="global-chat-messages">
              {!isPersonaMode && displayMessages.length === 0 && (
                <p className="global-chat-empty">
                  {isZh ? "发送消息开始对话" : "Send a message to start"}
                </p>
              )}
              {displayMessages.map((m, i) => {
                const isLast = i === displayMessages.length - 1;
                const isAdvisorWaiting =
                  !isPersonaMode &&
                  sending &&
                  isLast &&
                  m.role === "assistant" &&
                  m.content === "";
                if (isAdvisorWaiting && advisorStreaming) {
                  return (
                    <div key={m.id} className="global-chat-msg global-chat-msg-assistant">
                      <div className="global-chat-msg-avatar-wrap">
                        <img src="/opseeky-logo.svg" alt="" />
                      </div>
                      <div className="global-chat-msg-bubble-wrap">
                        <span className="global-chat-msg-label">{isPersonaMode && selectedRole?.type === "persona" ? selectedRole.name : "AI"}</span>
                        <div className="global-chat-msg-content">
                          <div className="chat-md-stream-wrap">
                            <ChatMarkdownContent content={advisorStreaming} />
                            <span className="persona-chat-caret" />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }
                if (isAdvisorWaiting && !advisorStreaming) {
                  return (
                    <div key={m.id} className="global-chat-msg global-chat-msg-assistant">
                      <div className="global-chat-msg-avatar-wrap">
                        <img src="/opseeky-logo.svg" alt="" />
                      </div>
                      <div className="global-chat-msg-bubble-wrap">
                        <span className="global-chat-msg-label">{isPersonaMode && selectedRole?.type === "persona" ? selectedRole.name : "AI"}</span>
                        <span className="global-chat-msg-content global-chat-msg-typing">
                          <span className="persona-chat-dot" /><span className="persona-chat-dot" /><span className="persona-chat-dot" />
                        </span>
                      </div>
                    </div>
                  );
                }
                return (
                  <div key={m.id} className={`global-chat-msg global-chat-msg-${m.role}`}>
                    {m.role === "assistant" ? (
                      <div className="global-chat-msg-avatar-wrap">
                        <img src="/opseeky-logo.svg" alt="" />
                      </div>
                    ) : null}
                    <div className="global-chat-msg-bubble-wrap">
                      <span className="global-chat-msg-label">{m.role === "user" ? (isZh ? "你" : "You") : (isPersonaMode && selectedRole?.type === "persona" ? selectedRole.name : "AI")}</span>
                      {m.toolActions && m.toolActions.length > 0 && (
                        <div className="global-chat-tool-actions">
                          {m.toolActions.map((ta, ti) => (
                            <span key={ti} className={`global-chat-tool-chip global-chat-tool-chip--${ta.status}`}>
                              {ta.status === "calling" ? <Loader2 size={12} className="spin" /> : ta.status === "done" ? <CheckCircle2 size={12} /> : ta.status === "pending" ? <Zap size={12} /> : <AlertCircle size={12} />}
                              <Zap size={10} />
                              {getToolLabel(ta.name, isZh)}
                            </span>
                          ))}
                        </div>
                      )}
                      {m.pendingToolData && (
                        <div className="tool-confirm-card tool-confirm-card--compact">
                          <div className="tool-confirm-header">
                            <Zap size={12} />
                            <span>{isZh ? "AI 想要执行以下操作" : "AI wants to perform:"}</span>
                          </div>
                          <div className="tool-confirm-items">
                            {(m.toolActions ?? []).filter((a) => a.status === "pending").map((a, i) => {
                              let detail = "";
                              try { const p = JSON.parse(a.arguments ?? "{}"); detail = p.title || p.name || p.query || ""; } catch { /* skip */ }
                              return (
                                <div key={i} className="tool-confirm-item">
                                  <Zap size={10} />
                                  <span className="tool-confirm-name">{getToolLabel(a.name, isZh)}</span>
                                  {detail && <span className="tool-confirm-detail">{detail}</span>}
                                </div>
                              );
                            })}
                          </div>
                          <div className="tool-confirm-actions">
                            <button className="btn btn-primary btn-sm" onClick={() => void confirmPendingTools(m.id, true)} disabled={sending}>
                              <CheckCircle2 size={12} /> {isZh ? "确认" : "Confirm"}
                            </button>
                            <button className="btn btn-ghost btn-sm" onClick={() => void confirmPendingTools(m.id, false)} disabled={sending}>
                              {isZh ? "取消" : "Cancel"}
                            </button>
                          </div>
                        </div>
                      )}
                      {m.role === "assistant" && (
                        <details className="global-chat-reasoning-details">
                          <summary className="global-chat-reasoning-summary">{isZh ? "思考过程" : "Thinking"}</summary>
                          <pre className="global-chat-reasoning-pre">{m.reasoning?.trim() || (isZh ? "（该回复无思考过程）" : "(No thinking for this reply)")}</pre>
                        </details>
                      )}
                      <div className="global-chat-msg-content">
                        <ChatMessageMarkdownBlock content={m.content} isZh={isZh} showCopyMd />
                      </div>
                    </div>
                  </div>
                );
              })}
              {isPersonaMode && personaSending && personaStreaming && (
                <div className="global-chat-msg global-chat-msg-assistant">
                  <div className="global-chat-msg-avatar-wrap">
                    <img src="/opseeky-logo.svg" alt="" />
                  </div>
                  <div className="global-chat-msg-bubble-wrap">
                    <span className="global-chat-msg-label">{selectedRole?.type === "persona" ? selectedRole.name : "AI"}</span>
                    <div className="global-chat-msg-content">
                      <div className="chat-md-stream-wrap">
                        <ChatMarkdownContent content={personaStreaming} />
                        <span className="persona-chat-caret" />
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {isPersonaMode && personaSending && !personaStreaming && (
                <div className="global-chat-msg global-chat-msg-assistant">
                  <div className="global-chat-msg-avatar-wrap">
                    <img src="/opseeky-logo.svg" alt="" />
                  </div>
                  <div className="global-chat-msg-bubble-wrap">
                    <span className="global-chat-msg-label">{selectedRole?.type === "persona" ? selectedRole.name : "AI"}</span>
                    <span className="global-chat-msg-content global-chat-msg-typing">
                      <span className="persona-chat-dot" /><span className="persona-chat-dot" /><span className="persona-chat-dot" />
                    </span>
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>
            {isPersonaMode && personaPrompts.length > 0 && (
              <div className={`global-chat-prompts ${promptsExpanded ? "global-chat-prompts--expanded" : "global-chat-prompts--collapsed"}`}>
                <div className="global-chat-prompts-list">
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
                <button
                  type="button"
                  className="global-chat-prompts-toggle"
                  onClick={() => setPromptsExpanded((e) => !e)}
                  aria-expanded={promptsExpanded}
                >
                  {promptsExpanded ? (isZh ? "收起" : "Collapse") : (isZh ? "展开" : "Expand")}
                  {promptsExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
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
      <RoleProfileModal
        isZh={isZh}
        payload={profilePayload}
        loading={profileLoading}
        onClose={() => {
          setProfilePayload(null);
          setProfileLoading(false);
        }}
      />
    </div>
  );
}
