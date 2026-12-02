"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useEngine } from "@/lib/store";
import { RULES } from "@/lib/engine";
import { Header, Kpi, SevTag, ago, hhmmss } from "@/components/ui";

const ST: Record<string, string> = { active: "t-crit", acknowledged: "t-warn", resolved: "t-ok" };

export default function Alerts() {
  const e = useEngine();
  const router = useRouter();
  const [tab, setTab] = useState<"all" | "open" | "crit" | "resolved">("all");
  const list = e.alerts.filter((a) => tab === "all" || (tab === "open" ? a.status !== "resolved" : tab === "crit" ? a.severity === "crit" : a.status === "resolved"));
  const open = e.alerts.filter((a) => a.status !== "resolved");
  const incOpen = e.incidents.filter((i) => i.state !== "resolved");
  return (
    <>
      <Header title="Alerts & Incidents" sub="Rules engine + anomaly model on the live stream · related alerts are grouped into incidents (same asset, 15-minute window)" />
      <div className="row wrap">
        <Kpi label="Open alerts" value={open.length} delta={`${open.filter((a) => a.severity === "crit").length} critical`} cls={open.length ? "dn" : "up"} />
        <Kpi label="Open incidents" value={incOpen.length} delta={incOpen.map((i) => i.id).join(", ") || "none"} cls={incOpen.length ? "wa" : "up"} />
        <Kpi label="Alerts this session" value={e.alerts.length} delta={`${e.incidents.length} incident(s)`} />
        <Kpi label="Noise reduction" value={e.alerts.length ? Math.round((1 - e.incidents.length / e.alerts.length) * 100) : 0} unit="%" delta="raw alerts → incidents" cls="up" />
      </div>
      {e.incidents.length > 0 && (
        <div className="card" style={{ padding: 0 }}>
          <div className="ct" style={{ padding: "14px 16px 6px" }}>Incidents</div>
          <table><thead><tr><th>Incident</th><th>Title</th><th>Asset</th><th>Severity</th><th>State</th><th>Likely cause (at detection)</th><th>Alerts</th><th>Opened</th><th /></tr></thead>
            <tbody>{e.incidents.map((i) => (
              <tr key={i.id} className="click" onClick={() => router.push(`/incidents/${i.id}`)}>
                <td className="mono" style={{ color: "#A5F3FC" }}>{i.id}</td><td><b>{i.title}</b></td><td className="mono">{i.asset}</td><td><SevTag s={i.severity} /></td>
                <td><span className={`tag ${i.state === "resolved" ? "t-ok" : i.state === "acknowledged" ? "t-warn" : "t-crit"}`}>{i.state}</span></td>
                <td>{i.hypsAtOpen[0]?.label} <span className="dim">({((i.hypsAtOpen[0]?.p ?? 0) * 100).toFixed(0)}%)</span></td><td>{i.alerts.length}</td><td className="muted">{ago(i.openedAt, e.clock)}</td><td style={{ color: "#22D3EE" }}>Open →</td>
              </tr>))}</tbody></table>
        </div>
      )}
      <div className="row stack">
        <div className="card" style={{ flex: 1, padding: 0, overflowX: "auto" }}>
          <div style={{ display: "flex", padding: "8px 14px", borderBottom: "1px solid #1C2940", alignItems: "center", gap: 8 }}>
            <div className="seg">{([["all", `All (${e.alerts.length})`], ["open", `Open (${open.length})`], ["crit", "Critical"], ["resolved", "Resolved"]] as const).map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}</div>
          </div>
          <table><thead><tr><th>Severity</th><th>Rule</th><th>Description</th><th>Asset</th><th>Value</th><th>Fired</th><th>Status</th><th>Incident</th></tr></thead>
            <tbody>
              {list.length === 0 && <tr><td colSpan={8} className="dim" style={{ padding: 20, whiteSpace: "normal" }}>No alerts yet. A scripted fault develops on rig-05 about a minute after you open the demo, or inject one now with <b>Demo controls</b> (top right).</td></tr>}
              {list.map((a) => (
                <tr key={a.id}>
                  <td><SevTag s={a.severity} /></td><td className="mono" style={{ fontSize: 11.5, color: "#A5F3FC" }}>{a.rule}</td><td style={{ whiteSpace: "normal", minWidth: 220 }}>{a.desc}</td><td className="mono">{a.asset}</td>
                  <td><b>{a.value.toFixed(2)}</b> <span className="dim">{a.unit}</span></td><td className="muted">{hhmmss(a.firedAt)}</td>
                  <td><span className={`tag ${ST[a.status]}`}>{a.status}</span></td><td>{a.incidentId ? <Link href={`/incidents/${a.incidentId}`} style={{ color: "#22D3EE" }}>{a.incidentId}</Link> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card fixed" style={{ width: 340 }}>
          <div className="ct">Active rule set ({RULES.length})</div>
          {RULES.map((r) => (
            <div key={r.id} style={{ padding: "9px 0", borderBottom: "1px solid rgba(28,41,64,.6)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><span className="mono" style={{ fontSize: 11.5, color: "#A5F3FC" }}>{r.id}</span><SevTag s={r.severity} /></div>
              <div className="dim" style={{ fontSize: 11.5, marginTop: 3 }}>{r.desc}</div>
            </div>
          ))}
          <div className="dim" style={{ fontSize: 11, marginTop: 10, lineHeight: 1.5 }}>Every rule has a hold time, a 2-minute cooldown and auto-clear after 10 s below threshold.</div>
        </div>
      </div>
    </>
  );
}
