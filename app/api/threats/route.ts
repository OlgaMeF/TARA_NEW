import Database from "better-sqlite3";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";

import { authOptions } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isStrideType } from "@/lib/stride";
import type { ThreatRow } from "@/lib/threat-types";

export const dynamic = "force-dynamic";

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

  const rows = db
    .prepare(
      `SELECT id, project_id, threat_scenario_id, asset_id, stride_type, damage_scenario, created_at
       FROM threats WHERE project_id = ?
       ORDER BY datetime(created_at) DESC`,
    )
    .all(projectId) as ThreatRow[];

  return NextResponse.json(rows);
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

  const threat_scenario_id =
    typeof raw.threat_scenario_id === "string"
      ? raw.threat_scenario_id.trim()
      : "";
  const asset_id =
    typeof raw.asset_id === "string" ? raw.asset_id.trim() : "";
  const strideRaw =
    typeof raw.stride_type === "string" ? raw.stride_type.trim() : "";

  if (!threat_scenario_id || !asset_id || !strideRaw) {
    return NextResponse.json(
      {
        error:
          "threat_scenario_id, asset_id und stride_type sind Pflichtfelder.",
      },
      { status: 400 },
    );
  }

  if (!isStrideType(strideRaw)) {
    return NextResponse.json(
      { error: "stride_type ist kein gültiger STRIDE-Typ." },
      { status: 400 },
    );
  }

  const stride_type = strideRaw;
  const damage_scenario = optionalText(raw.damage_scenario);

  const db = getDb();

  const projectExists = db
    .prepare(`SELECT 1 FROM projects WHERE id = ?`)
    .get(projectId) as { 1: number } | undefined;
  if (!projectExists) {
    return NextResponse.json({ error: "Projekt nicht gefunden." }, { status: 404 });
  }

  const assetOk = db
    .prepare(
      `SELECT 1 FROM assets WHERE project_id = ? AND asset_id = ?`,
    )
    .get(projectId, asset_id) as { 1: number } | undefined;
  if (!assetOk) {
    return NextResponse.json(
      { error: "Asset gehört nicht zu diesem Projekt oder existiert nicht." },
      { status: 400 },
    );
  }

  try {
    const result = db
      .prepare(
        `INSERT INTO threats (project_id, threat_scenario_id, asset_id, stride_type, damage_scenario)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(projectId, threat_scenario_id, asset_id, stride_type, damage_scenario);

    const id =
      typeof result.lastInsertRowid === "bigint"
        ? Number(result.lastInsertRowid)
        : result.lastInsertRowid;

    const row = db
      .prepare(
        `SELECT id, project_id, threat_scenario_id, asset_id, stride_type, damage_scenario, created_at
         FROM threats WHERE id = ?`,
      )
      .get(id) as ThreatRow;

    return NextResponse.json(row, { status: 201 });
  } catch (e) {
    if (e instanceof Database.SqliteError && e.code === "SQLITE_CONSTRAINT_UNIQUE") {
      return NextResponse.json(
        { error: "Diese Threat Scenario ID ist im Projekt bereits vergeben." },
        { status: 409 },
      );
    }
    throw e;
  }
}
