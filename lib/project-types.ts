/** Row shape for `projects` (TARA_Tool_Technische_Referenz.txt §4.1). */
export type ProjectRow = {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
  item_boundary_description: string | null;
  operational_environment_assumptions: string | null;
};
