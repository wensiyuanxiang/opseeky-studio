use std::fs;
use std::path::PathBuf;
use std::time::Duration;

use anyhow::{anyhow, Context, Result};
use futures_util::StreamExt;
use reqwest::Client;
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::{Emitter, Manager};
use uuid::Uuid;

type CmdResult<T> = std::result::Result<T, String>;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct StorageBootstrap {
    db_path: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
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

#[derive(Debug, Serialize, Deserialize, Clone)]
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

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct IdeaItem {
    id: String,
    title: String,
    raw_description: String,
    tags_json: String,
    status: String,
    sync_status: String,
    sync_version: i64,
    created_at: String,
    updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreateIdeaInput {
    title: String,
    raw_description: Option<String>,
    tags_json: Option<String>,
    status: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct UpdateIdeaInput {
    id: String,
    title: Option<String>,
    raw_description: Option<String>,
    tags_json: Option<String>,
    status: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreativeItem {
    id: String,
    title: String,
    content: String,
    source: String,
    sync_status: String,
    sync_version: i64,
    created_at: String,
    updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreateCreativeInput {
    title: String,
    content: Option<String>,
    source: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct UpdateCreativeInput {
    id: String,
    title: Option<String>,
    content: Option<String>,
    source: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct OpportunitySession {
    id: String,
    title: String,
    opportunity_type: String,
    raw_description: String,
    raw_target_user: String,
    raw_problem: String,
    phase: String,
    current_step: i64,
    score_overall: Option<i64>,
    bootstrap_status: String,
    bootstrap_current_step: Option<i64>,
    data_json: String,
    sync_status: String,
    sync_version: i64,
    created_at: String,
    updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreateOpportunityInput {
    title: String,
    opportunity_type: Option<String>,
    raw_description: Option<String>,
    raw_target_user: Option<String>,
    raw_problem: Option<String>,
    phase: Option<String>,
    current_step: Option<i64>,
    score_overall: Option<i64>,
    data_json: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct UpdateOpportunityInput {
    id: String,
    title: Option<String>,
    opportunity_type: Option<String>,
    raw_description: Option<String>,
    raw_target_user: Option<String>,
    raw_problem: Option<String>,
    phase: Option<String>,
    current_step: Option<i64>,
    score_overall: Option<i64>,
    bootstrap_status: Option<String>,
    bootstrap_current_step: Option<i64>,
    data_json: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct QuickDiagnosis {
    id: String,
    title: Option<String>,
    raw_input: String,
    locale: String,
    preliminary_json: Option<String>,
    questions_json: Option<String>,
    user_answers_json: Option<String>,
    report_json: Option<String>,
    share_card_json: Option<String>,
    verdict: Option<String>,
    score: Option<i64>,
    upgraded_to_session_id: Option<String>,
    sync_status: String,
    sync_version: i64,
    created_at: String,
    updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreateQuickDiagnosisInput {
    raw_input: String,
    locale: String,
    title: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct UpdateQuickDiagnosisInput {
    id: String,
    title: Option<String>,
    raw_input: Option<String>,
    locale: Option<String>,
    preliminary_json: Option<String>,
    questions_json: Option<String>,
    user_answers_json: Option<String>,
    report_json: Option<String>,
    share_card_json: Option<String>,
    verdict: Option<String>,
    score: Option<i64>,
    upgraded_to_session_id: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ModelChatInput {
    config_id: Option<String>,
    system: String,
    user: String,
    max_tokens: Option<i64>,
    temperature: Option<f32>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ChatThread {
    id: String,
    title: String,
    theme_key: String,
    expert_key: String,
    messages_json: String,
    last_message_preview: String,
    sync_status: String,
    sync_version: i64,
    created_at: String,
    updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreateChatThreadInput {
    title: String,
    theme_key: String,
    expert_key: String,
    messages_json: Option<String>,
    last_message_preview: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct UpdateChatThreadInput {
    id: String,
    title: Option<String>,
    theme_key: Option<String>,
    expert_key: Option<String>,
    messages_json: Option<String>,
    last_message_preview: Option<String>,
}

#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct ModelChatStreamEvent {
    stream_id: String,
    event: String,
    delta: Option<String>,
    reasoning: Option<String>,
    content: Option<String>,
    error: Option<String>,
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

fn has_column(conn: &Connection, table: &str, column: &str) -> Result<bool> {
    let pragma_sql = format!("PRAGMA table_info({table})");
    let mut stmt = conn.prepare(&pragma_sql)?;
    let mut rows = stmt.query([])?;
    while let Some(row) = rows.next()? {
        let name: String = row.get(1)?;
        if name == column {
            return Ok(true);
        }
    }
    Ok(false)
}

fn ensure_column(conn: &Connection, table: &str, column: &str, definition: &str) -> Result<()> {
    if has_column(conn, table, column)? {
        return Ok(());
    }
    let sql = format!("ALTER TABLE {table} ADD COLUMN {definition}");
    conn.execute(&sql, [])
        .with_context(|| format!("failed to add column {table}.{column}"))?;
    Ok(())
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

CREATE TABLE IF NOT EXISTS chat_threads (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  theme_key TEXT NOT NULL DEFAULT 'opc',
  expert_key TEXT NOT NULL DEFAULT 'opc_solo_mentor',
  messages_json TEXT NOT NULL DEFAULT '[]',
  last_message_preview TEXT NOT NULL DEFAULT '',
  cloud_id TEXT,
  sync_status TEXT NOT NULL DEFAULT 'local',
  sync_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TEXT
);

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
  score_overall INTEGER,
  bootstrap_status TEXT NOT NULL DEFAULT 'idle',
  bootstrap_current_step INTEGER,
  data_json TEXT NOT NULL DEFAULT '{}',
  cloud_id TEXT,
  sync_status TEXT NOT NULL DEFAULT 'local',
  sync_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS quick_diagnosis (
  id TEXT PRIMARY KEY,
  title TEXT,
  raw_input TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'zh',
  preliminary_json TEXT,
  questions_json TEXT,
  user_answers_json TEXT,
  report_json TEXT,
  share_card_json TEXT,
  verdict TEXT,
  score INTEGER,
  upgraded_to_session_id TEXT,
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

    ensure_column(
        conn,
        "opportunity_sessions",
        "score_overall",
        "score_overall INTEGER",
    )?;
    ensure_column(
        conn,
        "chat_threads",
        "theme_key",
        "theme_key TEXT NOT NULL DEFAULT 'opc'",
    )?;
    ensure_column(
        conn,
        "chat_threads",
        "expert_key",
        "expert_key TEXT NOT NULL DEFAULT 'opc_solo_mentor'",
    )?;
    ensure_column(
        conn,
        "chat_threads",
        "messages_json",
        "messages_json TEXT NOT NULL DEFAULT '[]'",
    )?;
    ensure_column(
        conn,
        "chat_threads",
        "last_message_preview",
        "last_message_preview TEXT NOT NULL DEFAULT ''",
    )?;
    ensure_column(
        conn,
        "opportunity_sessions",
        "bootstrap_status",
        "bootstrap_status TEXT NOT NULL DEFAULT 'idle'",
    )?;
    ensure_column(
        conn,
        "opportunity_sessions",
        "bootstrap_current_step",
        "bootstrap_current_step INTEGER",
    )?;
    ensure_column(
        conn,
        "quick_diagnosis",
        "sync_status",
        "sync_status TEXT NOT NULL DEFAULT 'local'",
    )?;
    ensure_column(
        conn,
        "quick_diagnosis",
        "sync_version",
        "sync_version INTEGER NOT NULL DEFAULT 1",
    )?;
    ensure_column(conn, "quick_diagnosis", "deleted_at", "deleted_at TEXT")?;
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

fn resolve_model_config(conn: &Connection, config_id: Option<String>) -> Result<ModelConfig> {
    if let Some(id) = config_id {
        let row = conn
            .query_row(
                "
SELECT
  id, provider, display_name, base_url, model_name, api_key, is_enabled,
  cloud_id, sync_status, sync_version, created_at, updated_at, deleted_at
FROM model_configs
WHERE id = ?1 AND deleted_at IS NULL AND is_enabled = 1
",
                [id],
                |row| {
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
                },
            )
            .optional()?;
        if let Some(config) = row {
            return Ok(config);
        }
    }

    let default_config_id: Option<String> = conn
        .query_row(
            "SELECT default_model_config_id FROM profile_settings WHERE id = 1",
            [],
            |row| row.get(0),
        )
        .optional()?
        .flatten();

    if let Some(default_id) = default_config_id {
        let row = conn
            .query_row(
                "
SELECT
  id, provider, display_name, base_url, model_name, api_key, is_enabled,
  cloud_id, sync_status, sync_version, created_at, updated_at, deleted_at
FROM model_configs
WHERE id = ?1 AND deleted_at IS NULL AND is_enabled = 1
",
                [default_id],
                |row| {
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
                },
            )
            .optional()?;
        if let Some(config) = row {
            return Ok(config);
        }
    }

    let row = conn
        .query_row(
            "
SELECT
  id, provider, display_name, base_url, model_name, api_key, is_enabled,
  cloud_id, sync_status, sync_version, created_at, updated_at, deleted_at
FROM model_configs
WHERE deleted_at IS NULL AND is_enabled = 1
ORDER BY updated_at DESC
LIMIT 1
",
            [],
            |row| {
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
            },
        )
        .optional()?;

    row.ok_or_else(|| anyhow!("No enabled model config found"))
}

fn extract_content_from_response(value: &Value) -> Result<String> {
    if let Some(content) = value
        .get("choices")
        .and_then(|choices| choices.get(0))
        .and_then(|choice| choice.get("message"))
        .and_then(|message| message.get("content"))
    {
        if let Some(text) = content.as_str() {
            return Ok(text.to_string());
        }
        if let Some(parts) = content.as_array() {
            let merged = parts
                .iter()
                .filter_map(|item| {
                    item.get("text")
                        .and_then(|text| text.as_str())
                        .map(ToOwned::to_owned)
                        .or_else(|| {
                            item.get("content")
                                .and_then(|text| text.as_str())
                                .map(ToOwned::to_owned)
                        })
                })
                .collect::<Vec<String>>()
                .join("\n");
            if !merged.trim().is_empty() {
                return Ok(merged);
            }
        }
    }
    if let Some(text) = value.get("output_text").and_then(|item| item.as_str()) {
        return Ok(text.to_string());
    }
    Err(anyhow!("Model response missing choices[0].message.content"))
}

fn extract_text_from_content_value(value: &Value) -> String {
    if let Some(text) = value.as_str() {
        return text.to_string();
    }
    if let Some(parts) = value.as_array() {
        return parts
            .iter()
            .filter_map(|item| {
                item.get("text")
                    .and_then(|text| text.as_str())
                    .map(ToOwned::to_owned)
                    .or_else(|| {
                        item.get("content")
                            .and_then(|text| text.as_str())
                            .map(ToOwned::to_owned)
                    })
            })
            .collect::<Vec<String>>()
            .join("");
    }
    String::new()
}

fn extract_stream_delta(choice: &Value) -> (String, String) {
    let delta = choice.get("delta").unwrap_or(choice);
    let content = delta
        .get("content")
        .or_else(|| {
            choice
                .get("message")
                .and_then(|message| message.get("content"))
        })
        .map(extract_text_from_content_value)
        .unwrap_or_default();
    let reasoning = delta
        .get("reasoning_content")
        .or_else(|| delta.get("reasoning"))
        .or_else(|| delta.get("thinking"))
        .map(extract_text_from_content_value)
        .unwrap_or_default();
    (content, reasoning)
}

fn base_url_to_chat_endpoint(base_url: &str) -> String {
    let cleaned = base_url.trim().trim_end_matches('/').to_string();
    if cleaned.ends_with("/chat/completions") {
        return cleaned;
    }
    format!("{cleaned}/chat/completions")
}

#[tauri::command]
fn init_storage(app: tauri::AppHandle) -> CmdResult<StorageBootstrap> {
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
fn list_model_configs(app: tauri::AppHandle) -> CmdResult<Vec<ModelConfig>> {
    (|| -> Result<Vec<ModelConfig>> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let mut stmt = conn.prepare(
            "
SELECT
  id, provider, display_name, base_url, model_name, api_key, is_enabled,
  cloud_id, sync_status, sync_version, created_at, updated_at, deleted_at
FROM model_configs
WHERE deleted_at IS NULL
ORDER BY updated_at DESC
",
        )?;
        let mut rows = stmt.query([])?;
        let mut result = Vec::new();
        while let Some(row) = rows.next()? {
            result.push(ModelConfig {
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
            });
        }
        Ok(result)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn upsert_model_config(
    app: tauri::AppHandle,
    input: UpsertModelConfigInput,
) -> CmdResult<ModelConfig> {
    (|| -> Result<ModelConfig> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let id = input.id.unwrap_or_else(|| Uuid::new_v4().to_string());
        conn.execute(
            "
INSERT INTO model_configs (
  id, provider, display_name, base_url, model_name, api_key, is_enabled, sync_status, sync_version
) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'local', 1)
ON CONFLICT(id) DO UPDATE SET
  provider = excluded.provider,
  display_name = excluded.display_name,
  base_url = excluded.base_url,
  model_name = excluded.model_name,
  api_key = excluded.api_key,
  is_enabled = excluded.is_enabled,
  deleted_at = NULL,
  updated_at = CURRENT_TIMESTAMP,
  sync_status = CASE WHEN model_configs.sync_status = 'local' THEN 'local' ELSE 'dirty' END,
  sync_version = model_configs.sync_version + 1
",
            params![
                id,
                input.provider,
                input.display_name,
                input.base_url,
                input.model_name,
                input.api_key,
                if input.is_enabled { 1 } else { 0 }
            ],
        )?;

        let row = conn.query_row(
            "
SELECT
  id, provider, display_name, base_url, model_name, api_key, is_enabled,
  cloud_id, sync_status, sync_version, created_at, updated_at, deleted_at
FROM model_configs WHERE id = ?1
",
            [id],
            |row| {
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
            },
        )?;
        Ok(row)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn delete_model_config(app: tauri::AppHandle, id: String) -> CmdResult<()> {
    (|| -> Result<()> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let status: Option<String> = conn
            .query_row(
                "SELECT sync_status FROM model_configs WHERE id = ?1 AND deleted_at IS NULL",
                [id.as_str()],
                |row| row.get(0),
            )
            .optional()?;
        if let Some(sync_status) = status {
            let next_status = if sync_status == "local" {
                "local"
            } else {
                "deleted"
            };
            conn.execute(
                "
UPDATE model_configs
SET deleted_at = CURRENT_TIMESTAMP,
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
fn load_profile_settings(app: tauri::AppHandle) -> CmdResult<ProfileSettings> {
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
) -> CmdResult<ProfileSettings> {
    (|| -> Result<ProfileSettings> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        conn.execute(
            "
UPDATE profile_settings
SET default_model_config_id = ?1,
    locale = ?2,
    updated_at = CURRENT_TIMESTAMP,
    sync_status = CASE WHEN sync_status = 'local' THEN 'local' ELSE 'dirty' END,
    sync_version = sync_version + 1
WHERE id = 1
",
            params![input.default_model_config_id, input.locale],
        )?;
        load_profile_settings_inner(&conn)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
async fn run_model_chat_completion(
    app: tauri::AppHandle,
    input: ModelChatInput,
) -> CmdResult<String> {
    (|| async move {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let config = resolve_model_config(&conn, input.config_id)?;
        let endpoint = base_url_to_chat_endpoint(&config.base_url);
        let client = Client::builder()
            .timeout(Duration::from_secs(90))
            .build()
            .context("failed to build http client")?;

        let mut payload = json!({
            "model": config.model_name,
            "messages": [
                { "role": "system", "content": input.system },
                { "role": "user", "content": input.user }
            ],
            "stream": false
        });

        if let Some(max_tokens) = input.max_tokens {
            payload["max_tokens"] = json!(max_tokens);
        }
        if let Some(temperature) = input.temperature {
            payload["temperature"] = json!(temperature);
        }

        let response = client
            .post(endpoint)
            .bearer_auth(config.api_key)
            .header("Content-Type", "application/json")
            .json(&payload)
            .send()
            .await
            .context("failed to call model endpoint")?;

        let status = response.status();
        let body_text = response
            .text()
            .await
            .context("failed to read model response")?;

        if !status.is_success() {
            return Err(anyhow!("Model endpoint returned {}: {}", status, body_text));
        }

        let parsed: Value =
            serde_json::from_str(&body_text).context("model response is not valid JSON")?;
        let content = extract_content_from_response(&parsed)?;
        Ok(content)
    })()
    .await
    .map_err(|err: anyhow::Error| err.to_string())
}

#[tauri::command]
async fn stream_model_chat_completion(
    app: tauri::AppHandle,
    stream_id: String,
    input: ModelChatInput,
) -> CmdResult<String> {
    let stream_id_for_error = stream_id.clone();
    let app_for_error = app.clone();
    let result = (|| async move {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let config = resolve_model_config(&conn, input.config_id)?;
        let endpoint = base_url_to_chat_endpoint(&config.base_url);
        let client = Client::builder()
            .timeout(Duration::from_secs(180))
            .build()
            .context("failed to build http client")?;

        let mut payload = json!({
            "model": config.model_name,
            "messages": [
                { "role": "system", "content": input.system },
                { "role": "user", "content": input.user }
            ],
            "stream": true
        });

        if let Some(max_tokens) = input.max_tokens {
            payload["max_tokens"] = json!(max_tokens);
        }
        if let Some(temperature) = input.temperature {
            payload["temperature"] = json!(temperature);
        }

        let response = client
            .post(endpoint)
            .bearer_auth(config.api_key)
            .header("Content-Type", "application/json")
            .json(&payload)
            .send()
            .await
            .context("failed to call model endpoint")?;

        let status = response.status();
        if !status.is_success() {
            let body_text = response
                .text()
                .await
                .context("failed to read model response")?;
            return Err(anyhow!("Model endpoint returned {}: {}", status, body_text));
        }

        let mut byte_stream = response.bytes_stream();
        let mut buffer = String::new();
        let mut full_content = String::new();
        let mut full_reasoning = String::new();
        let mut done = false;

        while let Some(chunk) = byte_stream.next().await {
            let chunk = chunk.context("failed to read streaming chunk")?;
            buffer.push_str(&String::from_utf8_lossy(&chunk));

            while let Some(newline_index) = buffer.find('\n') {
                let line = buffer[..newline_index].trim().to_string();
                buffer = buffer[newline_index + 1..].to_string();

                if line.is_empty() || !line.starts_with("data:") {
                    continue;
                }

                let payload = line.trim_start_matches("data:").trim();
                if payload == "[DONE]" {
                    done = true;
                    break;
                }

                let parsed: Value =
                    serde_json::from_str(payload).context("stream chunk is not valid JSON")?;

                if let Some(choice) = parsed.get("choices").and_then(|choices| choices.get(0)) {
                    let (content_delta, reasoning_delta) = extract_stream_delta(choice);

                    if !reasoning_delta.is_empty() {
                        full_reasoning.push_str(&reasoning_delta);
                        app.emit(
                            "model-chat-stream",
                            ModelChatStreamEvent {
                                stream_id: stream_id.clone(),
                                event: "reasoning".to_string(),
                                delta: None,
                                reasoning: Some(reasoning_delta),
                                content: None,
                                error: None,
                            },
                        )?;
                    }

                    if !content_delta.is_empty() {
                        full_content.push_str(&content_delta);
                        app.emit(
                            "model-chat-stream",
                            ModelChatStreamEvent {
                                stream_id: stream_id.clone(),
                                event: "delta".to_string(),
                                delta: Some(content_delta),
                                reasoning: None,
                                content: None,
                                error: None,
                            },
                        )?;
                    }
                }
            }

            if done {
                break;
            }
        }

        if !buffer.trim().is_empty() {
            for line in buffer.lines() {
                let trimmed = line.trim();
                if trimmed.is_empty() || !trimmed.starts_with("data:") {
                    continue;
                }
                let payload = trimmed.trim_start_matches("data:").trim();
                if payload == "[DONE]" {
                    break;
                }
                let parsed: Value =
                    serde_json::from_str(payload).context("stream tail chunk is not valid JSON")?;
                if let Some(choice) = parsed.get("choices").and_then(|choices| choices.get(0)) {
                    let (content_delta, reasoning_delta) = extract_stream_delta(choice);
                    if !reasoning_delta.is_empty() {
                        full_reasoning.push_str(&reasoning_delta);
                    }
                    if !content_delta.is_empty() {
                        full_content.push_str(&content_delta);
                    }
                }
            }
        }

        app.emit(
            "model-chat-stream",
            ModelChatStreamEvent {
                stream_id: stream_id.clone(),
                event: "done".to_string(),
                delta: None,
                reasoning: if full_reasoning.is_empty() {
                    None
                } else {
                    Some(full_reasoning)
                },
                content: Some(full_content.clone()),
                error: None,
            },
        )?;

        Ok(full_content)
    })()
    .await;

    match result {
        Ok(content) => Ok(content),
        Err(err) => {
            let _ = app_for_error.emit(
                "model-chat-stream",
                ModelChatStreamEvent {
                    stream_id: stream_id_for_error,
                    event: "error".to_string(),
                    delta: None,
                    reasoning: None,
                    content: None,
                    error: Some(err.to_string()),
                },
            );
            Err(err.to_string())
        }
    }
}

#[tauri::command]
fn list_chat_threads(app: tauri::AppHandle) -> CmdResult<Vec<ChatThread>> {
    (|| -> Result<Vec<ChatThread>> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let mut stmt = conn.prepare(
            "
SELECT
  id, title, theme_key, expert_key, messages_json, last_message_preview,
  sync_status, sync_version, created_at, updated_at
FROM chat_threads
WHERE deleted_at IS NULL
ORDER BY updated_at DESC
",
        )?;
        let mut rows = stmt.query([])?;
        let mut items = Vec::new();
        while let Some(row) = rows.next()? {
            items.push(ChatThread {
                id: row.get(0)?,
                title: row.get(1)?,
                theme_key: row.get(2)?,
                expert_key: row.get(3)?,
                messages_json: row.get(4)?,
                last_message_preview: row.get(5)?,
                sync_status: row.get(6)?,
                sync_version: row.get(7)?,
                created_at: row.get(8)?,
                updated_at: row.get(9)?,
            });
        }
        Ok(items)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn create_chat_thread(
    app: tauri::AppHandle,
    input: CreateChatThreadInput,
) -> CmdResult<ChatThread> {
    (|| -> Result<ChatThread> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let id = Uuid::new_v4().to_string();
        conn.execute(
            "
INSERT INTO chat_threads (
  id, title, theme_key, expert_key, messages_json, last_message_preview, sync_status, sync_version
) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'local', 1)
",
            params![
                id,
                input.title,
                input.theme_key,
                input.expert_key,
                input.messages_json.unwrap_or_else(|| "[]".to_string()),
                input.last_message_preview.unwrap_or_default(),
            ],
        )?;
        conn.query_row(
            "
SELECT
  id, title, theme_key, expert_key, messages_json, last_message_preview,
  sync_status, sync_version, created_at, updated_at
FROM chat_threads
WHERE id = ?1
",
            [id],
            |row| {
                Ok(ChatThread {
                    id: row.get(0)?,
                    title: row.get(1)?,
                    theme_key: row.get(2)?,
                    expert_key: row.get(3)?,
                    messages_json: row.get(4)?,
                    last_message_preview: row.get(5)?,
                    sync_status: row.get(6)?,
                    sync_version: row.get(7)?,
                    created_at: row.get(8)?,
                    updated_at: row.get(9)?,
                })
            },
        )
        .context("failed to read created chat thread")
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn update_chat_thread(
    app: tauri::AppHandle,
    input: UpdateChatThreadInput,
) -> CmdResult<ChatThread> {
    (|| -> Result<ChatThread> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        conn.execute(
            "
UPDATE chat_threads
SET title = COALESCE(?2, title),
    theme_key = COALESCE(?3, theme_key),
    expert_key = COALESCE(?4, expert_key),
    messages_json = COALESCE(?5, messages_json),
    last_message_preview = COALESCE(?6, last_message_preview),
    updated_at = CURRENT_TIMESTAMP,
    sync_status = CASE WHEN sync_status = 'local' THEN 'local' ELSE 'dirty' END,
    sync_version = sync_version + 1
WHERE id = ?1 AND deleted_at IS NULL
",
            params![
                input.id,
                input.title,
                input.theme_key,
                input.expert_key,
                input.messages_json,
                input.last_message_preview,
            ],
        )?;
        conn.query_row(
            "
SELECT
  id, title, theme_key, expert_key, messages_json, last_message_preview,
  sync_status, sync_version, created_at, updated_at
FROM chat_threads
WHERE id = ?1 AND deleted_at IS NULL
",
            [input.id],
            |row| {
                Ok(ChatThread {
                    id: row.get(0)?,
                    title: row.get(1)?,
                    theme_key: row.get(2)?,
                    expert_key: row.get(3)?,
                    messages_json: row.get(4)?,
                    last_message_preview: row.get(5)?,
                    sync_status: row.get(6)?,
                    sync_version: row.get(7)?,
                    created_at: row.get(8)?,
                    updated_at: row.get(9)?,
                })
            },
        )
        .context("failed to read updated chat thread")
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn delete_chat_thread(app: tauri::AppHandle, id: String) -> CmdResult<()> {
    (|| -> Result<()> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let status: Option<String> = conn
            .query_row(
                "SELECT sync_status FROM chat_threads WHERE id = ?1 AND deleted_at IS NULL",
                [id.as_str()],
                |row| row.get(0),
            )
            .optional()?;
        if let Some(sync_status) = status {
            let next_status = if sync_status == "local" {
                "local"
            } else {
                "deleted"
            };
            conn.execute(
                "
UPDATE chat_threads
SET deleted_at = CURRENT_TIMESTAMP,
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
fn list_idea_items(app: tauri::AppHandle) -> CmdResult<Vec<IdeaItem>> {
    (|| -> Result<Vec<IdeaItem>> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let mut stmt = conn.prepare(
            "
SELECT
  id, title, raw_description, tags_json, status,
  sync_status, sync_version, created_at, updated_at
FROM idea_items
WHERE deleted_at IS NULL
ORDER BY updated_at DESC
",
        )?;
        let mut rows = stmt.query([])?;
        let mut items = Vec::new();
        while let Some(row) = rows.next()? {
            items.push(IdeaItem {
                id: row.get(0)?,
                title: row.get(1)?,
                raw_description: row.get(2)?,
                tags_json: row.get(3)?,
                status: row.get(4)?,
                sync_status: row.get(5)?,
                sync_version: row.get(6)?,
                created_at: row.get(7)?,
                updated_at: row.get(8)?,
            });
        }
        Ok(items)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn create_idea_item(app: tauri::AppHandle, input: CreateIdeaInput) -> CmdResult<IdeaItem> {
    (|| -> Result<IdeaItem> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let id = Uuid::new_v4().to_string();
        conn.execute(
            "
INSERT INTO idea_items (id, title, raw_description, tags_json, status)
VALUES (?1, ?2, ?3, ?4, ?5)
",
            params![
                id,
                input.title.trim(),
                input.raw_description.unwrap_or_default(),
                input.tags_json.unwrap_or_else(|| "[]".to_string()),
                input.status.unwrap_or_else(|| "draft".to_string())
            ],
        )?;

        let row = conn.query_row(
            "
SELECT
  id, title, raw_description, tags_json, status,
  sync_status, sync_version, created_at, updated_at
FROM idea_items WHERE id = ?1
",
            [id],
            |row| {
                Ok(IdeaItem {
                    id: row.get(0)?,
                    title: row.get(1)?,
                    raw_description: row.get(2)?,
                    tags_json: row.get(3)?,
                    status: row.get(4)?,
                    sync_status: row.get(5)?,
                    sync_version: row.get(6)?,
                    created_at: row.get(7)?,
                    updated_at: row.get(8)?,
                })
            },
        )?;
        Ok(row)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn update_idea_item(app: tauri::AppHandle, input: UpdateIdeaInput) -> CmdResult<IdeaItem> {
    (|| -> Result<IdeaItem> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        conn.execute(
            "
UPDATE idea_items
SET title = COALESCE(?2, title),
    raw_description = COALESCE(?3, raw_description),
    tags_json = COALESCE(?4, tags_json),
    status = COALESCE(?5, status),
    updated_at = CURRENT_TIMESTAMP,
    sync_status = CASE WHEN sync_status = 'local' THEN 'local' ELSE 'dirty' END,
    sync_version = sync_version + 1
WHERE id = ?1 AND deleted_at IS NULL
",
            params![
                input.id,
                input.title,
                input.raw_description,
                input.tags_json,
                input.status
            ],
        )?;
        let row = conn.query_row(
            "
SELECT
  id, title, raw_description, tags_json, status,
  sync_status, sync_version, created_at, updated_at
FROM idea_items WHERE id = ?1 AND deleted_at IS NULL
",
            [input.id],
            |row| {
                Ok(IdeaItem {
                    id: row.get(0)?,
                    title: row.get(1)?,
                    raw_description: row.get(2)?,
                    tags_json: row.get(3)?,
                    status: row.get(4)?,
                    sync_status: row.get(5)?,
                    sync_version: row.get(6)?,
                    created_at: row.get(7)?,
                    updated_at: row.get(8)?,
                })
            },
        )?;
        Ok(row)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn delete_idea_item(app: tauri::AppHandle, id: String) -> CmdResult<()> {
    (|| -> Result<()> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let sync_status: Option<String> = conn
            .query_row(
                "SELECT sync_status FROM idea_items WHERE id = ?1 AND deleted_at IS NULL",
                [id.as_str()],
                |row| row.get(0),
            )
            .optional()?;
        if let Some(status) = sync_status {
            let next_status = if status == "local" {
                "local"
            } else {
                "deleted"
            };
            conn.execute(
                "
UPDATE idea_items
SET deleted_at = CURRENT_TIMESTAMP,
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
fn list_creative_items(app: tauri::AppHandle) -> CmdResult<Vec<CreativeItem>> {
    (|| -> Result<Vec<CreativeItem>> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let mut stmt = conn.prepare(
            "
SELECT
  id, title, content, source, sync_status, sync_version, created_at, updated_at
FROM creative_items
WHERE deleted_at IS NULL
ORDER BY updated_at DESC
",
        )?;
        let mut rows = stmt.query([])?;
        let mut items = Vec::new();
        while let Some(row) = rows.next()? {
            items.push(CreativeItem {
                id: row.get(0)?,
                title: row.get(1)?,
                content: row.get(2)?,
                source: row.get(3)?,
                sync_status: row.get(4)?,
                sync_version: row.get(5)?,
                created_at: row.get(6)?,
                updated_at: row.get(7)?,
            });
        }
        Ok(items)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn create_creative_item(
    app: tauri::AppHandle,
    input: CreateCreativeInput,
) -> CmdResult<CreativeItem> {
    (|| -> Result<CreativeItem> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let id = Uuid::new_v4().to_string();
        conn.execute(
            "
INSERT INTO creative_items (id, title, content, source)
VALUES (?1, ?2, ?3, ?4)
",
            params![
                id,
                input.title.trim(),
                input.content.unwrap_or_default(),
                input.source.unwrap_or_else(|| "manual".to_string())
            ],
        )?;
        let row = conn.query_row(
            "
SELECT
  id, title, content, source, sync_status, sync_version, created_at, updated_at
FROM creative_items WHERE id = ?1
",
            [id],
            |row| {
                Ok(CreativeItem {
                    id: row.get(0)?,
                    title: row.get(1)?,
                    content: row.get(2)?,
                    source: row.get(3)?,
                    sync_status: row.get(4)?,
                    sync_version: row.get(5)?,
                    created_at: row.get(6)?,
                    updated_at: row.get(7)?,
                })
            },
        )?;
        Ok(row)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn update_creative_item(
    app: tauri::AppHandle,
    input: UpdateCreativeInput,
) -> CmdResult<CreativeItem> {
    (|| -> Result<CreativeItem> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        conn.execute(
            "
UPDATE creative_items
SET title = COALESCE(?2, title),
    content = COALESCE(?3, content),
    source = COALESCE(?4, source),
    updated_at = CURRENT_TIMESTAMP,
    sync_status = CASE WHEN sync_status = 'local' THEN 'local' ELSE 'dirty' END,
    sync_version = sync_version + 1
WHERE id = ?1 AND deleted_at IS NULL
",
            params![input.id, input.title, input.content, input.source],
        )?;
        let row = conn.query_row(
            "
SELECT
  id, title, content, source, sync_status, sync_version, created_at, updated_at
FROM creative_items WHERE id = ?1 AND deleted_at IS NULL
",
            [input.id],
            |row| {
                Ok(CreativeItem {
                    id: row.get(0)?,
                    title: row.get(1)?,
                    content: row.get(2)?,
                    source: row.get(3)?,
                    sync_status: row.get(4)?,
                    sync_version: row.get(5)?,
                    created_at: row.get(6)?,
                    updated_at: row.get(7)?,
                })
            },
        )?;
        Ok(row)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn delete_creative_item(app: tauri::AppHandle, id: String) -> CmdResult<()> {
    (|| -> Result<()> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let sync_status: Option<String> = conn
            .query_row(
                "SELECT sync_status FROM creative_items WHERE id = ?1 AND deleted_at IS NULL",
                [id.as_str()],
                |row| row.get(0),
            )
            .optional()?;
        if let Some(status) = sync_status {
            let next_status = if status == "local" {
                "local"
            } else {
                "deleted"
            };
            conn.execute(
                "
UPDATE creative_items
SET deleted_at = CURRENT_TIMESTAMP,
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
fn list_opportunity_sessions(app: tauri::AppHandle) -> CmdResult<Vec<OpportunitySession>> {
    (|| -> Result<Vec<OpportunitySession>> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let mut stmt = conn.prepare(
            "
SELECT
  id, title, opportunity_type, raw_description, raw_target_user, raw_problem,
  phase, current_step, score_overall, bootstrap_status, bootstrap_current_step,
  data_json, sync_status, sync_version, created_at, updated_at
FROM opportunity_sessions
WHERE deleted_at IS NULL
ORDER BY updated_at DESC
",
        )?;
        let mut rows = stmt.query([])?;
        let mut items = Vec::new();
        while let Some(row) = rows.next()? {
            items.push(OpportunitySession {
                id: row.get(0)?,
                title: row.get(1)?,
                opportunity_type: row.get(2)?,
                raw_description: row.get(3)?,
                raw_target_user: row.get(4)?,
                raw_problem: row.get(5)?,
                phase: row.get(6)?,
                current_step: row.get(7)?,
                score_overall: row.get(8)?,
                bootstrap_status: row.get(9)?,
                bootstrap_current_step: row.get(10)?,
                data_json: row.get(11)?,
                sync_status: row.get(12)?,
                sync_version: row.get(13)?,
                created_at: row.get(14)?,
                updated_at: row.get(15)?,
            });
        }
        Ok(items)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn get_opportunity_session(
    app: tauri::AppHandle,
    id: String,
) -> CmdResult<Option<OpportunitySession>> {
    (|| -> Result<Option<OpportunitySession>> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let row = conn
            .query_row(
                "
SELECT
  id, title, opportunity_type, raw_description, raw_target_user, raw_problem,
  phase, current_step, score_overall, bootstrap_status, bootstrap_current_step,
  data_json, sync_status, sync_version, created_at, updated_at
FROM opportunity_sessions
WHERE id = ?1 AND deleted_at IS NULL
",
                [id],
                |row| {
                    Ok(OpportunitySession {
                        id: row.get(0)?,
                        title: row.get(1)?,
                        opportunity_type: row.get(2)?,
                        raw_description: row.get(3)?,
                        raw_target_user: row.get(4)?,
                        raw_problem: row.get(5)?,
                        phase: row.get(6)?,
                        current_step: row.get(7)?,
                        score_overall: row.get(8)?,
                        bootstrap_status: row.get(9)?,
                        bootstrap_current_step: row.get(10)?,
                        data_json: row.get(11)?,
                        sync_status: row.get(12)?,
                        sync_version: row.get(13)?,
                        created_at: row.get(14)?,
                        updated_at: row.get(15)?,
                    })
                },
            )
            .optional()?;
        Ok(row)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn create_opportunity_session(
    app: tauri::AppHandle,
    input: CreateOpportunityInput,
) -> CmdResult<OpportunitySession> {
    (|| -> Result<OpportunitySession> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let id = Uuid::new_v4().to_string();
        conn.execute(
            "
INSERT INTO opportunity_sessions (
  id, title, opportunity_type, raw_description, raw_target_user, raw_problem,
  phase, current_step, score_overall, data_json
)
VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
",
            params![
                id,
                input.title.trim(),
                input
                    .opportunity_type
                    .unwrap_or_else(|| "startup".to_string()),
                input.raw_description.unwrap_or_default(),
                input.raw_target_user.unwrap_or_default(),
                input.raw_problem.unwrap_or_default(),
                input.phase.unwrap_or_else(|| "phase1".to_string()),
                input.current_step.unwrap_or(1),
                input.score_overall,
                input.data_json.unwrap_or_else(|| "{}".to_string()),
            ],
        )?;
        let row = conn.query_row(
            "
SELECT
  id, title, opportunity_type, raw_description, raw_target_user, raw_problem,
  phase, current_step, score_overall, bootstrap_status, bootstrap_current_step,
  data_json, sync_status, sync_version, created_at, updated_at
FROM opportunity_sessions
WHERE id = ?1
",
            [id],
            |row| {
                Ok(OpportunitySession {
                    id: row.get(0)?,
                    title: row.get(1)?,
                    opportunity_type: row.get(2)?,
                    raw_description: row.get(3)?,
                    raw_target_user: row.get(4)?,
                    raw_problem: row.get(5)?,
                    phase: row.get(6)?,
                    current_step: row.get(7)?,
                    score_overall: row.get(8)?,
                    bootstrap_status: row.get(9)?,
                    bootstrap_current_step: row.get(10)?,
                    data_json: row.get(11)?,
                    sync_status: row.get(12)?,
                    sync_version: row.get(13)?,
                    created_at: row.get(14)?,
                    updated_at: row.get(15)?,
                })
            },
        )?;
        Ok(row)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn update_opportunity_session(
    app: tauri::AppHandle,
    input: UpdateOpportunityInput,
) -> CmdResult<OpportunitySession> {
    (|| -> Result<OpportunitySession> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        conn.execute(
            "
UPDATE opportunity_sessions
SET title = COALESCE(?2, title),
    opportunity_type = COALESCE(?3, opportunity_type),
    raw_description = COALESCE(?4, raw_description),
    raw_target_user = COALESCE(?5, raw_target_user),
    raw_problem = COALESCE(?6, raw_problem),
    phase = COALESCE(?7, phase),
    current_step = COALESCE(?8, current_step),
    score_overall = COALESCE(?9, score_overall),
    bootstrap_status = COALESCE(?10, bootstrap_status),
    bootstrap_current_step = COALESCE(?11, bootstrap_current_step),
    data_json = COALESCE(?12, data_json),
    updated_at = CURRENT_TIMESTAMP,
    sync_status = CASE WHEN sync_status = 'local' THEN 'local' ELSE 'dirty' END,
    sync_version = sync_version + 1
WHERE id = ?1 AND deleted_at IS NULL
",
            params![
                input.id,
                input.title,
                input.opportunity_type,
                input.raw_description,
                input.raw_target_user,
                input.raw_problem,
                input.phase,
                input.current_step,
                input.score_overall,
                input.bootstrap_status,
                input.bootstrap_current_step,
                input.data_json
            ],
        )?;
        let row = conn.query_row(
            "
SELECT
  id, title, opportunity_type, raw_description, raw_target_user, raw_problem,
  phase, current_step, score_overall, bootstrap_status, bootstrap_current_step,
  data_json, sync_status, sync_version, created_at, updated_at
FROM opportunity_sessions
WHERE id = ?1 AND deleted_at IS NULL
",
            [input.id],
            |row| {
                Ok(OpportunitySession {
                    id: row.get(0)?,
                    title: row.get(1)?,
                    opportunity_type: row.get(2)?,
                    raw_description: row.get(3)?,
                    raw_target_user: row.get(4)?,
                    raw_problem: row.get(5)?,
                    phase: row.get(6)?,
                    current_step: row.get(7)?,
                    score_overall: row.get(8)?,
                    bootstrap_status: row.get(9)?,
                    bootstrap_current_step: row.get(10)?,
                    data_json: row.get(11)?,
                    sync_status: row.get(12)?,
                    sync_version: row.get(13)?,
                    created_at: row.get(14)?,
                    updated_at: row.get(15)?,
                })
            },
        )?;
        Ok(row)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn delete_opportunity_session(app: tauri::AppHandle, id: String) -> CmdResult<()> {
    (|| -> Result<()> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let sync_status: Option<String> = conn
            .query_row(
                "SELECT sync_status FROM opportunity_sessions WHERE id = ?1 AND deleted_at IS NULL",
                [id.as_str()],
                |row| row.get(0),
            )
            .optional()?;
        if let Some(status) = sync_status {
            let next_status = if status == "local" {
                "local"
            } else {
                "deleted"
            };
            conn.execute(
                "
UPDATE opportunity_sessions
SET deleted_at = CURRENT_TIMESTAMP,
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
fn list_quick_diagnoses(app: tauri::AppHandle) -> CmdResult<Vec<QuickDiagnosis>> {
    (|| -> Result<Vec<QuickDiagnosis>> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let mut stmt = conn.prepare(
            "
SELECT
  id, title, raw_input, locale, preliminary_json, questions_json, user_answers_json,
  report_json, share_card_json, verdict, score, upgraded_to_session_id,
  sync_status, sync_version, created_at, updated_at
FROM quick_diagnosis
WHERE deleted_at IS NULL
ORDER BY updated_at DESC
",
        )?;
        let mut rows = stmt.query([])?;
        let mut items = Vec::new();
        while let Some(row) = rows.next()? {
            items.push(QuickDiagnosis {
                id: row.get(0)?,
                title: row.get(1)?,
                raw_input: row.get(2)?,
                locale: row.get(3)?,
                preliminary_json: row.get(4)?,
                questions_json: row.get(5)?,
                user_answers_json: row.get(6)?,
                report_json: row.get(7)?,
                share_card_json: row.get(8)?,
                verdict: row.get(9)?,
                score: row.get(10)?,
                upgraded_to_session_id: row.get(11)?,
                sync_status: row.get(12)?,
                sync_version: row.get(13)?,
                created_at: row.get(14)?,
                updated_at: row.get(15)?,
            });
        }
        Ok(items)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn get_quick_diagnosis(app: tauri::AppHandle, id: String) -> CmdResult<Option<QuickDiagnosis>> {
    (|| -> Result<Option<QuickDiagnosis>> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let row = conn
            .query_row(
                "
SELECT
  id, title, raw_input, locale, preliminary_json, questions_json, user_answers_json,
  report_json, share_card_json, verdict, score, upgraded_to_session_id,
  sync_status, sync_version, created_at, updated_at
FROM quick_diagnosis
WHERE id = ?1 AND deleted_at IS NULL
",
                [id],
                |row| {
                    Ok(QuickDiagnosis {
                        id: row.get(0)?,
                        title: row.get(1)?,
                        raw_input: row.get(2)?,
                        locale: row.get(3)?,
                        preliminary_json: row.get(4)?,
                        questions_json: row.get(5)?,
                        user_answers_json: row.get(6)?,
                        report_json: row.get(7)?,
                        share_card_json: row.get(8)?,
                        verdict: row.get(9)?,
                        score: row.get(10)?,
                        upgraded_to_session_id: row.get(11)?,
                        sync_status: row.get(12)?,
                        sync_version: row.get(13)?,
                        created_at: row.get(14)?,
                        updated_at: row.get(15)?,
                    })
                },
            )
            .optional()?;
        Ok(row)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn create_quick_diagnosis(
    app: tauri::AppHandle,
    input: CreateQuickDiagnosisInput,
) -> CmdResult<QuickDiagnosis> {
    (|| -> Result<QuickDiagnosis> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let id = Uuid::new_v4().to_string();
        conn.execute(
            "
INSERT INTO quick_diagnosis (id, title, raw_input, locale)
VALUES (?1, ?2, ?3, ?4)
",
            params![id, input.title, input.raw_input, input.locale],
        )?;
        let row = conn.query_row(
            "
SELECT
  id, title, raw_input, locale, preliminary_json, questions_json, user_answers_json,
  report_json, share_card_json, verdict, score, upgraded_to_session_id,
  sync_status, sync_version, created_at, updated_at
FROM quick_diagnosis
WHERE id = ?1
",
            [id],
            |row| {
                Ok(QuickDiagnosis {
                    id: row.get(0)?,
                    title: row.get(1)?,
                    raw_input: row.get(2)?,
                    locale: row.get(3)?,
                    preliminary_json: row.get(4)?,
                    questions_json: row.get(5)?,
                    user_answers_json: row.get(6)?,
                    report_json: row.get(7)?,
                    share_card_json: row.get(8)?,
                    verdict: row.get(9)?,
                    score: row.get(10)?,
                    upgraded_to_session_id: row.get(11)?,
                    sync_status: row.get(12)?,
                    sync_version: row.get(13)?,
                    created_at: row.get(14)?,
                    updated_at: row.get(15)?,
                })
            },
        )?;
        Ok(row)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn update_quick_diagnosis(
    app: tauri::AppHandle,
    input: UpdateQuickDiagnosisInput,
) -> CmdResult<QuickDiagnosis> {
    (|| -> Result<QuickDiagnosis> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        conn.execute(
            "
UPDATE quick_diagnosis
SET title = COALESCE(?2, title),
    raw_input = COALESCE(?3, raw_input),
    locale = COALESCE(?4, locale),
    preliminary_json = COALESCE(?5, preliminary_json),
    questions_json = COALESCE(?6, questions_json),
    user_answers_json = COALESCE(?7, user_answers_json),
    report_json = COALESCE(?8, report_json),
    share_card_json = COALESCE(?9, share_card_json),
    verdict = COALESCE(?10, verdict),
    score = COALESCE(?11, score),
    upgraded_to_session_id = COALESCE(?12, upgraded_to_session_id),
    updated_at = CURRENT_TIMESTAMP,
    sync_status = CASE WHEN sync_status = 'local' THEN 'local' ELSE 'dirty' END,
    sync_version = sync_version + 1
WHERE id = ?1 AND deleted_at IS NULL
",
            params![
                input.id,
                input.title,
                input.raw_input,
                input.locale,
                input.preliminary_json,
                input.questions_json,
                input.user_answers_json,
                input.report_json,
                input.share_card_json,
                input.verdict,
                input.score,
                input.upgraded_to_session_id
            ],
        )?;

        let row = conn.query_row(
            "
SELECT
  id, title, raw_input, locale, preliminary_json, questions_json, user_answers_json,
  report_json, share_card_json, verdict, score, upgraded_to_session_id,
  sync_status, sync_version, created_at, updated_at
FROM quick_diagnosis
WHERE id = ?1 AND deleted_at IS NULL
",
            [input.id],
            |row| {
                Ok(QuickDiagnosis {
                    id: row.get(0)?,
                    title: row.get(1)?,
                    raw_input: row.get(2)?,
                    locale: row.get(3)?,
                    preliminary_json: row.get(4)?,
                    questions_json: row.get(5)?,
                    user_answers_json: row.get(6)?,
                    report_json: row.get(7)?,
                    share_card_json: row.get(8)?,
                    verdict: row.get(9)?,
                    score: row.get(10)?,
                    upgraded_to_session_id: row.get(11)?,
                    sync_status: row.get(12)?,
                    sync_version: row.get(13)?,
                    created_at: row.get(14)?,
                    updated_at: row.get(15)?,
                })
            },
        )?;
        Ok(row)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn delete_quick_diagnosis(app: tauri::AppHandle, id: String) -> CmdResult<()> {
    (|| -> Result<()> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let sync_status: Option<String> = conn
            .query_row(
                "SELECT sync_status FROM quick_diagnosis WHERE id = ?1 AND deleted_at IS NULL",
                [id.as_str()],
                |row| row.get(0),
            )
            .optional()?;
        if let Some(status) = sync_status {
            let next_status = if status == "local" {
                "local"
            } else {
                "deleted"
            };
            conn.execute(
                "
UPDATE quick_diagnosis
SET deleted_at = CURRENT_TIMESTAMP,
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
            save_profile_settings,
            run_model_chat_completion,
            stream_model_chat_completion,
            list_chat_threads,
            create_chat_thread,
            update_chat_thread,
            delete_chat_thread,
            list_idea_items,
            create_idea_item,
            update_idea_item,
            delete_idea_item,
            list_creative_items,
            create_creative_item,
            update_creative_item,
            delete_creative_item,
            list_opportunity_sessions,
            get_opportunity_session,
            create_opportunity_session,
            update_opportunity_session,
            delete_opportunity_session,
            list_quick_diagnoses,
            get_quick_diagnosis,
            create_quick_diagnosis,
            update_quick_diagnosis,
            delete_quick_diagnosis
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
