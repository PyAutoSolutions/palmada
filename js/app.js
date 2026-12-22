// Palmada - screens and events. The maths lives in dsp.js and room.js.
import { analyse, simulateClaps } from "./dsp.js";
import * as Room from "./room.js";
import { MATERIALS } from "./materials.js";
import * as Sound from "./audio.js";
import { Scene } from "./scene.js";
import * as Chart from "./charts.js";
import { drawMap, SEAT_COLORS } from "./map.js";
import { drawReport, letterText, el } from "./report.js";
import { TEXT, fill } from "./i18n.js";
import { SLOT, WORDS, targets } from "./words.js";

const $ = (id) => document.getElementById(id);
const all = (selector) => [...document.querySelectorAll(selector)];
const CLAPS = 4, LEAD = 1.5, EVERY = 3; // seconds
const VIEWS = all(".view").map((v) => v.id.slice(2));

// ---------- State ----------

const stored = (() => { try { return JSON.parse(localStorage.getItem("palmada-2")) || {}; } catch { return {}; } })();
const state = {
  lang: stored.lang || (navigator.language?.startsWith("es") ? "es" : "en"),
  saved: Array.isArray(stored.saved) ? stored.saved.filter(validRecord) : [],
  prices: stored.prices || {},
  // The measurement on screen
  room: null, result: null, name: "", date: null, example: true, processed: false, clip: null, savedNow: false,
  // Choices
  noise: "normal", voice: "raised", students: 30, teacher: null, desk: null, plan: {}, goal: "area", side: "before",
  ownVoice: null, error: null,
};
function remember() {
  const form = Object.fromEntries(["name", "length", "width", "height"].map((k) => [k, $(k).value]));
  try {
    localStorage.setItem("palmada-2", JSON.stringify({ lang: state.lang, saved: state.saved, prices: state.prices, form }));
    return true;
  } catch { return false; }
}
function goodRoom(r) {
  return r && r.length >= 2 && r.length <= 40 && r.width >= 2 && r.width <= 40 && r.height >= 2 && r.height <= 15;
}
function validRecord(m) {
  return Boolean(m && typeof m.name === "string" && goodRoom(m.room) && m.result?.rt > 0 && Array.isArray(m.result.bands) && !Number.isNaN(Date.parse(m.date)));
}

// ---------- Text ----------

const t = (key, values) => fill(TEXT[state.lang][key], values);
const locale = () => (state.lang === "es" ? "es-MX" : "en-US");
const num = (v, digits = 1) => v.toLocaleString(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits });
const money = (v) => `$${num(v, 0)}`;
const day = (d) => new Date(d).toLocaleDateString(locale(), { dateStyle: "long" });
const seatName = (d) => t("desk", { row: d.row + 1, col: d.col + 1 });

// ---------- Everything the screens need, worked out in one place ----------

function view() {
  const { room, result, plan, students } = state;
  const target = Room.targetFor(room), over = result.rt > target;
  const levels = { noise: Room.NOISE[state.noise], voice: Room.VOICE[state.voice] };
  const afterRt = over ? Room.rtWithPlan(room, result.rt, plan, MATERIALS) : result.rt;
  const full = (rt) => Room.withStudents(room, rt, students);
  const before = Room.seatMap(room, full(result.rt), levels, state.teacher);
  const after = Room.seatMap(room, full(afterRt), levels, state.teacher);
  const items = over ? MATERIALS.filter((m) => plan[m.key]).map((m) => ({
    key: m.key, name: t(m.key), m2: plan[m.key], cost: plan[m.key] * (state.prices[m.key] || 0),
  })) : [];
  const diag = Room.diagnose(room, result.rt, levels, students, state.teacher);
  const T = { rt: num(result.rt, 2), target: num(target, 1) };
  const best = before.best[0];
  return {
    room, result, target, over, levels, afterRt, before, after, plan: items, diag, T, money,
    fullBefore: full(result.rt), fullAfter: full(afterRt), teacher: state.teacher, volume: Room.volume(room),
    area: items.reduce((s, p) => s + p.m2, 0),
    cost: items.length && items.every((p) => p.cost) ? items.reduce((s, p) => s + p.cost, 0) : 0,
    example: state.example, name: state.example ? t("exampleName") : state.name, date: day(state.date),
    headline: t(over ? "resultOver" : "resultOk", T),
    margin: result.margin == null ? t("marginNone") : t("margin", { m: num(Math.max(0.01, result.margin), 2) }),
    quality: t({ good: "qGood", fair: "qFair", poor: "qPoor" }[result.quality], result),
    diagnosis: t({ echo: "diagEcho", noise: "diagNoise", both: "diagBoth", none: "diagNone" }[diag.cause]),
    mapText: mapText(before), bestSeat: t("bestSeat", { seat: t("bestSeatName", { row: best.row + 1, col: best.col + 1 }), sti: Math.round(best.sti * 100) }),
  };
}
function mapText({ hard, desks }) {
  const total = desks.length;
  return t(hard === 0 ? "mapNone" : hard === total ? "mapAll" : "mapHard", { hard, total });
}
// Echo in each band after the plan.
function bandsAfter() {
  const { room, result, plan } = state;
  return result.bands.map((b, k) => {
    if (b.rt == null) return null;
    let a = Room.absorption(room, b.rt);
    for (const m of MATERIALS) a += (plan[m.key] || 0) * Room.gainPerM2(room, b.rt, m.bands[k]);
    return Room.rtFromAbsorption(room, a);
  });
}

// ---------- Screens ----------

const scenes = {};
const draw = {
  home() {
    scenes.home ??= new Scene($("scene"));
    const v = view(), form = readRoom();
    // Before measuring, the scene follows the size typed in the form.
    const room = form ?? v.room;
    const same = ["length", "width", "height"].every((k) => room[k] === v.room[k]);
    const desks = same ? v.before.desks : Room.seatMap(room, v.fullBefore, v.levels).desks;
    scenes.home.set({ room, rt: v.result.rt, desks, teacher: same ? state.teacher : Room.frontCentre(room) });
    $("scene").setAttribute("aria-label", t("sceneHelp"));
  },
  result(v) {
    $("headline").textContent = v.headline;
    $("margin").textContent = v.margin;
    $("quality").textContent = v.quality;
    $("warnings").replaceChildren(...[
      v.result.clipped && t("clipped"), state.processed && t("processed"), !Room.coveredByStandard(v.room) && t("unusual", v.T),
    ].filter(Boolean).map((w) => el("li", "", w)));
    $("save").hidden = state.example; // only real measurements are kept
    $("save").disabled = state.savedNow;
    $("save").textContent = t(state.savedNow ? "saved" : "save");

    $("diagText").textContent = v.diagnosis;
    $("diag").replaceChildren(...[["diagNow", v.diag.now], ["diagLessEcho", v.diag.lessEcho], ["diagLessNoise", v.diag.lessNoise], ["diagAll", v.diag.both]].map(([key, sti]) => {
      const row = el("div"), bar = el("i");
      bar.style.setProperty("--v", `${sti * 100}%`);
      bar.style.setProperty("--c", SEAT_COLORS[Room.category(sti)]);
      row.append(el("span", "", t(key)), el("b", "", Math.round(sti * 100)), bar);
      return row;
    }));
    $("diagNote").textContent = t("diagNote", { n: state.students });

    const limit = { points: [[0, 0], [v.target * 0.75, -45]], color: Chart.COLORS.INK, dash: true };
    const curves = v.result.bands.filter((b) => b.curve?.length);
    Chart.decayChart($("curve"), [
      ...curves.filter((b) => b.hz !== 1000).map((b) => ({ points: b.curve, color: "#b39aa2", width: 1.5 })), limit,
      ...curves.filter((b) => b.hz === 1000).map((b) => ({ points: b.curve, color: Chart.COLORS.NOW, width: 4 })),
    ], { seconds: t("seconds"), num });
    $("curve").setAttribute("aria-label", t("curveTitle"));
    $("curveNote").textContent = t("curveNote", v.T);
    Chart.bandChart($("bands"), v.result.bands, null, v.target, { num, limit: t("limit", v.T) });
    $("bands").setAttribute("aria-label", v.result.bands.map((b) => `${b.hz} Hz: ${b.rt == null ? "–" : num(b.rt, 2)} s`).join(", "));
    $("spectro").hidden = !state.clip;
    $("spectroNote").textContent = state.clip
      ? t("spectroNote", { s: num(Chart.spectrogramChart($("spectro"), state.clip.samples, state.clip.fs), 1) }) : t("spectroGone");
    $("spectro").setAttribute("aria-label", t("spectroTitle"));

    const r = v.result, ms = (x) => `${num(x * 1000, 0)} ms`;
    const rows = [
      ["pRt", `${num(r.rt, 2)} s`], ["pEdt", r.edt && `${num(r.edt, 2)} s`], ["pT30", r.t30 && `${num(r.t30, 2)} s`], ["pC50", r.c50 != null && `${num(r.c50, 1)} dB`],
      ["pD50", r.d50 != null && `${num(r.d50 * 100, 0)} %`], ["pTs", r.ts && ms(r.ts)],
      ["pA", `${num(Room.absorption(v.room, r.rt), 1)} m²`], ["pRc", `${num(Room.criticalDistance(v.room, r.rt), 1)} m`], ["pRange", r.range && `${num(r.range, 0)} dB`],
    ];
    $("params").replaceChildren(...rows.map(([key, value]) => {
      const div = el("div");
      div.append(el("dt", "", t(key)), el("dd", "num", value || "–"), el("dd", "", t(`${key}D`)));
      return div;
    }));
  },
  room(v) {
    const fixed = state.side === "after" && v.over;
    const map = fixed ? v.after : v.before;
    scenes.room ??= new Scene($("scene2"));
    scenes.room.set({ room: v.room, rt: fixed ? v.afterRt : v.result.rt, desks: map.desks, teacher: state.teacher, plan: fixed ? state.plan : {}, materials: MATERIALS });
    $("scene2").setAttribute("aria-label", t("sceneHelp"));
    $("roomText").textContent = mapText(map);
    for (const b of all("[data-side]")) {
      b.setAttribute("aria-pressed", (b.dataset.side === "after") === fixed);
      b.parentElement.hidden = !v.over;
    }
    const chosen = map.desks[state.desk] ?? map.desks.at(-1);
    drawMap($("map"), v.room, map, state.teacher, {
      board: t("board"),
      interactive: {
        selected: map.desks.indexOf(chosen), teacherLabel: t("teacher"),
        label: (d) => `${seatName(d)}. ${deskInfo(d)}`,
        onSelect: (i) => { state.desk = i; render(); },
        onTeacher: (p) => { state.teacher = p; render(); },
      },
    });
    $("legend").replaceChildren(...Room.CATEGORIES.map((c) => { const li = el("li", "", t(c)); li.style.setProperty("--c", SEAT_COLORS[c]); return li; }));
    $("deskName").textContent = seatName(chosen);
    $("deskInfo").textContent = deskInfo(chosen);
    const best = map.best[0];
    $("bestSeat").textContent = t("bestSeat", { seat: t("bestSeatName", { row: best.row + 1, col: best.col + 1 }), sti: Math.round(best.sti * 100) });
    $("students").value = state.students;
    $("studentsText").textContent = state.students;
    $("studentsNote").textContent = t("studentsNote", { rt: num(fixed ? v.fullAfter : v.fullBefore, 2) });
  },
  plan(v) {
    $("planBody").hidden = !v.over;
    const missing = Room.absorption(v.room, v.target) - Room.absorption(v.room, v.result.rt);
    $("planLead").textContent = v.over ? t("planLead", { a: num(missing, 1), ...v.T }) : t("planOk");
    const clear = (m) => m.desks.length - m.hard;
    const figures = [
      ["outEcho", t("fromTo", { a: num(v.result.rt, 2), b: `${num(v.afterRt, 2)} s` })],
      ["outClear", t("fromTo", { a: clear(v.before), b: clear(v.after) })],
      ["outArea", `${v.area} m²`], ["outCost", v.cost ? money(v.cost) : v.area ? t("noPrice") : "–"],
    ];
    $("planOut").replaceChildren(...(v.over ? figures : []).map(([k, value]) => { const d = el("div"); d.append(el("dt", "", t(k)), el("dd", "", value)); return d; }));
    if (!v.over) return;
    const max = Room.capacities(v.room);
    for (const m of MATERIALS) {
      const used = MATERIALS.filter((o) => o.place === m.place && o !== m).reduce((s, o) => s + (state.plan[o.key] || 0), 0);
      const range = $(`m-${m.key}`);
      range.max = Math.max(0, max[m.place] - used);
      range.value = state.plan[m.key] || 0;
      $(`o-${m.key}`).textContent = `${state.plan[m.key] || 0} m²`;
    }
    $("fits").textContent = Object.keys(max).map((place) => t("fits", {
      place: t(place), max: max[place], used: MATERIALS.filter((m) => m.place === place).reduce((s, m) => s + (state.plan[m.key] || 0), 0),
    })).join(" · ");
    Chart.bandChart($("bands2"), v.result.bands, bandsAfter(), v.target, { num, limit: t("limit", v.T) });
    $("bands2").setAttribute("aria-label", t("planBands"));
  },
  listen(v) {
    const desk = v.before.desks[state.desk] ?? v.before.desks.at(-1);
    $("listenFrom").textContent = t("listenFrom", { seat: seatName(desk).toLowerCase() });
    document.querySelector("[data-hear=after]").hidden = !v.over;
    $("testStart").closest(".page").hidden = !v.over;
    $("voiceNote").textContent = t(state.ownVoice ? "ownReady" : "robot");
  },
  noise() {
    $("noiseToggle").textContent = t(noise.mic ? "noiseStop" : "noiseStart");
    $("noiseLimitText").textContent = t("noiseAbove", { v: $("noiseLimit").value });
    showNoise();
  },
  school() {
    const latest = newest();
    const excess = (m) => m.result.rt / Room.targetFor(m.room);
    latest.sort((a, b) => excess(b) - excess(a));
    const over = latest.filter((m) => excess(m) > 1).length;
    $("schoolSum").textContent = latest.length ? t("schoolSum", { over, total: latest.length }) : "";
    $("schoolEmpty").hidden = latest.length > 0;
    $("csv").hidden = $("backup").hidden = !latest.length;
    const top = Math.max(1.5, ...latest.map(excess)) * 1.05;
    $("saved").replaceChildren(...latest.map((m) => schoolRow(m, excess(m), top)));
  },
  report(v) {
    drawReport($("paper"), v, { t, num });
    $("letter").value = letterText(v, { t, num });
    $("letter").style.height = "0";
    $("letter").style.height = `${$("letter").scrollHeight + 4}px`;
  },
  method() {
    $("method").replaceChildren(...TEXT[state.lang].method.map(([title, body]) => { const li = el("li"); li.append(el("h2", "", title), el("p", "", body)); return li; }));
    $("limits").replaceChildren(...TEXT[state.lang].limits.map((x) => el("li", "", x)));
  },
};
const deskInfo = (d) => t("deskInfo", { cat: t(d.category), sti: Math.round(d.sti * 100), d: num(d.distance, 1) });

let current = "home";
function render() {
  const v = view();
  const status = $("status");
  status.replaceChildren(el("b", "", `${v.name} · ${v.T.rt}\u00a0s`), document.createElement("br"), t(state.example ? "simulated" : "measured"));
  draw[current](v);
}
function renderText() {
  document.documentElement.lang = state.lang;
  for (const node of all("[data-t]")) node.textContent = t(node.dataset.t);
  for (const node of all("[data-t-ph]")) node.placeholder = t(node.dataset.tPh);
  $("lang").textContent = state.lang === "es" ? "English" : "Español";
  $("lang").lang = state.lang === "es" ? "en" : "es";
  $("tips").replaceChildren(...TEXT[state.lang].tips.map((x) => el("li", "", x)));
  if (state.error) $("error").textContent = t(...state.error);
  $("planMsg").hidden = true;
  $("schoolMsg").textContent = "";
  buildMaterials();
  icons();
}
function route() {
  const id = location.hash.slice(1) || "home";
  if (id === "measure") { show("home"); $("measure").scrollIntoView(); return; }
  if (VIEWS.includes(id)) { show(id); scrollTo({ top: 0, behavior: "instant" }); }
}
function show(id) {
  if (id !== current) { hush(); if (current === "noise") stopNoise(); }
  current = id;
  for (const view of VIEWS) $(`v-${view}`).hidden = view !== id;
  for (const a of all("#nav a")) {
    if (a.hash === `#${id}`) {
      a.setAttribute("aria-current", "page");
      $("nav").scrollTo({ left: a.offsetLeft - $("nav").clientWidth / 2 + a.offsetWidth / 2 });
    } else a.removeAttribute("aria-current");
  }
  render();
}
function go(id) { if (location.hash === `#${id}`) route(); else location.hash = id; }

// ---------- Measuring ----------

function readRoom() {
  const room = { length: +$("length").value, width: +$("width").value, height: +$("height").value };
  return goodRoom(room) ? room : null;
}
function showError(key, values) {
  state.error = key ? [key, values] : null;
  $("error").hidden = !key;
  $("error").textContent = key ? t(key, values) : "";
  if (key) $("error").scrollIntoView({ block: "center" });
}

let abort = null;
async function measure() {
  if (abort) return;
  if (!readRoom()) return showError("badRoom");
  showError(null);
  hush();
  const stage = $("stage");
  let started = 0, frame = 0;
  const phase = (name, text) => { if (stage.dataset.phase !== name) { stage.dataset.phase = name; $("stageText").textContent = t(text); } };
  const tick = () => {
    const beat = (started ? (performance.now() - started) / 1000 : 0) - LEAD;
    if (beat < 0) phase("wait", "wait");
    else if (beat % EVERY < 0.9) phase("clap", "clap");
    else phase("listen", "listenEcho");
    [...$("dots").children].forEach((d, i) => d.classList.toggle("done", beat >= i * EVERY + 0.9));
    frame = requestAnimationFrame(tick);
  };
  $("dots").replaceChildren(...Array.from({ length: CLAPS }, () => el("i")));
  delete stage.dataset.phase;
  stage.hidden = false;
  $("cancel").focus();
  abort = new AbortController();
  tick();
  let sound = null;
  try {
    sound = await Sound.record(LEAD + CLAPS * EVERY, {
      signal: abort.signal,
      onStart: () => { started = performance.now(); },
      onLevel: (v) => { $("meter").style.width = `${Math.min(100, Math.sqrt(v) * 100)}%`; },
    });
  } catch (error) {
    if (error.name !== "AbortError") { console.error(error); showError(micError(error)); }
  }
  cancelAnimationFrame(frame);
  stage.hidden = true;
  abort = null;
  if (sound) finish(sound);
  else $("record").focus({ preventScroll: true });
}
const micError = (error) => (error.message === "no-mic" || window.self !== window.top ? "errNoMic" : "errMic");

async function useFile(file) {
  if (!readRoom()) return showError("badRoom");
  showError(null);
  let sound;
  try { sound = await Sound.decode(await file.arrayBuffer()); }
  catch (error) { console.error(error); return showError("errFile"); }
  finish(sound);
}

function finish({ samples, fs, processed = false }) {
  const result = analyse(samples, fs);
  if (!result.ok) return showError(result.reason === "no-claps" ? "errClaps" : "errNoisy", { n: result.claps });
  showError(null);
  load({ result, room: readRoom(), name: $("name").value.trim() || t("namePlaceholder"), date: new Date().toISOString() },
    { example: false, processed, clip: cut(samples, fs, result) });
  remember();
  go("result");
  $("headline").focus({ preventScroll: true });
}
const cut = (samples, fs, { segment: [from, to] }) => ({ samples: samples.slice(from, Math.min(to, from + 2.5 * fs)), fs });

// Puts one measurement on screen, with a first plan ready.
function load({ result, room, name, date }, { example, processed = false, clip = null, savedNow = false }) {
  Object.assign(state, { result, room, name, date, example, processed, clip, savedNow, teacher: Room.frontCentre(room), desk: null, side: "before" });
  state.plan = Room.bestPlan(room, result.rt, MATERIALS).plan;
}
function loadExample() {
  const samples = simulateClaps({ rt: 1.9, noiseDb: -66, seed: 7 });
  const result = analyse(samples, 48000);
  load({ result, room: { length: 8, width: 7, height: 3 }, name: "", date: new Date().toISOString() }, { example: true, clip: cut(samples, 48000, result) });
}

// ---------- Plan ----------

function buildMaterials() {
  $("materials").replaceChildren(...MATERIALS.map((m) => {
    const row = el("div", "mat"), title = el("h2", "", t(m.key));
    title.append(el("small", "", `${t(m.place)} · ${t("colAbsorbs").toLowerCase()} ${num(m.alpha * 100, 0)} %`));
    const price = el("input"), range = el("input"), out = el("output");
    Object.assign(price, { type: "number", min: 0, step: 1, inputMode: "decimal", id: `p-${m.key}`, value: state.prices[m.key] || "" });
    Object.assign(range, { type: "range", min: 0, step: 1, id: `m-${m.key}` });
    out.id = `o-${m.key}`;
    price.oninput = () => {
      const v = +price.value;
      if (v > 0) state.prices[m.key] = v; else delete state.prices[m.key];
      remember(); render();
    };
    range.oninput = () => { state.plan[m.key] = +range.value; render(); };
    const a = el("label", "", t("colPrice")), b = el("label"), pair = el("span", "pair");
    pair.append(el("span", "", t("colArea")), out);
    a.append(price); b.append(pair, range);
    row.append(title, a, b);
    return row;
  }));
}
function solve() {
  const mode = document.querySelector("[name=goal]:checked").value;
  const budget = +$("budget").value > 0 ? +$("budget").value : Infinity;
  const message = (key) => { $("planMsg").hidden = !key; if (key) $("planMsg").textContent = t(key); };
  // A budget only makes sense for materials whose price is known.
  const known = MATERIALS.filter((m) => state.prices[m.key] > 0);
  const byPrice = mode === "cost" || budget < Infinity;
  if (byPrice && !known.length) return message("needPrices");
  const { plan, reached } = Room.bestPlan(state.room, state.result.rt, byPrice ? known : MATERIALS, { mode, prices: state.prices, budget });
  state.plan = plan;
  message(reached ? null : "notReached");
  render();
}

// ---------- Listening ----------

const PLAY = "M7 4l13 8-13 8z", STOP = "M6 6h12v12H6z";
function icons() { for (const b of all("[data-hear]")) b.querySelector("path").setAttribute("d", b.classList.contains("on") ? STOP : PLAY); }
let turn = 0;
function hush() {
  turn++;
  Sound.stop();
  for (const b of all("[data-hear].on")) b.classList.remove("on");
  icons();
}
// Plays a voice as heard from the chosen desk.
async function playAt(voice, side, onEnd) {
  const mine = turn, v = view();
  let sound = voice;
  if (side !== "dry") {
    const desk = v.before.desks[state.desk] ?? v.before.desks.at(-1);
    sound = await Sound.voiceAtDesk(voice, v.room, side === "after" ? v.fullAfter : v.fullBefore, desk.distance, v.levels);
  }
  if (mine === turn) await Sound.play(sound, onEnd);
}
async function hear(button) {
  const wasOn = button.classList.contains("on");
  hush();
  if (wasOn) return;
  button.classList.add("on");
  icons();
  const off = () => { button.classList.remove("on"); icons(); };
  try { await playAt(state.ownVoice ?? await Sound.load(`voice-${state.lang}.wav`), button.dataset.hear, off); }
  catch (error) { console.error(error); off(); }
}
async function recordVoice() {
  hush();
  $("own").disabled = true;
  try {
    const { samples, fs } = await Sound.record(6, { raw: false, onStart: () => { $("voiceNote").textContent = t("ownRecording"); } });
    state.ownVoice = { samples, fs };
    $("voiceNote").textContent = t("ownReady");
  } catch (error) { console.error(error); $("voiceNote").textContent = t(micError(error)); }
  $("own").disabled = false;
}

// Listening test: 6 sentences in the room as it is, 6 with the plan, shuffled.
const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
async function startTest() {
  hush();
  const lang = state.lang, words = targets(lang);
  const picks = shuffle(words.map((w, i) => i)).slice(0, 12);
  const questions = shuffle(picks.map((i, k) => ({ i, side: k < 6 ? "before" : "after" })));
  const score = { before: 0, after: 0 };
  $("testStart").hidden = true;
  let file;
  try { file = await Sound.load(`words-${lang}.wav`); }
  catch (error) { console.error(error); $("testStart").hidden = false; return; }
  const ask = (n) => {
    if (n === questions.length) {
      $("test").replaceChildren(el("p", "strong", t("testScore", { a: score.before, b: score.after })));
      $("testStart").textContent = t("testAgain");
      $("testStart").hidden = false;
      return;
    }
    const { i, side } = questions[n], word = words[i], at = Math.round(i * SLOT * file.fs);
    const phrase = { samples: file.samples.slice(at, at + Math.round(SLOT * file.fs)), fs: file.fs };
    const listen = () => { hush(); playAt(phrase, side).catch(console.error); };
    const choices = el("div", "choices"), again = el("button", "link", t("testReplay"));
    again.type = "button"; again.onclick = listen;
    for (const w of shuffle(WORDS[lang].find((g) => g.includes(word)))) {
      const b = el("button", "", w);
      b.type = "button";
      b.onclick = () => {
        if (w === word) score[side]++;
        for (const c of choices.children) { c.disabled = true; if (c.textContent === word) c.className = "yes"; }
        if (w !== word) b.className = "no";
        setTimeout(() => { if (choices.isConnected) ask(n + 1); }, 900);
      };
      choices.append(b);
    }
    $("test").replaceChildren(el("p", "strong", t("testStep", { n: n + 1, total: questions.length })), choices, again);
    listen();
  };
  ask(0);
}
function resetTest() { $("test").replaceChildren(); $("testStart").hidden = false; }

// ---------- Noise traffic light ----------

const noise = { mic: null, opening: false, silence: null, level: 0, history: [], loudTime: 0, time: 0, word: "off" };
async function startNoise() {
  if (noise.opening) return;
  Object.assign(noise, { opening: true, silence: null, level: 0, history: [], loudTime: 0, time: 0 });
  $("noiseError").hidden = true;
  let sum = 0, count = 0;
  const quiet = [];
  try {
    noise.mic = await Sound.openMic((data) => {
      for (const v of data) sum += v * v;
      count += data.length;
      const fs = Sound.audioContext().sampleRate;
      if (count < fs * 0.1) return; // ten readings per second
      const level = 10 * Math.log10(sum / count + 1e-12);
      const dt = count / fs;
      sum = count = 0;
      if (noise.silence === null) {
        quiet.push(level);
        if (quiet.length >= 30) noise.silence = quiet.sort((a, b) => a - b)[15];
      } else {
        // Smooth over about a second so a single cough doesn't set it off.
        noise.level += 0.2 * (Math.max(0, level - noise.silence) - noise.level);
        noise.history.push(noise.level);
        if (noise.history.length > 300) noise.history.shift();
        noise.time += dt;
        if (noise.level > +$("noiseLimit").value) noise.loudTime += dt;
      }
      showNoise();
    }, { onLost: stopNoise });
    if (current !== "noise") stopNoise(); // the person left while the browser asked for permission
  } catch (error) { console.error(error); $("noiseError").hidden = false; $("noiseError").textContent = t(micError(error)); }
  noise.opening = false;
  if (current === "noise") render();
}
function stopNoise() { noise.mic?.close(); noise.mic = null; if (current === "noise") render(); }
function showNoise() {
  const limit = +$("noiseLimit").value;
  const word = !noise.mic ? "off" : noise.silence === null ? "cal" : noise.level > limit ? "over" : noise.level > limit - 5 ? "near" : "ok";
  $("board").dataset.level = word;
  const label = t({ off: "noiseOff", cal: "noiseCal", ok: "noiseOk", near: "noiseNear", over: "noiseOver" }[word]);
  if ($("noiseWord").textContent !== label) $("noiseWord").textContent = label;
  $("noiseValue").textContent = word === "off" || word === "cal" ? "" : t("noiseAbove", { v: num(noise.level, 0) });
  Chart.noiseChart($("noiseChart"), noise.history, limit);
  const minutes = `${Math.floor(noise.time / 60)}:${String(Math.floor(noise.time % 60)).padStart(2, "0")}`;
  $("noiseStats").textContent = noise.time ? t("noiseStats", { t: minutes, p: num((100 * noise.loudTime) / noise.time, 0) }) : "";
}

// ---------- School ----------

const sameName = (a, b) => a.name.trim().toLowerCase() === b.name.trim().toLowerCase();
const byDate = () => [...state.saved].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
const newest = () => { const out = []; for (const m of byDate()) if (!out.some((o) => sameName(o, m))) out.push(m); return out; };

function schoolRow(m, excess, top) {
  const li = el("li"), track = el("div", "track"), bar = el("i"), mark = el("b"), row = el("div", "row");
  const target = Room.targetFor(m.room);
  bar.style.width = `${(100 * excess) / top}%`;
  bar.style.setProperty("--c", excess > 1 ? Chart.COLORS.NOW : Chart.COLORS.AFTER);
  mark.style.left = `${100 / top}%`;
  track.append(bar, mark);
  li.append(el("h2", "", m.name), el("span", "num", `${num(m.result.rt, 2)}\u00a0s`), track,
    el("p", "", `${day(m.date)} · ${t("limit", { target: num(target, 1) })}`));
  const previous = byDate().find((o) => o !== m && sameName(o, m) && Date.parse(o.date) < Date.parse(m.date));
  if (previous) {
    const c = Room.compare(previous.result, m.result);
    li.append(el("p", "strong", t({ better: "cmpBetter", worse: "cmpWorse", same: "cmpSame" }[c.verdict], { p: num(Math.abs(c.percent), 0), date: day(previous.date) })));
  }
  const open = el("button", "link", t("open")), remove = el("button", "link", t("remove"));
  for (const [b, key] of [[open, "open"], [remove, "remove"]]) { b.type = "button"; b.setAttribute("aria-label", `${t(key)}: ${m.name}`); }
  open.onclick = () => {
    for (const k of ["length", "width", "height"]) $(k).value = m.room[k];
    $("name").value = m.name;
    load(m, { example: false, savedNow: true });
    go("result");
  };
  remove.onclick = () => { state.saved = state.saved.filter((x) => x !== m); remember(); render(); };
  row.append(open, remove);
  li.append(row);
  return li;
}
function save() {
  const bands = state.result.bands.map((b) => ({ ...b, curve: b.curve.map(([s, d]) => [+s.toFixed(3), +d.toFixed(1)]).filter((_, i) => i % 4 === 0) }));
  state.saved.push({ name: state.name, date: state.date, room: state.room, result: { ...state.result, bands } });
  state.savedNow = remember();
  render();
}
function download(name, type, content) {
  const a = el("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function toCsv() {
  // A leading apostrophe stops spreadsheets from running a name as a formula.
  const cell = (v) => { const s = String(v ?? ""); return `"${(/^[=+\-@]/.test(s) && Number.isNaN(+s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
  const head = ["room", "date", "length_m", "width_m", "height_m", "rt_s", "margin_s", "limit_s", "c50_db", "quality", ...(state.saved[0]?.result.bands.map((b) => `rt_${b.hz}hz`) ?? [])];
  const fix = (v, d = 3) => (v == null ? "" : v.toFixed(d));
  const rows = byDate().map((m) => [m.name, m.date, m.room.length, m.room.width, m.room.height, fix(m.result.rt), fix(m.result.margin), Room.targetFor(m.room), fix(m.result.c50, 1), m.result.quality, ...m.result.bands.map((b) => fix(b.rt))]);
  return "\ufeff" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}
async function restore(file) {
  let list = null;
  try { list = JSON.parse(await file.text())?.saved; } catch { /* handled below */ }
  if (!Array.isArray(list)) { $("schoolMsg").textContent = t("importBad"); return; }
  const fresh = list.filter(validRecord).filter((m) => !state.saved.some((s) => s.date === m.date && s.name === m.name));
  state.saved.push(...fresh);
  remember();
  render();
  $("schoolMsg").textContent = t("importOk", { n: fresh.length });
}

// ---------- Events ----------

addEventListener("hashchange", route);
let resizing;
addEventListener("resize", () => { clearTimeout(resizing); resizing = setTimeout(render, 150); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") abort?.abort(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) abort?.abort(); else render(); });

$("form").onsubmit = (e) => e.preventDefault();
$("form").oninput = () => { remember(); if (readRoom()) render(); };
$("go").onclick = (e) => { e.preventDefault(); $("measure").scrollIntoView(); $("name").focus({ preventScroll: true }); };
$("record").onclick = measure;
$("cancel").onclick = () => abort?.abort();
const onFile = (id, use) => { $(id).onchange = async (e) => { const [file] = e.target.files; if (file) await use(file); e.target.value = ""; }; };
onFile("file", useFile);
onFile("restore", restore);
$("save").onclick = save;

for (const b of all("[data-side]")) b.onclick = () => { state.side = b.dataset.side; render(); };
$("clapAgain").onclick = () => scenes.room.clap();
$("resetTeacher").onclick = () => { state.teacher = Room.frontCentre(state.room); render(); };
for (const key of ["noise", "voice"]) for (const input of all(`[name=${key}]`)) input.onchange = () => { state[key] = input.value; render(); };
$("students").oninput = (e) => { state.students = +e.target.value; render(); };

$("solve").onclick = solve;
$("clear").onclick = () => { state.plan = {}; $("planMsg").hidden = true; render(); };

for (const b of all("[data-hear]")) b.onclick = () => hear(b);
$("own").onclick = recordVoice;
$("testStart").onclick = startTest;

$("noiseToggle").onclick = () => (noise.mic ? stopNoise() : startNoise());
$("noiseFull").onclick = () => (document.fullscreenElement ? document.exitFullscreen() : $("board").requestFullscreen?.()?.catch(() => {}));
$("noiseFull").hidden = !document.fullscreenEnabled;
$("noiseLimit").oninput = render;

$("csv").onclick = () => download("palmada.csv", "text/csv", toCsv());
$("backup").onclick = () => download("palmada.json", "application/json", JSON.stringify({ app: "palmada", saved: state.saved }));
$("print").onclick = () => print();
$("copy").onclick = async () => {
  try { await navigator.clipboard.writeText($("letter").value); }
  catch { $("letter").select(); document.execCommand("copy"); }
  $("copy").textContent = t("copied");
  setTimeout(() => { $("copy").textContent = t("copy"); }, 2000);
};
$("lang").onclick = () => { state.lang = state.lang === "es" ? "en" : "es"; hush(); resetTest(); remember(); renderText(); render(); };

for (const [key, value] of Object.entries(stored.form || {})) if ($(key)) $(key).value = value;
loadExample();
renderText();
route();
if (!location.hash) show("home");
navigator.serviceWorker?.register("sw.js").catch(() => {});
