import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";

import { authOptions } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { ProjectRow } from "@/lib/project-types";

export const dynamic = "force-dynamic";

export async function GET(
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
    return NextResponse.json({ error: "Ungültige Projekt-ID." }, { status: 400 });
  }

  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, name, description, created_at, item_boundary_description, operational_environment_assumptions
       FROM projects WHERE id = ?`,
    )
    .get(id) as ProjectRow | undefined;

  if (!row) {
    return NextResponse.json({ error: "Projekt nicht gefunden." }, { status: 404 });
  }

  return NextResponse.json(row);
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
    return NextResponse.json({ error: "Ungültige Projekt-ID." }, { status: 400 });
  }

  const db = getDb();
  const result = db.prepare(`DELETE FROM projects WHERE id = ?`).run(id);

  if (result.changes === 0) {
    return NextResponse.json({ error: "Projekt nicht gefunden." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
