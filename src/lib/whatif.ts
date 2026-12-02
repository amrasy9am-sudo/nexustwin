/**
 * What-if surrogate (proposal §10.7): physics terms + a simple wear-progression term.
 * Vibration: v = √(v₀(ω)² + (k·m·ω²)²) scaled by speed; thermal: first-order RC with τ = 35 min (real time).
 */
import type { AssetRuntime } from "./engine";

export interface Scenario { rpm: number; load: number; massG: number; ambient: number; hours: number }
export interface Projection {
  t: number[]; vib: number[]; temp: number[]; energyWhPerH: number; risk: number;
  vibEnd: number; tempMax: number; tZoneC: number | null; tZoneD: number | null; tTempAlarm: number | null; extrapolation: boolean;
}

export function project(a: AssetRuntime, sc: Scenario): Projection {
  const b = a.baseline.mu, s0 = a.def.setpoint / 3000, s = sc.rpm / 3000, k = a.def.vibScale;
  const f = a.model.faults;
  const v0 = Math.max(0.05, b.vel_x - 2.45 * f.imbalanceG * s0 * s0 * k) * (s / Math.max(s0, 0.05)) ** 1.6;
  const imb = 2.45 * sc.massG * s * s * k;
  const vStart = Math.hypot(v0, imb) * (1 + 0.15 * sc.load);
  const steps = 96, dt = sc.hours / steps;
  const ss = a.model.steadyTemps(sc.rpm, { ...f, imbalanceG: sc.massG, load: sc.load }, sc.ambient);
  let T = a.last.tempBearing, v = vStart;
  const tau = 35 / 60; // hours
  const out: Projection = { t: [], vib: [], temp: [], energyWhPerH: 0, risk: 0, vibEnd: 0, tempMax: 0, tZoneC: null, tZoneD: null, tTempAlarm: null, extrapolation: sc.rpm > 3600 || sc.massG > 2 || sc.load > 0.9 };
  for (let i = 0; i <= steps; i++) {
    const t = i * dt;
    if (i > 0) {
      T += (ss.bearing - T) * (1 - Math.exp(-dt / tau));
      if (v > 1.8) v = Math.min(v + 0.06 * (v - 1.8) * dt, 2 * vStart); // slow wear progression in Zone C/D
    }
    out.t.push(t); out.vib.push(v); out.temp.push(T);
    if (out.tZoneC === null && v > 1.8) out.tZoneC = t;
    if (out.tZoneD === null && v > 4.5) out.tZoneD = t;
    if (out.tTempAlarm === null && T > 60) out.tTempAlarm = t;
  }
  const I = 0.55 + 0.45 * s + 1.35 * sc.load + 0.06 * sc.massG * s;
  out.energyWhPerH = 12.05 * I;
  out.vibEnd = out.vib[steps];
  out.tempMax = Math.max(...out.temp);
  out.risk = Math.min(1, 0.6 * Math.min(1, out.vibEnd / 4.5) + 0.4 * Math.min(1, Math.max(0, out.tempMax - 40) / 20));
  return out;
}
