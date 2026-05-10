import Database from "better-sqlite3";
import path from "path";

let dbInstance: Database.Database | null = null;

/**
 * DDL aligned with TARA_Tool_Technische_Referenz.txt §4 (column names).
 * Types are SQLite mappings where the reference leaves them implicit.
 */
const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  item_boundary_description TEXT,
  operational_environment_assumptions TEXT
);

CREATE TABLE IF NOT EXISTS assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  asset_id TEXT NOT NULL,
  asset_name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  allocation_to_module TEXT,
  description_of_interaction TEXT,
  damage_description TEXT,
  damage_scenario TEXT,
  justification TEXT,
  confidentiality_justification TEXT,
  integrity_justification TEXT,
  availability_justification TEXT,
  authenticity_justification TEXT,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  UNIQUE (project_id, asset_id)
);

CREATE TABLE IF NOT EXISTS threats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  threat_scenario_id TEXT NOT NULL,
  asset_id TEXT NOT NULL,
  stride_type TEXT NOT NULL,
  damage_scenario TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (project_id, asset_id) REFERENCES assets(project_id, asset_id) ON DELETE CASCADE,
  UNIQUE (project_id, threat_scenario_id)
);

CREATE TABLE IF NOT EXISTS asset_property_impacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  asset_id TEXT NOT NULL,
  property TEXT NOT NULL,
  damage_scenario TEXT,
  safety_impact TEXT,
  financial_impact TEXT,
  operational_impact TEXT,
  privacy_impact TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (project_id, asset_id) REFERENCES assets(project_id, asset_id) ON DELETE CASCADE,
  UNIQUE (project_id, asset_id, property),
  CHECK (property IN ('Confidentiality', 'Integrity', 'Availability', 'Authenticity'))
);

CREATE TABLE IF NOT EXISTS attack_paths (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  attack_path_id TEXT NOT NULL,
  threat_scenario_id TEXT NOT NULL,
  asset_id TEXT NOT NULL,
  description TEXT,
  elapsed_time INTEGER,
  specialist_expertise INTEGER,
  knowledge_item INTEGER,
  window_opportunity INTEGER,
  equipment INTEGER,
  multi_expert INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  risk_treatment_decision TEXT,
  cybersecurity_goal TEXT,
  cybersecurity_claim TEXT,
  residual_elapsed_time INTEGER,
  residual_specialist_expertise INTEGER,
  residual_knowledge_item INTEGER,
  residual_window_opportunity INTEGER,
  residual_equipment INTEGER,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (project_id, threat_scenario_id) REFERENCES threats(project_id, threat_scenario_id) ON DELETE CASCADE,
  FOREIGN KEY (project_id, asset_id) REFERENCES assets(project_id, asset_id) ON DELETE CASCADE,
  UNIQUE (project_id, attack_path_id),
  CHECK (
    risk_treatment_decision IS NULL OR risk_treatment_decision IN (
      'Reduce',
      'Retain',
      'Avoid',
      'Share'
    )
  ),
  CHECK (multi_expert IS NULL OR multi_expert IN (0, 1))
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  is_admin INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (is_admin IN (0, 1))
);
`;

function openConnection(): Database.Database {
  const database = new Database(path.join(process.cwd(), "tara.db"));
  database.pragma("foreign_keys = ON");
  return database;
}

/**
 * Opens (once) a SQLite connection to {@code tara.db} under {@code process.cwd()}
 * and ensures the schema exists.
 */
export function getDb(): Database.Database {
  if (!dbInstance) {
    initDb();
  }
  return dbInstance!;
}

/**
 * Runs {@code CREATE TABLE IF NOT EXISTS} for all entities from the technical reference.
 * Idempotent; safe to call after {@link getDb}.
 */
export function initDb(): void {
  if (!dbInstance) {
    dbInstance = openConnection();
  }
  dbInstance.exec(SCHEMA_SQL);
}
