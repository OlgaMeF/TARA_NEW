import { getDb } from "@/lib/db";
import type { AttackPathRow } from "@/lib/attack-path-types";
import { enrichAttackPathRow, buildAssetMaxImpactMap } from "@/lib/attack-path-risk";
import {
  formatImpactLevel,
  parseSfopLevel,
  type SfopImpactColumns,
} from "@/lib/risk";

type ImpactDbRow = SfopImpactColumns & { asset_id: string };

type JoinRow = {
  id: number;
  project_id: number;
  attack_path_id: string;
  threat_scenario_id: string;
  asset_id: string;
  attack_path_description: string | null;
  elapsed_time: number | null;
  specialist_expertise: number | null;
  knowledge_item: number | null;
  window_opportunity: number | null;
  equipment: number | null;
  multi_expert: number | null;
  created_at: string;
  risk_treatment_decision: string | null;
  cybersecurity_goal: string | null;
  cybersecurity_claim: string | null;
  residual_elapsed_time: number | null;
  residual_specialist_expertise: number | null;
  residual_knowledge_item: number | null;
  residual_window_opportunity: number | null;
  residual_equipment: number | null;
  project_name: string;
  asset_name: string;
  allocation_to_module: string | null;
  description_of_interaction: string | null;
  stride_type: string;
  threat_damage_scenario: string | null;
};

/** Flache Traceability-Zeile für Export / Clause 15. */
export type TaraTraceabilityRow = {
  project_name: string;
  asset_id: string;
  asset_name: string;
  allocation_to_module: string;
  description_of_interaction: string;
  threat_scenario_id: string;
  stride_type: string;
  threat_damage_scenario: string;
  sfop_safety_max: string;
  sfop_financial_max: string;
  sfop_operational_max: string;
  sfop_privacy_max: string;
  max_impact_overall: string;
  attack_path_id: string;
  attack_path_description: string;
  elapsed_time: number;
  specialist_expertise: number;
  knowledge_item: number;
  window_opportunity: number;
  equipment: number;
  multi_expert: number;
  feasibility_score: number;
  feasibility_rating: string;
  risk_value: number;
  cal: string;
  risk_treatment_decision: string;
  cybersecurity_goal: string;
  cybersecurity_claim: string;
};

function toAttackPathRow(j: JoinRow): AttackPathRow {
  return {
    id: j.id,
    project_id: j.project_id,
    attack_path_id: j.attack_path_id,
    threat_scenario_id: j.threat_scenario_id,
    asset_id: j.asset_id,
    description: j.attack_path_description,
    elapsed_time: j.elapsed_time,
    specialist_expertise: j.specialist_expertise,
    knowledge_item: j.knowledge_item,
    window_opportunity: j.window_opportunity,
    equipment: j.equipment,
    multi_expert: j.multi_expert,
    created_at: j.created_at,
    risk_treatment_decision: j.risk_treatment_decision,
    cybersecurity_goal: j.cybersecurity_goal,
    cybersecurity_claim: j.cybersecurity_claim,
    residual_elapsed_time: j.residual_elapsed_time,
    residual_specialist_expertise: j.residual_specialist_expertise,
    residual_knowledge_item: j.residual_knowledge_item,
    residual_window_opportunity: j.residual_window_opportunity,
    residual_equipment: j.residual_equipment,
  };
}

function emptyAgg() {
  return { safety: 0, financial: 0, operational: 0, privacy: 0 };
}

type SfopAgg = ReturnType<typeof emptyAgg>;

/** Maximaler SFOP-Index (0–3) pro Dimension je Asset über alle Property-Zeilen. */
function buildSfopAggregateMap(
  rows: ImpactDbRow[],
): Map<string, SfopAgg> {
  const map = new Map<string, SfopAgg>();
  for (const r of rows) {
    const cur = map.get(r.asset_id) ?? emptyAgg();
    cur.safety = Math.max(cur.safety, parseSfopLevel(r.safety_impact));
    cur.financial = Math.max(cur.financial, parseSfopLevel(r.financial_impact));
    cur.operational = Math.max(
      cur.operational,
      parseSfopLevel(r.operational_impact),
    );
    cur.privacy = Math.max(cur.privacy, parseSfopLevel(r.privacy_impact));
    map.set(r.asset_id, cur);
  }
  return map;
}

function fmt(n: number): string {
  return `S${Math.min(3, Math.max(0, n))}`;
}

/**
 * Traceability-Liste: Projekt → Asset → Threat → Attack Path inkl. SFOP-Aggregation und Risk/CAL.
 */
export function getTaraReportData(projectId: number): TaraTraceabilityRow[] {
  const db = getDb();

  const project = db
    .prepare(`SELECT 1 FROM projects WHERE id = ?`)
    .get(projectId) as { 1: number } | undefined;
  if (!project) {
    throw new Error("Projekt nicht gefunden.");
  }

  const impactRows = db
    .prepare(
      `SELECT asset_id, safety_impact, financial_impact, operational_impact, privacy_impact
       FROM asset_property_impacts WHERE project_id = ?`,
    )
    .all(projectId) as ImpactDbRow[];

  const sfopAgg = buildSfopAggregateMap(impactRows);
  const assetImpactMap = buildAssetMaxImpactMap(db, projectId);

  const joinRows = db
    .prepare(
      `SELECT
        apath.id,
        apath.project_id,
        apath.attack_path_id,
        apath.threat_scenario_id,
        apath.asset_id,
        apath.description AS attack_path_description,
        apath.elapsed_time,
        apath.specialist_expertise,
        apath.knowledge_item,
        apath.window_opportunity,
        apath.equipment,
        apath.multi_expert,
        apath.created_at,
        apath.risk_treatment_decision,
        apath.cybersecurity_goal,
        apath.cybersecurity_claim,
        apath.residual_elapsed_time,
        apath.residual_specialist_expertise,
        apath.residual_knowledge_item,
        apath.residual_window_opportunity,
        apath.residual_equipment,
        p.name AS project_name,
        a.asset_name,
        a.allocation_to_module,
        a.description_of_interaction,
        t.stride_type,
        t.damage_scenario AS threat_damage_scenario
      FROM attack_paths apath
      JOIN projects p ON p.id = apath.project_id
      JOIN assets a ON a.project_id = apath.project_id AND a.asset_id = apath.asset_id
      JOIN threats t ON t.project_id = apath.project_id
        AND t.threat_scenario_id = apath.threat_scenario_id
        AND t.asset_id = apath.asset_id
      WHERE apath.project_id = ?
      ORDER BY a.asset_id, t.threat_scenario_id, apath.attack_path_id`,
    )
    .all(projectId) as JoinRow[];

  return joinRows.map((j) => {
    const pathRow = toAttackPathRow(j);
    const enriched = enrichAttackPathRow(pathRow, assetImpactMap);
    const agg = sfopAgg.get(j.asset_id) ?? emptyAgg();

    return {
      project_name: j.project_name,
      asset_id: j.asset_id,
      asset_name: j.asset_name,
      allocation_to_module: j.allocation_to_module ?? "",
      description_of_interaction: j.description_of_interaction ?? "",
      threat_scenario_id: j.threat_scenario_id,
      stride_type: j.stride_type,
      threat_damage_scenario: j.threat_damage_scenario ?? "",
      sfop_safety_max: fmt(agg.safety),
      sfop_financial_max: fmt(agg.financial),
      sfop_operational_max: fmt(agg.operational),
      sfop_privacy_max: fmt(agg.privacy),
      max_impact_overall: formatImpactLevel(enriched.max_impact_level),
      attack_path_id: j.attack_path_id,
      attack_path_description: j.attack_path_description ?? "",
      elapsed_time: j.elapsed_time ?? 0,
      specialist_expertise: j.specialist_expertise ?? 0,
      knowledge_item: j.knowledge_item ?? 0,
      window_opportunity: j.window_opportunity ?? 0,
      equipment: j.equipment ?? 0,
      multi_expert: j.multi_expert ?? 0,
      feasibility_score: enriched.feasibility_score,
      feasibility_rating: enriched.feasibility_rating,
      risk_value: enriched.risk_value,
      cal: enriched.cal,
      risk_treatment_decision: j.risk_treatment_decision ?? "",
      cybersecurity_goal: j.cybersecurity_goal ?? "",
      cybersecurity_claim: j.cybersecurity_claim ?? "",
    };
  });
}
