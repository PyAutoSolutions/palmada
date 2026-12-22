import test from "node:test";
import assert from "node:assert/strict";
import * as R from "../js/room.js";
import { MATERIALS } from "../js/materials.js";
import { randomSource } from "../js/dsp.js";

const room = { length: 8, width: 7, height: 3 };
const total = (plan, prices) => Object.entries(plan).reduce((s, [k, m2]) => s + m2 * (prices ? prices[k] : 1), 0);

test("Sabine by hand: 168 m3 and 1.2 s need 22.54 m2 of absorption", () => {
  assert.equal(R.volume(room), 168);
  assert.ok(Math.abs(R.absorption(room, 1.2) - 22.54) < 0.001);
});

test("the limit follows the standard: 0.6 s up to 283 m3, 0.7 s above", () => {
  assert.equal(R.targetFor(room), 0.6);
  assert.equal(R.targetFor({ length: 12, width: 9, height: 3 }), 0.7);
  assert.equal(R.coveredByStandard({ length: 15, width: 12, height: 5 }), false);
});

test("students absorb sound: the full room has less echo", () => {
  assert.ok(R.withStudents(room, 1.5, 30) < 1.5);
  assert.ok(Math.abs(R.withStudents(room, 1.5, 0) - 1.5) < 1e-12);
});

test("the plan reaches the target and fits in the room", () => {
  for (const rt of [0.8, 1.4, 2.5]) {
    const { plan, reached } = R.bestPlan(room, rt, MATERIALS);
    assert.ok(reached);
    assert.ok(R.rtWithPlan(room, rt, plan, MATERIALS) <= 0.6 + 1e-9);
    const cap = R.capacities(room);
    for (const place of Object.keys(cap)) {
      const used = MATERIALS.filter((m) => m.place === place).reduce((s, m) => s + (plan[m.key] || 0), 0);
      assert.ok(used <= cap[place]);
    }
  }
});

test("no plan of two materials beats the cheapest plan by more than rounding", () => {
  const prices = { curtain: 180, panel: 420, tile: 260, carpet: 300, felt: 90 };
  const { plan, reached } = R.bestPlan(room, 1.4, MATERIALS, { mode: "cost", prices });
  assert.ok(reached);
  const mine = total(plan, prices);
  const cap = R.capacities(room);
  const priced = MATERIALS.filter((m) => prices[m.key]);
  let best = Infinity;
  for (const a of priced) for (const b of priced) {
    if (a === b) continue;
    for (let i = 0; i <= cap[a.place]; i++) for (let j = 0; j <= cap[b.place]; j++) {
      if (a.place === b.place && i + j > cap[a.place]) continue;
      if (R.rtWithPlan(room, 1.4, { [a.key]: i, [b.key]: j }, MATERIALS) <= 0.6) best = Math.min(best, i * prices[a.key] + j * prices[b.key]);
    }
  }
  assert.ok(mine <= best + 420, `${mine} vs ${best}`);
});

test("never spends more than the budget, and says it was not enough", () => {
  const prices = { curtain: 180, panel: 420 };
  const { plan, reached } = R.bestPlan(room, 1.4, MATERIALS, { mode: "cost", prices, budget: 2000 });
  assert.equal(reached, false);
  assert.ok(total(plan, prices) <= 2000 && total(plan, prices) > 1500);
});

test("a good room needs an empty plan", () => {
  assert.deepEqual(R.bestPlan(room, 0.5, MATERIALS), { plan: {}, reached: true });
});

test("speech index falls with echo, noise and distance, and stays in 0-1", () => {
  const s = (rt, d, noise) => R.speechIndex(room, rt, d, { noise, voice: 66 });
  assert.ok(s(0.6, 6, 45) > s(1.2, 6, 45));
  assert.ok(s(1.2, 6, 35) > s(1.2, 6, 55));
  assert.ok(s(1.2, 1, 45) > s(1.2, 6, 45));
  for (const rt of [0.2, 1, 5]) for (const n of [20, 60, 100]) assert.ok(s(rt, 5, n) >= 0 && s(rt, 5, n) <= 1);
});

test("far from the voice, without noise, it matches the pure-echo formula", () => {
  // Classic result: m = 1 / sqrt(1 + (2 pi F T / 13.8)^2)
  const big = { length: 60, width: 60, height: 10 };
  const fs = [0.63, 0.8, 1, 1.25, 1.6, 2, 2.5, 3.15, 4, 5, 6.3, 8, 10, 12.5];
  const T = 2;
  const expected = fs.reduce((sum, f) => {
    const m = 1 / Math.sqrt(1 + ((2 * Math.PI * f * T) / 13.8) ** 2);
    const snr = Math.max(-15, Math.min(15, 10 * Math.log10(m / (1 - m))));
    return sum + (snr + 15) / 30;
  }, 0) / fs.length;
  assert.ok(Math.abs(R.speechIndex(big, T, 1e6, { noise: -100, voice: 66 }) - expected) < 0.001);
});

test("echo equals direct voice at the critical distance", () => {
  const e = R.energies({ length: 20, width: 20, height: 6 }, 1.2, R.criticalDistance({ length: 20, width: 20, height: 6 }, 1.2));
  assert.ok(Math.abs(e.direct / e.echo - 1) < 1e-9);
});

test("the diagnosis blames the right thing", () => {
  assert.equal(R.diagnose(room, 2.2, { noise: 35, voice: 66 }).cause, "echo");
  assert.equal(R.diagnose(room, 0.5, { noise: 60, voice: 60 }).cause, "noise");
  assert.equal(R.diagnose(room, 0.5, { noise: 35, voice: 66 }).cause, "none");
});

test("desks stay inside the room, and the best one is near the teacher", () => {
  for (const r of [room, { length: 2, width: 2, height: 2 }, { length: 15, width: 12, height: 5 }]) {
    const { list, rows, cols } = R.seats(r);
    assert.equal(list.length, rows * cols);
    for (const s of list) assert.ok(s.x > 0 && s.x < r.width && s.y > 0 && s.y < r.length);
  }
  const map = R.seatMap(room, 1.2, { noise: 45, voice: 66 }, { x: 0.5, y: 0.8 });
  assert.deepEqual([map.best[0].row, map.best[0].col], [0, 0]);
});

test("before/after only claims a change larger than the doubt", () => {
  assert.equal(R.compare({ rt: 1.4, margin: 0.05 }, { rt: 0.7, margin: 0.05 }).verdict, "better");
  assert.equal(R.compare({ rt: 1.4, margin: 0.1 }, { rt: 1.35, margin: 0.1 }).verdict, "same");
  assert.equal(R.compare({ rt: 0.7, margin: 0.02 }, { rt: 1.0, margin: 0.02 }).verdict, "worse");
});

test("the simulated desk echo has the energy the model predicts", () => {
  const ir = R.deskImpulse(room, 1.2, 6, 48000, randomSource(4));
  const tail = ir.subarray(1).reduce((s, v) => s + v * v, 0);
  assert.ok(Math.abs(tail / R.energies(room, 1.2, 6).echo - 1) < 0.1);
});
