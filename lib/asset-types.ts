/** Row shape for `assets` (TARA_Tool_Technische_Referenz.txt §4.2). */
export type AssetRow = {
  id: number;
  project_id: number;
  asset_id: string;
  asset_name: string;
  created_at: string;
  allocation_to_module: string | null;
  description_of_interaction: string | null;
  damage_description: string | null;
  damage_scenario: string | null;
  justification: string | null;
  confidentiality_justification: string | null;
  integrity_justification: string | null;
  availability_justification: string | null;
  authenticity_justification: string | null;
};

export type CySValue = "yes" | "no";
