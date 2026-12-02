"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useEngine } from "@/lib/store";
import { Spark } from "@/components/charts";
import { Header, HealthBar, StatusTag, ago } from "@/components/ui";
import { ZONE_COLOR } from "@/lib/iso";

type SortKey = "health" | "id" | "vib" | "temp";

export default function Assets() {
  const e = useEngine();
  const router = useRouter();
  const [sort, setSort] = useState<SortKey>("health");
  const [q, setQ] = useState("");
  const rows = e.assets
    .filter((a) => (a.def.id + a.def.name + a.def.type + a.def.location).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => sort === "health" ? a.health - b.health : sort === "vib" ? b.last.x.velRms - a.last.x.velRms : sort === "temp" ? b.last.tempBearing - a.last.tempBearing : a.def.id.localeCompare(b.def.id));
  const avg = e.assets.reduce((s, a) => s + a.health, 0) / e.assets.length;
  return (
    <>
      <Header title="Assets" sub="Registry of monitored machines · click a row for live detail" />
      <div className="row wrap">
        {[["Total assets", e.assets.length], ["Physical twin available", "1 (rig-01)"], ["Streaming (simulated)", e.assets.length], ["Average health", avg.toFixed(1)], ["Need attention", e.assets.filter((a) => a.status !== "ok").length]].map(([l, v]) => (
          <div key={l as string} className="card" style={{ flex: 1, minWidth: 160, padding: "12px 16px" }}><div className="ct">{l}</div><div style={{ fontSize: 22, fontWeight: 700, marginTop: 6 }}>{v}</div></div>
        ))}
      </div>
      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        <div style={{ display: "flex", gap: 8, padding: "12px 14px", borderBottom: "1px solid #1C2940", alignItems: "center", flexWrap: "wrap" }}>
          <input placeholder="Search assets…" value={q} onChange={(ev) => setQ(ev.target.value)} style={{ height: 32, background: "#0C131F", border: "1px solid #1C2940", borderRadius: 9, padding: "0 12px", color: "#E6EDF7", width: 240 }} />
          <span className="dim" style={{ marginLeft: 8 }}>Sort by</span>
          <div className="seg">{(["health", "vib", "temp", "id"] as SortKey[]).map((k) => <button key={k} className={sort === k ? "on" : ""} onClick={() => setSort(k)}>{{ health: "Health ↑", vib: "Vibration ↓", temp: "Temperature ↓", id: "ID" }[k]}</button>)}</div>
          <span className="dim" style={{ marginLeft: "auto" }}>{rows.length} results</span>
        </div>
        <table>
          <thead><tr><th>Asset ID</th><th>Name</th><th>Location</th><th>Status</th><th>Health</th><th>Vibration · 5 min</th><th>Vib RMS</th><th>ISO zone</th><th>Bearing temp</th><th>Speed</th><th>Node</th><th>Last seen</th></tr></thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.def.id} className="click" onClick={() => router.push(`/assets/${a.def.id}`)}>
                <td><span className="mono" style={{ color: "#22D3EE" }}>{a.def.id}</span></td>
                <td><b>{a.def.name}</b><div className="dim" style={{ fontSize: 11 }}>{a.def.type}{a.def.hardware ? " · physical twin" : ""}</div></td>
                <td className="muted">{a.def.location}</td>
                <td><StatusTag s={a.status} /></td>
                <td><HealthBar h={a.health} width={70} /></td>
                <td><Spark values={a.history.slice(-300).filter((_, i) => i % 5 === 0).map((p) => p.velX)} color={a.status === "crit" ? "#EF4444" : a.status === "warn" ? "#F59E0B" : "#22D3EE"} w={100} /></td>
                <td>{a.last.x.velRms.toFixed(2)} mm/s</td>
                <td><span style={{ color: ZONE_COLOR[a.zone], fontWeight: 700 }}>{a.zone}</span></td>
                <td>{a.last.tempBearing.toFixed(1)} °C</td>
                <td>{a.last.rpm.toFixed(0)} RPM</td>
                <td className="mono dim" style={{ fontSize: 11 }}>{a.def.node}</td>
                <td className="muted">{ago(a.last.t, e.clock)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
