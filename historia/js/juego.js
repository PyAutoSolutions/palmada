// Minijuego: bajar el eco con bloques de material. Usa el mismo cálculo que la app.
import { DATOS } from "./datos.js";

export const SALA = { length: 8, width: 7, height: 3 };
export const NIVELES = { noise: 45, voice: 66 }; // supuestos de la app: algo de ruido y voz fuerte
export const ALUMNOS_SENTADOS = 30;
const BLOQUE = 6, TOTAL = 8, POR_MATERIAL = 4, META = 0.6;
const OPCIONES = [
  { clave: "panel", nombre: "Panel de tela", donde: "en los muros", color: "#c9694c" },
  { clave: "curtain", nombre: "Cortina gruesa", donde: "en las ventanas", color: "#8c2440" },
  { clave: "tile", nombre: "Plafón acústico", donde: "en el techo", color: "#d9d2c4" },
  { clave: "carpet", nombre: "Alfombra gruesa", donde: "en el piso", color: "#24584a" },
];

export function crearJuego({ $, gsap, animado, aplaudir, alCambiar, alGanar }, Sala, MATERIALES) {
  const pasos = []; // claves en el orden en que se pusieron
  const cuenta = (c) => pasos.filter((p) => p === c).length;
  const ecoDe = (lista) => {
    const plan = {};
    for (const c of lista) plan[c] = (plan[c] || 0) + BLOQUE;
    return Sala.rtWithPlan(SALA, DATOS.eco, plan, MATERIALES);
  };
  const guardado = () => { try { return Number(localStorage.getItem("palmada-juego")) || null; } catch { return null; } };
  const juego = { eco: DATOS.eco, gano: false, bloques: {} };

  const botones = OPCIONES.map((o) => {
    const b = document.createElement("button"), c = document.createElement("i"), n = document.createElement("span"), d = document.createElement("small");
    b.type = "button"; b.dataset.k = o.clave; c.style.setProperty("--c", o.color); c.setAttribute("aria-hidden", "true"); n.textContent = o.nombre;
    b.append(c, n, d); b.onclick = () => poner(o);
    $("#j-materiales").append(b);
    return { ...o, b, d };
  });
  $("#j-fichas").replaceChildren(...Array.from({ length: TOTAL }, () => document.createElement("i")));

  function pintar() {
    juego.eco = ecoDe(pasos); juego.gano = juego.eco <= META + 1e-9;
    juego.bloques = Object.fromEntries(OPCIONES.map((o) => [o.clave, cuenta(o.clave)]));
    const eco = $("#j-eco"), barra = $(".medidor i"), valor = juego.gano ? Math.min(juego.eco, META) : Math.max(juego.eco, META + 0.01); // el redondeo nunca miente sobre la meta
    eco.textContent = valor.toFixed(2);
    if (animado()) gsap.to(barra, { scaleX: juego.eco / 1.9, duration: 0.5, ease: "power2.out", overwrite: true }); else barra.style.transform = `scaleX(${juego.eco / 1.9})`;
    $(".medidor").classList.toggle("meta", juego.gano);
    [...$("#j-fichas").children].forEach((f, i) => { f.style.background = pasos[i] ? OPCIONES.find((o) => o.clave === pasos[i]).color : ""; });
    $("#j-fichas").setAttribute("aria-label", `${pasos.length} de ${TOTAL} bloques usados`);
    const lleno = pasos.length >= TOTAL || juego.gano;
    for (const o of botones) { const q = POR_MATERIAL - cuenta(o.clave); o.d.textContent = q ? `${o.donde}, quedan ${q}` : "ya no hay"; o.b.disabled = lleno || !q; }
    $("#j-quitar").disabled = !pasos.length; $("#j-otra").disabled = !pasos.length;
    alCambiar(juego.bloques);
  }
  function poner(o) {
    if (pasos.length >= TOTAL || juego.gano || cuenta(o.clave) >= POR_MATERIAL) return;
    const antes = juego.eco;
    pasos.push(o.clave); pintar();
    const bajo = (antes - juego.eco).toFixed(2), n = pasos.length;
    if (juego.gano) {
      const mejor = guardado(), record = !mejor || n < mejor;
      if (record) try { localStorage.setItem("palmada-juego", n); } catch { /* sin guardar */ }
      $("#j-aviso").textContent = n === 7 ? "¡Lo lograste con 7 bloques! No se puede con menos." : `¡Lo lograste con ${n} bloques! Se puede con uno menos.`;
      fiesta(); alGanar();
      return;
    }
    if (n >= TOTAL) $("#j-pista").hidden = false;
    $("#j-aviso").textContent = n >= TOTAL ? `Se acabaron los bloques y faltaron ${(juego.eco - META).toFixed(2)} s. Quita uno o empieza de nuevo: unos materiales absorben más que otros.` : `${o.nombre}: el eco bajó ${bajo} s.`;
  }
  function fiesta() {
    if (!animado()) return;
    const caja = $(".tresd"), colores = ["#e6518a", "#f6c453", "#2f9d8a", "#ee6a48", "#4f8fd0", "#8c2440"];
    for (let i = 0; i < 46; i++) {
      const c = document.createElement("i"); c.className = "confeti"; c.style.background = colores[i % 6]; caja.append(c);
      gsap.fromTo(c, { x: 0, y: 0, rotation: 0 }, { x: (Math.random() - 0.5) * caja.clientWidth * 0.9, y: caja.clientHeight * (0.2 + Math.random() * 0.4), rotation: 720 * (Math.random() - 0.5), duration: 1.6 + Math.random(), ease: "power1.out" });
      gsap.fromTo(c, { opacity: 1 }, { opacity: 0, duration: 0.5, delay: 1.6, onComplete: () => c.remove() });
    }
  }
  $("#j-quitar").onclick = () => { pasos.pop(); pintar(); $("#j-aviso").textContent = "Quitaste un bloque."; };
  $("#j-otra").onclick = () => { pasos.length = 0; pintar(); $("#j-aviso").textContent = "Otra vez, desde cero."; };
  $("#j-aplauso").onclick = () => { aplaudir(juego.eco); };
  pintar();
  const m = guardado();
  $("#j-aviso").textContent = m ? `Tu mejor marca: ${m} bloques.` : "Pon un bloque y mira cuánto baja.";
  return juego;
}
