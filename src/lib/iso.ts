/** ISO 10816-1 (superseded by ISO 20816-1) — class I (small machines) velocity RMS zone limits, mm/s. */
export const ISO_I = { AB: 0.71, BC: 1.8, CD: 4.5 } as const;

export type Zone = "A" | "B" | "C" | "D";
export function zoneOf(v: number): Zone {
  if (v < ISO_I.AB) return "A";
  if (v < ISO_I.BC) return "B";
  if (v < ISO_I.CD) return "C";
  return "D";
}
export const ZONE_COLOR: Record<Zone, string> = { A: "#22C55E", B: "#84CC16", C: "#F59E0B", D: "#EF4444" };
export const ZONE_LABEL: Record<Zone, string> = {
  A: "Zone A · newly commissioned",
  B: "Zone B · unrestricted operation",
  C: "Zone C · restricted operation",
  D: "Zone D · damage possible",
};

export type Status = "ok" | "warn" | "crit";
export const STATUS_LABEL: Record<Status, string> = { ok: "Healthy", warn: "Watch", crit: "Critical" };
