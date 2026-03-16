import { invoke } from "@tauri-apps/api/core";

import type {
  ChatThread,
  CreateChatThreadInput,
  CreateCustomRoleInput,
  CreateCreativeInput,
  CreateIdeaInput,
  CreateJourneyEventInput,
  CreateJourneyLinkInput,
  CreateOpportunityInput,
  CreateProductHealthSnapshotInput,
  CreateProductInput,
  CreateProjectInput,
  CreateProjectMilestoneInput,
  CreateProjectTaskInput,
  CreateQuickDiagnosisInput,
  CreateRequirementInput,
  CreativeItem,
  IdeaItem,
  JourneyEvent,
  JourneyLink,
  ConfirmChatToolsInput,
  ModelChatInput,
  ModelChatStreamEvent,
  ModelConfig,
  OpportunitySession,
  ProductHealthSnapshot,
  ProductItem,
  ProfileSettings,
  ProjectItem,
  ProjectMilestone,
  ProjectTask,
  QuickDiagnosis,
  RequirementItem,
  SaveProfileSettingsInput,
  StorageBootstrap,
  UpdateChatThreadInput,
  UpdateCustomRoleInput,
  UpdateCreativeInput,
  CustomRole,
  UpdateIdeaInput,
  UpdateOpportunityInput,
  UpdateProductInput,
  UpdateProjectInput,
  UpdateProjectMilestoneInput,
  UpdateProjectTaskInput,
  UpdateQuickDiagnosisInput,
  UpdateRequirementInput,
  UpsertModelConfigInput,
} from "../types/storage";

export function initStorage() {
  return invoke<StorageBootstrap>("init_storage");
}

export function listModelConfigs() {
  return invoke<ModelConfig[]>("list_model_configs");
}

export function upsertModelConfig(input: UpsertModelConfigInput) {
  return invoke<ModelConfig>("upsert_model_config", { input });
}

export function deleteModelConfig(id: string) {
  return invoke<void>("delete_model_config", { id });
}

export function loadProfileSettings() {
  return invoke<ProfileSettings>("load_profile_settings");
}

export function saveProfileSettings(input: SaveProfileSettingsInput) {
  return invoke<ProfileSettings>("save_profile_settings", { input });
}

export function runModelChatCompletion(input: ModelChatInput) {
  return invoke<string>("run_model_chat_completion", { input });
}

export function streamModelChatCompletion(streamId: string, input: ModelChatInput) {
  return invoke<string>("stream_model_chat_completion", { streamId, input });
}

export function confirmChatTools(streamId: string, input: ConfirmChatToolsInput) {
  return invoke<string>("confirm_chat_tools", { streamId, input });
}

export type { ModelChatStreamEvent };

export function listChatThreads() {
  return invoke<ChatThread[]>("list_chat_threads");
}

export function createChatThread(input: CreateChatThreadInput) {
  return invoke<ChatThread>("create_chat_thread", { input });
}

export function updateChatThread(input: UpdateChatThreadInput) {
  return invoke<ChatThread>("update_chat_thread", { input });
}

export function deleteChatThread(id: string) {
  return invoke<void>("delete_chat_thread", { id });
}

export function listCustomRoles() {
  return invoke<CustomRole[]>("list_custom_roles");
}

export function createCustomRole(input: CreateCustomRoleInput) {
  return invoke<CustomRole>("create_custom_role", { input });
}

export function updateCustomRole(input: UpdateCustomRoleInput) {
  return invoke<CustomRole>("update_custom_role", { input });
}

export function deleteCustomRole(id: string) {
  return invoke<void>("delete_custom_role", { id });
}

export function listIdeaItems() {
  return invoke<IdeaItem[]>("list_idea_items");
}

export function createIdeaItem(input: CreateIdeaInput) {
  return invoke<IdeaItem>("create_idea_item", { input });
}

export function updateIdeaItem(input: UpdateIdeaInput) {
  return invoke<IdeaItem>("update_idea_item", { input });
}

export function deleteIdeaItem(id: string) {
  return invoke<void>("delete_idea_item", { id });
}

export function listCreativeItems() {
  return invoke<CreativeItem[]>("list_creative_items");
}

export function createCreativeItem(input: CreateCreativeInput) {
  return invoke<CreativeItem>("create_creative_item", { input });
}

export function updateCreativeItem(input: UpdateCreativeInput) {
  return invoke<CreativeItem>("update_creative_item", { input });
}

export function deleteCreativeItem(id: string) {
  return invoke<void>("delete_creative_item", { id });
}

export function listOpportunitySessions() {
  return invoke<OpportunitySession[]>("list_opportunity_sessions");
}

export function getOpportunitySession(id: string) {
  return invoke<OpportunitySession | null>("get_opportunity_session", { id });
}

export function createOpportunitySession(input: CreateOpportunityInput) {
  return invoke<OpportunitySession>("create_opportunity_session", { input });
}

export function updateOpportunitySession(input: UpdateOpportunityInput) {
  return invoke<OpportunitySession>("update_opportunity_session", { input });
}

export function deleteOpportunitySession(id: string) {
  return invoke<void>("delete_opportunity_session", { id });
}

export function listProjectItems() {
  return invoke<ProjectItem[]>("list_project_items");
}

export function getProjectItem(id: string) {
  return invoke<ProjectItem | null>("get_project_item", { id });
}

export function createProjectItem(input: CreateProjectInput) {
  return invoke<ProjectItem>("create_project_item", { input });
}

export function updateProjectItem(input: UpdateProjectInput) {
  return invoke<ProjectItem>("update_project_item", { input });
}

export function deleteProjectItem(id: string) {
  return invoke<void>("delete_project_item", { id });
}

export function listProjectTasks(projectId: string) {
  return invoke<ProjectTask[]>("list_project_tasks", { projectId });
}

export function createProjectTask(input: CreateProjectTaskInput) {
  return invoke<ProjectTask>("create_project_task", { input });
}

export function updateProjectTask(input: UpdateProjectTaskInput) {
  return invoke<ProjectTask>("update_project_task", { input });
}

export function deleteProjectTask(id: string) {
  return invoke<void>("delete_project_task", { id });
}

export function listProjectMilestones(projectId: string) {
  return invoke<ProjectMilestone[]>("list_project_milestones", { projectId });
}

export function createProjectMilestone(input: CreateProjectMilestoneInput) {
  return invoke<ProjectMilestone>("create_project_milestone", { input });
}

export function updateProjectMilestone(input: UpdateProjectMilestoneInput) {
  return invoke<ProjectMilestone>("update_project_milestone", { input });
}

export function deleteProjectMilestone(id: string) {
  return invoke<void>("delete_project_milestone", { id });
}

export function listProductItems() {
  return invoke<ProductItem[]>("list_product_items");
}

export function getProductItem(id: string) {
  return invoke<ProductItem | null>("get_product_item", { id });
}

export function createProductItem(input: CreateProductInput) {
  return invoke<ProductItem>("create_product_item", { input });
}

export function updateProductItem(input: UpdateProductInput) {
  return invoke<ProductItem>("update_product_item", { input });
}

export function deleteProductItem(id: string) {
  return invoke<void>("delete_product_item", { id });
}

export function listRequirementItems(productId?: string) {
  return invoke<RequirementItem[]>("list_requirement_items", { productId });
}

export function createRequirementItem(input: CreateRequirementInput) {
  return invoke<RequirementItem>("create_requirement_item", { input });
}

export function updateRequirementItem(input: UpdateRequirementInput) {
  return invoke<RequirementItem>("update_requirement_item", { input });
}

export function deleteRequirementItem(id: string) {
  return invoke<void>("delete_requirement_item", { id });
}

export function listProductHealthSnapshots(productId?: string) {
  return invoke<ProductHealthSnapshot[]>("list_product_health_snapshots", { productId });
}

export function createProductHealthSnapshot(input: CreateProductHealthSnapshotInput) {
  return invoke<ProductHealthSnapshot>("create_product_health_snapshot", { input });
}

export function listJourneyLinks(fromType?: string, fromId?: string, toType?: string, toId?: string) {
  return invoke<JourneyLink[]>("list_journey_links", { fromType, fromId, toType, toId });
}

export function createJourneyLink(input: CreateJourneyLinkInput) {
  return invoke<JourneyLink>("create_journey_link", { input });
}

export function listJourneyEvents(entityType?: string, entityId?: string, productId?: string) {
  return invoke<JourneyEvent[]>("list_journey_events", { entityType, entityId, productId });
}

export function createJourneyEvent(input: CreateJourneyEventInput) {
  return invoke<JourneyEvent>("create_journey_event", { input });
}

export function listQuickDiagnoses() {
  return invoke<QuickDiagnosis[]>("list_quick_diagnoses");
}

export function getQuickDiagnosis(id: string) {
  return invoke<QuickDiagnosis | null>("get_quick_diagnosis", { id });
}

export function createQuickDiagnosis(input: CreateQuickDiagnosisInput) {
  return invoke<QuickDiagnosis>("create_quick_diagnosis", { input });
}

export function updateQuickDiagnosis(input: UpdateQuickDiagnosisInput) {
  return invoke<QuickDiagnosis>("update_quick_diagnosis", { input });
}

export function deleteQuickDiagnosis(id: string) {
  return invoke<void>("delete_quick_diagnosis", { id });
}
