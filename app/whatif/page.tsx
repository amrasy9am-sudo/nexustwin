"use client";
import { useMemo, useState } from "react";
import { useEngine } from "@/lib/store";
import { project, type Scenario } from "@/lib/whatif";
import { LineChart } from "@/components/charts";
import { Header, Kpi } from "@/components/ui";

function Slider({ label, value, min, max, step, unit, onChange }: { label: string; value: number; min: number; max: number; step: number; unit: string; onChange: (v: number) => void }) {
  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}><span className="muted">{label}</span><b>{value.toLocaleString()} {unit}</b></div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5 }} className="dim"><span>{min.toLocaleString()}</span><span>{max.toLocaleString()}</span></div>
    </div>
  );
}

const fmtT = (t: number | null) => (t === null ? "not reached" : t === 0 ? "immediately" : `≈ ${t < 1 ? `${Math.round(t * 60)} min` : `${t.toFixed(1)} h`}`);

export default function WhatIf() {
  const e = useEngine();
  const [id, setId] = useState("rig-01");
  const a = e.get(id)!;
  const base: Scenario = { rpm: a.def.setpoint, load: a.model.faults.load, massG: a.model.faults.imbalanceG, ambient: a.def.ambient, hours: 8 };
  const [sc, setSc] = useState<Scenario>({ rpm: 3600, load: 0.6, massG: 1, ambient: 32, hours: 8 });
  const set = (k: keyof Scenario) => (v: number) => setSc((s) => ({ ...s, [k]: v }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pB = useMemo(() => project(a, { ...base, hours: sc.hours }), [id, sc.hours, e.tickCount >> 5]);
  const pS = useMemo(() => project(a, sc), [a, sc]);
  const xl = Array.from({ length: 5 }, (_, i) => `${((sc.hours * i) / 4).toFixed(sc.hours < 4 ? 1 : 0)}h`);
  const rows: [string, Scenario, ReturnType<typeof project>][] = [["A · Current operation", base, pB], ["B · Your scenario", sc, pS]];
  return (
    <>
      <Header title="What-If Simulator" sub="Physics-informed surrogate: vibration √(v₀² + (k·m·ω²)²), first-order thermal model (τ = 35 min), wear progression in Zone C/D. Test changes before touching the machine."
        right={<select value={id} onChange={(ev) => setId(ev.target.value)}>{e.assets.map((x) => <option key={x.def.id} value={x.def.id}>{x.def.id} · {x.def.name}</option>)}</select>} />
      <div className="row stack">
        <div className="card fixed" style={{ width: 330 }}>
          <div className="ct">Scenario B · inputs</div>
          <Slider label="Shaft speed" value={sc.rpm} min={500} max={4000} step={100} unit="RPM" onChange={set("rpm")} />
          <Slider label="Mechanical load (brake)" value={Math.round(sc.load * 100)} min={0} max={100} step={5} unit="%" onChange={(v) => set("load")(v / 100)} />
          <Slider label="Imbalance mass at r = 40 mm" value={sc.massG} min={0} max={3} step={0.25} unit="g" onChange={set("massG")} />
          <Slider label="Ambient temperature" value={sc.ambient} min={20} max={45} step={1} unit="°C" onChange={set("ambient")} />
          <Slider label="Horizon" value={sc.hours} min={1} max={24} step={1} unit="h" onChange={set("hours")} />
          {pS.extrapolation && <div className="tag t-warn" style={{ marginTop: 14, whiteSpace: "normal" }}>Outside the rig&apos;s tested range (≤ 3,600 RPM, ≤ 2 g): extrapolation, low confidence</div>}
          <div className="dim" style={{ fontSize: 11, marginTop: 14, lineHeight: 1.6 }}>Starting point is the asset&apos;s live state: baseline vibration {a.baseline.mu.vel_x.toFixed(2)} mm/s, bearing {a.last.tempBearing.toFixed(1)} °C. The live demo runs thermal dynamics 10× faster than real time; this projection uses real-time constants.</div>
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 14, minWidth: 0 }}>
          <div className="row wrap">
            <Kpi label={`Vibration at ${sc.hours} h`} value={pS.vibEnd.toFixed(2)} unit="mm/s" delta={pS.vibEnd > 4.5 ? "Zone D · damage possible" : pS.vibEnd > 1.8 ? "Zone C · restricted" : "Zone A/B · OK"} cls={pS.vibEnd > 4.5 ? "dn" : pS.vibEnd > 1.8 ? "wa" : "up"} />
            <Kpi label="Peak bearing temp" value={pS.tempMax.toFixed(1)} unit="°C" delta={`${(pS.tempMax - pB.tempMax >= 0 ? "+" : "")}${(pS.tempMax - pB.tempMax).toFixed(1)} °C vs A`} cls={pS.tempMax > 60 ? "dn" : pS.tempMax > 50 ? "wa" : "up"} />
            <Kpi label="Energy per hour" value={pS.energyWhPerH.toFixed(1)} unit="Wh" delta={`${(((pS.energyWhPerH - pB.energyWhPerH) / pB.energyWhPerH) * 100).toFixed(0)}% vs A`} cls={pS.energyWhPerH > pB.energyWhPerH * 1.1 ? "dn" : "up"} />
            <Kpi label="Risk score" value={pS.risk.toFixed(2)} delta={pS.risk > 0.66 ? "high" : pS.risk > 0.33 ? "medium" : "low"} cls={pS.risk > 0.66 ? "dn" : pS.risk > 0.33 ? "wa" : "up"} />
          </div>
          <div className="row stack">
            <div className="card" style={{ flex: 1 }}>
              <div className="ct">Vibration RMS (mm/s) · A dashed vs B</div>
              <LineChart height={210} ymin={0} ymax={Math.max(6, Math.min(12, Math.max(...pS.vib) * 1.1))} series={[{ values: pS.vib, color: "#F59E0B", width: 2 }, { values: pB.vib, color: "#22D3EE", dashed: true, width: 1.6 }]} thresholds={[{ value: 1.8, color: "#F59E0B", label: "Zone C" }, { value: 4.5, color: "#EF4444", label: "Zone D" }]} xlabels={xl} />
            </div>
            <div className="card" style={{ flex: 1 }}>
              <div className="ct">Bearing temperature (°C)</div>
              <LineChart height={210} ymin={25} ymax={Math.max(70, Math.max(...pS.temp) + 5)} series={[{ values: pS.temp, color: "#EF4444", width: 2 }, { values: pB.temp, color: "#22D3EE", dashed: true, width: 1.6 }]} thresholds={[{ value: 60, color: "#EF4444", label: "Alarm 60 °C" }]} xlabels={xl} />
            </div>
          </div>
          <div className="card" style={{ padding: 0, overflowX: "auto" }}>
            <table><thead><tr><th>Scenario</th><th>Speed</th><th>Load</th><th>Imbalance</th><th>Vib @ horizon</th><th>Temp max</th><th>Zone C reached</th><th>Zone D reached</th><th>60 °C alarm</th></tr></thead>
              <tbody>{rows.map(([n, s, p]) => (
                <tr key={n}><td><b>{n}</b></td><td>{s.rpm.toLocaleString()} RPM</td><td>{(s.load * 100).toFixed(0)}%</td><td>{s.massG} g</td><td>{p.vibEnd.toFixed(2)} mm/s</td><td>{p.tempMax.toFixed(1)} °C</td>
                  <td><span className={`tag ${p.tZoneC === null ? "t-ok" : "t-warn"}`}>{fmtT(p.tZoneC)}</span></td><td><span className={`tag ${p.tZoneD === null ? "t-ok" : "t-crit"}`}>{fmtT(p.tZoneD)}</span></td><td><span className={`tag ${p.tTempAlarm === null ? "t-ok" : "t-crit"}`}>{fmtT(p.tTempAlarm)}</span></td></tr>))}</tbody></table>
          </div>
        </div>
      </div>
    </>
  );
}
