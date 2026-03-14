import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  Loader2,
  Play,
  Plus,
  Lightbulb,
  BarChart3,
  Rocket,
  FileText,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Check,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { useGlobalChatOptional } from "../contexts/global-chat-context";

import { deepAnalysisSteps } from "../data/deep-analysis-steps";
import { extractJsonObjectFromText } from "../lib/json-extract";
import {
  createOpportunitySession,
  getOpportunitySession,
  listOpportunitySessions,
  runModelChatCompletion,
  updateOpportunitySession,
} from "../lib/storage-api";
import type { OpportunitySession } from "../types/storage";

type SessionData = Record<string, unknown>;
type DeepAnalysisViewProps = { isZh: boolean };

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

function valueToText(value: unknown) {
  if (value == null) return "";
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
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

export function DeepAnalysisView({ isZh }: DeepAnalysisViewProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const querySessionId = searchParams.get("sessionId");

  const [sessions, setSessions] = useState<OpportunitySession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(querySessionId);
  const [selectedSession, setSelectedSession] = useState<OpportunitySession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [runningStep, setRunningStep] = useState<number | null>(null);
  const [currentTab, setCurrentTab] = useState<TabValue>("phase1");
  const [stepOpen, setStepOpen] = useState<Record<number, boolean>>({});

  const [title, setTitle] = useState("");
  const [rawDescription, setRawDescription] = useState("");
  const [rawTargetUser, setRawTargetUser] = useState("");
  const [rawProblem, setRawProblem] = useState("");

  const refreshSessions = async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listOpportunitySessions();
      setSessions(rows);
      if (!selectedSessionId && rows.length > 0) {
        setSelectedSessionId(rows[0].id);
      }
    } catch (unknownError) {
      setError(String(unknownError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshSessions();
  }, []);

  useEffect(() => {
    if (!querySessionId) return;
    setSelectedSessionId(querySessionId);
  }, [querySessionId]);

  useEffect(() => {
    if (!selectedSessionId) {
      setSelectedSession(null);
      return;
    }
    getOpportunitySession(selectedSessionId)
      .then((row) => setSelectedSession(row))
      .catch((unknownError) => setError(String(unknownError)));
  }, [selectedSessionId]);

  const createSession = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    setError(null);
    try {
      const created = await createOpportunitySession({
        title: title.trim(),
        rawDescription: rawDescription.trim(),
        rawTargetUser: rawTargetUser.trim(),
        rawProblem: rawProblem.trim(),
        currentStep: 1,
        phase: "phase1",
      });
      setSessions((current) => [created, ...current]);
      setSelectedSessionId(created.id);
      setSearchParams({ sessionId: created.id });
      setTitle("");
      setRawDescription("");
      setRawTargetUser("");
      setRawProblem("");
    } catch (unknownError) {
      setError(String(unknownError));
    }
  };

  const sessionData = useMemo(
    () => (selectedSession ? parseDataJson(selectedSession.dataJson) : {}),
    [selectedSession],
  );

  const setPageContext = useGlobalChatOptional()?.setPageContext;
  useEffect(() => {
    if (!selectedSession) {
      setPageContext?.({
        topic: "deep_analysis",
        topicLabelZh: "深度分析",
        topicLabelEn: "Deep Analysis",
        summary: isZh ? "用户在选择或创建 12 步分析会话。" : "User is selecting or creating a 12-step session.",
        personas: [],
      });
      return;
    }
    const step3 = sessionData.step_3 as { personas?: Array<{ id?: string; name?: string; occupation?: string; type?: string }> } | undefined;
    const personas = (step3?.personas ?? []).map((p, i) => ({
      id: String(p.id ?? `p-${i}`),
      name: String(p.name ?? "Persona"),
      occupation: String(p.occupation ?? ""),
      type: String(p.type ?? "user"),
    }));
    setPageContext?.({
      topic: "opportunity_detail",
      topicLabelZh: selectedSession.title ?? "机会详情",
      topicLabelEn: selectedSession.title ?? "Opportunity",
      summary: [
        `Title: ${selectedSession.title}`,
        selectedSession.rawDescription && `Description: ${selectedSession.rawDescription}`,
        selectedSession.rawTargetUser && `Target: ${selectedSession.rawTargetUser}`,
        selectedSession.rawProblem && `Problem: ${selectedSession.rawProblem}`,
        `Phase: ${selectedSession.phase}, Step: ${selectedSession.currentStep}`,
      ]
        .filter(Boolean)
        .join("\n"),
      personas,
    });
  }, [setPageContext, isZh, selectedSession, sessionData]);

  const step7 = sessionData.step_7 as Record<string, unknown> | undefined;
  const scoreDemand = num(step7?.score_demand ?? step7?.scoreDemand);
  const scoreMarket = num(step7?.score_market ?? step7?.scoreMarket);
  const scoreCompetition = num(step7?.score_competition ?? step7?.scoreCompetition);
  const scoreBusiness = num(step7?.score_business ?? step7?.scoreBusiness);
  const scoreOverall = selectedSession?.scoreOverall ?? num(step7?.score_overall ?? step7?.scoreOverall);
  const hasAnyScore = scoreOverall > 0 || scoreDemand > 0 || scoreMarket > 0 || scoreCompetition > 0 || scoreBusiness > 0;
  const pct = (v: number) => Math.min(100, v <= 10 ? v * 10 : v);

  const runStep = async (stepNum: number) => {
    if (!selectedSession) return;
    const step = deepAnalysisSteps.find((item) => item.stepNum === stepNum);
    if (!step) return;
    setRunningStep(stepNum);
    setError(null);
    try {
      const contextPayload = {
        session: {
          title: selectedSession.title,
          opportunity_type: selectedSession.opportunityType,
          raw_description: selectedSession.rawDescription,
          raw_target_user: selectedSession.rawTargetUser,
          raw_problem: selectedSession.rawProblem,
          phase: selectedSession.phase,
          current_step: selectedSession.currentStep,
        },
        previous_steps: sessionData,
      };
      const user = `${isZh ? step.userZh : step.userEn}\n\n${isZh ? "输出字段参考" : "Output hint"}: ${step.outputHint}\n\n${isZh ? "当前上下文 JSON" : "Current context JSON"}:\n${JSON.stringify(contextPayload)}`;
      const text = await runModelChatCompletion({
        system: isZh ? step.systemZh : step.systemEn,
        user,
        maxTokens: 4096,
        temperature: 0.25,
      });
      const parsed = extractJsonObjectFromText(text);
      const result =
        parsed && typeof parsed === "object" && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>)
          : ({ raw: text } as Record<string, unknown>);
      const nextData: SessionData = { ...sessionData, [step.key]: result };
      const newScoreOverall =
        stepNum === 7
          ? (() => {
              const value = result.score_overall ?? result.scoreOverall;
              if (typeof value === "number") return Math.round(value);
              if (typeof value === "string") {
                const n = Number(value);
                return Number.isFinite(n) ? Math.round(n) : selectedSession.scoreOverall;
              }
              return selectedSession.scoreOverall;
            })()
          : selectedSession.scoreOverall;
      const updated = await updateOpportunitySession({
        id: selectedSession.id,
        dataJson: JSON.stringify(nextData),
        currentStep: Math.max(selectedSession.currentStep, Math.min(stepNum + 1, 12)),
        phase: buildPhase(stepNum),
        scoreOverall: newScoreOverall ?? null,
      });
      setSelectedSession(updated);
      setSessions((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (unknownError) {
      setError(String(unknownError));
    } finally {
      setRunningStep(null);
    }
  };

  const toggleStepOpen = (stepNum: number) => {
    setStepOpen((prev) => ({ ...prev, [stepNum]: !prev[stepNum] }));
  };

  const stepsForPhase = (phase: 1 | 2 | 3) =>
    deepAnalysisSteps.filter((s) => s.phase === phase);

  return (
    <div className="workspace-stack deep-analysis-root">
      <section className="panel">
        <header className="panel-header">
          <h2>{isZh ? "12步深入分析" : "12-Step Deep Analysis"}</h2>
          <p>
            {isZh
              ? "分为 Phase 1 / 2 / 3，按步骤生成结构化结果。"
              : "Runs in Phase 1 / 2 / 3 and generates structured outputs step by step."}
          </p>
        </header>
        <form className="form-group" onSubmit={createSession}>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isZh ? "分析会话标题" : "Session title"}
          />
          <textarea
            value={rawDescription}
            onChange={(e) => setRawDescription(e.target.value)}
            rows={3}
            placeholder={isZh ? "机会描述" : "Opportunity description"}
          />
          <input
            value={rawTargetUser}
            onChange={(e) => setRawTargetUser(e.target.value)}
            placeholder={isZh ? "目标用户" : "Target user"}
          />
          <input
            value={rawProblem}
            onChange={(e) => setRawProblem(e.target.value)}
            placeholder={isZh ? "核心问题" : "Core problem"}
          />
          <button type="submit" className="btn btn-primary" disabled={!title.trim()}>
            <Plus size={16} />
            {isZh ? "创建分析会话" : "Create Analysis Session"}
          </button>
        </form>
      </section>

      <section className="panel">
        <header className="panel-header">
          <h2>{isZh ? "会话选择" : "Session Selector"}</h2>
          <p>
            {loading ? (isZh ? "加载中..." : "Loading...") : (isZh ? `${sessions.length} 个会话` : `${sessions.length} session(s)`)}
          </p>
        </header>
        <div className="item-list" style={{ display: "grid", gap: "8px", maxHeight: "200px", overflow: "auto" }}>
          {sessions.map((item) => (
            <button
              type="button"
              key={item.id}
              className={`list-item ${selectedSessionId === item.id ? "is-active" : ""}`}
              onClick={() => {
                setSelectedSessionId(item.id);
                setSearchParams({ sessionId: item.id });
              }}
            >
              <strong>{item.title}</strong>
              <span>Step {item.currentStep}{item.scoreOverall != null ? ` · ${item.scoreOverall}/10` : ""}</span>
            </button>
          ))}
        </div>
      </section>

      {selectedSession && (
        <div className="deep-analysis-session">
          <div className="deep-score-bar">
            <div className="deep-score-bar-inner">
              <div className="deep-score-bar-title">
                <span className="deep-score-bar-name" title={selectedSession.title ?? ""}>
                  {selectedSession.title || (isZh ? "未命名机会" : "Untitled")}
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
                  <h3>{selectedSession.title}</h3>
                  <p>{selectedSession.rawDescription}</p>
                  <p><strong>{isZh ? "目标用户" : "Target"}:</strong> {selectedSession.rawTargetUser || "—"}</p>
                  <p><strong>{isZh ? "核心问题" : "Problem"}:</strong> {selectedSession.rawProblem || "—"}</p>
                  <p>{isZh ? "当前阶段" : "Phase"} {selectedSession.phase} · {isZh ? "步骤" : "Step"} {selectedSession.currentStep}</p>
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
                <div className="deep-step-list">
                  {stepsForPhase(1).map((step) => {
                    const stepValue = sessionData[step.key];
                    const hasData = stepValue != null;
                    const open = stepOpen[step.stepNum] !== false;
                    return (
                      <div
                        key={step.key}
                        className={`deep-step-card ${open ? "is-open" : ""} ${hasData ? "has-data" : ""}`}
                      >
                        <div className="deep-step-head" onClick={() => toggleStepOpen(step.stepNum)}>
                          <div className="deep-step-head-left">
                            <span className="deep-step-badge">Step {step.stepNum}</span>
                            <h3>{isZh ? step.titleZh : step.titleEn}</h3>
                          </div>
                          <div className="deep-step-head-right">
                            {runningStep === step.stepNum ? (
                              <span className="deep-step-status generating">
                                <Loader2 size={12} className="spin" />{isZh ? "生成中" : "Generating"}
                              </span>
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
                            {hasData ? (
                              <pre className="deep-step-pre">{valueToText(stepValue)}</pre>
                            ) : (
                              <p className="deep-step-placeholder">
                                {isZh ? "点击「运行步骤」由模型生成本步结果。" : "Click Run to generate this step."}
                              </p>
                            )}
                            <div className="deep-step-actions">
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
                  <button type="button" className="btn btn-secondary" onClick={() => setCurrentTab("phase2")}>
                    <ArrowRight size={16} />{isZh ? "进入下一阶段" : "Next Phase"}
                  </button>
                </div>
              </div>
            )}

            {currentTab === "phase2" && (
              <div className="deep-tab-content">
                <div className="deep-step-list">
                  {stepsForPhase(2).map((step) => {
                    const stepValue = sessionData[step.key];
                    const hasData = stepValue != null;
                    const open = stepOpen[step.stepNum] !== false;
                    return (
                      <div
                        key={step.key}
                        className={`deep-step-card ${open ? "is-open" : ""} ${hasData ? "has-data" : ""}`}
                      >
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
                            {hasData ? (
                              <pre className="deep-step-pre">{valueToText(stepValue)}</pre>
                            ) : (
                              <p className="deep-step-placeholder">{isZh ? "点击「运行步骤」由模型生成。" : "Click Run to generate."}</p>
                            )}
                            <div className="deep-step-actions">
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
                <div className="deep-step-list">
                  {stepsForPhase(3).map((step) => {
                    const stepValue = sessionData[step.key];
                    const hasData = stepValue != null;
                    const open = stepOpen[step.stepNum] !== false;
                    return (
                      <div
                        key={step.key}
                        className={`deep-step-card ${open ? "is-open" : ""} ${hasData ? "has-data" : ""}`}
                      >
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
                            {hasData ? (
                              <pre className="deep-step-pre">{valueToText(stepValue)}</pre>
                            ) : (
                              <p className="deep-step-placeholder">{isZh ? "点击「运行步骤」由模型生成。" : "Click Run to generate."}</p>
                            )}
                            <div className="deep-step-actions">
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
      )}

      {error && <p className="error-text">{error}</p>}
    </div>
  );
}
