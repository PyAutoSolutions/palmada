// Historia de Palmada: todo lo que pasa al hacer scroll.
// Las escenas fijas usan position: sticky; ScrollTrigger liga el avance al scroll.
import { DATOS } from "./datos.js";
import { MATRIZ, BANCAS } from "./maqueta.js";
import * as Sala from "../../js/room.js";
import * as Sonido from "../../js/audio.js";
import { MATERIALS } from "../../js/materials.js";
import { SALA, NIVELES, ALUMNOS_SENTADOS, crearJuego } from "./juego.js";

const { gsap, ScrollTrigger } = window;
const $ = (s, en = document) => en.querySelector(s);
const $$ = (s, en = document) => [...en.querySelectorAll(s)];
const raiz = document.documentElement;

// ---------- Datos reales en el texto ----------
for (const n of $$("[data-d]")) { const v = DATOS[n.dataset.d]; n.textContent = n.dataset.dec ? v.toFixed(+n.dataset.dec) : v; }
for (const n of $$("[data-f]")) n.textContent = DATOS.filas[n.dataset.f].directa;
const NOMBRES = { "Bare classroom": "Salón sin nada en los muros", "Some posters": "Salón con algunas cartulinas", "Treated classroom": "Salón ya arreglado", "Small room": "Cuarto chico", "Large bare hall": "Sala grande sin nada" };
const mayor = Math.max(...DATOS.validacion.map((v) => v.real));
for (const v of DATOS.validacion) {
  const fila = document.createElement("div"), nombre = document.createElement("strong"), dif = document.createElement("em"), a = document.createElement("i"), b = document.createElement("i");
  nombre.textContent = `${NOMBRES[v.sala]}, ${v.medidas.replaceAll("x", "\u00a0×\u00a0")}\u00a0m`;
  dif.textContent = `${v.real.toFixed(2)} s y ${v.palmada.toFixed(2)} s`;
  a.style.width = `${(100 * v.real) / mayor}%`; b.style.width = `${(100 * v.palmada) / mayor}%`;
  fila.append(nombre, dif, a, b);
  $("#barras").append(fila);
}
const notas = $(".notas");
BANCAS.forEach(([x, y], i) => {
  const s = document.createElement("span");
  s.textContent = DATOS.bancas[i].sti; s.className = DATOS.bancas[i].tipo;
  s.style.left = `${x * 100}%`; s.style.top = `${(1 - y) * 100}%`;
  notas.append(s);
});

// ---------- Cinta de frases ----------
const FRASES = ["¿Qué dijo?", "No se oye acá atrás", "¿Lo repite, profe?", "¿Era para mañana?", "Más fuerte, por favor", "¿Página cuánto?"];
const cinta = $(".cinta-pista");
for (let v = 0; v < 2; v++) for (const f of FRASES) { const s = document.createElement("span"); s.textContent = f; cinta.append(s); }

// ---------- Sonido viajando sobre la foto (misma cámara que en Blender) ----------
const [ANCHO, LARGO, ALTO] = [7, 8, 3], PROFE = [3.5, 0.8, 1.5];
const rebote = (d, L) => { const m = ((d % (2 * L)) + 2 * L) % (2 * L); return m > L ? 2 * L - m : m; };
let semilla = 7;
const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
const RAYOS = Array.from({ length: 460 }, () => { const z = azar() * 2 - 1, a = azar() * 6.2832, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), r * Math.sin(a), z]; });
const lienzo = $(".maqueta canvas"), g = lienzo.getContext("2d");
function medir() {
  const c = lienzo.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1);
  lienzo.width = Math.round(c.width * k); lienzo.height = Math.round(c.height * k);
}
function sonido(t) { // t = segundos desde el aplauso
  const { width: w, height: h } = lienzo;
  g.clearRect(0, 0, w, h);
  if (t <= 0) return;
  const queda = Math.max(0, 1 - t / DATOS.eco); // de 0 a -60 dB, en línea recta
  g.fillStyle = "#ffe3c9";
  const radio = Math.max(1.4, w / 330);
  RAYOS.forEach(([dx, dy, dz], i) => {
    if (i / RAYOS.length > queda) return;
    const d = 343 * t, p = [rebote(PROFE[0] + dx * d, ANCHO), rebote(PROFE[1] + dy * d, LARGO), rebote(PROFE[2] + dz * d, ALTO), 1];
    const q = MATRIZ.map((f) => f[0] * p[0] + f[1] * p[1] + f[2] * p[2] + f[3]);
    g.globalAlpha = 0.35 + 0.6 * queda;
    g.beginPath(); g.arc(((q[0] / q[3] + 1) / 2) * w, ((1 - q[1] / q[3]) / 2) * h, radio, 0, 7); g.fill();
  });
  g.globalAlpha = 1;
}

// ---------- Animaciones ----------
function palabras() {
  for (const h of $$(".palabras")) {
    if (h.dataset.lista) continue;
    h.dataset.lista = "1";
    h.replaceChildren(...h.textContent.split(" ").flatMap((p, i) => { const s = document.createElement("span"); s.className = "w"; s.textContent = p; return i ? [" ", s] : [s]; }));
  }
}

// ---------- Recorrido del pizarrón a la última fila ----------
// Misma trayectoria que fuente/blender/vuelo.py: sirve para decir a cuántos metros va la cámara.
const TOTAL_VUELO = 30, RUTA = [[3.62, 2.05], [4.02, 3.3], [4.12, 5.0], [4.05, 6.5], [3.52, 7.36]];
function distanciaVuelo(a) {
  const t = a * a * (3 - 2 * a) * 0.5 + a * 0.5, u = t * (RUTA.length - 1), i = Math.min(Math.floor(u), RUTA.length - 2), f = u - i, p = (j) => RUTA[Math.max(0, Math.min(RUTA.length - 1, j))];
  const [x, y] = [0, 1].map((k) => { const [q, b, c, d] = [p(i - 1)[k], p(i)[k], p(i + 1)[k], p(i + 2)[k]]; return 0.5 * (2 * b + (c - q) * f + (2 * q - 5 * b + 4 * c - d) * f * f + (3 * b - q - 3 * c + d) * f ** 3); });
  return Math.hypot(x - 3.5, y - 0.8);
}
function cargarVuelo(forma) {
  const lienzo = $(".vuelo canvas"), g = lienzo.getContext("2d"), fotos = [], api = { alLlegar: () => {} };
  // Primero unos cuantos cuadros y luego los de en medio: así funciona desde el principio
  const orden = [...new Set([0, 29, 15, 7, 22, 4, 11, 18, 26, ...Array(TOTAL_VUELO).keys()])];
  const trae = async () => { for (let i = 0; i < orden.length; i += 3) await Promise.all(orden.slice(i, i + 3).map(async (n) => { const im = new Image(); im.src = `img/vuelo/${forma}${String(n).padStart(2, "0")}.webp`; try { await im.decode(); fotos[n] = im; api.alLlegar(); } catch { /* se usa el cuadro vecino */ } })); };
  const ojo = new IntersectionObserver((e) => { if (e.some((q) => q.isIntersecting)) { ojo.disconnect(); trae(); } }, { rootMargin: "120% 0px" }); ojo.observe($(".vuelo"));
  api.mide = () => { const k = Math.min(1.5, devicePixelRatio || 1); lienzo.width = Math.round(lienzo.clientWidth * k); lienzo.height = Math.round(lienzo.clientHeight * k); };
  const cubre = (im) => { const k = Math.max(lienzo.width / im.naturalWidth, lienzo.height / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; g.drawImage(im, (lienzo.width - w) / 2, (lienzo.height - h) / 2, w, h); };
  let reposo = 0;
  api.pinta = (t, quieto = false) => {
    clearTimeout(reposo); if (!quieto) reposo = setTimeout(() => api.pinta(Math.round(t * (TOTAL_VUELO - 1)) / (TOTAL_VUELO - 1), true), 160); // al parar, un solo cuadro nítido
    const p = t * (TOTAL_VUELO - 1); let a = Math.floor(p + 1e-6), b = Math.ceil(p - 1e-6);
    while (a >= 0 && !fotos[a]) a--; while (b < TOTAL_VUELO && !fotos[b]) b++;
    if (a < 0 && b >= TOTAL_VUELO) return;
    g.globalAlpha = 1; cubre(fotos[a] ?? fotos[b]);
    if (fotos[a] && fotos[b] && a !== b) { const q = Math.max(0, Math.min(1, ((p - a) / (b - a) - 0.25) / 0.5)); g.globalAlpha = q * q * (3 - 2 * q); cubre(fotos[b]); g.globalAlpha = 1; }
    lienzo.classList.add("lista");
  };
  api.fin = () => { clearTimeout(reposo); ojo.disconnect(); };
  return api;
}

// ---------- Voz: la misma frase desde cualquier lugar ----------
let turno = 0;
function callar() { turno++; Sonido.stop(); for (const b of $$(".sonando")) b.classList.remove("sonando"); }
async function oir(boton, distancia, eco) {
  const era = boton.classList.contains("sonando");
  callar();
  if (era) return;
  const mio = turno;
  boton.classList.add("sonando");
  const fin = () => boton.classList.remove("sonando");
  try {
    const voz = await Sonido.load("voice-es.wav");
    const lleno = Sala.withStudents(SALA, eco, ALUMNOS_SENTADOS);
    const sonido = await Sonido.voiceAtDesk(voz, SALA, lleno, distancia, NIVELES);
    if (mio === turno) await Sonido.play(sonido, fin);
  } catch (e) { console.warn("Sin sonido:", e.message); fin(); }
}
document.addEventListener("visibilitychange", () => { if (document.hidden) callar(); });

// ---------- Pregúntale al grupo ----------
const GRUPO = [
  { id: "profe", nombre: "La profe", lugar: "junto al pizarrón", m: 1, hoy: "Yo hablo fuerte, pero el salón me gana.", paneles: "¡Por fin! Ya no tengo que gritar." },
  { id: "sofi", nombre: "Sofi", lugar: "fila 1", fila: 0, hoy: "Acá adelante sí le entiendo.", paneles: "Se oye clarito, clarito." },
  { id: "beto", nombre: "Beto", lugar: "fila 2", fila: 1, hoy: "¿Dijo sesenta y tres o setenta y tres?", paneles: "Sesenta y tres. Ya lo tengo." },
  { id: "ana", nombre: "Ana", lugar: "fila 3", fila: 2, hoy: "Mi audífono sube la voz, pero también el ruido.", paneles: "Así sí me ayuda mi audífono." },
  { id: "memo", nombre: "Memo", lugar: "última fila", fila: 3, hoy: "Yo mejor le copio al de adelante.", paneles: "Ah, entonces el examen es el jueves." },
  { id: "lupita", nombre: "Lupita", lugar: "última fila", fila: 3, hoy: "Pongo atención, pero me canso de adivinar.", paneles: "Ya puedo escribir y oír al mismo tiempo." },
];
let conPaneles = false, elegido = null;
const gente = $("#gente");
for (const [i, p] of GRUPO.entries()) {
  const b = document.createElement("button"), im = new Image(520, 720), t = document.createElement("span"), l = document.createElement("small");
  b.type = "button"; b.dataset.id = p.id; b.setAttribute("aria-pressed", "false");
  im.src = `img/g-${p.id}.webp`; im.alt = ""; im.loading = "lazy";
  t.textContent = p.nombre; l.textContent = p.lugar;
  b.append(im, t, l);
  b.onclick = () => { elegido = i; hablar(b); };
  gente.append(b);
}
function decir() {
  const p = GRUPO[elegido], f = DATOS.filas[p.fila];
  $("#d-quien").textContent = f ? `${p.nombre}, ${p.lugar}: la voz le llega con ${conPaneles ? f.arreglada : f.sti} de 100 de claridad.` : `${p.nombre}, ${p.lugar}`;
  $("#d-texto").textContent = p[conPaneles ? "paneles" : "hoy"];
}
function hablar(b) {
  const p = GRUPO[elegido], yo = b.getBoundingClientRect(), caja = $(".dicho").getBoundingClientRect();
  for (const o of $$("button", gente)) o.setAttribute("aria-pressed", o === b);
  $(".dicho").style.setProperty("--pico", `${Math.max(24, Math.min(caja.width - 24, yo.left + yo.width / 2 - caja.left))}px`);
  decir();
  if (raiz.classList.contains("con-anima")) gsap.fromTo($("img", b), { rotation: -7, y: -14 }, { rotation: 0, y: 0, duration: 0.9, ease: "elastic.out(1.1, 0.4)", overwrite: true });
  oir(b, p.fila == null ? p.m : DATOS.filas[p.fila].m, conPaneles ? DATOS.ecoPlan : DATOS.eco);
}
for (const b of $$("[data-g]")) b.onclick = () => {
  conPaneles = b.dataset.g === "paneles";
  for (const o of $$("[data-g]")) o.setAttribute("aria-pressed", o === b);
  callar();
  if (elegido != null) decir();
};

// ---------- Comparador ----------
const telon = $("#telon");
const mover = () => telon.parentElement.style.setProperty("--x", `${telon.value}%`);
let muestra;  // la demostración automática del comparador
telon.addEventListener("input", () => { muestra?.scrollTrigger?.kill(); muestra?.kill(); muestra = null; telon.dataset.usado = "1"; mover(); });
for (const b of $$("[data-v]")) b.onclick = () => oir(b, DATOS.filas[3].m, b.dataset.v === "hoy" ? DATOS.eco : DATOS.ecoPlan);

// ---------- Capítulos: dónde vas y cuánto falta ----------
const CAPITULOS = [["inicio", "Inicio"], ["vuelo", "Siéntate hasta atrás"], ["aplauso", "Un aplauso por dentro"], ["viaje", "El viaje de una palabra"], ["grupo", "Pregúntale al grupo"], ["arreglo", "El salón arreglado"], ["compara", "Míralo y escúchalo"], ["app", "Todo cabe en tu celular"], ["pruebas", "Comparamos sus resultados"], ["toca", "Ahora arréglalo tú"], ["preguntas", "Preguntas"], ["cierre", "Mide tu salón"]];
const lista = $("#capitulos"), indice = $(".indice");
for (const [id, nombre] of CAPITULOS) { const li = document.createElement("li"), a = document.createElement("a"); a.href = `#${id}`; a.textContent = nombre; a.onclick = () => abrir(false); li.append(a); lista.append(li); }
const abrir = (si) => { lista.hidden = !si; indice.setAttribute("aria-expanded", si); };
indice.onclick = () => abrir(lista.hidden);
document.addEventListener("click", (e) => { if (!e.target.closest(".barra nav")) abrir(false); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") callar();
  if (e.key === "Escape" && !lista.hidden) { abrir(false); indice.focus(); } });
let marcado = false;
function dondeVoy() {
  marcado = false;
  const medio = scrollY + innerHeight * 0.4, total = document.documentElement.scrollHeight - innerHeight;
  let n = 0;
  CAPITULOS.forEach(([id], i) => { if (document.getElementById(id).offsetTop <= medio) n = i; });
  $(".avance").style.transform = `scaleX(${total > 0 ? Math.min(1, scrollY / total) : 0})`;
  if (indice.dataset.n === String(n)) return;
  indice.dataset.n = n;
  $(".cap-num").textContent = `${n + 1}/${CAPITULOS.length}`; $(".cap-nombre").textContent = CAPITULOS[n][1];
  indice.setAttribute("aria-label", `${n + 1}/${CAPITULOS.length} ${CAPITULOS[n][1]}. Ver todos los capítulos`);
  $$("a", lista).forEach((a, i) => (i === n ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
}
addEventListener("scroll", () => { if (!marcado) { marcado = true; requestAnimationFrame(dondeVoy); } }, { passive: true });
dondeVoy();

// ---------- Compartir ----------
$("#compartir").onclick = async (e) => {
  const b = e.currentTarget, datos = { title: document.title, text: "Tu salón hace eco. Con cuatro aplausos lo puedes medir.", url: location.href.split("#")[0] };
  try {
    if (navigator.share) return await navigator.share(datos);
    await navigator.clipboard.writeText(datos.url);
    b.textContent = "Enlace copiado";
  } catch (error) { if (error.name !== "AbortError") b.textContent = "Copia el enlace desde tu navegador"; }
  setTimeout(() => { b.textContent = "Compartir esta página"; }, 2500);
};

// ---------- 9. Salón para tocar ----------
const RESPUESTAS = {
  aplauso: ["¡Plas!", ""],
  muro: ["Muro", ""],
  ventana: ["Ventana", "El vidrio absorbe cerca del 3 % del sonido. Tócala otra vez para cambiar la hora del día."],
  piso: ["Piso", "El mosaico absorbe cerca del 2 % del sonido. Casi todo vuelve a subir, por eso las sillas al arrastrarse suenan tanto."],
  pizarron: ["Pizarrón", "Cuando el profe escribe, le habla al pizarrón. Su voz llega a las bancas después de rebotar."],
  mesabanco: ["Mesabanco", "Vacío casi no ayuda. Con alguien sentado, cada persona suma unos 0.4 m² de absorción: un salón lleno hace menos eco."],
  escritorio: ["Escritorio", "Si el profe se acerca a las bancas, más gente oye su voz directa. Es el arreglo más barato de todos."],
};
const caja = $(".tresd"), aviso = $(".carga");
let salon = null, paneles = false, audio = null;

// ---------- Sentarse en una banca ----------
const PROFE_XY = [3.5, 0.8], ES_GOOD = 60;
let banca = null;
const claridad = (d, eco) => Math.round(100 * Sala.speechIndex(SALA, Sala.withStudents(SALA, eco, ALUMNOS_SENTADOS), d, NIVELES));
const ecoActual = () => (modo === "jugar" ? juego.eco : paneles ? DATOS.ecoPlan : DATOS.eco);
const lejos = (i) => { const f = Math.floor(i / 5), c = i % 5; return Math.hypot(((c + 0.5) / 5) * 6.2 + 0.4 - PROFE_XY[0], 2.2 + (f * 5) / 3 - PROFE_XY[1]); };
function contarBanca() {
  if (banca == null) return;
  const v = claridad(lejos(banca), ecoActual());
  $("#mi-banca").textContent = `Fila ${Math.floor(banca / 5) + 1}, banca ${(banca % 5) + 1}: claridad ${v} de 100${v >= ES_GOOD ? ", bien" : ""}`;
}
function sentar(i) {
  if (!salon) return;
  callar(); banca = i; salon.sentar(i); caja.classList.add("sentado");
  $("#sentarse").textContent = "Levantarme"; $("#oir-banca").hidden = false; contarBanca();
}
function levantar() {
  callar(); banca = null; salon?.salir(); caja.classList.remove("sentado");
  $("#sentarse").textContent = "Sentarme en una banca"; $("#oir-banca").hidden = true; $("#mi-banca").textContent = "";
}
$("#sentarse").onclick = () => (banca == null ? sentar(17) : levantar());
$("#oir-banca").onclick = (e) => oir(e.currentTarget, lejos(banca), ecoActual());

function responder(objeto, numero) {
  if (objeto === "mesabanco" && banca != null && numero != null && numero !== banca) return sentar(numero);
  if (objeto.startsWith("g:")) { // un alumno de papel
    const p = GRUPO.find((x) => x.id === objeto.slice(2)), arreglado = modo === "jugar" ? juego.gano : paneles;
    if (modo === "jugar") $("#j-aviso").textContent = `${p.nombre}: «${p[arreglado ? "paneles" : "hoy"]}»`;
    else { $("#r-titulo").textContent = p.nombre; $("#r-texto").textContent = p[arreglado ? "paneles" : "hoy"]; }
    salon?.reaccionar(objeto, {});
    return;
  }
  if (modo === "jugar") { // en el juego, tocar el salón solo anima
    if (objeto !== "muro") salon?.reaccionar(objeto, { eco: juego.eco });
    return;
  }
  let [titulo, texto] = RESPUESTAS[objeto];
  if (objeto === "muro") {
    paneles = !paneles;
    texto = paneles ? `Le pusimos ${DATOS.material} m² de paneles de tela, contando los dos muros que aquí no se ven. Pica Aplaudir y compara.` : "Sin paneles, el muro pintado absorbe cerca del 3 % del sonido. Regresa casi todo.";
    $('[data-o="muro"]').setAttribute("aria-pressed", paneles);
  }
  if (objeto === "aplauso") {
    const eco = paneles ? DATOS.ecoPlan : DATOS.eco;
    texto = `Con ${paneles ? "paneles" : "los muros vacíos"}, el eco dura ${eco.toFixed(2)} segundos. ${paneles ? "Se apaga casi luego luego." : "Escucha cómo se queda colgado."}`;
    aplaudir(eco);
  }
  $("#r-titulo").textContent = titulo;
  $("#r-texto").textContent = texto;
  salon?.reaccionar(objeto, { paneles, eco: paneles ? DATOS.ecoPlan : DATOS.eco });
}
for (const b of $$(".fichas button")) b.onclick = () => responder(b.dataset.o);

// Aplauso simulado: golpe corto y ruido que baja 60 dB en "eco" segundos.
function aplaudir(eco) {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
    const fs = audio.sampleRate, b = audio.createBuffer(1, Math.ceil((eco + 0.1) * fs), fs), x = b.getChannelData(0);
    for (let n = 0; n < x.length; n++) { const s = n / fs; x[n] = (Math.random() * 2 - 1) * (0.85 * Math.exp(-s / 0.004) + 0.22 * 10 ** ((-3 * s) / eco)); }
    const f = audio.createBufferSource(), tono = audio.createBiquadFilter();
    tono.type = "bandpass"; tono.frequency.value = 1300; tono.Q.value = 0.5;
    f.buffer = b; f.connect(tono).connect(audio.destination); f.start();
  } catch (e) { console.warn("Sin sonido:", e.message); }
}

// ---------- Juego ----------
let modo = "jugar";
const juego = crearJuego({
  $, gsap, animado: () => raiz.classList.contains("con-anima"), aplaudir: (eco) => { callar(); aplaudir(eco); salon?.reaccionar("aplauso", { eco }); },
  alCambiar: (bloques) => { if (modo === "jugar") { salon?.poner(bloques); queueMicrotask(contarBanca); } }, alGanar: () => salon?.festejar(),
}, Sala, MATERIALS);
for (const b of $$("[data-m]")) b.onclick = () => {
  modo = b.dataset.m;
  for (const o of $$("[data-m]")) o.setAttribute("aria-pressed", o === b);
  queueMicrotask(contarBanca);
  $("#juego").hidden = modo !== "jugar"; $("#explora").hidden = modo !== "explorar";
  salon?.poner(modo === "jugar" ? juego.bloques : {});
  if (modo === "jugar" && paneles) { paneles = false; $('[data-o="muro"]').setAttribute("aria-pressed", "false"); }
};

let vuelta = 0.72;
for (const b of $$("[data-giro]")) b.onclick = () => { vuelta = Math.max(0.08, Math.min(1.45, vuelta + 0.34 * +b.dataset.giro)); if (banca != null) return salon?.voltear(0.45 * +b.dataset.giro); salon?.girar(vuelta); };

async function cargarSalon() {
  aviso.textContent = "Cargando el salón en 3D…";
  try {
    const { crearSalon } = await import("./salon3d.js");
    salon = await crearSalon($("canvas", caja), { base: new URL("../modelo/", import.meta.url).href, alTocar: responder, alCambiarHora: (h) => { $(".toca").dataset.hora = h; }, quieto: matchMedia("(prefers-reduced-motion: reduce)").matches });
    salon.poner(modo === "jugar" ? juego.bloques : {});
    caja.classList.add("lista");
    aviso.textContent = "";
  } catch (e) {
    console.warn("3D no disponible:", e.message);
    aviso.textContent = "Tu aparato no pudo abrir el 3D. Los botones de abajo sí funcionan.";
  }
}
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); cargarSalon(); } }, { rootMargin: "700px" }).observe(caja);

// ---------- Arranque: aquí ya existe todo lo que se anima ----------
if (gsap && ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  // matchMedia deshace todo solo al girar el celular o al pedir menos movimiento.
  gsap.matchMedia().add({ mueve: "(prefers-reduced-motion: no-preference)", ancho: "(min-width: 900px) and (min-aspect-ratio: 1/1)" }, (ctx) => {
    const { mueve, ancho } = ctx.conditions;
    if (!mueve) return;
    raiz.classList.add("con-anima");
    palabras(); medir();
    const scrub = 0.6;

    // 1. Portada: cada capa a su velocidad
    gsap.timeline({ scrollTrigger: { trigger: ".portada", start: "top top", end: "bottom top", scrub } })
      .to(".fondo", { yPercent: 10, scale: 1.05, ease: "none" }, 0)
      .to(".titulo", { yPercent: 34, ease: "none" }, 0)
      .to(".frente", { yPercent: -9, scale: 1.13, transformOrigin: "50% 100%", ease: "none" }, 0);
    // Rayos de sol que se mueven y "eco" que se repite
    $$(".haces i").forEach((h, i) => gsap.fromTo(h, { opacity: 0.25 + 0.1 * i, xPercent: -6 + i * 2 }, { opacity: 0.85 - 0.12 * i, xPercent: 6 - i * 2, duration: 4.5 + i * 1.3, repeat: -1, yoyo: true, ease: "sine.inOut" }));
    const ecos = gsap.timeline({ repeat: -1, repeatDelay: 2.4, delay: 1.1, scrollTrigger: { trigger: ".portada", toggleActions: "play pause resume pause" } });
    $$(".eco i").forEach((e, i) => ecos.fromTo(e, { opacity: 0.55 - i * 0.13, scale: 1, x: 0, y: 0 }, { opacity: 0, scale: 1.12 + i * 0.16, x: (ancho ? 26 : 9) * (i + 1), y: (ancho ? 16 : 11) * (i + 1), duration: 1.5 + i * 0.25, ease: "power1.out" }, 0.28 * i));
    gsap.from(".portada h1", { yPercent: 18, opacity: 0, duration: 1.1, ease: "power3.out" });
    const polvo = $(".polvo");
    for (let i = 0; i < 22; i++) {
      const m = document.createElement("i");
      m.style.left = `${45 + azar() * 52}%`; m.style.top = `${15 + azar() * 60}%`;
      polvo.append(m);
      gsap.set(m, { scale: 0.3 + azar() * 0.9 });
      gsap.to(m, { x: 60 * (azar() - 0.5), y: -30 - azar() * 70, opacity: 0.08, duration: 5 + azar() * 6, repeat: -1, yoyo: true, ease: "sine.inOut", delay: -azar() * 8 });
    }

    // Con ratón, las capas de la portada también siguen al puntero
    const portada = $(".portada"), capas = [[".fondo picture", -10], [".titulo h1", 9], [".frente picture", 26]].map(([q, k]) => [gsap.quickTo(q, "x", { duration: 0.9, ease: "power3" }), k]);
    const sigue = (e) => { if (e.pointerType === "mouse") for (const [f, k] of capas) f((e.clientX / innerWidth - 0.5) * k); };
    portada.addEventListener("pointermove", sigue);

    // 6. Títulos palabra por palabra
    for (const h of $$(".palabras")) {
      gsap.fromTo($$(".w", h), { opacity: 0.12, yPercent: 26 }, { opacity: 1, yPercent: 0, stagger: 0.12, ease: "none", scrollTrigger: { trigger: h.closest(".escena, .crece, .celular") ?? h, start: h.closest(".escena, .crece, .celular") ? "top 62%" : "top 88%", end: h.closest(".escena, .crece, .celular") ? "top top" : "top 48%", scrub } });
    }

    // Los pasos entran y salen sin encimarse. Devuelve la línea de tiempo.
    const pasos = (tl, lista, inicio) => lista.forEach((li, i) => {
      if (i) tl.fromTo(li, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.18, ease: "none" }, inicio[i] + 0.02);
      else tl.set(li, { opacity: 1, y: 0 }, 0);
      if (i < lista.length - 1) tl.to(li, { opacity: 0, y: -30, duration: 0.16, ease: "none" }, inicio[i + 1] - 0.16);
    });

    // Avión de la portada y papel picado que se mece
    gsap.timeline({ scrollTrigger: { trigger: ".portada", start: "top top", end: "bottom top", scrub } })
      .fromTo(".avioncito", { opacity: 0, x: () => -innerWidth * 0.3, y: 60, rotation: -12 }, { opacity: 1, x: () => innerWidth * 0.3, y: -40, rotation: -4, duration: 0.45, ease: "none" })
      .to(".avioncito", { x: () => innerWidth * 1.1, y: -150, rotation: 6, duration: 0.55, ease: "none" });
    for (const p of $$(".picado")) {
      gsap.fromTo(p, { yPercent: -45, scaleY: 0.8 }, { yPercent: 0, scaleY: 1, ease: "none", scrollTrigger: { trigger: p.parentElement, start: "top 95%", end: "top 40%", scrub } });
      gsap.fromTo(p, { rotation: -0.5, skewX: -1.6 }, { rotation: 0.5, skewX: 1.6, duration: 2.8, repeat: -1, yoyo: true, ease: "sine.inOut", scrollTrigger: { trigger: p.parentElement, toggleActions: "play pause resume pause" } });
    }
    // Los alumnos se asoman uno por uno
    gsap.fromTo(".gente button", { yPercent: 55, opacity: 0, rotation: (i) => (i % 2 ? 9 : -9) }, { yPercent: 0, opacity: 1, rotation: 0, stagger: 0.12, ease: "none", scrollTrigger: { trigger: ".gente", start: "top 96%", end: "top 45%", scrub } });
    // El comparador enseña solo que se puede deslizar
    if (!telon.dataset.usado) muestra = gsap.fromTo(".telon", { "--x": "88%" }, { "--x": "50%", ease: "none", scrollTrigger: { trigger: ".telon", start: "top 85%", end: "top 20%", scrub, onUpdate: (s) => { telon.value = 88 - 38 * s.progress; } } });

    // La app dentro del celular: cada función cambia la pantalla
    const pant = $$(".pantallas img"), app = gsap.timeline({ scrollTrigger: { trigger: ".celular", start: "top top", end: "bottom bottom", scrub } });
    pasos(app, $$(".funciones li"), [0, 1, 2, 3, 4]);
    pant.forEach((p, i) => { gsap.set(p, { zIndex: i }); if (i) app.fromTo(p, { yPercent: 102 }, { yPercent: 0, duration: 0.3, ease: "none" }, i - 0.14); });
    app.fromTo(".telefono", { rotation: -4, rotationY: -26, rotationX: 9, transformPerspective: 1100 }, { rotation: 4, rotationY: 24, rotationX: -5, duration: 4.4, ease: "none" }, 0);
    app.fromTo(".reflejo", { xPercent: -130 }, { xPercent: 130, duration: 4.4, ease: "none" }, 0);

    // 7. Cinta: se mueve sola y acelera con el scroll
    const corre = gsap.to(cinta, { xPercent: -50, duration: 26, repeat: -1, ease: "none" });
    const ritmo = { v: 1 }, aplica = () => corre.timeScale(ritmo.v);
    ScrollTrigger.create({ trigger: ".cinta", start: "top bottom", end: "bottom top", onUpdate: (s) => {
      gsap.to(ritmo, { v: gsap.utils.clamp(-6, 6, 1 + s.getVelocity() / 350), duration: 0.2, overwrite: true, onUpdate: aplica, onComplete: () => gsap.to(ritmo, { v: 1, duration: 1.2, onUpdate: aplica }) });
    }, onToggle: (s) => (s.isActive ? corre.play() : corre.pause()) });

    // Recorrido fotográfico: del pizarrón a la última fila
    const vuela = { t: 0 }, metros = $("#metros"), cuadros = cargarVuelo(ancho ? "l" : "p");
    const pintaVuelo = () => { cuadros.pinta(vuela.t); metros.textContent = distanciaVuelo(vuela.t).toFixed(1); };
    cuadros.alLlegar = pintaVuelo;
    const cero = gsap.timeline({ scrollTrigger: { trigger: ".vuelo", start: "top top", end: "bottom bottom", scrub, onRefresh: () => { cuadros.mide(); pintaVuelo(); } } });
    cero.to(vuela, { t: 1, duration: 2.75, ease: "none", onUpdate: pintaVuelo }, 0.1);
    pasos(cero, $$(".tramos li"), [0, 0.95, 2.05]);
    cero.to({}, { duration: 0.3 }, 2.85);

    // 2. Escena fija: un aplauso por dentro
    const reloj = { t: 0 }, ms = $("#ms");
    const pinta = () => { sonido(reloj.t); ms.textContent = reloj.t.toFixed(2); };
    const uno = gsap.timeline({ scrollTrigger: { trigger: ".escena", start: "top top", end: "bottom bottom", scrub } });
    pasos(uno, $$(".pasos li"), [0, 1, 2, 3]);
    uno.fromTo(".reloj", { opacity: 0 }, { opacity: 1, duration: 0.15 }, 0.15)
      .to(reloj, { t: 0.009, duration: 0.8, ease: "none", onUpdate: pinta }, 0.15)
      .to(reloj, { t: 0.075, duration: 1.05, ease: "none", onUpdate: pinta }, 0.95)
      .to(reloj, { t: DATOS.eco, duration: 0.95, ease: "none", onUpdate: pinta }, 2)
      .fromTo(".curva", { scale: 0, svgOrigin: "0 6" }, { scale: 1, svgOrigin: "0 6", duration: 0.95, ease: "none" }, 2)
      .fromTo(".notas span", { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, xPercent: -50, yPercent: -50, x: 0, y: 0, stagger: 0.022, duration: 0.2, ease: "none" }, 3.05)
      .to({}, { duration: 0.4 }, 3.9);
    gsap.set(".notas span", { transform: "none", xPercent: -50, yPercent: -50 });

    // 3. Recorrido horizontal: la palabra viaja en avión de papel
    const pista = $(".pista"), avion = $(".avion"), paradas = $$(".paradas li");
    const dos = gsap.timeline({ scrollTrigger: { trigger: ".viaje", start: "top top", end: "bottom bottom", scrub, invalidateOnRefresh: true } });
    dos.fromTo(pista, { x: 0 }, { x: () => innerWidth - pista.offsetWidth, duration: 4, ease: "none" }, 0)
      .fromTo(avion, { x: () => innerWidth * 0.04 }, { x: () => pista.offsetWidth - avion.offsetWidth - innerWidth * (ancho ? 0.12 : 0.1), duration: 4, ease: "none" }, 0)
      .fromTo(avion, { y: 0 }, { y: () => innerHeight * 0.05, duration: 0.5, repeat: 7, yoyo: true, ease: "sine.inOut" }, 0)
      .fromTo(".avion>img", { rotation: -5 }, { rotation: 7, duration: 0.5, repeat: 7, yoyo: true, ease: "sine.inOut" }, 0);
    // Cada copia es un eco: aparece más tarde y se separa más.
    $$(".palabra i").forEach((c, i) => dos.fromTo(c, { opacity: 0, x: 0, y: 0 }, { opacity: 0.75 - i * 0.1, x: (i + 1) * (ancho ? 24 : 13), y: (i % 2 ? -1 : 1) * (i + 1) * 5, duration: 3.1 - i * 0.55, ease: "none" }, 0.8 + i * 0.55));
    dos.fromTo(".palabra b", { opacity: 1 }, { opacity: 0.35, duration: 3.2, ease: "none" }, 0.8);
    dos.fromTo(".ruta em", { scaleX: 0 }, { scaleX: 1, duration: 4, ease: "none" }, 0);
    pasos(dos, paradas, [0, 1.5, 2.45, 3.4]); // cambia cuando el avión se acerca a cada fila
    dos.to({}, { duration: 0.35 });

    // 4. La foto crece hasta llenar la pantalla
    gsap.timeline({ scrollTrigger: { trigger: ".crece", start: "top top", end: "bottom bottom", scrub } })
      .fromTo(".marco", { scale: ancho ? 0.42 : 0.62, y: () => innerHeight * 0.13 }, { scale: 1, y: 0, duration: 1.5, ease: "none" }, 0)
      .fromTo(".marco img", { scale: 1.35 }, { scale: 1, duration: 1.5, ease: "none" }, 0)
      .to(".intro-crece", { opacity: 0, yPercent: -40, duration: 0.6, ease: "none" }, 0.35)
      .fromTo(".sobre", { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "none" }, 1.45)
      .fromTo(".sobre>*", { y: 40 }, { y: 0, stagger: 0.08, duration: 0.35, ease: "none" }, 1.45)
      .to({}, { duration: 0.45 });

    // 8. Objetos que flotan
    $$(".flotantes img").forEach((o, i) => {
      gsap.fromTo(o, { yPercent: 16 + i * 9 }, { yPercent: -16 - i * 9, ease: "none", scrollTrigger: { trigger: ".celular", start: "top bottom", end: "bottom top", scrub: 0.9 } });
      gsap.to(o, { rotation: i % 2 ? 7 : -6, x: i % 2 ? 8 : -8, duration: 3.4 + i * 0.6, repeat: -1, yoyo: true, ease: "sine.inOut", scrollTrigger: { trigger: ".celular", toggleActions: "play pause resume pause" } });
    });

    // 5. Barras y contadores
    for (const fila of $$("#barras div")) {
      // Un gis va dibujando cada barra
      const gis = document.createElement("img"); gis.src = "img/gis-punta.webp"; gis.alt = ""; gis.className = "gis"; fila.append(gis);
      const largo = parseFloat($("i", fila).style.width) / 100;
      gsap.timeline({ scrollTrigger: { trigger: fila, start: "top 94%", end: "top 58%", scrub } }).fromTo(gis, { x: 0, opacity: 1 }, { x: () => fila.clientWidth * largo, duration: 1, ease: "none" }, 0).fromTo(gis, { rotation: -7 }, { rotation: 7, duration: 0.1, repeat: 9, yoyo: true, ease: "sine.inOut" }, 0).to(gis, { opacity: 0, y: -26, duration: 0.15 }, 1);
    }
    for (const fila of $$("#barras div")) gsap.fromTo($$("i", fila), { scaleX: 0 }, { scaleX: 1, stagger: 0.15, ease: "none", scrollTrigger: { trigger: fila, start: "top 94%", end: "top 58%", scrub } });
    for (const b of $$(".cuentas b")) {
      const c = { v: 0 }, meta = +b.dataset.n;
      gsap.to(c, { v: meta, ease: "none", onUpdate: () => { b.textContent = Math.round(c.v); }, scrollTrigger: { trigger: b, start: "top 98%", end: "top 66%", scrub } });
    }

    // 10. Cierre
    gsap.fromTo(".cierre .capa img", { yPercent: -6, scale: 1.14 }, { yPercent: 0, scale: 1, ease: "none", scrollTrigger: { trigger: ".cierre", start: "top bottom", end: "bottom bottom", scrub } });

    // Del celular salen ondas, como si acabaras de aplaudir
    const FOTO = innerWidth > innerHeight ? [1440, 900, 0.494, 0.852] : [840, 1300, 0.572, 0.757];
    const ponOndas = () => { const c = $(".cierre .capa"), w = c.clientWidth, h = c.clientHeight, k = Math.max(w / FOTO[0], h / FOTO[1]); gsap.set(".ondas", { x: w / 2 + (FOTO[2] - 0.5) * FOTO[0] * k, y: h - (1 - FOTO[3]) * FOTO[1] * k, "--r": `${FOTO[0] * k * (ancho ? 0.2 : 0.3)}px` }); };
    ponOndas();
    gsap.fromTo(".ondas i", { scale: 0.25, opacity: 0.85 }, { scale: 2.6, opacity: 0, duration: 3.6, stagger: { each: 1.2, repeat: -1 }, ease: "power1.out", scrollTrigger: { trigger: ".cierre", toggleActions: "play pause resume pause" } });

    const alMedir = () => { ponOndas(); medir(); pinta(); };
    ScrollTrigger.addEventListener("refresh", alMedir);
    return () => { // limpieza al girar o al cambiar la preferencia
      ScrollTrigger.removeEventListener("refresh", alMedir);
      portada.removeEventListener("pointermove", sigue);
      muestra = null; cuadros.fin(); for (const g of $$(".gis")) g.remove();
      raiz.classList.remove("con-anima");
      polvo.replaceChildren();
      ms.textContent = "0.00";
      for (const b of $$(".cuentas b")) b.textContent = b.dataset.n;
    };
  });
  addEventListener("load", () => ScrollTrigger.refresh());
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}
if (!raiz.classList.contains("con-anima")) { $(".pista").tabIndex = 0; medir(); sonido(0.03); $("#ms").textContent = DATOS.eco.toFixed(2); }

