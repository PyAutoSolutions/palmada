// Palmada - signal processing.
// Turns a recording of hand claps into a reverberation time (RT60).
// Pure functions: no DOM and no browser APIs, so Node can test every step.

export const BANDS = [125, 250, 500, 1000, 2000, 4000]; // Hz, octave bands
export const SPEECH = [2, 3, 4]; // positions of 500, 1000 and 2000 Hz, used for the verdict

// ---------- Filters ----------

// One second-order section (RBJ Audio EQ Cookbook).
function biquad(type, freq, q, fs) {
  const w = (2 * Math.PI * freq) / fs;
  const c = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const a0 = 1 + alpha;
  const k = type === "low" ? (1 - c) / 2 : (1 + c) / 2;
  const b1 = type === "low" ? 2 * k : -2 * k;
  return { b0: k / a0, b1: b1 / a0, b2: k / a0, a1: (-2 * c) / a0, a2: (1 - alpha) / a0 };
}

// Octave band = 4th-order Butterworth high-pass + low-pass.
// The signal is filtered BACKWARDS in time: a filter rings after a sudden
// sound, and that ringing would look like extra echo. Running it in reverse
// puts the ringing before the clap, where it does no harm.
export function octaveBand(x, centre, fs) {
  const Q = [0.5412, 1.3066];
  const sections = [
    ...Q.map((q) => biquad("high", centre / Math.SQRT2, q, fs)),
    ...Q.map((q) => biquad("low", centre * Math.SQRT2, q, fs)),
  ];
  const y = Float64Array.from(x);
  for (const s of sections) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let n = y.length - 1; n >= 0; n--) {
      const v = y[n];
      const out = s.b0 * v + s.b1 * x1 + s.b2 * x2 - s.a1 * y1 - s.a2 * y2;
      x2 = x1; x1 = v; y2 = y1; y1 = out;
      y[n] = out;
    }
  }
  return y;
}

// ---------- Helpers ----------

export function median(values) {
  if (!values.length) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

const dB = (energy) => 10 * Math.log10(energy + 1e-20);

function frameEnergy(x, size) {
  const out = new Float64Array(Math.floor(x.length / size));
  for (let f = 0; f < out.length; f++) {
    let e = 0;
    for (let n = f * size; n < (f + 1) * size; n++) e += x[n] * x[n];
    out[f] = e / size;
  }
  return out;
}

// Least-squares line. r2 says how straight the points are (1 = perfect).
export function fitLine(xs, ys) {
  const n = xs.length;
  if (n < 3) return null;
  let mx = 0, my = 0;
  for (let i = 0; i < n; i++) { mx += xs[i]; my += ys[i]; }
  mx /= n; my /= n;
  let sxx = 0, sxy = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxx += (xs[i] - mx) ** 2;
    sxy += (xs[i] - mx) * (ys[i] - my);
    syy += (ys[i] - my) ** 2;
  }
  if (!sxx || !syy) return null;
  const slope = sxy / sxx;
  return { slope, intercept: my - slope * mx, r2: (sxy * sxy) / (sxx * syy) };
}

// ---------- 1. Find the claps ----------

export function findClaps(x, fs) {
  const size = Math.round(fs * 0.005);
  // Remove rumble (traffic, handling the phone) before looking for claps.
  const energy = frameEnergy(octaveBand(x, 1500, fs), size);
  const level = Array.from(energy, dB);
  const sorted = [...level].sort((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length * 0.2)];
  const loudest = sorted[sorted.length - 1];
  if (loudest - floor < 20) return []; // nothing stands out

  const threshold = Math.max(floor + 18, loudest - 20);
  const gap = Math.round(0.6 / 0.005); // two claps are at least 0.6 s apart
  const claps = [];
  for (let f = 1; f < level.length; f++) {
    if (level[f] < threshold) continue;
    const before = Math.min(...level.slice(Math.max(0, f - 6), f));
    if (level[f] - before < 12) continue; // a clap is a sudden jump
    if (claps.length && f - claps[claps.length - 1] < gap) continue;
    claps.push(f);
  }
  return claps.map((f) => f * size);
}

// ---------- 2. Measure one decay ----------

// Returns { rt, range, r2, method, curve } or null if it is too noisy.
export function measureDecay(band, fs) {
  const size = Math.round(fs * 0.01);
  const env = frameEnergy(band, size);
  if (env.length < 15) return null;

  let peak = 0;
  for (let f = 0; f < Math.min(env.length, 20); f++) if (env[f] > env[peak]) peak = f;

  // Background noise = median of the last fifth, when the echo has died.
  const noise = median(Array.from(env.slice(Math.floor(env.length * 0.8))));
  const range = dB(env[peak]) - dB(noise);
  if (range < 25) return null;

  // Where does the echo sink into the noise? Fit a line to the clean part and
  // see where it crosses the noise level (a short version of Lundeby's method).
  const t = [], l = [];
  for (let f = peak; f < env.length; f++) {
    const level = dB(env[f]);
    if (level < dB(noise) + 8) break;
    t.push(f); l.push(level);
  }
  const first = fitLine(t, l);
  if (!first || first.slope >= 0) return null;
  const cross = Math.min(env.length - 1, Math.floor((dB(noise) - first.intercept) / first.slope));
  const end = Math.max(peak + 5, cross) * size;

  // Schroeder integration: add up the energy backwards. It turns a jagged
  // decay into a smooth one. Noise energy is subtracted and the part of the
  // tail hidden under the noise is estimated from the fitted slope.
  // The echo starts when the sound first comes within 20 dB of its peak.
  const fine = Math.max(1, Math.round(fs * 0.001));
  const early = frameEnergy(band.subarray(0, (peak + 1) * size), fine);
  const limit = Math.max(...early) / 100;
  const start = early.findIndex((e) => e >= limit) * fine;
  const perSample = first.slope / size; // dB per sample (negative)
  const tail = noise / (1 - 10 ** (perSample / 10));
  const schroeder = new Float64Array(end - start);
  let sum = tail;
  for (let n = end - 1; n >= start; n--) {
    sum += band[n] * band[n] - noise;
    schroeder[n - start] = sum;
  }
  const total = schroeder[0];

  const step = Math.max(1, Math.round(fs * 0.001));
  const curve = [];
  for (let n = 0; n < schroeder.length; n += step) {
    if (schroeder[n] <= 0) break;
    const level = 10 * Math.log10(schroeder[n] / total);
    curve.push([n / fs, level]);
    if (level < -50) break;
  }
  // Time to fall 60 dB, judged from the part of the curve between two levels.
  const slopeTime = (top, bottom) => {
    const part = curve.filter(([, level]) => level <= top && level >= bottom);
    if (!part.length || curve.at(-1)[1] > bottom) return null;
    const fit = fitLine(part.map((p) => p[0]), part.map((p) => p[1]));
    return fit && fit.slope < 0 ? { time: -60 / fit.slope, r2: fit.r2 } : null;
  };
  // T20 (-5 to -25 dB) when the recording is clean enough, T10 as a rough guess.
  const method = range >= 35 ? "T20" : "T10";
  const main = slopeTime(-5, method === "T20" ? -25 : -15);
  if (!main) return null;

  // Early sound (first 50 ms) helps speech; late sound blurs it.
  const at50 = Math.round(0.05 * fs);
  const late = at50 < schroeder.length ? Math.max(0, schroeder[at50]) : 0;
  let moment = 0;
  for (let n = 1; n < schroeder.length; n++) moment += Math.max(0, schroeder[n]); // area under the curve
  return {
    rt: main.time, r2: main.r2, method, range, curve,
    edt: slopeTime(0, -10)?.time ?? null, // early decay time, closest to what we notice
    t30: range >= 45 ? slopeTime(-5, -35)?.time ?? null : null,
    c50: late > 0 ? 10 * Math.log10((total - late) / late) : null, // clarity, dB
    d50: (total - late) / total, // definition, 0-1
    ts: moment / total / fs, // centre time, s
  };
}

// ---------- 3. Full analysis ----------

// 95 % margin of error of the mean (Student's t). Needs three claps or more.
const T95 = [NaN, NaN, NaN, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262];
export function margin95(values) {
  const n = values.length;
  if (n < 3) return null;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1);
  return (T95[n] ?? 2.1) * Math.sqrt(variance / n);
}

const speechMean = (bands, key) => SPEECH.reduce((s, i) => s + bands[i][key], 0) / SPEECH.length;

export function analyse(x, fs) {
  let clipped = 0;
  for (let n = 0; n < x.length; n++) if (Math.abs(x[n]) > 0.985) clipped++;

  const onsets = findClaps(x, fs);
  if (!onsets.length) return { ok: false, reason: "no-claps", claps: 0 };

  const filtered = BANDS.map((b) => octaveBand(x, b, fs));
  const pause = Math.round(0.05 * fs);
  const claps = [];
  onsets.forEach((on, i) => {
    const from = Math.max(0, on - Math.round(0.02 * fs));
    const next = i + 1 < onsets.length ? onsets[i + 1] - pause : x.length;
    const to = Math.min(next, from + 5 * fs);
    if (to - from < 0.35 * fs) return;
    const bands = filtered.map((y) => {
      const m = measureDecay(y.subarray(from, to), fs);
      return m && m.r2 >= 0.95 ? m : null;
    });
    // The three speech bands are required. Claps are weak in the low bands,
    // so those may be missing without spoiling the measurement.
    if (SPEECH.some((k) => !bands[k])) return;
    claps.push({ from, to, rt: speechMean(bands, "rt"), bands });
  });
  if (!claps.length) return { ok: false, reason: "too-noisy", claps: onsets.length };

  const rts = claps.map((c) => c.rt);
  const rt = median(rts);
  const spread = median(rts.map((v) => Math.abs(v - rt)));
  const rough = claps.some((c) => SPEECH.some((k) => c.bands[k].method === "T10"));
  const quality =
    claps.length >= 3 && spread / rt < 0.1 && !rough ? "good"
    : claps.length >= 2 && spread / rt < 0.2 ? "fair" : "poor";
  const typical = claps.reduce((a, b) => (Math.abs(b.rt - rt) < Math.abs(a.rt - rt) ? b : a));
  const middle = (k, key) => {
    const values = claps.map((c) => c.bands[k]?.[key]).filter((v) => v != null);
    return values.length > claps.length / 2 ? median(values) : null;
  };
  const bands = BANDS.map((hz, k) => ({
    hz,
    ...Object.fromEntries(["rt", "edt", "t30", "c50", "d50", "ts", "range"].map((key) => [key, middle(k, key)])),
    curve: (typical.bands[k]?.curve ?? []).filter((_, i) => i % 4 === 0),
  }));
  const overall = (key) => {
    const v = SPEECH.map((k) => bands[k][key]);
    return v.some((q) => q == null) ? null : v.reduce((a, b) => a + b, 0) / v.length;
  };
  return {
    ok: true, rt, margin: margin95(rts), spread, quality, rough, rts,
    claps: onsets.length, used: claps.length, clipped: clipped > 20, bands,
    edt: overall("edt"), t30: overall("t30"), c50: overall("c50"), d50: overall("d50"), ts: overall("ts"),
    range: overall("range"),
    segment: [typical.from, typical.to],
  };
}

// ---------- Spectrogram ----------

// In-place FFT (Cooley-Tukey, length must be a power of two).
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const angle = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(angle * k), s = Math.sin(angle * k);
        const a = i + k, b = a + len / 2;
        const xr = re[b] * c - im[b] * s, xi = re[b] * s + im[b] * c;
        re[b] = re[a] - xr; im[b] = im[a] - xi;
        re[a] += xr; im[a] += xi;
      }
    }
  }
}

// Level (dB under the loudest point) in a time x frequency grid.
export function spectrogram(x, fs, { columns = 120, rows = 48, fmin = 100, fmax = 8000 } = {}) {
  const size = 1024;
  const hop = Math.max(1, (x.length - size) / (columns - 1));
  const window = Float64Array.from({ length: size }, (_, n) => 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / size));
  const grid = [];
  let max = -Infinity;
  for (let c = 0; c < columns; c++) {
    const at = Math.round(c * hop);
    const re = new Float64Array(size), im = new Float64Array(size);
    for (let n = 0; n < size; n++) re[n] = (x[at + n] || 0) * window[n];
    fft(re, im);
    const column = [];
    for (let r = 0; r < rows; r++) {
      const edge = (k) => (fmin * (fmax / fmin) ** (k / rows) * size) / fs;
      const lo = Math.floor(edge(r)), hi = Math.max(lo + 1, Math.floor(edge(r + 1)));
      let e = 0;
      for (let b = lo; b < hi; b++) e += re[b] ** 2 + im[b] ** 2;
      const level = dB(e / (hi - lo));
      max = Math.max(max, level);
      column.push(level);
    }
    grid.push(column);
  }
  return { grid: grid.map((c) => c.map((v) => v - max)), seconds: x.length / fs, fmin, fmax };
}

// ---------- Simulated recording (tests and the "example" button) ----------

// Repeatable random numbers, so that tests always see the same signal.
export function randomSource(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function simulateClaps({ rt, fs = 48000, claps = 4, every = 3, noiseDb = -60, seed = 1 }) {
  const rand = randomSource(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());
  const x = new Float32Array(Math.round((1.5 + claps * every) * fs));
  const noise = 0.2 * 10 ** (noiseDb / 20);
  for (let n = 0; n < x.length; n++) x[n] = noise * gauss();
  for (let c = 0; c < claps; c++) {
    const at = Math.round((1.5 + c * every) * fs);
    const loud = 0.2 * (0.8 + 0.4 * rand());
    for (let n = 0; at + n < x.length; n++) {
      const g = Math.exp((-6.9078 * n) / (rt * fs)); // -60 dB after rt seconds
      if (g < 1e-6) break;
      x[at + n] += loud * g * gauss();
    }
  }
  return x;
}
