use std::fs;
use std::path::PathBuf;

use anyhow::{Context, Result};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use tauri::Manager;
use uuid::Uuid;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct StorageBootstrap {
    db_path: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ModelConfig {
    id: String,
    provider: String,
    display_name: String,
    base_url: String,
    model_name: String,
    api_key: String,
    is_enabled: bool,
    cloud_id: Option<String>,
    sync_status: String,
    sync_version: i64,
    created_at: String,
    updated_at: String,
    deleted_at: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct UpsertModelConfigInput {
    id: Option<String>,
    provider: String,
    display_name: String,
    base_url: String,
    model_name: String,
    api_key: String,
    is_enabled: bool,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ProfileSettings {
    default_model_config_id: Option<String>,
    locale: String,
    sync_status: String,
    sync_version: i64,
    updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SaveProfileSettingsInput {
    default_model_config_id: Option<String>,
    locale: String,
}

fn db_path(app: &tauri::AppHandle) -> Result<PathBuf> {
    let mut data_dir = app
        .path()
        .app_data_dir()
        .context("failed to resolve app data dir")?;
    fs::create_dir_all(&data_dir).context("failed to create app data dir")?;
    data_dir.push("opseeky.sqlite3");
    Ok(data_dir)
}

fn open_db(app: &tauri::AppHandle) -> Result<Connection> {
    let path = db_path(app)?;
    let conn = Connection::open(path).context("failed to open sqlite db")?;
    conn.pragma_update(None, "foreign_keys", "ON")
        .context("failed to enable foreign_keys")?;
    conn.pragma_update(None, "journal_mode", "WAL")
        .context("failed to enable WAL")?;
    Ok(conn)
}

fn ensure_schema(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
CREATE TABLE IF NOT EXISTS model_configs (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  display_name TEXT NOT NULL,
  base_url TEXT NOT NULL,
  model_name TEXT NOT NULL,
  api_key TEXT NOT NULL,
  is_enabled INTEGER NOT NULL DEFAULT 1,
  cloud_id TEXT,
  sync_status TEXT NOT NULL DEFAULT 'local',
  sync_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS profile_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  default_model_config_id TEXT,
  locale TEXT NOT NULL DEFAULT 'zh-CN',
  sync_status TEXT NOT NULL DEFAULT 'local',
  sync_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(default_model_config_id) REFERENCES model_configs(id)
);

INSERT INTO profile_settings (id, locale)
SELECT 1, 'zh-CN'
WHERE NOT EXISTS (SELECT 1 FROM profile_settings WHERE id = 1);

CREATE TABLE IF NOT EXISTS idea_items (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  raw_description TEXT NOT NULL DEFAULT '',
  tags_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'draft',
  cloud_id TEXT,
  sync_status TEXT NOT NULL DEFAULT 'local',
  sync_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS creative_items (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'manual',
  cloud_id TEXT,
  sync_status TEXT NOT NULL DEFAULT 'local',
  sync_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS opportunity_sessions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  opportunity_type TEXT NOT NULL DEFAULT 'startup',
  raw_description TEXT NOT NULL DEFAULT '',
  raw_target_user TEXT NOT NULL DEFAULT '',
  raw_problem TEXT NOT NULL DEFAULT '',
  phase TEXT NOT NULL DEFAULT 'phase1',
  current_step INTEGER NOT NULL DEFAULT 1,
  data_json TEXT NOT NULL DEFAULT '{}',
  cloud_id TEXT,
  sync_status TEXT NOT NULL DEFAULT 'local',
  sync_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TEXT
);
",
    )
    .context("failed to create schema")?;
    Ok(())
}

fn load_profile_settings_inner(conn: &Connection) -> Result<ProfileSettings> {
    let sql = "
SELECT
  default_model_config_id,
  locale,
  sync_status,
  sync_version,
  updated_at
FROM profile_settings
WHERE id = 1
";
    let settings = conn
        .query_row(sql, [], |row| {
            Ok(ProfileSettings {
                default_model_config_id: row.get(0)?,
                locale: row.get(1)?,
                sync_status: row.get(2)?,
                sync_version: row.get(3)?,
                updated_at: row.get(4)?,
            })
        })
        .context("failed to read profile settings")?;
    Ok(settings)
}

#[tauri::command]
fn init_storage(app: tauri::AppHandle) -> std::result::Result<StorageBootstrap, String> {
    (|| -> Result<StorageBootstrap> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let path = db_path(&app)?;
        Ok(StorageBootstrap {
            db_path: path.to_string_lossy().to_string(),
        })
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn list_model_configs(app: tauri::AppHandle) -> std::result::Result<Vec<ModelConfig>, String> {
    (|| -> Result<Vec<ModelConfig>> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;

        let mut stmt = conn.prepare(
            "
SELECT
  id,
  provider,
  display_name,
  base_url,
  model_name,
  api_key,
  is_enabled,
  cloud_id,
  sync_status,
  sync_version,
  created_at,
  updated_at,
  deleted_at
FROM model_configs
WHERE deleted_at IS NULL
ORDER BY updated_at DESC
",
        )?;

        let rows = stmt.query_map([], |row| {
            Ok(ModelConfig {
                id: row.get(0)?,
                provider: row.get(1)?,
                display_name: row.get(2)?,
                base_url: row.get(3)?,
                model_name: row.get(4)?,
                api_key: row.get(5)?,
                is_enabled: row.get::<_, i64>(6)? == 1,
                cloud_id: row.get(7)?,
                sync_status: row.get(8)?,
                sync_version: row.get(9)?,
                created_at: row.get(10)?,
                updated_at: row.get(11)?,
                deleted_at: row.get(12)?,
            })
        })?;

        let mut result = Vec::new();
        for item in rows {
            result.push(item?);
        }
        Ok(result)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn upsert_model_config(
    app: tauri::AppHandle,
    input: UpsertModelConfigInput,
) -> std::result::Result<ModelConfig, String> {
    (|| -> Result<ModelConfig> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;

        let id = input.id.unwrap_or_else(|| Uuid::new_v4().to_string());

        conn.execute(
            "
INSERT INTO model_configs (
  id,
  provider,
  display_name,
  base_url,
  model_name,
  api_key,
  is_enabled,
  sync_status,
  sync_version
) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'local', 1)
ON CONFLICT(id) DO UPDATE SET
  provider = excluded.provider,
  display_name = excluded.display_name,
  base_url = excluded.base_url,
  model_name = excluded.model_name,
  api_key = excluded.api_key,
  is_enabled = excluded.is_enabled,
  sync_status = CASE
    WHEN model_configs.sync_status = 'local' THEN 'local'
    ELSE 'dirty'
  END,
  sync_version = model_configs.sync_version + 1,
  updated_at = CURRENT_TIMESTAMP,
  deleted_at = NULL
",
            params![
                id,
                input.provider,
                input.display_name,
                input.base_url,
                input.model_name,
                input.api_key,
                if input.is_enabled { 1 } else { 0 },
            ],
        )?;

        let sql = "
SELECT
  id,
  provider,
  display_name,
  base_url,
  model_name,
  api_key,
  is_enabled,
  cloud_id,
  sync_status,
  sync_version,
  created_at,
  updated_at,
  deleted_at
FROM model_configs
WHERE id = ?1
";
        let record = conn.query_row(sql, [id], |row| {
            Ok(ModelConfig {
                id: row.get(0)?,
                provider: row.get(1)?,
                display_name: row.get(2)?,
                base_url: row.get(3)?,
                model_name: row.get(4)?,
                api_key: row.get(5)?,
                is_enabled: row.get::<_, i64>(6)? == 1,
                cloud_id: row.get(7)?,
                sync_status: row.get(8)?,
                sync_version: row.get(9)?,
                created_at: row.get(10)?,
                updated_at: row.get(11)?,
                deleted_at: row.get(12)?,
            })
        })?;
        Ok(record)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn delete_model_config(app: tauri::AppHandle, id: String) -> std::result::Result<(), String> {
    (|| -> Result<()> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;

        let current_status: Option<String> = conn
            .query_row(
                "SELECT sync_status FROM model_configs WHERE id = ?1 AND deleted_at IS NULL",
                [id.as_str()],
                |row| row.get(0),
            )
            .optional()?;

        if let Some(sync_status) = current_status {
            let next_status = if sync_status == "local" {
                "local"
            } else {
                "deleted"
            };
            conn.execute(
                "
UPDATE model_configs
SET
  deleted_at = CURRENT_TIMESTAMP,
  updated_at = CURRENT_TIMESTAMP,
  sync_status = ?2,
  sync_version = sync_version + 1
WHERE id = ?1
",
                params![id, next_status],
            )?;
        }
        Ok(())
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn load_profile_settings(app: tauri::AppHandle) -> std::result::Result<ProfileSettings, String> {
    (|| -> Result<ProfileSettings> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        load_profile_settings_inner(&conn)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn save_profile_settings(
    app: tauri::AppHandle,
    input: SaveProfileSettingsInput,
) -> std::result::Result<ProfileSettings, String> {
    (|| -> Result<ProfileSettings> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;

        conn.execute(
            "
UPDATE profile_settings
SET
  default_model_config_id = ?1,
  locale = ?2,
  updated_at = CURRENT_TIMESTAMP,
  sync_status = CASE
    WHEN sync_status = 'local' THEN 'local'
    ELSE 'dirty'
  END,
  sync_version = sync_version + 1
WHERE id = 1
",
            params![input.default_model_config_id, input.locale],
        )?;

        load_profile_settings_inner(&conn)
    })()
    .map_err(|err| err.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let conn = open_db(app.handle())?;
            ensure_schema(&conn)?;
            Ok(())
        })
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            init_storage,
            list_model_configs,
            upsert_model_config,
            delete_model_config,
            load_profile_settings,
            save_profile_settings
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
