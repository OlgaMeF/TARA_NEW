import * as XLSX from "xlsx";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";

import { authOptions } from "@/lib/auth";
import { getProjectName, safeFileSegment } from "@/lib/export-filename";
import { getTaraReportData } from "@/lib/taraReportData";

export const dynamic = "force-dynamic";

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
      { error: "Query-Parameter project_id ist Pflicht." },
      { status: 400 },
    );
  }

  let rows;
  try {
    rows = getTaraReportData(projectId);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unbekannter Fehler";
    if (msg.includes("nicht gefunden")) {
      return NextResponse.json({ error: msg }, { status: 404 });
    }
    throw e;
  }

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "TARA_Traceability");

  const buf = XLSX.write(wb, {
    type: "buffer",
    bookType: "xlsx",
  }) as Buffer;

  const base = safeFileSegment(getProjectName(projectId));
  const filename = `TARA_Report_${base}.xlsx`;

  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
    },
  });
}
