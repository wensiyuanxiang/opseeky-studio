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

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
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

export type GlobalChatContextValue = {
  pageContext: PageContext;
  setPageContext: (ctx: Partial<PageContext>) => void;
  isOpen: boolean;
  setOpen: (open: boolean) => void;
  view: "role-select" | "chat";
  selectedRole: SelectedRole | null;
  messages: ChatMessage[];
  advisorStreaming: string;
  selectRole: (role: SelectedRole) => void;
  goBack: () => void;
  sendMessage: (content: string) => Promise<void>;
  setMessages: (messages: ChatMessage[]) => void;
  getPersonaChatState: (opportunityId: string, personaId: string) => PersonaChatState;
  sendPersonaMessage: (opportunityId: string, personaId: string, content: string) => Promise<void>;
};

const GlobalChatContext = createContext<GlobalChatContextValue | null>(null);

function personaKey(opportunityId: string, personaId: string): string {
  return `${opportunityId}:${personaId}`;
}

export function GlobalChatProvider({ children }: { children: ReactNode }) {
  const [pageContext, setPageContextState] = useState<PageContext>(defaultContext);
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<"role-select" | "chat">("role-select");
  const [selectedRole, setSelectedRole] = useState<SelectedRole | null>(null);
  const [messages, setMessagesState] = useState<ChatMessage[]>([]);
  const [personaMessages, setPersonaMessages] = useState<Record<string, ChatMessage[]>>({});
  const [personaStreaming, setPersonaStreamingState] = useState<Record<string, string>>({});
  const [advisorStreaming, setAdvisorStreaming] = useState("");
  const streamUnlistenRef = useRef<(() => void) | null>(null);
  const advisorStreamUnlistenRef = useRef<(() => void) | null>(null);

  const setPageContext = useCallback((ctx: Partial<PageContext>) => {
    setPageContextState((prev) => ({ ...prev, ...ctx }));
  }, []);

  const setOpen = useCallback((open: boolean) => {
    setIsOpen(open);
    if (!open) {
      setView("role-select");
      setSelectedRole(null);
      setMessagesState([]);
    }
  }, []);

  const selectRole = useCallback((role: SelectedRole) => {
    setSelectedRole(role);
    setView("chat");
    setMessagesState([]);
  }, []);

  const goBack = useCallback(() => {
    setView("role-select");
    setSelectedRole(null);
    setMessagesState([]);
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

        const unlisten = await listen<{
          streamId: string;
          event: string;
          delta?: string;
          content?: string;
        }>("model-chat-stream", (event) => {
          if (event.payload.streamId !== streamId) return;
          if (event.payload.event === "error") return;
          setPersonaStreaming(opportunityId, personaId, (prev) => {
            if (event.payload.event === "done" && event.payload.content != null)
              return event.payload.content;
            if (event.payload.delta) return prev + event.payload.delta;
            return prev;
          });
        });
        streamUnlistenRef.current = unlisten;

        const fullContent = await streamModelChatCompletion(streamId, {
          system: systemPrompt,
          user: text,
          maxTokens: 1024,
          temperature: 0.6,
        });
        streamUnlistenRef.current?.();
        streamUnlistenRef.current = null;

        const finalContent = (fullContent || "").trim();
        setPersonaStreaming(opportunityId, personaId, "");
        setPersonaMessages((prev) => {
          const list = prev[key] ?? [];
          const next = [...list];
          const last = next[next.length - 1];
          if (last && last.role === "assistant") next[next.length - 1] = { ...last, content: finalContent };
          return { ...prev, [key]: next };
        });
      } catch (e) {
        const isZhLang = true;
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
    [setPersonaStreaming]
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
        const { getChatExpertByKey } = await import("../prompts/experts");
        let system = "";
        if (selectedRole.type === "expert") {
          const expert = getChatExpertByKey(selectedRole.expertKey);
          system = isZh ? expert.systemZh : expert.systemEn;
        } else {
          system = isZh
            ? `你是机会探索与创业分析助手。当前用户所在页面/主题：${pageContext.topicLabelZh}。${pageContext.summary ? `\n\n当前上下文摘要：\n${pageContext.summary}` : ""}\n\n请基于上述上下文与用户对话，帮助其澄清想法、缩小目标用户、发现关键问题或推进分析。回答简洁、可执行。`
            : `You are an opportunity exploration and startup analysis assistant. Current page/theme: ${pageContext.topicLabelEn}.${pageContext.summary ? `\n\nContext summary:\n${pageContext.summary}` : ""}\n\nRespond based on this context; be concise and actionable.`;
        }
        const conversation = conversationSoFar
          .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
          .join("\n\n");
        const streamId = `advisor-${Date.now()}`;

        advisorStreamUnlistenRef.current?.();
        const unlisten = await listen<{
          streamId: string;
          event: string;
          delta?: string;
          content?: string;
        }>("model-chat-stream", (event) => {
          if (event.payload.streamId !== streamId) return;
          if (event.payload.event === "error") return;
          setAdvisorStreaming((prev) => {
            if (event.payload.event === "done" && event.payload.content != null)
              return event.payload.content;
            if (event.payload.delta) return prev + event.payload.delta;
            return prev;
          });
        });
        advisorStreamUnlistenRef.current = unlisten;

        const fullContent = await streamModelChatCompletion(streamId, {
          system,
          user: conversation,
          maxTokens: 1200,
          temperature: 0.4,
        });
        advisorStreamUnlistenRef.current?.();
        advisorStreamUnlistenRef.current = null;

        const finalContent = (fullContent || "").trim();
        setAdvisorStreaming("");
        setMessagesState((prev) => {
          const next = [...prev];
          const last = next[next.length - 1];
          if (last && last.role === "assistant")
            next[next.length - 1] = { ...last, content: finalContent };
          return next;
        });
      } catch (e) {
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
    [selectedRole, pageContext, messages, sendPersonaMessage, isZh]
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
      selectRole,
      goBack,
      sendMessage,
      setMessages: setMessagesState,
      getPersonaChatState,
      sendPersonaMessage,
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
      selectRole,
      goBack,
      sendMessage,
      getPersonaChatState,
      sendPersonaMessage,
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
