export const PERSONA_INTERVIEW_PROMPTS_ZH = [
  "你平时如何解决这个问题？",
  "你愿意为这个方案付费吗？大概多少？",
  "你目前用过类似的产品或方法吗？",
  "这个方案对你来说最重要的价值是什么？",
  "你还有什么顾虑或建议？",
];

export const PERSONA_INTERVIEW_PROMPTS_EN = [
  "How do you usually solve this problem?",
  "Would you pay for this solution? Roughly how much?",
  "Have you used similar products or approaches?",
  "What's the most important value of this solution to you?",
  "Any concerns or suggestions?",
];

export function getPersonaInterviewPrompts(isZh: boolean): string[] {
  return isZh ? PERSONA_INTERVIEW_PROMPTS_ZH : PERSONA_INTERVIEW_PROMPTS_EN;
}
