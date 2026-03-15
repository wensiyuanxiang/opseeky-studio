import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Loader2,
  Play,
  Lightbulb,
  BarChart3,
  Rocket,
  FileText,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Check,
  List,
  PanelLeftClose,
  PanelLeft,
  Pencil,
  X,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { listen } from "@tauri-apps/api/event";
import { useGlobalChatOptional } from "../contexts/global-chat-context";

import { DeepStepContentDisplay } from "../components/deep-step-content";
import { RoleProfileModal, type RoleProfileModalPayload } from "../components/role-profile-modal";
import { deepAnalysisSteps } from "../data/deep-analysis-steps";
import { deepStepAdjustCopy, deepStepGuidance } from "../data/deep-step-guidance";
import { extractJsonObjectFromText } from "../lib/json-extract";
import {
  getOpportunitySession,
  streamModelChatCompletion,
  updateOpportunitySession,
} from "../lib/storage-api";
import type { OpportunitySession } from "../types/storage";

type SessionData = Record<string, unknown>;

function parseDataJson(dataJson: string): SessionData {
  try {
    const parsed = JSON.parse(dataJson) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as SessionData;
    }
  } catch {
    // ignore
  }
  return {};
}

function buildPhase(stepNum: number) {
  if (stepNum <= 4) return "phase1";
  if (stepNum <= 7) return "phase2";
  return "phase3";
}

function num(v: unknown): number {
  if (typeof v === "number" && !Number.isNaN(v)) return Math.round(v);
  if (typeof v === "string") {
    const n = Number(v);
    return Number.isNaN(n) ? 0 : Math.round(n);
  }
  return 0;
}

type TabValue = "overview" | "phase1" | "phase2" | "phase3";

const PHASE_NAV: { value: TabValue; icon: typeof Lightbulb; labelZh: string; labelEn: string; stepRange: string }[] = [
  { value: "phase1", icon: Lightbulb, labelZh: "想法验证", labelEn: "Validate", stepRange: "Step 1–4" },
  { value: "phase2", icon: BarChart3, labelZh: "市场扫描", labelEn: "Market Scan", stepRange: "Step 5–7" },
  { value: "phase3", icon: Rocket, labelZh: "落地方案", labelEn: "Action Plan", stepRange: "Step 8–12" },
  { value: "overview", icon: FileText, labelZh: "机会体检报告", labelEn: "Health Check", stepRange: "" },
];

type OpportunityDetailViewProps = { isZh: boolean };

export function OpportunityDetailView({ isZh }: OpportunityDetailViewProps) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [session, setSession] = useState<OpportunitySession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [runningStep, setRunningStep] = useState<number | null>(null);
  const [batchPhase, setBatchPhase] = useState<1 | 2 | 3 | null>(null);
  const [batchProgress, setBatchProgress] = useState("");
  const [currentTab, setCurrentTab] = useState<TabValue>("phase1");
  const [stepOpen, setStepOpen] = useState<Record<number, boolean>>({});
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [streamed, setStreamed] = useState<{ stepNum: number; content: string; reasoning: string } | null>(null);
  const [adjustModalStep, setAdjustModalStep] = useState<number | null>(null);
  const [adjustNotes, setAdjustNotes] = useState("");
  const [editingStepNum, setEditingStepNum] = useState<number | null>(null);
  const [editJson, setEditJson] = useState("");
  const [profilePayload, setProfilePayload] = useState<RoleProfileModalPayload | null>(null);
  const streamUnlistenRef = useRef<(() => void) | null>(null);
  const setPageContext = useGlobalChatOptional()?.setPageContext;

  useEffect(() => {
    return () => {
      streamUnlistenRef.current?.();
      streamUnlistenRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!id) {
      navigate("/opportunities", { replace: true });
      return;
    }
    setLoading(true);
    setError(null);
    getOpportunitySession(id)
      .then((row) => {
        if (!row) navigate("/opportunities", { replace: true });
        else setSession(row);
      })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, [id, navigate]);

  const sessionData = useMemo(
    () => (session ? parseDataJson(session.dataJson) : {}),
    [session],
  );

  useEffect(() => {
    if (!session) return;
    const step3 = sessionData.step_3 as { personas?: Array<{ id?: string; name?: string; occupation?: string; type?: string }> } | undefined;
    const personas = (step3?.personas ?? []).map((p, i) => ({
      id: String(p.id ?? `persona-3-${i}`),
      name: String(p.name ?? "Persona"),
      occupation: String(p.occupation ?? ""),
      type: String(p.type ?? "user"),
    }));
    setPageContext?.({
      topic: "opportunity_detail",
      topicLabelZh: session.title ?? "机会详情",
      topicLabelEn: session.title ?? "Opportunity",
      opportunityId: session.id,
      summary: [
        `Title: ${session.title}`,
        session.rawDescription && `Description: ${session.rawDescription}`,
        session.rawTargetUser && `Target: ${session.rawTargetUser}`,
        session.rawProblem && `Problem: ${session.rawProblem}`,
        `Phase: ${session.phase}, Step: ${session.currentStep}`,
      ].filter(Boolean).join("\n"),
      personas,
    });
  }, [setPageContext, session, sessionData]);

  const step7 = sessionData.step_7 as Record<string, unknown> | undefined;
  const scoreDemand = num(step7?.score_demand ?? step7?.scoreDemand);
  const scoreMarket = num(step7?.score_market ?? step7?.scoreMarket);
  const scoreCompetition = num(step7?.score_competition ?? step7?.scoreCompetition);
  const scoreBusiness = num(step7?.score_business ?? step7?.scoreBusiness);
  const scoreOverall = session?.scoreOverall ?? num(step7?.score_overall ?? step7?.scoreOverall);
  const hasAnyScore = scoreOverall > 0 || scoreDemand > 0 || scoreMarket > 0 || scoreCompetition > 0 || scoreBusiness > 0;
  const pct = (v: number) => Math.min(100, v <= 10 ? v * 10 : v);

  const runStep = async (
    stepNum: number,
    ctxSession?: OpportunitySession | null,
    ctxData?: SessionData,
    improvementNotes?: string
  ): Promise<OpportunitySession | null> => {
    const s = ctxSession ?? session;
    const data = ctxData ?? sessionData;
    if (!s) return null;
    const step = deepAnalysisSteps.find((st) => st.stepNum === stepNum);
    if (!step) return null;
    setRunningStep(stepNum);
    setError(null);
    setStreamed({ stepNum, content: "", reasoning: "" });
    setAdjustModalStep(null);
    setAdjustNotes("");

    const streamId = `step-${s.id}-${stepNum}-${Date.now()}`;
    const baseUser = (() => {
      const contextPayload = {
        session: {
          title: s.title,
          opportunity_type: s.opportunityType,
          raw_description: s.rawDescription,
          raw_target_user: s.rawTargetUser,
          raw_problem: s.rawProblem,
          phase: s.phase,
          current_step: s.currentStep,
        },
        previous_steps: data,
      };
      return `${isZh ? step.userZh : step.userEn}\n\n${isZh ? "输出字段参考" : "Output hint"}: ${step.outputHint}\n\n${isZh ? "当前上下文 JSON" : "Current context JSON"}:\n${JSON.stringify(contextPayload)}`;
    })();
    const user = improvementNotes?.trim()
      ? `${baseUser}\n\n${isZh ? "用户调整建议（请根据以下意见修改本步输出并仍输出 JSON）：" : "User adjustment (please revise this step output accordingly and still output JSON):"}\n${improvementNotes.trim()}`
      : baseUser;

    const input = {
      system: isZh ? step.systemZh : step.systemEn,
      user,
      maxTokens: 4096,
      temperature: 0.25,
    };

    const cleanup = () => {
      streamUnlistenRef.current?.();
      streamUnlistenRef.current = null;
      setStreamed(null);
      setRunningStep(null);
    };

    try {
      const unlisten = await listen<{ streamId: string; event: string; delta?: string; reasoning?: string; content?: string; error?: string }>(
        "model-chat-stream",
        (event) => {
          if (event.payload.streamId !== streamId) return;
          if (event.payload.event === "error") {
            setError(event.payload.error ?? "Stream error");
            return;
          }
          setStreamed((prev) => {
            if (!prev || prev.stepNum !== stepNum) return prev;
            const next = { ...prev };
            if (event.payload.reasoning) next.reasoning += event.payload.reasoning;
            if (event.payload.delta) next.content += event.payload.delta;
            if (event.payload.event === "done" && event.payload.content) next.content = event.payload.content;
            return next;
          });
        }
      );
      streamUnlistenRef.current = unlisten;

      const text = await streamModelChatCompletion(streamId, input);
      streamUnlistenRef.current?.();
      streamUnlistenRef.current = null;
      setStreamed(null);

      const parsed = extractJsonObjectFromText(text);
      const result =
        parsed && typeof parsed === "object" && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>)
          : ({ raw: text } as Record<string, unknown>);
      const nextData: SessionData = { ...data, [step.key]: result };
      const newScoreOverall =
        stepNum === 7
          ? (() => {
              const value = result.score_overall ?? result.scoreOverall;
              if (typeof value === "number") return Math.round(value);
              if (typeof value === "string") {
                const n = Number(value);
                return Number.isFinite(n) ? Math.round(n) : s.scoreOverall;
              }
              return s.scoreOverall;
            })()
          : s.scoreOverall;
      const updated = await updateOpportunitySession({
        id: s.id,
        dataJson: JSON.stringify(nextData),
        currentStep: Math.max(s.currentStep, Math.min(stepNum + 1, 12)),
        phase: buildPhase(stepNum),
        scoreOverall: newScoreOverall ?? null,
      });
      setSession(updated);
      setRunningStep(null);
      return updated;
    } catch (e) {
      setError(String(e));
      cleanup();
      return null;
    }
  };

  const toggleStepOpen = (stepNum: number) => {
    setStepOpen((prev) => ({ ...prev, [stepNum]: !prev[stepNum] }));
  };

  const stepsForPhase = (phase: 1 | 2 | 3) => deepAnalysisSteps.filter((s) => s.phase === phase);

  const hasAnyInPhase = (phase: 1 | 2 | 3) =>
    stepsForPhase(phase).some((s) => sessionData[s.key] != null);

  const runPhaseBatch = async (phase: 1 | 2 | 3) => {
    if (!session || batchPhase != null || runningStep != null) return;
    const steps = stepsForPhase(phase);
    setBatchPhase(phase);
    setError(null);
    try {
      let currentSession: OpportunitySession | null = session;
      let currentData: SessionData = { ...sessionData };
      for (const step of steps) {
        setBatchProgress(isZh ? `正在生成 Step ${step.stepNum}...` : `Generating Step ${step.stepNum}...`);
        const updated = await runStep(step.stepNum, currentSession, currentData);
        if (updated) {
          currentSession = updated;
          currentData = parseDataJson(updated.dataJson);
        }
      }
    } finally {
      setBatchPhase(null);
      setBatchProgress("");
    }
  };

  const goToStep = (stepNum: number) => {
    const phase = stepNum <= 4 ? "phase1" : stepNum <= 7 ? "phase2" : "phase3";
    setCurrentTab(phase);
    setStepOpen((prev) => ({ ...prev, [stepNum]: true }));
  };

  const handleSaveDirectEdit = async () => {
    if (editingStepNum == null || !session) return;
    const step = deepAnalysisSteps.find((s) => s.stepNum === editingStepNum);
    if (!step) return;
    setError(null);
    try {
      const parsed = JSON.parse(editJson) as Record<string, unknown>;
      if (typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid JSON");
      const nextData: SessionData = { ...sessionData, [step.key]: parsed };
      const updated = await updateOpportunitySession({
        id: session.id,
        dataJson: JSON.stringify(nextData),
        currentStep: session.currentStep,
        phase: session.phase,
        scoreOverall: session.scoreOverall,
      });
      setSession(updated);
      setEditingStepNum(null);
    } catch (e) {
      setError(String(e));
    }
  };

  const handleOpenAdjustModal = (stepNum: number) => {
    setAdjustModalStep(stepNum);
    setAdjustNotes("");
  };

  const handlePersonaChat = useCallback(
    (persona: { id: string; name: string; occupation: string; type: string }) => {
      if (session?.id) navigate(`/opportunities/${session.id}/persona/${persona.id}`);
    },
    [session?.id, navigate]
  );

  const handlePersonaProfileClick = useCallback((persona: import("../lib/persona-chat").PersonaInfo) => {
    setProfilePayload({ kind: "persona", persona });
  }, []);

  if (loading || !session) {
    return (
      <div className="workspace-stack">
        <div className="panel" style={{ padding: 48, textAlign: "center" }}>
          {loading ? (isZh ? "加载中..." : "Loading...") : (isZh ? "未找到该机会" : "Opportunity not found")}
        </div>
      </div>
    );
  }

  return (
    <div className="workspace-stack deep-analysis-root">
      <div className="deep-analysis-session">
        <div className="deep-score-bar">
          <div className="deep-score-bar-inner">
            <div className="deep-score-bar-title">
              <button
                type="button"
                className="deep-back-list"
                onClick={() => navigate("/opportunities")}
                title={isZh ? "返回机会列表" : "Back to list"}
              >
                <List size={16} />
                {isZh ? "返回列表" : "Back"}
              </button>
              <span className="deep-score-bar-name" title={session.title ?? ""}>
                {session.title || (isZh ? "未命名机会" : "Untitled")}
              </span>
            </div>
            {hasAnyScore ? (
              <>
                <div className="deep-score-bars">
                  <div className="deep-score-item">
                    <span className="deep-score-label">{isZh ? "需求" : "Demand"}</span>
                    <div className="deep-score-track"><div className="deep-score-fill" style={{ width: `${pct(scoreDemand)}%` }} /></div>
                    <span className="deep-score-num">{pct(scoreDemand)}%</span>
                  </div>
                  <div className="deep-score-item">
                    <span className="deep-score-label">{isZh ? "市场" : "Market"}</span>
                    <div className="deep-score-track"><div className="deep-score-fill" style={{ width: `${pct(scoreMarket)}%` }} /></div>
                    <span className="deep-score-num">{pct(scoreMarket)}%</span>
                  </div>
                  <div className="deep-score-item">
                    <span className="deep-score-label">{isZh ? "竞争" : "Comp."}</span>
                    <div className="deep-score-track"><div className="deep-score-fill" style={{ width: `${pct(scoreCompetition)}%` }} /></div>
                    <span className="deep-score-num">{pct(scoreCompetition)}%</span>
                  </div>
                  <div className="deep-score-item">
                    <span className="deep-score-label">{isZh ? "商业" : "Biz"}</span>
                    <div className="deep-score-track"><div className="deep-score-fill" style={{ width: `${pct(scoreBusiness)}%` }} /></div>
                    <span className="deep-score-num">{pct(scoreBusiness)}%</span>
                  </div>
                </div>
                <div className="deep-score-overall">
                  <span className="deep-score-overall-label">{isZh ? "综合" : "Overall"}</span>
                  <span className="deep-score-overall-value">{scoreOverall}/10</span>
                </div>
              </>
            ) : (
              <div className="deep-phase-pills">
                <span className="deep-phase-pill"><Lightbulb size={14} />{isZh ? "想法验证" : "Validate"}</span>
                <span className="deep-phase-pill"><BarChart3 size={14} />{isZh ? "市场扫描" : "Market Scan"}</span>
                <span className="deep-phase-pill"><Rocket size={14} />{isZh ? "落地方案" : "Action Plan"}</span>
              </div>
            )}
          </div>
        </div>

        <div className="deep-session-body">
          <aside className={sidebarCollapsed ? "deep-progress-sidebar collapsed" : "deep-progress-sidebar"}>
            <div className="deep-progress-sidebar-header">
              <span>{isZh ? "步骤进度" : "Progress"}</span>
              <button
                type="button"
                className="deep-progress-sidebar-toggle"
                onClick={() => setSidebarCollapsed((c) => !c)}
                aria-label={sidebarCollapsed ? (isZh ? "展开" : "Expand") : (isZh ? "收起" : "Collapse")}
              >
                {sidebarCollapsed ? <PanelLeft size={16} /> : <PanelLeftClose size={16} />}
              </button>
            </div>
            {!sidebarCollapsed && (
              <nav className="deep-progress-nav">
                {deepAnalysisSteps.map((step) => {
                  const hasData = sessionData[step.key] != null;
                  const running = runningStep === step.stepNum;
                  const phaseTab = step.phase === 1 ? "phase1" : step.phase === 2 ? "phase2" : "phase3";
                  return (
                    <button
                      key={step.key}
                      type="button"
                      className={`deep-progress-item ${currentTab === phaseTab ? "active" : ""} ${hasData ? "done" : ""}`}
                      onClick={() => goToStep(step.stepNum)}
                    >
                      <span className="deep-progress-num">{step.stepNum}</span>
                      <span className="deep-progress-label">{isZh ? step.titleZh : step.titleEn}</span>
                      {running ? (
                        <Loader2 size={12} className="spin deep-progress-status" />
                      ) : hasData ? (
                        <Check size={12} className="deep-progress-status" />
                      ) : (
                        <span className="deep-progress-status pending">{isZh ? "待完成" : "Pending"}</span>
                      )}
                    </button>
                  );
                })}
              </nav>
            )}
          </aside>

          <div className="deep-tabs-wrap">
          <div className="deep-tabs-list">
            {PHASE_NAV.map((item, index) => {
              const Icon = item.icon;
              const active = currentTab === item.value;
              return (
                <button
                  type="button"
                  key={item.value}
                  className={`deep-tab ${active ? "is-active" : ""}`}
                  onClick={() => setCurrentTab(item.value)}
                >
                  <span className={`deep-tab-num ${active ? "is-active" : ""}`}>{index + 1}</span>
                  <span className="deep-tab-text">
                    <Icon size={16} className={active ? "deep-tab-icon-active" : ""} />
                    {isZh ? item.labelZh : item.labelEn}
                  </span>
                  {item.stepRange && <span className="deep-tab-range">{item.stepRange}</span>}
                </button>
              );
            })}
          </div>

          {currentTab === "overview" && (
            <div className="deep-tab-content">
              <div className="deep-overview">
                <h3>{session.title}</h3>
                <p>{session.rawDescription}</p>
                <p><strong>{isZh ? "目标用户" : "Target"}:</strong> {session.rawTargetUser || "—"}</p>
                <p><strong>{isZh ? "核心问题" : "Problem"}:</strong> {session.rawProblem || "—"}</p>
                <p>{isZh ? "当前阶段" : "Phase"} {session.phase} · {isZh ? "步骤" : "Step"} {session.currentStep}</p>
                <div className="deep-overview-actions">
                  <button type="button" className="btn btn-secondary" onClick={() => setCurrentTab("phase3")}>
                    {isZh ? "上一项（落地方案）" : "Previous (Phase 3)"}
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => setCurrentTab("phase1")}>
                    {isZh ? "返回 Phase 1" : "Back to Phase 1"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {currentTab === "phase1" && (
            <div className="deep-tab-content">
              {!hasAnyInPhase(1) && (
                <div className="deep-phase-batch-bar">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => runPhaseBatch(1)}
                    disabled={batchPhase != null || runningStep != null}
                  >
                    {batchPhase === 1 ? (
                      <><Loader2 size={16} className="spin" />{batchProgress || (isZh ? "生成中..." : "Generating...")}</>
                    ) : (
                      <><Play size={16} />{isZh ? "开启分析" : "Start Analysis"}</>
                    )}
                  </button>
                  <p className="deep-phase-batch-hint">{isZh ? "一键生成本阶段 Step 1–4，生成后可逐步查看与调整。" : "Generate all steps in this phase (1–4), then review and adjust."}</p>
                </div>
              )}
              <div className="deep-step-list">
                {stepsForPhase(1).map((step) => {
                  const stepValue = sessionData[step.key];
                  const hasData = stepValue != null;
                  const open = stepOpen[step.stepNum] !== false;
                  return (
                    <div key={step.key} className={`deep-step-card ${open ? "is-open" : ""} ${hasData ? "has-data" : ""}`}>
                      <div className="deep-step-head" onClick={() => toggleStepOpen(step.stepNum)}>
                        <div className="deep-step-head-left">
                          <span className="deep-step-badge">Step {step.stepNum}</span>
                          <h3>{isZh ? step.titleZh : step.titleEn}</h3>
                        </div>
                        <div className="deep-step-head-right">
                          {runningStep === step.stepNum ? (
                            <span className="deep-step-status generating"><Loader2 size={12} className="spin" />{isZh ? "生成中" : "Generating"}</span>
                          ) : hasData ? (
                            <span className="deep-step-status done"><Check size={12} />{isZh ? "已完成" : "DONE"}</span>
                          ) : (
                            <span className="deep-step-status pending">{isZh ? "待完成" : "PENDING"}</span>
                          )}
                          <ChevronDown size={16} className={`deep-step-chevron ${open ? "open" : ""}`} />
                        </div>
                      </div>
                      {open && (
                        <div className="deep-step-body">
                          {deepStepGuidance[step.stepNum] && (
                            <>
                              <p className="deep-step-subtitle">
                                {isZh ? deepStepGuidance[step.stepNum].subtitleZh : deepStepGuidance[step.stepNum].subtitleEn}
                              </p>
                              <div className="deep-step-detail">
                                <p><span className="deep-step-detail-head">{isZh ? "常见踩坑：" : "Common pitfalls: "}</span>
                                  {isZh ? deepStepGuidance[step.stepNum].pitfallsZh : deepStepGuidance[step.stepNum].pitfallsEn}
                                </p>
                                <p><span className="deep-step-detail-head">{isZh ? "不做的风险：" : "Risk if skipped: "}</span>
                                  {isZh ? deepStepGuidance[step.stepNum].riskZh : deepStepGuidance[step.stepNum].riskEn}
                                </p>
                              </div>
                              {!hasData && runningStep !== step.stepNum && (
                                <div className="deep-step-warning">
                                  {isZh ? deepStepGuidance[step.stepNum].warningZh : deepStepGuidance[step.stepNum].warningEn}
                                </div>
                              )}
                            </>
                          )}
                          {runningStep === step.stepNum && streamed?.stepNum === step.stepNum && (streamed.reasoning || streamed.content) && (
                            <div className="deep-step-streaming">
                              {streamed.reasoning && (
                                <div className="deep-step-stream-block deep-step-stream-reasoning">
                                  <span className="deep-step-stream-label">{isZh ? "思考过程" : "Thinking"}</span>
                                  <pre className="deep-step-stream-pre">{streamed.reasoning}</pre>
                                </div>
                              )}
                              {streamed.content && (
                                <div className="deep-step-stream-block deep-step-stream-content">
                                  <span className="deep-step-stream-label">{isZh ? "输出" : "Output"}</span>
                                  <pre className="deep-step-stream-pre">{streamed.content}</pre>
                                </div>
                              )}
                            </div>
                          )}
                          {hasData ? (
                            editingStepNum === step.stepNum ? (
                              <div className="deep-step-edit">
                                <textarea
                                  className="deep-step-edit-textarea"
                                  value={editJson}
                                  onChange={(e) => setEditJson(e.target.value)}
                                  spellCheck={false}
                                />
                                <div className="deep-step-edit-actions">
                                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingStepNum(null)}>
                                    {isZh ? "取消" : "Cancel"}
                                  </button>
                                  <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveDirectEdit}>
                                    {isZh ? "保存" : "Save"}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <DeepStepContentDisplay
                                stepNum={step.stepNum}
                                data={(stepValue ?? {}) as Record<string, unknown>}
                                isZh={isZh}
                                onPersonaChat={handlePersonaChat}
                                onPersonaProfileClick={handlePersonaProfileClick}
                              />
                            )
                          ) : (
                            <p className="deep-step-placeholder">{isZh ? "点击「运行步骤」由模型生成本步结果。" : "Click Run to generate this step."}</p>
                          )}
                          <div className="deep-step-actions">
                            {hasData && (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={(e) => { e.stopPropagation(); setEditingStepNum(step.stepNum); setEditJson(JSON.stringify(stepValue ?? {}, null, 2)); }}
                                  disabled={runningStep != null}
                                >
                                  <Pencil size={14} />{isZh ? "直接修改" : "Edit"}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={(e) => { e.stopPropagation(); handleOpenAdjustModal(step.stepNum); }}
                                  disabled={runningStep != null}
                                >
                                  {isZh ? "调整改进" : "Adjust"}
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={(e) => { e.stopPropagation(); runStep(step.stepNum); }}
                              disabled={runningStep != null}
                            >
                              {runningStep === step.stepNum ? (
                                <><Loader2 size={14} className="spin" />{isZh ? "运行中" : "Running"}</>
                              ) : (
                                <><Play size={14} />{hasData ? (isZh ? "重新生成" : "Regenerate") : (isZh ? "运行步骤" : "Run Step")}</>
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="deep-phase-action-bar">
                <button type="button" className="btn btn-primary" onClick={() => setCurrentTab("phase2")}>
                  <ArrowRight size={16} />{isZh ? "进入下一阶段" : "Next Phase"}
                </button>
              </div>
            </div>
          )}

          {currentTab === "phase2" && (
            <div className="deep-tab-content">
              {!hasAnyInPhase(2) && (
                <div className="deep-phase-batch-bar">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => runPhaseBatch(2)}
                    disabled={batchPhase != null || runningStep != null}
                  >
                    {batchPhase === 2 ? (
                      <><Loader2 size={16} className="spin" />{batchProgress || (isZh ? "生成中..." : "Generating...")}</>
                    ) : (
                      <><Play size={16} />{isZh ? "开启分析" : "Start Analysis"}</>
                    )}
                  </button>
                  <p className="deep-phase-batch-hint">{isZh ? "一键生成本阶段 Step 5–7。" : "Generate all steps in this phase (5–7)."}</p>
                </div>
              )}
              <div className="deep-step-list">
                {stepsForPhase(2).map((step) => {
                  const stepValue = sessionData[step.key];
                  const hasData = stepValue != null;
                  const open = stepOpen[step.stepNum] !== false;
                  return (
                    <div key={step.key} className={`deep-step-card ${open ? "is-open" : ""} ${hasData ? "has-data" : ""}`}>
                      <div className="deep-step-head" onClick={() => toggleStepOpen(step.stepNum)}>
                        <div className="deep-step-head-left">
                          <span className="deep-step-badge">Step {step.stepNum}</span>
                          <h3>{isZh ? step.titleZh : step.titleEn}</h3>
                        </div>
                        <div className="deep-step-head-right">
                          {runningStep === step.stepNum ? (
                            <span className="deep-step-status generating"><Loader2 size={12} className="spin" />{isZh ? "生成中" : "Generating"}</span>
                          ) : hasData ? (
                            <span className="deep-step-status done"><Check size={12} />{isZh ? "已完成" : "DONE"}</span>
                          ) : (
                            <span className="deep-step-status pending">{isZh ? "待完成" : "PENDING"}</span>
                          )}
                          <ChevronDown size={16} className={`deep-step-chevron ${open ? "open" : ""}`} />
                        </div>
                      </div>
                      {open && (
                        <div className="deep-step-body">
                          {deepStepGuidance[step.stepNum] && (
                            <>
                              <p className="deep-step-subtitle">
                                {isZh ? deepStepGuidance[step.stepNum].subtitleZh : deepStepGuidance[step.stepNum].subtitleEn}
                              </p>
                              <div className="deep-step-detail">
                                <p><span className="deep-step-detail-head">{isZh ? "常见踩坑：" : "Common pitfalls: "}</span>
                                  {isZh ? deepStepGuidance[step.stepNum].pitfallsZh : deepStepGuidance[step.stepNum].pitfallsEn}
                                </p>
                                <p><span className="deep-step-detail-head">{isZh ? "不做的风险：" : "Risk if skipped: "}</span>
                                  {isZh ? deepStepGuidance[step.stepNum].riskZh : deepStepGuidance[step.stepNum].riskEn}
                                </p>
                              </div>
                              {!hasData && runningStep !== step.stepNum && (
                                <div className="deep-step-warning">
                                  {isZh ? deepStepGuidance[step.stepNum].warningZh : deepStepGuidance[step.stepNum].warningEn}
                                </div>
                              )}
                            </>
                          )}
                          {runningStep === step.stepNum && streamed?.stepNum === step.stepNum && (streamed.reasoning || streamed.content) && (
                            <div className="deep-step-streaming">
                              {streamed.reasoning && (
                                <div className="deep-step-stream-block deep-step-stream-reasoning">
                                  <span className="deep-step-stream-label">{isZh ? "思考过程" : "Thinking"}</span>
                                  <pre className="deep-step-stream-pre">{streamed.reasoning}</pre>
                                </div>
                              )}
                              {streamed.content && (
                                <div className="deep-step-stream-block deep-step-stream-content">
                                  <span className="deep-step-stream-label">{isZh ? "输出" : "Output"}</span>
                                  <pre className="deep-step-stream-pre">{streamed.content}</pre>
                                </div>
                              )}
                            </div>
                          )}
                          {hasData ? (
                            editingStepNum === step.stepNum ? (
                              <div className="deep-step-edit">
                                <textarea
                                  className="deep-step-edit-textarea"
                                  value={editJson}
                                  onChange={(e) => setEditJson(e.target.value)}
                                  spellCheck={false}
                                />
                                <div className="deep-step-edit-actions">
                                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingStepNum(null)}>{isZh ? "取消" : "Cancel"}</button>
                                  <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveDirectEdit}>{isZh ? "保存" : "Save"}</button>
                                </div>
                              </div>
                            ) : (
                              <DeepStepContentDisplay
                                stepNum={step.stepNum}
                                data={(stepValue ?? {}) as Record<string, unknown>}
                                isZh={isZh}
                                onPersonaChat={handlePersonaChat}
                                onPersonaProfileClick={handlePersonaProfileClick}
                              />
                            )
                          ) : (
                            <p className="deep-step-placeholder">{isZh ? "点击「运行步骤」由模型生成。" : "Click Run to generate."}</p>
                          )}
                          <div className="deep-step-actions">
                            {hasData && (
                              <>
                                <button type="button" className="btn btn-secondary btn-sm" onClick={(e) => { e.stopPropagation(); setEditingStepNum(step.stepNum); setEditJson(JSON.stringify(stepValue ?? {}, null, 2)); }} disabled={runningStep != null}>
                                  <Pencil size={14} />{isZh ? "直接修改" : "Edit"}
                                </button>
                                <button type="button" className="btn btn-secondary btn-sm" onClick={(e) => { e.stopPropagation(); handleOpenAdjustModal(step.stepNum); }} disabled={runningStep != null}>
                                  {isZh ? "调整改进" : "Adjust"}
                                </button>
                              </>
                            )}
                            <button type="button" className="btn btn-primary btn-sm" onClick={(e) => { e.stopPropagation(); runStep(step.stepNum); }} disabled={runningStep != null}>
                              {runningStep === step.stepNum ? (<><Loader2 size={14} className="spin" />{isZh ? "运行中" : "Running"}</>) : (<><Play size={14} />{hasData ? (isZh ? "重新生成" : "Regenerate") : (isZh ? "运行步骤" : "Run Step")}</>)}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="deep-phase-action-bar">
                <button type="button" className="btn btn-secondary" onClick={() => setCurrentTab("phase1")}>
                  <ArrowLeft size={16} />{isZh ? "回顾上一阶段" : "Previous Phase"}
                </button>
                <button type="button" className="btn btn-primary" onClick={() => setCurrentTab("phase3")}>
                  <ArrowRight size={16} />{isZh ? "进入下一阶段" : "Next Phase"}
                </button>
              </div>
            </div>
          )}

          {currentTab === "phase3" && (
            <div className="deep-tab-content">
              {!hasAnyInPhase(3) && (
                <div className="deep-phase-batch-bar">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => runPhaseBatch(3)}
                    disabled={batchPhase != null || runningStep != null}
                  >
                    {batchPhase === 3 ? (
                      <><Loader2 size={16} className="spin" />{batchProgress || (isZh ? "生成中..." : "Generating...")}</>
                    ) : (
                      <><Play size={16} />{isZh ? "开启分析" : "Start Analysis"}</>
                    )}
                  </button>
                  <p className="deep-phase-batch-hint">{isZh ? "一键生成本阶段 Step 8–12。" : "Generate all steps in this phase (8–12)."}</p>
                </div>
              )}
              <div className="deep-step-list">
                {stepsForPhase(3).map((step) => {
                  const stepValue = sessionData[step.key];
                  const hasData = stepValue != null;
                  const open = stepOpen[step.stepNum] !== false;
                  return (
                    <div key={step.key} className={`deep-step-card ${open ? "is-open" : ""} ${hasData ? "has-data" : ""}`}>
                      <div className="deep-step-head" onClick={() => toggleStepOpen(step.stepNum)}>
                        <div className="deep-step-head-left">
                          <span className="deep-step-badge">Step {step.stepNum}</span>
                          <h3>{isZh ? step.titleZh : step.titleEn}</h3>
                        </div>
                        <div className="deep-step-head-right">
                          {runningStep === step.stepNum ? (
                            <span className="deep-step-status generating"><Loader2 size={12} className="spin" />{isZh ? "生成中" : "Generating"}</span>
                          ) : hasData ? (
                            <span className="deep-step-status done"><Check size={12} />{isZh ? "已完成" : "DONE"}</span>
                          ) : (
                            <span className="deep-step-status pending">{isZh ? "待完成" : "PENDING"}</span>
                          )}
                          <ChevronDown size={16} className={`deep-step-chevron ${open ? "open" : ""}`} />
                        </div>
                      </div>
                      {open && (
                        <div className="deep-step-body">
                          {deepStepGuidance[step.stepNum] && (
                            <>
                              <p className="deep-step-subtitle">
                                {isZh ? deepStepGuidance[step.stepNum].subtitleZh : deepStepGuidance[step.stepNum].subtitleEn}
                              </p>
                              <div className="deep-step-detail">
                                <p><span className="deep-step-detail-head">{isZh ? "常见踩坑：" : "Common pitfalls: "}</span>
                                  {isZh ? deepStepGuidance[step.stepNum].pitfallsZh : deepStepGuidance[step.stepNum].pitfallsEn}
                                </p>
                                <p><span className="deep-step-detail-head">{isZh ? "不做的风险：" : "Risk if skipped: "}</span>
                                  {isZh ? deepStepGuidance[step.stepNum].riskZh : deepStepGuidance[step.stepNum].riskEn}
                                </p>
                              </div>
                              {!hasData && runningStep !== step.stepNum && (
                                <div className="deep-step-warning">
                                  {isZh ? deepStepGuidance[step.stepNum].warningZh : deepStepGuidance[step.stepNum].warningEn}
                                </div>
                              )}
                            </>
                          )}
                          {runningStep === step.stepNum && streamed?.stepNum === step.stepNum && (streamed.reasoning || streamed.content) && (
                            <div className="deep-step-streaming">
                              {streamed.reasoning && (
                                <div className="deep-step-stream-block deep-step-stream-reasoning">
                                  <span className="deep-step-stream-label">{isZh ? "思考过程" : "Thinking"}</span>
                                  <pre className="deep-step-stream-pre">{streamed.reasoning}</pre>
                                </div>
                              )}
                              {streamed.content && (
                                <div className="deep-step-stream-block deep-step-stream-content">
                                  <span className="deep-step-stream-label">{isZh ? "输出" : "Output"}</span>
                                  <pre className="deep-step-stream-pre">{streamed.content}</pre>
                                </div>
                              )}
                            </div>
                          )}
                          {hasData ? (
                            editingStepNum === step.stepNum ? (
                              <div className="deep-step-edit">
                                <textarea className="deep-step-edit-textarea" value={editJson} onChange={(e) => setEditJson(e.target.value)} spellCheck={false} />
                                <div className="deep-step-edit-actions">
                                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingStepNum(null)}>{isZh ? "取消" : "Cancel"}</button>
                                  <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveDirectEdit}>{isZh ? "保存" : "Save"}</button>
                                </div>
                              </div>
                            ) : (
                              <DeepStepContentDisplay stepNum={step.stepNum} data={(stepValue ?? {}) as Record<string, unknown>} isZh={isZh} onPersonaChat={handlePersonaChat} onPersonaProfileClick={handlePersonaProfileClick} />
                            )
                          ) : (
                            <p className="deep-step-placeholder">{isZh ? "点击「运行步骤」由模型生成。" : "Click Run to generate."}</p>
                          )}
                          <div className="deep-step-actions">
                            {hasData && (
                              <>
                                <button type="button" className="btn btn-secondary btn-sm" onClick={(e) => { e.stopPropagation(); setEditingStepNum(step.stepNum); setEditJson(JSON.stringify(stepValue ?? {}, null, 2)); }} disabled={runningStep != null}><Pencil size={14} />{isZh ? "直接修改" : "Edit"}</button>
                                <button type="button" className="btn btn-secondary btn-sm" onClick={(e) => { e.stopPropagation(); handleOpenAdjustModal(step.stepNum); }} disabled={runningStep != null}>{isZh ? "调整改进" : "Adjust"}</button>
                              </>
                            )}
                            <button type="button" className="btn btn-primary btn-sm" onClick={(e) => { e.stopPropagation(); runStep(step.stepNum); }} disabled={runningStep != null}>
                              {runningStep === step.stepNum ? (<><Loader2 size={14} className="spin" />{isZh ? "运行中" : "Running"}</>) : (<><Play size={14} />{hasData ? (isZh ? "重新生成" : "Regenerate") : (isZh ? "运行步骤" : "Run Step")}</>)}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="deep-phase-action-bar">
                <button type="button" className="btn btn-secondary" onClick={() => setCurrentTab("phase2")}>
                  <ArrowLeft size={16} />{isZh ? "回顾上一阶段" : "Previous Phase"}
                </button>
                <button type="button" className="btn btn-primary" onClick={() => setCurrentTab("overview")}>
                  <FileText size={16} />{isZh ? "查看体检报告" : "View Report"}
                </button>
              </div>
            </div>
            )}
          </div>
        </div>
      </div>

      {adjustModalStep != null && deepStepAdjustCopy[adjustModalStep] && (
        <div className="deep-adjust-modal-backdrop" onClick={() => setAdjustModalStep(null)}>
          <div className="deep-adjust-modal" onClick={(e) => e.stopPropagation()}>
            <div className="deep-adjust-modal-header">
              <h3 className="deep-adjust-modal-title">
                <Lightbulb size={20} className="deep-adjust-modal-title-icon" />
                {isZh ? "改进建议" : "Improvement Suggestions"}
              </h3>
              <button type="button" className="deep-adjust-modal-close" onClick={() => setAdjustModalStep(null)} aria-label="Close">
                <X size={20} />
              </button>
            </div>
            <div className="deep-adjust-modal-card">
              <p className="deep-adjust-modal-output">
                {isZh ? "本步输出：" : "This step outputs: "}
                {isZh ? deepStepAdjustCopy[adjustModalStep].outputZh : deepStepAdjustCopy[adjustModalStep].outputEn}
              </p>
              <p className="deep-adjust-modal-instruct">
                {isZh ? deepStepAdjustCopy[adjustModalStep].instructZh : deepStepAdjustCopy[adjustModalStep].instructEn}
              </p>
              <textarea
                className="deep-adjust-modal-textarea"
                value={adjustNotes}
                onChange={(e) => setAdjustNotes(e.target.value)}
                placeholder={isZh ? deepStepAdjustCopy[adjustModalStep].placeholderZh : deepStepAdjustCopy[adjustModalStep].placeholderEn}
                rows={4}
              />
            </div>
            <div className="deep-adjust-modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setAdjustModalStep(null)}>
                {isZh ? "取消" : "Cancel"}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => adjustModalStep != null && runStep(adjustModalStep, undefined, undefined, adjustNotes)}
                disabled={runningStep != null}
              >
                {runningStep === adjustModalStep ? <><Loader2 size={16} className="spin" />{isZh ? "生成中…" : "Generating…"}</> : (isZh ? "AI 优化并生成" : "AI Optimize & Generate")}
              </button>
            </div>
          </div>
        </div>
      )}

      {error && <p className="error-text">{error}</p>}
      <RoleProfileModal
        isZh={isZh}
        payload={profilePayload}
        onClose={() => setProfilePayload(null)}
      />
    </div>
  );
}
