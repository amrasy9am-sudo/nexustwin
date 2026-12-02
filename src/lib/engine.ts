/**
 * Platform engine (browser edition): runs the simulated fleet, the rules engine,
 * the anomaly model, incident correlation and the event log — the same responsibilities
 * as the ingestor / rules-engine / ml-service / correlator containers in the proposal.
 */
import { ASSETS, MachineModel, type AssetDef, type Faults, type Reading } from "./sim";
import { anomalyScore, healthIndex, learnBaseline, rootCause, type AnomalyResult, type Baseline, type HealthParts, type Hypothesis } from "./analytics";
import { zoneOf, type Status, type Zone } from "./iso";

export interface Point {
  t: number; rpm: number; current: number; power: number; tempMotor: number; tempBearing: number;
  velX: number; velY: number; velZ: number; a1x: number; a2x: number; a3x: number; kurt: number; crest: number;
  score: number; health: number;
}
export type Severity = "crit" | "warn" | "info";
export interface Alert {
  id: string; rule: string; severity: Severity; asset: string; desc: string; value: number; unit: string;
  firedAt: number; status: "active" | "acknowledged" | "resolved"; resolvedAt?: number; incidentId?: string; owner?: string;
}
export interface TimelineItem { t: number; color: string; text: string; sub: string }
export interface Incident {
  id: string; asset: string; title: string; severity: Severity; state: "open" | "acknowledged" | "resolved";
  openedAt: number; resolvedAt?: number; alerts: string[]; timeline: TimelineItem[];
  hypsAtOpen: Hypothesis[]; contribAtOpen: AnomalyResult["contrib"]; specAtOpen: Float32Array; readingAtOpen: Reading;
  rootLabel?: string; owner?: string;
}
export interface LogEvent { t: number; asset: string; kind: "fault" | "setpoint" | "alert" | "incident" | "fix" | "system"; text: string }

export interface AssetRuntime {
  def: AssetDef; model: MachineModel; baseline: Baseline;
  history: Point[]; last: Reading; spec: Float32Array; wave: Float64Array;
  waterfall: { t: number; bins: Float32Array }[];
  anomaly: AnomalyResult; health: number; healthParts: HealthParts; zone: Zone; status: Status; hyps: Hypothesis[];
  energyWh: number; energyHourly: number[];
}

interface RuleDef {
  id: string; severity: Severity; hold: number; unit: string; desc: string;
  value: (a: AssetRuntime) => number; test: (v: number, a: AssetRuntime) => boolean; title: string;
}

const slope = (pts: Point[], key: keyof Point, secs: number) => {
  const p = pts.slice(-secs);
  if (p.length < 10) return 0;
  const n = p.length, xs = p.map((_, i) => i), ys = p.map((q) => q[key] as number);
  const mx = (n - 1) / 2, my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  return (num / den) * 60; // per minute
};

export const RULES: RuleDef[] = [
  { id: "VIB-ZONE-D", severity: "crit", hold: 15, unit: "mm/s", desc: "Vibration RMS > 4.5 mm/s (ISO 10816-1 Zone D) for 15 s", title: "Severe vibration (ISO Zone D)", value: (a) => a.last.x.velRms, test: (v) => v > 4.5 },
  { id: "VIB-ZONE-C", severity: "warn", hold: 30, unit: "mm/s", desc: "Vibration RMS > 1.8 mm/s (ISO 10816-1 Zone C) for 30 s", title: "Elevated vibration (ISO Zone C)", value: (a) => a.last.x.velRms, test: (v) => v > 1.8 },
  { id: "VIB-1X-DELTA", severity: "warn", hold: 10, unit: "× baseline", desc: "1× running-speed amplitude > 1.4 × baseline", title: "Running-speed component rising", value: (a) => a.last.x.a1x / Math.max(a.baseline.mu.amp_1x, 0.05), test: (v, a) => v > 1.4 && a.last.x.a1x > 0.6 },
  { id: "ML-ANOMALY", severity: "crit", hold: 3, unit: "score", desc: "Anomaly score > 0.62 for 3 s", title: "Abnormal machine behaviour (model)", value: (a) => a.anomaly.score, test: (v) => v > 0.62 },
  { id: "TEMP-HIGH", severity: "crit", hold: 10, unit: "°C", desc: "Bearing temperature > 60 °C", title: "Bearing over-temperature", value: (a) => a.last.tempBearing, test: (v) => v > 60 },
  { id: "TEMP-RATE", severity: "warn", hold: 5, unit: "°C/min", desc: "Bearing temperature rising > 1.5 °C/min", title: "Bearing temperature rising fast", value: (a) => slope(a.history, "tempBearing", 60), test: (v) => v > 1.5 },
  { id: "CURR-HIGH", severity: "warn", hold: 10, unit: "× baseline", desc: "Motor current > 1.3 × baseline", title: "Motor overload", value: (a) => a.last.current / a.baseline.mu.current, test: (v) => v > 1.3 },
];

const HIST = 1800;
const toPoint = (r: Reading, score: number, health: number): Point => ({
  t: r.t, rpm: r.rpm, current: r.current, power: r.power, tempMotor: r.tempMotor, tempBearing: r.tempBearing,
  velX: r.x.velRms, velY: r.y.velRms, velZ: r.z.velRms, a1x: r.x.a1x, a2x: r.x.a2x, a3x: r.x.a3x, kurt: r.x.kurt, crest: r.x.crest, score, health,
});

export class Engine {
  assets: AssetRuntime[] = [];
  alerts: Alert[] = [];
  incidents: Incident[] = [];
  events: LogEvent[] = [];
  started = Date.now();
  clock = Date.now();
  private ruleState = new Map<string, { since: number | null; falseSince: number | null; alertId: string | null; lastFire: number }>();
  private alertSeq = 1;
  private incSeq = 142;
  tickCount = 0;

  constructor() {
    const now = Date.now();
    ASSETS.forEach((def, i) => {
      const model = new MachineModel(def, i + 3);
      // warm-up: run the real DSP for 30 s to learn this asset's normal baseline
      const warm: Reading[] = [];
      let lastStep = model.step(1);
      for (let k = 0; k < 30; k++) { lastStep = model.step(1); warm.push(lastStep.reading); }
      const baseline = learnBaseline(warm);
      // back-fill 20 minutes of history around the learned operating point
      const history: Point[] = [];
      const mean = (f: (r: Reading) => number) => warm.reduce((a, r) => a + f(r), 0) / warm.length;
      const m = {
        rpm: mean((r) => r.rpm), cur: mean((r) => r.current), pw: mean((r) => r.power), tm: mean((r) => r.tempMotor), tb: mean((r) => r.tempBearing),
        vx: mean((r) => r.x.velRms), vy: mean((r) => r.y.velRms), vz: mean((r) => r.z.velRms), a1: mean((r) => r.x.a1x), a2: mean((r) => r.x.a2x), a3: mean((r) => r.x.a3x), ku: mean((r) => r.x.kurt), cr: mean((r) => r.x.crest),
      };
      let n1 = 0, n2 = 0;
      for (let s = HIST; s > 0; s--) {
        n1 = 0.9 * n1 + 0.1 * model.gauss(); n2 = 0.97 * n2 + 0.03 * model.gauss();
        const j = (sd: number) => sd * (model.gauss() * 0.6 + n1 * 2);
        history.push({ t: now - s * 1000, rpm: m.rpm + j(2), current: m.cur + j(0.01), power: m.pw + j(0.12), tempMotor: m.tm + n2 * 2, tempBearing: m.tb + n2 * 2,
          velX: m.vx * (1 + j(0.03)), velY: m.vy * (1 + j(0.03)), velZ: m.vz * (1 + j(0.03)), a1x: m.a1 * (1 + j(0.03)), a2x: m.a2 * (1 + j(0.04)), a3x: m.a3 * (1 + j(0.04)), kurt: m.ku + j(0.05), crest: m.cr + j(0.04), score: 0.12 + Math.abs(j(0.04)), health: 0 });
      }
      const waterfall: AssetRuntime["waterfall"] = [];
      for (let s = 240; s > 0; s--) waterfall.push({ t: now - s * 5000, bins: lastStep.specX.slice(0, 160).map((v) => v * (0.85 + 0.3 * model.rnd2())) as Float32Array });
      const an = anomalyScore(lastStep.reading, baseline);
      const hi = healthIndex(lastStep.reading, baseline, an.score);
      history.forEach((p) => (p.health = hi.h - Math.abs(model.gauss()) * 0.6));
      this.assets.push({
        def, model, baseline, history, last: lastStep.reading, spec: lastStep.specX, wave: lastStep.waveX, waterfall,
        anomaly: an, health: hi.h, healthParts: hi.parts, zone: zoneOf(lastStep.reading.x.velRms), status: "ok", hyps: rootCause(lastStep.reading, baseline),
        energyWh: 0, energyHourly: Array.from({ length: 24 }, () => m.pw * (0.85 + 0.3 * model.rnd2())),
      });
    });
    this.log("system", "fleet", "Simulator started · baselines learned from 30 s of normal operation per asset");
  }

  get(id: string) { return this.assets.find((a) => a.def.id === id); }

  log(kind: LogEvent["kind"], asset: string, text: string) {
    this.events.unshift({ t: this.clock, asset, kind, text });
    if (this.events.length > 300) this.events.pop();
  }

  /** Scripted storyline so a first-time visitor sees the platform catch a developing fault. */
  private scenario() {
    const el = (this.clock - this.started) / 1000;
    const r5 = this.get("rig-05")!;
    if (el > 45 && el < 225 && !r5.model.faults.looseness_locked) {
      const L = Math.min(0.85, ((el - 45) / 180) * 0.85);
      r5.model.faults.looseness = L;
      if (Math.abs(el - 46) < 1) this.log("fault", "rig-05", "Scripted scenario: base bolt on Conveyor Drive starts working loose");
    }
  }

  step() {
    this.tickCount++;
    this.clock += 1000;
    this.scenario();
    const now = this.clock;
    for (const a of this.assets) {
      const { reading, specX, waveX } = a.model.step(1);
      reading.t = now;
      a.last = reading; a.spec = specX; a.wave = waveX;
      a.anomaly = anomalyScore(reading, a.baseline);
      const hi = healthIndex(reading, a.baseline, a.anomaly.score);
      a.health = hi.h; a.healthParts = hi.parts;
      a.zone = zoneOf(reading.x.velRms);
      a.hyps = rootCause(reading, a.baseline);
      a.history.push(toPoint(reading, a.anomaly.score, a.health));
      if (a.history.length > HIST) a.history.shift();
      if (this.tickCount % 5 === 0) {
        a.waterfall.push({ t: now, bins: specX.slice(0, 160) as Float32Array });
        if (a.waterfall.length > 240) a.waterfall.shift();
      }
      a.energyWh += reading.power / 3600;
      if (this.tickCount % 60 === 0) { a.energyHourly.push(a.energyWh * 60); a.energyHourly.shift(); a.energyWh = 0; }
      this.evalRules(a, now);
      const active = this.alerts.filter((x) => x.asset === a.def.id && x.status !== "resolved");
      a.status = active.some((x) => x.severity === "crit") || a.zone === "D" || a.health < 50 ? "crit" : active.some((x) => x.severity === "warn") || a.zone === "C" || a.health < 75 ? "warn" : "ok";
    }
    this.correlate(now);
  }

  private evalRules(a: AssetRuntime, now: number) {
    for (const rule of RULES) {
      const key = `${a.def.id}|${rule.id}`;
      const st = this.ruleState.get(key) ?? { since: null, falseSince: null, alertId: null, lastFire: 0 };
      const v = rule.value(a);
      const ok = rule.test(v, a);
      if (ok) {
        st.falseSince = null;
        st.since ??= now;
        if (!st.alertId && now - st.since >= rule.hold * 1000 && now - st.lastFire > 120_000) {
          const alert: Alert = { id: `ALT-${String(this.alertSeq++).padStart(4, "0")}`, rule: rule.id, severity: rule.severity, asset: a.def.id, desc: rule.desc, value: v, unit: rule.unit, firedAt: now, status: "active" };
          this.alerts.unshift(alert);
          st.alertId = alert.id; st.lastFire = now;
          this.log("alert", a.def.id, `${rule.id} fired · ${rule.title}`);
        }
        if (st.alertId) { const al = this.alerts.find((x) => x.id === st.alertId); if (al) al.value = v; }
      } else {
        st.since = null;
        if (st.alertId) {
          st.falseSince ??= now;
          if (now - st.falseSince > 10_000) {
            const al = this.alerts.find((x) => x.id === st.alertId);
            if (al && al.status !== "resolved") { al.status = "resolved"; al.resolvedAt = now; }
            st.alertId = null; st.falseSince = null;
          }
        }
      }
      this.ruleState.set(key, st);
    }
  }

  private correlate(now: number) {
    for (const al of this.alerts) {
      if (al.incidentId || al.status === "resolved") continue;
      const a = this.get(al.asset)!;
      let inc = this.incidents.find((i) => i.asset === al.asset && i.state !== "resolved");
      const rule = RULES.find((r) => r.id === al.rule)!;
      if (!inc) {
        inc = {
          id: `INC-${String(this.incSeq++).padStart(4, "0")}`, asset: al.asset, title: rule.title, severity: al.severity, state: "open", openedAt: now, alerts: [],
          timeline: [], hypsAtOpen: a.hyps, contribAtOpen: a.anomaly.contrib, specAtOpen: a.spec.slice() as Float32Array, readingAtOpen: a.last,
        };
        const fe = this.events.find((e) => e.asset === al.asset && e.kind === "fault");
        if (fe) inc.timeline.push({ t: fe.t, color: "#3B82F6", text: fe.text, sub: "Event log" });
        this.incidents.unshift(inc);
        this.log("incident", al.asset, `${inc.id} opened · ${inc.title}`);
      }
      if (al.severity === "crit") { inc.severity = "crit"; }
      al.incidentId = inc.id; inc.alerts.push(al.id);
      inc.timeline.push({ t: al.firedAt, color: al.severity === "crit" ? "#EF4444" : "#F59E0B", text: `${al.rule} fired · ${al.value.toFixed(2)} ${al.unit}`, sub: al.rule === "ML-ANOMALY" ? "Anomaly model" : "Rules engine" });
      if (inc.alerts.length === 1) inc.timeline.push({ t: now, color: "#8B5CF6", text: `Incident ${inc.id} opened`, sub: "Correlator · same asset within 15 min" });
    }
    for (const inc of this.incidents) {
      if (inc.state === "resolved") continue;
      const active = this.alerts.filter((x) => x.asset === inc.asset && x.status !== "resolved");
      const a = this.get(inc.asset)!;
      if (active.length === 0 && a.status === "ok") {
        inc.state = "resolved"; inc.resolvedAt = now;
        inc.rootLabel ??= inc.hypsAtOpen[0]?.label;
        inc.timeline.push({ t: now, color: "#22C55E", text: "Metrics back within limits · incident resolved", sub: "Auto-resolve after 10 s of normal readings" });
        this.log("incident", inc.asset, `${inc.id} resolved`);
      }
    }
  }

  // ---------------- actions (demo controls) ----------------
  setFault(id: string, patch: Partial<Faults>, label: string) {
    const a = this.get(id); if (!a) return;
    if (id === "rig-05" && "looseness" in patch) a.model.faults.looseness_locked = true;
    Object.assign(a.model.faults, patch);
    this.log("fault", id, label);
  }
  clearFaults(id: string) {
    const a = this.get(id); if (!a) return;
    const init = a.def.id === "rig-03" ? { misalignMm: 0.6 } : {};
    a.model.faults = { imbalanceG: 0, looseness: 0, misalignMm: 0, load: 0, ...init, looseness_locked: true };
    this.log("fix", id, "Faults removed · machine restored to its commissioned condition");
  }
  setSetpoint(id: string, rpm: number) {
    const a = this.get(id); if (!a) return;
    a.def.setpoint = rpm;
    this.log("setpoint", id, `Setpoint changed to ${rpm.toLocaleString()} RPM`);
  }
  acknowledge(incId: string, who = "Demo user") {
    const inc = this.incidents.find((i) => i.id === incId); if (!inc || inc.state !== "open") return;
    inc.state = "acknowledged"; inc.owner = who;
    inc.timeline.push({ t: this.clock, color: "#22C55E", text: `Acknowledged by ${who}`, sub: "Web" });
    this.alerts.filter((a) => a.incidentId === incId && a.status === "active").forEach((a) => { a.status = "acknowledged"; a.owner = who; });
  }
  applyFix(incId: string) {
    const inc = this.incidents.find((i) => i.id === incId); if (!inc) return;
    inc.rootLabel = inc.hypsAtOpen[0]?.label;
    this.clearFaults(inc.asset);
    inc.timeline.push({ t: this.clock, color: "#22D3EE", text: "Technician applied fix from playbook", sub: "Waiting for live verification" });
  }
}

