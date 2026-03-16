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
  tools?: unknown[];
  messages?: unknown[];
  autoExecuteTools?: boolean;
};

export type ConfirmChatToolsInput = {
  configId?: string;
  toolCalls: unknown[];
  confirmedNames: string[];
  messages: unknown[];
  maxTokens?: number;
  temperature?: number;
};

export type ToolCallEvent = {
  name: string;
  arguments: string;
};

export type ToolResultEvent = {
  name: string;
  success: boolean;
  data: unknown;
};

export type ToolPendingEvent = {
  toolCalls: unknown[];
  messages: unknown[];
};

export type ModelChatStreamEvent = {
  streamId: string;
  event: "delta" | "reasoning" | "done" | "error" | "tool_call" | "tool_result" | "tool_pending";
  delta?: string | null;
  reasoning?: string | null;
  content?: string | null;
  error?: string | null;
  toolCall?: (ToolCallEvent & ToolPendingEvent) | null;
  toolResult?: ToolResultEvent | null;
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

export type CustomRole = {
  id: string;
  name: string;
  systemPrompt: string;
  description: string;
  createdAt: string;
  updatedAt: string;
};

export type CreateCustomRoleInput = {
  name: string;
  systemPrompt: string;
  description?: string;
};

export type UpdateCustomRoleInput = {
  id: string;
  name?: string;
  systemPrompt?: string;
  description?: string;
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
  sourceIdeaId: string | null;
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
  sourceIdeaId?: string | null;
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
  sourceIdeaId?: string | null;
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

export type ProjectItem = {
  id: string;
  title: string;
  projectCode: string;
  sourceOpportunityId: string | null;
  productId: string | null;
  projectStatus: string;
  mvpStatus: string;
  priority: string;
  owner: string;
  summary: string;
  nextAction: string;
  targetReleaseAt: string | null;
  scopeJson: string;
  metricsJson: string;
  syncStatus: SyncStatus;
  syncVersion: number;
  createdAt: string;
  updatedAt: string;
};

export type CreateProjectInput = {
  title: string;
  projectCode?: string;
  sourceOpportunityId?: string | null;
  productId?: string | null;
  projectStatus?: string;
  mvpStatus?: string;
  priority?: string;
  owner?: string;
  summary?: string;
  nextAction?: string;
  targetReleaseAt?: string | null;
  scopeJson?: string;
  metricsJson?: string;
};

export type UpdateProjectInput = {
  id: string;
  title?: string;
  projectCode?: string;
  sourceOpportunityId?: string | null;
  productId?: string | null;
  projectStatus?: string;
  mvpStatus?: string;
  priority?: string;
  owner?: string;
  summary?: string;
  nextAction?: string;
  targetReleaseAt?: string | null;
  scopeJson?: string;
  metricsJson?: string;
};

export type ProjectTask = {
  id: string;
  projectId: string;
  title: string;
  category: string;
  status: string;
  priority: string;
  assignee: string;
  estimateHours: number | null;
  completionPercent: number;
  isMvp: boolean;
  sortOrder: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type CreateProjectTaskInput = {
  projectId: string;
  title: string;
  category?: string;
  status?: string;
  priority?: string;
  assignee?: string;
  estimateHours?: number | null;
  completionPercent?: number;
  isMvp?: boolean;
  sortOrder?: number;
  notes?: string;
};

export type UpdateProjectTaskInput = {
  id: string;
  title?: string;
  category?: string;
  status?: string;
  priority?: string;
  assignee?: string;
  estimateHours?: number | null;
  completionPercent?: number;
  isMvp?: boolean;
  sortOrder?: number;
  notes?: string;
};

export type ProjectMilestone = {
  id: string;
  projectId: string;
  title: string;
  status: string;
  targetDate: string | null;
  completedAt: string | null;
  summary: string;
  createdAt: string;
  updatedAt: string;
};

export type CreateProjectMilestoneInput = {
  projectId: string;
  title: string;
  status?: string;
  targetDate?: string | null;
  completedAt?: string | null;
  summary?: string;
};

export type UpdateProjectMilestoneInput = {
  id: string;
  title?: string;
  status?: string;
  targetDate?: string | null;
  completedAt?: string | null;
  summary?: string;
};

export type ProductItem = {
  id: string;
  title: string;
  productCode: string;
  sourceProjectId: string | null;
  productStatus: string;
  launchStage: string;
  version: string;
  targetUser: string;
  valueProposition: string;
  distributionChannel: string;
  currentUsers: number;
  currentRevenue: number;
  healthStatus: string;
  healthScore: number | null;
  healthSummary: string;
  recentStatusSummary: string;
  recentEventAt: string | null;
  roadmapJson: string;
  syncStatus: SyncStatus;
  syncVersion: number;
  createdAt: string;
  updatedAt: string;
};

export type CreateProductInput = {
  title: string;
  productCode?: string;
  sourceProjectId?: string | null;
  productStatus?: string;
  launchStage?: string;
  version?: string;
  targetUser?: string;
  valueProposition?: string;
  distributionChannel?: string;
  currentUsers?: number;
  currentRevenue?: number;
  healthStatus?: string;
  healthScore?: number | null;
  healthSummary?: string;
  recentStatusSummary?: string;
  roadmapJson?: string;
};

export type UpdateProductInput = {
  id: string;
  title?: string;
  productCode?: string;
  sourceProjectId?: string | null;
  productStatus?: string;
  launchStage?: string;
  version?: string;
  targetUser?: string;
  valueProposition?: string;
  distributionChannel?: string;
  currentUsers?: number;
  currentRevenue?: number;
  healthStatus?: string;
  healthScore?: number | null;
  healthSummary?: string;
  recentStatusSummary?: string;
  recentEventAt?: string | null;
  roadmapJson?: string;
};

export type RequirementItem = {
  id: string;
  title: string;
  sourceType: string;
  sourceRefId: string | null;
  productId: string;
  projectId: string | null;
  priority: string;
  requirementStatus: string;
  mvpRelated: boolean;
  versionTarget: string;
  summary: string;
  acceptanceCriteriaJson: string;
  evidenceJson: string;
  createdAt: string;
  updatedAt: string;
};

export type CreateRequirementInput = {
  title: string;
  sourceType?: string;
  sourceRefId?: string | null;
  productId: string;
  projectId?: string | null;
  priority?: string;
  requirementStatus?: string;
  mvpRelated?: boolean;
  versionTarget?: string;
  summary?: string;
  acceptanceCriteriaJson?: string;
  evidenceJson?: string;
};

export type UpdateRequirementInput = {
  id: string;
  title?: string;
  sourceType?: string;
  sourceRefId?: string | null;
  productId?: string;
  projectId?: string | null;
  priority?: string;
  requirementStatus?: string;
  mvpRelated?: boolean;
  versionTarget?: string;
  summary?: string;
  acceptanceCriteriaJson?: string;
  evidenceJson?: string;
};

export type ProductHealthSnapshot = {
  id: string;
  productId: string;
  snapshotDate: string;
  stageHealth: number;
  mvpHealth: number;
  deliveryHealth: number;
  feedbackHealth: number;
  growthHealth: number;
  businessHealth: number;
  overallHealthScore: number;
  summary: string;
  risksJson: string;
  signalsJson: string;
  createdAt: string;
};

export type CreateProductHealthSnapshotInput = {
  productId: string;
  snapshotDate?: string;
  stageHealth?: number;
  mvpHealth?: number;
  deliveryHealth?: number;
  feedbackHealth?: number;
  growthHealth?: number;
  businessHealth?: number;
  overallHealthScore?: number;
  summary?: string;
  risksJson?: string;
  signalsJson?: string;
};

export type JourneyLink = {
  id: string;
  fromType: string;
  fromId: string;
  toType: string;
  toId: string;
  relationType: string;
  createdAt: string;
};

export type CreateJourneyLinkInput = {
  fromType: string;
  fromId: string;
  toType: string;
  toId: string;
  relationType?: string;
};

export type JourneyEvent = {
  id: string;
  entityType: string;
  entityId: string;
  productId: string | null;
  eventType: string;
  eventTitle: string;
  eventSummary: string;
  fromStatus: string | null;
  toStatus: string | null;
  metadataJson: string;
  createdAt: string;
};

export type CreateJourneyEventInput = {
  entityType: string;
  entityId: string;
  productId?: string | null;
  eventType: string;
  eventTitle: string;
  eventSummary?: string;
  fromStatus?: string | null;
  toStatus?: string | null;
  metadataJson?: string;
};
