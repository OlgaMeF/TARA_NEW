import Database from "better-sqlite3";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";

import type { AttackPathRow } from "@/lib/attack-path-types";
import {
  buildAssetMaxImpactMap,
  enrichAttackPathRow,
} from "@/lib/attack-path-risk";
import { authOptions } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { clampFeasibilityParam } from "@/lib/risk";

export const dynamic = "force-dynamic";

const ATTACK_PATH_SELECT = `
SELECT id, project_id, attack_path_id, threat_scenario_id, asset_id, description,
       elapsed_time, specialist_expertise, knowledge_item, window_opportunity, equipment,
       multi_expert, created_at,
       risk_treatment_decision, cybersecurity_goal, cybersecurity_claim,
       residual_elapsed_time, residual_specialist_expertise, residual_knowledge_item,
       residual_window_opportunity, residual_equipment
FROM attack_paths`;

function optionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim();
  return t === "" ? null : t;
}

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Nicht autorisiert." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const rawPid = searchParams.get("project_id");
  const projectId = rawPid ? Number.parseInt(rawPid, 10) : NaN;
  if (!Number.isFinite(projectId) || projectId < 1) {
    return NextResponse.json(
      { error: "Query-Parameter project_id ist Pflicht (positive Zahl)." },
      { status: 400 },
    );
  }

  const db = getDb();
  const projectExists = db
    .prepare(`SELECT 1 FROM projects WHERE id = ?`)
    .get(projectId) as { 1: number } | undefined;
  if (!projectExists) {
    return NextResponse.json({ error: "Projekt nicht gefunden." }, { status: 404 });
  }

  const assetImpactMap = buildAssetMaxImpactMap(db, projectId);

  const rows = db
    .prepare(`${ATTACK_PATH_SELECT} WHERE project_id = ? ORDER BY datetime(created_at) DESC`)
    .all(projectId) as AttackPathRow[];

  return NextResponse.json(
    rows.map((row) => enrichAttackPathRow(row, assetImpactMap)),
  );
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Nicht autorisiert." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Ungültiger JSON-Body." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Ungültiger Body." }, { status: 400 });
  }

  const raw = body as Record<string, unknown>;
  const projectId =
    typeof raw.project_id === "number"
      ? raw.project_id
      : Number.parseInt(String(raw.project_id ?? ""), 10);

  if (!Number.isFinite(projectId) || projectId < 1) {
    return NextResponse.json({ error: "project_id ist ungültig." }, { status: 400 });
  }

  const attack_path_id =
    typeof raw.attack_path_id === "string" ? raw.attack_path_id.trim() : "";
  const threat_scenario_id =
    typeof raw.threat_scenario_id === "string"
      ? raw.threat_scenario_id.trim()
      : "";
  const asset_id =
    typeof raw.asset_id === "string" ? raw.asset_id.trim() : "";

  if (!attack_path_id || !threat_scenario_id || !asset_id) {
    return NextResponse.json(
      {
        error:
          "attack_path_id, threat_scenario_id und asset_id sind Pflichtfelder.",
      },
      { status: 400 },
    );
  }

  const description = optionalText(raw.description);

  const elapsed_time = clampFeasibilityParam(raw.elapsed_time);
  const specialist_expertise = clampFeasibilityParam(raw.specialist_expertise);
  const knowledge_item = clampFeasibilityParam(raw.knowledge_item);
  const window_opportunity = clampFeasibilityParam(raw.window_opportunity);
  const equipment = clampFeasibilityParam(raw.equipment);

  const multi_expert =
    raw.multi_expert === 1 ||
    raw.multi_expert === true ||
    raw.multi_expert === "1"
      ? 1
      : 0;

  const db = getDb();

  const projectExists = db
    .prepare(`SELECT 1 FROM projects WHERE id = ?`)
    .get(projectId) as { 1: number } | undefined;
  if (!projectExists) {
    return NextResponse.json({ error: "Projekt nicht gefunden." }, { status: 404 });
  }

  const threatOk = db
    .prepare(
      `SELECT 1 FROM threats WHERE project_id = ? AND threat_scenario_id = ? AND asset_id = ?`,
    )
    .get(projectId, threat_scenario_id, asset_id) as { 1: number } | undefined;

  if (!threatOk) {
    return NextResponse.json(
      {
        error:
          "Threat nicht gefunden oder passt nicht zu Projekt/Asset.",
      },
      { status: 400 },
    );
  }

  try {
    const result = db
      .prepare(
        `INSERT INTO attack_paths (
          project_id, attack_path_id, threat_scenario_id, asset_id, description,
          elapsed_time, specialist_expertise, knowledge_item, window_opportunity, equipment,
          multi_expert
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        projectId,
        attack_path_id,
        threat_scenario_id,
        asset_id,
        description,
        elapsed_time,
        specialist_expertise,
        knowledge_item,
        window_opportunity,
        equipment,
        multi_expert,
      );

    const id =
      typeof result.lastInsertRowid === "bigint"
        ? Number(result.lastInsertRowid)
        : result.lastInsertRowid;

    const row = db
      .prepare(`${ATTACK_PATH_SELECT} WHERE id = ?`)
      .get(id) as AttackPathRow;

    const assetImpactMap = buildAssetMaxImpactMap(db, projectId);

    return NextResponse.json(
      enrichAttackPathRow(row, assetImpactMap),
      { status: 201 },
    );
  } catch (e) {
    if (e instanceof Database.SqliteError && e.code === "SQLITE_CONSTRAINT_UNIQUE") {
      return NextResponse.json(
        { error: "Diese Attack-Path-ID ist im Projekt bereits vergeben." },
        { status: 409 },
      );
    }
    throw e;
  }
}
