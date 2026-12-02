/**
 * Physics-based machine simulator.
 *
 * Generates 1,024 raw accelerometer samples per axis per second (fs = 1,600 Hz) from a
 * rotating-machinery model (running-speed orders, imbalance ∝ m·e·ω², misalignment at 2×,
 * looseness harmonics and impacts, commutator tone, broadband noise), then runs the SAME DSP
 * as the ESP32 firmware to obtain features. Temperatures follow a first-order thermal model,
 * current follows mechanical load. Everything downstream (rules, anomaly model, RCA, health)
 * only sees the features — exactly as it would with real hardware.
 */
import { computeAxis, FS, N, DF, velRmsToAccPeak, type AxisFeatures } from "./dsp";

export interface Faults {
  imbalanceG: number; // grams at r = 40 mm (0–3)
  looseness: number; // 0–1
  misalignMm: number; // 0–0.6
  load: number; // friction brake 0–1
  looseness_locked?: boolean; // scenario no longer drives looseness
}
export const NO_FAULTS: Faults = { imbalanceG: 0, looseness: 0, misalignMm: 0, load: 0 };

export interface AssetDef {
  id: string;
  name: string;
  type: string;
  location: string;
  node: string;
  setpoint: number; // RPM
  vibScale: number; // structural response factor
  ambient: number;
  hardware?: boolean; // this asset has a physical twin (rig-01)
  initial?: Partial<Faults>;
}

export const ASSETS: AssetDef[] = [
  { id: "rig-01", name: "Motor Test Rig", type: "12 V DC motor + flywheel", location: "Lab bench A", node: "node-a1f3", setpoint: 3000, vibScale: 1.0, ambient: 29.4, hardware: true },
  { id: "rig-02", name: "Pump P-102", type: "Centrifugal pump", location: "Utility bay", node: "node-77c0", setpoint: 2950, vibScale: 0.8, ambient: 30.1 },
  { id: "rig-03", name: "Fan F-201", type: "Axial fan", location: "Cooling line", node: "node-19be", setpoint: 2900, vibScale: 1.15, ambient: 31.0, initial: { misalignMm: 0.6 } },
  { id: "rig-04", name: "Compressor C-1", type: "Screw compressor", location: "Air plant", node: "node-c2d4", setpoint: 2970, vibScale: 1.1, ambient: 33.5 },
  { id: "rig-05", name: "Conveyor Drive", type: "Gear motor", location: "Line 2", node: "node-0a8e", setpoint: 1450, vibScale: 1.2, ambient: 30.6 },
  { id: "rig-06", name: "Gearbox G-3", type: "Helical gearbox", location: "Line 2", node: "node-5e21", setpoint: 1480, vibScale: 1.25, ambient: 30.6 },
];

export interface Reading {
  t: number;
  rpm: number;
  current: number;
  voltage: number;
  power: number;
  tempMotor: number;
  tempBearing: number;
  x: Omit<AxisFeatures, "vel">;
  y: Omit<AxisFeatures, "vel">;
  z: Omit<AxisFeatures, "vel">;
  harm: { h05: number; h4: number; h5: number; h6: number };
}

interface Component { f: number; v: number; ph: number }

export class MachineModel {
  rpm: number;
  tempMotor: number;
  tempBearing: number;
  faults: Faults;
  private phase: number[] = [];
  private rnd: () => number;
  t0 = 0;
  constructor(public def: AssetDef, seed: number) {
    this.faults = { ...NO_FAULTS, ...def.initial };
    this.rpm = def.setpoint;
    let s = seed * 9301 + 49297;
    this.rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 32; i++) this.phase.push(this.rnd() * Math.PI * 2);
    const ss = this.steadyTemps(def.setpoint);
    this.tempMotor = ss.motor; this.tempBearing = ss.bearing;
  }

  rnd2(): number { return this.rnd(); }

  gauss(): number {
    let u = 0, v = 0;
    while (u === 0) u = this.rnd();
    while (v === 0) v = this.rnd();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  steadyTemps(rpm: number, f: Faults = this.faults, amb = this.def.ambient) {
    const s = rpm / 3000;
    const bearing = amb + 7 + 6 * s + 15 * f.load + 1.6 * f.imbalanceG * s * s + 9 * f.misalignMm + 3 * f.looseness;
    const motor = amb + 9 + 5 * s + 19 * f.load + 6 * f.misalignMm;
    return { bearing, motor };
  }

  /** Vibration components (velocity RMS, mm/s) per axis for the current state. */
  components(rpm: number, f: Faults): { x: Component[]; y: Component[]; z: Component[] } {
    const fr = rpm / 60, s = rpm / 3000, k = this.def.vibScale, L = f.looseness, M = f.misalignMm;
    const imb = 2.45 * f.imbalanceG * s * s; // 2 g @ 3,000 RPM → 4.9 mm/s
    const base1 = 0.78 * s * s + 0.05;
    const x: Component[] = [
      { f: fr, v: k * Math.hypot(base1, imb, 0.55 * L), ph: this.phase[0] },
      { f: 2 * fr, v: k * (0.28 * s + 1.9 * M * s + 0.95 * L), ph: this.phase[1] },
      { f: 3 * fr, v: k * (0.13 + 0.35 * M + 0.75 * L), ph: this.phase[2] },
      { f: 4 * fr, v: k * 0.55 * L, ph: this.phase[3] },
      { f: 5 * fr, v: k * 0.4 * L, ph: this.phase[4] },
      { f: 6 * fr, v: k * 0.3 * L, ph: this.phase[5] },
      { f: 0.5 * fr, v: k * 0.35 * L, ph: this.phase[6] },
      { f: 12 * fr, v: k * 0.035 * s, ph: this.phase[7] }, // commutator (12 segments)
      { f: 318, v: k * 0.04, ph: this.phase[8] }, // base-plate resonance
    ];
    const y: Component[] = [
      { f: fr, v: k * (0.3 * Math.hypot(base1, imb) + 1.4 * M * s), ph: this.phase[10] },
      { f: 2 * fr, v: k * (0.1 * s + 1.7 * M * s + 0.3 * L), ph: this.phase[11] },
      { f: 3 * fr, v: k * (0.05 + 0.2 * L), ph: this.phase[12] },
    ];
    const z: Component[] = [
      { f: fr, v: k * 0.45 * Math.hypot(base1, imb, 0.9 * L), ph: this.phase[20] },
      { f: 2 * fr, v: k * (0.12 * s + 0.6 * M * s + 0.7 * L), ph: this.phase[21] },
      { f: 3 * fr, v: k * (0.06 + 0.5 * L), ph: this.phase[22] },
      { f: 0.5 * fr, v: k * 0.3 * L, ph: this.phase[23] },
    ];
    return { x, y, z };
  }

  /** Synthesise one window of raw acceleration (g) for an axis. */
  synth(comps: Component[], tStart: number, impacts: number, noiseG = 0.004): Float64Array {
    const a = new Float64Array(N);
    const ws = comps.map((c) => ({ w: 2 * Math.PI * c.f, A: c.f < FS / 2 ? velRmsToAccPeak(c.v, c.f) : 0, ph: c.ph }));
    for (let i = 0; i < N; i++) {
      const t = tStart + i / FS;
      let v = 0;
      for (const c of ws) if (c.A) v += c.A * Math.sin(c.w * t + c.ph);
      a[i] = v + noiseG * this.gauss();
    }
    if (impacts > 0) {
      const fr = this.rpm / 60, per = Math.round(FS / Math.max(fr, 1));
      for (let start = Math.floor(this.rnd() * per); start < N; start += per) {
        const amp = impacts * (0.6 + 0.8 * this.rnd());
        for (let j = 0; j < 24 && start + j < N; j++) a[start + j] += amp * Math.exp(-j / 4) * Math.sin(2 * Math.PI * 0.18 * j);
      }
    }
    return a;
  }

  /** Advance one second of simulated time. `thermalTau` in seconds. */
  step(dt = 1, thermalTau = 210): { reading: Reading; specX: Float32Array; waveX: Float64Array } {
    const f = this.faults;
    const target = this.def.setpoint * (1 - 0.05 * f.load);
    this.rpm += (target - this.rpm) * (1 - Math.exp(-dt / 2));
    const rpm = Math.max(0, this.rpm + (this.rpm > 1 ? 2.5 * this.gauss() : 0));
    const ss = this.steadyTemps(rpm);
    const a = 1 - Math.exp(-dt / thermalTau);
    this.tempBearing += (ss.bearing - this.tempBearing) * a + 0.03 * this.gauss();
    this.tempMotor += (ss.motor - this.tempMotor) * a + 0.03 * this.gauss();
    const s = rpm / 3000;
    const current = rpm < 1 ? 0.02 : 0.55 + 0.45 * s + 1.35 * f.load + 0.06 * f.imbalanceG * s + 0.12 * f.misalignMm + 0.012 * this.gauss();
    const voltage = 12.1 - 0.05 * current + 0.01 * this.gauss();
    const fr = rpm / 60;
    this.t0 += dt;
    if (rpm < 1) {
      const zero = computeAxis(new Float64Array(N).map(() => 0.004 * this.gauss()), 0);
      const strip = ({ vel, ...r }: AxisFeatures) => r;
      return { reading: { t: Date.now(), rpm: 0, current, voltage, power: voltage * current, tempMotor: this.tempMotor, tempBearing: this.tempBearing, x: strip(zero), y: strip(zero), z: strip(zero), harm: { h05: 0, h4: 0, h5: 0, h6: 0 } }, specX: zero.vel, waveX: new Float64Array(N) };
    }
    const c = this.components(rpm, f);
    const imp = 0.35 * f.looseness * f.looseness;
    const ax = this.synth(c.x, this.t0, imp);
    const ay = this.synth(c.y, this.t0, imp * 0.3);
    const az = this.synth(c.z, this.t0, imp * 0.6);
    const X = computeAxis(ax, fr), Y = computeAxis(ay, fr), Z = computeAxis(az, fr);
    const harm = { h05: bandAmp(X.vel, 0.5 * fr), h4: bandAmp(X.vel, 4 * fr), h5: bandAmp(X.vel, 5 * fr), h6: bandAmp(X.vel, 6 * fr) };
    const strip = ({ vel, ...r }: AxisFeatures) => r;
    return {
      reading: { t: Date.now(), rpm, current, voltage, power: voltage * current, tempMotor: this.tempMotor, tempBearing: this.tempBearing, x: strip(X), y: strip(Y), z: strip(Z), harm },
      specX: X.vel,
      waveX: ax,
    };
  }
}

export function bandAmp(vel: Float32Array, hz: number): number {
  if (hz <= 0) return 0;
  const k0 = Math.round(hz / DF);
  let s = 0;
  for (let k = k0 - 2; k <= k0 + 2; k++) if (k > 0 && k < vel.length) s += vel[k] * vel[k];
  return Math.sqrt(s / 2 / 1.5);
}
