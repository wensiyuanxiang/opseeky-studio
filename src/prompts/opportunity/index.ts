export type DeepStep = {
  stepNum: number;
  phase: 1 | 2 | 3;
  key: string;
  titleZh: string;
  titleEn: string;
  outputHint: string;
  systemZh: string;
  systemEn: string;
  userZh: string;
  userEn: string;
};

export const deepAnalysisSteps: DeepStep[] = [
  {
    stepNum: 1,
    phase: 1,
    key: "step_1",
    titleZh: "机会重述",
    titleEn: "Restate Opportunity",
    outputHint: "problem_definition, solution_form, target_user, value_proposition, ambiguities[]",
    systemZh:
      "你是严格的机会分析师。输出必须是 JSON，不要解释。若信息不足应直接标注。",
    systemEn:
      "You are a strict opportunity analyst. Output JSON only, no explanation. Mark gaps clearly.",
    userZh:
      "根据输入重述机会，指出关键模糊点。字段: problem_definition, solution_form, target_user, value_proposition, ambiguities(array).",
    userEn:
      "Restate the opportunity and surface ambiguities. Fields: problem_definition, solution_form, target_user, value_proposition, ambiguities(array).",
  },
  {
    stepNum: 2,
    phase: 1,
    key: "step_2",
    titleZh: "关键假设",
    titleEn: "Core Assumptions",
    outputHint: "assumption_demand, assumption_payment, assumption_scale",
    systemZh:
      "你是商业假设分析师。每条假设必须可证伪、可验证、带阈值。输出 JSON。",
    systemEn:
      "You are a business-assumption analyst. Each assumption must be falsifiable and testable with thresholds. JSON only.",
    userZh:
      "输出 assumption_demand, assumption_payment, assumption_scale 三条完整假设句。",
    userEn:
      "Return three complete assumptions: assumption_demand, assumption_payment, assumption_scale.",
  },
  {
    stepNum: 3,
    phase: 1,
    key: "step_3",
    titleZh: "Persona 构建",
    titleEn: "Persona Design",
    outputHint: "personas[]",
    systemZh:
      "你是用户研究专家。生成 4 个真实 persona（3 user + 1 investor）。输出 JSON。",
    systemEn:
      "You are a user research expert. Generate 4 realistic personas (3 users + 1 investor). JSON only.",
    userZh:
      "输出 personas 数组。每项包含 name, occupation, age, location, income_range, background, pain_point, concerns, focus_points, type。",
    userEn:
      "Return personas array. Each item must include name, occupation, age, location, income_range, background, pain_point, concerns, focus_points, type.",
  },
  {
    stepNum: 4,
    phase: 1,
    key: "step_4",
    titleZh: "阶段摘要",
    titleEn: "Phase Summary",
    outputHint: "phase1_summary, decision, next_actions[]",
    systemZh:
      "你是结构化总结专家。根据前 3 步给出结论，输出 JSON。",
    systemEn:
      "You are a structured summarization expert. Give a conclusion based on first 3 steps. JSON only.",
    userZh:
      "输出 phase1_summary, decision(go|caution|no_go), next_actions 数组。",
    userEn:
      "Return phase1_summary, decision(go|caution|no_go), and next_actions array.",
  },
  {
    stepNum: 5,
    phase: 2,
    key: "step_5",
    titleZh: "市场规模",
    titleEn: "Market Sizing",
    outputHint: "tam, sam, som, assumptions[]",
    systemZh:
      "你是市场分析师。给出 TAM/SAM/SOM 估算及假设来源。输出 JSON。",
    systemEn:
      "You are a market analyst. Provide TAM/SAM/SOM estimates and assumptions. JSON only.",
    userZh: "输出 tam, sam, som 及 assumptions 数组。",
    userEn: "Return tam, sam, som and assumptions array.",
  },
  {
    stepNum: 6,
    phase: 2,
    key: "step_6",
    titleZh: "竞品分析",
    titleEn: "Competitor Analysis",
    outputHint: "competitors[], gaps[], threats[]",
    systemZh:
      "你是竞品策略分析师。识别直接替代方案与进入壁垒。输出 JSON。",
    systemEn:
      "You are a competitor strategist. Identify direct alternatives and barriers. JSON only.",
    userZh: "输出 competitors, gaps, threats 数组。",
    userEn: "Return competitors, gaps, threats arrays.",
  },
  {
    stepNum: 7,
    phase: 2,
    key: "step_7",
    titleZh: "机会与风险评分",
    titleEn: "Opportunity & Risk Score",
    outputHint: "score_demand, score_market, score_competition, score_business, score_overall, go_no_go",
    systemZh:
      "你是投资委员会评分官。请给出四维评分及综合分，评分要保守。输出 JSON。",
    systemEn:
      "You are an investment committee scorer. Provide 4-dim scores and overall score conservatively. JSON only.",
    userZh:
      "输出 score_demand, score_market, score_competition, score_business, score_overall(0-10), go_no_go。",
    userEn:
      "Return score_demand, score_market, score_competition, score_business, score_overall(0-10), go_no_go.",
  },
  {
    stepNum: 8,
    phase: 3,
    key: "step_8",
    titleZh: "定位策略",
    titleEn: "Positioning",
    outputHint: "positioning_statement, icp, key_message",
    systemZh:
      "你是产品定位顾问。输出可执行的定位陈述。JSON。",
    systemEn:
      "You are a positioning consultant. Return actionable positioning statement. JSON only.",
    userZh: "输出 positioning_statement, icp, key_message。",
    userEn: "Return positioning_statement, icp, key_message.",
  },
  {
    stepNum: 9,
    phase: 3,
    key: "step_9",
    titleZh: "定价策略",
    titleEn: "Pricing Strategy",
    outputHint: "pricing_model, price_points[], rationale",
    systemZh:
      "你是定价策略顾问。输出可落地的价格梯度。JSON。",
    systemEn:
      "You are a pricing strategist. Return practical pricing tiers. JSON only.",
    userZh: "输出 pricing_model, price_points 数组, rationale。",
    userEn: "Return pricing_model, price_points array, rationale.",
  },
  {
    stepNum: 10,
    phase: 3,
    key: "step_10",
    titleZh: "商业画布",
    titleEn: "Lean Canvas",
    outputHint: "canvas{problem,solution,unique_value_proposition,customer_segments,channels,revenue_streams,cost_structure,key_metrics,unfair_advantage}",
    systemZh:
      "你是精益画布专家。输出完整 9 宫格 JSON。",
    systemEn:
      "You are a lean-canvas specialist. Output full 9-block JSON.",
    userZh: "输出 canvas 对象，包含九宫格所有字段。",
    userEn: "Return a canvas object with all nine blocks.",
  },
  {
    stepNum: 11,
    phase: 3,
    key: "step_11",
    titleZh: "MVP 路线图",
    titleEn: "MVP Roadmap",
    outputHint: "mvp_scope, milestones[], non_goals[]",
    systemZh:
      "你是 MVP 产品经理。输出最小可行范围和里程碑。JSON。",
    systemEn:
      "You are an MVP product manager. Return minimal scope and milestones. JSON only.",
    userZh: "输出 mvp_scope, milestones 数组, non_goals 数组。",
    userEn: "Return mvp_scope, milestones array, non_goals array.",
  },
  {
    stepNum: 12,
    phase: 3,
    key: "step_12",
    titleZh: "品牌与叙事",
    titleEn: "Brand & Narrative",
    outputHint: "brand_core, tagline, narrative, launch_plan[]",
    systemZh:
      "你是品牌策略顾问。输出品牌核心与叙事计划。JSON。",
    systemEn:
      "You are a brand strategist. Return brand core and narrative plan. JSON only.",
    userZh: "输出 brand_core, tagline, narrative, launch_plan 数组。",
    userEn: "Return brand_core, tagline, narrative, launch_plan array.",
  },
];
