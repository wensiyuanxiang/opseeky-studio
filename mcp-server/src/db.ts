import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";

const TAURI_IDENTIFIER = "com.opseeky.desktop";
const DB_FILENAME = "opseeky.sqlite3";

function resolveDbPath(): string {
  if (process.env.OPSEEKY_DB_PATH) {
    return process.env.OPSEEKY_DB_PATH;
  }
  const platform = process.platform;
  let dataDir: string;
  if (platform === "darwin") {
    dataDir = join(homedir(), "Library", "Application Support", TAURI_IDENTIFIER);
  } else if (platform === "win32") {
    const appData = process.env.APPDATA ?? join(homedir(), "AppData", "Roaming");
    dataDir = join(appData, TAURI_IDENTIFIER);
  } else {
    const xdgData = process.env.XDG_DATA_HOME ?? join(homedir(), ".local", "share");
    dataDir = join(xdgData, TAURI_IDENTIFIER);
  }
  return join(dataDir, DB_FILENAME);
}

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (_db) return _db;
  const dbPath = resolveDbPath();
  if (!existsSync(dbPath)) {
    throw new Error(
      `Database not found at ${dbPath}. ` +
      `Please launch OpSeeky Desktop at least once, or set OPSEEKY_DB_PATH env var.`
    );
  }
  _db = new Database(dbPath, { readonly: false });
  _db.pragma("journal_mode = WAL");
  _db.pragma("foreign_keys = ON");
  return _db;
}

export function closeDb(): void {
  if (_db) {
    _db.close();
    _db = null;
  }
}

function newId(): string {
  return randomUUID();
}

function now(): string {
  return new Date().toISOString().replace("T", " ").replace("Z", "");
}

// ---------------------------------------------------------------------------
// Idea Items
// ---------------------------------------------------------------------------

export interface IdeaRow {
  id: string;
  title: string;
  raw_description: string;
  tags_json: string;
  status: string;
  sync_status: string;
  sync_version: number;
  created_at: string;
  updated_at: string;
}

export function listIdeas(keyword?: string): IdeaRow[] {
  const db = getDb();
  if (keyword) {
    const pattern = `%${keyword}%`;
    return db
      .prepare(
        `SELECT id, title, raw_description, tags_json, status, sync_status, sync_version, created_at, updated_at
         FROM idea_items WHERE deleted_at IS NULL AND (title LIKE ? OR raw_description LIKE ?)
         ORDER BY updated_at DESC`
      )
      .all(pattern, pattern) as IdeaRow[];
  }
  return db
    .prepare(
      `SELECT id, title, raw_description, tags_json, status, sync_status, sync_version, created_at, updated_at
       FROM idea_items WHERE deleted_at IS NULL ORDER BY updated_at DESC`
    )
    .all() as IdeaRow[];
}

export function getIdea(id: string): IdeaRow | undefined {
  const db = getDb();
  return db
    .prepare(
      `SELECT id, title, raw_description, tags_json, status, sync_status, sync_version, created_at, updated_at
       FROM idea_items WHERE id = ? AND deleted_at IS NULL`
    )
    .get(id) as IdeaRow | undefined;
}

export function createIdea(input: {
  title: string;
  rawDescription?: string;
  tagsJson?: string;
  status?: string;
}): IdeaRow {
  const db = getDb();
  const id = newId();
  const ts = now();
  db.prepare(
    `INSERT INTO idea_items (id, title, raw_description, tags_json, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.title,
    input.rawDescription ?? "",
    input.tagsJson ?? "[]",
    input.status ?? "draft",
    ts,
    ts
  );
  return getIdea(id)!;
}

export function updateIdea(input: {
  id: string;
  title?: string;
  rawDescription?: string;
  tagsJson?: string;
  status?: string;
}): IdeaRow {
  const db = getDb();
  const existing = getIdea(input.id);
  if (!existing) throw new Error(`Idea ${input.id} not found`);
  const ts = now();
  db.prepare(
    `UPDATE idea_items SET title = ?, raw_description = ?, tags_json = ?, status = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    input.title ?? existing.title,
    input.rawDescription ?? existing.raw_description,
    input.tagsJson ?? existing.tags_json,
    input.status ?? existing.status,
    ts,
    input.id
  );
  return getIdea(input.id)!;
}

// ---------------------------------------------------------------------------
// Creative Items (Notes)
// ---------------------------------------------------------------------------

export interface NoteRow {
  id: string;
  title: string;
  content: string;
  source: string;
  sync_status: string;
  sync_version: number;
  created_at: string;
  updated_at: string;
}

export function listNotes(keyword?: string): NoteRow[] {
  const db = getDb();
  if (keyword) {
    const pattern = `%${keyword}%`;
    return db
      .prepare(
        `SELECT id, title, content, source, sync_status, sync_version, created_at, updated_at
         FROM creative_items WHERE deleted_at IS NULL AND (title LIKE ? OR content LIKE ?)
         ORDER BY updated_at DESC`
      )
      .all(pattern, pattern) as NoteRow[];
  }
  return db
    .prepare(
      `SELECT id, title, content, source, sync_status, sync_version, created_at, updated_at
       FROM creative_items WHERE deleted_at IS NULL ORDER BY updated_at DESC`
    )
    .all() as NoteRow[];
}

export function getNote(id: string): NoteRow | undefined {
  const db = getDb();
  return db
    .prepare(
      `SELECT id, title, content, source, sync_status, sync_version, created_at, updated_at
       FROM creative_items WHERE id = ? AND deleted_at IS NULL`
    )
    .get(id) as NoteRow | undefined;
}

export function createNote(input: {
  title: string;
  content?: string;
  source?: string;
}): NoteRow {
  const db = getDb();
  const id = newId();
  const ts = now();
  db.prepare(
    `INSERT INTO creative_items (id, title, content, source, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, input.title, input.content ?? "", input.source ?? "mcp", ts, ts);
  return getNote(id)!;
}

export function updateNote(input: {
  id: string;
  title?: string;
  content?: string;
  source?: string;
}): NoteRow {
  const db = getDb();
  const existing = getNote(input.id);
  if (!existing) throw new Error(`Note ${input.id} not found`);
  const ts = now();
  db.prepare(
    `UPDATE creative_items SET title = ?, content = ?, source = ?, updated_at = ? WHERE id = ?`
  ).run(
    input.title ?? existing.title,
    input.content ?? existing.content,
    input.source ?? existing.source,
    ts,
    input.id
  );
  return getNote(input.id)!;
}

// ---------------------------------------------------------------------------
// Opportunity Sessions
// ---------------------------------------------------------------------------

export interface OpportunityRow {
  id: string;
  title: string;
  opportunity_type: string;
  source_idea_id: string | null;
  raw_description: string;
  raw_target_user: string;
  raw_problem: string;
  phase: string;
  current_step: number;
  score_overall: number | null;
  sync_status: string;
  sync_version: number;
  created_at: string;
  updated_at: string;
}

export function listOpportunities(keyword?: string): OpportunityRow[] {
  const db = getDb();
  const cols = `id, title, opportunity_type, source_idea_id, raw_description, raw_target_user, raw_problem,
    phase, current_step, score_overall, sync_status, sync_version, created_at, updated_at`;
  if (keyword) {
    const pattern = `%${keyword}%`;
    return db
      .prepare(
        `SELECT ${cols} FROM opportunity_sessions
         WHERE deleted_at IS NULL AND (title LIKE ? OR raw_description LIKE ?)
         ORDER BY updated_at DESC`
      )
      .all(pattern, pattern) as OpportunityRow[];
  }
  return db
    .prepare(
      `SELECT ${cols} FROM opportunity_sessions WHERE deleted_at IS NULL ORDER BY updated_at DESC`
    )
    .all() as OpportunityRow[];
}

export function getOpportunity(id: string): OpportunityRow | undefined {
  const db = getDb();
  return db
    .prepare(
      `SELECT id, title, opportunity_type, source_idea_id, raw_description, raw_target_user, raw_problem,
              phase, current_step, score_overall, sync_status, sync_version, created_at, updated_at
       FROM opportunity_sessions WHERE id = ? AND deleted_at IS NULL`
    )
    .get(id) as OpportunityRow | undefined;
}

export function createOpportunity(input: {
  title: string;
  opportunityType?: string;
  sourceIdeaId?: string;
  rawDescription?: string;
  rawTargetUser?: string;
  rawProblem?: string;
}): OpportunityRow {
  const db = getDb();
  const id = newId();
  const ts = now();
  db.prepare(
    `INSERT INTO opportunity_sessions
       (id, title, opportunity_type, source_idea_id, raw_description, raw_target_user, raw_problem, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.title,
    input.opportunityType ?? "startup",
    input.sourceIdeaId ?? null,
    input.rawDescription ?? "",
    input.rawTargetUser ?? "",
    input.rawProblem ?? "",
    ts,
    ts
  );
  return getOpportunity(id)!;
}

// ---------------------------------------------------------------------------
// Project Items
// ---------------------------------------------------------------------------

export interface ProjectRow {
  id: string;
  title: string;
  project_code: string;
  source_opportunity_id: string | null;
  product_id: string | null;
  project_status: string;
  priority: string;
  owner: string;
  summary: string;
  next_action: string;
  sync_status: string;
  sync_version: number;
  created_at: string;
  updated_at: string;
}

export function listProjects(keyword?: string): ProjectRow[] {
  const db = getDb();
  const cols = `id, title, project_code, source_opportunity_id, product_id, project_status,
    priority, owner, summary, next_action, sync_status, sync_version, created_at, updated_at`;
  if (keyword) {
    const pattern = `%${keyword}%`;
    return db
      .prepare(
        `SELECT ${cols} FROM project_items
         WHERE deleted_at IS NULL AND (title LIKE ? OR summary LIKE ?)
         ORDER BY updated_at DESC`
      )
      .all(pattern, pattern) as ProjectRow[];
  }
  return db
    .prepare(`SELECT ${cols} FROM project_items WHERE deleted_at IS NULL ORDER BY updated_at DESC`)
    .all() as ProjectRow[];
}

export function getProject(id: string): ProjectRow | undefined {
  const db = getDb();
  return db
    .prepare(
      `SELECT id, title, project_code, source_opportunity_id, product_id, project_status,
              priority, owner, summary, next_action, sync_status, sync_version, created_at, updated_at
       FROM project_items WHERE id = ? AND deleted_at IS NULL`
    )
    .get(id) as ProjectRow | undefined;
}

export function createProject(input: {
  title: string;
  projectCode?: string;
  sourceOpportunityId?: string;
  projectStatus?: string;
  priority?: string;
  summary?: string;
  nextAction?: string;
}): ProjectRow {
  const db = getDb();
  const id = newId();
  const ts = now();
  db.prepare(
    `INSERT INTO project_items
       (id, title, project_code, source_opportunity_id, project_status, priority, summary, next_action, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.title,
    input.projectCode ?? "",
    input.sourceOpportunityId ?? null,
    input.projectStatus ?? "planning",
    input.priority ?? "medium",
    input.summary ?? "",
    input.nextAction ?? "",
    ts,
    ts
  );
  return getProject(id)!;
}

// ---------------------------------------------------------------------------
// Cross-entity search
// ---------------------------------------------------------------------------

export interface SearchResult {
  entityType: "idea" | "note" | "opportunity" | "project";
  id: string;
  title: string;
  snippet: string;
  updatedAt: string;
}

export function searchAll(keyword: string): SearchResult[] {
  const results: SearchResult[] = [];
  const ideas = listIdeas(keyword);
  for (const r of ideas) {
    results.push({
      entityType: "idea",
      id: r.id,
      title: r.title,
      snippet: r.raw_description.slice(0, 120),
      updatedAt: r.updated_at,
    });
  }
  const notes = listNotes(keyword);
  for (const r of notes) {
    results.push({
      entityType: "note",
      id: r.id,
      title: r.title,
      snippet: r.content.slice(0, 120),
      updatedAt: r.updated_at,
    });
  }
  const opps = listOpportunities(keyword);
  for (const r of opps) {
    results.push({
      entityType: "opportunity",
      id: r.id,
      title: r.title,
      snippet: r.raw_description.slice(0, 120),
      updatedAt: r.updated_at,
    });
  }
  const projs = listProjects(keyword);
  for (const r of projs) {
    results.push({
      entityType: "project",
      id: r.id,
      title: r.title,
      snippet: r.summary.slice(0, 120),
      updatedAt: r.updated_at,
    });
  }
  results.sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1));
  return results;
}
