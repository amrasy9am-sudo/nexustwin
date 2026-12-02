/**
 * Analytics on features: statistical anomaly model, health index, root-cause signatures.
 * The anomaly model is a per-asset multivariate baseline (robust z-scores) learned from a
 * normal-operation window — the browser-side stand-in for the Isolation Forest in the proposal.
 */
import type { Reading } from "./sim";
import { ISO_I } from "./iso";

export const FEATURE_KEYS = ["vel_x", "vel_y", "vel_z", "amp_1x", "amp_2x", "amp_3x", "kurtosis", "crest", "current", "temp_bearing"] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];

export function featureVector(r: Reading): Record<FeatureKey, number> {
  return {
    vel_x: r.x.velRms, vel_y: r.y.velRms, vel_z: r.z.velRms,
    amp_1x: r.x.a1x, amp_2x: r.x.a2x, amp_3x: r.x.a3x,
    kurtosis: r.x.kurt, crest: r.x.crest, current: r.current, temp_bearing: r.tempBearing,
  };
}

const ABS_FLOOR: Record<FeatureKey, number> = { vel_x: 0.06, vel_y: 0.05, vel_z: 0.05, amp_1x: 0.06, amp_2x: 0.05, amp_3x: 0.05, kurtosis: 0.15, crest: 0.1, current: 0.03, temp_bearing: 0.6 };
const REL_FLOOR = 0.12;

export interface Baseline {
  mu: Record<FeatureKey, number>;
  sd: Record<FeatureKey, number>;
  n: number;
}

export function learnBaseline(rows: Reading[]): Baseline {
  const mu = {} as Record<FeatureKey, number>, sd = {} as Record<FeatureKey, number>;
  const vecs = rows.map(featureVector);
  for (const k of FEATURE_KEYS) {
    const vals = vecs.map((v) => v[k]).sort((a, b) => a - b);
    const med = vals[Math.floor(vals.length / 2)];
    const mad = vals.map((v) => Math.abs(v - med)).sort((a, b) => a - b)[Math.floor(vals.length / 2)] * 1.4826;
    mu[k] = med;
    sd[k] = Math.max(mad, ABS_FLOOR[k], REL_FLOOR * Math.abs(med));
  }
  return { mu, sd, n: rows.length };
}

export interface AnomalyResult {
  score: number; // 0..1
  contrib: { key: FeatureKey; z: number; share: number }[];
}

/** Score = 1 − exp(−mean(z²)/2): ≈0.05–0.2 on normal data, → 1 as features deviate. */
export function anomalyScore(r: Reading, b: Baseline): AnomalyResult {
  const v = featureVector(r);
  let sum = 0;
  const zs = FEATURE_KEYS.map((k) => {
    const z = (v[k] - b.mu[k]) / b.sd[k];
    sum += z * z;
    return { key: k, z };
  });
  const score = 1 - Math.exp(-sum / FEATURE_KEYS.length / 2);
  const contrib = zs.map((c) => ({ ...c, share: sum > 0 ? (Math.sign(c.z) * c.z * c.z) / sum : 0 })).sort((a, b) => Math.abs(b.share) - Math.abs(a.share));
  return { score, contrib };
}

const clip = (x: number) => Math.max(0, Math.min(1, x));

export interface HealthParts { vib: number; thermal: number; current: number; model: number }
export function healthIndex(r: Reading, b: Baseline, score: number): { h: number; parts: HealthParts } {
  const parts: HealthParts = {
    vib: clip((r.x.velRms - ISO_I.AB) / (ISO_I.CD - ISO_I.AB)),
    thermal: clip((r.tempBearing - b.mu.temp_bearing) / 25),
    current: clip((r.current - b.mu.current) / (0.5 * b.mu.current)),
    model: clip((score - 0.3) / 0.5),
  };
  const h = 100 - (35 * parts.vib + 25 * parts.thermal + 15 * parts.current + 25 * parts.model);
  return { h: Math.max(0, Math.min(100, h)), parts };
}

export type FaultType = "imbalance" | "looseness" | "misalignment" | "overload" | "bearing";
export interface Hypothesis { type: FaultType; label: string; p: number; evidence: string }

export const FAULT_LABEL: Record<FaultType, string> = {
  imbalance: "Rotor / flywheel imbalance",
  looseness: "Mechanical looseness",
  misalignment: "Shaft misalignment",
  overload: "Overload / friction",
  bearing: "Bearing defect",
};

/** Vibration-signature rules from machinery diagnostics practice → ranked hypotheses. */
export function rootCause(r: Reading, b: Baseline): Hypothesis[] {
  const x = r.x, y = r.y;
  const r1 = x.velRms > 0 ? (x.a1x * x.a1x) / (x.velRms * x.velRms) : 0;
  const d1 = x.a1x / Math.max(b.mu.amp_1x, 0.05);
  const ratio21 = x.a1x > 0 ? x.a2x / x.a1x : 0;
  const axial = x.velRms > 0 ? y.velRms / x.velRms : 0;
  const harmCount = [x.a2x, x.a3x, r.harm.h4, r.harm.h5, r.harm.h6].filter((a) => a > 0.25 * Math.max(x.a1x, 0.3)).length;
  const kurtUp = x.kurt - b.mu.kurtosis;
  const curRatio = r.current / Math.max(b.mu.current, 0.1);
  const dT = r.tempBearing - b.mu.temp_bearing;

  const raw: Record<FaultType, number> = {
    imbalance: clip((r1 - 0.45) / 0.4) * clip((d1 - 1.25) / 1.5) * (1 - 0.5 * clip(kurtUp / 3)),
    misalignment: clip((ratio21 - 0.35) / 0.5) * clip((axial - 0.3) / 0.5 + 0.2) * clip((x.a2x - b.mu.amp_2x) / 0.4 + 0.3),
    looseness: clip((harmCount - 1.5) / 2.5) * clip(0.4 + kurtUp / 2 + (r.harm.h05 > 0.15 ? 0.3 : 0)),
    overload: clip((curRatio - 1.12) / 0.35) * clip(dT / 6 + 0.2),
    bearing: 0.02,
  };
  const total = Object.values(raw).reduce((a, c) => a + c, 0) || 1;
  const ev: Record<FaultType, string> = {
    imbalance: `1× holds ${(r1 * 100).toFixed(0)}% of vibration energy · 1× is ${d1.toFixed(1)}× baseline · amplitude scales with RPM²`,
    misalignment: `2×/1× ratio ${ratio21.toFixed(2)} (> 0.5 suggests misalignment) · axial/radial ${axial.toFixed(2)}`,
    looseness: `${harmCount} significant harmonics (2×–6×) · kurtosis ${x.kurt.toFixed(1)} vs baseline ${b.mu.kurtosis.toFixed(1)}${r.harm.h05 > 0.15 ? " · sub-harmonic ½× present" : ""}`,
    overload: `current ${curRatio.toFixed(2)}× baseline · bearing +${dT.toFixed(1)} °C`,
    bearing: "no non-synchronous high-frequency tones (envelope band not observable at fs 1.6 kHz)",
  };
  return (Object.keys(raw) as FaultType[])
    .map((k) => ({ type: k, label: FAULT_LABEL[k], p: raw[k] / total, evidence: ev[k] }))
    .sort((a, b2) => b2.p - a.p);
}
