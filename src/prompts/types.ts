export type PromptLocale = "zh" | "en";

export type BilingualText = {
  zh: string;
  en: string;
};

export type ChatTopicPreset = {
  key: string;
  titleZh: string;
  titleEn: string;
  summaryZh: string;
  summaryEn: string;
  placeholderZh: string;
  placeholderEn: string;
};

export type ChatExpertPreset = {
  key: string;
  titleZh: string;
  titleEn: string;
  descriptionZh: string;
  descriptionEn: string;
  systemZh: string;
  systemEn: string;
  source: "builtin" | "marketplace";
};
