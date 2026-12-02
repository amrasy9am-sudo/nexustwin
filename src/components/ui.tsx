"use client";
import type { ReactNode } from "react";
import { ISO_I, STATUS_LABEL, ZONE_COLOR, zoneOf, type Status } from "@/lib/iso";
import type { Severity } from "@/lib/engine";

export const STATUS_TAG: Record<Status, string> = { ok: "t-ok", warn: "t-warn", crit: "t-crit" };
export const SEV_TAG: Record<Severity, [string, string]> = { crit: ["t-crit", "Critical"], warn: ["t-warn", "Warning"], info: ["t-info", "Info"] };
export const healthColor = (h: number) => (h >= 80 ? "#22C55E" : h >= 60 ? "#F59E0B" : "#EF4444");

export function StatusTag({ s }: { s: Status }) {
  const icon = s === "ok" ? "●" : s === "warn" ? "▲" : "■";
  return <span className={`tag ${STATUS_TAG[s]}`}>{icon} {STATUS_LABEL[s]}</span>;
}
export function SevTag({ s }: { s: Severity }) {
  return <span className={`tag ${SEV_TAG[s][0]}`}>● {SEV_TAG[s][1]}</span>;
}

export function Header({ title, sub, right }: { title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="row wrap" style={{ alignItems: "flex-end", rowGap: 10 }}>
      <div style={{ minWidth: 0 }}>
        <div className="h1">{title}</div>
        {sub && <div className="sub">{sub}</div>}
      </div>
      <div style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>{right}</div>
    </div>
  );
}

export function Kpi({ label, value, unit, delta, cls, extra }: { label: string; value: ReactNode; unit?: string; delta?: ReactNode; cls?: string; extra?: ReactNode }) {
  return (
    <div className="card kpi" style={{ flex: 1, minWidth: 170 }}>
      <div className="ct">{label}{extra}</div>
      <div className="v">{value}{unit && <small>{unit}</small>}</div>
      {delta && <div className={`delta ${cls ?? ""}`}>{delta}</div>}
    </div>
  );
}

export function HealthBar({ h, width = 80 }: { h: number; width?: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div className="bar" style={{ width }}><i style={{ width: `${h}%`, background: healthColor(h) }} /></div>
      <b>{h.toFixed(0)}</b>
    </div>
  );
}

/** ISO 10816-1 class I severity bar with marker (scale 0–8 mm/s). */
export function IsoBar({ v }: { v: number }) {
  const max = 8, pos = Math.min(98, (v / max) * 100);
  const segs: [number, string][] = [[ISO_I.AB, "#22C55E"], [ISO_I.BC - ISO_I.AB, "#84CC16"], [ISO_I.CD - ISO_I.BC, "#F59E0B"], [max - ISO_I.CD, "#EF4444"]];
  return (
    <div>
      <div style={{ display: "flex", gap: 2, marginTop: 8 }}>
        {segs.map(([w, c], i) => <div key={i} style={{ flex: w, background: c, height: 10, borderRadius: i === 0 ? "5px 0 0 5px" : i === 3 ? "0 5px 5px 0" : 0 }} />)}
      </div>
      <div style={{ position: "relative", height: 16 }}>
        <div style={{ position: "absolute", left: `${pos}%`, transform: "translateX(-50%)", fontSize: 10.5, fontWeight: 700, color: ZONE_COLOR[zoneOf(v)] }}>▲ {v.toFixed(2)}</div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10 }} className="dim"><span>A · 0</span><span>B · 0.71</span><span>C · 1.8</span><span>D · 4.5</span><span>8 mm/s</span></div>
    </div>
  );
}

export const ago = (t: number, now: number) => {
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return `${s} s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  return `${Math.floor(s / 3600)} h ago`;
};
export const hhmmss = (t: number) => new Date(t).toLocaleTimeString("en-GB", { hour12: false });
