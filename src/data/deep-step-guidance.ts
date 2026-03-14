/**
 * Per-step guidance: subtitle, pitfalls, risk, warning.
 * Matches reference web (StepShell detailDescription / warningText) for consistent colors and tone.
 */
export type StepGuidance = {
  subtitleZh: string;
  subtitleEn: string;
  pitfallsZh: string;
  pitfallsEn: string;
  riskZh: string;
  riskEn: string;
  warningZh: string;
  warningEn: string;
};

export const deepStepGuidance: Record<number, StepGuidance> = {
  1: {
    subtitleZh: "把想法整理成清晰的问题、方案与价值描述，让后续分析有统一口径。",
    subtitleEn: "Turns your idea into a clear problem, solution, and value statement so later steps stay aligned.",
    pitfallsZh: "常见踩坑：描述太泛、问题与方案不对应、没有明确价值主张，后续步骤各说各话。",
    pitfallsEn: "Common pitfalls: Vague description, problem–solution mismatch, no clear value proposition—later steps drift apart.",
    riskZh: "不做的风险：后续分析缺少统一口径，容易偏离初衷、白做一摊。",
    riskEn: "Risk if skipped: No shared baseline—you may drift and waste effort.",
    warningZh: "跳过则后续分析没有统一口径，容易偏离初衷、白做一摊。",
    warningEn: "Skipping leaves later analysis without a shared baseline—you may drift and waste effort.",
  },
  2: {
    subtitleZh: "提炼必须验证的 3 个关键假设：需求、付费意愿、规模，避免盲目投入。",
    subtitleEn: "Surfaces the 3 key assumptions to validate: demand, willingness to pay, and scale.",
    pitfallsZh: "常见踩坑：假设太多太散、分不清真假、没有可验证标准，导致无法落地验证。",
    pitfallsEn: "Common pitfalls: Too many assumptions, no clear test, no validation criteria—hard to act on.",
    riskZh: "不做的风险：不知道要验证什么，容易盲目投入真金白银、事后才发现假设错了。",
    riskEn: "Risk if skipped: You don't know what to validate—easy to invest blindly and find out too late.",
    warningZh: "不做就不知道要验证什么，容易盲目投入、事后才发现假设错了。",
    warningEn: "Without them you don't know what to validate—easy to invest blindly and find out too late.",
  },
  3: {
    subtitleZh: "生成目标用户与投资人画像，便于后续用「角色视角」验证想法。",
    subtitleEn: "Generates user and investor personas so you can validate the idea from their perspective.",
    pitfallsZh: "常见踩坑：画像泛泛、没有真实痛点与顾虑、忽略付费决策人。",
    pitfallsEn: "Common pitfalls: Generic personas, no real pain points or concerns, ignoring the payer.",
    riskZh: "不做的风险：缺少用户视角，容易高估需求、做出来的东西没人买单。",
    riskEn: "Risk if skipped: No user perspective—you may overestimate demand and build something nobody pays for.",
    warningZh: "缺少用户视角，容易高估需求、做出来的东西没人买单。",
    warningEn: "No user perspective—you may overestimate demand and build something nobody pays for.",
  },
  4: {
    subtitleZh: "根据前 3 步给出阶段小结与决策，明确下一步行动。",
    subtitleEn: "Summarizes Phase 1 and decides go/caution/no-go with clear next actions.",
    pitfallsZh: "常见踩坑：小结与证据脱节、决策含糊、下一步不可执行。",
    pitfallsEn: "Common pitfalls: Summary not backed by evidence, vague decision, next steps not actionable.",
    riskZh: "不做的风险：阶段成果不沉淀，进入 Phase 2 时依据不足。",
    riskEn: "Risk if skipped: Phase 1 output not captured—weak basis for Phase 2.",
    warningZh: "阶段成果不沉淀，进入下一阶段时依据不足。",
    warningEn: "Phase output not captured—weak basis for next phase.",
  },
  5: {
    subtitleZh: "估算市场总盘、可触达与可服务规模，判断是否值得投入。",
    subtitleEn: "Estimates total, addressable, and serviceable market size.",
    pitfallsZh: "常见踩坑：拍脑袋估数、TAM/SAM/SOM 混淆、忽视可触达性，决策依据不足。",
    pitfallsEn: "Common pitfalls: Guesswork numbers, TAM/SAM/SOM mixed up, ignore addressability—weak basis for decisions.",
    riskZh: "不做的风险：不知道市场天花板，难以判断是否值得做，可能选错赛道、资源错配。",
    riskEn: "Risk if skipped: No sense of ceiling—you may pick the wrong market and misallocate resources.",
    warningZh: "不做就不知道市场天花板，难以判断是否值得做。",
    warningEn: "Without it you don't know the ceiling or if it's worth pursuing.",
  },
  6: {
    subtitleZh: "找出竞品并评估威胁与差异化空间，避免低估竞争。",
    subtitleEn: "Identifies competitors and threat vs differentiation.",
    pitfallsZh: "常见踩坑：只列产品不分析、低估替代方案、缺少差异化维度，结论偏乐观。",
    pitfallsEn: "Common pitfalls: List products only, underestimate substitutes, no differentiation view—overly optimistic.",
    riskZh: "不做的风险：容易低估竞争、定位不清，上线后才发现红海一片。",
    riskEn: "Risk if skipped: Underestimate competition, find a crowded market too late.",
    warningZh: "容易低估竞争、定位不清，上线后才发现红海一片。",
    warningEn: "You may underestimate competition and find a crowded market too late.",
  },
  7: {
    subtitleZh: "综合评分并识别机会与风险，给出量化判断依据。",
    subtitleEn: "Scores the opportunity and highlights risks for clear trade-offs.",
    pitfallsZh: "常见踩坑：只看总分不看维度、忽视风险项、不设决策阈值，该停时继续烧钱。",
    pitfallsEn: "Common pitfalls: Focus on score only, ignore risk dimensions, no decision threshold—keep spending when you should stop.",
    riskZh: "不做的风险：缺少量化判断，难以取舍，该收手时还在硬撑、浪费资源。",
    riskEn: "Risk if skipped: No quantitative view—hard to pivot or stop in time, waste resources.",
    warningZh: "不做就缺少量化判断，难以取舍，该收手时还在硬撑。",
    warningEn: "Without it you lack a quantitative view—hard to decide when to pivot or stop.",
  },
  8: {
    subtitleZh: "明确差异化定位与价值主张，便于打动用户和投资人。",
    subtitleEn: "Defines differentiation and value proposition for users and investors.",
    pitfallsZh: "常见踩坑：堆功能不说价值、与竞品同质化、缺少一句话记忆点，传播和融资都吃力。",
    pitfallsEn: "Common pitfalls: Feature list instead of value, same as competitors, no one-liner—hard to spread or fundraise.",
    riskZh: "不做的风险：卖点模糊，难以打动用户和投资人，推广和融资都吃亏。",
    riskEn: "Risk if skipped: Unclear value—hard to win users and investors.",
    warningZh: "卖点模糊，难以打动用户和投资人。",
    warningEn: "Unclear value—hard to win users and investors.",
  },
  9: {
    subtitleZh: "输出可落地的价格梯度与定价依据。",
    subtitleEn: "Returns practical pricing tiers and rationale.",
    pitfallsZh: "常见踩坑：定价凭感觉、与价值主张脱节、没有梯度与锚定。",
    pitfallsEn: "Common pitfalls: Pricing by gut, not aligned with value, no tiers or anchor.",
    riskZh: "不做的风险：定价随意，要么留不下钱要么留不下人。",
    riskEn: "Risk if skipped: Random pricing—leave money or users on the table.",
    warningZh: "定价随意，要么留不下钱要么留不下人。",
    warningEn: "Random pricing—leave money or users on the table.",
  },
  10: {
    subtitleZh: "用九宫格梳理完整商业逻辑，查漏补缺。",
    subtitleEn: "Uses a 9-box canvas to align the full business logic.",
    pitfallsZh: "常见踩坑：九格随便填、前后矛盾、缺关键假设与指标，画布流于形式。",
    pitfallsEn: "Common pitfalls: Fill boxes randomly, internal inconsistency, missing assumptions or metrics—canvas becomes ritual.",
    riskZh: "不做的风险：商业逻辑分散，难以查漏补缺，执行中才发现漏洞。",
    riskEn: "Risk if skipped: Scattered logic—find gaps only when executing.",
    warningZh: "商业逻辑分散，执行中才发现漏洞。",
    warningEn: "Scattered logic—find gaps only when executing.",
  },
  11: {
    subtitleZh: "输出最小可行范围与里程碑，避免 scope 蔓延。",
    subtitleEn: "Returns minimal scope and milestones to avoid scope creep.",
    pitfallsZh: "常见踩坑：MVP 太大、里程碑不可验证、非目标不清。",
    pitfallsEn: "Common pitfalls: MVP too big, milestones not testable, non-goals unclear.",
    riskZh: "不做的风险：什么都做、永远做不完、资源分散。",
    riskEn: "Risk if skipped: Do everything, never ship, resources scattered.",
    warningZh: "什么都做、永远做不完、资源分散。",
    warningEn: "Do everything, never ship, resources scattered.",
  },
  12: {
    subtitleZh: "输出品牌核心与叙事计划，便于对外沟通与发布。",
    subtitleEn: "Returns brand core and narrative plan for launch and communication.",
    pitfallsZh: "常见踩坑：品牌与产品脱节、叙事冗长、发布计划不可执行。",
    pitfallsEn: "Common pitfalls: Brand not aligned with product, long narrative, launch plan not actionable.",
    riskZh: "不做的风险：对外说法混乱，传播和融资都吃亏。",
    riskEn: "Risk if skipped: Messaging unclear—hard to spread or fundraise.",
    warningZh: "对外说法混乱，传播和融资都吃亏。",
    warningEn: "Messaging unclear—hard to spread or fundraise.",
  },
};

export type StepAdjustCopy = {
  outputZh: string;
  outputEn: string;
  instructZh: string;
  instructEn: string;
  placeholderZh: string;
  placeholderEn: string;
};

export const deepStepAdjustCopy: Record<number, StepAdjustCopy> = {
  1: {
    outputZh: "问题定义、方案形式、目标用户、价值主张与模糊点",
    outputEn: "Problem definition, solution form, target user, value proposition, ambiguities",
    instructZh: "本步输出问题定义、目标用户、价值主张与模糊点。你可直接修改上方内容后保存，或在此填写改进建议，让 AI 理解并修改后评估保存。",
    instructEn: "This step outputs problem definition, target user, value proposition, and ambiguities. Edit above and save, or enter notes here for AI to revise and save.",
    placeholderZh: "例如：更强调付费意愿…",
    placeholderEn: "e.g. Emphasize willingness to pay…",
  },
  2: {
    outputZh: "需求假设、付费假设、规模假设",
    outputEn: "Demand, payment, and scale assumptions",
    instructZh: "本步输出三大核心假设。你可直接修改上方假设文案后保存，或在此描述你的想法，让 AI 修改假设表述并评估保存。",
    instructEn: "This step outputs three core assumptions. Edit the text above and save, or describe your intent here for AI to revise and save.",
    placeholderZh: "例如：更强调付费意愿…",
    placeholderEn: "e.g. Emphasize willingness to pay…",
  },
  3: {
    outputZh: "4 个用户/投资人画像",
    outputEn: "Four user and investor personas",
    instructZh: "本步输出目标用户与投资人画像。你可直接修改上方画像内容后保存，或在此说明希望调整的方向，让 AI 修改画像并评估保存。",
    instructEn: "This step outputs user and investor personas. Edit above and save, or describe how you want them adjusted for AI to revise.",
    placeholderZh: "例如：增加一线城市开发者画像…",
    placeholderEn: "e.g. Add a developer persona in tier-1 city…",
  },
  4: { outputZh: "阶段小结与决策", outputEn: "Phase summary and decision", instructZh: "可在此补充说明或让 AI 根据你的反馈重新理解并更新小结与评分。", instructEn: "Add notes here for AI to re-interpret and update the summary.", placeholderZh: "例如：补充决策依据…", placeholderEn: "e.g. Add decision rationale…" },
  5: { outputZh: "TAM/SAM/SOM 与市场阶段", outputEn: "TAM/SAM/SOM and market stage", instructZh: "你可直接修改上方数据与结论后保存，或在此提供新数据/口径，让 AI 修正估算并评估保存。", instructEn: "Edit above and save, or provide new data for AI to revise estimates.", placeholderZh: "例如：细化目标区域…", placeholderEn: "e.g. Narrow target region…" },
  6: { outputZh: "竞品列表与差异化", outputEn: "Competitors and differentiation", instructZh: "你可直接修改上方内容后保存，或在此说明遗漏的竞品/壁垒，让 AI 更新分析并评估保存。", instructEn: "Edit above and save, or note missing competitors or barriers for AI to update.", placeholderZh: "例如：补充替代方案…", placeholderEn: "e.g. Add substitutes…" },
  7: { outputZh: "五维评分、风险与 Go/No-Go 结论", outputEn: "Scores, risks, and go/no-go", instructZh: "可在此补充说明或让 AI 根据你的反馈重新理解并更新评分与结论。", instructEn: "Add notes for AI to re-interpret and update scores and conclusion.", placeholderZh: "例如：补充风险…", placeholderEn: "e.g. Add risks…" },
  8: { outputZh: "定位陈述与价值主张", outputEn: "Positioning and value proposition", instructZh: "你可直接修改上方内容后保存，或在此描述希望调整的方向，让 AI 修改并保存。", instructEn: "Edit above and save, or describe how you want positioning adjusted.", placeholderZh: "例如：更突出差异化…", placeholderEn: "e.g. Highlight differentiation…" },
  9: { outputZh: "定价模型与价格梯度", outputEn: "Pricing model and price points", instructZh: "你可直接修改上方内容后保存，或在此描述定价思路，让 AI 修改并保存。", instructEn: "Edit above and save, or describe pricing intent for AI to revise.", placeholderZh: "例如：增加年付折扣…", placeholderEn: "e.g. Add annual discount…" },
  10: { outputZh: "精益画布九宫格", outputEn: "Lean canvas 9-block", instructZh: "你可直接修改上方画布内容后保存，或在此说明希望调整的模块，让 AI 修改并保存。", instructEn: "Edit canvas above and save, or specify blocks for AI to revise.", placeholderZh: "例如：完善收入来源…", placeholderEn: "e.g. Refine revenue streams…" },
  11: { outputZh: "MVP 范围与里程碑", outputEn: "MVP scope and milestones", instructZh: "你可直接修改上方内容后保存，或在此描述范围与节奏，让 AI 修改并保存。", instructEn: "Edit above and save, or describe scope and timeline for AI to revise.", placeholderZh: "例如：缩短首版周期…", placeholderEn: "e.g. Shorten first release…" },
  12: { outputZh: "品牌核心、口号与发布计划", outputEn: "Brand core, tagline, launch plan", instructZh: "你可直接修改上方内容后保存，或在此描述品牌调性，让 AI 修改并保存。", instructEn: "Edit above and save, or describe brand tone for AI to revise.", placeholderZh: "例如：更偏技术人群…", placeholderEn: "e.g. More technical audience…" },
};
