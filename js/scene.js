// Palmada - the classroom in 3D, drawn on a plain 2D canvas (no libraries).
// The dots are sound: they leave the teacher, bounce off the surfaces like
// billiard balls and fade at the rate measured in the room.
import { randomSource } from "./dsp.js";

const DESK = { excellent: "#1d8a7f", good: "#1d8a7f", fair: "#e3a72f", poor: "#d8452b", bad: "#8d1733" };
const COVER = { curtain: "#b9788a", lightCurtain: "#d9b3bd", panel: "#c98f6b", felt: "#a98c96", tile: "#e9e2e4", plaster: "#d8cdd0", carpet: "#8d4a5d", thinCarpet: "#a87a87" };
const DOTS = 420, SLOW = 14; // sound is shown 14 times slower than real
const SPEED = 343;

const shade = (hex, k) => {
  const v = parseInt(hex.slice(1), 16);
  return `rgb(${[16, 8, 0].map((s) => Math.round(((v >> s) & 255) * k)).join()})`;
};
// Position after travelling d along one axis of length L, bouncing at both ends.
const bounce = (d, L) => { const m = ((d % (2 * L)) + 2 * L) % (2 * L); return m > L ? 2 * L - m : m; };

export class Scene {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext("2d");
    this.yaw = -0.62; this.pitch = 0.5; this.auto = true;
    this.clock = 0; this.last = 0; this.visible = true;
    const rand = randomSource(11);
    this.rays = Array.from({ length: DOTS }, () => {
      const z = rand() * 2 - 1, a = rand() * 2 * Math.PI, r = Math.sqrt(1 - z * z);
      return [r * Math.cos(a), r * Math.sin(a), z];
    });
    this.still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let drag = null;
    canvas.addEventListener("pointerdown", (e) => { drag = [e.clientX, e.clientY]; this.auto = false; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener("pointermove", (e) => {
      if (!drag) return;
      this.turn((e.clientX - drag[0]) * 0.008, (e.clientY - drag[1]) * 0.005);
      drag = [e.clientX, e.clientY];
    });
    for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => { drag = null; });
    canvas.addEventListener("keydown", (e) => {
      const step = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08] }[e.key];
      if (step) { e.preventDefault(); this.auto = false; this.turn(...step); }
    });
    const resize = new ResizeObserver(() => { this.fit(); this.draw(); });
    resize.observe(canvas);
    const watch = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.loop(); });
    watch.observe(canvas);
  }
  turn(yaw, pitch) {
    this.yaw += yaw;
    this.pitch = Math.max(0.12, Math.min(1.35, this.pitch + pitch));
    this.draw();
  }
  // data: { room, rt, desks, teacher, plan, materials }
  set(data) { this.data = data; this.draw(); this.loop(); }
  clap() { this.clock = 0; this.loop(); }

  fit() {
    const box = this.canvas.getBoundingClientRect();
    const k = Math.min(2, devicePixelRatio || 1);
    this.w = box.width; this.h = box.height;
    this.canvas.width = Math.round(box.width * k); this.canvas.height = Math.round(box.height * k);
    this.g.setTransform(k, 0, 0, k, 0, 0);
  }
  loop() {
    if (this.running || this.still) return;
    this.running = true;
    const step = (now) => {
      if (!this.visible || !this.data || document.hidden) { this.running = false; this.last = 0; return; }
      const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
      this.last = now;
      this.clock += dt / SLOW;
      if (this.clock > Math.max(0.35, this.data.rt * 0.75)) this.clock = 0;
      if (this.auto) this.yaw += dt * 0.09;
      this.draw();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // Room coordinates (x across, y away from the board, z up) to the screen.
  project([x, y, z]) {
    const { room } = this.data;
    const a = x - room.width / 2, b = y - room.length / 2, c = z - room.height / 2;
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const u = a * cy - b * sy, v = a * sy + b * cy;
    const depth = v * cp - c * sp, up = v * sp + c * cp;
    const k = this.scale / (1 + depth / this.far); // farther things look smaller
    return [this.w / 2 + u * k, this.h / 2 - up * k, depth];
  }
  face(points, fill, stroke) {
    const { g } = this;
    g.beginPath();
    points.forEach((p, i) => { const [x, y] = this.project(p); i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.stroke(); }
  }
  box(x, y, z, dx, dy, dz, color) {
    const X = x + dx, Y = y + dy, Z = z + dz;
    const sides = [
      [[[x, y, z], [X, y, z], [X, y, Z], [x, y, Z]], 0.72], [[[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], 0.72],
      [[[x, y, z], [x, Y, z], [x, Y, Z], [x, y, Z]], 0.56], [[[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]], 0.56],
      [[[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], 1],
    ].map(([p, k]) => ({ p, k, d: p.reduce((s, q) => s + this.project(q)[2], 0) })).sort((a, b) => b.d - a.d);
    for (const s of sides) this.face(s.p, shade(color, s.k));
  }

  draw() {
    if (!this.data) return;
    if (!this.w) this.fit();
    if (!this.w) return;
    const { g, data: { room, desks, teacher, rt, plan = {}, materials = [] } } = this;
    const { length: L, width: W, height: H } = room;
    const size = Math.hypot(L, W, H);
    this.far = size * 2.6;
    this.scale = Math.min(this.w / (Math.hypot(L, W) * 1.12), this.h / (size * 0.84));
    g.clearRect(0, 0, this.w, this.h);
    g.lineJoin = "round"; g.lineWidth = 1;

    // Only the walls behind the scene are drawn, so that we can look inside.
    const mid = (p) => p.reduce((s, q) => s + this.project(q)[2], 0) / p.length;
    const walls = [
      { p: [[0, 0, 0], [W, 0, 0], [W, 0, H], [0, 0, H]], len: W, at: (u) => [u, 0.02], name: "front" },
      { p: [[0, L, 0], [W, L, 0], [W, L, H], [0, L, H]], len: W, at: (u) => [u, L - 0.02] },
      { p: [[0, 0, 0], [0, L, 0], [0, L, H], [0, 0, H]], len: L, at: (u) => [0.02, u] },
      { p: [[W, 0, 0], [W, L, 0], [W, L, H], [W, 0, H]], len: L, at: (u) => [W - 0.02, u] },
    ];
    const line = "rgba(255,236,238,.5)";
    this.face([[0, 0, 0], [W, 0, 0], [W, L, 0], [0, L, 0]], "#6d2a3c", line);
    // Material on the floor grows from the back of the room.
    let used = 0;
    for (const m of materials) if (m.place === "floor" && plan[m.key]) {
      const depth = plan[m.key] / W;
      const y1 = L - used, y0 = Math.max(0, y1 - depth);
      this.face([[0, y0, 0.01], [W, y0, 0.01], [W, y1, 0.01], [0, y1, 0.01]], COVER[m.key]);
      used += depth;
    }
    const seen = walls.filter((w) => mid(w.p) > 0);
    // Wall material is shared evenly between the four walls.
    const strips = materials.filter((m) => m.place === "walls" && plan[m.key]);
    for (const w of seen) {
      this.face(w.p, w.name ? "#82384c" : "#772f43", line);
      let u = w.len * 0.04;
      for (const m of strips) {
        const wide = (plan[m.key] / (2 * (L + W))) * w.len / (H * 0.8);
        const v = Math.min(w.len * 0.96, u + wide);
        const a = w.at(u), b = w.at(v);
        this.face([[...a, H * 0.12], [...b, H * 0.12], [...b, H * 0.92], [...a, H * 0.92]], COVER[m.key]);
        u = v;
      }
      if (w.name) this.face([[W * 0.22, 0.03, 0.9], [W * 0.78, 0.03, 0.9], [W * 0.78, 0.03, Math.min(H, 2.1)], [W * 0.22, 0.03, Math.min(H, 2.1)]], "#f7eff0");
    }

    const things = desks.map((d) => ({ d: this.project([d.x, d.y, 0.5])[2], draw: () => this.box(d.x - 0.3, d.y - 0.22, 0, 0.6, 0.44, 0.72, DESK[d.category]) }));
    things.push({ d: this.project([teacher.x, teacher.y, 0.8])[2], draw: () => {
      this.box(teacher.x - 0.2, teacher.y - 0.14, 0, 0.4, 0.28, 1.4, "#fff4f2");
      const [x, y] = this.project([teacher.x, teacher.y, 1.62]);
      g.fillStyle = "#fff4f2"; g.beginPath(); g.arc(x, y, this.scale * 0.17, 0, 7); g.fill();
    } });
    things.sort((a, b) => b.d - a.d).forEach((t) => t.draw());

    // Sound
    const t = this.still ? 0.02 : this.clock;
    const fade = 10 ** ((-60 * t) / rt / 20); // amplitude left
    if (fade > 0.004) {
      g.fillStyle = "#ffd9c9";
      const visible = Math.max(0, 1 + (20 * Math.log10(fade)) / 48);
      const r = Math.max(1.1, this.scale * 0.035);
      for (const [dx, dy, dz] of this.rays) {
        const far = SPEED * t;
        const [x, y, depth] = this.project([bounce(teacher.x + dx * far, W), bounce(teacher.y + dy * far, L), bounce(1.5 + dz * far, H)]);
        g.globalAlpha = visible * (depth < 0 ? 0.95 : 0.6);
        g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      }
      g.globalAlpha = 1;
    }
    // Front edges and ceiling outline
    g.strokeStyle = line;
    this.face([[0, 0, H], [W, 0, H], [W, L, H], [0, L, H]], null, line);
    for (const m of materials) if (m.place === "ceiling" && plan[m.key]) {
      const k = Math.sqrt(Math.min(1, plan[m.key] / (W * L)));
      this.face([[W / 2 - (W * k) / 2, L / 2 - (L * k) / 2, H], [W / 2 + (W * k) / 2, L / 2 - (L * k) / 2, H], [W / 2 + (W * k) / 2, L / 2 + (L * k) / 2, H], [W / 2 - (W * k) / 2, L / 2 + (L * k) / 2, H]], "rgba(255,244,242,.22)", "#fff4f2");
    }
    for (const [x, y] of [[0, 0], [W, 0], [W, L], [0, L]]) this.face([[x, y, 0], [x, y, H]], null, line);
  }
}
