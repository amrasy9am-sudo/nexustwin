"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEngine } from "@/lib/store";
import { Bars, LineChart } from "@/components/charts";
import { Header, Kpi, StatusTag, ago, healthColor } from "@/components/ui";
import { STATUS_LABEL } from "@/lib/iso";

const POS: Record<string, [number, number]> = { "rig-01": [24, 47], "rig-02": [49, 28], "rig-03": [26, 77], "rig-04": [76, 39], "rig-05": [57, 61], "rig-06": [84, 70] };
const SC = { ok: "t-ok", warn: "t-warn", crit: "t-crit" } as const;
const COLORS = ["#22D3EE", "#8B5CF6", "#F59E0B", "#3B82F6", "#EF4444", "#22C55E"];

export default function CommandCenter() {
  const e = useEngine();
  const router = useRouter();
  const A = e.assets;
  const fleetHealth = A.reduce((s, a) => s + a.health, 0) / A.length;
  const open = e.alerts.filter((a) => a.status !== "resolved");
  const crit = open.filter((a) => a.severity === "crit").length;
  const worst = [...A].sort((a, b) => a.health - b.health)[0];
  const atRisk = A.filter((a) => a.status !== "ok").length;
  const energy = A.reduce((s, a) => s + a.last.power, 0);
  const win = 600;
  const feed = e.events.slice(0, 7);
  const ec: Record<string, string> = { fault: "#3B82F6", setpoint: "#3B82F6", alert: "#F59E0B", incident: "#EF4444", fix: "#22C55E", system: "#8193AD" };
  const hourly = A[0].energyHourly.map((_, i) => A.reduce((s, a) => s + a.energyHourly[i], 0));
  return (
    <>
      <Header title="Command Center" sub={`Seri Manjung Lab (simulated) · ${A.length} assets · updated every second`}
        right={<><Link className="btn" href="/about">How it works</Link><Link className="btn pri" href={`/twin/${worst.def.id}`}>Open worst asset in 3D →</Link></>} />
      <div className="row wrap">
        <Kpi label="Fleet health index" value={fleetHealth.toFixed(1)} unit="/100" delta={`worst: ${worst.def.id} · ${worst.health.toFixed(0)}`} cls={fleetHealth > 85 ? "up" : "wa"} />
        <Kpi label="Assets streaming" value={A.length} unit={`/ ${A.length}`} delta="● 1 Hz features · 1.6 kHz raw" cls="up" />
        <Kpi label="Open alerts" value={open.length} delta={`${crit} critical · ${open.length - crit} warning`} cls={crit ? "dn" : open.length ? "wa" : "up"} />
        <Kpi label="Assets needing attention" value={atRisk} unit="asset(s)" delta={atRisk ? A.filter((a) => a.status !== "ok").map((a) => a.def.id).join(", ") : "all healthy"} cls={atRisk ? "wa" : "up"} />
        <Kpi label="Fleet power now" value={energy.toFixed(1)} unit="W" delta="from INA219 current × voltage" cls="up" />
      </div>
      <div className="row stack" style={{ minHeight: 400 }}>
        <div className="card glow" style={{ flex: 1, padding: 0, minHeight: 400, background: "radial-gradient(ellipse at 50% 55%,#10233A,#0A111C 72%)" }}>
          <div className="ct" style={{ position: "absolute", left: 16, top: 14, zIndex: 3 }}>Plant floor · live status</div>
          <div className="pill" style={{ position: "absolute", right: 14, top: 12, zIndex: 3 }}>Click a machine</div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/plant_floor.png" alt="Isometric plant floor with six machines" style={{ position: "absolute", left: "50%", top: "53%", transform: "translate(-50%,-50%)", width: "112%", maxWidth: "none" }} />
          {A.map((a) => {
            const [x, y] = POS[a.def.id];
            return (
              <Link key={a.def.id} href={`/assets/${a.def.id}`} style={{ position: "absolute", left: `${x}%`, top: `${y}%`, transform: "translate(-50%,-100%)", background: "rgba(7,11,18,.85)", border: `1px solid ${a.status === "crit" ? "rgba(239,68,68,.7)" : "#1C2940"}`, borderRadius: 8, padding: "5px 8px", fontSize: 11, zIndex: 4, boxShadow: a.status === "crit" ? "0 0 20px rgba(239,68,68,.5)" : undefined }}>
                <b>{a.def.id}</b> <span className={`tag ${SC[a.status]}`} style={{ marginLeft: 4 }}>{STATUS_LABEL[a.status]}</span>
                <div className="dim" style={{ fontSize: 10 }}>{a.def.name} · {a.last.x.velRms.toFixed(2)} mm/s</div>
              </Link>
            );
          })}
        </div>
        <div className="card fixed" style={{ width: 330 }}>
          <div className="ct">Live event feed<Link href="/alerts" className="r">All alerts →</Link></div>
          {feed.map((ev, i) => (
            <div key={i} style={{ display: "flex", gap: 10, padding: "9px 0", borderBottom: "1px solid rgba(28,41,64,.6)" }}>
              <span className="dot" style={{ background: ec[ev.kind], marginTop: 5, boxShadow: `0 0 0 3px ${ec[ev.kind]}33` }} />
              <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 600, fontSize: 12.5, lineHeight: 1.35 }}>{ev.text}</div><div className="dim" style={{ fontSize: 11 }}>{ev.asset} · {ago(ev.t, e.clock)}</div></div>
            </div>
          ))}
          <div className="dim" style={{ fontSize: 11, marginTop: 10 }}>Tip: a loosening bolt is scripted on rig-05 about a minute after you open the page. Or use <b>Demo controls</b>.</div>
        </div>
        <div className="card fixed" style={{ width: 260 }}>
          <div className="ct">Asset health index</div>
          {A.map((a) => (
            <div key={a.def.id} onClick={() => router.push(`/assets/${a.def.id}`)} style={{ cursor: "pointer", display: "grid", gridTemplateColumns: "52px 1fr 34px", gap: 10, alignItems: "center", marginTop: 11, fontSize: 12 }}>
              <span className="muted">{a.def.id}</span><div className="bar"><i style={{ width: `${a.health}%`, background: healthColor(a.health) }} /></div><b style={{ textAlign: "right" }}>{a.health.toFixed(0)}</b>
            </div>
          ))}
          <div className="dim" style={{ fontSize: 10.5, marginTop: 14, lineHeight: 1.5 }}>H = 100 − (35·vibration + 25·thermal + 15·current + 25·model) severity terms. Each part is shown on the asset page.</div>
          <div style={{ marginTop: 14 }}>{A.filter((a) => a.status !== "ok").map((a) => <div key={a.def.id} style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 6, fontSize: 12 }}><StatusTag s={a.status} /><Link href={`/assets/${a.def.id}`}>{a.def.id}</Link></div>)}</div>
        </div>
      </div>
      <div className="row stack">
        <div className="card" style={{ flex: 1.6 }}>
          <div className="ct">Vibration RMS · all assets · last 10 min (mm/s)<span className="r">ISO 10816-1 class I zone limits</span></div>
          <LineChart height={210} ymin={0} ymax={6} series={A.map((a, k) => ({ values: a.history.slice(-win).filter((_, i) => i % 3 === 0).map((p) => p.velX), color: COLORS[k], width: 1.5 }))}
            thresholds={[{ value: 1.8, color: "#F59E0B", label: "Zone C · 1.8" }, { value: 4.5, color: "#EF4444", label: "Zone D · 4.5" }]} xlabels={["−10 min", "−7.5", "−5", "−2.5", "now"]} fmt={(v) => v.toFixed(0)} />
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 4 }}>{A.map((a, k) => <span key={a.def.id} className="dim" style={{ fontSize: 11 }}><span className="dot" style={{ background: COLORS[k], marginRight: 5 }} />{a.def.id}</span>)}</div>
        </div>
        <div className="card" style={{ flex: 1 }}>
          <div className="ct">Fleet power · last 24 min (W)<span className="r">1-minute averages</span></div>
          <Bars height={210} values={hourly} colors={hourly.map((_, i) => (i > 20 ? "#22D3EE" : "#3B82F6"))} labels={["−24", "−18", "−12", "−6", "now"]} />
        </div>
      </div>
    </>
  );
}
