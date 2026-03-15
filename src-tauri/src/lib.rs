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
    source_idea_id: Option<String>,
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
    source_idea_id: Option<String>,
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
    source_idea_id: Option<String>,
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
struct ProjectItem {
    id: String,
    title: String,
    project_code: String,
    source_opportunity_id: Option<String>,
    product_id: Option<String>,
    project_status: String,
    mvp_status: String,
    priority: String,
    owner: String,
    summary: String,
    next_action: String,
    target_release_at: Option<String>,
    scope_json: String,
    metrics_json: String,
    sync_status: String,
    sync_version: i64,
    created_at: String,
    updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreateProjectInput {
    title: String,
    project_code: Option<String>,
    source_opportunity_id: Option<String>,
    product_id: Option<String>,
    project_status: Option<String>,
    mvp_status: Option<String>,
    priority: Option<String>,
    owner: Option<String>,
    summary: Option<String>,
    next_action: Option<String>,
    target_release_at: Option<String>,
    scope_json: Option<String>,
    metrics_json: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct UpdateProjectInput {
    id: String,
    title: Option<String>,
    project_code: Option<String>,
    source_opportunity_id: Option<String>,
    product_id: Option<String>,
    project_status: Option<String>,
    mvp_status: Option<String>,
    priority: Option<String>,
    owner: Option<String>,
    summary: Option<String>,
    next_action: Option<String>,
    target_release_at: Option<String>,
    scope_json: Option<String>,
    metrics_json: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ProjectTask {
    id: String,
    project_id: String,
    title: String,
    category: String,
    status: String,
    priority: String,
    assignee: String,
    estimate_hours: Option<i64>,
    completion_percent: i64,
    is_mvp: bool,
    sort_order: i64,
    notes: String,
    created_at: String,
    updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreateProjectTaskInput {
    project_id: String,
    title: String,
    category: Option<String>,
    status: Option<String>,
    priority: Option<String>,
    assignee: Option<String>,
    estimate_hours: Option<i64>,
    completion_percent: Option<i64>,
    is_mvp: Option<bool>,
    sort_order: Option<i64>,
    notes: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct UpdateProjectTaskInput {
    id: String,
    title: Option<String>,
    category: Option<String>,
    status: Option<String>,
    priority: Option<String>,
    assignee: Option<String>,
    estimate_hours: Option<i64>,
    completion_percent: Option<i64>,
    is_mvp: Option<bool>,
    sort_order: Option<i64>,
    notes: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ProjectMilestone {
    id: String,
    project_id: String,
    title: String,
    status: String,
    target_date: Option<String>,
    completed_at: Option<String>,
    summary: String,
    created_at: String,
    updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreateProjectMilestoneInput {
    project_id: String,
    title: String,
    status: Option<String>,
    target_date: Option<String>,
    completed_at: Option<String>,
    summary: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct UpdateProjectMilestoneInput {
    id: String,
    title: Option<String>,
    status: Option<String>,
    target_date: Option<String>,
    completed_at: Option<String>,
    summary: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ProductItem {
    id: String,
    title: String,
    product_code: String,
    source_project_id: Option<String>,
    product_status: String,
    launch_stage: String,
    version: String,
    target_user: String,
    value_proposition: String,
    distribution_channel: String,
    current_users: i64,
    current_revenue: i64,
    health_status: String,
    health_score: Option<i64>,
    health_summary: String,
    recent_status_summary: String,
    recent_event_at: Option<String>,
    roadmap_json: String,
    sync_status: String,
    sync_version: i64,
    created_at: String,
    updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreateProductInput {
    title: String,
    product_code: Option<String>,
    source_project_id: Option<String>,
    product_status: Option<String>,
    launch_stage: Option<String>,
    version: Option<String>,
    target_user: Option<String>,
    value_proposition: Option<String>,
    distribution_channel: Option<String>,
    current_users: Option<i64>,
    current_revenue: Option<i64>,
    health_status: Option<String>,
    health_score: Option<i64>,
    health_summary: Option<String>,
    recent_status_summary: Option<String>,
    roadmap_json: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct UpdateProductInput {
    id: String,
    title: Option<String>,
    product_code: Option<String>,
    source_project_id: Option<String>,
    product_status: Option<String>,
    launch_stage: Option<String>,
    version: Option<String>,
    target_user: Option<String>,
    value_proposition: Option<String>,
    distribution_channel: Option<String>,
    current_users: Option<i64>,
    current_revenue: Option<i64>,
    health_status: Option<String>,
    health_score: Option<i64>,
    health_summary: Option<String>,
    recent_status_summary: Option<String>,
    recent_event_at: Option<String>,
    roadmap_json: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RequirementItem {
    id: String,
    title: String,
    source_type: String,
    source_ref_id: Option<String>,
    product_id: String,
    project_id: Option<String>,
    priority: String,
    requirement_status: String,
    mvp_related: bool,
    version_target: String,
    summary: String,
    acceptance_criteria_json: String,
    evidence_json: String,
    created_at: String,
    updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreateRequirementInput {
    title: String,
    source_type: Option<String>,
    source_ref_id: Option<String>,
    product_id: String,
    project_id: Option<String>,
    priority: Option<String>,
    requirement_status: Option<String>,
    mvp_related: Option<bool>,
    version_target: Option<String>,
    summary: Option<String>,
    acceptance_criteria_json: Option<String>,
    evidence_json: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct UpdateRequirementInput {
    id: String,
    title: Option<String>,
    source_type: Option<String>,
    source_ref_id: Option<String>,
    product_id: Option<String>,
    project_id: Option<String>,
    priority: Option<String>,
    requirement_status: Option<String>,
    mvp_related: Option<bool>,
    version_target: Option<String>,
    summary: Option<String>,
    acceptance_criteria_json: Option<String>,
    evidence_json: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ProductHealthSnapshot {
    id: String,
    product_id: String,
    snapshot_date: String,
    stage_health: i64,
    mvp_health: i64,
    delivery_health: i64,
    feedback_health: i64,
    growth_health: i64,
    business_health: i64,
    overall_health_score: i64,
    summary: String,
    risks_json: String,
    signals_json: String,
    created_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreateProductHealthSnapshotInput {
    product_id: String,
    snapshot_date: Option<String>,
    stage_health: Option<i64>,
    mvp_health: Option<i64>,
    delivery_health: Option<i64>,
    feedback_health: Option<i64>,
    growth_health: Option<i64>,
    business_health: Option<i64>,
    overall_health_score: Option<i64>,
    summary: Option<String>,
    risks_json: Option<String>,
    signals_json: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct JourneyLink {
    id: String,
    from_type: String,
    from_id: String,
    to_type: String,
    to_id: String,
    relation_type: String,
    created_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreateJourneyLinkInput {
    from_type: String,
    from_id: String,
    to_type: String,
    to_id: String,
    relation_type: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct JourneyEvent {
    id: String,
    entity_type: String,
    entity_id: String,
    product_id: Option<String>,
    event_type: String,
    event_title: String,
    event_summary: String,
    from_status: Option<String>,
    to_status: Option<String>,
    metadata_json: String,
    created_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreateJourneyEventInput {
    entity_type: String,
    entity_id: String,
    product_id: Option<String>,
    event_type: String,
    event_title: String,
    event_summary: Option<String>,
    from_status: Option<String>,
    to_status: Option<String>,
    metadata_json: Option<String>,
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
  source_idea_id TEXT,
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

CREATE TABLE IF NOT EXISTS project_items (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  project_code TEXT NOT NULL DEFAULT '',
  source_opportunity_id TEXT,
  product_id TEXT,
  project_status TEXT NOT NULL DEFAULT 'planning',
  mvp_status TEXT NOT NULL DEFAULT 'scope',
  priority TEXT NOT NULL DEFAULT 'medium',
  owner TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  next_action TEXT NOT NULL DEFAULT '',
  target_release_at TEXT,
  scope_json TEXT NOT NULL DEFAULT '{}',
  metrics_json TEXT NOT NULL DEFAULT '{}',
  cloud_id TEXT,
  sync_status TEXT NOT NULL DEFAULT 'local',
  sync_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS project_tasks (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'feature',
  status TEXT NOT NULL DEFAULT 'todo',
  priority TEXT NOT NULL DEFAULT 'medium',
  assignee TEXT NOT NULL DEFAULT '',
  estimate_hours INTEGER,
  completion_percent INTEGER NOT NULL DEFAULT 0,
  is_mvp INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TEXT,
  FOREIGN KEY(project_id) REFERENCES project_items(id)
);

CREATE TABLE IF NOT EXISTS project_milestones (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'planned',
  target_date TEXT,
  completed_at TEXT,
  summary TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TEXT,
  FOREIGN KEY(project_id) REFERENCES project_items(id)
);

CREATE TABLE IF NOT EXISTS product_items (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  product_code TEXT NOT NULL DEFAULT '',
  source_project_id TEXT,
  product_status TEXT NOT NULL DEFAULT 'incubating',
  launch_stage TEXT NOT NULL DEFAULT 'mvp',
  version TEXT NOT NULL DEFAULT '0.1.0',
  target_user TEXT NOT NULL DEFAULT '',
  value_proposition TEXT NOT NULL DEFAULT '',
  distribution_channel TEXT NOT NULL DEFAULT '',
  current_users INTEGER NOT NULL DEFAULT 0,
  current_revenue INTEGER NOT NULL DEFAULT 0,
  health_status TEXT NOT NULL DEFAULT 'watch',
  health_score INTEGER,
  health_summary TEXT NOT NULL DEFAULT '',
  recent_status_summary TEXT NOT NULL DEFAULT '',
  recent_event_at TEXT,
  roadmap_json TEXT NOT NULL DEFAULT '{}',
  cloud_id TEXT,
  sync_status TEXT NOT NULL DEFAULT 'local',
  sync_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS requirement_items (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'manual',
  source_ref_id TEXT,
  product_id TEXT NOT NULL,
  project_id TEXT,
  priority TEXT NOT NULL DEFAULT 'medium',
  requirement_status TEXT NOT NULL DEFAULT 'backlog',
  mvp_related INTEGER NOT NULL DEFAULT 1,
  version_target TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  acceptance_criteria_json TEXT NOT NULL DEFAULT '[]',
  evidence_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TEXT,
  FOREIGN KEY(product_id) REFERENCES product_items(id),
  FOREIGN KEY(project_id) REFERENCES project_items(id)
);

CREATE TABLE IF NOT EXISTS product_health_snapshots (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  snapshot_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  stage_health INTEGER NOT NULL DEFAULT 50,
  mvp_health INTEGER NOT NULL DEFAULT 50,
  delivery_health INTEGER NOT NULL DEFAULT 50,
  feedback_health INTEGER NOT NULL DEFAULT 50,
  growth_health INTEGER NOT NULL DEFAULT 50,
  business_health INTEGER NOT NULL DEFAULT 50,
  overall_health_score INTEGER NOT NULL DEFAULT 50,
  summary TEXT NOT NULL DEFAULT '',
  risks_json TEXT NOT NULL DEFAULT '[]',
  signals_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TEXT,
  FOREIGN KEY(product_id) REFERENCES product_items(id)
);

CREATE TABLE IF NOT EXISTS journey_links (
  id TEXT PRIMARY KEY,
  from_type TEXT NOT NULL,
  from_id TEXT NOT NULL,
  to_type TEXT NOT NULL,
  to_id TEXT NOT NULL,
  relation_type TEXT NOT NULL DEFAULT 'derived',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS journey_events (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  product_id TEXT,
  event_type TEXT NOT NULL,
  event_title TEXT NOT NULL,
  event_summary TEXT NOT NULL DEFAULT '',
  from_status TEXT,
  to_status TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_project_tasks_project_id ON project_tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_project_milestones_project_id ON project_milestones(project_id);
CREATE INDEX IF NOT EXISTS idx_requirement_items_product_id ON requirement_items(product_id);
CREATE INDEX IF NOT EXISTS idx_product_health_product_id ON product_health_snapshots(product_id);
CREATE INDEX IF NOT EXISTS idx_journey_links_from ON journey_links(from_type, from_id);
CREATE INDEX IF NOT EXISTS idx_journey_links_to ON journey_links(to_type, to_id);
CREATE INDEX IF NOT EXISTS idx_journey_events_entity ON journey_events(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_journey_events_product_id ON journey_events(product_id);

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
        "source_idea_id",
        "source_idea_id TEXT",
    )?;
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

const CHAT_THREADS_RETAIN_MAX: u32 = 100;

fn trim_chat_threads_to_limit(conn: &Connection, limit: u32) -> Result<()> {
    let count: u32 = conn.query_row(
        "SELECT COUNT(*) FROM chat_threads WHERE deleted_at IS NULL",
        [],
        |row| row.get(0),
    )?;
    if count <= limit {
        return Ok(());
    }
    let to_remove = count - limit;
    let mut stmt = conn.prepare(
        "
        SELECT id FROM chat_threads
        WHERE deleted_at IS NULL
        ORDER BY updated_at ASC
        LIMIT ?1
        ",
    )?;
    let ids: Vec<String> = stmt
        .query_map([to_remove], |row| row.get(0))?
        .collect::<Result<Vec<_>, _>>()?;
    for id in ids {
        conn.execute("DELETE FROM chat_threads WHERE id = ?1", [id])?;
    }
    Ok(())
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
        trim_chat_threads_to_limit(&conn, CHAT_THREADS_RETAIN_MAX)?;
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
  id, title, opportunity_type, source_idea_id, raw_description, raw_target_user, raw_problem,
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
                source_idea_id: row.get(3)?,
                raw_description: row.get(4)?,
                raw_target_user: row.get(5)?,
                raw_problem: row.get(6)?,
                phase: row.get(7)?,
                current_step: row.get(8)?,
                score_overall: row.get(9)?,
                bootstrap_status: row.get(10)?,
                bootstrap_current_step: row.get(11)?,
                data_json: row.get(12)?,
                sync_status: row.get(13)?,
                sync_version: row.get(14)?,
                created_at: row.get(15)?,
                updated_at: row.get(16)?,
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
  id, title, opportunity_type, source_idea_id, raw_description, raw_target_user, raw_problem,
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
                        source_idea_id: row.get(3)?,
                        raw_description: row.get(4)?,
                        raw_target_user: row.get(5)?,
                        raw_problem: row.get(6)?,
                        phase: row.get(7)?,
                        current_step: row.get(8)?,
                        score_overall: row.get(9)?,
                        bootstrap_status: row.get(10)?,
                        bootstrap_current_step: row.get(11)?,
                        data_json: row.get(12)?,
                        sync_status: row.get(13)?,
                        sync_version: row.get(14)?,
                        created_at: row.get(15)?,
                        updated_at: row.get(16)?,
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
  id, title, opportunity_type, source_idea_id, raw_description, raw_target_user, raw_problem,
  phase, current_step, score_overall, data_json
)
VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
",
            params![
                id,
                input.title.trim(),
                input
                    .opportunity_type
                    .unwrap_or_else(|| "startup".to_string()),
                input.source_idea_id,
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
  id, title, opportunity_type, source_idea_id, raw_description, raw_target_user, raw_problem,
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
                    source_idea_id: row.get(3)?,
                    raw_description: row.get(4)?,
                    raw_target_user: row.get(5)?,
                    raw_problem: row.get(6)?,
                    phase: row.get(7)?,
                    current_step: row.get(8)?,
                    score_overall: row.get(9)?,
                    bootstrap_status: row.get(10)?,
                    bootstrap_current_step: row.get(11)?,
                    data_json: row.get(12)?,
                    sync_status: row.get(13)?,
                    sync_version: row.get(14)?,
                    created_at: row.get(15)?,
                    updated_at: row.get(16)?,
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
    source_idea_id = COALESCE(?3, source_idea_id),
    opportunity_type = COALESCE(?4, opportunity_type),
    raw_description = COALESCE(?5, raw_description),
    raw_target_user = COALESCE(?6, raw_target_user),
    raw_problem = COALESCE(?7, raw_problem),
    phase = COALESCE(?8, phase),
    current_step = COALESCE(?9, current_step),
    score_overall = COALESCE(?10, score_overall),
    bootstrap_status = COALESCE(?11, bootstrap_status),
    bootstrap_current_step = COALESCE(?12, bootstrap_current_step),
    data_json = COALESCE(?13, data_json),
    updated_at = CURRENT_TIMESTAMP,
    sync_status = CASE WHEN sync_status = 'local' THEN 'local' ELSE 'dirty' END,
    sync_version = sync_version + 1
WHERE id = ?1 AND deleted_at IS NULL
",
            params![
                input.id,
                input.title,
                input.source_idea_id,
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
  id, title, opportunity_type, source_idea_id, raw_description, raw_target_user, raw_problem,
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
                    source_idea_id: row.get(3)?,
                    raw_description: row.get(4)?,
                    raw_target_user: row.get(5)?,
                    raw_problem: row.get(6)?,
                    phase: row.get(7)?,
                    current_step: row.get(8)?,
                    score_overall: row.get(9)?,
                    bootstrap_status: row.get(10)?,
                    bootstrap_current_step: row.get(11)?,
                    data_json: row.get(12)?,
                    sync_status: row.get(13)?,
                    sync_version: row.get(14)?,
                    created_at: row.get(15)?,
                    updated_at: row.get(16)?,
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
fn list_project_items(app: tauri::AppHandle) -> CmdResult<Vec<ProjectItem>> {
    (|| -> Result<Vec<ProjectItem>> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let mut stmt = conn.prepare(
            "
SELECT
  id, title, project_code, source_opportunity_id, product_id, project_status,
  mvp_status, priority, owner, summary, next_action, target_release_at,
  scope_json, metrics_json, sync_status, sync_version, created_at, updated_at
FROM project_items
WHERE deleted_at IS NULL
ORDER BY updated_at DESC
",
        )?;
        let mut rows = stmt.query([])?;
        let mut items = Vec::new();
        while let Some(row) = rows.next()? {
            items.push(ProjectItem {
                id: row.get(0)?,
                title: row.get(1)?,
                project_code: row.get(2)?,
                source_opportunity_id: row.get(3)?,
                product_id: row.get(4)?,
                project_status: row.get(5)?,
                mvp_status: row.get(6)?,
                priority: row.get(7)?,
                owner: row.get(8)?,
                summary: row.get(9)?,
                next_action: row.get(10)?,
                target_release_at: row.get(11)?,
                scope_json: row.get(12)?,
                metrics_json: row.get(13)?,
                sync_status: row.get(14)?,
                sync_version: row.get(15)?,
                created_at: row.get(16)?,
                updated_at: row.get(17)?,
            });
        }
        Ok(items)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn get_project_item(app: tauri::AppHandle, id: String) -> CmdResult<Option<ProjectItem>> {
    (|| -> Result<Option<ProjectItem>> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let row = conn
            .query_row(
                "
SELECT
  id, title, project_code, source_opportunity_id, product_id, project_status,
  mvp_status, priority, owner, summary, next_action, target_release_at,
  scope_json, metrics_json, sync_status, sync_version, created_at, updated_at
FROM project_items
WHERE id = ?1 AND deleted_at IS NULL
",
                [id],
                |row| {
                    Ok(ProjectItem {
                        id: row.get(0)?,
                        title: row.get(1)?,
                        project_code: row.get(2)?,
                        source_opportunity_id: row.get(3)?,
                        product_id: row.get(4)?,
                        project_status: row.get(5)?,
                        mvp_status: row.get(6)?,
                        priority: row.get(7)?,
                        owner: row.get(8)?,
                        summary: row.get(9)?,
                        next_action: row.get(10)?,
                        target_release_at: row.get(11)?,
                        scope_json: row.get(12)?,
                        metrics_json: row.get(13)?,
                        sync_status: row.get(14)?,
                        sync_version: row.get(15)?,
                        created_at: row.get(16)?,
                        updated_at: row.get(17)?,
                    })
                },
            )
            .optional()?;
        Ok(row)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn create_project_item(app: tauri::AppHandle, input: CreateProjectInput) -> CmdResult<ProjectItem> {
    (|| -> Result<ProjectItem> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let id = Uuid::new_v4().to_string();
        conn.execute(
            "
INSERT INTO project_items (
  id, title, project_code, source_opportunity_id, product_id, project_status,
  mvp_status, priority, owner, summary, next_action, target_release_at,
  scope_json, metrics_json
) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)
",
            params![
                id,
                input.title.trim(),
                input.project_code.unwrap_or_default(),
                input.source_opportunity_id,
                input.product_id,
                input.project_status.unwrap_or_else(|| "planning".to_string()),
                input.mvp_status.unwrap_or_else(|| "scope".to_string()),
                input.priority.unwrap_or_else(|| "medium".to_string()),
                input.owner.unwrap_or_default(),
                input.summary.unwrap_or_default(),
                input.next_action.unwrap_or_default(),
                input.target_release_at,
                input.scope_json.unwrap_or_else(|| "{}".to_string()),
                input.metrics_json.unwrap_or_else(|| "{}".to_string()),
            ],
        )?;
        get_project_item(app, id)
            .map_err(|err| anyhow!(err))?
            .ok_or_else(|| anyhow!("failed to read created project"))
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn update_project_item(app: tauri::AppHandle, input: UpdateProjectInput) -> CmdResult<ProjectItem> {
    (|| -> Result<ProjectItem> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        conn.execute(
            "
UPDATE project_items
SET title = COALESCE(?2, title),
    project_code = COALESCE(?3, project_code),
    source_opportunity_id = COALESCE(?4, source_opportunity_id),
    product_id = COALESCE(?5, product_id),
    project_status = COALESCE(?6, project_status),
    mvp_status = COALESCE(?7, mvp_status),
    priority = COALESCE(?8, priority),
    owner = COALESCE(?9, owner),
    summary = COALESCE(?10, summary),
    next_action = COALESCE(?11, next_action),
    target_release_at = COALESCE(?12, target_release_at),
    scope_json = COALESCE(?13, scope_json),
    metrics_json = COALESCE(?14, metrics_json),
    updated_at = CURRENT_TIMESTAMP,
    sync_status = CASE WHEN sync_status = 'local' THEN 'local' ELSE 'dirty' END,
    sync_version = sync_version + 1
WHERE id = ?1 AND deleted_at IS NULL
",
            params![
                input.id,
                input.title,
                input.project_code,
                input.source_opportunity_id,
                input.product_id,
                input.project_status,
                input.mvp_status,
                input.priority,
                input.owner,
                input.summary,
                input.next_action,
                input.target_release_at,
                input.scope_json,
                input.metrics_json,
            ],
        )?;
        get_project_item(app, input.id)
            .map_err(|err| anyhow!(err))?
            .ok_or_else(|| anyhow!("failed to read updated project"))
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn delete_project_item(app: tauri::AppHandle, id: String) -> CmdResult<()> {
    (|| -> Result<()> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let sync_status: Option<String> = conn
            .query_row(
                "SELECT sync_status FROM project_items WHERE id = ?1 AND deleted_at IS NULL",
                [id.as_str()],
                |row| row.get(0),
            )
            .optional()?;
        if let Some(status) = sync_status {
            let next_status = if status == "local" { "local" } else { "deleted" };
            conn.execute(
                "
UPDATE project_items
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
fn list_project_tasks(app: tauri::AppHandle, project_id: String) -> CmdResult<Vec<ProjectTask>> {
    (|| -> Result<Vec<ProjectTask>> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let mut stmt = conn.prepare(
            "
SELECT
  id, project_id, title, category, status, priority, assignee, estimate_hours,
  completion_percent, is_mvp, sort_order, notes, created_at, updated_at
FROM project_tasks
WHERE project_id = ?1 AND deleted_at IS NULL
ORDER BY sort_order ASC, updated_at DESC
",
        )?;
        let mut rows = stmt.query([project_id])?;
        let mut items = Vec::new();
        while let Some(row) = rows.next()? {
            items.push(ProjectTask {
                id: row.get(0)?,
                project_id: row.get(1)?,
                title: row.get(2)?,
                category: row.get(3)?,
                status: row.get(4)?,
                priority: row.get(5)?,
                assignee: row.get(6)?,
                estimate_hours: row.get(7)?,
                completion_percent: row.get(8)?,
                is_mvp: row.get::<_, i64>(9)? == 1,
                sort_order: row.get(10)?,
                notes: row.get(11)?,
                created_at: row.get(12)?,
                updated_at: row.get(13)?,
            });
        }
        Ok(items)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn create_project_task(app: tauri::AppHandle, input: CreateProjectTaskInput) -> CmdResult<ProjectTask> {
    (|| -> Result<ProjectTask> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let id = Uuid::new_v4().to_string();
        conn.execute(
            "
INSERT INTO project_tasks (
  id, project_id, title, category, status, priority, assignee, estimate_hours,
  completion_percent, is_mvp, sort_order, notes
) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
",
            params![
                id,
                input.project_id,
                input.title.trim(),
                input.category.unwrap_or_else(|| "feature".to_string()),
                input.status.unwrap_or_else(|| "todo".to_string()),
                input.priority.unwrap_or_else(|| "medium".to_string()),
                input.assignee.unwrap_or_default(),
                input.estimate_hours,
                input.completion_percent.unwrap_or(0),
                if input.is_mvp.unwrap_or(true) { 1 } else { 0 },
                input.sort_order.unwrap_or(0),
                input.notes.unwrap_or_default(),
            ],
        )?;
        conn.query_row(
            "
SELECT
  id, project_id, title, category, status, priority, assignee, estimate_hours,
  completion_percent, is_mvp, sort_order, notes, created_at, updated_at
FROM project_tasks
WHERE id = ?1 AND deleted_at IS NULL
",
            [id],
            |row| {
                Ok(ProjectTask {
                    id: row.get(0)?,
                    project_id: row.get(1)?,
                    title: row.get(2)?,
                    category: row.get(3)?,
                    status: row.get(4)?,
                    priority: row.get(5)?,
                    assignee: row.get(6)?,
                    estimate_hours: row.get(7)?,
                    completion_percent: row.get(8)?,
                    is_mvp: row.get::<_, i64>(9)? == 1,
                    sort_order: row.get(10)?,
                    notes: row.get(11)?,
                    created_at: row.get(12)?,
                    updated_at: row.get(13)?,
                })
            },
        )
        .context("failed to read created project task")
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn update_project_task(app: tauri::AppHandle, input: UpdateProjectTaskInput) -> CmdResult<ProjectTask> {
    (|| -> Result<ProjectTask> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        conn.execute(
            "
UPDATE project_tasks
SET title = COALESCE(?2, title),
    category = COALESCE(?3, category),
    status = COALESCE(?4, status),
    priority = COALESCE(?5, priority),
    assignee = COALESCE(?6, assignee),
    estimate_hours = COALESCE(?7, estimate_hours),
    completion_percent = COALESCE(?8, completion_percent),
    is_mvp = COALESCE(?9, is_mvp),
    sort_order = COALESCE(?10, sort_order),
    notes = COALESCE(?11, notes),
    updated_at = CURRENT_TIMESTAMP
WHERE id = ?1 AND deleted_at IS NULL
",
            params![
                input.id,
                input.title,
                input.category,
                input.status,
                input.priority,
                input.assignee,
                input.estimate_hours,
                input.completion_percent,
                input.is_mvp.map(|v| if v { 1 } else { 0 }),
                input.sort_order,
                input.notes,
            ],
        )?;
        conn.query_row(
            "
SELECT
  id, project_id, title, category, status, priority, assignee, estimate_hours,
  completion_percent, is_mvp, sort_order, notes, created_at, updated_at
FROM project_tasks
WHERE id = ?1 AND deleted_at IS NULL
",
            [input.id],
            |row| {
                Ok(ProjectTask {
                    id: row.get(0)?,
                    project_id: row.get(1)?,
                    title: row.get(2)?,
                    category: row.get(3)?,
                    status: row.get(4)?,
                    priority: row.get(5)?,
                    assignee: row.get(6)?,
                    estimate_hours: row.get(7)?,
                    completion_percent: row.get(8)?,
                    is_mvp: row.get::<_, i64>(9)? == 1,
                    sort_order: row.get(10)?,
                    notes: row.get(11)?,
                    created_at: row.get(12)?,
                    updated_at: row.get(13)?,
                })
            },
        )
        .context("failed to read updated project task")
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn delete_project_task(app: tauri::AppHandle, id: String) -> CmdResult<()> {
    (|| -> Result<()> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        conn.execute(
            "
UPDATE project_tasks
SET deleted_at = CURRENT_TIMESTAMP,
    updated_at = CURRENT_TIMESTAMP
WHERE id = ?1
",
            [id],
        )?;
        Ok(())
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn list_project_milestones(app: tauri::AppHandle, project_id: String) -> CmdResult<Vec<ProjectMilestone>> {
    (|| -> Result<Vec<ProjectMilestone>> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let mut stmt = conn.prepare(
            "
SELECT
  id, project_id, title, status, target_date, completed_at, summary, created_at, updated_at
FROM project_milestones
WHERE project_id = ?1 AND deleted_at IS NULL
ORDER BY COALESCE(target_date, created_at) ASC
",
        )?;
        let mut rows = stmt.query([project_id])?;
        let mut items = Vec::new();
        while let Some(row) = rows.next()? {
            items.push(ProjectMilestone {
                id: row.get(0)?,
                project_id: row.get(1)?,
                title: row.get(2)?,
                status: row.get(3)?,
                target_date: row.get(4)?,
                completed_at: row.get(5)?,
                summary: row.get(6)?,
                created_at: row.get(7)?,
                updated_at: row.get(8)?,
            });
        }
        Ok(items)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn create_project_milestone(
    app: tauri::AppHandle,
    input: CreateProjectMilestoneInput,
) -> CmdResult<ProjectMilestone> {
    (|| -> Result<ProjectMilestone> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let id = Uuid::new_v4().to_string();
        conn.execute(
            "
INSERT INTO project_milestones (id, project_id, title, status, target_date, completed_at, summary)
VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
",
            params![
                id,
                input.project_id,
                input.title.trim(),
                input.status.unwrap_or_else(|| "planned".to_string()),
                input.target_date,
                input.completed_at,
                input.summary.unwrap_or_default(),
            ],
        )?;
        conn.query_row(
            "
SELECT
  id, project_id, title, status, target_date, completed_at, summary, created_at, updated_at
FROM project_milestones
WHERE id = ?1 AND deleted_at IS NULL
",
            [id],
            |row| {
                Ok(ProjectMilestone {
                    id: row.get(0)?,
                    project_id: row.get(1)?,
                    title: row.get(2)?,
                    status: row.get(3)?,
                    target_date: row.get(4)?,
                    completed_at: row.get(5)?,
                    summary: row.get(6)?,
                    created_at: row.get(7)?,
                    updated_at: row.get(8)?,
                })
            },
        )
        .context("failed to read created project milestone")
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn update_project_milestone(
    app: tauri::AppHandle,
    input: UpdateProjectMilestoneInput,
) -> CmdResult<ProjectMilestone> {
    (|| -> Result<ProjectMilestone> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        conn.execute(
            "
UPDATE project_milestones
SET title = COALESCE(?2, title),
    status = COALESCE(?3, status),
    target_date = COALESCE(?4, target_date),
    completed_at = COALESCE(?5, completed_at),
    summary = COALESCE(?6, summary),
    updated_at = CURRENT_TIMESTAMP
WHERE id = ?1 AND deleted_at IS NULL
",
            params![
                input.id,
                input.title,
                input.status,
                input.target_date,
                input.completed_at,
                input.summary,
            ],
        )?;
        conn.query_row(
            "
SELECT
  id, project_id, title, status, target_date, completed_at, summary, created_at, updated_at
FROM project_milestones
WHERE id = ?1 AND deleted_at IS NULL
",
            [input.id],
            |row| {
                Ok(ProjectMilestone {
                    id: row.get(0)?,
                    project_id: row.get(1)?,
                    title: row.get(2)?,
                    status: row.get(3)?,
                    target_date: row.get(4)?,
                    completed_at: row.get(5)?,
                    summary: row.get(6)?,
                    created_at: row.get(7)?,
                    updated_at: row.get(8)?,
                })
            },
        )
        .context("failed to read updated project milestone")
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn delete_project_milestone(app: tauri::AppHandle, id: String) -> CmdResult<()> {
    (|| -> Result<()> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        conn.execute(
            "
UPDATE project_milestones
SET deleted_at = CURRENT_TIMESTAMP,
    updated_at = CURRENT_TIMESTAMP
WHERE id = ?1
",
            [id],
        )?;
        Ok(())
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn list_product_items(app: tauri::AppHandle) -> CmdResult<Vec<ProductItem>> {
    (|| -> Result<Vec<ProductItem>> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let mut stmt = conn.prepare(
            "
SELECT
  id, title, product_code, source_project_id, product_status, launch_stage, version,
  target_user, value_proposition, distribution_channel, current_users, current_revenue,
  health_status, health_score, health_summary, recent_status_summary, recent_event_at,
  roadmap_json, sync_status, sync_version, created_at, updated_at
FROM product_items
WHERE deleted_at IS NULL
ORDER BY updated_at DESC
",
        )?;
        let mut rows = stmt.query([])?;
        let mut items = Vec::new();
        while let Some(row) = rows.next()? {
            items.push(ProductItem {
                id: row.get(0)?,
                title: row.get(1)?,
                product_code: row.get(2)?,
                source_project_id: row.get(3)?,
                product_status: row.get(4)?,
                launch_stage: row.get(5)?,
                version: row.get(6)?,
                target_user: row.get(7)?,
                value_proposition: row.get(8)?,
                distribution_channel: row.get(9)?,
                current_users: row.get(10)?,
                current_revenue: row.get(11)?,
                health_status: row.get(12)?,
                health_score: row.get(13)?,
                health_summary: row.get(14)?,
                recent_status_summary: row.get(15)?,
                recent_event_at: row.get(16)?,
                roadmap_json: row.get(17)?,
                sync_status: row.get(18)?,
                sync_version: row.get(19)?,
                created_at: row.get(20)?,
                updated_at: row.get(21)?,
            });
        }
        Ok(items)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn get_product_item(app: tauri::AppHandle, id: String) -> CmdResult<Option<ProductItem>> {
    (|| -> Result<Option<ProductItem>> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let row = conn
            .query_row(
                "
SELECT
  id, title, product_code, source_project_id, product_status, launch_stage, version,
  target_user, value_proposition, distribution_channel, current_users, current_revenue,
  health_status, health_score, health_summary, recent_status_summary, recent_event_at,
  roadmap_json, sync_status, sync_version, created_at, updated_at
FROM product_items
WHERE id = ?1 AND deleted_at IS NULL
",
                [id],
                |row| {
                    Ok(ProductItem {
                        id: row.get(0)?,
                        title: row.get(1)?,
                        product_code: row.get(2)?,
                        source_project_id: row.get(3)?,
                        product_status: row.get(4)?,
                        launch_stage: row.get(5)?,
                        version: row.get(6)?,
                        target_user: row.get(7)?,
                        value_proposition: row.get(8)?,
                        distribution_channel: row.get(9)?,
                        current_users: row.get(10)?,
                        current_revenue: row.get(11)?,
                        health_status: row.get(12)?,
                        health_score: row.get(13)?,
                        health_summary: row.get(14)?,
                        recent_status_summary: row.get(15)?,
                        recent_event_at: row.get(16)?,
                        roadmap_json: row.get(17)?,
                        sync_status: row.get(18)?,
                        sync_version: row.get(19)?,
                        created_at: row.get(20)?,
                        updated_at: row.get(21)?,
                    })
                },
            )
            .optional()?;
        Ok(row)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn create_product_item(app: tauri::AppHandle, input: CreateProductInput) -> CmdResult<ProductItem> {
    (|| -> Result<ProductItem> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let id = Uuid::new_v4().to_string();
        conn.execute(
            "
INSERT INTO product_items (
  id, title, product_code, source_project_id, product_status, launch_stage, version,
  target_user, value_proposition, distribution_channel, current_users, current_revenue,
  health_status, health_score, health_summary, recent_status_summary, roadmap_json
) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17)
",
            params![
                id,
                input.title.trim(),
                input.product_code.unwrap_or_default(),
                input.source_project_id,
                input.product_status.unwrap_or_else(|| "incubating".to_string()),
                input.launch_stage.unwrap_or_else(|| "mvp".to_string()),
                input.version.unwrap_or_else(|| "0.1.0".to_string()),
                input.target_user.unwrap_or_default(),
                input.value_proposition.unwrap_or_default(),
                input.distribution_channel.unwrap_or_default(),
                input.current_users.unwrap_or(0),
                input.current_revenue.unwrap_or(0),
                input.health_status.unwrap_or_else(|| "watch".to_string()),
                input.health_score,
                input.health_summary.unwrap_or_default(),
                input.recent_status_summary.unwrap_or_default(),
                input.roadmap_json.unwrap_or_else(|| "{}".to_string()),
            ],
        )?;
        get_product_item(app, id)
            .map_err(|err| anyhow!(err))?
            .ok_or_else(|| anyhow!("failed to read created product"))
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn update_product_item(app: tauri::AppHandle, input: UpdateProductInput) -> CmdResult<ProductItem> {
    (|| -> Result<ProductItem> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        conn.execute(
            "
UPDATE product_items
SET title = COALESCE(?2, title),
    product_code = COALESCE(?3, product_code),
    source_project_id = COALESCE(?4, source_project_id),
    product_status = COALESCE(?5, product_status),
    launch_stage = COALESCE(?6, launch_stage),
    version = COALESCE(?7, version),
    target_user = COALESCE(?8, target_user),
    value_proposition = COALESCE(?9, value_proposition),
    distribution_channel = COALESCE(?10, distribution_channel),
    current_users = COALESCE(?11, current_users),
    current_revenue = COALESCE(?12, current_revenue),
    health_status = COALESCE(?13, health_status),
    health_score = COALESCE(?14, health_score),
    health_summary = COALESCE(?15, health_summary),
    recent_status_summary = COALESCE(?16, recent_status_summary),
    recent_event_at = COALESCE(?17, recent_event_at),
    roadmap_json = COALESCE(?18, roadmap_json),
    updated_at = CURRENT_TIMESTAMP,
    sync_status = CASE WHEN sync_status = 'local' THEN 'local' ELSE 'dirty' END,
    sync_version = sync_version + 1
WHERE id = ?1 AND deleted_at IS NULL
",
            params![
                input.id,
                input.title,
                input.product_code,
                input.source_project_id,
                input.product_status,
                input.launch_stage,
                input.version,
                input.target_user,
                input.value_proposition,
                input.distribution_channel,
                input.current_users,
                input.current_revenue,
                input.health_status,
                input.health_score,
                input.health_summary,
                input.recent_status_summary,
                input.recent_event_at,
                input.roadmap_json,
            ],
        )?;
        get_product_item(app, input.id)
            .map_err(|err| anyhow!(err))?
            .ok_or_else(|| anyhow!("failed to read updated product"))
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn delete_product_item(app: tauri::AppHandle, id: String) -> CmdResult<()> {
    (|| -> Result<()> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let sync_status: Option<String> = conn
            .query_row(
                "SELECT sync_status FROM product_items WHERE id = ?1 AND deleted_at IS NULL",
                [id.as_str()],
                |row| row.get(0),
            )
            .optional()?;
        if let Some(status) = sync_status {
            let next_status = if status == "local" { "local" } else { "deleted" };
            conn.execute(
                "
UPDATE product_items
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
fn list_requirement_items(app: tauri::AppHandle, product_id: Option<String>) -> CmdResult<Vec<RequirementItem>> {
    (|| -> Result<Vec<RequirementItem>> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let sql = if product_id.is_some() {
            "
SELECT
  id, title, source_type, source_ref_id, product_id, project_id, priority,
  requirement_status, mvp_related, version_target, summary, acceptance_criteria_json,
  evidence_json, created_at, updated_at
FROM requirement_items
WHERE product_id = ?1 AND deleted_at IS NULL
ORDER BY updated_at DESC
"
        } else {
            "
SELECT
  id, title, source_type, source_ref_id, product_id, project_id, priority,
  requirement_status, mvp_related, version_target, summary, acceptance_criteria_json,
  evidence_json, created_at, updated_at
FROM requirement_items
WHERE deleted_at IS NULL
ORDER BY updated_at DESC
"
        };
        let mut stmt = conn.prepare(sql)?;
        let mut rows = if let Some(pid) = product_id {
            stmt.query([pid])?
        } else {
            stmt.query([])?
        };
        let mut items = Vec::new();
        while let Some(row) = rows.next()? {
            items.push(RequirementItem {
                id: row.get(0)?,
                title: row.get(1)?,
                source_type: row.get(2)?,
                source_ref_id: row.get(3)?,
                product_id: row.get(4)?,
                project_id: row.get(5)?,
                priority: row.get(6)?,
                requirement_status: row.get(7)?,
                mvp_related: row.get::<_, i64>(8)? == 1,
                version_target: row.get(9)?,
                summary: row.get(10)?,
                acceptance_criteria_json: row.get(11)?,
                evidence_json: row.get(12)?,
                created_at: row.get(13)?,
                updated_at: row.get(14)?,
            });
        }
        Ok(items)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn create_requirement_item(
    app: tauri::AppHandle,
    input: CreateRequirementInput,
) -> CmdResult<RequirementItem> {
    (|| -> Result<RequirementItem> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let id = Uuid::new_v4().to_string();
        conn.execute(
            "
INSERT INTO requirement_items (
  id, title, source_type, source_ref_id, product_id, project_id, priority,
  requirement_status, mvp_related, version_target, summary, acceptance_criteria_json, evidence_json
) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
",
            params![
                id,
                input.title.trim(),
                input.source_type.unwrap_or_else(|| "manual".to_string()),
                input.source_ref_id,
                input.product_id,
                input.project_id,
                input.priority.unwrap_or_else(|| "medium".to_string()),
                input.requirement_status.unwrap_or_else(|| "backlog".to_string()),
                if input.mvp_related.unwrap_or(true) { 1 } else { 0 },
                input.version_target.unwrap_or_default(),
                input.summary.unwrap_or_default(),
                input.acceptance_criteria_json.unwrap_or_else(|| "[]".to_string()),
                input.evidence_json.unwrap_or_else(|| "{}".to_string()),
            ],
        )?;
        conn.query_row(
            "
SELECT
  id, title, source_type, source_ref_id, product_id, project_id, priority,
  requirement_status, mvp_related, version_target, summary, acceptance_criteria_json,
  evidence_json, created_at, updated_at
FROM requirement_items
WHERE id = ?1 AND deleted_at IS NULL
",
            [id],
            |row| {
                Ok(RequirementItem {
                    id: row.get(0)?,
                    title: row.get(1)?,
                    source_type: row.get(2)?,
                    source_ref_id: row.get(3)?,
                    product_id: row.get(4)?,
                    project_id: row.get(5)?,
                    priority: row.get(6)?,
                    requirement_status: row.get(7)?,
                    mvp_related: row.get::<_, i64>(8)? == 1,
                    version_target: row.get(9)?,
                    summary: row.get(10)?,
                    acceptance_criteria_json: row.get(11)?,
                    evidence_json: row.get(12)?,
                    created_at: row.get(13)?,
                    updated_at: row.get(14)?,
                })
            },
        )
        .context("failed to read created requirement")
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn update_requirement_item(
    app: tauri::AppHandle,
    input: UpdateRequirementInput,
) -> CmdResult<RequirementItem> {
    (|| -> Result<RequirementItem> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        conn.execute(
            "
UPDATE requirement_items
SET title = COALESCE(?2, title),
    source_type = COALESCE(?3, source_type),
    source_ref_id = COALESCE(?4, source_ref_id),
    product_id = COALESCE(?5, product_id),
    project_id = COALESCE(?6, project_id),
    priority = COALESCE(?7, priority),
    requirement_status = COALESCE(?8, requirement_status),
    mvp_related = COALESCE(?9, mvp_related),
    version_target = COALESCE(?10, version_target),
    summary = COALESCE(?11, summary),
    acceptance_criteria_json = COALESCE(?12, acceptance_criteria_json),
    evidence_json = COALESCE(?13, evidence_json),
    updated_at = CURRENT_TIMESTAMP
WHERE id = ?1 AND deleted_at IS NULL
",
            params![
                input.id,
                input.title,
                input.source_type,
                input.source_ref_id,
                input.product_id,
                input.project_id,
                input.priority,
                input.requirement_status,
                input.mvp_related.map(|v| if v { 1 } else { 0 }),
                input.version_target,
                input.summary,
                input.acceptance_criteria_json,
                input.evidence_json,
            ],
        )?;
        conn.query_row(
            "
SELECT
  id, title, source_type, source_ref_id, product_id, project_id, priority,
  requirement_status, mvp_related, version_target, summary, acceptance_criteria_json,
  evidence_json, created_at, updated_at
FROM requirement_items
WHERE id = ?1 AND deleted_at IS NULL
",
            [input.id],
            |row| {
                Ok(RequirementItem {
                    id: row.get(0)?,
                    title: row.get(1)?,
                    source_type: row.get(2)?,
                    source_ref_id: row.get(3)?,
                    product_id: row.get(4)?,
                    project_id: row.get(5)?,
                    priority: row.get(6)?,
                    requirement_status: row.get(7)?,
                    mvp_related: row.get::<_, i64>(8)? == 1,
                    version_target: row.get(9)?,
                    summary: row.get(10)?,
                    acceptance_criteria_json: row.get(11)?,
                    evidence_json: row.get(12)?,
                    created_at: row.get(13)?,
                    updated_at: row.get(14)?,
                })
            },
        )
        .context("failed to read updated requirement")
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn delete_requirement_item(app: tauri::AppHandle, id: String) -> CmdResult<()> {
    (|| -> Result<()> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        conn.execute(
            "
UPDATE requirement_items
SET deleted_at = CURRENT_TIMESTAMP,
    updated_at = CURRENT_TIMESTAMP
WHERE id = ?1
",
            [id],
        )?;
        Ok(())
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn list_product_health_snapshots(
    app: tauri::AppHandle,
    product_id: Option<String>,
) -> CmdResult<Vec<ProductHealthSnapshot>> {
    (|| -> Result<Vec<ProductHealthSnapshot>> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let sql = if product_id.is_some() {
            "
SELECT
  id, product_id, snapshot_date, stage_health, mvp_health, delivery_health,
  feedback_health, growth_health, business_health, overall_health_score,
  summary, risks_json, signals_json, created_at
FROM product_health_snapshots
WHERE product_id = ?1 AND deleted_at IS NULL
ORDER BY snapshot_date DESC, created_at DESC
"
        } else {
            "
SELECT
  id, product_id, snapshot_date, stage_health, mvp_health, delivery_health,
  feedback_health, growth_health, business_health, overall_health_score,
  summary, risks_json, signals_json, created_at
FROM product_health_snapshots
WHERE deleted_at IS NULL
ORDER BY snapshot_date DESC, created_at DESC
"
        };
        let mut stmt = conn.prepare(sql)?;
        let mut rows = if let Some(pid) = product_id {
            stmt.query([pid])?
        } else {
            stmt.query([])?
        };
        let mut items = Vec::new();
        while let Some(row) = rows.next()? {
            items.push(ProductHealthSnapshot {
                id: row.get(0)?,
                product_id: row.get(1)?,
                snapshot_date: row.get(2)?,
                stage_health: row.get(3)?,
                mvp_health: row.get(4)?,
                delivery_health: row.get(5)?,
                feedback_health: row.get(6)?,
                growth_health: row.get(7)?,
                business_health: row.get(8)?,
                overall_health_score: row.get(9)?,
                summary: row.get(10)?,
                risks_json: row.get(11)?,
                signals_json: row.get(12)?,
                created_at: row.get(13)?,
            });
        }
        Ok(items)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn create_product_health_snapshot(
    app: tauri::AppHandle,
    input: CreateProductHealthSnapshotInput,
) -> CmdResult<ProductHealthSnapshot> {
    (|| -> Result<ProductHealthSnapshot> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let id = Uuid::new_v4().to_string();
        conn.execute(
            "
INSERT INTO product_health_snapshots (
  id, product_id, snapshot_date, stage_health, mvp_health, delivery_health,
  feedback_health, growth_health, business_health, overall_health_score,
  summary, risks_json, signals_json
) VALUES (?1, ?2, COALESCE(?3, CURRENT_TIMESTAMP), ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
",
            params![
                id,
                input.product_id,
                input.snapshot_date,
                input.stage_health.unwrap_or(60),
                input.mvp_health.unwrap_or(60),
                input.delivery_health.unwrap_or(60),
                input.feedback_health.unwrap_or(60),
                input.growth_health.unwrap_or(60),
                input.business_health.unwrap_or(60),
                input.overall_health_score.unwrap_or(60),
                input.summary.unwrap_or_default(),
                input.risks_json.unwrap_or_else(|| "[]".to_string()),
                input.signals_json.unwrap_or_else(|| "[]".to_string()),
            ],
        )?;
        conn.query_row(
            "
SELECT
  id, product_id, snapshot_date, stage_health, mvp_health, delivery_health,
  feedback_health, growth_health, business_health, overall_health_score,
  summary, risks_json, signals_json, created_at
FROM product_health_snapshots
WHERE id = ?1 AND deleted_at IS NULL
",
            [id],
            |row| {
                Ok(ProductHealthSnapshot {
                    id: row.get(0)?,
                    product_id: row.get(1)?,
                    snapshot_date: row.get(2)?,
                    stage_health: row.get(3)?,
                    mvp_health: row.get(4)?,
                    delivery_health: row.get(5)?,
                    feedback_health: row.get(6)?,
                    growth_health: row.get(7)?,
                    business_health: row.get(8)?,
                    overall_health_score: row.get(9)?,
                    summary: row.get(10)?,
                    risks_json: row.get(11)?,
                    signals_json: row.get(12)?,
                    created_at: row.get(13)?,
                })
            },
        )
        .context("failed to read created health snapshot")
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn list_journey_links(
    app: tauri::AppHandle,
    from_type: Option<String>,
    from_id: Option<String>,
    to_type: Option<String>,
    to_id: Option<String>,
) -> CmdResult<Vec<JourneyLink>> {
    (|| -> Result<Vec<JourneyLink>> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let mut stmt = conn.prepare(
            "
SELECT id, from_type, from_id, to_type, to_id, relation_type, created_at
FROM journey_links
WHERE deleted_at IS NULL
  AND (?1 IS NULL OR from_type = ?1)
  AND (?2 IS NULL OR from_id = ?2)
  AND (?3 IS NULL OR to_type = ?3)
  AND (?4 IS NULL OR to_id = ?4)
ORDER BY created_at DESC
",
        )?;
        let mut rows = stmt.query(params![from_type, from_id, to_type, to_id])?;
        let mut items = Vec::new();
        while let Some(row) = rows.next()? {
            items.push(JourneyLink {
                id: row.get(0)?,
                from_type: row.get(1)?,
                from_id: row.get(2)?,
                to_type: row.get(3)?,
                to_id: row.get(4)?,
                relation_type: row.get(5)?,
                created_at: row.get(6)?,
            });
        }
        Ok(items)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn create_journey_link(app: tauri::AppHandle, input: CreateJourneyLinkInput) -> CmdResult<JourneyLink> {
    (|| -> Result<JourneyLink> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let id = Uuid::new_v4().to_string();
        conn.execute(
            "
INSERT INTO journey_links (id, from_type, from_id, to_type, to_id, relation_type)
VALUES (?1, ?2, ?3, ?4, ?5, ?6)
",
            params![
                id,
                input.from_type,
                input.from_id,
                input.to_type,
                input.to_id,
                input.relation_type.unwrap_or_else(|| "derived".to_string()),
            ],
        )?;
        conn.query_row(
            "
SELECT id, from_type, from_id, to_type, to_id, relation_type, created_at
FROM journey_links
WHERE id = ?1 AND deleted_at IS NULL
",
            [id],
            |row| {
                Ok(JourneyLink {
                    id: row.get(0)?,
                    from_type: row.get(1)?,
                    from_id: row.get(2)?,
                    to_type: row.get(3)?,
                    to_id: row.get(4)?,
                    relation_type: row.get(5)?,
                    created_at: row.get(6)?,
                })
            },
        )
        .context("failed to read created journey link")
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn list_journey_events(
    app: tauri::AppHandle,
    entity_type: Option<String>,
    entity_id: Option<String>,
    product_id: Option<String>,
) -> CmdResult<Vec<JourneyEvent>> {
    (|| -> Result<Vec<JourneyEvent>> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let mut stmt = conn.prepare(
            "
SELECT
  id, entity_type, entity_id, product_id, event_type, event_title, event_summary,
  from_status, to_status, metadata_json, created_at
FROM journey_events
WHERE deleted_at IS NULL
  AND (?1 IS NULL OR entity_type = ?1)
  AND (?2 IS NULL OR entity_id = ?2)
  AND (?3 IS NULL OR product_id = ?3)
ORDER BY created_at DESC
",
        )?;
        let mut rows = stmt.query(params![entity_type, entity_id, product_id])?;
        let mut items = Vec::new();
        while let Some(row) = rows.next()? {
            items.push(JourneyEvent {
                id: row.get(0)?,
                entity_type: row.get(1)?,
                entity_id: row.get(2)?,
                product_id: row.get(3)?,
                event_type: row.get(4)?,
                event_title: row.get(5)?,
                event_summary: row.get(6)?,
                from_status: row.get(7)?,
                to_status: row.get(8)?,
                metadata_json: row.get(9)?,
                created_at: row.get(10)?,
            });
        }
        Ok(items)
    })()
    .map_err(|err| err.to_string())
}

#[tauri::command]
fn create_journey_event(app: tauri::AppHandle, input: CreateJourneyEventInput) -> CmdResult<JourneyEvent> {
    (|| -> Result<JourneyEvent> {
        let conn = open_db(&app)?;
        ensure_schema(&conn)?;
        let id = Uuid::new_v4().to_string();
        conn.execute(
            "
INSERT INTO journey_events (
  id, entity_type, entity_id, product_id, event_type, event_title, event_summary,
  from_status, to_status, metadata_json
) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
",
            params![
                id,
                input.entity_type,
                input.entity_id,
                input.product_id,
                input.event_type,
                input.event_title,
                input.event_summary.unwrap_or_default(),
                input.from_status,
                input.to_status,
                input.metadata_json.unwrap_or_else(|| "{}".to_string()),
            ],
        )?;
        conn.query_row(
            "
SELECT
  id, entity_type, entity_id, product_id, event_type, event_title, event_summary,
  from_status, to_status, metadata_json, created_at
FROM journey_events
WHERE id = ?1 AND deleted_at IS NULL
",
            [id],
            |row| {
                Ok(JourneyEvent {
                    id: row.get(0)?,
                    entity_type: row.get(1)?,
                    entity_id: row.get(2)?,
                    product_id: row.get(3)?,
                    event_type: row.get(4)?,
                    event_title: row.get(5)?,
                    event_summary: row.get(6)?,
                    from_status: row.get(7)?,
                    to_status: row.get(8)?,
                    metadata_json: row.get(9)?,
                    created_at: row.get(10)?,
                })
            },
        )
        .context("failed to read created journey event")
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
            list_project_items,
            get_project_item,
            create_project_item,
            update_project_item,
            delete_project_item,
            list_project_tasks,
            create_project_task,
            update_project_task,
            delete_project_task,
            list_project_milestones,
            create_project_milestone,
            update_project_milestone,
            delete_project_milestone,
            list_product_items,
            get_product_item,
            create_product_item,
            update_product_item,
            delete_product_item,
            list_requirement_items,
            create_requirement_item,
            update_requirement_item,
            delete_requirement_item,
            list_product_health_snapshots,
            create_product_health_snapshot,
            list_journey_links,
            create_journey_link,
            list_journey_events,
            create_journey_event,
            list_quick_diagnoses,
            get_quick_diagnosis,
            create_quick_diagnosis,
            update_quick_diagnosis,
            delete_quick_diagnosis
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
