import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";

import type { AttackPathRow } from "@/lib/attack-path-types";
import {
  buildAssetMaxImpactMap,
  enrichAttackPathRow,
} from "@/lib/attack-path-risk";
import { authOptions } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

const ATTACK_PATH_SELECT = `
SELECT id, project_id, attack_path_id, threat_scenario_id, asset_id, description,
       elapsed_time, specialist_expertise, knowledge_item, window_opportunity, equipment,
       multi_expert, created_at,
       risk_treatment_decision, cybersecurity_goal, cybersecurity_claim,
       residual_elapsed_time, residual_specialist_expertise, residual_knowledge_item,
       residual_window_opportunity, residual_equipment
FROM attack_paths`;

const TREATMENTS = new Set(["Reduce", "Retain", "Avoid", "Share"]);

function optionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim();
  return t === "" ? null : t;
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Nicht autorisiert." }, { status: 401 });
  }

  const { id: idParam } = await context.params;
  const id = Number.parseInt(idParam, 10);
  if (!Number.isFinite(id) || id < 1) {
    return NextResponse.json({ error: "Ungültige Attack-Path-ID." }, { status: 400 });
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
  const decisionRaw =
    typeof raw.risk_treatment_decision === "string"
      ? raw.risk_treatment_decision.trim()
      : "";

  if (!decisionRaw || !TREATMENTS.has(decisionRaw)) {
    return NextResponse.json(
      {
        error:
          "risk_treatment_decision muss Reduce, Retain, Avoid oder Share sein.",
      },
      { status: 400 },
    );
  }

  const goalIn = optionalText(raw.cybersecurity_goal);
  const claimIn = optionalText(raw.cybersecurity_claim);

  if (decisionRaw === "Reduce" && !goalIn) {
    return NextResponse.json(
      { error: "Bei Reduce ist cybersecurity_goal Pflicht." },
      { status: 400 },
    );
  }

  if (decisionRaw === "Retain" && !claimIn) {
    return NextResponse.json(
      { error: "Bei Retain ist cybersecurity_claim Pflicht." },
      { status: 400 },
    );
  }

  const cybersecurity_goal = decisionRaw === "Reduce" ? goalIn : null;
  const cybersecurity_claim = decisionRaw === "Retain" ? claimIn : null;

  const db = getDb();

  const existing = db
    .prepare(`${ATTACK_PATH_SELECT} WHERE id = ?`)
    .get(id) as AttackPathRow | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Angriffspfad nicht gefunden." }, { status: 404 });
  }

  const result = db
    .prepare(
      `UPDATE attack_paths SET
        risk_treatment_decision = ?,
        cybersecurity_goal = ?,
        cybersecurity_claim = ?,
        residual_elapsed_time = NULL,
        residual_specialist_expertise = NULL,
        residual_knowledge_item = NULL,
        residual_window_opportunity = NULL,
        residual_equipment = NULL
      WHERE id = ?`,
    )
    .run(
      decisionRaw,
      cybersecurity_goal,
      cybersecurity_claim,
      id,
    );

  if (result.changes === 0) {
    return NextResponse.json({ error: "Angriffspfad nicht gefunden." }, { status: 404 });
  }

  const row = db
    .prepare(`${ATTACK_PATH_SELECT} WHERE id = ?`)
    .get(id) as AttackPathRow;

  const assetImpactMap = buildAssetMaxImpactMap(db, row.project_id);

  return NextResponse.json(enrichAttackPathRow(row, assetImpactMap));
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Nicht autorisiert." }, { status: 401 });
  }

  const { id: idParam } = await context.params;
  const id = Number.parseInt(idParam, 10);
  if (!Number.isFinite(id) || id < 1) {
    return NextResponse.json({ error: "Ungültige Attack-Path-ID." }, { status: 400 });
  }

  const db = getDb();
  const result = db.prepare(`DELETE FROM attack_paths WHERE id = ?`).run(id);

  if (result.changes === 0) {
    return NextResponse.json({ error: "Angriffspfad nicht gefunden." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
