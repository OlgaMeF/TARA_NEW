import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import pdfMake from "pdfmake";

import { authOptions } from "@/lib/auth";
import { getProjectName, safeFileSegment } from "@/lib/export-filename";
import { getTaraReportData } from "@/lib/taraReportData";

export const dynamic = "force-dynamic";

pdfMake.setFonts({
  Helvetica: {
    normal: "Helvetica",
    bold: "Helvetica-Bold",
    italics: "Helvetica-Oblique",
    bolditalics: "Helvetica-BoldOblique",
  },
});

function cell(s: string | number): { text: string } {
  return { text: String(s ?? "") };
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

  const projectName = getProjectName(projectId);

  const traceHeader = [
    "Asset ID",
    "Asset",
    "Threat",
    "STRIDE",
    "Attack Path",
    "Feas.",
    "Risk",
    "CAL",
    "Treatment",
    "Goal / Claim",
  ];

  const traceBody: { text: string }[][] = [
    traceHeader.map((h) => cell(h)),
    ...rows.map((r) => [
      cell(r.asset_id),
      cell(r.asset_name),
      cell(r.threat_scenario_id),
      cell(r.stride_type),
      cell(r.attack_path_id),
      cell(r.feasibility_rating),
      cell(r.risk_value),
      cell(r.cal),
      cell(r.risk_treatment_decision),
      cell(
        r.cybersecurity_goal
          ? `Goal: ${r.cybersecurity_goal}`
          : r.cybersecurity_claim
            ? `Claim: ${r.cybersecurity_claim}`
            : "",
      ),
    ]),
  ];

  const goals = rows.filter(
    (r) => r.risk_treatment_decision === "Reduce" && r.cybersecurity_goal,
  );
  const goalsHeader = ["Asset ID", "Attack Path ID", "Cybersecurity Goal"];
  const goalsBody: { text: string }[][] = [
    goalsHeader.map((h) => cell(h)),
    ...goals.map((r) => [
      cell(r.asset_id),
      cell(r.attack_path_id),
      cell(r.cybersecurity_goal),
    ]),
  ];

  const claims = rows.filter(
    (r) => r.risk_treatment_decision === "Retain" && r.cybersecurity_claim,
  );
  const claimsHeader = ["Asset ID", "Attack Path ID", "Cybersecurity Claim"];
  const claimsBody: { text: string }[][] = [
    claimsHeader.map((h) => cell(h)),
    ...claims.map((r) => [
      cell(r.asset_id),
      cell(r.attack_path_id),
      cell(r.cybersecurity_claim),
    ]),
  ];

  const docDefinition: Record<string, unknown> = {
    defaultStyle: { font: "Helvetica", fontSize: 8 },
    content: [
      {
        text: "TARA Audit Report (ISO/SAE 21434 – Clause 15)",
        style: "title",
      },
      {
        text: `Projekt: ${projectName} (ID ${projectId})`,
        margin: [0, 6, 0, 12],
      },
      { text: "1. Traceability Matrix", style: "h2", margin: [0, 0, 0, 6] },
      {
        table: {
          headerRows: 1,
          widths: [45, 55, 45, 42, 45, 38, 22, 28, 42, "*"],
          body: traceBody,
        },
        layout: {
          fillColor: (rowIndex: number) =>
            rowIndex === 0 ? "#eeeeee" : undefined,
        },
      },
      { text: "", margin: [0, 16, 0, 0] },
      {
        text: "2. Cybersecurity Goals (Treatment = Reduce)",
        style: "h2",
        margin: [0, 0, 0, 6],
      },
      goals.length === 0
        ? { text: "Keine Goals erfasst.", italics: true }
        : {
            table: {
              headerRows: 1,
              widths: [55, 55, "*"],
              body: goalsBody,
            },
            layout: {
              fillColor: (rowIndex: number) =>
                rowIndex === 0 ? "#eeeeee" : undefined,
            },
          },
      { text: "", margin: [0, 16, 0, 0] },
      {
        text: "3. Cybersecurity Claims (Treatment = Retain)",
        style: "h2",
        margin: [0, 0, 0, 6],
      },
      claims.length === 0
        ? { text: "Keine Claims erfasst.", italics: true }
        : {
            table: {
              headerRows: 1,
              widths: [55, 55, "*"],
              body: claimsBody,
            },
            layout: {
              fillColor: (rowIndex: number) =>
                rowIndex === 0 ? "#eeeeee" : undefined,
            },
          },
    ],
    styles: {
      title: { fontSize: 14, bold: true },
      h2: { fontSize: 11, bold: true },
    },
  };

  const pdfDoc = pdfMake.createPdf(docDefinition);
  const buffer = await pdfDoc.getBuffer();

  const base = safeFileSegment(projectName);
  const filename = `TARA_Report_${base}.pdf`;

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
    },
  });
}
