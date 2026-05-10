import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";

import { authOptions } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { ProjectRow } from "@/lib/project-types";

export const dynamic = "force-dynamic";

function optionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim();
  return t === "" ? null : t;
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Nicht autorisiert." }, { status: 401 });
  }

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, name, description, created_at, item_boundary_description, operational_environment_assumptions
       FROM projects
       ORDER BY datetime(created_at) DESC`,
    )
    .all() as ProjectRow[];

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
  const name =
    typeof raw.name === "string" ? raw.name.trim() : "";

  if (!name) {
    return NextResponse.json(
      { error: "Der Projektname ist Pflicht." },
      { status: 400 },
    );
  }

  const description = optionalText(raw.description);
  const item_boundary_description = optionalText(raw.item_boundary_description);
  const operational_environment_assumptions = optionalText(
    raw.operational_environment_assumptions,
  );

  const db = getDb();
  const result = db
    .prepare(
      `INSERT INTO projects (
        name,
        description,
        item_boundary_description,
        operational_environment_assumptions
      ) VALUES (?, ?, ?, ?)`,
    )
    .run(
      name,
      description,
      item_boundary_description,
      operational_environment_assumptions,
    );

  const id =
    typeof result.lastInsertRowid === "bigint"
      ? Number(result.lastInsertRowid)
      : result.lastInsertRowid;

  const project = db
    .prepare(
      `SELECT id, name, description, created_at, item_boundary_description, operational_environment_assumptions
       FROM projects WHERE id = ?`,
    )
    .get(id) as ProjectRow;

  return NextResponse.json(project, { status: 201 });
}
