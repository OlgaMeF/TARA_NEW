/** Row shape for `asset_property_impacts` (Referenz §4.4). */
export type AssetPropertyImpactRow = {
  id: number;
  project_id: number;
  asset_id: string;
  property: string;
  damage_scenario: string | null;
  safety_impact: string | null;
  financial_impact: string | null;
  operational_impact: string | null;
  privacy_impact: string | null;
  created_at: string;
};
