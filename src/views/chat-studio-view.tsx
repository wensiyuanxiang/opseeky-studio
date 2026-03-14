import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import {
  ArrowLeft,
  Bot,
  Check,
  ChevronRight,
  Lightbulb,
  Loader2,
  Pencil,
  Plus,
  Send,
  Settings2,
  Trash2,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import {
  createChatThread,
  createIdeaItem,
  deleteChatThread,
  deleteIdeaItem,
  deleteOpportunitySession,
  listChatThreads,
  listIdeaItems,
  listOpportunitySessions,
  streamModelChatCompletion,
  updateChatThread,
  updateIdeaItem,
  updateOpportunitySession,
} from "../lib/storage-api";
import { builtinChatExperts, chatTopicPresets, getChatExpertByKey, getChatTopicByKey } from "../prompts/experts";
import type {
  ChatMessageRecord,
  ChatThread,
  IdeaItem,
  ModelChatStreamEvent,
  OpportunitySession,
} from "../types/storage";

type ChatStudioViewProps = {
  isZh: boolean;
};

type EditKind = "chat" | "idea" | "opportunity";

type EditState = {
  kind: EditKind;
  id: string;
  title: string;
} | null;

function formatDate(input: string, isZh: boolean) {
  return new Date(input).toLocaleString(isZh ? "zh-CN" : "en-US", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function parseMessages(messagesJson: string): ChatMessageRecord[] {
  try {
    const parsed = JSON.parse(messagesJson) as unknown;
    if (Array.isArray(parsed)) {
      const items = parsed
        .map((item) => {
          if (!item || typeof item !== "object") return null;
          const value = item as Record<string, unknown>;
          const role = value.role === "assistant" ? "assistant" : value.role === "user" ? "user" : null;
          if (!role) return null;
          return {
            id: typeof value.id === "string" ? value.id : crypto.randomUUID(),
            role,
            content: typeof value.content === "string" ? value.content : "",
            reasoning: typeof value.reasoning === "string" ? value.reasoning : undefined,
          } satisfies ChatMessageRecord;
        })
        .filter((item): item is NonNullable<typeof item> => item != null);
      return items;
    }
  } catch {
    // ignore invalid history payload
  }
  return [];
}

function buildSystemPrompt(expertKey: string, topicKey: string, isZh: boolean) {
  const expert = getChatExpertByKey(expertKey);
  const topic = getChatTopicByKey(topicKey);
  return isZh
    ? `${expert.systemZh}

当前讨论主题：${topic.titleZh}
主题说明：${topic.summaryZh}

回答要求：
- 默认使用中文，除非用户明确要求英文
- 先判断问题属于想法发散、需求澄清、机会验证还是执行建议
- 回答要具体，不要泛泛而谈
- 如果信息不足，主动追问最关键的 1-3 个问题
- 如果适合沉淀成想法或机会，请直接提醒用户保存`
    : `${expert.systemEn}

Current topic: ${topic.titleEn}
Topic note: ${topic.summaryEn}

Response rules:
- Default to English unless the user clearly prefers Chinese
- First identify whether the request is about ideation, requirement clarification, opportunity validation, or execution advice
- Stay concrete and practical
- Ask for the 1-3 highest-value missing details when needed
- If the discussion should be saved as an idea or opportunity, say so directly`;
}

function buildConversationPayload(messages: ChatMessageRecord[]) {
  return messages
    .filter((item) => item.content.trim())
    .map((item) => `${item.role === "assistant" ? "Assistant" : "User"}: ${item.content}`)
    .join("\n\n");
}

function getExpertLabel(expertKey: string, isZh: boolean) {
  const expert = getChatExpertByKey(expertKey);
  return isZh ? expert.titleZh : expert.titleEn;
}

function getTopicLabel(topicKey: string, isZh: boolean) {
  const topic = getChatTopicByKey(topicKey);
  return isZh ? topic.titleZh : topic.titleEn;
}

function buildThreadTitle(
  messages: ChatMessageRecord[],
  fallback: string,
  expertKey: string,
  isZh: boolean,
) {
  const firstUserMessage = messages.find((item) => item.role === "user");
  const source = firstUserMessage?.content.trim() || fallback.trim();
  const expertLabel = getExpertLabel(expertKey, isZh);
  const trimmed = source.slice(0, 22) || (isZh ? "新对话" : "New Chat");
  return `${expertLabel} · ${trimmed}`;
}

export function ChatStudioView({ isZh }: ChatStudioViewProps) {
  const navigate = useNavigate();
  const [threadId, setThreadId] = useState<string | null>(null);
  const [themeKey, setThemeKey] = useState(chatTopicPresets[0].key);
  const [expertKey, setExpertKey] = useState(builtinChatExperts[0].key);
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [input, setInput] = useState("");
  const [streamReasoning, setStreamReasoning] = useState("");
  const [focusMode, setFocusMode] = useState(false);
  const [sending, setSending] = useState(false);
  const [savingIdea, setSavingIdea] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [ideas, setIdeas] = useState<IdeaItem[]>([]);
  const [opportunities, setOpportunities] = useState<OpportunitySession[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [editState, setEditState] = useState<EditState>(null);

  const messagesRef = useRef<ChatMessageRecord[]>([]);
  const activeStreamRef = useRef<{ streamId: string; assistantMessageId: string } | null>(null);

  const activeTopic = useMemo(() => getChatTopicByKey(themeKey), [themeKey]);
  const activeExpert = useMemo(() => getChatExpertByKey(expertKey), [expertKey]);

  const updateMessages = (updater: (current: ChatMessageRecord[]) => ChatMessageRecord[]) => {
    setMessages((current) => {
      const next = updater(current);
      messagesRef.current = next;
      return next;
    });
  };

  const refreshHistory = async () => {
    setLoadingHistory(true);
    try {
      const [chatRows, ideaRows, opportunityRows] = await Promise.all([
        listChatThreads(),
        listIdeaItems(),
        listOpportunitySessions(),
      ]);
      setThreads(chatRows);
      setIdeas(ideaRows);
      setOpportunities(opportunityRows);
    } catch (unknownError) {
      setError(String(unknownError));
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    refreshHistory();
  }, []);

  useEffect(() => {
    let mounted = true;
    const unregister = listen<ModelChatStreamEvent>("model-chat-stream", (event) => {
      if (!mounted) return;
      const active = activeStreamRef.current;
      if (!active || active.streamId !== event.payload.streamId) return;

      if (event.payload.event === "reasoning" && event.payload.reasoning) {
        setStreamReasoning((current) => current + event.payload.reasoning);
        updateMessages((current) =>
          current.map((item) =>
            item.id === active.assistantMessageId
              ? { ...item, reasoning: (item.reasoning ?? "") + event.payload.reasoning! }
              : item,
          ),
        );
      }

      if (event.payload.event === "delta" && event.payload.delta) {
        updateMessages((current) =>
          current.map((item) =>
            item.id === active.assistantMessageId
              ? { ...item, content: item.content + event.payload.delta! }
              : item,
          ),
        );
      }

      if (event.payload.event === "error" && event.payload.error) {
        setError(event.payload.error);
      }
    });

    return () => {
      mounted = false;
      unregister.then((unlisten) => unlisten());
    };
  }, []);

  const persistThread = async (
    nextMessages: ChatMessageRecord[],
    preview: string,
    nextThemeKey: string,
    nextExpertKey: string,
  ) => {
    const payload = {
      title: buildThreadTitle(nextMessages, preview, nextExpertKey, isZh),
      themeKey: nextThemeKey,
      expertKey: nextExpertKey,
      messagesJson: JSON.stringify(nextMessages),
      lastMessagePreview: preview.slice(0, 120),
    };

    if (threadId) {
      const updated = await updateChatThread({ id: threadId, ...payload });
      setThreads((current) => [updated, ...current.filter((item) => item.id !== updated.id)]);
      return updated.id;
    }

    const created = await createChatThread(payload);
    setThreadId(created.id);
    setThreads((current) => [created, ...current]);
    return created.id;
  };

  const send = async (event?: FormEvent) => {
    event?.preventDefault();
    const content = input.trim();
    if (!content || sending) return;

    const userMessage: ChatMessageRecord = {
      id: crypto.randomUUID(),
      role: "user",
      content,
    };
    const assistantMessage: ChatMessageRecord = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: "",
      reasoning: "",
    };
    const baseMessages = [...messagesRef.current, userMessage, assistantMessage];
    const streamId = crypto.randomUUID();

    activeStreamRef.current = { streamId, assistantMessageId: assistantMessage.id };
    messagesRef.current = baseMessages;
    setMessages(baseMessages);
    setFocusMode(true);
    setInput("");
    setStreamReasoning("");
    setError(null);
    setSending(true);

    try {
      const finalContent = await streamModelChatCompletion(streamId, {
        system: buildSystemPrompt(expertKey, themeKey, isZh),
        user: buildConversationPayload([...messagesRef.current.filter((item) => item.id !== assistantMessage.id)]),
        maxTokens: 2400,
        temperature: 0.7,
      });

      updateMessages((current) =>
        current.map((item) =>
          item.id === assistantMessage.id ? { ...item, content: finalContent.trim() } : item,
        ),
      );
      await persistThread(messagesRef.current, content, themeKey, expertKey);
      await refreshHistory();
    } catch (unknownError) {
      updateMessages((current) =>
        current.map((item) =>
          item.id === assistantMessage.id
            ? {
                ...item,
                content: isZh ? "本次对话失败，请检查模型配置后重试。" : "This chat failed. Check the model config and try again.",
              }
            : item,
        ),
      );
      setError(String(unknownError));
    } finally {
      activeStreamRef.current = null;
      setSending(false);
    }
  };

  const resetChat = () => {
    setThreadId(null);
    setMessages([]);
    messagesRef.current = [];
    setInput("");
    setStreamReasoning("");
    setError(null);
  };

  const openThread = (thread: ChatThread) => {
    setThreadId(thread.id);
    setThemeKey(thread.themeKey);
    setExpertKey(thread.expertKey);
    const parsed = parseMessages(thread.messagesJson);
    setMessages(parsed);
    messagesRef.current = parsed;
    setFocusMode(true);
    setStreamReasoning("");
    setError(null);
  };

  const saveLatestUserIdea = async () => {
    const latestUserMessage = [...messagesRef.current].reverse().find((item) => item.role === "user");
    if (!latestUserMessage || savingIdea) return;
    setSavingIdea(true);
    setError(null);
    try {
      const created = await createIdeaItem({
        title: latestUserMessage.content.slice(0, 24),
        rawDescription: latestUserMessage.content,
        tagsJson: JSON.stringify(["chat-capture", themeKey]),
      });
      setIdeas((current) => [created, ...current]);
    } catch (unknownError) {
      setError(String(unknownError));
    } finally {
      setSavingIdea(false);
    }
  };

  const startEdit = (kind: EditKind, id: string, title: string) => {
    setEditState({ kind, id, title });
  };

  const cancelEdit = () => {
    setEditState(null);
  };

  const saveEdit = async () => {
    if (!editState || !editState.title.trim()) return;
    setError(null);
    try {
      if (editState.kind === "chat") {
        const updated = await updateChatThread({ id: editState.id, title: editState.title.trim() });
        setThreads((current) => current.map((item) => (item.id === editState.id ? updated : item)));
      }
      if (editState.kind === "idea") {
        const updated = await updateIdeaItem({ id: editState.id, title: editState.title.trim() });
        setIdeas((current) => current.map((item) => (item.id === editState.id ? updated : item)));
      }
      if (editState.kind === "opportunity") {
        const updated = await updateOpportunitySession({ id: editState.id, title: editState.title.trim() });
        setOpportunities((current) =>
          current.map((item) => (item.id === editState.id ? updated : item)),
        );
      }
      setEditState(null);
    } catch (unknownError) {
      setError(String(unknownError));
    }
  };

  const removeChat = async (id: string) => {
    setError(null);
    try {
      await deleteChatThread(id);
      setThreads((current) => current.filter((item) => item.id !== id));
      if (threadId === id) {
        resetChat();
      }
    } catch (unknownError) {
      setError(String(unknownError));
    }
  };

  const removeIdea = async (id: string) => {
    setError(null);
    try {
      await deleteIdeaItem(id);
      setIdeas((current) => current.filter((item) => item.id !== id));
    } catch (unknownError) {
      setError(String(unknownError));
    }
  };

  const removeOpportunity = async (id: string) => {
    setError(null);
    try {
      await deleteOpportunitySession(id);
      setOpportunities((current) => current.filter((item) => item.id !== id));
    } catch (unknownError) {
      setError(String(unknownError));
    }
  };

  const renderTitleCell = (kind: EditKind, id: string, title: string) => {
    const currentEdit = editState?.kind === kind && editState.id === id ? editState : null;
    if (!currentEdit) {
      return <strong>{title}</strong>;
    }
    return (
      <input
        value={currentEdit.title}
        onChange={(event) => setEditState({ kind, id, title: event.target.value })}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            void saveEdit();
          }
          if (event.key === "Escape") {
            event.preventDefault();
            cancelEdit();
          }
        }}
        autoFocus
      />
    );
  };

  const conversationVisible = messages.length > 0;

  if (focusMode) {
    return (
      <div className="workspace-stack">
        <section className="chat-focus-shell">
          <section className="panel chat-focus-panel">
            <header className="chat-focus-header">
              <button type="button" className="chat-focus-back" onClick={() => setFocusMode(false)}>
                <ArrowLeft size={16} />
                {isZh ? "返回首页" : "Back to Home"}
              </button>
              <div className="chat-focus-meta">
                <h2>
                  {isZh
                    ? `正在和 ${getExpertLabel(expertKey, true)} 对话`
                    : `Chatting with ${getExpertLabel(expertKey, false)}`}
                </h2>
                <p>
                  {(isZh ? getTopicLabel(themeKey, true) : getTopicLabel(themeKey, false)) +
                    " · " +
                    (isZh ? activeExpert.descriptionZh : activeExpert.descriptionEn)}
                </p>
              </div>
              <div className="chat-focus-actions">
                <button
                  type="button"
                  onClick={saveLatestUserIdea}
                  disabled={savingIdea || messages.length === 0}
                >
                  <Lightbulb size={16} />
                  {savingIdea ? (isZh ? "保存中" : "Saving") : isZh ? "保存为想法" : "Save as Idea"}
                </button>
                <button type="button" className="collection-ghost-button" onClick={resetChat}>
                  <Plus size={16} />
                  {isZh ? "新对话" : "New Chat"}
                </button>
              </div>
            </header>

            {sending || streamReasoning ? (
              <div className="chat-stream-panel">
                <span>{isZh ? "流式思考" : "Streaming Reasoning"}</span>
                <p>{streamReasoning || (isZh ? "正在实时生成回复..." : "Generating in real time...")}</p>
              </div>
            ) : null}

            <div className="chat-focus-conversation">
              {conversationVisible ? (
                messages.map((message) => (
                  <article key={message.id} className={`chat-conversation-bubble ${message.role}`}>
                    <strong>{message.role === "assistant" ? (isZh ? "专家" : "Expert") : isZh ? "我" : "You"}</strong>
                    <p>{message.content}</p>
                    {message.reasoning ? <small>{message.reasoning}</small> : null}
                  </article>
                ))
              ) : (
                <article className="chat-conversation-bubble assistant">
                  <strong>{isZh ? "专家" : "Expert"}</strong>
                  <p>
                    {isZh
                      ? "输入你的问题后开始一段专注对话。"
                      : "Enter your prompt to start a focused conversation."}
                  </p>
                </article>
              )}
            </div>

            <form className="chat-focus-composer" onSubmit={send}>
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                rows={4}
                placeholder={isZh ? activeTopic.placeholderZh : activeTopic.placeholderEn}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void send();
                  }
                }}
              />
              <div className="chat-focus-composer-foot">
                <span>
                  {(isZh ? activeExpert.titleZh : activeExpert.titleEn) +
                    " · " +
                    (isZh ? activeTopic.titleZh : activeTopic.titleEn)}
                </span>
                <button type="submit" className="primary" disabled={sending || !input.trim()}>
                  {sending ? <Loader2 size={16} className="spin" /> : <Send size={16} />}
                  {isZh ? "发送" : "Send"}
                </button>
              </div>
            </form>
          </section>

          {error ? <p className="error-text">{error}</p> : null}
        </section>
      </div>
    );
  }

  return (
    <div className="workspace-stack">
      <section className="chat-home-shell">
        <section className="panel chat-home-hero">
          <div className="chat-scene-bar">
            <span>{isZh ? "常见场景" : "Common Scenarios"}</span>
            <div className="chat-scene-pills">
              {chatTopicPresets.slice(0, 4).map((topic) => (
                <button
                  type="button"
                  key={topic.key}
                  className={`chat-scene-pill ${themeKey === topic.key ? "active" : ""}`}
                  onClick={() => setThemeKey(topic.key)}
                >
                  {isZh ? topic.titleZh : topic.titleEn}
                </button>
              ))}
            </div>
          </div>

          <div className="chat-home-brand">
            <img src="/opseeky-logo.svg" alt="OpSeeky" />
            <h2>OpSeeky</h2>
            <p>{isZh ? "通过聊天记录创意、整理需求、判断机会" : "Use chat to capture ideas, shape requirements, and judge opportunities."}</p>
            <small>{isZh ? activeTopic.summaryZh : activeTopic.summaryEn}</small>
          </div>

          <div className="chat-expert-library">
            <div className="chat-expert-library-head">
              <span>
                <Settings2 size={14} />
                {isZh ? "专家库" : "Expert Library"}
              </span>
              <button type="button" className="collection-ghost-button" onClick={resetChat}>
                <Plus size={16} />
                {isZh ? "新建对话" : "New Chat"}
              </button>
            </div>
            <div className="chat-expert-grid">
              {builtinChatExperts.map((expert) => (
                <button
                  type="button"
                  key={expert.key}
                  className={`chat-expert-card ${expert.key === expertKey ? "active" : ""}`}
                  onClick={() => setExpertKey(expert.key)}
                >
                  <div className="chat-expert-card-head">
                    <span className="chat-expert-icon">
                      <Bot size={14} />
                    </span>
                    <strong>{isZh ? expert.titleZh : expert.titleEn}</strong>
                  </div>
                  <small>{isZh ? expert.descriptionZh : expert.descriptionEn}</small>
                </button>
              ))}
            </div>
            <p className="chat-expert-hint">
              {isZh
                ? "这里先放内置专家，后续会扩展成专家商城和带知识库的数字分身入口。"
                : "Built-in experts live here for now. This will later expand into a marketplace of digital specialists with knowledge packs."}
            </p>
          </div>

          <form className="chat-home-composer" onSubmit={send}>
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              rows={5}
              placeholder={isZh ? activeTopic.placeholderZh : activeTopic.placeholderEn}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void send();
                }
              }}
            />
            <div className="chat-home-actions">
              <div className="chat-home-action-copy">
                <strong>{isZh ? activeExpert.titleZh : activeExpert.titleEn}</strong>
                <span>
                  {(isZh ? activeExpert.descriptionZh : activeExpert.descriptionEn) +
                    " · " +
                    (isZh ? activeTopic.titleZh : activeTopic.titleEn)}
                </span>
              </div>
              <div className="chat-home-action-buttons">
                <button type="button" onClick={saveLatestUserIdea} disabled={savingIdea || messages.length === 0}>
                  <Lightbulb size={16} />
                  {savingIdea ? (isZh ? "保存中" : "Saving") : isZh ? "保存为想法" : "Save as Idea"}
                </button>
                <button type="submit" className="primary" disabled={sending || !input.trim()}>
                  {sending ? <Loader2 size={16} className="spin" /> : <Send size={16} />}
                  {isZh ? "开始沟通" : "Start Chat"}
                </button>
              </div>
            </div>
          </form>
        </section>

        {conversationVisible ? (
          <section className="panel chat-conversation-panel">
            <header className="panel-header">
              <h2>
                {isZh
                  ? `正在和 ${getExpertLabel(expertKey, true)} 对话`
                  : `Chatting with ${getExpertLabel(expertKey, false)}`}
              </h2>
              <p>
                {(isZh ? getTopicLabel(themeKey, true) : getTopicLabel(themeKey, false)) +
                  " · " +
                  (threadId
                    ? isZh
                      ? "当前会话已进入历史，可继续围绕该专家沟通。"
                      : "This session is already in history and remains tied to the current expert."
                    : isZh
                      ? "发送后会自动生成带专家名的会话记录。"
                      : "After sending, a saved thread will be created with the expert name.")}
              </p>
            </header>

            {sending || streamReasoning ? (
              <div className="chat-stream-panel">
                <span>{isZh ? "流式思考" : "Streaming Reasoning"}</span>
                <p>{streamReasoning || (isZh ? "正在实时生成回复..." : "Generating in real time...")}</p>
              </div>
            ) : null}

            <div className="chat-conversation-list">
              {messages.map((message) => (
                <article key={message.id} className={`chat-conversation-bubble ${message.role}`}>
                  <strong>{message.role === "assistant" ? (isZh ? "专家" : "Expert") : isZh ? "我" : "You"}</strong>
                  <p>{message.content}</p>
                  {message.reasoning ? <small>{message.reasoning}</small> : null}
                </article>
              ))}
            </div>
          </section>
        ) : null}

        <section className="chat-history-grid">
          <section className="panel history-panel">
            <header className="history-panel-head">
              <div>
                <h2>{isZh ? "历史聊天" : "Chat History"}</h2>
                <p>{loadingHistory ? (isZh ? "加载中..." : "Loading...") : `${threads.length}`}</p>
              </div>
            </header>
            <div className="history-list">
              {threads.slice(0, 8).map((thread) => {
                const isEditing = editState?.kind === "chat" && editState.id === thread.id;
                return (
                  <div key={thread.id} className={`history-item ${threadId === thread.id ? "active" : ""}`}>
                    <button type="button" className="history-item-main" onClick={() => openThread(thread)}>
                      {renderTitleCell("chat", thread.id, thread.title)}
                      <span>
                        {`${getExpertLabel(thread.expertKey, isZh)} · ${getTopicLabel(thread.themeKey, isZh)} · ${formatDate(thread.updatedAt, isZh)}`}
                      </span>
                    </button>
                    <div className="history-item-actions">
                      {isEditing ? (
                        <>
                          <button type="button" className="icon-button" onClick={() => void saveEdit()}>
                            <Check size={14} />
                          </button>
                          <button type="button" className="icon-button" onClick={cancelEdit}>
                            <X size={14} />
                          </button>
                        </>
                      ) : (
                        <>
                          <button type="button" className="icon-button" onClick={() => startEdit("chat", thread.id, thread.title)}>
                            <Pencil size={14} />
                          </button>
                          <button type="button" className="icon-button danger" onClick={() => void removeChat(thread.id)}>
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="panel history-panel">
            <header className="history-panel-head">
              <div>
                <h2>{isZh ? "历史想法" : "Idea History"}</h2>
                <p>{loadingHistory ? (isZh ? "加载中..." : "Loading...") : `${ideas.length}`}</p>
              </div>
              <button type="button" className="history-link-button" onClick={() => navigate("/ideas")}>
                {isZh ? "查看全部" : "View All"}
                <ChevronRight size={14} />
              </button>
            </header>
            <div className="history-list">
              {ideas.slice(0, 8).map((idea) => {
                const isEditing = editState?.kind === "idea" && editState.id === idea.id;
                return (
                  <div key={idea.id} className="history-item">
                    <button type="button" className="history-item-main" onClick={() => navigate("/ideas")}>
                      {renderTitleCell("idea", idea.id, idea.title)}
                      <span>{formatDate(idea.updatedAt, isZh)}</span>
                    </button>
                    <div className="history-item-actions">
                      {isEditing ? (
                        <>
                          <button type="button" className="icon-button" onClick={() => void saveEdit()}>
                            <Check size={14} />
                          </button>
                          <button type="button" className="icon-button" onClick={cancelEdit}>
                            <X size={14} />
                          </button>
                        </>
                      ) : (
                        <>
                          <button type="button" className="icon-button" onClick={() => startEdit("idea", idea.id, idea.title)}>
                            <Pencil size={14} />
                          </button>
                          <button type="button" className="icon-button danger" onClick={() => void removeIdea(idea.id)}>
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="panel history-panel">
            <header className="history-panel-head">
              <div>
                <h2>{isZh ? "历史机会" : "Opportunity History"}</h2>
                <p>{loadingHistory ? (isZh ? "加载中..." : "Loading...") : `${opportunities.length}`}</p>
              </div>
              <button type="button" className="history-link-button" onClick={() => navigate("/opportunities")}>
                {isZh ? "查看全部" : "View All"}
                <ChevronRight size={14} />
              </button>
            </header>
            <div className="history-list">
              {opportunities.slice(0, 8).map((item) => {
                const isEditing = editState?.kind === "opportunity" && editState.id === item.id;
                return (
                  <div key={item.id} className="history-item">
                    <button type="button" className="history-item-main" onClick={() => navigate("/opportunities")}>
                      {renderTitleCell("opportunity", item.id, item.title)}
                      <span>
                        {item.phase.toUpperCase()}
                        {item.scoreOverall != null ? ` · ${item.scoreOverall}/10` : ""}
                      </span>
                    </button>
                    <div className="history-item-actions">
                      {isEditing ? (
                        <>
                          <button type="button" className="icon-button" onClick={() => void saveEdit()}>
                            <Check size={14} />
                          </button>
                          <button type="button" className="icon-button" onClick={cancelEdit}>
                            <X size={14} />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="icon-button"
                            onClick={() => startEdit("opportunity", item.id, item.title)}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="icon-button danger"
                            onClick={() => void removeOpportunity(item.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </section>

        {error ? <p className="error-text">{error}</p> : null}
      </section>
    </div>
  );
}
