// Palmada - room model.
// From one measured echo time and the size of the room it works out how well
// each desk hears the teacher, what is to blame, and the best way to fix it.

const Q = 2; // a mouth sends about twice as much sound forward as on average
const PER_STUDENT = 0.4; // m2 of absorption per seated person (tables give 0.2-0.5)
// Speeds at which speech rises and falls (Hz), the 14 used by the STI method.
const MODULATIONS = [0.63, 0.8, 1, 1.25, 1.6, 2, 2.5, 3.15, 4, 5, 6.3, 8, 10, 12.5];

// Rounded assumptions in dB(A), not phone measurements: a phone microphone is
// not calibrated, so it cannot report real decibels.
export const NOISE = { quiet: 35, normal: 45, loud: 55 };
export const VOICE = { normal: 60, raised: 66, amplified: 72 }; // at 1 m

// Longest echo recommended by ANSI/ASA S12.60 for an empty classroom (seconds).
// The standard sets no limit above 566 m3; there 0.7 is only a guide.
export const targetFor = (room) => (volume(room) <= 283 ? 0.6 : 0.7);
export const coveredByStandard = (room) => volume(room) <= 566;

export const volume = (r) => r.length * r.width * r.height;
export const surface = (r) =>
  2 * (r.length * r.width + r.length * r.height + r.width * r.height);

// ---------- Sabine: RT = 0.161 V / A ----------
// A is the "absorption": the m2 of perfect absorber that the room is worth.

export const absorption = (room, rt) => (0.161 * volume(room)) / rt;
export const rtFromAbsorption = (room, a) => (0.161 * volume(room)) / a;
export const withStudents = (room, rt, n) =>
  rtFromAbsorption(room, absorption(room, rt) + n * PER_STUDENT);

// Covering a hard surface removes what that surface already absorbed, so only
// the difference counts.
export function gainPerM2(room, rt, alpha) {
  const average = Math.min(0.95, absorption(room, rt) / surface(room));
  return Math.max(0, alpha - average);
}

// How much of each surface can really be covered.
export function capacities(room) {
  const floor = room.length * room.width;
  return {
    walls: Math.floor(0.6 * 2 * (room.length + room.width) * room.height), // board, doors, windows
    ceiling: Math.floor(0.9 * floor), // lamps
    floor: Math.floor(0.9 * floor),
  };
}

// plan = { materialKey: m2 }. Echo after adding everything in the plan.
export function rtWithPlan(room, rt, plan, materials) {
  let a = absorption(room, rt);
  for (const m of materials) a += (plan[m.key] || 0) * gainPerM2(room, rt, m.alpha);
  return rtFromAbsorption(room, a);
}

// Best plan. mode "area": fewest m2. mode "cost": least money (needs prices).
// There is one goal (absorption) and each material gives a fixed amount per m2,
// so taking the best ratio first is optimal: the fractional knapsack problem.
// Whole m2 are used, so the result can exceed the minimum by under one m2 per surface.
export function bestPlan(room, rt, materials, { mode = "area", prices = {}, budget = Infinity, target = targetFor(room) } = {}) {
  const plan = {};
  const left = capacities(room);
  let missing = absorption(room, target) - absorption(room, rt);
  let money = budget;
  const options = materials
    .map((m) => ({ ...m, gain: gainPerM2(room, rt, m.alpha), price: Number(prices[m.key]) || 0 }))
    .filter((m) => m.gain > 0.02 && (mode === "area" ? true : m.price > 0))
    .map((m) => ({ ...m, ratio: mode === "area" ? m.gain : m.gain / m.price }))
    .sort((a, b) => b.ratio - a.ratio || b.gain - a.gain);
  for (const m of options) {
    if (missing <= 1e-9) break;
    let m2 = Math.min(left[m.place], Math.ceil(missing / m.gain - 1e-9));
    if (m.price > 0 && Number.isFinite(money)) m2 = Math.min(m2, Math.floor(money / m.price + 1e-9));
    if (m2 <= 0) continue;
    plan[m.key] = m2;
    left[m.place] -= m2;
    missing -= m2 * m.gain;
    money -= m2 * m.price;
  }
  return { plan, reached: missing <= 1e-9 };
}

// ---------- Speech clarity at one point ----------

// Sound energy reaching a listener, relative to the direct voice at 1 m.
export function energies(room, rt, distance, { noise = 45, voice = 66 } = {}) {
  const d = Math.max(1, distance);
  return {
    direct: 1 / (d * d),
    echo: (16 * Math.PI) / (Q * absorption(room, rt)),
    noise: 10 ** ((noise - voice) / 10),
  };
}
// Distance at which echo becomes as strong as the direct voice.
export const criticalDistance = (room, rt) => Math.sqrt((Q * absorption(room, rt)) / (16 * Math.PI));

// Speech Transmission Index, 0 (nothing understood) to 1 (perfect).
// Simplified: one band instead of seven. For each modulation speed we ask how
// much of the rise and fall of the voice survives the echo and the noise
// (Houtgast, Steeneken & Plomp 1980: direct sound + exponential decay + noise).
export function speechIndex(room, rt, distance, levels) {
  const { direct, echo, noise } = energies(room, rt, distance, levels);
  let sum = 0;
  for (const f of MODULATIONS) {
    const w = (2 * Math.PI * f * rt) / 13.8;
    const real = direct + echo / (1 + w * w);
    const imag = (echo * w) / (1 + w * w);
    const m = Math.hypot(real, imag) / (direct + echo + noise);
    const snr = 10 * Math.log10(m / (1 - m));
    sum += (Math.min(15, Math.max(-15, snr)) + 15) / 30;
  }
  return sum / MODULATIONS.length;
}

export const CATEGORIES = ["excellent", "good", "fair", "poor", "bad"];
export function category(sti) {
  if (sti >= 0.75) return "excellent";
  if (sti >= 0.6) return "good";
  if (sti >= 0.45) return "fair";
  if (sti >= 0.3) return "poor";
  return "bad";
}

// ---------- Desks ----------

// Desks on a grid about 1.2 m apart. x runs across the room, y from the board.
export function seats(room) {
  const cols = Math.max(2, Math.min(8, Math.floor((room.width - 0.8) / 1.2)));
  const rows = Math.max(1, Math.min(9, Math.floor((room.length - 2.4) / 1.2)));
  const list = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      list.push({
        row, col,
        x: ((col + 0.5) / cols) * (room.width - 0.8) + 0.4,
        y: rows === 1 ? Math.min(2.2, room.length - 0.6) : 2.2 + (row * (room.length - 3)) / (rows - 1),
      });
    }
  }
  return { rows, cols, list };
}
export const frontCentre = (room) => ({ x: room.width / 2, y: 0.8 });

export function seatMap(room, rt, levels, teacher = frontCentre(room)) {
  const { rows, cols, list } = seats(room);
  const desks = list.map((s) => {
    const distance = Math.hypot(s.x - teacher.x, s.y - teacher.y);
    const sti = speechIndex(room, rt, distance, levels);
    return { ...s, distance, sti, category: category(sti) };
  });
  const mean = desks.reduce((s, d) => s + d.sti, 0) / desks.length;
  const best = [...desks].sort((a, b) => b.sti - a.sti).slice(0, 3);
  return { rows, cols, desks, mean, best, hard: desks.filter((d) => d.sti < 0.6).length };
}

// What is to blame? Compare how much clarity improves by fixing only the echo
// with how much it improves by fixing only the noise.
export function diagnose(room, rt, levels, students = 0, teacher) {
  const at = (r, l) => seatMap(room, withStudents(room, r, students), l, teacher).mean;
  const now = at(rt, levels);
  const lessEcho = at(Math.min(rt, targetFor(room)), levels);
  const lessNoise = at(rt, { ...levels, noise: Math.min(levels.noise, NOISE.quiet) });
  const both = at(Math.min(rt, targetFor(room)), { ...levels, noise: Math.min(levels.noise, NOISE.quiet) });
  const echo = lessEcho - now, noise = lessNoise - now;
  const cause = Math.max(echo, noise) < 0.03 ? "none" : echo > 1.5 * noise ? "echo" : noise > 1.5 * echo ? "noise" : "both";
  return { now, lessEcho, lessNoise, both, cause };
}

// Compare two measurements of the same room, with their margins of error.
export function compare(before, after) {
  const change = after.rt - before.rt;
  const doubt = Math.hypot(before.margin ?? 0.1 * before.rt, after.margin ?? 0.1 * after.rt);
  // Moving the phone alone changes the result a little, so ask for 5 % at least.
  const clear = Math.abs(change) > Math.max(doubt, 0.05 * before.rt);
  return { change, percent: (100 * change) / before.rt, verdict: !clear ? "same" : change < 0 ? "better" : "worse" };
}

// ---------- Listening ----------

// Echo to convolve with a voice so it sounds like it does from one desk:
// a direct click followed by noise that fades 60 dB in rt seconds.
export function deskImpulse(room, rt, distance, fs, random = Math.random) {
  const { direct, echo } = energies(room, rt, distance);
  const ir = new Float32Array(Math.ceil(Math.min(4, rt * 1.1) * fs));
  const k = 6.9078 / (rt * fs);
  // Noise of variance s2 fading as exp(-2kn) adds up to s2 / 2k.
  const s = Math.sqrt(echo * 2 * k * 3); // uniform noise in -1..1 has variance 1/3
  for (let n = 1; n < ir.length; n++) ir[n] = s * Math.exp(-k * n) * (random() * 2 - 1);
  ir[0] = Math.sqrt(direct);
  return ir;
}
