import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";

import { authOptions } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { AssetPropertyImpactRow } from "@/lib/asset-property-impact-types";

export const dynamic = "force-dynamic";

const PROPERTIES = new Set([
  "Confidentiality",
  "Integrity",
  "Availability",
  "Authenticity",
]);

const SFOP_LEVELS = new Set(["S0", "S1", "S2", "S3"]);

function optionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim();
  return t === "" ? null : t;
}

function parseSfop(value: unknown, label: string): { ok: true; v: string } | { ok: false; error: string } {
  if (typeof value !== "string") {
    return { ok: false, error: `${label} ist Pflicht (S0–S3).` };
  }
  const v = value.trim().toUpperCase();
  if (!SFOP_LEVELS.has(v)) {
    return { ok: false, error: `${label}: ungültiger Wert (erwartet S0–S3).` };
  }
  return { ok: true, v };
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

  const assetFilter = searchParams.get("asset_id");
  const asset_id =
    typeof assetFilter === "string" && assetFilter.trim() !== ""
      ? assetFilter.trim()
      : null;

  const db = getDb();
  const projectExists = db
    .prepare(`SELECT 1 FROM projects WHERE id = ?`)
    .get(projectId) as { 1: number } | undefined;
  if (!projectExists) {
    return NextResponse.json({ error: "Projekt nicht gefunden." }, { status: 404 });
  }

  let rows: AssetPropertyImpactRow[];
  if (asset_id) {
    rows = db
      .prepare(
        `SELECT id, project_id, asset_id, property, damage_scenario,
                safety_impact, financial_impact, operational_impact, privacy_impact, created_at
         FROM asset_property_impacts
         WHERE project_id = ? AND asset_id = ?
         ORDER BY property ASC`,
      )
      .all(projectId, asset_id) as AssetPropertyImpactRow[];
  } else {
    rows = db
      .prepare(
        `SELECT id, project_id, asset_id, property, damage_scenario,
                safety_impact, financial_impact, operational_impact, privacy_impact, created_at
         FROM asset_property_impacts
         WHERE project_id = ?
         ORDER BY asset_id ASC, property ASC`,
      )
      .all(projectId) as AssetPropertyImpactRow[];
  }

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

  const asset_id =
    typeof raw.asset_id === "string" ? raw.asset_id.trim() : "";
  const property =
    typeof raw.property === "string" ? raw.property.trim() : "";

  if (!asset_id || !property) {
    return NextResponse.json(
      { error: "asset_id und property sind Pflichtfelder." },
      { status: 400 },
    );
  }

  if (!PROPERTIES.has(property)) {
    return NextResponse.json(
      {
        error:
          "property muss Confidentiality, Integrity, Availability oder Authenticity sein.",
      },
      { status: 400 },
    );
  }

  const rs = parseSfop(raw.safety_impact, "Safety Impact");
  if (!rs.ok) {
    return NextResponse.json({ error: rs.error }, { status: 400 });
  }
  const rf = parseSfop(raw.financial_impact, "Financial Impact");
  if (!rf.ok) {
    return NextResponse.json({ error: rf.error }, { status: 400 });
  }
  const ro = parseSfop(raw.operational_impact, "Operational Impact");
  if (!ro.ok) {
    return NextResponse.json({ error: ro.error }, { status: 400 });
  }
  const rp = parseSfop(raw.privacy_impact, "Privacy Impact");
  if (!rp.ok) {
    return NextResponse.json({ error: rp.error }, { status: 400 });
  }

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

  db.prepare(
    `INSERT INTO asset_property_impacts (
       project_id, asset_id, property, damage_scenario,
       safety_impact, financial_impact, operational_impact, privacy_impact
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(project_id, asset_id, property) DO UPDATE SET
       damage_scenario = excluded.damage_scenario,
       safety_impact = excluded.safety_impact,
       financial_impact = excluded.financial_impact,
       operational_impact = excluded.operational_impact,
       privacy_impact = excluded.privacy_impact`,
  ).run(
    projectId,
    asset_id,
    property,
    damage_scenario,
    rs.v,
    rf.v,
    ro.v,
    rp.v,
  );

  const row = db
    .prepare(
      `SELECT id, project_id, asset_id, property, damage_scenario,
              safety_impact, financial_impact, operational_impact, privacy_impact, created_at
       FROM asset_property_impacts
       WHERE project_id = ? AND asset_id = ? AND property = ?`,
    )
    .get(projectId, asset_id, property) as AssetPropertyImpactRow;

  return NextResponse.json(row, { status: 201 });
}
