import { useEffect, useRef, useState, useMemo } from "react";
import { Send, Bot, User, Sparkles, AlertCircle, RefreshCw, ArrowLeft, History, Info } from "lucide-react";
import { useGlobalChatOptional } from "../contexts/global-chat-context";
import { listen } from "@tauri-apps/api/event";
import { getChatExpertByKey, getChatExperts, chatTopicPresets } from "../prompts/experts";
import {
  streamModelChatCompletion,
  createChatThread,
  listChatThreads,
  updateChatThread,
  listModelConfigs,
  listIdeaItems,
  listOpportunitySessions,
} from "../lib/storage-api";
import type { ChatThread, IdeaItem, OpportunitySession } from "../types/storage";
import { DropdownSelect } from "../components/dropdown-select";
import { RoleProfileModal, type RoleProfileModalPayload } from "../components/role-profile-modal";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  reasoningContent?: string;
};

type ChatStudioProps = { isZh: boolean };

export function ChatStudioView({ isZh }: ChatStudioProps) {
  const setPageContext = useGlobalChatOptional()?.setPageContext;
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingThreads, setLoadingThreads] = useState(true);

  // Custom contexts
  const [ideas, setIdeas] = useState<IdeaItem[]>([]);
  const [opportunities, setOpportunities] = useState<OpportunitySession[]>([]);
  const [selectedContext, setSelectedContext] = useState<string>("");

  const [inputVal, setInputVal] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");

  // Expert selection
  const [activeExpertKey, setActiveExpertKey] = useState("opc_solo_mentor");
  const experts = useMemo(() => getChatExperts(), []);

  const [hasModel, setHasModel] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expertProfilePayload, setExpertProfilePayload] = useState<RoleProfileModalPayload | null>(null);

  const listEndRef = useRef<HTMLDivElement>(null);

  const handleShowExpertProfile = (expertKey?: string) => {
    const key = expertKey ?? activeExpertKey;
    const ex = getChatExpertByKey(key);
    setExpertProfilePayload({ kind: "expert", expert: ex });
  };

  useEffect(() => {
    listModelConfigs().then((configs) => {
      setHasModel(configs.length > 0);
    }).catch(() => setHasModel(false));

    listChatThreads().then((rows) => {
      setThreads(rows);
      setLoadingThreads(false);
    }).catch(console.error);

    listIdeaItems().then(setIdeas).catch(console.error);
    listOpportunitySessions().then(setOpportunities).catch(console.error);
  }, []);

  useEffect(() => {
    setPageContext?.({
      topic: "general",
      topicLabelZh: "对话首页",
      topicLabelEn: "Chat",
      summary: isZh ? "用户在与专家对话，可讨论想法、机会、产品与市场等。" : "User is chatting with experts about ideas, opportunities, product, market.",
      personas: [],
    });
  }, [setPageContext, isZh]);

  useEffect(() => {
    if (!activeThreadId) {
      setMessages([]);
      return;
    }
    const thread = threads.find(t => t.id === activeThreadId);
    if (thread && thread.messagesJson) {
      try {
        setMessages(JSON.parse(thread.messagesJson));
      } catch (e) {
        setMessages([]);
      }
    } else {
      setMessages([]);
    }
  }, [activeThreadId, threads]);

  useEffect(() => {
    if (messages.length > 0 || streamingContent) {
      listEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, streamingContent]);

  const handleSend = async (forcedText?: string) => {
    const text = (forcedText || inputVal).trim();
    if (!text || isSending || !hasModel) return;

    setIsSending(true);
    setErrorMsg(null);
    setInputVal("");

    let threadId = activeThreadId;
    let currentMessages: ChatMessage[] = [];
    try {
      if (!threadId) {
        const fresh = await createChatThread({
          title: text.substring(0, 20) + (text.length > 20 ? "..." : ""),
          themeKey: selectedContext || "general",
          expertKey: activeExpertKey,
          messagesJson: "[]"
        });
        setThreads((curr) => [fresh, ...curr]);
        setActiveThreadId(fresh.id);
        threadId = fresh.id;
      } else {
        const activeThreadLocal = threads.find(t => t.id === threadId) || { messagesJson: "[]" };
        try {
          currentMessages = JSON.parse(activeThreadLocal.messagesJson) || [];
        } catch (e) { currentMessages = []; }
      }

      const userMsg: ChatMessage = { id: Date.now().toString(), role: "user", content: text };
      currentMessages = [...currentMessages, userMsg];
      const assistantId = Date.now().toString() + "_ai";
      const aiMsgPlaceholder: ChatMessage = { id: assistantId, role: "assistant", content: "" };
      currentMessages = [...currentMessages, aiMsgPlaceholder];

      setMessages(currentMessages);
      setStreamingContent("");
      await updateChatThread({
        id: threadId,
        messagesJson: JSON.stringify(currentMessages.slice(0, -1)),
        title: threads.find(t => t.id === threadId)?.title || text.substring(0, 20)
      });
      setThreads(curr => curr.map(t => t.id === threadId ? { ...t, messagesJson: JSON.stringify(currentMessages.slice(0, -1)) } : t));

      let activeExpert = getChatExpertByKey(activeExpertKey);
      let systemPrompt = isZh ? activeExpert.systemZh : activeExpert.systemEn;

      if (selectedContext && currentMessages.length <= 2) {
        if (selectedContext.startsWith("idea_")) {
          const ideaId = selectedContext.replace("idea_", "");
          const idea = ideas.find(i => i.id === ideaId);
          if (idea) {
            systemPrompt += `\n\n[USER CONTEXT: Idea]\nTitle: ${idea.title}\nDescription: ${idea.rawDescription}`;
          }
        } else if (selectedContext.startsWith("opp_")) {
          const oppId = selectedContext.replace("opp_", "");
          const opp = opportunities.find(o => o.id === oppId);
          if (opp) {
            systemPrompt += `\n\n[USER CONTEXT: Opportunity]\nTitle: ${opp.title}\nUser: ${opp.rawTargetUser}\nProblem: ${opp.rawProblem}\nPhase: ${opp.phase}`;
          }
        }
      }

      const streamId = `chat-studio-${threadId}-${Date.now()}`;
      const unlisten = await listen<{ streamId: string; event: string; delta?: string; content?: string }>(
        "model-chat-stream",
        (event) => {
          if (event.payload.streamId !== streamId) return;
          if (event.payload.event === "error") return;
          setStreamingContent((prev) => {
            if (event.payload.event === "done" && event.payload.content != null) return event.payload.content;
            if (event.payload.delta) return prev + event.payload.delta;
            return prev;
          });
        }
      );

      const responseText = await streamModelChatCompletion(streamId, {
        system: systemPrompt,
        user: text,
        maxTokens: 2048,
        temperature: 0.6,
      });
      unlisten();

      const finalContent = (responseText || "").trim();
      setStreamingContent("");
      currentMessages = currentMessages.slice(0, -1).concat([{ ...aiMsgPlaceholder, content: finalContent }]);
      setMessages(currentMessages);

      await updateChatThread({
        id: threadId,
        messagesJson: JSON.stringify(currentMessages)
      });
      setThreads(curr => curr.map(t => t.id === threadId ? { ...t, messagesJson: JSON.stringify(currentMessages) } : t));

    } catch (err: unknown) {
      console.error(err);
      setStreamingContent("");
      setErrorMsg(err instanceof Error ? err.message : "Failed to send message");
      setMessages((prev) => (prev.length > 0 && prev[prev.length - 1].role === "assistant" && prev[prev.length - 1].content === "" ? prev.slice(0, -1) : prev));
      setInputVal(text);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="immersive-workspace">
      {!hasModel && (
        <div className="process-card" style={{ borderColor: "var(--warning)", background: "var(--warning-bg)", marginBottom: 16 }}>
          <header><h3 style={{ color: "#b45309" }}><AlertCircle size={16} /> {isZh ? "请先配置模型" : "Model Required"}</h3></header>
          <p style={{ color: "#b45309" }}>{isZh ? "左侧导航栏前往「设置」，配置 API Key 后再开始对话。" : "Go to Settings and configure an API key first."}</p>
        </div>
      )}

      {errorMsg && (
        <div className="error-text" style={{ marginBottom: 16 }}>
          <AlertCircle size={14} /> {errorMsg}
        </div>
      )}

      {/* LANDING PAGE */}
      {!activeThreadId && (
        <div className="landing-container">
          <header className="landing-header">
            <div className="landing-pills">
              <div className="pill-select-wrap">
                <Bot size={14} />
                <DropdownSelect
                  value={activeExpertKey}
                  onChange={setActiveExpertKey}
                  options={experts.map(ex => ({ value: ex.key, label: isZh ? ex.titleZh : ex.titleEn }))}
                />
                <button
                  type="button"
                  className="chat-studio-expert-info"
                  onClick={handleShowExpertProfile}
                  title={isZh ? "查看专家设定" : "View expert profile"}
                  aria-label={isZh ? "查看专家设定" : "View expert profile"}
                >
                  <Info size={16} />
                </button>
              </div>
              <div className="pill-select-wrap" style={{ borderLeft: "1px solid var(--line)", paddingLeft: 12 }}>
                <Sparkles size={14} />
                <DropdownSelect
                  value={selectedContext}
                  onChange={setSelectedContext}
                  options={[{ value: "", label: isZh ? "无上下文 (随意聊)" : "No Context" }]}
                  groups={[
                    ...(ideas.length > 0 ? [{ label: isZh ? "相关想法" : "Ideas", options: ideas.map(i => ({ value: `idea_${i.id}`, label: i.title })) }] : []),
                    ...(opportunities.length > 0 ? [{ label: isZh ? "相关机会档案" : "Opportunities", options: opportunities.map(o => ({ value: `opp_${o.id}`, label: o.title })) }] : [])
                  ]}
                />
              </div>
            </div>
          </header>

          <div className="landing-hero">
            <div className="brand-logo">
              <img src="/opseeky-logo.svg" alt="OpSeeky" />
              <h1>OpSeeky <span style={{ fontWeight: 300, color: "var(--accent)" }}>AI</span></h1>
            </div>
            <p className="hero-subtext">{isZh ? "用聊天梳理思路，让灵感自然发生" : "Refine ideas and build products through chat"}</p>

            <div className="preset-topics">
              {chatTopicPresets.map(topic => (
                <button
                  key={topic.key}
                  className="topic-pill"
                  onClick={() => handleSend(isZh ? topic.placeholderZh : topic.placeholderEn)}
                  disabled={!hasModel || isSending}
                >
                  {isZh ? topic.titleZh : topic.titleEn}
                </button>
              ))}
            </div>

            <div className="hero-composer">
              <textarea
                placeholder={isZh ? "输入想法或困惑开始探索...支持粘贴多行......" : "Type your idea, blocker, or paste some context..."}
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                disabled={!hasModel || isSending}
              />
              <div className="hero-composer-footer">
                <span style={{ opacity: 0.6 }}>{isZh ? "Enter 发送，Shift+Enter 换行" : "Enter to send, Shift+Enter for newline"}</span>
                <button className="btn btn-primary" onClick={() => handleSend()} disabled={!inputVal.trim() || !hasModel || isSending}>
                  {isSending ? <RefreshCw size={14} className="spin" /> : <Send size={14} />}
                </button>
              </div>
            </div>
          </div>

          <div className="landing-history">
            <h3><History size={16} /> {isZh ? "最近聊天" : "Recent Chats"}</h3>
            {loadingThreads ? <div className="empty-list"><RefreshCw className="spin" size={16} /></div> : null}
            {!loadingThreads && threads.length === 0 ? <div className="empty-list">{isZh ? "暂无历史对话" : "No recent chats."}</div> : null}

            <div className="card-grid">
              {threads.slice(0, 6).map(t => (
                <div key={t.id} className="card" onClick={() => setActiveThreadId(t.id)}>
                  <div className="card-head">
                    <h3>{t.title || "Untitled"}</h3>
                  </div>
                  <div className="card-foot">
                    <span>{new Date(t.updatedAt).toLocaleDateString()}</span>
                    <span className="tag tag-gray"><Bot size={12} /> {getChatExpertByKey(t.expertKey).titleZh}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE CHAT */}
      {activeThreadId && (
        <div className="active-chat-container">
          <header className="active-chat-header">
            <button className="ghost-btn" onClick={() => setActiveThreadId(null)}>
              <ArrowLeft size={16} /> {isZh ? "返回首页" : "Home"}
            </button>

            <div className="header-actions">
              <span className="pill" title="Expert selected">{isZh ? getChatExpertByKey(threads.find(t => t.id === activeThreadId)?.expertKey || "opc_solo_mentor").titleZh : "Expert"}</span>
              <button
                type="button"
                className="chat-studio-expert-info"
                onClick={() => handleShowExpertProfile(threads.find(t => t.id === activeThreadId)?.expertKey)}
                title={isZh ? "查看专家设定" : "View expert profile"}
                aria-label={isZh ? "查看专家设定" : "View expert profile"}
              >
                <Info size={16} />
              </button>
            </div>
          </header>

          <div className="chat-list">
            {messages.map((m, i) => {
              const isLast = i === messages.length - 1;
              const isAssistantWaiting = isSending && isLast && m.role === "assistant" && m.content === "";
              const showStreaming = isAssistantWaiting && streamingContent;
              const showTyping = isAssistantWaiting && !streamingContent;
              return (
                <div key={m.id} className={`chat-bubble-row ${m.role === "user" ? "is-user" : ""}`}>
                  <div className={`chat-avatar ${m.role === "user" ? "avatar-user" : "avatar-expert"}`}>
                    {m.role === "user" ? <User size={18} /> : <Bot size={18} />}
                  </div>
                  <div className="chat-message-content">
                    {showStreaming && <p>{streamingContent}<span className="persona-chat-caret" /></p>}
                    {showTyping && <p className="chat-typing-dots"><span className="persona-chat-dot" /><span className="persona-chat-dot" /><span className="persona-chat-dot" /></p>}
                    {!showStreaming && !showTyping && (
                      <>
                        <p>{m.content}</p>
                        {m.reasoningContent && (
                          <div className="reasoning">{m.reasoningContent}</div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={listEndRef} />
          </div>

          <div className="chat-input-area">
            <div className="hero-composer">
              <textarea
                placeholder={isZh ? "输入回复..." : "Type reply..."}
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                disabled={!hasModel || isSending}
              />
              <div className="hero-composer-footer" style={{ justifyContent: 'flex-end' }}>
                <button className="btn btn-primary" onClick={() => handleSend()} disabled={!inputVal.trim() || !hasModel || isSending}>
                  {isSending ? <RefreshCw size={14} className="spin" /> : <Send size={14} />}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      <RoleProfileModal
        isZh={isZh}
        payload={expertProfilePayload}
        onClose={() => setExpertProfilePayload(null)}
      />
    </div>
  );
}
