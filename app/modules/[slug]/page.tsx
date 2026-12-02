import Link from "next/link";

const MODULES: Record<string, { title: string; img: string; version: string; what: string; how: string[] }> = {
  "predictive-maintenance": { title: "Predictive Maintenance (RUL)", img: "p09", version: "v0.3", what: "Remaining-useful-life prediction with a 90% interval, trained and evaluated on the NASA C-MAPSS FD001 turbofan benchmark (clearly labelled BENCHMARK).", how: ["XGBoost quantile regression (5% / 50% / 95%)", "Rolling-window sensor features, RUL capped at 125 cycles", "Evaluation: test RMSE + NASA asymmetric score + interval coverage", "SHAP global and per-engine explanations"] },
  "ai-copilot": { title: "AI Copilot", img: "p11", version: "v0.3", what: "Ask questions in plain language; answers are grounded in platform data through read-only tools, with every tool call visible.", how: ["LLM with tool use: query_timeseries, get_spectrum, get_events, run_whatif, search_docs", "Guardrail: every number in an answer is cross-checked against tool results", "Cannot change equipment; can only draft a work order", "40-question evaluation set incl. safety refusals"] },
  "work-orders": { title: "Work Orders + Technician PWA", img: "p12", version: "v0.4", what: "Incidents and predictions become tracked jobs with safety checklists, photos and live verification on a mobile PWA that works offline.", how: ["Kanban by state with validated transitions", "Playbooks generate checklists (LOTO first)", "Completion requires live metrics back within limits", "Offline-first service worker + background sync"] },
  reports: { title: "Reports", img: "p13", version: "v0.4", what: "Scheduled daily / incident / monthly PDF reports with an AI narrative that an engineer must approve.", how: ["Celery beat schedule", "HTML templates rendered to PDF server-side", "Email + Telegram delivery"] },
  devices: { title: "Devices & Firmware", img: "p14", version: "v0.4", what: "Provisioning of ESP32 sensor nodes, health telemetry and staged, signed over-the-air firmware updates with automatic rollback.", how: ["QR-code provisioning with per-device MQTT credentials + ACL", "Canary → 50% → all rollout", "Signature verification on device, dual OTA partitions"] },
  "ml-models": { title: "ML Models", img: "p15", version: "v0.4", what: "Model registry with metrics, drift monitoring (PSI), promotion gates and one-click rollback.", how: ["MLflow tracking + registry", "Shadow mode for 24 h before promotion", "Session-split evaluation on labelled fault injections"] },
  "system-health": { title: "System Health", img: "p17", version: "v0.2", what: "Observability for the platform itself: end-to-end latency, ingest rate, data completeness and service status.", how: ["Prometheus + Grafana + Loki", "Latency measured device → server → browser", "SLO alerts to Telegram"] },
  settings: { title: "Settings · Alert rules & access", img: "p16", version: "v0.4", what: "Rule builder with backtesting on history, and role-based access control enforced in the API.", how: ["WHEN / CONDITION / THEN / SUPPRESS blocks", "Backtest last 7 days before saving", "Viewer / Technician / Engineer / Admin roles, audit log"] },
};

export function generateStaticParams() { return Object.keys(MODULES).map((slug) => ({ slug })); }

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const m = MODULES[slug];
  if (!m) return <div className="card">Unknown module.</div>;
  return (
    <>
      <div className="row wrap" style={{ alignItems: "flex-end" }}>
        <div><div className="h1">{m.title} <span className="tag t-vio" style={{ verticalAlign: "middle" }}>Designed · in development · target {m.version}</span></div>
          <div className="sub">This module is fully designed in the project proposal and scheduled in the roadmap. Below is the high-fidelity design it will be built to.</div></div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}><a className="btn" href="/docs/NexusTwin_Proposal.pdf" target="_blank">Read the full proposal (PDF)</a><Link className="btn pri" href="/about">Roadmap</Link></div>
      </div>
      <div className="row stack">
        <div className="card" style={{ flex: 1, padding: 10 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/designs/${m.img}.jpg`} alt={`${m.title} design mockup`} style={{ width: "100%", borderRadius: 8, display: "block" }} />
          <div className="dim" style={{ fontSize: 11, padding: "8px 4px 0" }}>Design mockup · numbers shown are illustrative, not measurements.</div>
        </div>
        <div className="card fixed" style={{ width: 320 }}>
          <div className="ct">What it does</div>
          <div style={{ fontSize: 13, lineHeight: 1.6, marginTop: 8 }}>{m.what}</div>
          <div className="ct" style={{ marginTop: 16 }}>How it will work</div>
          <ul style={{ paddingLeft: 18, marginTop: 8, lineHeight: 1.7, fontSize: 12.5 }} className="muted">{m.how.map((h) => <li key={h}>{h}</li>)}</ul>
        </div>
      </div>
    </>
  );
}
