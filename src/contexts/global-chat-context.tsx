import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { listen } from "@tauri-apps/api/event";

export type PageTopic =
  | "ideas_list"
  | "idea_detail"
  | "opportunities_list"
  | "opportunity_detail"
  | "projects_list"
  | "project_detail"
  | "products_list"
  | "product_detail"
  | "product_view"
  | "quick_analysis"
  | "deep_analysis"
  | "general";

export type PersonaOption = {
  id: string;
  name: string;
  occupation: string;
  type: string;
};

export type SelectedRole =
  | { type: "advisor" }
  | { type: "persona"; personaId: string; name: string; occupation: string }
  | { type: "expert"; expertKey: string; titleZh: string; titleEn: string };

export type ToolAction = {
  name: string;
  status: "calling" | "done" | "error" | "pending";
  result?: unknown;
  arguments?: string;
};

export type PendingToolData = {
  toolCalls: unknown[];
  messages: unknown[];
  streamId: string;
  configId?: string;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  reasoning?: string;
  toolActions?: ToolAction[];
  pendingToolData?: PendingToolData;
};

export type PageContext = {
  topic: PageTopic;
  topicLabelZh: string;
  topicLabelEn: string;
  summary: string;
  personas: PersonaOption[];
  opportunityId?: string;
};

const defaultContext: PageContext = {
  topic: "general",
  topicLabelZh: "工作台",
  topicLabelEn: "Workspace",
  summary: "",
  personas: [],
};

export type PersonaChatState = { messages: ChatMessage[]; streaming: string };

export type ChatExpertPreset = import("../prompts/types").ChatExpertPreset;

export type GlobalChatContextValue = {
  pageContext: PageContext;
  setPageContext: (ctx: Partial<PageContext>) => void;
  isOpen: boolean;
  setOpen: (open: boolean) => void;
  view: "role-select" | "chat";
  selectedRole: SelectedRole | null;
  messages: ChatMessage[];
  advisorStreaming: string;
  customPresets: ChatExpertPreset[];
  selectRole: (role: SelectedRole) => void;
  goBack: () => void;
  sendMessage: (content: string) => Promise<void>;
  setMessages: (messages: ChatMessage[]) => void;
  getPersonaChatState: (opportunityId: string, personaId: string) => PersonaChatState;
  sendPersonaMessage: (opportunityId: string, personaId: string, content: string) => Promise<void>;
  confirmPendingTools: (messageId: string, confirmed: boolean) => Promise<void>;
};

const GlobalChatContext = createContext<GlobalChatContextValue | null>(null);

function personaKey(opportunityId: string, personaId: string): string {
  return `${opportunityId}:${personaId}`;
}

function advisorSessionKey(topic: PageTopic, opportunityId?: string): string {
  return `${topic}-${opportunityId ?? "general"}`;
}

export function GlobalChatProvider({ children }: { children: ReactNode }) {
  const [pageContext, setPageContextState] = useState<PageContext>(defaultContext);
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<"role-select" | "chat">("role-select");
  const [selectedRole, setSelectedRole] = useState<SelectedRole | null>(null);
  const [sessionMessages, setSessionMessages] = useState<Record<string, ChatMessage[]>>({});
  const [personaMessages, setPersonaMessages] = useState<Record<string, ChatMessage[]>>({});
  const [personaStreaming, setPersonaStreamingState] = useState<Record<string, string>>({});
  const [advisorStreaming, setAdvisorStreaming] = useState("");
  const [customRoles, setCustomRoles] = useState<Array<{ id: string; name: string; systemPrompt: string; description: string; createdAt?: string; updatedAt?: string }>>([]);
  const streamUnlistenRef = useRef<(() => void) | null>(null);
  const advisorStreamUnlistenRef = useRef<(() => void) | null>(null);
  const advisorStreamBufferRef = useRef("");
  const advisorRafRef = useRef<number | null>(null);
  const advisorReasoningRef = useRef("");
  const personaStreamBufferRef = useRef<Record<string, string>>({});
  const personaRafRef = useRef<number | null>(null);
  const personaReasoningRef = useRef("");

  const sessionKey = useMemo(
    () => advisorSessionKey(pageContext.topic, pageContext.opportunityId),
    [pageContext.topic, pageContext.opportunityId],
  );

  useEffect(() => {
    import("../lib/storage-api").then(({ listCustomRoles }) => {
      listCustomRoles().then(setCustomRoles).catch(() => {});
    });
  }, []);

  const customPresets = useMemo(() => {
    return customRoles.map((r) => ({
      key: `custom-${r.id}`,
      titleZh: r.name,
      titleEn: r.name,
      descriptionZh: r.description || "",
      descriptionEn: r.description || "",
      systemZh: r.systemPrompt,
      systemEn: r.systemPrompt,
      source: "custom" as const,
      category: "product" as const,
      customRoleId: r.id,
    }));
  }, [customRoles]);

  const flushAdvisorStream = useCallback(() => {
    advisorRafRef.current = null;
    setAdvisorStreaming(advisorStreamBufferRef.current);
  }, []);
  const scheduleAdvisorStreamFlush = useCallback(() => {
    if (advisorRafRef.current != null) return;
    advisorRafRef.current = requestAnimationFrame(() => flushAdvisorStream());
  }, [flushAdvisorStream]);

  const flushPersonaStream = useCallback(() => {
    personaRafRef.current = null;
    setPersonaStreamingState((prev) => ({ ...prev, ...personaStreamBufferRef.current }));
  }, []);
  const schedulePersonaStreamFlush = useCallback(() => {
    if (personaRafRef.current != null) return;
    personaRafRef.current = requestAnimationFrame(() => flushPersonaStream());
  }, [flushPersonaStream]);

  const messages =
    selectedRole && (selectedRole.type === "advisor" || selectedRole.type === "expert")
      ? sessionMessages[sessionKey] ?? []
      : [];

  const setMessagesState = useCallback(
    (next: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])) => {
      if (!selectedRole || (selectedRole.type !== "advisor" && selectedRole.type !== "expert")) return;
      setSessionMessages((prev) => {
        const current = prev[sessionKey] ?? [];
        const nextList = typeof next === "function" ? next(current) : next;
        return { ...prev, [sessionKey]: nextList };
      });
    },
    [selectedRole, sessionKey],
  );

  const setPageContext = useCallback((ctx: Partial<PageContext>) => {
    setPageContextState((prev) => ({ ...prev, ...ctx }));
  }, []);

  const setOpen = useCallback((open: boolean) => {
    setIsOpen(open);
    if (!open) {
      setView("role-select");
      setSelectedRole(null);
    }
  }, []);

  const selectRole = useCallback((role: SelectedRole) => {
    setSelectedRole(role);
    setView("chat");
  }, []);

  const goBack = useCallback(() => {
    setView("role-select");
    setSelectedRole(null);
  }, []);


  const getPersonaChatState = useCallback((opportunityId: string, personaId: string): PersonaChatState => {
    const key = personaKey(opportunityId, personaId);
    return {
      messages: personaMessages[key] ?? [],
      streaming: personaStreaming[key] ?? "",
    };
  }, [personaMessages, personaStreaming]);

  const setPersonaStreaming = useCallback(
    (opportunityId: string, personaId: string, content: string | ((prev: string) => string)) => {
      const key = personaKey(opportunityId, personaId);
      setPersonaStreamingState((prev) => ({
        ...prev,
        [key]: typeof content === "function" ? content(prev[key] ?? "") : content,
      }));
    },
    []
  );

  const sendPersonaMessage = useCallback(
    async (opportunityId: string, personaId: string, content: string) => {
      const text = content.trim();
      if (!text) return;
      const key = personaKey(opportunityId, personaId);
      const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: "user", content: text };
      setPersonaMessages((prev) => ({ ...prev, [key]: [...(prev[key] ?? []), userMsg] }));
      const assistantId = `a-${Date.now()}`;
      setPersonaMessages((prev) => ({
        ...prev,
        [key]: [...(prev[key] ?? []), { id: assistantId, role: "assistant", content: "" }],
      }));
      setPersonaStreaming(opportunityId, personaId, "");

      try {
        const { getOpportunitySession, streamModelChatCompletion } = await import("../lib/storage-api");
        const { parsePersonaFromStep3, buildPersonaSystemPrompt } = await import("../lib/persona-chat");
        const session = await getOpportunitySession(opportunityId);
        if (!session) throw new Error("Session not found");
        const data = (() => {
          try {
            const parsed = JSON.parse(session.dataJson) as Record<string, unknown>;
            return parsed && typeof parsed === "object" ? parsed : {};
          } catch {
            return {};
          }
        })();
        const persona = parsePersonaFromStep3(data.step_3, personaId);
        if (!persona) throw new Error("Persona not found");
        const isZh = true;
        const systemPrompt = buildPersonaSystemPrompt(persona, isZh);
        const streamId = `persona-${opportunityId}-${personaId}-${Date.now()}`;
        personaReasoningRef.current = "";

        const list = personaMessages[key] ?? [];
        const apiMessages: Array<{ role: string; content: string }> = [
          { role: "system", content: systemPrompt },
          ...list.map((m) => ({ role: m.role, content: m.content || "" })),
          { role: "user", content: text },
        ];

        const unlisten = await listen<{
          streamId: string;
          event: string;
          delta?: string;
          content?: string;
          reasoning?: string;
        }>("model-chat-stream", (event) => {
          if (event.payload.streamId !== streamId) return;
          if (event.payload.event === "error") return;
          if (event.payload.event === "done" && event.payload.content != null) {
            delete personaStreamBufferRef.current[key];
            if (event.payload.reasoning != null) personaReasoningRef.current = event.payload.reasoning;
            setPersonaStreaming(opportunityId, personaId, event.payload.content);
            return;
          }
          if (event.payload.event === "reasoning" && event.payload.reasoning) {
            personaReasoningRef.current += event.payload.reasoning;
            return;
          }
          if (event.payload.delta) {
            personaStreamBufferRef.current[key] = (personaStreamBufferRef.current[key] ?? "") + event.payload.delta;
            schedulePersonaStreamFlush();
          }
        });
        streamUnlistenRef.current = unlisten;

        const fullContent = await streamModelChatCompletion(streamId, {
          system: systemPrompt,
          user: text,
          messages: apiMessages,
          maxTokens: 1024,
          temperature: 0.6,
        });
        streamUnlistenRef.current?.();
        streamUnlistenRef.current = null;

        const finalContent = (fullContent || "").trim();
        const reasoning = personaReasoningRef.current.trim() || undefined;
        personaReasoningRef.current = "";
        setPersonaStreaming(opportunityId, personaId, "");
        setPersonaMessages((prev) => {
          const list = prev[key] ?? [];
          const next = [...list];
          const last = next[next.length - 1];
          if (last && last.role === "assistant") next[next.length - 1] = { ...last, content: finalContent, reasoning };
          return { ...prev, [key]: next };
        });
      } catch (e) {
        const isZhLang = true;
        personaReasoningRef.current = "";
        setPersonaStreaming(opportunityId, personaId, "");
        setPersonaMessages((prev) => {
          const list = prev[key] ?? [];
          const next = [...list];
          const last = next[next.length - 1];
          const errMsg = e instanceof Error ? e.message : String(e);
          if (last && last.role === "assistant")
            next[next.length - 1] = { ...last, content: isZhLang ? `回复失败：${errMsg}` : `Error: ${errMsg}` };
          return { ...prev, [key]: next };
        });
      }
    },
    [setPersonaStreaming, personaMessages, schedulePersonaStreamFlush]
  );

  const isZh = true;

  const sendMessage = useCallback(
    async (content: string) => {
      const text = content.trim();
      if (!text || !selectedRole) return;
      if (selectedRole.type === "persona" && pageContext.opportunityId) {
        await sendPersonaMessage(pageContext.opportunityId, selectedRole.personaId, text);
        return;
      }
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        content: text,
      };
      setMessagesState((prev) => [...prev, userMsg]);
      const conversationSoFar = [...messages, userMsg];
      const assistantId = `a-${Date.now()}`;
      setMessagesState((prev) => [
        ...prev,
        { id: assistantId, role: "assistant", content: "" },
      ]);
      setAdvisorStreaming("");

      try {
        const { streamModelChatCompletion } = await import("../lib/storage-api");
        const { getChatExpertByKey, SYSTEM_CONSTRAINT_NO_UNREQUESTED_ADVICE_ZH, SYSTEM_CONSTRAINT_NO_UNREQUESTED_ADVICE_EN } = await import("../prompts/experts");
        const { CHAT_TOOLS } = await import("../data/chat-tools");
        const noAdviceConstraint = isZh ? SYSTEM_CONSTRAINT_NO_UNREQUESTED_ADVICE_ZH : SYSTEM_CONSTRAINT_NO_UNREQUESTED_ADVICE_EN;
        let system = "";
        if (selectedRole.type === "expert") {
          const expert = getChatExpertByKey(selectedRole.expertKey, customPresets);
          system = (isZh ? expert.systemZh : expert.systemEn) + noAdviceConstraint;
        } else {
          system = (isZh
            ? `你是机会探索与创业分析助手。当前用户所在页面/主题：${pageContext.topicLabelZh}。${pageContext.summary ? `\n\n当前上下文摘要：\n${pageContext.summary}` : ""}\n\n请基于上述上下文与用户对话，帮助其澄清想法、缩小目标用户、发现关键问题或推进分析。回答简洁、可执行。\n\n你有能力帮用户保存想法、笔记、机会和项目到本地工作台。当用户提到"保存"、"记录"、"记下来"等意图时，主动调用对应工具。保存成功后告知用户。`
            : `You are an opportunity exploration and startup analysis assistant. Current page/theme: ${pageContext.topicLabelEn}.${pageContext.summary ? `\n\nContext summary:\n${pageContext.summary}` : ""}\n\nRespond based on this context; be concise and actionable.\n\nYou can save ideas, notes, opportunities and projects to the user's local workspace. When they ask to save/record something, proactively call the corresponding tool.`) + noAdviceConstraint;
        }
        const apiMessages: Array<{ role: string; content: string }> = [
          { role: "system", content: system },
          ...conversationSoFar.map((m) => ({ role: m.role, content: m.content || "" })),
        ];
        const streamId = `advisor-${Date.now()}`;
        advisorStreamBufferRef.current = "";
        advisorReasoningRef.current = "";

        advisorStreamUnlistenRef.current?.();
        const unlisten = await listen<{
          streamId: string;
          event: string;
          delta?: string;
          content?: string;
          reasoning?: string;
          toolCall?: { name: string; arguments: string; toolCalls?: unknown[]; messages?: unknown[] } | null;
          toolResult?: { name: string; success: boolean; data: unknown } | null;
        }>("model-chat-stream", (event) => {
          if (event.payload.streamId !== streamId) return;
          if (event.payload.event === "error") return;

          if (event.payload.event === "reasoning" && event.payload.reasoning) {
            advisorReasoningRef.current += event.payload.reasoning;
            return;
          }

          if (event.payload.event === "tool_pending" && event.payload.toolCall) {
            const pending = event.payload.toolCall;
            const toolCalls = (pending.toolCalls ?? []) as Array<{ id: string; function: { name: string; arguments: string } }>;
            const pendingActions: ToolAction[] = toolCalls.map((tc) => ({
              name: tc.function.name,
              status: "pending" as const,
              arguments: tc.function.arguments,
            }));
            setMessagesState((prev) => {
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
            setMessagesState((prev) => {
              const next = [...prev];
              const last = next[next.length - 1];
              if (last && last.role === "assistant") {
                const status: ToolAction["status"] = "calling";
                const actions = [...(last.toolActions ?? []), { name: tc.name, status }];
                next[next.length - 1] = { ...last, toolActions: actions };
              }
              return next;
            });
            return;
          }

          if (event.payload.event === "tool_result" && event.payload.toolResult) {
            const tr = event.payload.toolResult;
            setMessagesState((prev) => {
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

          if (event.payload.event === "done" && event.payload.content != null) {
            advisorStreamBufferRef.current = "";
            if (event.payload.reasoning != null) advisorReasoningRef.current = event.payload.reasoning;
            setAdvisorStreaming(event.payload.content);
            return;
          }
          if (event.payload.delta) {
            advisorStreamBufferRef.current += event.payload.delta;
            scheduleAdvisorStreamFlush();
          }
        });
        advisorStreamUnlistenRef.current = unlisten;

        const fullContent = await streamModelChatCompletion(streamId, {
          system,
          user: text,
          messages: apiMessages,
          maxTokens: 1200,
          temperature: 0.4,
          tools: CHAT_TOOLS,
          autoExecuteTools: true,
        });
        advisorStreamUnlistenRef.current?.();
        advisorStreamUnlistenRef.current = null;

        const finalContent = (fullContent || "").trim();
        const reasoning = advisorReasoningRef.current.trim() || undefined;
        advisorReasoningRef.current = "";
        setAdvisorStreaming("");
        if (finalContent || reasoning) {
          setMessagesState((prev) => {
            const next = [...prev];
            const last = next[next.length - 1];
            if (last && last.role === "assistant")
              next[next.length - 1] = { ...last, content: finalContent || last.content, reasoning };
            return next;
          });
        }
        window.dispatchEvent(new CustomEvent("opseeky:workspace-updated"));
      } catch (e) {
        advisorReasoningRef.current = "";
        setAdvisorStreaming("");
        const errMsg = e instanceof Error ? e.message : String(e);
        setMessagesState((prev) => {
          const next = [...prev];
          const last = next[next.length - 1];
          if (last && last.role === "assistant")
            next[next.length - 1] = { ...last, content: isZh ? `回复失败：${errMsg}` : `Error: ${errMsg}` };
          return next;
        });
      }
    },
    [selectedRole, pageContext, messages, sendPersonaMessage, isZh, scheduleAdvisorStreamFlush, customPresets]
  );

  const confirmPendingTools = useCallback(
    async (messageId: string, confirmed: boolean) => {
      const msg = messages.find((m) => m.id === messageId);
      if (!msg?.pendingToolData) return;
      const { toolCalls, messages: ctxMessages, streamId } = msg.pendingToolData;
      const confirmedNames = confirmed
        ? (msg.toolActions ?? []).map((a) => a.name)
        : [];

      setMessagesState((prev) =>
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
      setAdvisorStreaming("");
      advisorStreamBufferRef.current = "";
      advisorReasoningRef.current = "";

      try {
        const { confirmChatTools: callConfirm } = await import("../lib/storage-api");
        const { listen } = await import("@tauri-apps/api/event");

        const unlisten = await listen<{
          streamId: string;
          event: string;
          delta?: string;
          content?: string;
          reasoning?: string;
          toolResult?: { name: string; success: boolean; data: unknown } | null;
        }>("model-chat-stream", (event) => {
          if (event.payload.streamId !== streamId) return;
          if (event.payload.event === "reasoning" && event.payload.reasoning) {
            advisorReasoningRef.current += event.payload.reasoning;
            return;
          }
          if (event.payload.event === "tool_result" && event.payload.toolResult) {
            const tr = event.payload.toolResult;
            setMessagesState((prev) =>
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
          if (event.payload.event === "done" && event.payload.content != null) {
            advisorStreamBufferRef.current = "";
            advisorReasoningRef.current = event.payload.reasoning ?? "";
            setAdvisorStreaming(event.payload.content);
            return;
          }
          if (event.payload.delta) {
            advisorStreamBufferRef.current += event.payload.delta;
            scheduleAdvisorStreamFlush();
          }
        });

        const content = await callConfirm(streamId, {
          toolCalls: toolCalls as unknown[],
          confirmedNames,
          messages: ctxMessages as unknown[],
          maxTokens: 1200,
          temperature: 0.4,
        });
        unlisten();

        const finalContent = (content || "").trim();
        const reasoning = advisorReasoningRef.current.trim() || undefined;
        advisorReasoningRef.current = "";
        setAdvisorStreaming("");
        if (finalContent || reasoning) {
          setMessagesState((prev) =>
            prev.map((m) =>
              m.id === messageId ? { ...m, content: finalContent || m.content, reasoning } : m
            )
          );
        }
        window.dispatchEvent(new CustomEvent("opseeky:workspace-updated"));
      } catch (e) {
        advisorReasoningRef.current = "";
        setAdvisorStreaming("");
        const errMsg = e instanceof Error ? e.message : String(e);
        setMessagesState((prev) =>
          prev.map((m) =>
            m.id === messageId ? { ...m, content: isZh ? `操作失败：${errMsg}` : `Error: ${errMsg}` } : m
          )
        );
      }
    },
    [messages, isZh, scheduleAdvisorStreamFlush]
  );

  useEffect(() => {
    return () => {
      streamUnlistenRef.current?.();
      streamUnlistenRef.current = null;
      advisorStreamUnlistenRef.current?.();
      advisorStreamUnlistenRef.current = null;
    };
  }, []);

  const value = useMemo<GlobalChatContextValue>(
    () => ({
      pageContext,
      setPageContext,
      isOpen,
      setOpen,
      view,
      selectedRole,
      messages,
      advisorStreaming,
      customPresets,
      selectRole,
      goBack,
      sendMessage,
      setMessages: setMessagesState,
      getPersonaChatState,
      sendPersonaMessage,
      confirmPendingTools,
    }),
    [
      pageContext,
      setPageContext,
      isOpen,
      setOpen,
      view,
      selectedRole,
      messages,
      advisorStreaming,
      customPresets,
      selectRole,
      goBack,
      sendMessage,
      getPersonaChatState,
      sendPersonaMessage,
      confirmPendingTools,
    ]
  );

  return (
    <GlobalChatContext.Provider value={value}>
      {children}
    </GlobalChatContext.Provider>
  );
}

export function useGlobalChat(): GlobalChatContextValue {
  const ctx = useContext(GlobalChatContext);
  if (!ctx) throw new Error("useGlobalChat must be used within GlobalChatProvider");
  return ctx;
}

export function useGlobalChatOptional(): GlobalChatContextValue | null {
  return useContext(GlobalChatContext);
}
