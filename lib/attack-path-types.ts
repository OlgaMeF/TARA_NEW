import type {
  AttackFeasibilityRating,
  CalLevel,
  MaxImpactLevel,
} from "./risk";

/** Vollständige Zeile `attack_paths` (Referenz §4.5). */
export type AttackPathRow = {
  id: number;
  project_id: number;
  attack_path_id: string;
  threat_scenario_id: string;
  asset_id: string;
  description: string | null;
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
};

/** API: Feasibility-Kennzahlen aus den 5 Annex-G-Parametern. */
export type AttackPathWithFeasibility = AttackPathRow & {
  feasibility_score: number;
  feasibility_rating: AttackFeasibilityRating;
};

/** API: inkl. Impact/Matrix/CAL (Schritt 5). */
export type AttackPathWithRiskAssessment = AttackPathWithFeasibility & {
  max_impact_level: MaxImpactLevel;
  risk_value: number;
  cal: CalLevel;
};
