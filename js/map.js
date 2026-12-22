// Palmada - the floor plan of the classroom, seen from above (SVG, in metres).
export const SEAT_COLORS = { excellent: "#0d5a53", good: "#2b958a", fair: "#e9b44c", poor: "#d8452b", bad: "#7a1029" };

// interactive = { selected, onSelect(desk), onTeacher({x, y}), label(desk), teacherLabel }
export function drawMap(svg, room, map, teacher, { board, interactive } = {}) {
  const { width: W, length: L } = room;
  const m = 0.35;
  svg.setAttribute("viewBox", `${-m} ${-m} ${W + 2 * m} ${L + 2 * m}`);
  const gapX = (W - 0.8) / map.cols, gapY = map.rows > 1 ? (L - 3) / (map.rows - 1) : 1.2;
  const w = Math.min(0.95, gapX * 0.86), h = Math.min(0.72, gapY * 0.74);
  const best = new Set(map.best.map((d) => `${d.row}-${d.col}`));
  const desks = map.desks.map((d, i) => {
    const light = d.category === "fair";
    const on = interactive && interactive.selected === i;
    return `<g class="d" data-i="${i}" ${interactive ? `tabindex="0" role="button" aria-pressed="${on}" aria-label="${interactive.label(d)}"` : ""}>
      <rect x="${d.x - w / 2}" y="${d.y - h / 2}" width="${w}" height="${h}" fill="${SEAT_COLORS[d.category]}" ${on ? 'stroke="#22101a" stroke-width=".09"' : ""}/>
      <text x="${d.x}" y="${d.y + 0.12}" text-anchor="middle" font-size=".34" font-weight="700" fill="${light ? "#22101a" : "#fff"}">${Math.round(d.sti * 100)}</text>
      ${best.has(`${d.row}-${d.col}`) ? `<circle cx="${d.x + w / 2}" cy="${d.y - h / 2}" r=".12" fill="#fff" stroke="#22101a" stroke-width=".05"/>` : ""}</g>`;
  }).join("");
  svg.innerHTML = `<rect width="${W}" height="${L}" fill="#fff" stroke="#22101a" stroke-width=".07"/>
    <rect x="${W * 0.22}" y="-.09" width="${W * 0.56}" height=".18" fill="#22101a"><title>${board}</title></rect>${desks}
    <g class="t" ${interactive ? `tabindex="0" role="button" aria-label="${interactive.teacherLabel}"` : ""}>
      <circle cx="${teacher.x}" cy="${teacher.y}" r=".5" fill="transparent"/><circle cx="${teacher.x}" cy="${teacher.y}" r=".27" fill="#22101a"/>
      <circle cx="${teacher.x}" cy="${teacher.y}" r=".11" fill="#ffb8a2"/></g>`;
  if (!interactive) return;

  const keep = (p) => ({ x: Math.max(0.3, Math.min(W - 0.3, p.x)), y: Math.max(0.3, Math.min(L - 0.3, p.y)) });
  const point = (e) => {
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    return keep(q);
  };
  // Handlers live on the svg itself, so they survive every redraw while dragging.
  svg.onpointerdown = (e) => { if (e.target.closest(".t")) { svg.dataset.drag = "1"; svg.setPointerCapture(e.pointerId); } };
  svg.onpointermove = (e) => { if (svg.dataset.drag) interactive.onTeacher(point(e)); };
  svg.onpointerup = svg.onpointercancel = () => { delete svg.dataset.drag; };
  svg.onclick = (e) => { const g = e.target.closest(".d"); if (g) interactive.onSelect(+g.dataset.i); };
  svg.onkeydown = (e) => {
    const g = e.target.closest(".d");
    if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); interactive.onSelect(+g.dataset.i); svg.querySelector(`[data-i="${g.dataset.i}"]`)?.focus(); }
    const step = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.25], ArrowDown: [0, 0.25] }[e.key];
    if (step && e.target.closest(".t")) {
      e.preventDefault();
      interactive.onTeacher(keep({ x: teacher.x + step[0], y: teacher.y + step[1] }));
      svg.querySelector(".t").focus();
    }
  };
}
