/** STRIDE-Katalog → Security Property (für `asset_property_impacts.property`). */
export const STRIDE_TYPES = [
  "Spoofing",
  "Tampering",
  "Repudiation",
  "Information Disclosure",
  "Denial of Service",
  "Elevation of Privilege",
] as const;

export type StrideType = (typeof STRIDE_TYPES)[number];

export type SecurityProperty =
  | "Confidentiality"
  | "Integrity"
  | "Availability"
  | "Authenticity";

export function strideToProperty(stride: string): SecurityProperty | null {
  const map: Record<string, SecurityProperty> = {
    Spoofing: "Authenticity",
    Tampering: "Integrity",
    Repudiation: "Authenticity",
    "Information Disclosure": "Confidentiality",
    "Denial of Service": "Availability",
    "Elevation of Privilege": "Integrity",
  };
  return map[stride] ?? null;
}

export function isStrideType(value: string): value is StrideType {
  return (STRIDE_TYPES as readonly string[]).includes(value);
}
