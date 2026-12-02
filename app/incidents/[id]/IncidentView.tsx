"use client";
import Link from "next/link";
import { useEngine } from "@/lib/store";
import { Spectrum } from "@/components/charts";
import { Header, SevTag, hhmmss } from "@/components/ui";
import { DF } from "@/lib/dsp";
import type { FaultType } from "@/lib/analytics";

const PLAYBOOK: Record<FaultType, string[]> = {
  imbalance: ["Stop the machine safely (setpoint 0 RPM, then E-stop)", "Lock-out / tag-out the supply", "Inspect flywheel for added mass or loose bolts", "Remove mass or perform single-plane balancing", "Restart and verify RMS < 1.8 mm/s for 10 min"],
  looseness: ["Stop the machine and apply lock-out / tag-out", "Check bearing pedestal and base bolts for movement", "Re-torque mounting bolts to specification", "Inspect for cracked welds or worn shims", "Restart and verify harmonics have dropped"],
  misalignment: ["Stop and lock-out the machine", "Check motor bracket shims and coupling condition", "Re-align shafts (straightedge or dial indicator)", "Re-torque motor bracket bolts", "Restart and verify 2×/1× ratio < 0.5"],
  overload: ["Reduce load or stop the machine", "Check friction brake / driven load for binding", "Inspect lubrication", "Check motor current returns to baseline", "Restart and verify temperature trend is flat"],
  bearing: ["Plan bearing replacement", "Order spare KP08 bearing", "Replace at next window", "Verify vibration", "Close with label"],
};

export default function IncidentView({ id }: { id: string }) {
  const e = useEngine();
  const inc = e.incidents.find((i) => i.id === id);
  if (!inc) {
    return <div className="card" style={{ maxWidth: 640 }}><div className="h1">Incident {id} not found</div><div className="muted" style={{ marginTop: 8, lineHeight: 1.6 }}>Incidents live in your browser session (this public demo has no shared backend yet), so they disappear when the page is reloaded. <Link href="/alerts" style={{ color: "#22D3EE" }}>See current incidents →</Link></div></div>;
  }
  const a = e.get(inc.asset)!;
  const ro = inc.readingAtOpen, hy = inc.hypsAtOpen, top = hy[0];
  const live = a.last;
  const steps = PLAYBOOK[top.type];
  const resolved = inc.state === "resolved";
  const summary = `Vibration on ${inc.asset} (${a.def.name}) reached ${ro.x.velRms.toFixed(2)} mm/s RMS (ISO 10816-1 class I, Zone ${ro.x.velRms > 4.5 ? "D" : ro.x.velRms > 1.8 ? "C" : "B"}) at ${hhmmss(inc.openedAt)}, versus a learned baseline of ${a.baseline.mu.vel_x.toFixed(2)} mm/s. The 1× running-speed component was ${ro.x.a1x.toFixed(2)} mm/s (${(ro.x.a1x / Math.max(a.baseline.mu.amp_1x, 0.05)).toFixed(1)}× baseline), 2× was ${ro.x.a2x.toFixed(2)} mm/s and kurtosis ${ro.x.kurt.toFixed(1)}. Bearing temperature was ${ro.tempBearing.toFixed(1)} °C and current ${ro.current.toFixed(2)} A. The pattern best matches ${top.label.toLowerCase()} (${(top.p * 100).toFixed(0)}%): ${top.evidence}.`;
  const maxShare = Math.max(...inc.contribAtOpen.map((c) => Math.abs(c.share)), 0.01);
  return (
    <>
      <Header title={<>{inc.id} · {inc.title} <span style={{ verticalAlign: "middle" }}><SevTag s={inc.severity} /></span> <span className={`tag ${resolved ? "t-ok" : inc.state === "acknowledged" ? "t-warn" : "t-crit"}`} style={{ verticalAlign: "middle" }}>{inc.state}</span></>}
        sub={`${inc.asset} · ${a.def.name} · opened ${hhmmss(inc.openedAt)} · ${inc.alerts.length} alert(s) grouped${inc.owner ? ` · owner ${inc.owner}` : ""}`}
        right={<>
          <Link className="btn" href={`/twin/${inc.asset}`}>View in 3D</Link>
          <button className="btn" disabled={inc.state !== "open"} onClick={() => e.acknowledge(inc.id)}>Acknowledge</button>
          <button className="btn pri" disabled={resolved} onClick={() => e.applyFix(inc.id)}>Apply fix from playbook</button></>} />
      <div className="row stack">
        <div className="card fixed" style={{ width: 330 }}>
          <div className="ct">Timeline</div>
          <div style={{ marginTop: 12 }}>
            {[...inc.timeline].sort((x, y) => x.t - y.t).map((t, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "64px 14px 1fr", gap: 8 }}>
                <span className="mono dim" style={{ fontSize: 11, paddingTop: 1 }}>{hhmmss(t.t)}</span>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}><span className="dot" style={{ background: t.color, marginTop: 4 }} /><div style={{ width: 1, flex: 1, background: "#1C2940", minHeight: 22 }} /></div>
                <div style={{ paddingBottom: 10 }}><div style={{ fontSize: 12.5, fontWeight: 600 }}>{t.text}</div><div className="dim" style={{ fontSize: 11 }}>{t.sub}</div></div>
              </div>
            ))}
          </div>
          <div className="ct" style={{ marginTop: 8 }}>Live now</div>
          <div style={{ fontSize: 12.5, marginTop: 6, lineHeight: 1.7 }}>Vibration <b>{live.x.velRms.toFixed(2)}</b> mm/s · 1× <b>{live.x.a1x.toFixed(2)}</b> · {live.tempBearing.toFixed(1)} °C</div>
          {resolved && <div className="tag t-ok" style={{ marginTop: 10 }}>Resolved · root cause: {inc.rootLabel}</div>}
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 14, minWidth: 0 }}>
          <div className="card ai">
            <div className="ct" style={{ color: "#C4B5FD" }}>Summary<span className="r">generated from incident data by templates · LLM copilot planned for v0.3</span></div>
            <div style={{ fontSize: 13, lineHeight: 1.65, marginTop: 8 }}>{summary} <span style={{ color: "#A5F3FC" }}>Recommended first step: {steps[0].toLowerCase()}.</span></div>
          </div>
          <div className="row stack">
            <div className="card" style={{ flex: 1 }}>
              <div className="ct">Root-cause hypotheses (at detection)</div>
              {hy.map((h) => (
                <div key={h.type} style={{ marginTop: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}><b>{h.label}</b><b>{(h.p * 100).toFixed(0)}%</b></div>
                  <div className="bar" style={{ marginTop: 6, height: 8 }}><i style={{ width: `${h.p * 100}%`, background: h === top ? "#EF4444" : h.p > 0.15 ? "#F59E0B" : "#3B82F6" }} /></div>
                  <div className="dim" style={{ fontSize: 11, marginTop: 4, lineHeight: 1.4 }}>{h.evidence}</div>
                </div>
              ))}
            </div>
            <div className="card" style={{ flex: 1 }}>
              <div className="ct">Why the model flagged it<span className="r">feature contributions (z²)</span></div>
              {inc.contribAtOpen.slice(0, 8).map((c) => (
                <div key={c.key} style={{ display: "grid", gridTemplateColumns: "100px 1fr 46px", gap: 8, alignItems: "center", marginTop: 8, fontSize: 11.5 }}>
                  <span className="mono">{c.key}</span>
                  <div style={{ position: "relative", height: 12 }}><div style={{ position: "absolute", left: "50%", top: -2, bottom: -2, width: 1, background: "#2A3A55" }} />
                    <div style={{ position: "absolute", [c.share > 0 ? "left" : "right"]: "50%", width: `${(Math.abs(c.share) / maxShare) * 50}%`, height: 12, borderRadius: 3, background: c.share > 0 ? "#EF4444" : "#3B82F6" }} /></div>
                  <b style={{ textAlign: "right" }}>{c.z > 0 ? "+" : ""}{c.z.toFixed(1)}σ</b>
                </div>
              ))}
              <div className="dim" style={{ fontSize: 10.5, marginTop: 10 }}>Red: above baseline · blue: below. Bar length = share of the anomaly score.</div>
            </div>
          </div>
        </div>
        <div className="fixed" style={{ width: 320, display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="card"><div className="ct">Spectrum at detection</div><Spectrum bins={inc.specAtOpen} df={DF} shaftHz={ro.rpm / 60} height={170} maxHz={300} /></div>
          <div className="card" style={{ flex: 1 }}>
            <div className="ct">Playbook · {top.type}</div>
            {steps.map((s, i) => (
              <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", marginTop: 9, fontSize: 12.5 }}>
                <span style={{ width: 16, height: 16, flex: "none", borderRadius: 4, border: `1.5px solid ${resolved ? "#22C55E" : "#53627A"}`, background: resolved ? "#22C55E" : "transparent", display: "grid", placeItems: "center", color: "#04121A", fontSize: 11, marginTop: 1 }}>{resolved ? "✓" : ""}</span>{s}
              </div>
            ))}
            <button className="btn pri" style={{ width: "100%", marginTop: 14 }} disabled={resolved} onClick={() => e.applyFix(inc.id)}>{resolved ? "Resolved and verified" : "Apply fix and verify live"}</button>
            <div className="dim" style={{ fontSize: 10.5, marginTop: 8 }}>The incident resolves itself once live readings stay normal for 10 s.</div>
          </div>
        </div>
      </div>
    </>
  );
}
