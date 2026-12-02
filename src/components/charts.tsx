"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

export function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver((e) => setW(Math.max(120, Math.floor(e[0].contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

export interface Series { values: number[]; color: string; width?: number; dashed?: boolean; area?: boolean; name?: string }
export interface Threshold { value: number; color: string; label: string }

export function LineChart({ series, height = 200, ymin, ymax, xlabels, thresholds = [], fmt = (v: number) => v.toFixed(0), band, marker }: {
  series: Series[]; height?: number; ymin?: number; ymax?: number; xlabels?: string[]; thresholds?: Threshold[]; fmt?: (v: number) => string;
  band?: { lo: number[]; hi: number[]; color: string }; marker?: { index: number; color: string };
}) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const L = 38, R = 10, T = 10, B = xlabels ? 20 : 8;
  const all = series.flatMap((s) => s.values).filter(Number.isFinite);
  let lo = ymin ?? Math.min(...all), hi = ymax ?? Math.max(...all);
  if (!Number.isFinite(lo)) { lo = 0; hi = 1; }
  if (hi - lo < 1e-9) hi = lo + 1;
  const pw = w - L - R, ph = height - T - B;
  const X = (i: number, n: number) => L + (n <= 1 ? 0 : (pw * i) / (n - 1));
  const Y = (v: number) => T + ph * (1 - (Math.min(Math.max(v, lo), hi) - lo) / (hi - lo));
  const grid = 4;
  return (
    <div ref={ref} style={{ width: "100%" }}>
      <svg width={w} height={height}>
        <defs>
          {series.map((s, k) => (
            <linearGradient key={k} id={`g${k}${s.color.slice(1)}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={s.color} stopOpacity=".28" /><stop offset="1" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {Array.from({ length: grid + 1 }, (_, g) => {
          const v = lo + ((hi - lo) * g) / grid, y = Y(v);
          return <g key={g}><line x1={L} x2={w - R} y1={y} y2={y} stroke="#1C2940" strokeDasharray={g ? "3 4" : undefined} /><text x={L - 6} y={y + 3.5} fill="#53627A" fontSize="10" textAnchor="end">{fmt(v)}</text></g>;
        })}
        {xlabels?.map((lab, k) => (
          <text key={k} x={L + (pw * k) / (xlabels.length - 1)} y={height - 5} fill="#53627A" fontSize="10" textAnchor={k === 0 ? "start" : k === xlabels.length - 1 ? "end" : "middle"}>{lab}</text>
        ))}
        {band && band.lo.length > 1 && (
          <path d={"M" + band.lo.map((v, i) => `${X(i, band.lo.length)},${Y(v)}`).join(" L") + " L" + band.hi.map((v, i) => `${X(i, band.hi.length)},${Y(v)}`).reverse().join(" L") + "Z"} fill={band.color} opacity=".15" />
        )}
        {thresholds.map((t) => (
          <g key={t.label}><line x1={L} x2={w - R} y1={Y(t.value)} y2={Y(t.value)} stroke={t.color} strokeDasharray="5 4" strokeWidth="1.2" />
            <text x={w - R - 4} y={Y(t.value) - 4} fill={t.color} fontSize="10" fontWeight="600" textAnchor="end">{t.label}</text></g>
        ))}
        {series.map((s, k) => {
          const n = s.values.length;
          if (n < 2) return null;
          const pts = s.values.map((v, i) => `${X(i, n).toFixed(1)},${Y(v).toFixed(1)}`).join(" L");
          return (
            <g key={k}>
              {s.area && <path d={`M${X(0, n)},${T + ph} L${pts} L${X(n - 1, n)},${T + ph}Z`} fill={`url(#g${k}${s.color.slice(1)})`} />}
              <path d={`M${pts}`} fill="none" stroke={s.color} strokeWidth={s.width ?? 1.8} strokeLinejoin="round" strokeDasharray={s.dashed ? "5 4" : undefined} />
            </g>
          );
        })}
        {marker && series[0] && series[0].values.length > marker.index && (
          <g><circle cx={X(marker.index, series[0].values.length)} cy={Y(series[0].values[marker.index])} r="10" fill={marker.color} opacity=".2" />
            <circle cx={X(marker.index, series[0].values.length)} cy={Y(series[0].values[marker.index])} r="5" fill={marker.color} stroke="#070B12" strokeWidth="2" /></g>
        )}
      </svg>
    </div>
  );
}

export function Bars({ values, colors, height = 160, labels, ymax, fmt = (v: number) => v.toFixed(0), gap = 0.3 }: {
  values: number[]; colors: string | string[]; height?: number; labels?: string[]; ymax?: number; fmt?: (v: number) => string; gap?: number;
}) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const L = 34, R = 6, T = 8, B = labels ? 18 : 6;
  const hi = ymax ?? Math.max(...values, 1e-6) * 1.1;
  const pw = w - L - R, ph = height - T - B, bw = pw / values.length;
  return (
    <div ref={ref} style={{ width: "100%" }}>
      <svg width={w} height={height}>
        {[0, 1, 2, 3, 4].map((g) => { const y = T + (ph * g) / 4; return <g key={g}><line x1={L} x2={w - R} y1={y} y2={y} stroke="#1C2940" strokeDasharray="3 4" /><text x={L - 6} y={y + 3.5} fill="#53627A" fontSize="10" textAnchor="end">{fmt(hi * (1 - g / 4))}</text></g>; })}
        {values.map((v, i) => {
          const bh = (ph * Math.min(v, hi)) / hi, x = L + i * bw + (bw * gap) / 2;
          return <rect key={i} x={x} y={T + ph - bh} width={Math.max(1, bw * (1 - gap))} height={bh} rx={bw > 6 ? 2 : 0} fill={Array.isArray(colors) ? colors[i % colors.length] : colors} />;
        })}
        {labels?.map((lab, k) => <text key={k} x={L + (pw * k) / Math.max(1, labels.length - 1)} y={height - 4} fill="#53627A" fontSize="10" textAnchor={k === 0 ? "start" : k === labels.length - 1 ? "end" : "middle"}>{lab}</text>)}
      </svg>
    </div>
  );
}

/** Velocity spectrum with order markers. bins: mm/s peak per bin; df: Hz per bin. */
export function Spectrum({ bins, df, shaftHz, height = 240, maxHz = 800, ymax }: { bins: Float32Array; df: number; shaftHz: number; height?: number; maxHz?: number; ymax?: number }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const L = 38, R = 10, T = 18, B = 20;
  const n = Math.min(bins.length, Math.floor(maxHz / df));
  const rms = Array.from({ length: n }, (_, k) => bins[k] / Math.SQRT2);
  const hi = ymax ?? Math.max(1, Math.max(...rms) * 1.15);
  const pw = w - L - R, ph = height - T - B;
  const X = (f: number) => L + (pw * f) / maxHz, Y = (v: number) => T + ph * (1 - Math.min(v, hi) / hi);
  const orders = [1, 2, 3, 4, 5, 6].map((o) => ({ o, f: o * shaftHz })).filter((x) => x.f < maxHz && shaftHz > 0);
  return (
    <div ref={ref} style={{ width: "100%" }}>
      <svg width={w} height={height}>
        {[0, 1, 2, 3, 4].map((g) => { const v = (hi * g) / 4, y = Y(v); return <g key={g}><line x1={L} x2={w - R} y1={y} y2={y} stroke="#1C2940" strokeDasharray={g ? "3 4" : undefined} /><text x={L - 6} y={y + 3.5} fill="#53627A" fontSize="10" textAnchor="end">{v.toFixed(1)}</text></g>; })}
        {[0, 100, 200, 300, 400, 500, 600, 700, 800].filter((f) => f <= maxHz).map((f, i, arr) => <text key={f} x={X(f)} y={height - 5} fill="#53627A" fontSize="10" textAnchor={i === 0 ? "start" : i === arr.length - 1 ? "end" : "middle"}>{f}{f === maxHz ? " Hz" : ""}</text>)}
        {orders.map(({ o, f }) => <g key={o}><line x1={X(f)} x2={X(f)} y1={T - 6} y2={T + ph} stroke="#8B5CF6" strokeDasharray="2 3" opacity=".6" /><text x={X(f)} y={T - 8} fill="#C4B5FD" fontSize="10" textAnchor="middle" fontWeight="600">{o}×</text></g>)}
        <path d={"M" + rms.map((v, k) => `${X(k * df).toFixed(1)},${Y(v).toFixed(1)}`).join(" L")} fill="none" stroke="#22D3EE" strokeWidth="1.4" />
        <path d={`M${X(0)},${T + ph} L` + rms.map((v, k) => `${X(k * df).toFixed(1)},${Y(v).toFixed(1)}`).join(" L") + ` L${X((n - 1) * df)},${T + ph}Z`} fill="rgba(34,211,238,.12)" />
      </svg>
    </div>
  );
}

/** Waterfall / spectrogram drawn on canvas. rows: oldest → newest, each a spectrum slice. */
export function Waterfall({ rows, df, height = 200, maxHz = 250, labels }: { rows: Float32Array[]; df: number; height?: number; maxHz?: number; labels?: string[] }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const cref = useRef<HTMLCanvasElement>(null);
  const L = 44, B = 18;
  useEffect(() => {
    const c = cref.current; if (!c || rows.length === 0) return;
    const ctx = c.getContext("2d")!;
    const W = w - L, H = height - B;
    c.width = W; c.height = H;
    const nb = Math.min(rows[0].length, Math.floor(maxHz / df));
    let mx = 0.05; rows.forEach((r) => { for (let k = 2; k < nb; k++) mx = Math.max(mx, r[k]); });
    const img = ctx.createImageData(W, H);
    for (let x = 0; x < W; x++) {
      const r = rows[Math.floor((x / W) * rows.length)];
      for (let y = 0; y < H; y++) {
        const k = Math.floor(((H - 1 - y) / H) * nb);
        const v = Math.sqrt(Math.min(1, r[k] / mx));
        const i = (y * W + x) * 4;
        const t = v;
        img.data[i] = t < 0.5 ? 12 + t * 16 : 20 + (t - 0.5) * 460;
        img.data[i + 1] = t < 0.5 ? 19 + t * 262 : 150 + (t - 0.5) * 108;
        img.data[i + 2] = t < 0.5 ? 31 + t * 318 : 190 - (t - 0.5) * 338;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [rows, w, height, df, maxHz]);
  return (
    <div ref={ref} style={{ width: "100%", position: "relative", height }}>
      <canvas ref={cref} style={{ position: "absolute", left: L, top: 0, width: w - L, height: height - B, borderRadius: 4 }} />
      {[0, 0.5, 1].map((p) => <div key={p} className="dim" style={{ position: "absolute", left: 0, width: L - 6, textAlign: "right", top: (height - B) * (1 - p) - 6, fontSize: 10 }}>{Math.round(maxHz * p)}{p === 1 ? " Hz" : ""}</div>)}
      {labels?.map((lab, k) => <div key={k} className="dim" style={{ position: "absolute", bottom: 0, left: L + ((w - L) * k) / (labels.length - 1), transform: `translateX(${k === 0 ? 0 : k === labels.length - 1 ? -100 : -50}%)`, fontSize: 10 }}>{lab}</div>)}
    </div>
  );
}

export function Ring({ size = 118, pct, color, label, sub, thick = 10 }: { size?: number; pct: number; color: string; label: ReactNode; sub: string; thick?: number }) {
  const r = size / 2 - thick, c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} style={{ flex: "none" }}>
      <circle cx={size / 2} cy={size / 2} r={r} stroke="#172235" strokeWidth={thick} fill="none" />
      <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={thick} fill="none" strokeLinecap="round" strokeDasharray={`${(c * Math.max(0, Math.min(100, pct))) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ filter: `drop-shadow(0 0 6px ${color})`, transition: "stroke-dasharray .5s" }} />
      <text x="50%" y={size / 2 + 2} textAnchor="middle" fill="#E6EDF7" fontSize={size / 5.2} fontWeight="700">{label}</text>
      <text x="50%" y={size / 2 + size / 6.5} textAnchor="middle" fill="#8193AD" fontSize={Math.max(9, size / 14)}>{sub}</text>
    </svg>
  );
}

export function Spark({ values, color, w = 100, h = 26 }: { values: number[]; color: string; w?: number; h?: number }) {
  if (values.length < 2) return <svg width={w} height={h} />;
  const lo = Math.min(...values), hi = Math.max(...values) > lo ? Math.max(...values) : lo + 1;
  const pts = values.map((v, i) => `${((w * i) / (values.length - 1)).toFixed(1)},${(h - 2 - ((h - 4) * (v - lo)) / (hi - lo)).toFixed(1)}`).join(" ");
  return <svg width={w} height={h} style={{ flex: "none" }}><polyline points={pts} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" /></svg>;
}
