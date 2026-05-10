/** ISO 21434 Annex G – Attack Feasibility: Summe von 5 Parametern (je Stufe 0–5 → max. 25). */

export const FEASIBILITY_PARAM_MIN = 0;
export const FEASIBILITY_PARAM_MAX = 5;

export const FEASIBILITY_PARAM_KEYS = [
  "elapsed_time",
  "specialist_expertise",
  "knowledge_item",
  "window_opportunity",
  "equipment",
] as const;

export type FeasibilityParamKey = (typeof FEASIBILITY_PARAM_KEYS)[number];

export type FeasibilityParams = Partial<
  Record<FeasibilityParamKey, number | null | undefined>
>;

export type AttackFeasibilityRating =
  | "Very Low"
  | "Low"
  | "Medium"
  | "High";

/**
 * Einzelnen Parameter auf erlaubte ISO-Stufe (0–5) begrenzen.
 */
export function clampFeasibilityParam(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return FEASIBILITY_PARAM_MIN;
  const rounded = Math.round(n);
  return Math.max(
    FEASIBILITY_PARAM_MIN,
    Math.min(FEASIBILITY_PARAM_MAX, rounded),
  );
}

/**
 * Summe der fünf Feasibility-Parameter. Fehlende Werte zählen als 0.
 */
export function calculateFeasibilityScore(params: FeasibilityParams): number {
  let sum = 0;
  for (const key of FEASIBILITY_PARAM_KEYS) {
    const raw = params[key];
    if (raw == null) continue;
    const n = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(n)) continue;
    sum += clampFeasibilityParam(n);
  }
  return sum;
}

/**
 * Ableitung des Attack-Feasibility-Ratings aus dem Score (0–25).
 * Höherer Score → geringere Machbarkeit des Angriffs (Very Low feasibility).
 */
export function getFeasibilityRating(score: number): AttackFeasibilityRating {
  const s = Math.max(0, Math.min(25, score));
  if (s >= 15) return "Very Low";
  if (s >= 10) return "Low";
  if (s >= 4) return "Medium";
  return "High";
}

/** SFOP-Spalten einer Zeile `asset_property_impacts` (Referenz §4.4). */
export type SfopImpactColumns = {
  safety_impact: string | null;
  financial_impact: string | null;
  operational_impact: string | null;
  privacy_impact: string | null;
};

/** Numerischer Index S0–S3 → 0–3. */
export type MaxImpactLevel = 0 | 1 | 2 | 3;

export function parseSfopLevel(label: string | null | undefined): number {
  if (label == null || typeof label !== "string") return 0;
  const m = /^S([0-3])$/i.exec(label.trim());
  return m ? Number.parseInt(m[1], 10) : 0;
}

/**
 * Höchster SFOP-Wert (S0–S3) innerhalb einer Impact-Zeile.
 */
export function calculateMaxImpact(row: SfopImpactColumns): MaxImpactLevel {
  const v = Math.max(
    parseSfopLevel(row.safety_impact),
    parseSfopLevel(row.financial_impact),
    parseSfopLevel(row.operational_impact),
    parseSfopLevel(row.privacy_impact),
  );
  return Math.min(3, Math.max(0, v)) as MaxImpactLevel;
}

export function formatImpactLevel(level: MaxImpactLevel): string {
  return `S${level}`;
}

/** Spalten-Reihenfolge der Matrix (Machbarkeit steigt nach rechts). */
export const FEASIBILITY_MATRIX_AXIS: readonly AttackFeasibilityRating[] = [
  "Very Low",
  "Low",
  "Medium",
  "High",
] as const;

/**
 * Risk Value (1–5) aus maximaler Auswirkung (S0–S3) und Feasibility-Rating.
 * Höhere Machbarkeit + höherer Impact → höherer Risk Value.
 */
const RISK_VALUE_GRID: readonly (readonly number[])[] = [
  [1, 1, 1, 1],
  [1, 2, 2, 3],
  [2, 3, 4, 4],
  [2, 3, 4, 5],
];

export function getRiskValue(
  impactLevel: MaxImpactLevel,
  feasibilityRating: AttackFeasibilityRating,
): number {
  const col = FEASIBILITY_MATRIX_AXIS.indexOf(feasibilityRating);
  const safeCol = col >= 0 ? col : FEASIBILITY_MATRIX_AXIS.length - 1;
  const row = Math.min(3, Math.max(0, impactLevel));
  return RISK_VALUE_GRID[row][safeCol];
}

export type CalLevel = "CAL1" | "CAL2" | "CAL3" | "CAL4";

/** Ableitung CAL aus Risk Value (1–5): 1→CAL1, 5→CAL4. */
export function getCAL(riskValue: number): CalLevel {
  const v = Math.round(Math.max(1, Math.min(5, riskValue)));
  if (v <= 1) return "CAL1";
  if (v === 2) return "CAL2";
  if (v === 3) return "CAL3";
  if (v === 4) return "CAL3";
  return "CAL4";
}
