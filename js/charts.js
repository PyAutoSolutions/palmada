// Palmada - charts, as plain SVG and canvas.
import { spectrogram } from "./dsp.js";

const INK = "#22101a", NOW = "#d8452b", AFTER = "#14756c", GRID = "#e6d9dc";
const text = (x, y, s, extra = "") => `<text x="${x}" y="${y}" font-size="13" fill="${INK}" ${extra}>${s}</text>`;

function open(svg, height) {
  const W = Math.max(280, svg.clientWidth || 340);
  svg.setAttribute("viewBox", `0 0 ${W} ${height}`);
  svg.style.height = `${height}px`;
  return W;
}

// How the sound fades. lines: [{ points: [[s, dB]], color, width, dash, label }]
export function decayChart(svg, lines, { seconds, num }) {
  const H = 270, W = open(svg, H), L = 44, R = 14, T = 14, B = 44, floor = -45;
  const end = Math.max(...lines.map((l) => l.points.filter((p) => p[1] >= floor).at(-1)?.[0] ?? 0), 0.3);
  const x = (s) => L + (s / end) * (W - L - R), y = (d) => T + (d / floor) * (H - T - B);
  let out = "";
  for (let d = 0; d >= floor; d -= 15) out += `<path d="M${L} ${y(d)}H${W - R}" stroke="${GRID}"/>${text(L - 8, y(d) + 4, d ? `−${-d}` : "0", 'text-anchor="end"')}`;
  const step = [0.1, 0.2, 0.5, 1, 2].find((s) => end / s <= 5) ?? 4;
  for (let s = 0; s <= end + 1e-9; s += step) out += text(x(s), H - 24, num(s, 1), 'text-anchor="middle"');
  out += text(W - R, H - 6, seconds, 'text-anchor="end"') + text(4, H - 6, "dB");
  for (const l of lines) {
    const d = l.points.filter((p) => p[1] >= floor).map(([s, v], i) => `${i ? "L" : "M"}${x(s).toFixed(1)} ${y(v).toFixed(1)}`).join("");
    out += `<path d="${d}" fill="none" stroke="${l.color}" stroke-width="${l.width ?? 2}" stroke-linejoin="round" ${l.dash ? 'stroke-dasharray="6 6"' : ""} opacity="${l.opacity ?? 1}"/>`;
  }
  svg.innerHTML = out;
}

// Echo by frequency: now, after the plan, and the limit.
export function bandChart(svg, bands, after, target, { num, limit }) {
  const H = 270, W = open(svg, H), L = 38, R = 10, T = 26, B = 44;
  const top = Math.max(target * 1.25, ...bands.map((b) => b.rt ?? 0)) * 1.08;
  const y = (v) => H - B - (v / top) * (H - T - B);
  const slot = (W - L - R) / bands.length, wide = Math.min(26, slot * 0.34);
  let out = "";
  const step = [0.2, 0.5, 1, 2, 5].find((s) => top / s <= 5) ?? 10;
  for (let v = 0; v <= top; v += step) out += `<path d="M${L} ${y(v)}H${W - R}" stroke="${GRID}"/>${text(L - 6, y(v) + 4, num(v, 1), 'text-anchor="end"')}`;
  bands.forEach((b, i) => {
    const c = L + slot * (i + 0.5);
    if (b.rt == null) out += text(c, y(0) - 6, "–", 'text-anchor="middle"');
    else {
      out += `<rect x="${c - (after ? wide + 1 : wide / 2)}" y="${y(b.rt)}" width="${wide}" height="${y(0) - y(b.rt)}" rx="2" fill="${NOW}"/>`;
      if (after?.[i] != null) out += `<rect x="${c + 1}" y="${y(after[i])}" width="${wide}" height="${y(0) - y(after[i])}" rx="2" fill="${AFTER}"/>`;
    }
    out += text(c, H - 24, b.hz >= 1000 ? `${b.hz / 1000}k` : b.hz, 'text-anchor="middle"');
  });
  out += `<path d="M${L} ${y(target)}H${W - R}" stroke="${INK}" stroke-width="2" stroke-dasharray="6 6"/>`;
  out += text(W - R, 14, limit, 'text-anchor="end" font-weight="700"') + text(W - R, H - 6, "Hz", 'text-anchor="end"') + text(4, H - 6, "s");
  svg.innerHTML = out;
}

// Heat map of one clap: time across, pitch upwards.
const RAMP = [[34, 16, 26], [92, 24, 48], [178, 48, 52], [232, 112, 62], [255, 206, 158], [255, 250, 245]];
export function spectrogramChart(canvas, samples, fs) {
  const s = spectrogram(samples, fs, { columns: 220, rows: 72 });
  canvas.width = 220; canvas.height = 72;
  const g = canvas.getContext("2d"), image = g.createImageData(220, 72);
  s.grid.forEach((column, c) => column.forEach((level, r) => {
    const k = Math.max(0, Math.min(0.9999, 1 + level / 75)) * (RAMP.length - 1);
    const a = RAMP[Math.floor(k)], b = RAMP[Math.floor(k) + 1], f = k % 1, i = ((71 - r) * 220 + c) * 4;
    for (let j = 0; j < 3; j++) image.data[i + j] = a[j] + (b[j] - a[j]) * f;
    image.data[i + 3] = 255;
  }));
  g.putImageData(image, 0, 0);
  return s.seconds;
}

// Noise over time against a limit. values in dB above silence.
export function noiseChart(svg, values, limit) {
  const H = 170, W = open(svg, H), top = 45;
  const y = (v) => H - 8 - (Math.max(0, Math.min(top, v)) / top) * (H - 16);
  const step = W / 300;
  const line = values.map((v, i) => `${i ? "L" : "M"}${(i * step).toFixed(1)} ${y(v).toFixed(1)}`).join("");
  svg.innerHTML = `<path d="${line}" fill="none" stroke="#ffd9c9" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M0 ${y(limit)}H${W}" stroke="#fff" stroke-width="2" stroke-dasharray="6 6"/>`;
}
export const COLORS = { INK, NOW, AFTER };
