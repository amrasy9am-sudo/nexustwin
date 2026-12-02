"use client";
import Link from "next/link";
import { useState } from "react";
import { useEngine } from "@/lib/store";
import { LineChart, Ring, Spark } from "@/components/charts";
import { Header, StatusTag, ago, hhmmss, healthColor } from "@/components/ui";
import { DemoPanel } from "@/components/DemoPanel";
import { ZONE_COLOR, ZONE_LABEL } from "@/lib/iso";

export default function AssetDetail({ id }: { id: string }) {
  const e = useEngine();
  const [range, setRange] = useState(600);
  const a = e.get(id);
  if (!a) return <div className="card">Unknown asset {id}. <Link href="/assets" style={{ color: "#22D3EE" }}>Back to assets</Link></div>;
  const r = a.last, b = a.baseline.mu;
  const h = a.history.slice(-range);
  const step = Math.max(1, Math.floor(h.length / 300));
  const hs = h.filter((_, i) => i % step === 0);
  const tile = (lbl: string, v: string, u: string, vals: number[], c: string, tag: [string, string]) => (
    <div className="card" style={{ padding: "12px 14px" }}>
      <div className="ct">{lbl}<span className={`tag ${tag[0]}`} style={{ marginLeft: "auto" }}>{tag[1]}</span></div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 8, marginTop: 6 }}><div style={{ fontSize: 24, fontWeight: 700 }}>{v}<small className="muted" style={{ fontSize: 12, marginLeft: 3 }}>{u}</small></div><div style={{ marginLeft: "auto" }}><Spark values={vals} color={c} w={110} h={30} /></div></div>
    </div>
  );
  const last60 = a.history.slice(-60);
  const crit = a.status === "crit";
  const events = e.events.filter((ev) => ev.asset === id).slice(0, 6);
  const top = a.anomaly.contrib.slice(0, 3);
  const inc = e.incidents.find((i) => i.asset === id && i.state !== "resolved");
  const zt: [string, string] = a.zone === "D" ? ["t-crit", "Zone D"] : a.zone === "C" ? ["t-warn", "Zone C"] : ["t-ok", `Zone ${a.zone}`];
  return (
    <>
      <Header title={<>{a.def.id} · {a.def.name} <span style={{ verticalAlign: "middle", marginLeft: 6 }}><StatusTag s={a.status} /></span></>}
        sub={`${a.def.type} · ${a.def.location} · ${a.def.node} · ISO 10816-1 class I${a.def.hardware ? " · has a physical test rig" : ""}`}
        right={<><div className="seg">{[[600, "10 min"], [1800, "30 min"]].map(([v, l]) => <button key={v} className={range === v ? "on" : ""} onClick={() => setRange(v as number)}>{l}</button>)}</div>
          <Link className="btn" href={`/signal/${id}`}>Signal analysis</Link><Link className="btn pri" href={`/twin/${id}`}>Open 3D twin →</Link></>} />
      {inc && <Link href={`/incidents/${inc.id}`} className="card" style={{ borderColor: "rgba(239,68,68,.5)", background: "linear-gradient(90deg,rgba(239,68,68,.12),#0C131F)", display: "flex", alignItems: "center", gap: 12 }}><span className="tag t-crit">{inc.id}</span><b>{inc.title}</b><span className="muted">· likely {inc.hypsAtOpen[0]?.label.toLowerCase()}</span><span style={{ marginLeft: "auto", color: "#FCA5A5", fontWeight: 600 }}>Investigate →</span></Link>}
      <div className="row stack" style={{ minHeight: 330 }}>
        <div className="card glow" style={{ flex: 1.25, padding: 0, minHeight: 330, background: "radial-gradient(ellipse at 50% 60%,#10253A,#0A111C 70%)" }}>
          <div className="ct" style={{ position: "absolute", left: 16, top: 14, zIndex: 2 }}>Digital twin · real-time state</div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={crit ? "/img/rig_twin_alert.png" : "/img/rig_twin_normal.png"} alt="3D render of the test rig" style={{ position: "absolute", left: "50%", top: "55%", transform: "translate(-50%,-50%)", width: "96%" }} />
          {[["ADXL345 · accel", 47, 33], ["DS18B20 · temp", 28, 31], ["Hall · RPM", 70, 57], ["ESP32 node", 36, 67]].map(([t, x, y]) => <div key={t as string} style={{ position: "absolute", left: `${x}%`, top: `${y}%`, fontSize: 10.5, background: "rgba(7,11,18,.85)", border: "1px solid rgba(34,211,238,.35)", color: "#A5F3FC", borderRadius: 6, padding: "3px 7px" }}>● {t}</div>)}
          <div style={{ position: "absolute", left: 16, bottom: 12, display: "flex", gap: 6, flexWrap: "wrap" }}>
            <span className="pill">Shaft {(r.rpm / 60).toFixed(1)} Hz</span><span className="pill">Supply {r.voltage.toFixed(2)} V</span><span className="pill">Power {r.power.toFixed(1)} W</span>
          </div>
        </div>
        <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          {tile("Vibration RMS", r.x.velRms.toFixed(2), "mm/s", last60.map((p) => p.velX), "#22D3EE", zt)}
          {tile("Bearing temp", r.tempBearing.toFixed(1), "°C", last60.map((p) => p.tempBearing), "#F59E0B", r.tempBearing > 60 ? ["t-crit", "Alarm"] : r.tempBearing > b.temp_bearing + 5 ? ["t-warn", "Rising"] : ["t-ok", "Normal"])}
          {tile("Motor current", r.current.toFixed(2), "A", last60.map((p) => p.current), "#8B5CF6", r.current > b.current * 1.3 ? ["t-warn", "High"] : ["t-ok", "Normal"])}
          {tile("Speed", r.rpm.toFixed(0), "RPM", last60.map((p) => p.rpm), "#3B82F6", ["t-info", `Setpoint ${a.def.setpoint.toLocaleString()}`])}
          <div className="card" style={{ gridColumn: "span 2", display: "flex", alignItems: "center", gap: 18 }}>
            <Ring size={118} pct={a.health} color={healthColor(a.health)} label={a.health.toFixed(0)} sub="health" />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="ct">Anomaly score · {a.anomaly.score.toFixed(2)} <span className="r">threshold 0.62</span></div>
              <div className="bar" style={{ marginTop: 6, height: 8 }}><i style={{ width: `${a.anomaly.score * 100}%`, background: a.anomaly.score > 0.62 ? "#EF4444" : a.anomaly.score > 0.4 ? "#F59E0B" : "#22C55E" }} /></div>
              <div className="muted" style={{ fontSize: 12, marginTop: 8, lineHeight: 1.5 }}>Top drivers: {top.map((c) => `${c.key} (${c.z > 0 ? "+" : ""}${c.z.toFixed(1)}σ)`).join(", ")}</div>
              <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                <span className="tag" style={{ background: `${ZONE_COLOR[a.zone]}22`, color: ZONE_COLOR[a.zone] }}>{ZONE_LABEL[a.zone]}</span>
                {(["vib", "thermal", "current", "model"] as const).map((k) => <span key={k} className="tag t-mute">{k} −{(a.healthParts[k] * { vib: 35, thermal: 25, current: 15, model: 25 }[k]).toFixed(0)}</span>)}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="row stack">
        <div className="card" style={{ flex: 1.8 }}>
          <div className="ct">Vibration RMS (mm/s) and bearing temperature (°C, right scale)<span className="r">1 s resolution</span></div>
          <LineChart height={210} ymin={0} ymax={6} series={[{ values: hs.map((p) => p.velX), color: "#22D3EE", area: true }, { values: hs.map((p) => (p.tempBearing - 30) / 6), color: "#F59E0B", dashed: true, width: 1.5 }]}
            thresholds={[{ value: 1.8, color: "#F59E0B", label: "Zone C · 1.8" }, { value: 4.5, color: "#EF4444", label: "Zone D · 4.5" }]} xlabels={[`−${range / 60} min`, "", "", "", "now"]} fmt={(v) => v.toFixed(0)} />
          <div className="dim" style={{ fontSize: 11 }}>Dashed line: temperature mapped as (°C − 30)/6 on the left axis (e.g. 2 = 42 °C).</div>
        </div>
        <div className="card fixed" style={{ width: 340 }}>
          <div className="ct">Try it · this asset</div>
          <div style={{ marginTop: 10 }}><DemoPanel fixedAsset={id} /></div>
        </div>
      </div>
      <div className="card">
        <div className="ct">Event timeline</div>
        {events.length === 0 && <div className="dim" style={{ marginTop: 8 }}>No events yet for this asset.</div>}
        {events.map((ev, i) => <div key={i} style={{ display: "grid", gridTemplateColumns: "80px 90px 1fr", gap: 10, padding: "8px 0", borderBottom: "1px solid rgba(28,41,64,.6)", fontSize: 12.5 }}><span className="mono dim">{hhmmss(ev.t)}</span><span className="tag t-mute" style={{ justifySelf: "start" }}>{ev.kind}</span><span>{ev.text} <span className="dim">· {ago(ev.t, e.clock)}</span></span></div>)}
      </div>
    </>
  );
}
