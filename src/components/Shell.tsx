"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { getEngine, useEngine, useTick } from "@/lib/store";
import { Icon } from "./icons";
import { DemoPanel } from "./DemoPanel";

export const REPO_URL = "https://github.com/amrasy9am-sudo/nexustwin";

const NAV: [string, [string, string, string, boolean?][]][] = [
  ["Operate", [["home", "Command Center", "/"], ["list", "Assets", "/assets"], ["cube", "Digital Twin", "/twin/rig-01"], ["wave", "Signal Analysis", "/signal/rig-01"], ["bell", "Alerts & Incidents", "/alerts"]]],
  ["Intelligence", [["flask", "What-If Simulator", "/whatif"], ["brain", "Predictive Maintenance", "/modules/predictive-maintenance", true], ["chat", "AI Copilot", "/modules/ai-copilot", true]]],
  ["Manage", [["tool", "Work Orders", "/modules/work-orders", true], ["doc", "Reports", "/modules/reports", true], ["chip", "Devices & Firmware", "/modules/devices", true], ["model", "ML Models", "/modules/ml-models", true], ["heart", "System Health", "/modules/system-health", true], ["gear", "Settings", "/modules/settings", true]]],
  ["Project", [["info", "About this project", "/about"]]],
];

function SimLoop() {
  const bump = useTick((s) => s.bump);
  useEffect(() => {
    const id = setInterval(() => { getEngine().step(); bump(); }, 1000);
    return () => clearInterval(id);
  }, [bump]);
  return null;
}

function Toasts() {
  const e = useEngine();
  const seen = useRef<Set<string>>(new Set(e.incidents.map((i) => i.id)));
  const [list, setList] = useState<{ id: string; text: string; asset: string; t: number }[]>([]);
  const tick = useTick((s) => s.tick);
  useEffect(() => {
    const fresh = e.incidents.filter((inc) => !seen.current.has(inc.id));
    fresh.forEach((inc) => seen.current.add(inc.id));
    setList((l) => {
      const kept = l.filter((x) => Date.now() - x.t < 9000);
      if (fresh.length === 0 && kept.length === l.length) return l;
      return [...kept, ...fresh.map((inc) => ({ id: inc.id, text: inc.title, asset: inc.asset, t: Date.now() }))];
    });
  }, [tick, e]);
  return (
    <div className="toast">
      {list.map((x) => (
        <Link key={x.id} href={`/incidents/${x.id}`}>
          <div><div style={{ fontWeight: 700, color: "#FCA5A5", fontSize: 12 }}>● New incident {x.id}</div><div style={{ fontWeight: 600, marginTop: 2 }}>{x.text}</div><div className="dim" style={{ fontSize: 11 }}>{x.asset} · click to investigate →</div></div>
        </Link>
      ))}
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [demo, setDemo] = useState(false);
  useEffect(() => { getEngine(); setReady(true); }, []);
  const path = usePathname();
  if (!ready) {
    return <div style={{ height: "100vh", display: "grid", placeItems: "center" }}><div style={{ textAlign: "center" }}><div className="logo" style={{ margin: "0 auto 14px", width: 40, height: 40 }}><i /></div><div className="muted">Starting simulator · learning baselines…</div></div></div>;
  }
  return (
    <div className="app">
      <SimLoop />
      <Sidebar path={path} />
      <main className="main">
        <div className="top">
          <Crumb path={path} />
          <span className="pill sim" title="No hardware is connected to this public demo. Data comes from a physics-based simulator running in your browser."><span className="dot" />SIMULATED · physics-based simulator</span>
          <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
            <button className="btn vio" onClick={() => setDemo(true)}><Icon name="bolt" size={14} /> Demo controls · inject a fault</button>
            <a className="btn" href={REPO_URL} target="_blank" rel="noreferrer"><Icon name="github" size={14} /> GitHub</a>
          </div>
        </div>
        <div className="mobile-note" style={{ padding: "10px 22px", background: "rgba(139,92,246,.1)", borderBottom: "1px solid #1C2940", fontSize: 12 }}>Best viewed on a desktop screen. <Link href="/about" style={{ color: "#A5F3FC" }}>About this project →</Link></div>
        <div className="content">{children}</div>
      </main>
      {demo && <DemoPanel onClose={() => setDemo(false)} />}
      <Toasts />
    </div>
  );
}

function Sidebar({ path }: { path: string }) {
  const e = useEngine();
  const open = e.alerts.filter((a) => a.status !== "resolved").length;
  return (
    <aside className="side">
      <Link href="/" className="brand"><div className="logo"><i /></div><div><b>NexusTwin</b><small>Industrial Intelligence</small></div></Link>
      {NAV.map(([h, items]) => (
        <div key={h}>
          <div className="navh">{h}</div>
          {items.map(([ic, label, href, soon]) => {
            const sec = "/" + href.split("/")[1];
            const on = href === "/" ? path === "/" : href.startsWith("/modules") ? path === href : path.startsWith(sec) || (sec === "/alerts" && path.startsWith("/incidents"));
            return (
              <Link key={label} href={href} className={`nav ${on ? "on" : ""}`}>
                <Icon name={ic} />{label}
                {label === "Alerts & Incidents" && open > 0 && <span className="bd">{open}</span>}
                {soon && <span className="soon">SOON</span>}
              </Link>
            );
          })}
        </div>
      ))}
      <div className="sidefoot">
        <div style={{ color: "#8193AD", fontWeight: 600 }}>Built by Mohamad Amirul Asyraf</div>
        v0.1 · public demo · <Link href="/about" style={{ color: "#A5F3FC" }}>how it works</Link>
      </div>
    </aside>
  );
}

function Crumb({ path }: { path: string }) {
  const parts = path.split("/").filter(Boolean);
  const names: Record<string, string> = { assets: "Assets", twin: "Digital Twin", signal: "Signal Analysis", alerts: "Alerts & Incidents", incidents: "Incidents", whatif: "What-If Simulator", modules: "Modules", about: "About" };
  if (parts.length === 0) return <div className="crumb">Operate / <b>Command Center</b></div>;
  return <div className="crumb">{parts.map((p, i) => <span key={i}>{i > 0 && " / "}{i === parts.length - 1 ? <b>{names[p] ?? p}</b> : names[p] ?? p}</span>)}</div>;
}
