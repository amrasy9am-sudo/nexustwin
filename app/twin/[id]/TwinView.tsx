"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useEngine } from "@/lib/store";
import { Spark } from "@/components/charts";
import { Header, IsoBar, StatusTag } from "@/components/ui";
import { DemoPanel } from "@/components/DemoPanel";
import { BINDINGS, severities, type TwinComponent } from "@/components/Twin3D";

const Twin3D = dynamic(() => import("@/components/Twin3D"), { ssr: false, loading: () => <div className="dim" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>Loading 3D model…</div> });

const SEV_HEX = (s: number) => (s <= 0.05 ? "#22C55E" : s < 0.35 ? "#84CC16" : s < 0.75 ? "#F59E0B" : "#EF4444");

export default function TwinView({ id }: { id: string }) {
  const e = useEngine();
  const router = useRouter();
  const [heat, setHeat] = useState(true);
  const [sel, setSel] = useState<TwinComponent | null>("bearing_block_a");
  const a = e.get(id);
  if (!a) return <div className="card">Unknown asset.</div>;
  const sev = severities(id);
  const r = a.last, h = a.history.slice(-60);
  const top = a.hyps[0];
  const anomalous = a.anomaly.score > 0.62 || a.status === "crit";
  const selB = BINDINGS.find((b) => b.id === sel);
  const channels: Record<TwinComponent, [string, string, number[], string][]> = {
    bearing_block_a: [["vel radial (x)", `${r.x.velRms.toFixed(2)} mm/s`, h.map((p) => p.velX), "#22D3EE"], ["vel axial (y)", `${r.y.velRms.toFixed(2)} mm/s`, h.map((p) => p.velY), "#8B5CF6"], ["vel vertical (z)", `${r.z.velRms.toFixed(2)} mm/s`, h.map((p) => p.velZ), "#3B82F6"], ["housing temp", `${r.tempBearing.toFixed(1)} °C`, h.map((p) => p.tempBearing), "#F59E0B"]],
    motor_body: [["motor temp", `${r.tempMotor.toFixed(1)} °C`, h.map((p) => p.tempMotor), "#F59E0B"], ["current", `${r.current.toFixed(2)} A`, h.map((p) => p.current), "#8B5CF6"], ["power", `${r.power.toFixed(1)} W`, h.map((p) => p.power), "#22D3EE"]],
    flywheel: [["1× amplitude", `${r.x.a1x.toFixed(2)} mm/s`, h.map((p) => p.a1x), "#EF4444"], ["speed", `${r.rpm.toFixed(0)} RPM`, h.map((p) => p.rpm), "#3B82F6"], ["imbalance mass", `${a.model.faults.imbalanceG} g`, [], "#fff"]],
    coupling: [["2× amplitude", `${r.x.a2x.toFixed(2)} mm/s`, h.map((p) => p.a2x), "#F59E0B"], ["2×/1× ratio", (r.x.a2x / Math.max(r.x.a1x, 0.01)).toFixed(2), [], "#fff"], ["axial/radial", (r.y.velRms / Math.max(r.x.velRms, 0.01)).toFixed(2), [], "#fff"]],
  };
  return (
    <>
      <Header title={<>3D Digital Twin · {a.def.id} <span style={{ verticalAlign: "middle" }}><StatusTag s={a.status} /></span></>}
        sub="Three.js / React Three Fiber · glTF model generated from the rig's Blender script · component colours bound to live sensor channels"
        right={<>
          <select value={id} onChange={(ev) => router.push(`/twin/${ev.target.value}`)}>{e.assets.map((x) => <option key={x.def.id} value={x.def.id}>{x.def.id} · {x.def.name}</option>)}</select>
          <div className="seg"><button className={heat ? "on" : ""} onClick={() => setHeat(true)}>Condition colours</button><button className={!heat ? "on" : ""} onClick={() => setHeat(false)}>Materials</button></div>
          <Link className="btn" href={`/assets/${id}`}>Asset detail</Link></>} />
      <div className="row stack" style={{ minHeight: 600 }}>
        <div className="card fixed" style={{ width: 240, padding: "12px 8px" }}>
          <div className="ct" style={{ padding: "0 8px 8px" }}>Bound components</div>
          {BINDINGS.map((b) => (
            <button key={b.id} onClick={() => setSel(b.id)} className="mono" style={{ display: "flex", width: "100%", alignItems: "center", gap: 8, padding: "7px 8px", borderRadius: 7, fontSize: 12, background: sel === b.id ? "rgba(34,211,238,.1)" : "none", border: 0, textAlign: "left" }}>
              <span className="dot" style={{ background: SEV_HEX(sev[b.id]) }} />{b.id}
            </button>
          ))}
          <div className="ct" style={{ padding: "16px 8px 6px" }}>Other meshes</div>
          {["base_plate", "shaft", "bearing_block_b", "esp32_node_enclosure", "ina219_module", "sensor_rpm", "guard_panel_1/2", "estop_button"].map((n) => <div key={n} className="mono dim" style={{ fontSize: 11.5, padding: "4px 8px" }}>· {n}</div>)}
          <div className="dim" style={{ fontSize: 10.5, padding: "12px 8px", lineHeight: 1.5 }}>65 meshes in the glTF. Mesh-name prefixes map to components; components map to sensor channels.</div>
        </div>
        <div className="card glow" style={{ flex: 1, padding: 0, minHeight: 600 }}>
          <Twin3D assetId={id} heatmap={heat} selected={sel} onSelect={setSel} />
          <div style={{ position: "absolute", left: 14, top: 12, display: "flex", gap: 6, pointerEvents: "none", flexWrap: "wrap" }}>
            <span className="pill">Drag to orbit · scroll to zoom · click a part</span>
            <span className="pill">Rotation shown 20× slower</span>
          </div>
          <div style={{ position: "absolute", left: 14, bottom: 12, display: "flex", gap: 10, pointerEvents: "none" }} className="pill">
            {[["#22C55E", "normal"], ["#84CC16", "B"], ["#F59E0B", "C / watch"], ["#EF4444", "D / critical"]].map(([c, l]) => <span key={l} style={{ display: "flex", alignItems: "center", gap: 4 }}><span className="dot" style={{ background: c }} />{l}</span>)}
          </div>
          <div style={{ position: "absolute", right: 14, bottom: 12, pointerEvents: "none" }} className="pill">{r.rpm.toFixed(0)} RPM · {r.x.velRms.toFixed(2)} mm/s · Zone {a.zone}</div>
        </div>
        <div className="fixed" style={{ width: 320, display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="card">
            <div className="ct">Selected component</div>
            {selB ? <>
              <div className="mono" style={{ fontSize: 15, fontWeight: 700, marginTop: 6 }}>{selB.id}</div>
              <div className="dim" style={{ fontSize: 11.5 }}>{selB.label} · bound to {selB.channel}</div>
              {sel === "bearing_block_a" && <><div className="ct" style={{ marginTop: 12 }}>ISO 10816-1 · class I</div><IsoBar v={r.x.velRms} /></>}
              {channels[sel!].map(([l, v, vals, c]) => <div key={l} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 9, fontSize: 12, gap: 8 }}><span className="muted">{l}</span>{vals.length > 1 && <Spark values={vals} color={c} w={80} h={20} />}<b>{v}</b></div>)}
            </> : <div className="dim" style={{ marginTop: 8 }}>Click a part of the machine.</div>}
          </div>
          <div className="card ai">
            <div className="ct" style={{ color: "#C4B5FD" }}>Assessment</div>
            <div style={{ fontSize: 12.5, lineHeight: 1.6, marginTop: 8 }}>
              {anomalous ? <>Most likely: <b>{top.label}</b> ({(top.p * 100).toFixed(0)}%). <span className="muted">{top.evidence}.</span></>
                : <>Behaviour is within the learned baseline (anomaly score {a.anomaly.score.toFixed(2)}). Vibration {r.x.velRms.toFixed(2)} mm/s, Zone {a.zone}.</>}
            </div>
            <div className="dim" style={{ fontSize: 10.5, marginTop: 8 }}>Rule-based vibration signatures · decision support, not a diagnosis.</div>
          </div>
          <div className="card"><div className="ct" style={{ marginBottom: 10 }}>Break it on purpose</div><DemoPanel fixedAsset={id} /></div>
        </div>
      </div>
    </>
  );
}
