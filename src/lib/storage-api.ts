import { invoke } from "@tauri-apps/api/core";

import type {
  ModelConfig,
  ProfileSettings,
  SaveProfileSettingsInput,
  StorageBootstrap,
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
