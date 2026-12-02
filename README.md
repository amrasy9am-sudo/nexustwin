<div align="center">

# NexusTwin

**Industrial digital twin & predictive intelligence for rotating machines**

*See every machine. Before it fails.*

**[Live demo](https://nexustwin.vercel.app)** · **[Full proposal (PDF, 129 pages)](public/docs/NexusTwin_Proposal.pdf)** · **[How it works](#how-it-works)**

![Next.js](https://img.shields.io/badge/Next.js-16-black) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6) ![Three.js](https://img.shields.io/badge/Three.js-React%20Three%20Fiber-049ef4) ![Tests](https://img.shields.io/badge/tests-vitest-22c55e) ![Status](https://img.shields.io/badge/release-v0.1%20public%20demo-8b5cf6)

![Command Center](docs/screenshots/command-center.png)

</div>

## What is this?

NexusTwin monitors rotating machines (motors, pumps, fans, gearboxes) and answers four questions engineers care about:

1. **What is happening now?** Live condition data, health index and a 3D twin whose parts change colour with their condition.
2. **Why is it happening?** Vibration spectrum analysis (FFT) and root-cause signatures for imbalance, looseness, misalignment and overload.
3. **What will happen?** A what-if simulator that projects vibration and temperature before you change the machine.
4. **What should I do?** Incidents with evidence, a playbook, and live verification after the fix.

It is designed around a **real ESP32-instrumented test rig** (12 V motor, shaft, bearings, flywheel; ADXL345 accelerometer at 1.6 kHz, temperature, current and speed sensors). The full design, from wiring to deployment, is in the [129-page proposal](public/docs/NexusTwin_Proposal.pdf).

> **Honest scope of v0.1:** the public demo runs a **physics-based simulator in your browser**, clearly labelled **SIMULATED**. The signal processing, rules engine, anomaly model, incident correlation and root-cause logic are real code running on that simulated signal. The physical rig, cloud backend and LLM copilot arrive in v0.2–v0.4 ([roadmap](#roadmap)).

## Try it in 60 seconds

1. Open **[3D Digital Twin](https://nexustwin.vercel.app/twin/rig-01)**, drag to orbit and click the bearing.
2. Press **Imbalance · 2 g**. A brass bolt appears on the flywheel.
3. Within seconds the bearing turns red, rules and the anomaly model fire, and an incident opens.
4. Open the incident: ranked root cause, evidence, feature contributions, playbook.
5. Press **Apply fix** and watch the machine recover and the incident resolve itself.

A loosening bolt is also scripted on `rig-05` about a minute after the page loads, so first-time visitors see a fault develop without doing anything.

| 3D digital twin (fault injected) | Incident & root-cause analysis |
|---|---|
| ![Twin](docs/screenshots/digital-twin.png) | ![Incident](docs/screenshots/incident.png) |
| **Signal analysis (FFT, orders, waterfall)** | **What-if simulator** |
| ![Signal](docs/screenshots/signal-analysis.png) | ![What-if](docs/screenshots/whatif.png) |

## How it works

```text
physics model ──▶ raw accelerometer samples (1,024 @ 1,600 Hz, 3 axes, every second)
                     │
                     ▼
DSP (same algorithm as the ESP32 firmware)
  Hann window → radix-2 FFT → velocity spectrum (mm/s) → band RMS 10–800 Hz (ENBW-corrected)
  → order amplitudes 1×/2×/3×…6×, ½× (located from the shaft speed) → crest factor, kurtosis
                     │
                     ▼
analytics
  ├─ rules engine     thresholds with hold time, cooldown, auto-clear (ISO 10816-1 class I zones)
  ├─ anomaly model    per-asset robust baseline (median/MAD) → multivariate z-score → 0..1 score
  ├─ health index     100 − (35·vibration + 25·thermal + 15·current + 25·model)
  ├─ root cause       vibration-signature rules → ranked hypotheses with evidence
  └─ correlator       alerts for the same asset within 15 min → one incident
                     │
                     ▼
UI: Next.js + React Three Fiber (glTF twin bound to sensor channels) + custom SVG/canvas charts
```

### The physics behind the simulator

| Fault | Model | Signature the analytics must find |
|---|---|---|
| Imbalance | rotating force F = m·e·ω² → 1× component ∝ mass × RPM² | 1× dominates the spectrum |
| Misalignment | 2× component and axial vibration ∝ offset | 2×/1× ratio > 0.5, high axial |
| Looseness | harmonics 2×–6×, ½× sub-harmonic, impacts once per revolution | many harmonics, higher kurtosis |
| Overload | friction torque → current ↑, speed ↓, first-order thermal rise | current and temperature up, small vibration change |

Plus a commutator tone, a base-plate resonance and broadband sensor noise, so the spectrum looks like a real machine rather than clean sine waves.

## Project structure

```text
app/                    Next.js routes (command center, assets, twin, signal, alerts, incidents, what-if, about)
src/lib/dsp.ts          FFT + feature extraction (mirrors the firmware)
src/lib/sim.ts          rotating-machinery physics simulator
src/lib/analytics.ts    anomaly model, health index, root-cause signatures
src/lib/engine.ts       fleet runtime: rules engine, incidents, event log
src/lib/whatif.ts       physics-informed what-if projection
src/components/         Shell, charts, 3D twin (React Three Fiber), demo controls
public/models/          nexustwin_rig.glb (generated from a Python-scripted Blender model)
public/docs/            full project proposal (PDF)
tests/                  DSP correctness, fault detection and what-if tests (vitest)
```

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # DSP + engine + what-if tests
npm run build
```

## Tests

`tests/dsp.test.ts` checks the DSP against signals with known answers (e.g. a 50 Hz sine at 5 mm/s RMS must measure 5.0 ± 2%, crest factor √2, kurtosis 1.5). `tests/engine.test.ts` injects each fault and asserts that the right zone, incident and top root cause are produced (imbalance, looseness, misalignment, overload).

## Roadmap

| Release | Scope |
|---|---|
| **v0.1 (this)** | Web platform + physics simulator: command center, assets, 3D twin, signal analysis, alerts & incidents, what-if |
| v0.2 | Backend on a VPS: MQTT broker (TLS), ingestor, TimescaleDB, FastAPI, Telegram alerts, system health |
| v0.3 | Physical ESP32 rig online (**LIVE** badge) · RUL prediction on NASA C-MAPSS (XGBoost + SHAP) · LLM copilot with read-only tools |
| v0.4 | Work orders + offline technician PWA, PDF reports, device provisioning/OTA, ML model registry, RBAC settings |

All upcoming modules are already designed. See the *SOON* pages in the app, or chapters 7–19 of the proposal.

## Author

**Mohamad Amirul Asyraf**, Seri Manjung, Perak, Malaysia · [GitHub @amrasy9am-sudo](https://github.com/amrasy9am-sudo)

## License

MIT
