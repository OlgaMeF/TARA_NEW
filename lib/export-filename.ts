import { getDb } from "@/lib/db";

/** ASCII-sicherer Dateiname ohne Pfadtrenner. */
export function safeFileSegment(name: string): string {
  const t = name
    .trim()
    .replace(/[/\\?%*:|"<>]/g, "_")
    .replace(/\s+/g, "_")
    .slice(0, 80);
  return t || "TARA_Project";
}

export function getProjectName(projectId: number): string {
  const db = getDb();
  const row = db
    .prepare(`SELECT name FROM projects WHERE id = ?`)
    .get(projectId) as { name: string } | undefined;
  return row?.name ?? "project";
}
