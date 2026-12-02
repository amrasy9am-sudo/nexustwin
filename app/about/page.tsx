import Link from "next/link";

const REPO = "https://github.com/amrasy9am-sudo/nexustwin";

export default function About() {
  return (
    <>
      <div className="card glow" style={{ padding: 0, minHeight: 360, background: "radial-gradient(ellipse at 70% 60%,#10253A,#070B12 70%)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/rig_hero.jpg" alt="NexusTwin physical test rig render" style={{ position: "absolute", right: 0, top: 0, height: "100%", opacity: 0.9, maskImage: "linear-gradient(90deg,transparent,black 35%)", WebkitMaskImage: "linear-gradient(90deg,transparent,black 35%)" }} />
        <div style={{ position: "relative", padding: "36px 32px", maxWidth: 620 }}>
          <span className="pill sim"><span className="dot" />Public demo · v0.1</span>
          <div style={{ fontSize: 38, fontWeight: 800, letterSpacing: -1, lineHeight: 1.08, marginTop: 16 }}>See every machine.<br /><span style={{ color: "#3FD8F2" }}>Before it fails.</span></div>
          <div className="muted" style={{ fontSize: 14, lineHeight: 1.65, marginTop: 14 }}>NexusTwin is an industrial digital-twin platform for rotating machines: live condition monitoring, a 3D twin bound to sensor channels, vibration analytics (FFT), anomaly detection, root-cause analysis and what-if simulation. It is designed around a real ESP32-instrumented test rig.</div>
          <div style={{ display: "flex", gap: 8, marginTop: 18, flexWrap: "wrap" }}>
            <Link className="btn pri" href="/twin/rig-01">Open the 3D twin</Link>
            <a className="btn" href="/docs/NexusTwin_Proposal.pdf" target="_blank">Full proposal (PDF, 129 pages)</a>
            <a className="btn" href={REPO} target="_blank" rel="noreferrer">Source code on GitHub</a>
          </div>
        </div>
      </div>

      <div className="row stack">
        <div className="card" style={{ flex: 1 }}>
          <div className="ct">Try this in 60 seconds</div>
          <ol style={{ paddingLeft: 18, marginTop: 10, lineHeight: 1.9, fontSize: 13 }}>
            <li>Open <Link href="/twin/rig-01" style={{ color: "#22D3EE" }}>3D Digital Twin</Link>: drag to orbit, click the bearing.</li>
            <li>Press <b>Imbalance · 2 g</b>. A brass bolt appears on the flywheel.</li>
            <li>Within seconds the bearing turns red, an alert fires and an incident opens (toast, bottom right).</li>
            <li>Open the incident: ranked root cause, evidence, model contributions, playbook.</li>
            <li>Press <b>Apply fix</b> and watch the machine return to normal and the incident resolve itself.</li>
            <li>Compare <Link href="/signal/rig-01" style={{ color: "#22D3EE" }}>Signal Analysis</Link> before/after: the 1× peak and the waterfall.</li>
          </ol>
        </div>
        <div className="card" style={{ flex: 1 }}>
          <div className="ct">What is real, what is simulated</div>
          <table style={{ marginTop: 6 }}><tbody>
            {[["Signal processing (FFT, velocity, 1×/2×/3×, kurtosis)", "Real algorithm, same as ESP32 firmware, unit-tested", "t-ok"],
              ["Rules engine, anomaly model, incidents, root-cause signatures", "Real logic, running in your browser", "t-ok"],
              ["Sensor data", "Simulated from rotating-machinery physics (no hardware online)", "t-vio"],
              ["3D model", "Real glTF generated from the rig's Blender script", "t-ok"],
              ["Backend (MQTT, TimescaleDB, FastAPI), LLM copilot, RUL", "Designed; next releases (v0.2–v0.4)", "t-mute"]].map(([a, b, c]) => (
              <tr key={a}><td style={{ whiteSpace: "normal", fontSize: 12.5 }}>{a}</td><td style={{ whiteSpace: "normal" }}><span className={`tag ${c}`} style={{ whiteSpace: "normal" }}>{b}</span></td></tr>))}
          </tbody></table>
        </div>
      </div>

      <div className="card">
        <div className="ct">How the data flows (target architecture)</div>
        <div style={{ background: "#fff", borderRadius: 10, padding: 12, marginTop: 10 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/diagrams/d03_pipeline.svg" alt="Data pipeline from accelerometer to browser" style={{ width: "100%", display: "block" }} />
        </div>
        <div className="dim" style={{ fontSize: 11.5, marginTop: 8 }}>In this v0.1 demo the orange (edge) and blue (cloud) stages run inside your browser; the next release moves them to an ESP32 and a VPS with the same message contract.</div>
      </div>

      <div className="row stack">
        <div className="card" style={{ flex: 1 }}>
          <div className="ct">Tech stack</div>
          <table style={{ marginTop: 6 }}><tbody>
            {[["Web (v0.1)", "Next.js 16 · React 19 · TypeScript · Three.js / React Three Fiber · Zustand · custom SVG/canvas charts"],
              ["Analytics (v0.1)", "Radix-2 FFT, Hann window, ENBW-corrected band RMS, order tracking · robust-z anomaly model · signature rules · physics what-if"],
              ["3D", "Blender (Python-scripted model) → glTF 2.0"],
              ["Edge (planned)", "ESP32 · ADXL345 · DS18B20 · INA219 · A3144 · FreeRTOS · MQTT/TLS · OTA"],
              ["Cloud (planned)", "Mosquitto · TimescaleDB · FastAPI · Redis · Celery · scikit-learn · XGBoost · SHAP · LLM tool use · Docker · GitHub Actions"]].map(([a, b]) => (
              <tr key={a}><td className="muted" style={{ width: 140, verticalAlign: "top" }}>{a}</td><td style={{ whiteSpace: "normal", fontSize: 12.5 }}>{b}</td></tr>))}
          </tbody></table>
        </div>
        <div className="card" style={{ flex: 1 }}>
          <div className="ct">Roadmap</div>
          {[["v0.1 · now", "Web platform with physics simulator: command center, assets, 3D twin, signal analysis, alerts & incidents, what-if", "t-ok"],
            ["v0.2", "Backend on a VPS: MQTT broker, ingestor, TimescaleDB, API, Telegram alerts, system health", "t-info"],
            ["v0.3", "Physical rig online (LIVE badge) · RUL on NASA C-MAPSS · AI copilot", "t-info"],
            ["v0.4", "Work orders + technician PWA, reports, devices/OTA, ML registry, settings", "t-mute"]].map(([v, d, c]) => (
            <div key={v} style={{ display: "flex", gap: 10, padding: "9px 0", borderBottom: "1px solid rgba(28,41,64,.6)" }}><span className={`tag ${c}`} style={{ alignSelf: "flex-start" }}>{v}</span><span style={{ fontSize: 12.5, lineHeight: 1.5 }}>{d}</span></div>))}
        </div>
      </div>

      <div className="card">
        <div className="ct">The physical rig (designed)</div>
        <div className="muted" style={{ fontSize: 12.5, marginTop: 6, lineHeight: 1.6 }}>12 V DC motor → flexible coupling → 8 mm shaft on two KP08 bearings → 110 mm flywheel with tapped holes for imbalance masses, behind a polycarbonate guard with a hardware E-stop. An ESP32 reads vibration (ADXL345 at 1.6 kHz), temperature, current and speed.</div>
        <div style={{ background: "#fff", borderRadius: 10, padding: 12, marginTop: 10 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/diagrams/w01_wiring.svg" alt="Wiring diagram" style={{ width: "100%", display: "block" }} />
        </div>
      </div>
      <div className="dim" style={{ textAlign: "center", fontSize: 12, padding: 10 }}>Designed and built by <b style={{ color: "#E6EDF7" }}>Mohamad Amirul Asyraf</b> · Seri Manjung, Perak · <a href={REPO} style={{ color: "#22D3EE" }}>github.com/amrasy9am-sudo/nexustwin</a></div>
    </>
  );
}
