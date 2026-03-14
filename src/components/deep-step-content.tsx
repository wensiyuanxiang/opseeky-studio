import type { ReactNode } from "react";
import {
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  BarChart2,
  DollarSign,
  Lightbulb,
  MessageCircle,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";

export function toText(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return v.map((i) => toText(i)).filter(Boolean).join(", ");
  if (typeof v === "object" && v !== null) {
    const obj = v as Record<string, unknown>;
    for (const key of ["description", "value", "text", "content"]) {
      if (key in obj && obj[key] != null) return toText(obj[key]);
    }
  }
  return String(v);
}

function toStrArray(v: unknown): string[] {
  if (v == null) return [];
  if (typeof v === "string") return v ? [v] : [];
  if (Array.isArray(v)) return v.map((i) => toText(i)).filter(Boolean);
  if (typeof v === "object" && v !== null) {
    return Object.values(v as Record<string, unknown>).map(toText).filter(Boolean);
  }
  return [String(v)];
}

function Section({
  label,
  children,
  variant = "default",
  icon,
}: {
  label: string;
  children: ReactNode;
  variant?: "default" | "danger" | "warn" | "highlight" | "muted";
  icon?: ReactNode;
}) {
  return (
    <div className={`deep-step-section deep-step-section--${variant}`}>
      <div className="deep-step-section-head">
        {icon && <span className="deep-step-section-icon">{icon}</span>}
        <span className="deep-step-label">{label}</span>
      </div>
      <div className="deep-step-value">{children}</div>
    </div>
  );
}

function SectionList({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <Section label={label}>
      <ul className="deep-step-list">
        {items.map((text, i) => (
          <li key={i}>{text}</li>
        ))}
      </ul>
    </Section>
  );
}

import type { PersonaInfo } from "../lib/persona-chat";

type StepContentProps = {
  stepNum: number;
  data: Record<string, unknown>;
  isZh: boolean;
  onPersonaChat?: (persona: { id: string; name: string; occupation: string; type: string }) => void;
  onPersonaProfileClick?: (persona: PersonaInfo) => void;
};

export function DeepStepContent({ stepNum, data, isZh, onPersonaChat, onPersonaProfileClick }: StepContentProps): ReactNode {
  const t = (zh: string, en: string) => (isZh ? zh : en);
  const get = (key: string) => data[key];
  const text = (key: string) => toText(get(key));


  switch (stepNum) {
    case 1: {
      const problem = text("problem_definition");
      const solution = text("solution_form");
      const target = text("target_user");
      const value = text("value_proposition");
      const ambiguities = toStrArray(get("ambiguities")).filter(
        (s) => s && s !== "[object Object]"
      );
      const hasAny = problem || solution || target || value || ambiguities.length > 0;
      if (!hasAny) return null;
      return (
        <div className="deep-step-sections">
          {problem && (
            <Section label={t("问题定义", "Problem")}>
              <p>{problem}</p>
            </Section>
          )}
          {solution && (
            <Section label={t("方案形式", "Solution form")}>
              <p>{solution}</p>
            </Section>
          )}
          {target && (
            <Section label={t("目标用户", "Target user")}>
              <p>{target}</p>
            </Section>
          )}
          {value && (
            <Section label={t("价值主张", "Value proposition")}>
              <p>{value}</p>
            </Section>
          )}
          {ambiguities.length > 0 && (
            <Section label={t("模糊点", "Ambiguities")} variant="muted">
              <ul className="deep-step-list">
                {ambiguities.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      );
    }

    case 2: {
      const demand =
        text("assumption_demand") ||
        text("assumptionDemand") ||
        text("demand_assumption");
      const payment =
        text("assumption_payment") ||
        text("assumptionPayment") ||
        text("payment_assumption");
      const scale =
        text("assumption_scale") ||
        text("assumptionScale") ||
        text("scale_assumption");
      const hasAny = demand || payment || scale;
      if (!hasAny) return null;
      return (
        <div className="deep-step-sections">
          {demand && (
            <Section label={t("需求假设", "Demand assumption")}>
              <p>{demand}</p>
            </Section>
          )}
          {payment && (
            <Section label={t("付费假设", "Payment assumption")}>
              <p>{payment}</p>
            </Section>
          )}
          {scale && (
            <Section label={t("规模假设", "Scale assumption")}>
              <p>{scale}</p>
            </Section>
          )}
        </div>
      );
    }

    case 3: {
      const raw = get("personas");
      const list = Array.isArray(raw) ? raw : [];
      if (list.length === 0) return null;
      return (
        <div className="deep-step-sections">
          <div className="deep-step-personas deep-step-personas--two-col">
            {list.map((p: unknown, i: number) => {
              const o = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
              const name = toText(o.name);
              const type = toText(o.type) || (i < 3 ? "user" : "investor");
              const occupation = toText(o.occupation);
              const background = toText(o.background);
              const painPoint = toText(o.pain_point ?? o.painPoint);
              const concerns = toText(o.concerns);
              const focusPoints = toStrArray(o.focus_points ?? o.focusPoints);
              const personaId = String(o.id ?? `persona-3-${i}`);
              const toStr = (v: unknown) => (v != null ? String(v) : "");
              const toNum = (v: unknown) => (typeof v === "number" ? v : null);
              const personaInfo: PersonaInfo = {
                id: personaId,
                name: name || "",
                occupation,
                background,
                age: toNum(o.age),
                location: o.location != null ? toStr(o.location) : null,
                incomeRange: toStr(o.income_range ?? o.incomeRange),
                painPoint,
                concerns,
                type,
              };
              return (
                <div key={i} className="deep-step-persona-card">
                  <div className="deep-step-persona-head">
                    <div
                      className={`deep-step-persona-avatar${onPersonaProfileClick ? " deep-step-persona-avatar--clickable" : ""}`}
                      role={onPersonaProfileClick ? "button" : undefined}
                      tabIndex={onPersonaProfileClick ? 0 : undefined}
                      title={onPersonaProfileClick ? (isZh ? "查看设定" : "View profile") : undefined}
                      onClick={() => onPersonaProfileClick?.(personaInfo)}
                      onKeyDown={onPersonaProfileClick ? (e) => e.key === "Enter" && onPersonaProfileClick(personaInfo) : undefined}
                    >
                      {name ? name.charAt(0).toUpperCase() : "?"}
                    </div>
                    <div className="deep-step-persona-meta">
                      <span className="deep-step-persona-name">{name || "—"}</span>
                      <span className="deep-step-persona-type">
                        {type === "investor" ? t("投资人", "Investor") : t("用户", "User")}
                      </span>
                    </div>
                  </div>
                  {occupation && (
                    <p className="deep-step-persona-occupation">{occupation}</p>
                  )}
                  {background && (
                    <div>
                      <span className="deep-step-label">{t("背景", "Background")}</span>
                      <p className="deep-step-value">{background}</p>
                    </div>
                  )}
                  {painPoint && (
                    <div>
                      <span className="deep-step-label">{t("痛点", "Pain points")}</span>
                      <p className="deep-step-value">{painPoint}</p>
                    </div>
                  )}
                  {concerns && (
                    <div>
                      <span className="deep-step-label">{t("顾虑", "Concerns")}</span>
                      <p className="deep-step-value">{concerns}</p>
                    </div>
                  )}
                  {focusPoints.length > 0 && (
                    <div>
                      <span className="deep-step-label">{t("关注点", "Focus")}</span>
                      <ul className="deep-step-list">
                        {focusPoints.map((f, j) => (
                          <li key={j}>{f}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {onPersonaChat && (
                    <div className="deep-step-persona-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm deep-step-persona-chat-btn"
                        onClick={() => onPersonaChat({ id: personaId, name: name || "", occupation, type })}
                      >
                        <MessageCircle size={14} />
                        {t("开始对话", "Open chat")}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    case 4: {
      const summary = text("phase1_summary") || text("summary");
      const decision = text("decision");
      const nextActions = toStrArray(get("next_actions")).filter(Boolean);
      const hasAny = summary || decision || nextActions.length > 0;
      if (!hasAny) return null;
      return (
        <div className="deep-step-sections">
          {summary && (
            <Section label={t("阶段小结", "Phase summary")}>
              <p>{summary}</p>
            </Section>
          )}
          {decision && (
            <Section label={t("决策", "Decision")}>
              <span
                className={`deep-step-badge deep-step-badge--${(decision || "").toLowerCase()}`}
              >
                {decision}
              </span>
            </Section>
          )}
          {nextActions.length > 0 && (
            <SectionList label={t("下一步", "Next actions")} items={nextActions} />
          )}
        </div>
      );
    }

    case 5: {
      const tam = text("tam");
      const sam = text("sam");
      const som = text("som");
      const stage = text("market_stage");
      const notes = text("market_notes");
      const assumptions = toStrArray(get("assumptions"));
      const hasAny = tam || sam || som || stage || notes || assumptions.length > 0;
      if (!hasAny) return null;
      return (
        <div className="deep-step-sections">
          {(tam || sam || som) && (
            <Section label="TAM / SAM / SOM" variant="highlight" icon={<Sparkles size={18} />}>
              <div className="deep-step-market-size">
                <div className="deep-step-chart-wrap deep-step-chart-donut">
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie
                        data={[{ name: "TAM", value: 1 }]}
                        dataKey="value"
                        innerRadius="65%"
                        outerRadius="100%"
                        fill="var(--chart-1)"
                        stroke="var(--bg-panel)"
                        strokeWidth={2}
                      >
                        <Cell fill="var(--chart-1)" />
                      </Pie>
                      <Pie
                        data={[{ name: "SAM", value: 1 }]}
                        dataKey="value"
                        innerRadius="35%"
                        outerRadius="65%"
                        fill="var(--chart-2)"
                        stroke="var(--bg-panel)"
                        strokeWidth={2}
                      >
                        <Cell fill="var(--chart-2)" />
                      </Pie>
                      <Pie
                        data={[{ name: "SOM", value: 1 }]}
                        dataKey="value"
                        innerRadius={0}
                        outerRadius="35%"
                        fill="var(--chart-3)"
                        stroke="var(--bg-panel)"
                        strokeWidth={2}
                      >
                        <Cell fill="var(--chart-3)" />
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="deep-step-market-text">
                  {tam && (
                    <p>
                      <strong>{t("总市场 TAM", "TAM")}</strong>: {tam}
                    </p>
                  )}
                  {sam && (
                    <p>
                      <strong>{t("可服务 SAM", "SAM")}</strong>: {sam}
                    </p>
                  )}
                  {som && (
                    <p>
                      <strong>{t("可获得 SOM", "SOM")}</strong>: {som}
                    </p>
                  )}
                </div>
              </div>
            </Section>
          )}
          {stage && (
            <Section label={t("市场阶段", "Market stage")}>
              <p>{stage}</p>
            </Section>
          )}
          {notes && (
            <Section label={t("说明", "Notes")}>
              <p>{notes}</p>
            </Section>
          )}
          {assumptions.length > 0 && (
            <SectionList label={t("假设", "Assumptions")} items={assumptions} />
          )}
        </div>
      );
    }

    case 6: {
      const direct =
        Array.isArray(get("direct_competitors"))
          ? (get("direct_competitors") as unknown[])
          : Array.isArray(get("competitors"))
            ? (get("competitors") as unknown[])
            : [];
      const indirect = Array.isArray(get("indirect_competitors"))
        ? (get("indirect_competitors") as unknown[])
        : [];
      const gaps = toStrArray(get("gaps"));
      const threats = toStrArray(get("threats"));
      const quadrant = text("quadrant_notes");
      const diffBlank = text("differentiation_blank");
      const hasAny =
        direct.length > 0 ||
        indirect.length > 0 ||
        gaps.length > 0 ||
        threats.length > 0 ||
        quadrant ||
        diffBlank;
      if (!hasAny) return null;
      return (
        <div className="deep-step-sections">
          {direct.length > 0 && (
            <Section label={t("直接竞品", "Direct competitors")} variant="highlight" icon={<Star size={18} />}>
              {direct.some(
                (d: unknown) =>
                  typeof (d as Record<string, unknown>)?.threat_level === "number" &&
                  typeof (d as Record<string, unknown>)?.differentiation_score === "number"
              ) && (
                <div className="deep-step-quadrant-wrap">
                  <span className="deep-step-quadrant-title">
                    {t("差异化 x 威胁度 象限", "Differentiation vs Threat")}
                  </span>
                  <div className="deep-step-chart-wrap deep-step-chart-scatter">
                    <ResponsiveContainer width="100%" height={220}>
                      <ScatterChart margin={{ top: 12, right: 12, bottom: 12, left: 12 }}>
                        <CartesianGrid strokeDasharray="3 3" className="deep-step-grid" />
                        <XAxis
                          type="number"
                          dataKey="differentiation_score"
                          name={t("差异化", "Differentiation")}
                          domain={[0, 100]}
                          tick={{ fontSize: 10 }}
                        />
                        <YAxis
                          type="number"
                          dataKey="threat_level"
                          name={t("威胁度", "Threat")}
                          domain={[0, 100]}
                          tick={{ fontSize: 10 }}
                        />
                        <Tooltip cursor={{ strokeDasharray: "3 3" }} />
                        <Scatter
                          data={direct.map((d: unknown) => {
                            const o = (d && typeof d === "object" ? d : {}) as Record<string, unknown>;
                            return {
                              name: toText(o.name) || "—",
                              differentiation_score:
                                typeof o.differentiation_score === "number" ? o.differentiation_score : 50,
                              threat_level: typeof o.threat_level === "number" ? o.threat_level : 50,
                            };
                          })}
                          fill="var(--accent)"
                          fillOpacity={0.7}
                        />
                      </ScatterChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
              <ul className="deep-step-competitors">
                {direct.map((c: unknown, i: number) => {
                  const o = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
                  const name = toText(o.name);
                  const desc = toText(o.description);
                  const strength = toText(o.strength ?? o.advantages);
                  const weakness = toText(o.weakness ?? o.disadvantages);
                  return (
                    <li key={i} className="deep-step-competitor-item">
                      <strong className="deep-step-competitor-name">{name || "—"}</strong>
                      {desc && <p className="deep-step-competitor-desc">{desc}</p>}
                      {strength && (
                        <p className="deep-step-competitor-strength">
                          <span className="deep-step-competitor-tag">{t("优势", "Advantages")}:</span> {strength}
                        </p>
                      )}
                      {weakness && (
                        <p className="deep-step-competitor-weakness">
                          <span className="deep-step-competitor-tag">{t("劣势", "Disadvantages")}:</span> {weakness}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Section>
          )}
          {indirect.length > 0 && (
            <Section label={t("间接竞品", "Indirect")}>
              <p>{indirect.map((c: unknown) => toText((c as Record<string, unknown>)?.name)).join(", ")}</p>
            </Section>
          )}
          {gaps.length > 0 && (
            <SectionList label={t("差距/空白", "Gaps")} items={gaps} />
          )}
          {threats.length > 0 && (
            <SectionList label={t("威胁", "Threats")} items={threats} />
          )}
          {quadrant && (
            <Section label={t("象限说明", "Quadrant")}>
              <p>{quadrant}</p>
            </Section>
          )}
          {diffBlank && (
            <Section label={t("差异化空白", "Differentiation gap")}>
              <p>{diffBlank}</p>
            </Section>
          )}
        </div>
      );
    }

    case 7: {
      const opportunities = toStrArray(get("opportunities"));
      const risks = toStrArray(get("risks"));
      const fatalFlaws = toStrArray(get("fatal_flaws"));
      const conclusion = text("conclusion");
      const goNoGo = text("go_no_go");
      const scoreDemand = get("score_demand");
      const scoreMarket = get("score_market");
      const scoreCompetition = get("score_competition");
      const scoreBusiness = get("score_business");
      const scoreOverall = get("score_overall");
      const hasScores =
        typeof scoreDemand === "number" ||
        typeof scoreMarket === "number" ||
        typeof scoreOverall === "number";
      const hasAny =
        opportunities.length > 0 ||
        risks.length > 0 ||
        fatalFlaws.length > 0 ||
        conclusion ||
        goNoGo ||
        hasScores;
      if (!hasAny) return null;

      const barColor = (p: number) =>
        p < 30 ? "danger" : p < 50 ? "warn" : p < 70 ? "caution" : "success";
      return (
        <div className="deep-step-sections">
          {opportunities.length > 0 && (
            <Section label={t("机会点", "Opportunities")} variant="highlight">
              <ul className="deep-step-list">
                {opportunities.map((o, i) => (
                  <li key={i}>{o}</li>
                ))}
              </ul>
            </Section>
          )}
          {fatalFlaws.length > 0 && (
            <Section label={t("致命缺陷", "Fatal flaws")} variant="danger">
              <ul className="deep-step-list">
                {fatalFlaws.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </Section>
          )}
          {risks.length > 0 && (
            <Section label={t("风险点", "Risks")} variant="warn">
              <ul className="deep-step-list">
                {risks.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </Section>
          )}
          {conclusion && (
            <Section label={t("结论", "Conclusion")}>
              <div className="deep-step-conclusion-row">
                {goNoGo && (
                  <span
                    className={`deep-step-badge deep-step-badge--${(goNoGo || "").toLowerCase().replace(/\s/g, "")}`}
                  >
                    {goNoGo === "GO"
                      ? t("建议推进", "GO")
                      : goNoGo === "CAUTION"
                        ? t("需要调整", "CAUTION")
                        : t("不建议推进", "NO GO")}
                  </span>
                )}
                <p>{conclusion}</p>
              </div>
            </Section>
          )}
          {hasScores && (
            <Section label={t("AI 综合评分分析", "AI Score Analysis")} variant="highlight" icon={<Sparkles size={18} />}>
              <div className="deep-step-scores-wrap">
                <div className="deep-step-radar-wrap">
                  <ResponsiveContainer width="100%" height={220}>
                    <RadarChart
                      cx="50%"
                      cy="50%"
                      outerRadius="70%"
                      data={[
                        {
                          subject: t("需求", "Demand"),
                          A: typeof scoreDemand === "number" ? (scoreDemand <= 1 ? scoreDemand * 100 : scoreDemand) : 0,
                          fullMark: 100,
                        },
                        {
                          subject: t("市场", "Market"),
                          A: typeof scoreMarket === "number" ? (scoreMarket <= 1 ? scoreMarket * 100 : scoreMarket) : 0,
                          fullMark: 100,
                        },
                        {
                          subject: t("竞争", "Competition"),
                          A: typeof scoreCompetition === "number" ? (scoreCompetition <= 1 ? scoreCompetition * 100 : scoreCompetition) : 0,
                          fullMark: 100,
                        },
                        {
                          subject: t("商业", "Business"),
                          A: typeof scoreBusiness === "number" ? (scoreBusiness <= 1 ? scoreBusiness * 100 : scoreBusiness) : 0,
                          fullMark: 100,
                        },
                        {
                          subject: t("综合", "Overall"),
                          A:
                            typeof scoreOverall === "number"
                              ? Math.min(100, (scoreOverall <= 10 ? scoreOverall * 10 : scoreOverall))
                              : 0,
                          fullMark: 100,
                        },
                      ]}
                    >
                      <PolarGrid stroke="rgba(99, 102, 241, 0.3)" />
                      <PolarAngleAxis
                        dataKey="subject"
                        tick={{ fill: "var(--text-secondary)", fontSize: 11 }}
                      />
                      <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                      <Radar
                        name={t("得分", "Score")}
                        dataKey="A"
                        stroke="var(--accent)"
                        fill="var(--accent)"
                        fillOpacity={0.4}
                      />
                      <Tooltip />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
                <div className="deep-step-scores">
                  {[
                    { label: t("需求", "Demand"), v: scoreDemand, isPct: true },
                    { label: t("市场", "Market"), v: scoreMarket, isPct: true },
                    { label: t("竞争", "Competition"), v: scoreCompetition, isPct: true },
                    { label: t("商业", "Business"), v: scoreBusiness, isPct: true },
                    { label: t("综合", "Overall"), v: scoreOverall, isPct: false },
                  ].map(({ label, v, isPct }) => {
                    const val = typeof v === "number" ? v : typeof v === "string" ? Number(v) : 0;
                    const p = isPct ? (val <= 1 ? val * 100 : val) : Math.min(100, val * 10);
                    const color = barColor(p);
                    return (
                      <div key={label} className="deep-step-score-row">
                        <span className="deep-step-muted">{label}</span>
                        <div className="deep-step-score-bar-wrap">
                          <div
                            className={`deep-step-score-bar deep-step-score-bar--${color}`}
                            style={{ width: `${Math.min(100, p)}%` }}
                          />
                        </div>
                        <span className="deep-step-score-num">
                          {isPct ? `${Math.round(p)}%` : val}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Section>
          )}
        </div>
      );
    }

    case 8: {
      const positioning =
        text("positioning_statement") || toText(get("positioning_elements"));
      const icp = text("icp");
      const keyMsg = text("key_message");
      const diffStmt = toStrArray(get("differentiation_statements"));
      const valueProps = toStrArray(get("value_propositions"));
      const hasAny =
        positioning || icp || keyMsg || diffStmt.length > 0 || valueProps.length > 0;
      if (!hasAny) return null;
      return (
        <div className="deep-step-sections">
          {positioning && (
            <Section label={t("定位陈述", "Positioning")}>
              <p>{positioning}</p>
            </Section>
          )}
          {icp && (
            <Section label={t("理想客户", "ICP")}>
              <p>{icp}</p>
            </Section>
          )}
          {keyMsg && (
            <Section label={t("关键信息", "Key message")}>
              <p>{keyMsg}</p>
            </Section>
          )}
          {diffStmt.length > 0 && (
            <SectionList
              label={t("差异化陈述", "Differentiation")}
              items={diffStmt}
            />
          )}
          {valueProps.length > 0 && (
            <SectionList
              label={t("价值主张排序", "Value propositions")}
              items={valueProps}
            />
          )}
        </div>
      );
    }

    case 9: {
      const model = text("pricing_model");
      const rationale = text("rationale");
      const pricePoints = toStrArray(get("price_points"));
      const competitorRefs = toStrArray(get("competitor_pricing")).filter(Boolean);
      const competitorRefRaw = get("competitor_references");
      const refs = competitorRefs.length > 0 ? competitorRefs : toStrArray(competitorRefRaw);
      const plansRaw = get("pricing_plans") ?? get("plans");
      const plans = Array.isArray(plansRaw) ? plansRaw : [];
      const hasAny =
        model || rationale || pricePoints.length > 0 || refs.length > 0 || plans.length > 0;
      if (!hasAny) return null;
      return (
        <div className="deep-step-sections">
          {refs.length > 0 && (
            <Section label={t("竞品定价参考", "Competitor pricing")} icon={<DollarSign size={18} />}>
              <ul className="deep-step-list">
                {refs.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </Section>
          )}
          {plans.length > 0 && (
            <Section label={t("定价方案", "Pricing plans")} variant="highlight" icon={<TrendingUp size={18} />}>
              <div className="deep-step-pricing-cards">
                {plans.map((plan: unknown, i: number) => {
                  const p = (plan && typeof plan === "object" ? plan : {}) as Record<string, unknown>;
                  const name = toText(p.name ?? p.title);
                  const price = toText(p.price ?? p.amount);
                  const features = toStrArray(p.features ?? p.description ?? p.desc);
                  const singleDesc = toText(p.description ?? p.desc);
                  return (
                    <div key={i} className="deep-step-pricing-card">
                      <div className="deep-step-pricing-card-title">{name || t("方案", "Plan")}</div>
                      {price && <div className="deep-step-pricing-card-price">{price}</div>}
                      {singleDesc && !features.length && <p className="deep-step-pricing-card-desc">{singleDesc}</p>}
                      {features.length > 0 && (
                        <ul className="deep-step-pricing-card-features">
                          {features.map((f, j) => (
                            <li key={j}>{f}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </Section>
          )}
          {model && (
            <Section label={t("定价模型", "Pricing model")}>
              <p>{model}</p>
            </Section>
          )}
          {pricePoints.length > 0 && (
            <SectionList label={t("价格梯度", "Price points")} items={pricePoints} />
          )}
          {rationale && (
            <Section label={t("依据", "Rationale")}>
              <p>{rationale}</p>
            </Section>
          )}
        </div>
      );
    }

    case 10: {
      const rawCanvas = get("canvas");
      const canvas =
        rawCanvas && typeof rawCanvas === "object" && !Array.isArray(rawCanvas)
          ? (rawCanvas as Record<string, unknown>)
          : data;
      const keys = [
        "customer_segments",
        "problem",
        "solution",
        "unique_value_proposition",
        "revenue_streams",
        "cost_structure",
        "key_metrics",
        "channels",
        "unfair_advantage",
      ] as const;
      const labels: Record<string, { zh: string; en: string }> = {
        problem: { zh: "需求", en: "Problem" },
        solution: { zh: "解决方案", en: "Solution" },
        unique_value_proposition: { zh: "核心卖点", en: "UVP" },
        customer_segments: { zh: "细分用户", en: "Customer segments" },
        channels: { zh: "渠道", en: "Channels" },
        revenue_streams: { zh: "收入", en: "Revenue" },
        cost_structure: { zh: "成本", en: "Cost" },
        key_metrics: { zh: "核心指标", en: "Key metrics" },
        unfair_advantage: { zh: "不公平优势", en: "Unfair advantage" },
      };
      const icons: Record<string, ReactNode> = {
        customer_segments: <Users size={18} />,
        problem: <AlertCircle size={18} />,
        solution: <Lightbulb size={18} />,
        unique_value_proposition: <Sparkles size={18} />,
        revenue_streams: <TrendingUp size={18} />,
        cost_structure: <DollarSign size={18} />,
        key_metrics: <BarChart2 size={18} />,
        channels: <Target size={18} />,
        unfair_advantage: <Star size={18} />,
      };
      const cells = keys.filter((k) => toText(canvas[k]));
      if (cells.length === 0) return null;
      return (
        <div className="deep-step-sections">
          <div className="deep-step-canvas-wrap">
            <div className="deep-step-canvas-title">{t("商业画布", "Business Canvas")}</div>
            <div className="deep-step-canvas deep-step-canvas--grid">
              {cells.map((key) => (
                <div key={key} className="deep-step-canvas-cell">
                  <div className="deep-step-canvas-cell-head">
                    <span className="deep-step-canvas-cell-icon">{icons[key]}</span>
                    <span className="deep-step-label">
                      {isZh ? labels[key]?.zh : labels[key]?.en || key}
                    </span>
                  </div>
                  <p className="deep-step-value">{toText(canvas[key])}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    }

    case 11: {
      const scope = text("mvp_scope");
      const milestones = toStrArray(get("milestones"));
      const nonGoals = toStrArray(get("non_goals"));
      const hasAny = scope || milestones.length > 0 || nonGoals.length > 0;
      if (!hasAny) return null;
      return (
        <div className="deep-step-sections">
          {scope && (
            <Section label={t("MVP 范围", "MVP scope")}>
              <p>{scope}</p>
            </Section>
          )}
          {milestones.length > 0 && (
            <SectionList label={t("里程碑", "Milestones")} items={milestones} />
          )}
          {nonGoals.length > 0 && (
            <SectionList label={t("非目标", "Non-goals")} items={nonGoals} />
          )}
        </div>
      );
    }

    case 12: {
      const brandCore = text("brand_core");
      const tagline = text("tagline");
      const narrative = text("narrative");
      const launchPlan = toStrArray(get("launch_plan"));
      const hasAny = brandCore || tagline || narrative || launchPlan.length > 0;
      if (!hasAny) return null;
      return (
        <div className="deep-step-sections">
          {brandCore && (
            <Section label={t("品牌核心", "Brand core")}>
              <p>{brandCore}</p>
            </Section>
          )}
          {tagline && (
            <Section label={t("口号", "Tagline")}>
              <p className="deep-step-tagline">{tagline}</p>
            </Section>
          )}
          {narrative && (
            <Section label={t("叙事", "Narrative")}>
              <p>{narrative}</p>
            </Section>
          )}
          {launchPlan.length > 0 && (
            <SectionList label={t("发布计划", "Launch plan")} items={launchPlan} />
          )}
        </div>
      );
    }

    default:
      return null;
  }
}

/** Renders step content with formatted UI when possible; falls back to readable JSON. */
export function DeepStepContentDisplay({
  stepNum,
  data,
  isZh,
  onPersonaChat,
  onPersonaProfileClick,
}: StepContentProps): ReactNode {
  const formatted = DeepStepContent({ stepNum, data, isZh, onPersonaChat, onPersonaProfileClick });
  if (formatted != null) return formatted;
  if (!data || Object.keys(data).length === 0) return null;
  return (
    <pre className="deep-step-pre">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}
