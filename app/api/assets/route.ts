import Database from "better-sqlite3";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";

import { authOptions } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { AssetRow } from "@/lib/asset-types";

export const dynamic = "force-dynamic";

function optionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim();
  return t === "" ? null : t;
}

function parseCyS(value: unknown): "yes" | "no" | null {
  if (value === true) return "yes";
  if (value === false) return "no";
  if (typeof value !== "string") return null;
  const s = value.trim().toLowerCase();
  if (s === "yes" || s === "ja" || s === "y") return "yes";
  if (s === "no" || s === "nein" || s === "n") return "no";
  return null;
}

function justificationFor(
  relevance: "yes" | "no",
  text: unknown,
  label: string,
): { ok: true; value: string | null } | { ok: false; error: string } {
  if (relevance === "yes") {
    return { ok: true, value: null };
  }
  if (typeof text !== "string" || text.trim() === "") {
    return {
      ok: false,
      error: `Begründung für „${label}“ ist Pflicht, wenn CyS = Nein.`,
    };
  }
  return { ok: true, value: text.trim() };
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
      `SELECT id, project_id, asset_id, asset_name, created_at,
              allocation_to_module, description_of_interaction,
              damage_description, damage_scenario, justification,
              confidentiality_justification, integrity_justification,
              availability_justification, authenticity_justification
       FROM assets WHERE project_id = ?
       ORDER BY datetime(created_at) DESC`,
    )
    .all(projectId) as AssetRow[];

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
  const asset_name =
    typeof raw.asset_name === "string" ? raw.asset_name.trim() : "";

  if (!asset_id || !asset_name) {
    return NextResponse.json(
      { error: "asset_id und asset_name sind Pflichtfelder." },
      { status: 400 },
    );
  }

  const cConf = parseCyS(raw.cybersecurity_relevant_confidentiality);
  const cInteg = parseCyS(raw.cybersecurity_relevant_integrity);
  const cAvail = parseCyS(raw.cybersecurity_relevant_availability);
  const cAuth = parseCyS(raw.cybersecurity_relevant_authenticity);

  if (!cConf || !cInteg || !cAvail || !cAuth) {
    return NextResponse.json(
      {
        error:
          "Cybersecurity-Relevanz (CyS) muss für alle vier Eigenschaften als „yes“ oder „no“ gesetzt sein.",
      },
      { status: 400 },
    );
  }

  const jConf = justificationFor(
    cConf,
    raw.confidentiality_justification,
    "Confidentiality",
  );
  if (!jConf.ok) {
    return NextResponse.json({ error: jConf.error }, { status: 400 });
  }
  const jInteg = justificationFor(
    cInteg,
    raw.integrity_justification,
    "Integrity",
  );
  if (!jInteg.ok) {
    return NextResponse.json({ error: jInteg.error }, { status: 400 });
  }
  const jAvail = justificationFor(
    cAvail,
    raw.availability_justification,
    "Availability",
  );
  if (!jAvail.ok) {
    return NextResponse.json({ error: jAvail.error }, { status: 400 });
  }
  const jAuth = justificationFor(
    cAuth,
    raw.authenticity_justification,
    "Authenticity",
  );
  if (!jAuth.ok) {
    return NextResponse.json({ error: jAuth.error }, { status: 400 });
  }

  const allocation_to_module = optionalText(raw.allocation_to_module);
  const description_of_interaction = optionalText(raw.description_of_interaction);
  const damage_description = optionalText(raw.damage_description);
  const damage_scenario = optionalText(raw.damage_scenario);
  const justification = optionalText(raw.justification);

  const db = getDb();
  const projectExists = db
    .prepare(`SELECT 1 FROM projects WHERE id = ?`)
    .get(projectId) as { 1: number } | undefined;
  if (!projectExists) {
    return NextResponse.json({ error: "Projekt nicht gefunden." }, { status: 404 });
  }

  try {
    const result = db
      .prepare(
        `INSERT INTO assets (
          project_id, asset_id, asset_name,
          allocation_to_module, description_of_interaction,
          damage_description, damage_scenario, justification,
          confidentiality_justification, integrity_justification,
          availability_justification, authenticity_justification
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        projectId,
        asset_id,
        asset_name,
        allocation_to_module,
        description_of_interaction,
        damage_description,
        damage_scenario,
        justification,
        jConf.value,
        jInteg.value,
        jAvail.value,
        jAuth.value,
      );

    const id =
      typeof result.lastInsertRowid === "bigint"
        ? Number(result.lastInsertRowid)
        : result.lastInsertRowid;

    const row = db
      .prepare(
        `SELECT id, project_id, asset_id, asset_name, created_at,
                allocation_to_module, description_of_interaction,
                damage_description, damage_scenario, justification,
                confidentiality_justification, integrity_justification,
                availability_justification, authenticity_justification
         FROM assets WHERE id = ?`,
      )
      .get(id) as AssetRow;

    return NextResponse.json(row, { status: 201 });
  } catch (e) {
    if (e instanceof Database.SqliteError && e.code === "SQLITE_CONSTRAINT_UNIQUE") {
      return NextResponse.json(
        { error: "Diese Asset-ID ist im Projekt bereits vergeben." },
        { status: 409 },
      );
    }
    throw e;
  }
}
