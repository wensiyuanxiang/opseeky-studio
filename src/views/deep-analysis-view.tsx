import { FormEvent, useEffect, useMemo, useState } from "react";
import { Loader2, Play, Plus } from "lucide-react";
import { useSearchParams } from "react-router-dom";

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

export function DeepAnalysisView({ isZh }: DeepAnalysisViewProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const querySessionId = searchParams.get("sessionId");

  const [sessions, setSessions] = useState<OpportunitySession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(querySessionId);
  const [selectedSession, setSelectedSession] = useState<OpportunitySession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [runningStep, setRunningStep] = useState<number | null>(null);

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

      const user = `${isZh ? step.userZh : step.userEn}\n\n${isZh ? "输出字段参考" : "Output hint"}: ${step.outputHint}\n\n${isZh ? "当前上下文 JSON" : "Current context JSON"}:\n${JSON.stringify(
        contextPayload,
      )}`;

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
      const scoreOverall =
        stepNum === 7
          ? (() => {
            const value = result.score_overall;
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
        scoreOverall,
      });
      setSelectedSession(updated);
      setSessions((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (unknownError) {
      setError(String(unknownError));
    } finally {
      setRunningStep(null);
    }
  };

  return (
    <div className="workspace-stack">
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
            onChange={(event) => setTitle(event.target.value)}
            placeholder={isZh ? "分析会话标题" : "Session title"}
          />
          <textarea
            value={rawDescription}
            onChange={(event) => setRawDescription(event.target.value)}
            rows={3}
            placeholder={isZh ? "机会描述" : "Opportunity description"}
          />
          <input
            value={rawTargetUser}
            onChange={(event) => setRawTargetUser(event.target.value)}
            placeholder={isZh ? "目标用户" : "Target user"}
          />
          <input
            value={rawProblem}
            onChange={(event) => setRawProblem(event.target.value)}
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
            {loading
              ? isZh
                ? "加载中..."
                : "Loading..."
              : isZh
                ? `${sessions.length} 个会话`
                : `${sessions.length} session(s)`}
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
              <span>
                Step {item.currentStep}
                {item.scoreOverall != null ? ` · ${item.scoreOverall}/10` : ""}
              </span>
            </button>
          ))}
        </div>
      </section>

      {selectedSession ? (
        <section className="panel">
          <header className="panel-header">
            <h2>{selectedSession.title}</h2>
            <p>
              {isZh ? "当前阶段" : "Current phase"} {selectedSession.phase.toUpperCase()} ·{" "}
              {isZh ? "当前步骤" : "Step"} {selectedSession.currentStep}
              {selectedSession.scoreOverall != null
                ? isZh
                  ? ` · 综合分 ${selectedSession.scoreOverall}/10`
                  : ` · Score ${selectedSession.scoreOverall}/10`
                : ""}
            </p>
          </header>

          <div className="process-grid">
            {deepAnalysisSteps.map((step) => {
              const stepValue = sessionData[step.key];
              const finished = stepValue != null;
              return (
                <article className={`process-card ${finished ? "is-finished" : ""}`} key={step.key}>
                  <header>
                    <span className="tag tag-gray">Phase {step.phase}</span>
                    <h3>
                      Step {step.stepNum} · {isZh ? step.titleZh : step.titleEn}
                    </h3>
                    <p>{isZh ? step.titleEn : step.titleZh}</p>
                  </header>
                  <div className="process-body">
                    {finished ? (
                      <pre>{valueToText(stepValue)}</pre>
                    ) : (
                      <p>
                        {isZh
                          ? "尚未生成。点击运行后将按当前上下文调用模型。"
                          : "Not generated yet. Click run to call model with current context."}
                      </p>
                    )}
                  </div>
                  <footer>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => runStep(step.stepNum)}
                      disabled={runningStep != null}
                    >
                      {runningStep === step.stepNum ? (
                        <>
                          <Loader2 size={14} className="spin" />
                          {isZh ? "运行中" : "Running"}
                        </>
                      ) : (
                        <>
                          <Play size={14} />
                          {finished ? (isZh ? "重新生成" : "Regenerate") : isZh ? "运行步骤" : "Run Step"}
                        </>
                      )}
                    </button>
                  </footer>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {error ? <p className="error-text">{error}</p> : null}
    </div>
  );
}
