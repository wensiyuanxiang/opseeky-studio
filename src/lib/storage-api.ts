import { invoke } from "@tauri-apps/api/core";

import type {
  ChatThread,
  CreateChatThreadInput,
  CreateCreativeInput,
  CreateIdeaInput,
  CreateOpportunityInput,
  CreateQuickDiagnosisInput,
  CreativeItem,
  IdeaItem,
  ModelChatInput,
  ModelChatStreamEvent,
  ModelConfig,
  OpportunitySession,
  ProfileSettings,
  QuickDiagnosis,
  SaveProfileSettingsInput,
  StorageBootstrap,
  UpdateChatThreadInput,
  UpdateCreativeInput,
  UpdateIdeaInput,
  UpdateOpportunityInput,
  UpdateQuickDiagnosisInput,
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
