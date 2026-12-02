"use client";
import { useState } from "react";
import { useEngine } from "@/lib/store";
import { StatusTag } from "./ui";

export function DemoPanel({ onClose, fixedAsset }: { onClose?: () => void; fixedAsset?: string }) {
  const e = useEngine();
  const [id, setId] = useState(fixedAsset ?? "rig-01");
  const a = e.get(id)!;
  const f = a.model.faults;
  const inline = !onClose;
  const body = (
    <>
      {!inline && (
        <div style={{ display: "flex", alignItems: "center" }}>
          <div><div style={{ fontSize: 17, fontWeight: 700 }}>Demo controls</div><div className="muted" style={{ fontSize: 12 }}>Break a machine on purpose and watch the platform detect it.</div></div>
          <button className="btn sm" style={{ marginLeft: "auto" }} onClick={onClose}>Close</button>
        </div>
      )}
      {!fixedAsset && (
        <div>
          <div className="ct" style={{ marginBottom: 6 }}>Asset</div>
          <select value={id} onChange={(ev) => setId(ev.target.value)} style={{ width: "100%" }}>
            {e.assets.map((x) => <option key={x.def.id} value={x.def.id}>{x.def.id} · {x.def.name}</option>)}
          </select>
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}><StatusTag s={a.status} /><span className="muted" style={{ fontSize: 12 }}>{a.last.x.velRms.toFixed(2)} mm/s · {a.last.rpm.toFixed(0)} RPM · {a.last.tempBearing.toFixed(1)} °C</span></div>
        </div>
      )}
      <div>
        <div className="ct" style={{ marginBottom: 8 }}>Inject a fault</div>
        <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <button className="btn" onClick={() => e.setFault(id, { imbalanceG: 1 }, "Fault injected: 1 g imbalance mass on flywheel")}>Imbalance · 1 g</button>
          <button className="btn danger" onClick={() => e.setFault(id, { imbalanceG: 2 }, "Fault injected: 2 g imbalance mass on flywheel")}>Imbalance · 2 g</button>
          <button className="btn" onClick={() => e.setFault(id, { looseness: 0.8 }, "Fault injected: bearing pedestal bolt loosened")}>Looseness</button>
          <button className="btn" onClick={() => e.setFault(id, { misalignMm: 0.5 }, "Fault injected: 0.5 mm shim under motor bracket")}>Misalignment</button>
          <button className="btn" onClick={() => e.setFault(id, { load: 0.8 }, "Fault injected: friction brake applied (overload)")}>Overload</button>
          <button className="btn pri" onClick={() => e.clearFaults(id)}>Fix · clear all</button>
        </div>
        <div className="dim" style={{ fontSize: 11, marginTop: 8, lineHeight: 1.5 }}>
          Active: {[f.imbalanceG ? `imbalance ${f.imbalanceG} g` : "", f.looseness > 0.01 ? `looseness ${(f.looseness * 100).toFixed(0)}%` : "", f.misalignMm ? `misalignment ${f.misalignMm} mm` : "", f.load ? `load ${(f.load * 100).toFixed(0)}%` : ""].filter(Boolean).join(" · ") || "none"}
        </div>
      </div>
      <div>
        <div className="ct">Speed setpoint<span className="r">{a.def.setpoint.toLocaleString()} RPM</span></div>
        <input type="range" min={0} max={3600} step={100} value={a.def.setpoint} onChange={(ev) => e.setSetpoint(id, Number(ev.target.value))} />
        <div className="dim" style={{ fontSize: 11 }}>Imbalance force grows with speed² (F = m·e·ω²): try 1 g at 1,500 vs 3,600 RPM.</div>
      </div>
      {!inline && (
        <div className="card" style={{ fontSize: 12, lineHeight: 1.6 }}>
          <b>What happens next</b>
          <ol style={{ paddingLeft: 18, marginTop: 6 }} className="muted">
            <li>The simulator generates raw 1.6 kHz vibration with the fault&apos;s physics.</li>
            <li>The same DSP as the ESP32 firmware extracts features (FFT, 1×/2×/3×).</li>
            <li>Rules and the anomaly model fire; alerts are grouped into an incident.</li>
            <li>Root-cause signatures rank the likely fault; the 3D twin turns red.</li>
          </ol>
          <div className="dim" style={{ marginTop: 6 }}>Changes only affect your browser session.</div>
        </div>
      )}
    </>
  );
  if (inline) return <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>{body}</div>;
  return (<><div className="drawer-bg" onClick={onClose} /><div className="drawer">{body}</div></>);
}
