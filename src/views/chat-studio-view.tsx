import { useEffect, useMemo, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  Info,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  Send,
  Trash2,
  User,
  X,
  Zap,
} from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";

import { ChatMarkdownContent, ChatMessageMarkdownBlock } from "../components/chat-markdown";
import { RoleProfileModal, type RoleProfileModalPayload } from "../components/role-profile-modal";
import { useGlobalChatOptional } from "../contexts/global-chat-context";
import {
  createChatThread,
  listChatThreads,
  listCreativeItems,
  listCustomRoles,
  listIdeaItems,
  listJourneyEvents,
  listModelConfigs,
  listOpportunitySessions,
  listProductHealthSnapshots,
  listProductItems,
  listProjectItems,
  confirmChatTools,
  streamModelChatCompletion,
  updateChatThread,
  updateIdeaItem,
  updateCreativeItem,
  deleteChatThread,
  deleteIdeaItem,
  deleteCreativeItem,
} from "../lib/storage-api";
import {
  BARE_EXPERT_KEY,
  chatTopicPresets,
  customRoleToPreset,
  getChatExpertByKey,
  getChatExperts,
  getChatTopicByKey,
  getDefaultExpertKeyForTopic,
  shouldAppendChatTopicScenario,
  SYSTEM_CONSTRAINT_NO_UNREQUESTED_ADVICE_EN,
  SYSTEM_CONSTRAINT_NO_UNREQUESTED_ADVICE_ZH,
} from "../prompts/experts";
import { CHAT_TOOLS, getToolLabel } from "../data/chat-tools";
import type {
  ChatThread,
  CreativeItem,
  IdeaItem,
  JourneyEvent,
  CustomRole,
  OpportunitySession,
  ProductHealthSnapshot,
  ProductItem,
  ProjectItem,
} from "../types/storage";

const CHAT_HOME_CONFIG_KEY = "opseeky_chat_home_config";

type ChatHomeLinkedContext = { type: "idea"; id: string } | { type: "opportunity"; id: string } | { type: "project"; id: string } | { type: "product"; id: string };

type ChatHomePersistedConfig = {
  advisorKey: string;
  contextType: ChatHomeLinkedContext["type"] | null;
  contextId: string | null;
};

function loadChatHomeConfig(): ChatHomePersistedConfig {
  try {
    const raw = localStorage.getItem(CHAT_HOME_CONFIG_KEY);
    if (!raw) return { advisorKey: "opc_solo_mentor", contextType: null, contextId: null };
    const parsed = JSON.parse(raw) as Partial<ChatHomePersistedConfig>;
    return {
      advisorKey: typeof parsed.advisorKey === "string" ? parsed.advisorKey : "opc_solo_mentor",
      contextType: parsed.contextType ?? null,
      contextId: parsed.contextId ?? null,
    };
  } catch {
    return { advisorKey: "opc_solo_mentor", contextType: null, contextId: null };
  }
}

function saveChatHomeConfig(config: ChatHomePersistedConfig): void {
  try {
    localStorage.setItem(CHAT_HOME_CONFIG_KEY, JSON.stringify(config));
  } catch {
    /* ignore */
  }
}

type ChatStudioProps = { isZh: boolean };
type HomeMode = "chat" | "product";
type ToolAction = {
  name: string;
  status: "calling" | "done" | "error" | "pending";
  result?: unknown;
  arguments?: string;
};

type PendingToolData = {
  toolCalls: unknown[];
  messages: unknown[];
  streamId: string;
  configId?: string;
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  reasoningContent?: string;
  toolActions?: ToolAction[];
  pendingToolData?: PendingToolData;
};

export function ChatStudioView({ isZh }: ChatStudioProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const setPageContext = useGlobalChatOptional()?.setPageContext;
  const listEndRef = useRef<HTMLDivElement>(null);

  const [mode, setMode] = useState<HomeMode>("chat");
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [ideas, setIdeas] = useState<IdeaItem[]>([]);
  const [creatives, setCreatives] = useState<CreativeItem[]>([]);
  const [opportunities, setOpportunities] = useState<OpportunitySession[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [healthSnapshots, setHealthSnapshots] = useState<ProductHealthSnapshot[]>([]);
  const [events, setEvents] = useState<JourneyEvent[]>([]);

  const [inputVal, setInputVal] = useState("");
  const [activeTopicKey, setActiveTopicKey] = useState(chatTopicPresets[0].key);
  const [activeExpertKey, setActiveExpertKey] = useState(() => loadChatHomeConfig().advisorKey);
  const [linkedContext, setLinkedContext] = useState<ChatHomeLinkedContext | null>(() => {
    const c = loadChatHomeConfig();
    if (c.contextType && c.contextId) return { type: c.contextType, id: c.contextId } as ChatHomeLinkedContext;
    return null;
  });
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [hasModel, setHasModel] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [streamingReasoning, setStreamingReasoning] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expertProfilePayload, setExpertProfilePayload] = useState<RoleProfileModalPayload | null>(null);
  const [bottomHistoryExpanded, setBottomHistoryExpanded] = useState(true);
  const [advisorDropdownOpen, setAdvisorDropdownOpen] = useState(false);
  const [archivePickerOpen, setArchivePickerOpen] = useState(false);
  type PendingDelete = { type: "thread"; item: ChatThread } | { type: "idea"; item: IdeaItem } | { type: "creative"; item: CreativeItem };
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [customRoles, setCustomRoles] = useState<CustomRole[]>([]);

  const appliedExpertKeyRef = useRef(false);
  const advisorDropdownRef = useRef<HTMLDivElement>(null);
  const archivePickerRef = useRef<HTMLDivElement>(null);
  const streamingReasoningRef = useRef("");
  useEffect(() => {
    const state = location.state as { expertKey?: string } | null;
    if (state?.expertKey) {
      if (!appliedExpertKeyRef.current) {
        appliedExpertKeyRef.current = true;
        setActiveExpertKey(state.expertKey);
        navigate(location.pathname, { replace: true, state: {} });
      }
    } else {
      appliedExpertKeyRef.current = false;
    }
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    saveChatHomeConfig({
      advisorKey: activeExpertKey,
      contextType: linkedContext?.type ?? null,
      contextId: linkedContext?.id ?? null,
    });
  }, [activeExpertKey, linkedContext]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      const target = e.target as Node;
      if (advisorDropdownRef.current && !advisorDropdownRef.current.contains(target)) setAdvisorDropdownOpen(false);
      if (archivePickerRef.current && !archivePickerRef.current.contains(target)) setArchivePickerOpen(false);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  const linkedContextLabel = useMemo(() => {
    if (!linkedContext) return null;
    if (linkedContext.type === "idea") {
      const item = ideas.find((i) => i.id === linkedContext.id);
      return item ? { short: item.title, full: `${isZh ? "想法" : "Idea"} · ${item.title}` } : null;
    }
    if (linkedContext.type === "opportunity") {
      const item = opportunities.find((i) => i.id === linkedContext.id);
      return item ? { short: item.title, full: `${isZh ? "机会" : "Opportunity"} · ${item.title}` } : null;
    }
    if (linkedContext.type === "project") {
      const item = projects.find((i) => i.id === linkedContext.id);
      return item ? { short: item.title, full: `${isZh ? "项目" : "Project"} · ${item.title}` } : null;
    }
    if (linkedContext.type === "product") {
      const item = products.find((i) => i.id === linkedContext.id);
      return item ? { short: item.title, full: `${isZh ? "产品" : "Product"} · ${item.title}` } : null;
    }
    return null;
  }, [linkedContext, ideas, opportunities, projects, products, isZh]);

  useEffect(() => {
    listCustomRoles().then(setCustomRoles).catch(() => {});
  }, []);

  const customPresets = useMemo(() => customRoles.map(customRoleToPreset), [customRoles]);
  const experts = useMemo(() => getChatExperts(customPresets), [customPresets]);
  const activeExpert = useMemo(() => getChatExpertByKey(activeExpertKey, customPresets), [activeExpertKey, customPresets]);
  const activeTopic = getChatTopicByKey(activeTopicKey);

  const linkedContextSummary = useMemo(() => {
    if (!linkedContext) return "";
    if (linkedContext.type === "idea") {
      const item = ideas.find((i) => i.id === linkedContext.id);
      return item ? `[想法] ${item.title}\n${item.rawDescription || ""}`.trim() : "";
    }
    if (linkedContext.type === "opportunity") {
      const item = opportunities.find((i) => i.id === linkedContext.id);
      return item ? `[机会] ${item.title}\n${item.phase} · Step ${item.currentStep}`.trim() : "";
    }
    if (linkedContext.type === "project") {
      const item = projects.find((i) => i.id === linkedContext.id);
      return item ? `[项目] ${item.title}\n${item.summary || ""}`.trim() : "";
    }
    if (linkedContext.type === "product") {
      const item = products.find((i) => i.id === linkedContext.id);
      return item ? `[产品] ${item.title}\n${item.valueProposition || ""}\n目标用户: ${item.targetUser || ""}`.trim() : "";
    }
    return "";
  }, [linkedContext, ideas, opportunities, projects, products]);

  useEffect(() => {
    void Promise.all([
      listModelConfigs(),
      listChatThreads(),
      listIdeaItems(),
      listCreativeItems(),
      listOpportunitySessions(),
      listProjectItems(),
      listProductItems(),
      listProductHealthSnapshots(undefined),
      listJourneyEvents(undefined, undefined, undefined),
    ]).then(([configs, threadRows, ideaRows, creativeRows, opportunityRows, projectRows, productRows, healthRows, eventRows]) => {
      setHasModel(configs.length > 0);
      setThreads(threadRows);
      setIdeas(ideaRows);
      setCreatives(creativeRows);
      setOpportunities(opportunityRows);
      setProjects(projectRows);
      setProducts(productRows);
      setHealthSnapshots(healthRows);
      setEvents(eventRows);
      if (!selectedProductId && productRows[0]) setSelectedProductId(productRows[0].id);
    }).catch((err) => {
      console.error(err);
      setHasModel(false);
    });
  }, [selectedProductId]);

  useEffect(() => {
    setPageContext?.({
      topic: mode === "chat" ? "general" : "product_view",
      topicLabelZh: mode === "chat" ? "首页" : "产品视角",
      topicLabelEn: mode === "chat" ? "Chat" : "Product View",
      summary: mode === "chat"
        ? (isZh ? "用户在首页与专家沟通，沉淀想法、机会、MVP 和产品方向。" : "User is chatting with experts about ideas, opportunities, MVPs, and products.")
        : (isZh ? "用户正在查看产品大盘，关注生命周期、健康度和近期记录。" : "User is reviewing product dashboard, lifecycle, health, and recent logs."),
      personas: [],
    });
  }, [isZh, mode, setPageContext]);

  useEffect(() => {
    if (!activeThreadId) {
      setMessages([]);
      return;
    }
    const activeThread = threads.find((item) => item.id === activeThreadId);
    if (!activeThread?.messagesJson) {
      setMessages([]);
      return;
    }
    try {
      setMessages(JSON.parse(activeThread.messagesJson));
    } catch {
      setMessages([]);
    }
  }, [activeThreadId, threads]);

  useEffect(() => {
    if (messages.length || streamingContent || streamingReasoning) {
      listEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, streamingContent, streamingReasoning]);

  const selectedProduct = products.find((item) => item.id === selectedProductId) ?? products[0] ?? null;
  const selectedProject = projects.find((item) => item.id === selectedProduct?.sourceProjectId) ?? null;
  const selectedOpportunity = opportunities.find((item) => item.id === selectedProject?.sourceOpportunityId) ?? null;
  const selectedIdea = ideas.find((item) => item.id === selectedOpportunity?.sourceIdeaId) ?? null;
  const selectedHealth = healthSnapshots.find((item) => item.productId === selectedProduct?.id) ?? null;
  const selectedEvents = events.filter((item) => item.productId === selectedProduct?.id).slice(0, 6);

  const productDashboard = useMemo(() => {
    if (!selectedProduct) return null;
    const requirementCount = selectedEvents.filter((item) => item.eventType.includes("requirement")).length;
    return {
      users: selectedProduct.currentUsers,
      revenue: selectedProduct.currentRevenue,
      requirementCount,
      currentStage: selectedProduct.launchStage,
      projectTitle: selectedProject?.title ?? (isZh ? "未关联项目" : "No linked project"),
      healthScore: selectedHealth?.overallHealthScore ?? selectedProduct.healthScore ?? 0,
    };
  }, [isZh, selectedEvents, selectedHealth, selectedProduct, selectedProject]);

  const handleShowExpertProfile = (expertKey?: string) => {
    setExpertProfilePayload({ kind: "expert", expert: getChatExpertByKey(expertKey ?? activeExpertKey, customPresets) });
  };

  const handleSend = async (forcedText?: string) => {
    const text = (forcedText ?? inputVal).trim();
    if (!text || isSending || !hasModel) return;
    setErrorMsg(null);
    setIsSending(true);
    setInputVal("");

    let threadId = activeThreadId;
    let currentMessages: ChatMessage[] = [];

    const userMsg: ChatMessage = { id: `${Date.now()}-user`, role: "user", content: text };
    const assistantPlaceholder: ChatMessage = { id: `${Date.now()}-assistant`, role: "assistant", content: "" };

    try {
      if (!threadId) {
        const titleText = `${isZh ? activeExpert.titleZh : activeExpert.titleEn} · ${text.slice(0, 18)}${text.length > 18 ? "..." : ""}`;
        const initialMessages = [userMsg, assistantPlaceholder];
        const fresh = await createChatThread({
          title: titleText,
          themeKey: activeTopicKey,
          expertKey: activeExpertKey,
          messagesJson: JSON.stringify(initialMessages),
          lastMessagePreview: text.slice(0, 60),
        });
        threadId = fresh.id;
        currentMessages = initialMessages;
        setThreads((curr) => [fresh, ...curr]);
        setActiveThreadId(fresh.id);
        setMessages(initialMessages);
      } else {
        const currentThread = threads.find((item) => item.id === threadId);
        currentMessages = currentThread?.messagesJson ? JSON.parse(currentThread.messagesJson) as ChatMessage[] : [];
        currentMessages = [...currentMessages, userMsg, assistantPlaceholder];
        setMessages(currentMessages);
      }
      setStreamingContent("");
      setStreamingReasoning("");
      streamingReasoningRef.current = "";

      const isBare = activeExpertKey === BARE_EXPERT_KEY;
      const contextBlock =
        isBare || !linkedContextSummary
          ? ""
          : `\n\n${isZh ? "用户已关联的上下文（请结合此摘要进行提问与归纳）：" : "User-attached context (use for questions and synthesis):"}\n${linkedContextSummary}`;
      const sceneBlock =
        isBare || !shouldAppendChatTopicScenario(activeExpert)
          ? ""
          : `\n\n${isZh ? "当前对话场景：" : "Current conversation scenario:"} ${isZh ? activeTopic.titleZh : activeTopic.titleEn}。${isZh ? activeTopic.summaryZh : activeTopic.summaryEn}`;
      const toolsHint = isZh
        ? "\n\n你有能力帮用户保存想法、笔记、机会和项目到本地工作台。当用户提到\"保存\"、\"记录\"、\"记下来\"等意图时，主动调用对应工具。保存成功后告知用户。"
        : "\n\nYou can save ideas, notes, opportunities and projects to the user's local workspace. When they ask to save/record something, proactively call the corresponding tool.";
      const noAdviceConstraint = isZh ? SYSTEM_CONSTRAINT_NO_UNREQUESTED_ADVICE_ZH : SYSTEM_CONSTRAINT_NO_UNREQUESTED_ADVICE_EN;
      const systemPrompt = `${isZh ? activeExpert.systemZh : activeExpert.systemEn}${sceneBlock}${contextBlock}${toolsHint}${noAdviceConstraint}`;
      const streamId = `chat-studio-${threadId}-${Date.now()}`;

      const history = currentMessages.slice(0, -2);
      const apiMessages: Array<{ role: string; content: string }> = [
        { role: "system", content: systemPrompt },
        ...history.map((m) => ({ role: m.role, content: m.content || "" })),
        { role: "user", content: text },
      ];

      const unlisten = await listen<{
        streamId: string;
        event: string;
        delta?: string;
        reasoning?: string;
        content?: string;
        error?: string;
        toolCall?: { name: string; arguments: string; toolCalls?: unknown[]; messages?: unknown[] } | null;
        toolResult?: { name: string; success: boolean; data: unknown } | null;
      }>(
        "model-chat-stream",
        (event) => {
          if (event.payload.streamId !== streamId) return;
          if (event.payload.event === "error") {
            setErrorMsg(event.payload.error ?? "Stream error");
            return;
          }
          if (event.payload.event === "tool_pending" && event.payload.toolCall) {
            const pending = event.payload.toolCall;
            const tcs = (pending.toolCalls ?? []) as Array<{ id: string; function: { name: string; arguments: string } }>;
            const pendingActions: ToolAction[] = tcs.map((tc) => ({
              name: tc.function.name,
              status: "pending" as const,
              arguments: tc.function.arguments,
            }));
            setMessages((prev) => {
              const next = [...prev];
              const last = next[next.length - 1];
              if (last && last.role === "assistant") {
                next[next.length - 1] = {
                  ...last,
                  toolActions: pendingActions,
                  pendingToolData: {
                    toolCalls: pending.toolCalls ?? [],
                    messages: pending.messages ?? [],
                    streamId,
                  },
                };
              }
              return next;
            });
            return;
          }
          if (event.payload.event === "tool_call" && event.payload.toolCall) {
            const tc = event.payload.toolCall;
            setMessages((prev) => {
              const next = [...prev];
              const last = next[next.length - 1];
              if (last && last.role === "assistant") {
                const callingStatus: ToolAction["status"] = "calling";
                const actions = [...(last.toolActions ?? []), { name: tc.name, status: callingStatus }];
                next[next.length - 1] = { ...last, toolActions: actions };
              }
              return next;
            });
            return;
          }
          if (event.payload.event === "tool_result" && event.payload.toolResult) {
            const tr = event.payload.toolResult;
            setMessages((prev) => {
              const next = [...prev];
              const last = next[next.length - 1];
              if (last && last.role === "assistant") {
                const actions = (last.toolActions ?? []).map((a) =>
                  a.name === tr.name ? { ...a, status: (tr.success ? "done" : "error") as ToolAction["status"], result: tr.data } : a
                );
                next[next.length - 1] = { ...last, toolActions: actions };
              }
              return next;
            });
            return;
          }
          if (event.payload.reasoning) {
            streamingReasoningRef.current += event.payload.reasoning;
            setStreamingReasoning((prev) => prev + event.payload.reasoning);
          }
          if (event.payload.event === "done" && event.payload.content != null) {
            setStreamingContent(event.payload.content);
            if (event.payload.reasoning != null) streamingReasoningRef.current = event.payload.reasoning;
          }
          if (event.payload.delta) {
            setStreamingContent((prev) => prev + event.payload.delta);
          }
        },
      );

      const responseText = await streamModelChatCompletion(streamId, {
        system: systemPrompt,
        user: text,
        messages: apiMessages,
        maxTokens: 4096,
        temperature: 0.55,
        tools: CHAT_TOOLS,
        autoExecuteTools: true,
      });
      unlisten();

      const savedReasoning = streamingReasoningRef.current.trim() || undefined;
      streamingReasoningRef.current = "";
      setStreamingContent("");
      setStreamingReasoning("");

      const finalAssistant: ChatMessage = {
        ...assistantPlaceholder,
        content: responseText || "",
        reasoningContent: savedReasoning,
      };
      const nextMessages = [...currentMessages.slice(0, -1), finalAssistant];
      setMessages(nextMessages);

      const updated = await updateChatThread({
        id: threadId,
        messagesJson: JSON.stringify(nextMessages),
        title: threads.find((item) => item.id === threadId)?.title,
        lastMessagePreview: text.slice(0, 60),
        expertKey: activeExpertKey,
        themeKey: activeTopicKey,
      });
      setThreads((curr) => {
        const remaining = curr.filter((item) => item.id !== updated.id);
        return [updated, ...remaining];
      });

      window.dispatchEvent(new CustomEvent("opseeky:workspace-updated"));
      try {
        const [ideaRows, creativeRows, opportunityRows, projectRows, productRows] = await Promise.all([
          listIdeaItems(), listCreativeItems(), listOpportunitySessions(), listProjectItems(), listProductItems(),
        ]);
        setIdeas(ideaRows);
        setCreatives(creativeRows);
        setOpportunities(opportunityRows);
        setProjects(projectRows);
        setProducts(productRows);
      } catch (_) { /* best-effort refresh */ }
    } catch (err) {
      console.error(err);
      setErrorMsg(err instanceof Error ? err.message : String(err));
      streamingReasoningRef.current = "";
      setStreamingContent("");
      setStreamingReasoning("");
    } finally {
      setIsSending(false);
    }
  };

  const handleToolConfirm = async (messageId: string, confirmed: boolean) => {
    const msg = messages.find((m) => m.id === messageId);
    if (!msg?.pendingToolData) return;
    const { toolCalls, messages: ctxMessages, streamId } = msg.pendingToolData;

    const confirmedNames = confirmed
      ? (msg.toolActions ?? []).map((a) => a.name)
      : [];

    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId
          ? {
              ...m,
              toolActions: (m.toolActions ?? []).map((a) => ({
                ...a,
                status: (confirmed ? "calling" : "error") as ToolAction["status"],
              })),
              pendingToolData: undefined,
            }
          : m
      )
    );
    setIsSending(true);
    setStreamingContent("");

    try {
      const unlisten = await listen<{
        streamId: string;
        event: string;
        delta?: string;
        content?: string;
        toolResult?: { name: string; success: boolean; data: unknown } | null;
      }>("model-chat-stream", (event) => {
        if (event.payload.streamId !== streamId) return;
        if (event.payload.event === "tool_result" && event.payload.toolResult) {
          const tr = event.payload.toolResult;
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== messageId) return m;
              const actions = (m.toolActions ?? []).map((a) =>
                a.name === tr.name
                  ? { ...a, status: (tr.success ? "done" : "error") as ToolAction["status"], result: tr.data }
                  : a
              );
              return { ...m, toolActions: actions };
            })
          );
          return;
        }
        if (event.payload.delta) {
          setStreamingContent((prev) => prev + event.payload.delta);
        }
        if (event.payload.event === "done" && event.payload.content != null) {
          setStreamingContent(event.payload.content);
        }
      });

      const content = await confirmChatTools(streamId, {
        toolCalls: toolCalls as unknown[],
        confirmedNames,
        messages: ctxMessages as unknown[],
        maxTokens: 4096,
        temperature: 0.55,
      });
      unlisten();

      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, content: content || m.content } : m
        )
      );
      setStreamingContent("");

      if (activeThreadId) {
        const updatedMessages = messages.map((m) =>
          m.id === messageId ? { ...m, content: content || m.content } : m
        );
        await updateChatThread({
          id: activeThreadId,
          messagesJson: JSON.stringify(updatedMessages),
        });
      }

      window.dispatchEvent(new CustomEvent("opseeky:workspace-updated"));
      try {
        const [ideaRows, creativeRows, opportunityRows, projectRows, productRows] = await Promise.all([
          listIdeaItems(),
          listCreativeItems(),
          listOpportunitySessions(),
          listProjectItems(),
          listProductItems(),
        ]);
        setIdeas(ideaRows);
        setCreatives(creativeRows);
        setOpportunities(opportunityRows);
        setProjects(projectRows);
        setProducts(productRows);
      } catch (_) {
        /* ignore refresh failure, event already dispatched */
      }
    } catch (err) {
      console.error(err);
      setErrorMsg(err instanceof Error ? err.message : String(err));
      setStreamingContent("");
    } finally {
      setIsSending(false);
    }
  };

  const suggestionButtons = chatTopicPresets.slice(0, 5);
  const recentThreads = threads.slice(0, 6);
  const recentIdeas = ideas.slice(0, 5);
  const recentCreatives = creatives.slice(0, 5);

  const confirmMsg = (action: string) => (isZh ? `确定${action}？` : `Confirm ${action}?`);
  const handleRenameThread = async (thread: ChatThread) => {
    const newTitle = window.prompt(isZh ? "重命名对话" : "Rename chat", thread.title);
    if (newTitle == null || newTitle.trim() === "" || newTitle === thread.title) return;
    if (!window.confirm(confirmMsg("重命名"))) return;
    try {
      const updated = await updateChatThread({ id: thread.id, title: newTitle.trim() });
      setThreads((c) => c.map((t) => (t.id === updated.id ? updated : t)));
    } catch (e) {
      console.error(e);
    }
  };
  const handleDeleteThread = (thread: ChatThread) => {
    setErrorMsg(null);
    setPendingDelete({ type: "thread", item: thread });
  };
  const doDeleteThread = async () => {
    if (!pendingDelete || pendingDelete.type !== "thread") return;
    const thread = pendingDelete.item;
    try {
      await deleteChatThread(thread.id);
      setThreads((c) => c.filter((t) => t.id !== thread.id));
      if (activeThreadId === thread.id) setActiveThreadId(null);
      setPendingDelete(null);
    } catch (e) {
      console.error(e);
      setErrorMsg(isZh ? `删除失败：${e instanceof Error ? e.message : String(e)}` : `Delete failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  };
  const handleRenameIdea = async (item: IdeaItem) => {
    const newTitle = window.prompt(isZh ? "重命名想法" : "Rename idea", item.title);
    if (newTitle == null || newTitle.trim() === "" || newTitle === item.title) return;
    if (!window.confirm(confirmMsg("重命名"))) return;
    try {
      await updateIdeaItem({ id: item.id, title: newTitle.trim() });
      setIdeas((c) => c.map((i) => (i.id === item.id ? { ...i, title: newTitle.trim() } : i)));
    } catch (e) {
      console.error(e);
    }
  };
  const handleDeleteIdea = (item: IdeaItem) => {
    setErrorMsg(null);
    setPendingDelete({ type: "idea", item });
  };
  const doDeleteIdea = async () => {
    if (!pendingDelete || pendingDelete.type !== "idea") return;
    const item = pendingDelete.item;
    try {
      await deleteIdeaItem(item.id);
      setIdeas((c) => c.filter((i) => i.id !== item.id));
      setPendingDelete(null);
    } catch (e) {
      console.error(e);
      setErrorMsg(isZh ? `删除失败：${e instanceof Error ? e.message : String(e)}` : `Delete failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  };
  const handleRenameCreative = async (item: CreativeItem) => {
    const newTitle = window.prompt(isZh ? "重命名创意" : "Rename creative", item.title);
    if (newTitle == null || newTitle.trim() === "" || newTitle === item.title) return;
    if (!window.confirm(confirmMsg("重命名"))) return;
    try {
      await updateCreativeItem({ id: item.id, title: newTitle.trim() });
      setCreatives((c) => c.map((i) => (i.id === item.id ? { ...i, title: newTitle.trim() } : i)));
    } catch (e) {
      console.error(e);
    }
  };
  const handleDeleteCreative = (item: CreativeItem) => {
    setErrorMsg(null);
    setPendingDelete({ type: "creative", item });
  };
  const doDeleteCreative = async () => {
    if (!pendingDelete || pendingDelete.type !== "creative") return;
    const item = pendingDelete.item;
    try {
      await deleteCreativeItem(item.id);
      setCreatives((c) => c.filter((i) => i.id !== item.id));
      setPendingDelete(null);
    } catch (e) {
      console.error(e);
      setErrorMsg(isZh ? `删除失败：${e instanceof Error ? e.message : String(e)}` : `Delete failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  };
  const confirmDeleteModalTitle = useMemo(() => {
    if (!pendingDelete) return "";
    const name = pendingDelete.type === "thread" ? pendingDelete.item.title : pendingDelete.item.title;
    const short = name.length > 20 ? `${name.slice(0, 18)}…` : name;
    if (pendingDelete.type === "thread") return isZh ? `删除对话「${short}」？` : `Delete chat "${short}"?`;
    if (pendingDelete.type === "idea") return isZh ? `删除想法「${short}」？` : `Delete idea "${short}"?`;
    return isZh ? `删除创意「${short}」？` : `Delete creative "${short}"?`;
  }, [pendingDelete, isZh]);
  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    if (pendingDelete.type === "thread") void doDeleteThread();
    else if (pendingDelete.type === "idea") void doDeleteIdea();
    else void doDeleteCreative();
  };

  return (
    <div className="immersive-workspace">
      {!activeThreadId ? (
        <div className="workspace-stack workspace-stack--chat-home">
          <div className="detail-tab-strip">
            <button className={`detail-tab ${mode === "chat" ? "is-active" : ""}`} onClick={() => setMode("chat")}>
              {isZh ? "对话" : "Chat"}
            </button>
            <button className={`detail-tab ${mode === "product" ? "is-active" : ""}`} onClick={() => setMode("product")}>
              {isZh ? "产品视角" : "Product View"}
            </button>
          </div>

          {!hasModel ? (
            <div className="panel preview-banner">
              <div>
                <strong>{isZh ? "请先配置模型" : "Model required"}</strong>
                <p>{isZh ? "前往设置填写模型地址和 Key 后，即可开始对话与分析。" : "Configure a model endpoint and key in Settings before chatting."}</p>
              </div>
            </div>
          ) : null}

          {mode === "chat" ? (
            <>
              <div className="chat-home-main chat-home-main--centered">
                <div className="chat-home-hero chat-home-hero--centered">
                  <div className="chat-home-logo-wrap">
                    <img src="/opseeky-logo.svg" alt="OpSeeky" />
                  </div>
                  <div className="chat-home-brand-text">
                    <h2>OpSeeky</h2>
                    <p className="chat-home-slogan">{isZh ? "创业陪伴型 Agent 桌面，从想法到机会到产品持续推进。" : "A venture companion desktop for moving from idea to opportunity to product."}</p>
                    <p className="chat-home-tagline">{isZh ? "用聊天梳理思路，用顾问共创成文" : "Use chat to clarify ideas, use advisors to co-create."}</p>
                  </div>
                  <button type="button" className="icon-btn chat-home-hero-info" onClick={() => handleShowExpertProfile()} title={isZh ? "查看当前顾问设定" : "Current advisor"}>
                    <Info size={16} />
                  </button>
                </div>

                <div className="scenario-strip scenario-strip--centered scenario-strip--rect">
                  {suggestionButtons.map((item) => (
                    <button
                      key={item.key}
                      className={`scenario-chip ${activeTopicKey === item.key ? "is-active" : ""}`}
                      onClick={() => {
                        setActiveTopicKey(item.key);
                        setActiveExpertKey(getDefaultExpertKeyForTopic(item.key));
                      }}
                    >
                      {isZh ? item.titleZh : item.titleEn}
                    </button>
                  ))}
                </div>

                <div className="chat-home-input-bar">
                  <textarea
                    className="chat-home-input-field"
                    placeholder={activeExpertKey === BARE_EXPERT_KEY ? (isZh ? "输入你想说的，直接与 AI 对话…" : "Type your message to chat with AI…") : (isZh ? activeTopic.placeholderZh : activeTopic.placeholderEn)}
                    value={inputVal}
                    onChange={(e) => setInputVal(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void handleSend();
                      }
                    }}
                    rows={5}
                  />
                  <div className="chat-home-input-footer">
                    <div className="chat-home-advisor-pill-wrap" ref={advisorDropdownRef}>
                      <button
                        type="button"
                        className="chat-home-advisor-pill"
                        onClick={(e) => { e.stopPropagation(); setAdvisorDropdownOpen((o) => !o); setArchivePickerOpen(false); }}
                        aria-expanded={advisorDropdownOpen}
                      >
                        <span>{isZh ? activeExpert.titleZh : activeExpert.titleEn}</span>
                        <ChevronDown size={14} className={advisorDropdownOpen ? "chevron-open" : ""} />
                      </button>
                      {advisorDropdownOpen && (
                        <div className="chat-home-advisor-dropdown">
                          {experts.map((ex) => (
                            <button
                              key={ex.key}
                              type="button"
                              className={`chat-home-advisor-option ${ex.key === activeExpertKey ? "is-active" : ""}`}
                              onClick={() => { setActiveExpertKey(ex.key); setAdvisorDropdownOpen(false); }}
                            >
                              {isZh ? ex.titleZh : ex.titleEn}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="chat-home-archive-wrap" ref={archivePickerRef}>
                      {linkedContextLabel ? (
                        <span className="chat-home-linked-pill">
                          <button
                            type="button"
                            className="chat-home-linked-pill-toggle"
                            onClick={(e) => { e.stopPropagation(); setArchivePickerOpen((o) => !o); setAdvisorDropdownOpen(false); }}
                            title={isZh ? "切换档案" : "Switch archive"}
                          >
                            <span title={linkedContextLabel.full}>{linkedContextLabel.full}</span>
                            <ChevronDown size={14} className={archivePickerOpen ? "chevron-open" : ""} />
                          </button>
                          <button type="button" className="chat-home-linked-clear" onClick={() => setLinkedContext(null)} aria-label={isZh ? "取消关联" : "Unlink"}>
                            <X size={12} />
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="chat-home-archive-link"
                          onClick={(e) => { e.stopPropagation(); setArchivePickerOpen((o) => !o); setAdvisorDropdownOpen(false); }}
                        >
                          {isZh ? "选择档案" : "Select archive"}
                          <ChevronDown size={14} className={archivePickerOpen ? "chevron-open" : ""} />
                        </button>
                      )}
                      {archivePickerOpen && (
                        <div className="chat-home-archive-picker">
                          <div className="chat-home-archive-group">
                            <span className="chat-home-archive-group-title">{isZh ? "想法" : "Ideas"}</span>
                            {ideas.length === 0 ? <span className="chat-home-archive-empty">{isZh ? "暂无" : "None"}</span> : ideas.map((i) => (
                              <button key={i.id} type="button" className="chat-home-archive-item" onClick={() => { setLinkedContext({ type: "idea", id: i.id }); setArchivePickerOpen(false); }}>{i.title}</button>
                            ))}
                          </div>
                          <div className="chat-home-archive-group">
                            <span className="chat-home-archive-group-title">{isZh ? "机会" : "Opportunities"}</span>
                            {opportunities.length === 0 ? <span className="chat-home-archive-empty">{isZh ? "暂无" : "None"}</span> : opportunities.map((o) => (
                              <button key={o.id} type="button" className="chat-home-archive-item" onClick={() => { setLinkedContext({ type: "opportunity", id: o.id }); setArchivePickerOpen(false); }}>{o.title}</button>
                            ))}
                          </div>
                          <div className="chat-home-archive-group">
                            <span className="chat-home-archive-group-title">{isZh ? "项目" : "Projects"}</span>
                            {projects.length === 0 ? <span className="chat-home-archive-empty">{isZh ? "暂无" : "None"}</span> : projects.map((p) => (
                              <button key={p.id} type="button" className="chat-home-archive-item" onClick={() => { setLinkedContext({ type: "project", id: p.id }); setArchivePickerOpen(false); }}>{p.title}</button>
                            ))}
                          </div>
                          <div className="chat-home-archive-group">
                            <span className="chat-home-archive-group-title">{isZh ? "产品" : "Products"}</span>
                            {products.length === 0 ? <span className="chat-home-archive-empty">{isZh ? "暂无" : "None"}</span> : products.map((p) => (
                              <button key={p.id} type="button" className="chat-home-archive-item" onClick={() => { setLinkedContext({ type: "product", id: p.id }); setArchivePickerOpen(false); }}>{p.title}</button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="chat-home-send-btn"
                      onClick={() => void handleSend()}
                      disabled={!inputVal.trim() || !hasModel || isSending}
                      title={isZh ? "发送" : "Send"}
                    >
                      {isSending ? <RefreshCw size={20} className="spin" /> : <Send size={20} />}
                    </button>
                  </div>
                </div>

                <p className="chat-home-scroll-hint">
                  {isZh ? "下滑查看最近聊天、想法与创意" : "Scroll down for recent chats, ideas & creatives"}
                </p>

                <div className={`chat-home-bottom-slider ${bottomHistoryExpanded ? "is-expanded" : ""}`}>
                  <button
                    type="button"
                    className="chat-home-bottom-toggle"
                    onClick={() => setBottomHistoryExpanded((e) => !e)}
                    aria-expanded={bottomHistoryExpanded}
                  >
                    <History size={14} />
                    {isZh ? "最近聊天 · 想法 · 创意" : "Recent chats · Ideas · Creatives"}
                    {bottomHistoryExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                  <div className="chat-home-bottom-trays">
                    <div className="chat-home-tray">
                      <h4>{isZh ? "最近聊天" : "Recent Chats"}</h4>
                      <ul className="chat-home-tray-list">
                        {recentThreads.map((thread) => (
                          <li key={thread.id} className="chat-home-tray-item">
                            <button type="button" className="tray-item-title" onClick={() => setActiveThreadId(thread.id)}>{thread.title}</button>
                            <div className="tray-item-actions">
                              <button type="button" className="icon-btn btn-sm" onClick={(e) => { e.stopPropagation(); handleRenameThread(thread); }} title={isZh ? "重命名" : "Rename"}>重命名</button>
                              <button type="button" className="icon-btn btn-sm danger" onClick={(e) => { e.stopPropagation(); handleDeleteThread(thread); }} title={isZh ? "删除" : "Delete"}>删除</button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="chat-home-tray">
                      <h4>{isZh ? "想法" : "Ideas"}</h4>
                      <ul className="chat-home-tray-list">
                        {recentIdeas.map((item) => (
                          <li key={item.id} className="chat-home-tray-item">
                            <button type="button" className="tray-item-title" onClick={() => navigate("/ideas")}>{item.title}</button>
                            <div className="tray-item-actions">
                              <button type="button" className="icon-btn btn-sm" onClick={(e) => { e.stopPropagation(); handleRenameIdea(item); }}>{isZh ? "重命名" : "Rename"}</button>
                              <button type="button" className="icon-btn btn-sm danger" onClick={(e) => { e.stopPropagation(); handleDeleteIdea(item); }}>{isZh ? "删除" : "Delete"}</button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="chat-home-tray">
                      <h4>{isZh ? "创意" : "Creatives"}</h4>
                      <ul className="chat-home-tray-list">
                        {recentCreatives.map((item) => (
                          <li key={item.id} className="chat-home-tray-item">
                            <button type="button" className="tray-item-title">{item.title}</button>
                            <div className="tray-item-actions">
                              <button type="button" className="icon-btn btn-sm" onClick={(e) => { e.stopPropagation(); handleRenameCreative(item); }}>{isZh ? "重命名" : "Rename"}</button>
                              <button type="button" className="icon-btn btn-sm danger" onClick={(e) => { e.stopPropagation(); handleDeleteCreative(item); }}>{isZh ? "删除" : "Delete"}</button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="panel">
                <div className="panel-header">
                  <h2>{isZh ? "产品聚焦视角" : "Product Focus View"}</h2>
                  <p>{isZh ? "从产品切面查看当前阶段、来源链路、健康度与近期记录。" : "Review the current stage, origin chain, health, and recent logs from the product slice."}</p>
                </div>
                <div className="scenario-strip">
                  {products.length ? products.map((item) => (
                    <button
                      key={item.id}
                      className={`scenario-chip ${selectedProduct?.id === item.id ? "is-active" : ""}`}
                      onClick={() => setSelectedProductId(item.id)}
                    >
                      {item.title}
                    </button>
                  )) : (
                    <div className="empty-list" style={{ width: "100%" }}>{isZh ? "还没有产品。先从项目或产品页面创建一个预览产品。" : "No products yet. Create one from Projects or Products first."}</div>
                  )}
                </div>
              </div>

              {selectedProduct && productDashboard ? (
                <>
                  <div className="metric-grid">
                    <div className="metric-tile">
                      <span>{isZh ? "当前阶段" : "Current Stage"}</span>
                      <strong>{productDashboard.currentStage}</strong>
                    </div>
                    <div className="metric-tile">
                      <span>{isZh ? "当前用户数" : "Users"}</span>
                      <strong>{productDashboard.users}</strong>
                    </div>
                    <div className="metric-tile">
                      <span>{isZh ? "当前收益" : "Revenue"}</span>
                      <strong>{productDashboard.revenue}</strong>
                    </div>
                    <div className="metric-tile">
                      <span>{isZh ? "健康分" : "Health"}</span>
                      <strong><Activity size={14} /> {productDashboard.healthScore}</strong>
                    </div>
                  </div>

                  <div className="product-detail-grid">
                    <div className="panel">
                      <div className="panel-header">
                        <h2>{selectedProduct.title}</h2>
                        <p>{selectedProduct.valueProposition || (isZh ? "补充产品定位与价值主张。" : "Add positioning and value proposition.")}</p>
                      </div>
                      <div className="status-list">
                        <div className="status-item">
                          <div><strong>{isZh ? "目标用户" : "Target User"}</strong></div>
                          <span>{selectedProduct.targetUser || "--"}</span>
                        </div>
                        <div className="status-item">
                          <div><strong>{isZh ? "来源项目" : "Source Project"}</strong></div>
                          <span>{productDashboard.projectTitle}</span>
                        </div>
                        <div className="status-item">
                          <div><strong>{isZh ? "近期状态" : "Recent Status"}</strong></div>
                          <span>{selectedProduct.recentStatusSummary || "--"}</span>
                        </div>
                        <div className="status-item">
                          <div><strong>{isZh ? "链路概览" : "Lifecycle"}</strong></div>
                          <span>{[selectedIdea?.title, selectedOpportunity?.title, selectedProject?.title, selectedProduct.title].filter(Boolean).join(" -> ")}</span>
                        </div>
                      </div>
                      <div className="card-actions card-actions-start">
                        <button className="btn btn-primary" onClick={() => navigate(`/products/${selectedProduct.id}`)}>
                          {isZh ? "打开产品详情" : "Open Product Detail"}
                        </button>
                      </div>
                    </div>

                    <div className="stack-side-panel">
                      <div className="panel">
                        <div className="panel-header">
                          <h2>{isZh ? "健康切面" : "Health Slice"}</h2>
                        </div>
                        <div className="timeline-list">
                          <div className="timeline-item">
                            <div>
                              <strong>{isZh ? "阶段健康" : "Stage Health"}</strong>
                              <small>{selectedHealth?.summary || selectedProduct.healthSummary || "--"}</small>
                            </div>
                            <span className="tag tag-gray">{selectedHealth?.overallHealthScore ?? selectedProduct.healthScore ?? "--"}</span>
                          </div>
                        </div>
                      </div>

                      <div className="panel">
                        <div className="panel-header">
                          <h2>{isZh ? "近期记录" : "Recent Logs"}</h2>
                        </div>
                        <div className="timeline-list">
                          {selectedEvents.length ? selectedEvents.map((item) => (
                            <div key={item.id} className="timeline-item">
                              <div>
                                <strong>{item.eventTitle}</strong>
                                <small>{item.createdAt}</small>
                              </div>
                              <span className="tag tag-gray">{item.eventType}</span>
                            </div>
                          )) : <div className="empty-list">{isZh ? "暂无产品记录。" : "No product logs yet."}</div>}
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              ) : null}
            </>
          )}
        </div>
      ) : (
        <div className="active-chat-container">
          <div className="active-chat-scroll">
            <header className="active-chat-header">
              <div className="active-chat-header-left">
                <button type="button" className="ghost-btn" onClick={() => setActiveThreadId(null)} title={isZh ? "返回首页" : "Back to home"}>
                  <ArrowLeft size={16} />
                </button>
                <span className="active-chat-header-title">
                  {activeThreadId ? (threads.find((t) => t.id === activeThreadId)?.title ?? (isZh ? "首页" : "Chat")) : (isZh ? "首页" : "Chat")}
                </span>
              </div>
              <div className="header-actions">
              <span className="pill">{isZh ? getChatExpertByKey(threads.find((item) => item.id === activeThreadId)?.expertKey || "opc_solo_mentor", customPresets).titleZh : getChatExpertByKey(threads.find((item) => item.id === activeThreadId)?.expertKey || "opc_solo_mentor", customPresets).titleEn}</span>
              <button type="button" className="chat-studio-expert-info" onClick={() => handleShowExpertProfile(threads.find((item) => item.id === activeThreadId)?.expertKey)}>
                <Info size={16} />
              </button>
              <button
                type="button"
                className="ghost-btn active-chat-header-action"
                onClick={() => {
                  if (!window.confirm(isZh ? "确定开始新会话？当前对话将保留在列表中。" : "Start a new session? Current conversation will remain in the list.")) return;
                  setActiveThreadId(null);
                }}
                title={isZh ? "新建会话" : "New session"}
              >
                <MessageSquarePlus size={16} />
                <span>{isZh ? "新建会话" : "New session"}</span>
              </button>
              <button
                type="button"
                className="ghost-btn active-chat-header-action"
                onClick={() => {
                  if (!activeThreadId) return;
                  if (!window.confirm(isZh ? "确定删除当前对话？删除后不可恢复。" : "Delete this conversation? This cannot be undone.")) return;
                  void (async () => {
                    try {
                      await deleteChatThread(activeThreadId);
                      setThreads((c) => c.filter((t) => t.id !== activeThreadId));
                      setActiveThreadId(null);
                    } catch (e) {
                      setErrorMsg(isZh ? `删除失败：${e instanceof Error ? e.message : String(e)}` : `Delete failed: ${e instanceof Error ? e.message : String(e)}`);
                    }
                  })();
                }}
                title={isZh ? "清理对话" : "Clear conversation"}
              >
                <Trash2 size={16} />
                <span>{isZh ? "清理对话" : "Clear"}</span>
              </button>
              </div>
            </header>

            <div className="chat-list">
            {messages.map((message, index) => {
              const isLastAssistant = index === messages.length - 1 && message.role === "assistant";
              const isStreaming = isLastAssistant && isSending;
              const showTypingOnly = isStreaming && !streamingContent && !streamingReasoning;
              return (
                <div key={message.id} className={`chat-bubble-row ${message.role === "user" ? "is-user" : ""}`}>
                  <div className={`chat-avatar ${message.role === "user" ? "avatar-user" : "avatar-expert"}`}>
                    {message.role === "user" ? <User size={18} /> : <img src="/opseeky-logo.svg" alt="" className="chat-avatar-img" />}
                  </div>
                  <div className={`chat-message-content ${showTypingOnly ? "chat-message-typing" : ""}`}>
                    {message.role === "assistant" && isStreaming ? (
                      <>
                        <details className="global-chat-reasoning-details" open>
                          <summary className="global-chat-reasoning-summary">{isZh ? "思考过程" : "Thinking"}</summary>
                          <pre className="global-chat-reasoning-pre">{streamingReasoning || (isZh ? "思考中…" : "Thinking…")}</pre>
                        </details>
                        <div className="chat-md-stream-wrap">
                          <ChatMarkdownContent content={streamingContent} />
                          {isSending ? <span className="persona-chat-caret" /> : null}
                        </div>
                      </>
                    ) : (
                      <>
                        {message.role === "assistant" && (
                          <details className="global-chat-reasoning-details">
                            <summary className="global-chat-reasoning-summary">{isZh ? "思考过程" : "Thinking"}</summary>
                            <pre className="global-chat-reasoning-pre">{message.reasoningContent?.trim() || (isZh ? "（该回复无思考过程）" : "(No thinking for this reply)")}</pre>
                          </details>
                        )}
                        {message.role === "assistant" && message.toolActions && message.toolActions.length > 0 && (
                          <div className="global-chat-tool-actions">
                            {message.toolActions.map((ta, ti) => (
                              <span key={ti} className={`global-chat-tool-chip global-chat-tool-chip--${ta.status}`}>
                                {ta.status === "calling" ? <Loader2 size={12} className="spin" /> : ta.status === "done" ? <CheckCircle2 size={12} /> : ta.status === "pending" ? <Zap size={12} /> : <AlertCircle size={12} />}
                                {getToolLabel(ta.name, isZh)}
                              </span>
                            ))}
                          </div>
                        )}
                        {message.pendingToolData && (
                          <div className="tool-confirm-card">
                            <div className="tool-confirm-header">
                              <Zap size={14} />
                              <span>{isZh ? "AI 想要执行以下操作" : "AI wants to perform the following actions"}</span>
                            </div>
                            <div className="tool-confirm-items">
                              {(message.toolActions ?? []).filter((a) => a.status === "pending").map((a, i) => {
                                let detail = "";
                                try { const p = JSON.parse(a.arguments ?? "{}"); detail = p.title || p.name || p.query || ""; } catch { /* skip */ }
                                return (
                                  <div key={i} className="tool-confirm-item">
                                    <Zap size={12} />
                                    <span className="tool-confirm-name">{getToolLabel(a.name, isZh)}</span>
                                    {detail && <span className="tool-confirm-detail">{detail}</span>}
                                  </div>
                                );
                              })}
                            </div>
                            <div className="tool-confirm-actions">
                              <button className="btn btn-primary btn-sm" onClick={() => void handleToolConfirm(message.id, true)} disabled={isSending}>
                                <CheckCircle2 size={14} /> {isZh ? "确认执行" : "Confirm"}
                              </button>
                              <button className="btn btn-ghost btn-sm" onClick={() => void handleToolConfirm(message.id, false)} disabled={isSending}>
                                {isZh ? "取消" : "Cancel"}
                              </button>
                            </div>
                          </div>
                        )}
                        <ChatMessageMarkdownBlock content={message.content} isZh={isZh} showCopyMd />
                      </>
                    )}
                  </div>
                </div>
              );
            })}
              <div ref={listEndRef} />
            </div>
          </div>

          <div className="chat-input-area">
            <div className="hero-composer hero-composer--compact">
              <textarea
                placeholder={isZh ? "继续提问、追问或记录你的新想法..." : "Continue the conversation..."}
                value={inputVal}
                onChange={(event) => setInputVal(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void handleSend();
                  }
                }}
                disabled={!hasModel || isSending}
              />
              <div className="hero-composer-footer" style={{ justifyContent: "space-between" }}>
                <span className="tag tag-gray"><Bot size={12} /> {isZh ? activeExpert.titleZh : activeExpert.titleEn}</span>
                <button className="btn btn-primary" onClick={() => void handleSend()} disabled={!inputVal.trim() || !hasModel || isSending}>
                  {isSending ? <RefreshCw size={14} className="spin" /> : <Send size={14} />}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {errorMsg ? <div className="error-text" style={{ marginTop: 16 }}>{errorMsg}</div> : null}
      <RoleProfileModal isZh={isZh} payload={expertProfilePayload} onClose={() => setExpertProfilePayload(null)} />

      {pendingDelete ? (
        <div
          className="confirm-delete-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-title"
          onClick={() => setPendingDelete(null)}
        >
          <div className="confirm-delete-modal" onClick={(e) => e.stopPropagation()}>
            <h2 id="confirm-delete-title" className="confirm-delete-title">{confirmDeleteModalTitle}</h2>
            <p className="confirm-delete-hint">{isZh ? "删除后不可恢复。" : "This cannot be undone."}</p>
            <div className="confirm-delete-actions">
              <button type="button" className="btn" onClick={() => setPendingDelete(null)}>
                {isZh ? "取消" : "Cancel"}
              </button>
              <button type="button" className="btn btn-primary danger" onClick={handleConfirmDelete}>
                {isZh ? "确定删除" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

