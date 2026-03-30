import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Loader2, MessageCircle, RotateCcw, Send, Zap } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useGlobalChatOptional } from "../contexts/global-chat-context";

import { diagnosisAnalyzePrompt, diagnosisReportPrompt } from "../data/diagnosis-prompts";
import { extractJsonObjectFromText } from "../lib/json-extract";
import {
  createOpportunitySession,
  createQuickDiagnosis,
  getQuickDiagnosis,
  listQuickDiagnoses,
  runModelChatCompletion,
  updateQuickDiagnosis,
} from "../lib/storage-api";
import type { QuickDiagnosis } from "../types/storage";

type Phase = "idle" | "analyzing1" | "questioning" | "analyzing2" | "report";
type PreliminaryAnalysis = Record<string, unknown>;
type Question = Record<string, unknown>;
type Report = Record<string, unknown>;
type ShareCard = Record<string, unknown> | null;
type ChatMsg = { role: "user" | "assistant"; content: string };

const SAMPLE_IDEA_ZH = `【想法描述】为有副业或 side project 的独立开发者做一款轻量看板 + 里程碑工具，支持多项目切换、每周复盘提醒。
【目标用户】已有 1-3 个在推进中的 side project、习惯用 Notion/飞书但觉得重的开发者，愿意为「少操心进度」付费。
【核心问题】他们经常忘记某个项目上次做到哪、下次该做什么，缺少一个「只关心进度不写文档」的入口。`;
const SAMPLE_IDEA_EN = `[Idea] Build a lightweight kanban + milestone tracker for indie developers with side projects.
[Target User] Developers running 1-3 active side projects who find Notion-like tools too heavy.
[Core Problem] They lose context between sessions and lack a progress-first, low-friction workflow.`;

function safeString(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

function parseObject(jsonText: string | null): Record<string, unknown> | null {
  if (!jsonText) return null;
  try {
    const parsed = JSON.parse(jsonText) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
  } catch {
    // ignore
  }
  return null;
}

function parseArray(jsonText: string | null): Array<Record<string, unknown>> {
  if (!jsonText) return [];
  try {
    const parsed = JSON.parse(jsonText) as unknown;
    if (Array.isArray(parsed)) return parsed as Array<Record<string, unknown>>;
  } catch {
    // ignore
  }
  return [];
}

function truncatePreview(text: string, maxLen: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= maxLen) return t;
  return `${t.slice(0, maxLen - 1)}…`;
}

function diagnosisHistoryMeta(item: QuickDiagnosis, isZh: boolean) {
  const report = parseObject(item.reportJson);
  const hasReport = Boolean(report);
  const preliminary = parseObject(item.preliminaryJson);
  const questions = parseArray(item.questionsJson);
  const awaitingAnswers = !hasReport && Boolean(preliminary) && questions.length > 0;
  const oneLiner = hasReport ? safeString(report?.one_liner) : "";
  const verdictFromReport = hasReport ? safeString(report?.verdict) : "";
  const verdict = (item.verdict || verdictFromReport).trim();

  let statusLabel: string;
  let statusClass: string;
  if (hasReport) {
    statusLabel = isZh ? "已完成" : "Completed";
    statusClass = "quick-history-status--done";
  } else if (awaitingAnswers) {
    statusLabel = isZh ? "待作答" : "Needs answers";
    statusClass = "quick-history-status--progress";
  } else {
    statusLabel = isZh ? "未开始分析" : "Not analyzed";
    statusClass = "quick-history-status--draft";
  }

  const primaryLine =
    oneLiner ||
    (preliminary && safeString((preliminary as Record<string, unknown>).idea_summary)) ||
    (preliminary && safeString((preliminary as Record<string, unknown>).summary)) ||
    "";
  const subtitle = primaryLine
    ? truncatePreview(primaryLine, isZh ? 160 : 200)
    : truncatePreview(item.rawInput, isZh ? 120 : 140);

  return { statusLabel, statusClass, subtitle, verdict, hasReport, score: item.score };
}

function buildReportSummary(report: Report, isZh: boolean) {
  const parts: string[] = [];
  if (report.idea_title) parts.push(`${isZh ? "想法标题" : "Idea"}: ${safeString(report.idea_title)}`);
  if (report.verdict) parts.push(`${isZh ? "结论" : "Verdict"}: ${safeString(report.verdict)}`);
  if (report.score != null) parts.push(`${isZh ? "评分" : "Score"}: ${safeString(report.score)}/10`);
  if (report.one_liner) parts.push(`${isZh ? "一句话" : "One-liner"}: ${safeString(report.one_liner)}`);
  if (report.score_reasoning) parts.push(`${isZh ? "评分理由" : "Reasoning"}: ${safeString(report.score_reasoning)}`);
  if (report.encouragement) parts.push(`${isZh ? "鼓励" : "Encouragement"}: ${safeString(report.encouragement)}`);
  if (Array.isArray(report.improvement_areas)) {
    parts.push(`${isZh ? "改进方向" : "Improvement"}: ${(report.improvement_areas as string[]).join("; ")}`);
  }
  return parts.join("\n");
}

export function QuickAnalysisView({ isZh }: { isZh: boolean }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setPageContext = useGlobalChatOptional()?.setPageContext;
  const diagnosisIdParam = searchParams.get("diagnosisId");
  const prefillParam = searchParams.get("prefill");
  const [phase, setPhase] = useState<Phase>("idle");
  const [rawInput, setRawInput] = useState("");
  const [diagnosisId, setDiagnosisId] = useState<string | null>(null);
  const [preliminary, setPreliminary] = useState<PreliminaryAnalysis | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [otherText, setOtherText] = useState<Record<string, string>>({});
  const [report, setReport] = useState<Report | null>(null);
  const [shareCard, setShareCard] = useState<ShareCard>(null);
  const [histories, setHistories] = useState<QuickDiagnosis[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const localeKey = isZh ? "zh" : "en";

  const requiredIds = useMemo(
    () => questions.filter((item) => item.required !== false).map((item) => String(item.id)),
    [questions],
  );
  const allRequiredAnswered = requiredIds.every((id) => (answers[id] ?? []).length > 0);

  const refreshHistory = async () => {
    try {
      const rows = await listQuickDiagnoses();
      setHistories(rows.slice(0, 10));
    } catch (unknownError) {
      setError(String(unknownError));
    }
  };

  const restoreDiagnosis = async (id: string) => {
    const row = await getQuickDiagnosis(id);
    if (!row) return;
    setDiagnosisId(row.id);
    setRawInput(row.rawInput);
    const preliminaryObject = parseObject(row.preliminaryJson);
    const questionArray = parseArray(row.questionsJson);
    const reportObject = parseObject(row.reportJson);
    const shareCardObject = parseObject(row.shareCardJson);
    setPreliminary(preliminaryObject);
    setQuestions(questionArray);
    setReport(reportObject);
    setShareCard(shareCardObject);
    if (reportObject) setPhase("report");
    else if (preliminaryObject && questionArray.length > 0) setPhase("questioning");
    else setPhase("idle");
  };

  useEffect(() => {
    refreshHistory();
    if (diagnosisIdParam) {
      restoreDiagnosis(diagnosisIdParam).catch((unknownError) => setError(String(unknownError)));
      return;
    }
    if (prefillParam) {
      try {
        setRawInput(decodeURIComponent(prefillParam));
      } catch {
        setRawInput(prefillParam);
      }
    }
  }, [diagnosisIdParam, prefillParam]);

  useEffect(() => {
    setPageContext?.({
      topic: "quick_analysis",
      topicLabelZh: "快速诊断",
      topicLabelEn: "Quick Diagnosis",
      summary: rawInput
        ? (isZh ? "当前想法输入：\n" : "Current idea:\n") + rawInput.slice(0, 500)
        : isZh
          ? "用户在进行 3 步快速诊断，可讨论想法评估、问题设计、报告解读。"
          : "User is in quick diagnosis; can discuss idea validation, questions, report.",
      personas: [],
    });
  }, [setPageContext, isZh, rawInput]);

  const analyze = async () => {
    if (!rawInput.trim()) return;
    setError(null);
    setPhase("analyzing1");
    try {
      const diagnosis = await createQuickDiagnosis({
        rawInput: rawInput.trim(),
        locale: localeKey,
      });
      const system = isZh ? diagnosisAnalyzePrompt.system.zh : diagnosisAnalyzePrompt.system.en;
      const user = (isZh ? diagnosisAnalyzePrompt.user.zh : diagnosisAnalyzePrompt.user.en).replace("{{raw_input}}", rawInput.trim());
      const text = await runModelChatCompletion({
        system,
        user,
        maxTokens: 4096,
        temperature: 0.3,
      });
      const parsed = extractJsonObjectFromText(text);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error(isZh ? "分析结果不是有效 JSON" : "Analyze result is not valid JSON");
      }

      const result = parsed as Record<string, unknown>;
      const preliminaryAnalysis =
        (result.preliminary_analysis as Record<string, unknown>) ?? result;
      const questionList = (result.questions as Array<Record<string, unknown>>) ?? [];
      const newTitle =
        typeof preliminaryAnalysis.idea_title === "string"
          ? preliminaryAnalysis.idea_title
          : rawInput.slice(0, 36);

      await updateQuickDiagnosis({
        id: diagnosis.id,
        title: newTitle,
        preliminaryJson: JSON.stringify(preliminaryAnalysis),
        questionsJson: JSON.stringify(questionList),
      });

      setDiagnosisId(diagnosis.id);
      setPreliminary(preliminaryAnalysis);
      setQuestions(questionList);
      setReport(null);
      setPhase("questioning");
      await refreshHistory();
    } catch (unknownError) {
      setError(String(unknownError));
      setPhase("idle");
    }
  };

  const submitAnswers = async () => {
    if (!preliminary || !diagnosisId) return;
    setError(null);
    setPhase("analyzing2");
    const userAnswers = Object.entries(answers).map(([questionId, selected]) => ({
      question_id: questionId,
      selected,
      ...(otherText[questionId]?.trim() ? { other_text: otherText[questionId].trim() } : {}),
    }));

    try {
      const system = isZh ? diagnosisReportPrompt.system.zh : diagnosisReportPrompt.system.en;
      const user = (isZh ? diagnosisReportPrompt.user.zh : diagnosisReportPrompt.user.en)
        .replace("{{preliminary_analysis}}", JSON.stringify(preliminary))
        .replace("{{user_answers}}", JSON.stringify(userAnswers));
      const text = await runModelChatCompletion({
        system,
        user,
        maxTokens: 8192,
        temperature: 0.25,
      });
      const parsed = extractJsonObjectFromText(text);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error(isZh ? "报告结果不是有效 JSON" : "Report result is not valid JSON");
      }
      const result = parsed as Record<string, unknown>;
      const reportObject = (result.report as Record<string, unknown>) ?? result;
      const shareCardObject =
        (result.share_card as Record<string, unknown> | undefined) ?? null;
      const score =
        typeof reportObject.score === "number"
          ? Math.round(reportObject.score)
          : undefined;
      const verdict =
        typeof reportObject.verdict === "string" ? reportObject.verdict : undefined;

      await updateQuickDiagnosis({
        id: diagnosisId,
        userAnswersJson: JSON.stringify(userAnswers),
        reportJson: JSON.stringify(reportObject),
        shareCardJson: shareCardObject ? JSON.stringify(shareCardObject) : undefined,
        score,
        verdict,
      });

      setReport(reportObject);
      setShareCard(shareCardObject);
      setPhase("report");
      await refreshHistory();
    } catch (unknownError) {
      setError(String(unknownError));
      setPhase("questioning");
    }
  };

  const upgradeToOpportunity = async () => {
    if (!report) return;
    setError(null);
    try {
      const draft = report.opportunity_draft as
        | {
            title?: string;
            raw_description?: string;
            raw_target_user?: string;
            raw_problem?: string;
          }
        | undefined;

      const created = await createOpportunitySession({
        title: draft?.title || safeString(report.idea_title) || "Untitled opportunity",
        rawDescription: draft?.raw_description || rawInput,
        rawTargetUser:
          draft?.raw_target_user ||
          safeString((report.target_user as Record<string, unknown> | undefined)?.first_user),
        rawProblem:
          draft?.raw_problem ||
          safeString((report.supply_demand as Record<string, unknown> | undefined)?.gap),
        scoreOverall: typeof report.score === "number" ? Math.round(report.score) : null,
        currentStep: 1,
        phase: "phase1",
      });

      if (diagnosisId) {
        await updateQuickDiagnosis({
          id: diagnosisId,
          upgradedToSessionId: created.id,
        });
      }
      navigate(`/opportunities/${created.id}`);
    } catch (unknownError) {
      setError(String(unknownError));
    }
  };

  const restart = () => {
    setPhase("idle");
    setDiagnosisId(null);
    setPreliminary(null);
    setQuestions([]);
    setAnswers({});
    setOtherText({});
    setReport(null);
    setShareCard(null);
    setChatMessages([]);
    setChatInput("");
    setError(null);
  };

  const sendChat = async (content: string) => {
    if (!report) return;
    const text = content.trim();
    if (!text || chatLoading) return;
    const userMessage: ChatMsg = { role: "user", content: text };
    const nextMessages = [...chatMessages, userMessage];
    setChatMessages(nextMessages);
    setChatInput("");
    setChatLoading(true);

    try {
      const summary = buildReportSummary(report, isZh);
      const conversation = nextMessages
        .map((msg) => `${msg.role === "assistant" ? "Assistant" : "User"}: ${msg.content}`)
        .join("\n\n");
      const reply = await runModelChatCompletion({
        system: isZh
          ? `你是一位机会分析教练。基于以下快速诊断报告，帮助用户缩小目标用户、重构问题或发现关键痛点。请直接、简洁、可执行。\n\n报告摘要:\n${summary}`
          : `You are an opportunity coach. Based on this quick diagnosis report, help the user narrow target users, reframe the problem, and find key pain points. Be concise and actionable.\n\nReport summary:\n${summary}`,
        user: conversation,
        maxTokens: 1200,
        temperature: 0.4,
      });
      setChatMessages((current) => [...current, { role: "assistant", content: reply.trim() }]);
    } catch (unknownError) {
      setChatMessages((current) => [
        ...current,
        { role: "assistant", content: `${isZh ? "回复失败" : "Reply failed"}: ${String(unknownError)}` },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="workspace-stack">
      <section className="panel">
        <header className="panel-header">
          <h2>{isZh ? "3步快速诊断" : "3-Step Quick Validation"}</h2>
          <p>
            {isZh
              ? "3步快速诊断：输入想法、回答关键问题、生成评估报告并升级为机会。"
              : "3-step diagnosis: input idea, answer key questions, generate report, then upgrade to opportunity."}
          </p>
        </header>

        {phase === "idle" ? (
          <div className="quick-input-block">
            <textarea
              value={rawInput}
              onChange={(event) => setRawInput(event.target.value)}
              rows={6}
              placeholder={
                isZh
                  ? "按“想法描述、目标用户、核心问题”输入你的创意..."
                  : "Describe your idea with problem, target user, and solution."
              }
            />
            <div className="quick-actions">
              <button type="button" onClick={() => setRawInput(isZh ? SAMPLE_IDEA_ZH : SAMPLE_IDEA_EN)}>
                {isZh ? "填入示例" : "Fill sample"}
              </button>
              <button type="button" className="primary" onClick={analyze} disabled={!rawInput.trim()}>
                <Zap size={20} strokeWidth={2.25} aria-hidden />
                {isZh ? "开始快速诊断" : "Start Quick Diagnosis"}
              </button>
            </div>
          </div>
        ) : null}

        {phase === "analyzing1" || phase === "analyzing2" ? (
          <div className="loading-card">
            <Loader2 size={22} className="spin" />
            <p>{phase === "analyzing1" ? (isZh ? "正在分析想法..." : "Analyzing idea...") : isZh ? "正在生成报告..." : "Generating report..."}</p>
          </div>
        ) : null}

        {phase === "questioning" && preliminary ? (
          <div className="quick-question-flow">
            <PreliminaryCard analysis={preliminary} isZh={isZh} />
            <QuestionRenderer
              questions={questions}
              answers={answers}
              otherText={otherText}
              onChange={setAnswers}
              onOtherTextChange={(qid, value) =>
                setOtherText((current) => ({ ...current, [qid]: value }))
              }
              isZh={isZh}
            />
            <button type="button" className="primary" onClick={submitAnswers} disabled={!allRequiredAnswered}>
              {isZh ? "提交答案并生成报告" : "Submit Answers & Generate Report"}
            </button>
          </div>
        ) : null}

        {phase === "report" && report ? (
          <div className="quick-report-wrap">
            <DiagnosisReportPanel report={report} shareCard={shareCard} isZh={isZh} />
            <div className="quick-report-actions">
              <button type="button" className="primary" onClick={upgradeToOpportunity}>
                {isZh ? "升级到 12 步深入分析" : "Upgrade to 12-Step Deep Analysis"}
                <ArrowRight size={16} />
              </button>
              <button type="button" onClick={restart}>
                <RotateCcw size={16} />
                {isZh ? "重新诊断" : "Restart"}
              </button>
            </div>
            <section className="chat-panel">
              <header>
                <h3>
                  <MessageCircle size={15} />
                  {isZh ? "与 AI 聊聊" : "Chat with AI"}
                </h3>
              </header>
              <div className="chat-list">
                {chatMessages.map((msg, idx) => (
                  <p className={`chat-row ${msg.role}`} key={`${msg.role}-${idx}`}>
                    <strong>{msg.role === "user" ? (isZh ? "你" : "You") : "AI"}：</strong>
                    <span>{msg.content}</span>
                  </p>
                ))}
              </div>
              <div className="chat-input">
                <textarea
                  value={chatInput}
                  onChange={(event) => setChatInput(event.target.value)}
                  rows={2}
                  placeholder={isZh ? "例如：帮我缩小目标用户，谁最值得先服务？" : "Example: Help me narrow down target users."}
                />
                <button type="button" onClick={() => sendChat(chatInput)} disabled={chatLoading || !chatInput.trim()}>
                  {chatLoading ? <Loader2 size={16} className="spin" /> : <Send size={16} />}
                </button>
              </div>
            </section>
          </div>
        ) : null}

        {error ? <p className="error-text">{error}</p> : null}
      </section>

      <section className="panel">
        <header className="panel-header">
          <h2>{isZh ? "快速诊断历史" : "Quick History"}</h2>
          <p>
            {isZh
              ? `最近 ${histories.length} 条；摘要来自报告一句话或原始想法节选。`
              : `${histories.length} recent records; preview uses report one-liner or idea excerpt.`}
          </p>
        </header>
        <div className="quick-history-list">
          {histories.length === 0 ? (
            <p className="quick-history-empty">
              {isZh ? "暂无历史。完成一次诊断后会显示在这里。" : "No history yet. Completed runs appear here."}
            </p>
          ) : null}
          {histories.map((item) => {
            const meta = diagnosisHistoryMeta(item, isZh);
            return (
              <article className="quick-history-card" key={item.id}>
                <div className="quick-history-card-top">
                  <h3 className="quick-history-title">{item.title || (isZh ? "未命名诊断" : "Untitled diagnosis")}</h3>
                  <span className={`quick-history-status ${meta.statusClass}`}>{meta.statusLabel}</span>
                </div>
                <div className="quick-history-meta">
                  {meta.score != null ? (
                    <span className="quick-history-pill quick-history-pill--score">{meta.score}/10</span>
                  ) : null}
                  {meta.verdict ? (
                    <span className="quick-history-pill quick-history-pill--verdict">{meta.verdict}</span>
                  ) : null}
                  <time className="quick-history-time" dateTime={item.updatedAt}>
                    {new Date(item.updatedAt).toLocaleString(isZh ? "zh-CN" : "en-US")}
                  </time>
                </div>
                <p className="quick-history-preview">{meta.subtitle}</p>
                <div className="quick-history-actions">
                  <button type="button" className="btn btn-secondary" onClick={() => restoreDiagnosis(item.id)}>
                    {meta.hasReport ? (isZh ? "打开报告" : "Open report") : isZh ? "继续" : "Continue"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function PreliminaryCard({ analysis, isZh }: { analysis: PreliminaryAnalysis; isZh: boolean }) {
  const title = safeString(analysis.idea_title);
  const score = analysis.preliminary_score;
  const targetUser = analysis.target_user as Record<string, unknown> | undefined;
  const painPoint = analysis.pain_point as Record<string, unknown> | undefined;

  return (
    <article className="quick-preliminary-card" aria-label={isZh ? "第一阶段初步分析" : "Phase 1 preliminary analysis"}>
      <header className="quick-preliminary-card__head">
        <h3>{title || (isZh ? "初步判断" : "Preliminary Analysis")}</h3>
        {score != null ? (
          <span className="quick-preliminary-score">{safeString(score)}/10</span>
        ) : null}
      </header>
      <div className="quick-preliminary-grid">
        <div className="quick-preliminary-metric">
          <span className="quick-preliminary-metric__label">{isZh ? "目标用户清晰度" : "Target specificity"}</span>
          <span className="quick-preliminary-metric__value">{safeString(targetUser?.specificity || "—")}</span>
        </div>
        <div className="quick-preliminary-metric quick-preliminary-metric--wide">
          <span className="quick-preliminary-metric__label">{isZh ? "痛点画像" : "Pain profile"}</span>
          <ul className="quick-preliminary-dims">
            <li>
              <span>{isZh ? "身份" : "Identity"}</span>
              <strong>{safeString(painPoint?.identity) || "—"}</strong>
            </li>
            <li>
              <span>{isZh ? "紧迫" : "Urgency"}</span>
              <strong>{safeString(painPoint?.urgency) || "—"}</strong>
            </li>
            <li>
              <span>{isZh ? "风险" : "Risk"}</span>
              <strong>{safeString(painPoint?.risk) || "—"}</strong>
            </li>
            <li>
              <span>{isZh ? "频次" : "Recurrence"}</span>
              <strong>{safeString(painPoint?.recurrence) || "—"}</strong>
            </li>
          </ul>
        </div>
      </div>
    </article>
  );
}

function QuestionRenderer({
  questions,
  answers,
  onChange,
  otherText,
  onOtherTextChange,
  isZh,
}: {
  questions: Question[];
  answers: Record<string, string[]>;
  onChange: (answers: Record<string, string[]>) => void;
  otherText: Record<string, string>;
  onOtherTextChange: (qid: string, value: string) => void;
  isZh: boolean;
}) {
  return (
    <div className="quick-question-list">
      {questions.map((question, index) => {
        const qid = String(question.id);
        const options = Array.isArray(question.options)
          ? (question.options as Array<Record<string, unknown>>)
          : [];
        const selected = answers[qid] ?? [];
        const multi = question.type === "multi_choice";
        const hasOther = selected.includes("other");
        const inputName = `quick-diagnosis-q-${qid}`;
        return (
          <article className="quick-question-card" key={qid}>
            <header className="quick-question-card__head">
              <span className="quick-question-card__index">{isZh ? `第 ${index + 1} 题` : `Q${index + 1}`}</span>
              <div className="quick-question-card__titles">
                <h4>{safeString(question.question)}</h4>
                {question.required !== false ? (
                  <span className="quick-question-required" title={isZh ? "必答" : "Required"}>
                    {isZh ? "必答" : "Required"}
                  </span>
                ) : (
                  <span className="quick-question-optional">{isZh ? "选答" : "Optional"}</span>
                )}
              </div>
            </header>
            {safeString(question.why) ? (
              <p className="quick-question-why">{safeString(question.why)}</p>
            ) : null}
            <div className="quick-option-list">
              {options.map((opt) => {
                const id = String(opt.id);
                const active = selected.includes(id);
                return (
                  <label className={`quick-option ${active ? "is-active" : ""}`} key={id}>
                    <input
                      name={multi ? undefined : inputName}
                      type={multi ? "checkbox" : "radio"}
                      checked={active}
                      onChange={(event) => {
                        if (multi) {
                          const next = event.target.checked
                            ? [...selected, id]
                            : selected.filter((item) => item !== id);
                          onChange({ ...answers, [qid]: next });
                        } else {
                          onChange({ ...answers, [qid]: [id] });
                        }
                      }}
                    />
                    <span>{safeString(opt.label)}</span>
                  </label>
                );
              })}
              <label className={`quick-option ${hasOther ? "is-active" : ""}`}>
                <input
                  name={multi ? undefined : inputName}
                  type={multi ? "checkbox" : "radio"}
                  checked={hasOther}
                  onChange={(event) => {
                    if (multi) {
                      const next = event.target.checked
                        ? [...selected, "other"]
                        : selected.filter((item) => item !== "other");
                      onChange({ ...answers, [qid]: next });
                    } else {
                      onChange({ ...answers, [qid]: ["other"] });
                    }
                  }}
                />
                <span>{isZh ? "其他（请补充）" : "Other (please specify)"}</span>
              </label>
            </div>
            {hasOther ? (
              <input
                className="quick-other-input"
                value={otherText[qid] ?? ""}
                onChange={(event) => onOtherTextChange(qid, event.target.value)}
                placeholder={isZh ? "输入你的补充信息" : "Add your details"}
              />
            ) : null}
          </article>
        );
      })}
    </div>
  );
}

function DiagnosisReportPanel({ report, shareCard, isZh }: { report: Report; shareCard: ShareCard; isZh: boolean }) {
  const score = report.score;
  const verdict = safeString(report.verdict);
  const oneLiner = safeString(report.one_liner);
  const scoreReasoning = safeString(report.score_reasoning);
  const improvementAreas = Array.isArray(report.improvement_areas)
    ? (report.improvement_areas as string[])
    : [];
  const actionChecklist = Array.isArray(report.action_checklist)
    ? (report.action_checklist as Array<Record<string, unknown>>)
    : [];
  const fatalFlaws = Array.isArray(report.fatal_flaws) ? (report.fatal_flaws as string[]) : [];

  return (
    <section className="quick-report-panel">
      <header>
        <h3>{safeString(report.idea_title)}</h3>
        <div className="quick-report-kpis">
          <span className="big">{score != null ? `${safeString(score)}/10` : "N/A"}</span>
          <span className={`verdict ${verdict.toLowerCase()}`}>{verdict || "CAUTION"}</span>
        </div>
      </header>

      {oneLiner ? <p className="quick-report-line">"{oneLiner}"</p> : null}
      {scoreReasoning ? (
        <div className="quick-report-block">
          <h4>{isZh ? "评分理由" : "Score Reasoning"}</h4>
          <p>{scoreReasoning}</p>
        </div>
      ) : null}
      {improvementAreas.length > 0 ? (
        <div className="quick-report-block">
          <h4>{isZh ? "可改进方向" : "Improvement Areas"}</h4>
          <ul>
            {improvementAreas.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {actionChecklist.length > 0 ? (
        <div className="quick-report-block">
          <h4>{isZh ? "行动清单" : "Action Checklist"}</h4>
          <ul>
            {actionChecklist.map((item, idx) => (
              <li key={String(idx)}>
                {safeString(item.timeframe)}: {safeString(item.action)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {fatalFlaws.length > 0 ? (
        <div className="quick-report-block danger">
          <h4>{isZh ? "致命缺陷" : "Fatal Flaws"}</h4>
          <ul>
            {fatalFlaws.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {shareCard ? (
        <div className="quick-report-block">
          <h4>{isZh ? "分享卡片摘要" : "Share Card Summary"}</h4>
          <p>{isZh ? "优势" : "Highlight"}: {safeString(shareCard.highlight)}</p>
          <p>{isZh ? "风险" : "Risk"}: {safeString(shareCard.warning)}</p>
        </div>
      ) : null}
    </section>
  );
}
