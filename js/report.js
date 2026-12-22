// Palmada - the printable report and the letter. They receive finished numbers
// (view) and only decide how to present them.
import { drawMap } from "./map.js";

export const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
function table(rows, { head, className } = {}) {
  const node = el("table", className);
  if (head) {
    const tr = el("tr");
    head.forEach((h) => { const th = el("th", "", h); th.scope = "col"; tr.append(th); });
    const thead = el("thead"); thead.append(tr); node.append(thead);
  }
  const body = el("tbody");
  for (const row of rows) { const tr = el("tr"); row.forEach((c) => tr.append(el("td", "", c))); body.append(tr); }
  node.append(body);
  return node;
}

export function drawReport(paper, v, { t, num }) {
  const { room, result, before, after, plan } = v;
  const section = (key, ...content) => [el("h2", "", t(key)), ...content];
  const map = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  map.setAttribute("class", "map");
  map.setAttribute("role", "img");
  map.setAttribute("aria-label", v.mapText);
  drawMap(map, room, before, v.teacher, { board: t("board") });
  const value = (x, d = 2) => (x == null ? "–" : num(x, d));
  const parts = [
    v.example && el("p", "sample", t("rExample")),
    el("h1", "", t("reportTitle")),
    table([
      [t("name"), v.name], [t("rDate"), v.date],
      [t("rSize"), `${num(room.length, 1)} × ${num(room.width, 1)} × ${num(room.height, 1)} m`],
      [t("rVolume"), `${num(v.volume, 0)} m³`], [t("rMethod"), t("rMethodV", result)],
    ], { className: "facts" }),
    ...section("rVerdict", el("p", "strong", v.headline), el("p", "", v.margin), el("p", "", v.quality), el("p", "", v.diagnosis)),
    ...section("rBands", table(
      result.bands.map((b) => [`${b.hz} Hz`, value(b.rt), value(b.edt), value(b.c50, 1), b.d50 == null ? "–" : num(100 * b.d50, 0)]),
      { head: [t("rFreq"), "T20 (s)", "EDT (s)", "C50 (dB)", "D50 (%)"] })),
    ...section("rMap", el("p", "", v.mapText), map, el("p", "", v.bestSeat)),
    ...(v.over ? section("rPlan", ...(plan.length ? [
      table(plan.map((p) => [p.name, `${p.m2} m²`, p.cost ? v.money(p.cost) : "–"]), { head: [t("colMaterial"), t("colArea"), t("outCost")] }),
      el("p", "", t("rPlanSum", { rt: num(v.afterRt, 2), ok: after.desks.length - after.hard, total: after.desks.length })),
    ] : [el("p", "", t("rPlanNone"))])) : []),
    el("p", "small", t("rLimits")),
    el("p", "sign", t("rSign")),
  ];
  paper.replaceChildren(...parts.filter(Boolean));
}

export function letterText(v, { t, num }) {
  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const plan = !v.over ? t("letterOk")
    : !v.plan.length ? t("letterNoPlan")
    : t("letterPlan", {
      items: v.plan.map((p) => `${p.m2} m² (${lower(p.name)})`).join("; "),
      after: num(v.afterRt, 2), cost: v.cost ? t("letterCost", { cost: v.money(v.cost) }) : "",
    });
  return t("letter", {
    name: v.name, l: num(v.room.length, 1), w: num(v.room.width, 1), h: num(v.room.height, 1),
    rt: num(v.result.rt, 2), target: num(v.target, 1), hard: v.before.hard, total: v.before.desks.length, plan,
  });
}
