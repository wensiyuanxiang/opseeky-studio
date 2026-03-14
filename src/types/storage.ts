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
