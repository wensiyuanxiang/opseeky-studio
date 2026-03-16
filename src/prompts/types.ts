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

export type ExpertCategoryKey =
  | "creative"
  | "product"
  | "sales"
  | "operations"
  | "user"
  | "management"
  | "life";

export type ChatExpertPreset = {
  key: string;
  titleZh: string;
  titleEn: string;
  descriptionZh: string;
  descriptionEn: string;
  systemZh: string;
  systemEn: string;
  source: "builtin" | "marketplace" | "custom";
  category: ExpertCategoryKey;
  pinned?: boolean;
  /** When source is "custom", the DB id for edit/delete. */
  customRoleId?: string;
};
