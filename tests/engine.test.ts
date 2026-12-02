import { describe, it, expect } from "vitest";
import { Engine } from "../src/lib/engine";

describe("engine", () => {
  it("healthy rig sits in ISO Zone B and imbalance drives Zone D + correct root cause", () => {
    const e = new Engine();
    const r1 = e.get("rig-01")!;
    for (let i = 0; i < 5; i++) e.step();
    console.log("baseline", r1.last.x.velRms.toFixed(2), r1.last.x.a1x.toFixed(2), r1.anomaly.score.toFixed(2), r1.health.toFixed(1), r1.last.tempBearing.toFixed(1), r1.last.current.toFixed(2));
    for (const a of e.assets) console.log(a.def.id, a.last.x.velRms.toFixed(2), a.zone, a.anomaly.score.toFixed(2), a.health.toFixed(0));
    expect(r1.zone).toBe("B");
    expect(r1.anomaly.score).toBeLessThan(0.4);
    e.setFault("rig-01", { imbalanceG: 2 }, "test");
    for (let i = 0; i < 25; i++) e.step();
    console.log("imb", r1.last.x.velRms.toFixed(2), r1.last.x.a1x.toFixed(2), r1.anomaly.score.toFixed(2), r1.health.toFixed(1), r1.hyps.slice(0, 3).map((h) => h.type + ":" + h.p.toFixed(2)).join(" "));
    expect(r1.zone).toBe("D");
    expect(r1.hyps[0].type).toBe("imbalance");
    expect(e.incidents.find((i) => i.asset === "rig-01")).toBeTruthy();
    e.clearFaults("rig-01");
    for (let i = 0; i < 6; i++) e.step();
    e.setFault("rig-01", { looseness: 0.8 }, "t"); for (let i = 0; i < 6; i++) e.step();
    console.log("loose", r1.last.x.velRms.toFixed(2), r1.last.x.kurt.toFixed(2), r1.anomaly.score.toFixed(2), r1.hyps.slice(0, 3).map((h) => h.type + ":" + h.p.toFixed(2)).join(" "));
    expect(r1.hyps[0].type).toBe("looseness");
    e.clearFaults("rig-01"); e.setFault("rig-01", { misalignMm: 0.5 }, "t"); for (let i = 0; i < 6; i++) e.step();
    console.log("mis", r1.last.x.velRms.toFixed(2), r1.hyps.slice(0, 3).map((h) => h.type + ":" + h.p.toFixed(2)).join(" "));
    expect(r1.hyps[0].type).toBe("misalignment");
    e.clearFaults("rig-01"); e.setFault("rig-01", { load: 0.8 }, "t"); for (let i = 0; i < 120; i++) e.step();
    console.log("load", r1.last.current.toFixed(2), r1.last.tempBearing.toFixed(1), r1.hyps.slice(0, 3).map((h) => h.type + ":" + h.p.toFixed(2)).join(" "));
    expect(r1.hyps[0].type).toBe("overload");
  });
});

import { project } from "../src/lib/whatif";
describe("what-if surrogate", () => {
  it("1 g at 3,600 RPM projects Zone C/D and heats the bearing; baseline stays in Zone B", () => {
    const e = new Engine();
    const a = e.get("rig-01")!;
    const base = project(a, { rpm: 3000, load: 0, massG: 0, ambient: 29.4, hours: 8 });
    const sc = project(a, { rpm: 3600, load: 0.6, massG: 1, ambient: 32, hours: 8 });
    expect(base.vibEnd).toBeLessThan(1.8);
    expect(sc.vibEnd).toBeGreaterThan(1.8);
    expect(sc.vibEnd).toBeLessThan(10);
    expect(sc.tempMax).toBeGreaterThan(base.tempMax);
  });
});
