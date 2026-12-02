/**
 * Digital signal processing — the same algorithm the ESP32 firmware runs (proposal §8.5).
 * 1,024-point FFT on accelerometer samples (fs = 1,600 Hz), Hann window,
 * conversion to velocity (mm/s), band RMS 10–800 Hz with ENBW correction,
 * and order amplitudes (1×, 2×, 3×) located from the measured shaft speed.
 */

export const FS = 1600;
export const N = 1024;
export const DF = FS / N; // 1.5625 Hz
export const G_MM = 9806.65; // mm/s² per g
const HANN_CG = 0.5; // coherent gain
const HANN_ENBW = 1.5; // equivalent noise bandwidth (bins)

const hann = new Float64Array(N).map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)));

/** In-place iterative radix-2 FFT. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ar = re[i + k], ai = im[i + k];
        const br = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
        const bi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ar + br; im[i + k] = ai + bi;
        re[i + k + len / 2] = ar - br; im[i + k + len / 2] = ai - bi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

export interface AxisFeatures {
  velRms: number;   // mm/s RMS, 10–800 Hz
  accRms: number;   // g
  peak: number;     // g
  crest: number;
  kurt: number;
  a1x: number;      // mm/s RMS at 1×
  a2x: number;
  a3x: number;
  vel: Float32Array; // single-sided velocity spectrum (mm/s peak per bin), N/2 bins
}

/** Energy-based order amplitude: sums the Hann main lobe (±2 bins) so it is accurate even between bins. */
function orderAmp(vel: Float32Array, hz: number, order: number): number {
  if (hz <= 0) return 0;
  const k0 = Math.round((hz * order) / DF);
  let s = 0;
  for (let k = k0 - 2; k <= k0 + 2; k++) if (k > 0 && k < vel.length) s += vel[k] * vel[k];
  return Math.sqrt(s / 2 / HANN_ENBW);
}

export function computeAxis(samples: ArrayLike<number>, shaftHz: number): AxisFeatures {
  let mean = 0;
  for (let i = 0; i < N; i++) mean += samples[i];
  mean /= N;
  const re = new Float64Array(N), im = new Float64Array(N);
  let s2 = 0, s4 = 0, pk = 0;
  for (let i = 0; i < N; i++) {
    const d = samples[i] - mean;
    s2 += d * d; s4 += d * d * d * d; pk = Math.max(pk, Math.abs(d));
    re[i] = d * hann[i];
  }
  const v = s2 / N;
  const accRms = Math.sqrt(v);
  fft(re, im);
  const vel = new Float32Array(N / 2);
  let sumV2 = 0;
  for (let k = 1; k < N / 2; k++) {
    const fk = k * DF;
    const A = (2 * Math.hypot(re[k], im[k])) / (N * HANN_CG); // g, single-sided peak
    const V = fk >= 10 ? (A * G_MM) / (2 * Math.PI * fk) : 0; // mm/s peak
    vel[k] = V; sumV2 += V * V;
  }
  return {
    velRms: Math.sqrt(sumV2 / 2 / HANN_ENBW),
    accRms, peak: pk, crest: accRms > 0 ? pk / accRms : 0, kurt: v > 0 ? s4 / N / (v * v) : 0,
    a1x: orderAmp(vel, shaftHz, 1), a2x: orderAmp(vel, shaftHz, 2), a3x: orderAmp(vel, shaftHz, 3),
    vel,
  };
}

/** Acceleration amplitude (g, peak) that produces a given velocity RMS (mm/s) at frequency f. */
export function velRmsToAccPeak(vRms: number, f: number): number {
  return (vRms * Math.SQRT2 * 2 * Math.PI * f) / G_MM;
}
