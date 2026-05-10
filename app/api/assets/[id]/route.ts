import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";

import { authOptions } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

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
    return NextResponse.json({ error: "Ungültige Asset-ID." }, { status: 400 });
  }

  const db = getDb();
  const result = db.prepare(`DELETE FROM assets WHERE id = ?`).run(id);

  if (result.changes === 0) {
    return NextResponse.json({ error: "Asset nicht gefunden." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
