import type Database from "better-sqlite3";

import type {
  AttackPathRow,
  AttackPathWithRiskAssessment,
} from "@/lib/attack-path-types";
import {
  calculateFeasibilityScore,
  calculateMaxImpact,
  getCAL,
  getFeasibilityRating,
  getRiskValue,
  type MaxImpactLevel,
  type SfopImpactColumns,
} from "@/lib/risk";

type ImpactDbRow = SfopImpactColumns & { asset_id: string };

export function buildAssetMaxImpactMap(
  db: Database.Database,
  projectId: number,
): Map<string, MaxImpactLevel> {
  const rows = db
    .prepare(
      `SELECT asset_id, safety_impact, financial_impact, operational_impact, privacy_impact
       FROM asset_property_impacts WHERE project_id = ?`,
    )
    .all(projectId) as ImpactDbRow[];

  const map = new Map<string, MaxImpactLevel>();
  for (const r of rows) {
    const level = calculateMaxImpact(r);
    const prev = map.get(r.asset_id) ?? 0;
    map.set(r.asset_id, Math.max(prev, level) as MaxImpactLevel);
  }
  return map;
}

export function enrichAttackPathRow(
  row: AttackPathRow,
  assetImpactMap: Map<string, MaxImpactLevel>,
): AttackPathWithRiskAssessment {
  const feasibility_score = calculateFeasibilityScore({
    elapsed_time: row.elapsed_time,
    specialist_expertise: row.specialist_expertise,
    knowledge_item: row.knowledge_item,
    window_opportunity: row.window_opportunity,
    equipment: row.equipment,
  });
  const feasibility_rating = getFeasibilityRating(feasibility_score);
  const max_impact_level =
    assetImpactMap.get(row.asset_id) ?? (0 as MaxImpactLevel);
  const risk_value = getRiskValue(max_impact_level, feasibility_rating);
  const cal = getCAL(risk_value);

  return {
    ...row,
    feasibility_score,
    feasibility_rating,
    max_impact_level,
    risk_value,
    cal,
  };
}
