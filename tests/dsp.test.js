import test from "node:test";
import assert from "node:assert/strict";
import { analyse, simulateClaps, findClaps, octaveBand, fitLine, median, margin95, fft, spectrogram } from "../js/dsp.js";

const FS = 48000;
const near = (value, expected, tolerance, what = "") =>
  assert.ok(Math.abs(value - expected) <= tolerance, `${what} got ${value}, expected ${expected} ± ${tolerance}`);

for (const rt of [0.4, 0.6, 0.9, 1.4, 2.0]) {
  test(`recovers a known echo of ${rt} s within 7 %`, () => {
    for (const seed of [1, 2, 3]) {
      const r = analyse(simulateClaps({ rt, seed }), FS);
      assert.ok(r.ok);
      assert.equal(r.claps, 4);
      near(r.rt, rt, rt * 0.07, `seed ${seed}`);
    }
  });
}

test("still works with a noisy background, and says it is rougher", () => {
  const r = analyse(simulateClaps({ rt: 1.0, noiseDb: -34 }), FS);
  assert.ok(r.ok);
  near(r.rt, 1.0, 0.15);
  assert.notEqual(r.quality, "good");
});

test("works at 44.1 kHz too", () => {
  near(analyse(simulateClaps({ rt: 0.8, fs: 44100 }), 44100).rt, 0.8, 0.06);
});

test("refuses to give a number when there are no claps", () => {
  const silence = simulateClaps({ rt: 1, claps: 0 });
  assert.equal(analyse(new Float32Array(FS * 5), FS).ok, false);
  assert.equal(analyse(silence, FS).ok, false);
});

test("refuses to give a number when noise hides the echo", () => {
  assert.equal(analyse(simulateClaps({ rt: 1, noiseDb: -18 }), FS).ok, false);
});

test("a steady tone is not a clap", () => {
  const x = Float32Array.from({ length: FS * 4 }, (_, n) => 0.3 * Math.sin((2 * Math.PI * 1500 * n) / FS));
  assert.equal(analyse(x, FS).ok, false);
});

test("finds each clap where it happened", () => {
  const found = findClaps(simulateClaps({ rt: 0.7, claps: 3 }), FS).map((n) => n / FS);
  assert.equal(found.length, 3);
  [1.5, 4.5, 7.5].forEach((t, i) => near(found[i], t, 0.03));
});

test("warns when the microphone was overloaded", () => {
  const x = simulateClaps({ rt: 0.7 }).map((v) => Math.max(-1, Math.min(1, v * 12)));
  assert.equal(analyse(x, FS).clipped, true);
});

test("octave filter keeps its band and rejects others", () => {
  const power = (hz) => {
    const x = Float64Array.from({ length: FS }, (_, n) => Math.sin((2 * Math.PI * hz * n) / FS));
    return octaveBand(x, 1000, FS).subarray(12000, 36000).reduce((s, v) => s + v * v, 0) / 24000;
  };
  // Theory: each 4th-order Butterworth passes 1 / (1 + (1/√2)^8) = 0.941 at the centre.
  near(power(1000), 0.5 * 0.941 ** 2, 0.005);
  assert.ok(power(250) < 0.0005);
  assert.ok(power(4000) < 0.0005);
});

test("line fit and median", () => {
  const f = fitLine([0, 1, 2, 3], [1, 3, 5, 7]);
  near(f.slope, 2, 1e-9);
  near(f.r2, 1, 1e-9);
  assert.equal(median([9, 1, 5]), 5);
  assert.equal(median([1, 3]), 2);
});

test("clarity, definition and centre time match the theory of a pure decay", () => {
  // For an exponential echo: C50 = 10 log10(e^(13.8 * 0.05 / T) - 1), Ts = T / 13.8
  for (const T of [0.6, 1.2]) {
    const r = analyse(simulateClaps({ rt: T, noiseDb: -70, seed: 5 }), FS);
    const ratio = Math.exp((13.816 * 0.05) / T);
    near(r.c50, 10 * Math.log10(ratio - 1), 0.8, "C50");
    near(r.d50, 1 - 1 / ratio, 0.05, "D50");
    near(r.ts, T / 13.816, 0.012, "Ts");
    near(r.edt, T, T * 0.15, "EDT");
    near(r.t30, T, T * 0.07, "T30");
  }
});

test("reports six bands, each close to the truth", () => {
  const r = analyse(simulateClaps({ rt: 1.0, noiseDb: -70 }), FS);
  assert.deepEqual(r.bands.map((b) => b.hz), [125, 250, 500, 1000, 2000, 4000]);
  for (const b of r.bands) near(b.rt, 1.0, 0.2, `${b.hz} Hz`);
});

test("margin of error: textbook example", () => {
  // 4 values, sd = 1.2910, t = 3.182 -> 2.054
  near(margin95([1, 2, 3, 4]), 2.054, 0.001);
  assert.equal(margin95([1, 2]), null);
});

test("FFT finds one tone in one bin", () => {
  const re = Float64Array.from({ length: 64 }, (_, n) => Math.cos((2 * Math.PI * 5 * n) / 64));
  const im = new Float64Array(64);
  fft(re, im);
  near(Math.hypot(re[5], im[5]), 32, 1e-9);
  near(Math.hypot(re[6], im[6]), 0, 1e-9);
});

test("spectrogram peaks at the right pitch", () => {
  const x = Float32Array.from({ length: FS }, (_, n) => Math.sin((2 * Math.PI * 1000 * n) / FS));
  const { grid } = spectrogram(x, FS, { rows: 48, fmin: 100, fmax: 8000 });
  const row = grid[60].indexOf(Math.max(...grid[60]));
  near(100 * 80 ** ((row + 0.5) / 48), 1000, 60);
});
