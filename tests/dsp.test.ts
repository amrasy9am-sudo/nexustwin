import { describe, it, expect } from "vitest";
import { computeAxis, FS, N, velRmsToAccPeak } from "../src/lib/dsp";

const sine = (f: number, vRms: number) => Array.from({ length: N }, (_, i) => velRmsToAccPeak(vRms, f) * Math.sin((2 * Math.PI * f * i) / FS));

describe("DSP (same algorithm as ESP32 firmware)", () => {
  it("T-DSP-01: 50 Hz sine at 5 mm/s RMS → vel_rms and 1× ≈ 5.0", () => {
    const r = computeAxis(sine(50, 5), 50);
    expect(r.velRms).toBeGreaterThan(4.9); expect(r.velRms).toBeLessThan(5.1);
    expect(r.a1x).toBeGreaterThan(4.9); expect(r.a1x).toBeLessThan(5.1);
    expect(r.crest).toBeCloseTo(Math.SQRT2, 1);
    expect(r.kurt).toBeCloseTo(1.5, 1);
  });
  it("T-DSP-02: off-bin frequency (49 Hz) keeps 1× within ±5 %", () => {
    const r = computeAxis(sine(49, 3), 49);
    expect(Math.abs(r.a1x - 3) / 3).toBeLessThan(0.05);
  });
  it("separates 1× and 2× components", () => {
    const s1 = sine(25, 2), s2 = sine(50, 1);
    const r = computeAxis(s1.map((v, i) => v + s2[i]), 25);
    expect(r.a1x).toBeCloseTo(2, 1); expect(r.a2x).toBeCloseTo(1, 1);
    expect(r.velRms).toBeCloseTo(Math.hypot(2, 1), 1);
  });
});
