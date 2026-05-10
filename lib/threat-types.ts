/** Row shape for `threats` (TARA_Tool_Technische_Referenz.txt §4.3). */
export type ThreatRow = {
  id: number;
  project_id: number;
  threat_scenario_id: string;
  asset_id: string;
  stride_type: string;
  damage_scenario: string | null;
  created_at: string;
};
