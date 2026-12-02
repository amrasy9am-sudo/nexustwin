"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useEngine } from "@/lib/store";
import { LineChart, Spectrum, Waterfall } from "@/components/charts";
import { Header, StatusTag, hhmmss } from "@/components/ui";
import { DF, FS } from "@/lib/dsp";

export default function SignalView({ id }: { id: string }) {
  const e = useEngine();
  const router = useRouter();
  const [maxHz, setMaxHz] = useState(400);
  const a = e.get(id);
  if (!a) return <div className="card">Unknown asset.</div>;
  const r = a.last, b = a.baseline.mu;
  const wave = Array.from(a.wave.slice(0, 480));
  const wf = a.waterfall.slice(-144);
  const tag = (v: number, warn: number, crit: number) => (v > crit ? "t-crit" : v > warn ? "t-warn" : "t-ok");
  const feats: [string, string, string][] = [
    ["RMS velocity (10–800 Hz)", `${r.x.velRms.toFixed(2)} mm/s`, tag(r.x.velRms, 1.8, 4.5)],
    ["Acceleration RMS", `${r.x.accRms.toFixed(3)} g`, "t-mute"],
    ["Peak acceleration", `${r.x.peak.toFixed(3)} g`, "t-mute"],
    ["Crest factor", r.x.crest.toFixed(2), tag(r.x.crest, 3, 5)],
    ["Kurtosis", r.x.kurt.toFixed(2), tag(r.x.kurt, 3.5, 6)],
    ["1× amplitude (RMS)", `${r.x.a1x.toFixed(2)} mm/s`, tag(r.x.a1x / Math.max(b.amp_1x, 0.05), 1.4, 2.5)],
    ["2× amplitude (RMS)", `${r.x.a2x.toFixed(2)} mm/s`, tag(r.x.a2x / Math.max(b.amp_2x, 0.05), 1.6, 3)],
    ["3× amplitude (RMS)", `${r.x.a3x.toFixed(2)} mm/s`, tag(r.x.a3x / Math.max(b.amp_3x, 0.05), 1.8, 3.5)],
    ["Envelope band 1–5 kHz", "n/a (fs 1.6 kHz)", "t-mute"],
  ];
  return (
    <>
      <Header title={<>Signal Analysis · {a.def.id} · radial (x) <span style={{ verticalAlign: "middle" }}><StatusTag s={a.status} /></span></>}
        sub={`Window ${1024} samples · fs ${FS.toLocaleString()} Hz · Δf ${DF.toFixed(4)} Hz · Hann window · velocity spectrum · captured ${hhmmss(r.t)}`}
        right={<><select value={id} onChange={(ev) => router.push(`/signal/${ev.target.value}`)}>{e.assets.map((x) => <option key={x.def.id} value={x.def.id}>{x.def.id} · {x.def.name}</option>)}</select>
          <div className="seg">{[200, 400, 800].map((m) => <button key={m} className={maxHz === m ? "on" : ""} onClick={() => setMaxHz(m)}>0–{m} Hz</button>)}</div></>} />
      <div className="card">
        <div className="ct">Time waveform · raw acceleration (g) · first 300 ms of the current window</div>
        <LineChart height={160} series={[{ values: wave, color: "#8B5CF6", width: 1.1 }]} xlabels={["0", "75", "150", "225", "300 ms"]} fmt={(v) => v.toFixed(2)} />
      </div>
      <div className="row stack">
        <div className="card" style={{ flex: 1 }}>
          <div className="ct">FFT velocity spectrum (mm/s RMS per bin)<span className="r">Running speed from Hall sensor: {r.rpm.toFixed(0)} RPM = {(r.rpm / 60).toFixed(1)} Hz</span></div>
          <Spectrum bins={a.spec} df={DF} shaftHz={r.rpm / 60} height={250} maxHz={maxHz} />
          <div className="ct" style={{ marginTop: 12 }}>Waterfall · last 12 minutes (one row every 5 s)<span className="r">watch the 1× / harmonics change when you inject a fault</span></div>
          <Waterfall rows={wf.map((w) => w.bins)} df={DF} height={190} maxHz={250} labels={["−12 min", "−9", "−6", "−3", "now"]} />
        </div>
        <div className="fixed" style={{ width: 340, display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="card">
            <div className="ct">Extracted features (same DSP as firmware)</div>
            <table style={{ marginTop: 4 }}><tbody>{feats.map(([l, v, c]) => <tr key={l}><td className="muted" style={{ padding: "6px 6px", whiteSpace: "normal" }}>{l}</td><td style={{ textAlign: "right", padding: "6px 6px" }}><span className={`tag ${c}`}>{v}</span></td></tr>)}</tbody></table>
          </div>
          <div className="card" style={{ flex: 1 }}>
            <div className="ct">Fault-signature match</div>
            {a.hyps.map((hy) => (
              <div key={hy.type} style={{ marginTop: 10, fontSize: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span>{hy.label}</span><b>{(hy.p * 100).toFixed(0)}%</b></div>
                <div className="bar" style={{ marginTop: 5 }}><i style={{ width: `${hy.p * 100}%`, background: hy.p > 0.5 ? "#EF4444" : hy.p > 0.2 ? "#F59E0B" : "#3B82F6" }} /></div>
                <div className="dim" style={{ fontSize: 10.5, marginTop: 3, lineHeight: 1.4 }}>{hy.evidence}</div>
              </div>
            ))}
            <div className="dim" style={{ fontSize: 10.5, marginTop: 12 }}>{a.anomaly.score < 0.62 && a.status === "ok" ? "Machine is healthy: percentages are relative and not meaningful until an anomaly is present." : "Signature rules from vibration-analysis practice. Decision support, not a diagnosis."}</div>
          </div>
        </div>
      </div>
    </>
  );
}
