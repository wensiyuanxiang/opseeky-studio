export type SyncStatus = "local" | "dirty" | "synced" | "deleted";

export type ModelConfig = {
  id: string;
  provider: string;
  displayName: string;
  baseUrl: string;
  modelName: string;
  apiKey: string;
  isEnabled: boolean;
  cloudId: string | null;
  syncStatus: SyncStatus;
  syncVersion: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type ProfileSettings = {
  defaultModelConfigId: string | null;
  locale: string;
  syncStatus: SyncStatus;
  syncVersion: number;
  updatedAt: string;
};

export type StorageBootstrap = {
  dbPath: string;
};

export type UpsertModelConfigInput = {
  id?: string;
  provider: string;
  displayName: string;
  baseUrl: string;
  modelName: string;
  apiKey: string;
  isEnabled: boolean;
};

export type SaveProfileSettingsInput = {
  defaultModelConfigId: string | null;
  locale: string;
};

export type ModelChatInput = {
  configId?: string;
  system: string;
  user: string;
  maxTokens?: number;
  temperature?: number;
};

export type ModelChatStreamEvent = {
  streamId: string;
  event: "delta" | "reasoning" | "done" | "error";
  delta?: string | null;
  reasoning?: string | null;
  content?: string | null;
  error?: string | null;
};

export type ChatThread = {
  id: string;
  title: string;
  themeKey: string;
  expertKey: string;
  messagesJson: string;
  lastMessagePreview: string;
  syncStatus: SyncStatus;
  syncVersion: number;
  createdAt: string;
  updatedAt: string;
};

export type ChatMessageRecord = {
  id: string;
  role: "user" | "assistant";
  content: string;
  reasoning?: string;
};

export type CreateChatThreadInput = {
  title: string;
  themeKey: string;
  expertKey: string;
  messagesJson?: string;
  lastMessagePreview?: string;
};

export type UpdateChatThreadInput = {
  id: string;
  title?: string;
  themeKey?: string;
  expertKey?: string;
  messagesJson?: string;
  lastMessagePreview?: string;
};

export type IdeaItem = {
  id: string;
  title: string;
  rawDescription: string;
  tagsJson: string;
  status: string;
  syncStatus: SyncStatus;
  syncVersion: number;
  createdAt: string;
  updatedAt: string;
};

export type CreateIdeaInput = {
  title: string;
  rawDescription?: string;
  tagsJson?: string;
  status?: string;
};

export type UpdateIdeaInput = {
  id: string;
  title?: string;
  rawDescription?: string;
  tagsJson?: string;
  status?: string;
};

export type CreativeItem = {
  id: string;
  title: string;
  content: string;
  source: string;
  syncStatus: SyncStatus;
  syncVersion: number;
  createdAt: string;
  updatedAt: string;
};

export type CreateCreativeInput = {
  title: string;
  content?: string;
  source?: string;
};

export type UpdateCreativeInput = {
  id: string;
  title?: string;
  content?: string;
  source?: string;
};

export type OpportunitySession = {
  id: string;
  title: string;
  opportunityType: string;
  rawDescription: string;
  rawTargetUser: string;
  rawProblem: string;
  phase: string;
  currentStep: number;
  scoreOverall: number | null;
  bootstrapStatus: string;
  bootstrapCurrentStep: number | null;
  dataJson: string;
  syncStatus: SyncStatus;
  syncVersion: number;
  createdAt: string;
  updatedAt: string;
};

export type CreateOpportunityInput = {
  title: string;
  opportunityType?: string;
  rawDescription?: string;
  rawTargetUser?: string;
  rawProblem?: string;
  phase?: string;
  currentStep?: number;
  scoreOverall?: number | null;
  dataJson?: string;
};

export type UpdateOpportunityInput = {
  id: string;
  title?: string;
  opportunityType?: string;
  rawDescription?: string;
  rawTargetUser?: string;
  rawProblem?: string;
  phase?: string;
  currentStep?: number;
  scoreOverall?: number | null;
  bootstrapStatus?: string;
  bootstrapCurrentStep?: number | null;
  dataJson?: string;
};

export type QuickDiagnosis = {
  id: string;
  title: string | null;
  rawInput: string;
  locale: string;
  preliminaryJson: string | null;
  questionsJson: string | null;
  userAnswersJson: string | null;
  reportJson: string | null;
  shareCardJson: string | null;
  verdict: string | null;
  score: number | null;
  upgradedToSessionId: string | null;
  syncStatus: SyncStatus;
  syncVersion: number;
  createdAt: string;
  updatedAt: string;
};

export type CreateQuickDiagnosisInput = {
  rawInput: string;
  locale: string;
  title?: string;
};

export type UpdateQuickDiagnosisInput = {
  id: string;
  title?: string;
  rawInput?: string;
  locale?: string;
  preliminaryJson?: string;
  questionsJson?: string;
  userAnswersJson?: string;
  reportJson?: string;
  shareCardJson?: string;
  verdict?: string;
  score?: number;
  upgradedToSessionId?: string;
};
