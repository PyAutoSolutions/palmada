// Salón interactivo con Three.js. Materiales PBR con texturas horneadas en
// Blender, luz indirecta horneada, sol con sombras y cielo HDR.
// Se compila con: npx esbuild fuente/salon3d.src.js --bundle --minify --format=esm --outfile=js/salon3d.js
import {
  WebGLRenderer, Scene, PerspectiveCamera, DirectionalLight, TextureLoader, SRGBColorSpace, NoColorSpace, ACESFilmicToneMapping, PCFShadowMap,
  MeshStandardMaterial, MeshBasicMaterial, Mesh, Group, BufferGeometry, Float32BufferAttribute, BoxGeometry, InstancedMesh, Object3D, Color, PMREMGenerator,
  EquirectangularReflectionMapping, Raycaster, Vector2, Vector3, RingGeometry, Points, PointsMaterial, BufferAttribute, DoubleSide, FloatType,
  AdditiveBlending, CanvasTexture, CircleGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, Matrix4, Plane, PlaneGeometry, PointLight, ShaderMaterial, SphereGeometry, TorusGeometry,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { EXRLoader } from "three/examples/jsm/loaders/EXRLoader.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const W = 7, L = 8, H = 3, VENTANAS = [[0.7, 2.9], [3.2, 5.4], [5.7, 7.6]];

// Rectángulo en coordenadas de Blender (z hacia arriba) con su recorte de textura.
function plano(p, uv) {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(p.flat(), 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv.flat(), 2));
  g.setAttribute("uv1", new Float32BufferAttribute(uv.flat(), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return g;
}

export async function crearSalon(lienzo, { base, alTocar, quieto, alCambiarHora = () => {} }) {
  const r = new WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, powerPreference: "high-performance" });
  const luz = await (await fetch(`${base}light.json`)).json();
  const cargador = new TextureLoader();
  const tex = async (n, color = true) => {
    const t = await cargador.loadAsync(base + n);
    t.colorSpace = color ? SRGBColorSpace : NoColorSpace; t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy());
    return t;
  };
  const superficies = ["floor", "front", "left"];
  const [exr, glb, tMesa, rMesa, tPizarron, ...t] = await Promise.all([
    new EXRLoader().setDataType(FloatType).loadAsync(`${base}park.exr`), new GLTFLoader().loadAsync(`${base}salon.glb`), tex("t-desk.jpg"), tex("t-desk-r.jpg", false), tex("t-board.jpg"),
    ...superficies.flatMap((s) => [tex(`t-${s}.jpg`), tex(`t-${s}-r.jpg`, false), tex(`t-${s}-n.jpg`, false), tex(`l-${s}.jpg`)]),
  ]);
  for (const x of [tMesa, rMesa]) { x.flipY = false; x.needsUpdate = true; } // así vienen los modelos glTF
  r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = 1.02;
  r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; r.shadowMap.autoUpdate = false;

  const escena = new Scene(), camara = new PerspectiveCamera(32, 1, 0.1, 80);
  exr.mapping = EquirectangularReflectionMapping;
  // Una copia borrosa del mismo cielo hace de jardín detrás de las ventanas
  const jardin = (() => {
    const { data, width: a, height: b } = exr.image, c = data.length / (a * b), y0 = Math.round(b * 0.3), y1 = Math.round(b * 0.72), k = document.createElement("canvas"); k.width = a; k.height = y1 - y0;
    const g = k.getContext("2d"), im = g.createImageData(a, y1 - y0), tono = (v) => 255 * (v / (v + 0.55)) ** 0.72;
    for (let y = y0; y < y1; y++) for (let x = 0; x < a; x++) { const de = ((exr.flipY ? b - 1 - y : y) * a + x) * c, en = ((y1 - 1 - y) * a + x) * 4; for (let q = 0; q < 3; q++) im.data[en + q] = tono(data[de + q]); im.data[en + 3] = 255; }
    g.putImageData(im, 0, 0); const t = new CanvasTexture(k); t.colorSpace = SRGBColorSpace; return t;
  })();
  // Del cielo HDR se quitan el disco del sol (aquí es una luz aparte) y casi todo
  // el azul, porque adentro del salón la luz llega rebotada en muros cálidos.
  const d = exr.image.data, canales = d.length / (exr.image.width * exr.image.height);
  for (let i = 0; i < d.length; i += canales) {
    const gris = Math.min(5, 0.3 * d[i] + 0.6 * d[i + 1] + 0.1 * d[i + 2]);
    d[i] = gris * 1.08; d[i + 1] = gris * 0.95; d[i + 2] = gris * 0.8;
  }
  exr.needsUpdate = true;
  const pm = new PMREMGenerator(r); escena.environment = pm.fromEquirectangular(exr).texture; escena.environmentIntensity = 0.55; exr.dispose(); pm.dispose();

  const todo = new Group(); escena.add(todo);
  const z = new Group(); z.rotation.x = -Math.PI / 2; todo.add(z); // aquí x, y, z son los de Blender
  todo.position.set(-W / 2, -0.9, L / 2);
  const tocables = [];
  const nombra = (m, objeto) => { m.userData.objeto = objeto; tocables.push(m); return m; };

  // Piso y muros
  const mats = Object.fromEntries(superficies.map((s, i) => {
    const [map, roughnessMap, normalMap, lightMap] = t.slice(i * 4, i * 4 + 4); lightMap.channel = 1;
    const m = new MeshStandardMaterial({ map, roughnessMap, normalMap, lightMap, lightMapIntensity: luz[s] * 6, envMapIntensity: s === "floor" ? 0.7 : 0.25 }); m.userData.luz = luz[s] * 6;
    return [s, m];
  }));
  const piso = nombra(new Mesh(plano([[0, L, 0], [W, L, 0], [W, 0, 0], [0, 0, 0]].map((p) => p), [[0, 0], [1, 0], [1, 1], [0, 1]]), mats.floor), "piso");
  piso.geometry.setIndex([0, 2, 1, 0, 3, 2]); piso.geometry.computeVertexNormals();
  const frente = nombra(new Mesh(plano([[W, 0, 0], [0, 0, 0], [0, 0, H], [W, 0, H]], [[0, 0], [1, 0], [1, 1], [0, 1]]), mats.front), "muro");
  frente.geometry.setIndex([0, 1, 2, 0, 2, 3]); frente.geometry.computeVertexNormals();
  z.add(piso, frente);
  const trozo = (a, b, z0, z1) => {
    const g = plano([[0, a, z0], [0, b, z0], [0, b, z1], [0, a, z1]], [[a / L, z0 / H], [b / L, z0 / H], [b / L, z1 / H], [a / L, z1 / H]]);
    z.add(nombra(new Mesh(g, mats.left), "muro"));
  };
  trozo(0, L, 0, 1.05); trozo(0, L, 2.6, H);
  const orillas = [0, ...VENTANAS.flat(), L];
  for (let i = 0; i < orillas.length; i += 2) trozo(orillas[i], orillas[i + 1], 1.05, 2.6);
  // Grosor de los muros, para que se vea como maqueta cortada y dé sombra
  const canto = new MeshStandardMaterial({ color: "#3a141f", roughness: 0.9 });
  const bloque = (x, y, zz, dx, dy, dz) => { const m = new Mesh(new BoxGeometry(dx, dy, dz), canto); m.position.set(x + dx / 2, y + dy / 2, zz + dz / 2); m.castShadow = true; z.add(m); };
  const e = 0.012, g = 0.14;
  bloque(-g, -g, -0.12, W + 2 * g, L + 2 * g, 0.118 - e / 4); bloque(-g, -g, 0, W + g, g - e, H + 0.02);
  bloque(-g, -g, 0, g - e, L + g, 1.04); bloque(-g, -g, 2.61, g - e, L + g, H - 2.59);
  for (let i = 0; i < orillas.length; i += 2) bloque(-g, orillas[i], 1.04, g - e, orillas[i + 1] - orillas[i], 1.58);

  const vidrio = new MeshStandardMaterial({ color: "#fff3dc", roughness: 0.05, metalness: 0, transparent: true, opacity: 0.16, side: DoubleSide, depthWrite: false });
  for (const [a, b] of VENTANAS) z.add(nombra(new Mesh(plano([[-0.07, a, 1.05], [-0.07, b, 1.05], [-0.07, b, 2.6], [-0.07, a, 2.6]], [[0, 0], [1, 0], [1, 1], [0, 1]]), vidrio), "ventana"));
  const pizarron = nombra(new Mesh(new BoxGeometry(4.1, 0.06, 1.36), [1, 1, 1, 0, 1, 1].map((k) => (k ? canto : new MeshStandardMaterial({ color: "#8b5a26", roughness: 0.5 })))), "pizarron");
  pizarron.position.set(3.5, 0.031, 1.56); pizarron.castShadow = true;
  const cara = nombra(new Mesh(plano([[5.55, 0.066, 0.88], [1.45, 0.066, 0.88], [1.45, 0.066, 2.24], [5.55, 0.066, 2.24]], [[0, 0], [1, 0], [1, 1], [0, 1]]), new MeshStandardMaterial({ map: tPizarron, roughness: 0.75, envMapIntensity: 0.5 })), "pizarron");
  z.add(pizarron, cara);

  // Muebles
  const mueble = (nombre, objeto) => { const o = glb.scene.getObjectByName(nombre); o.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; nombra(m, objeto); } }); todo.add(o); return o; };
  const escritorio = mueble("escritorio", "escritorio"); mueble("ventanas", "ventana");
  let malla = null; glb.scene.getObjectByName("mesabanco").traverse((m) => { if (m.isMesh) malla = m; });
  const mesas = nombra(new InstancedMesh(malla.geometry, new MeshStandardMaterial({ map: tMesa, roughnessMap: rMesa, envMapIntensity: 2.7 }), 20), "mesabanco");
  mesas.castShadow = mesas.receiveShadow = true;
  const lugar = [], tmp = new Object3D();
  for (let f = 0; f < 4; f++) for (let c = 0; c < 5; c++) lugar.push({ x: ((c + 0.5) / 5) * (W - 0.8) + 0.4, y: 2.2 + (f * (L - 3)) / 3, giro: 0.09 * Math.sin(f * 7 + c * 13), salto: 0 });
  const colocar = (i) => { const p = lugar[i]; tmp.position.set(p.x, p.salto, -p.y); tmp.rotation.set(0, p.giro, 0); tmp.updateMatrix(); mesas.setMatrixAt(i, tmp.matrix); };
  lugar.forEach((_, i) => colocar(i));
  lugar.forEach((_, i) => mesas.setColorAt(i, new Color().setHSL(0.08, 0.25, 0.86 + 0.13 * Math.sin(i * 2.7))));
  todo.add(mesas);

  // Paneles de tela: aparecen al tocar un muro
  const panel = new Group(); panel.visible = false; z.add(panel);
  const telas = ["#c9694c", "#d9a441", "#7a2a3e", "#e3d5c0"].map((c) => new MeshStandardMaterial({ color: c, roughness: 0.95, envMapIntensity: 0.6 }));
  let n = 0;
  const pon = (x, y, zz, dx, dy, dz) => { const m = nombra(new Mesh(new BoxGeometry(dx, dy, dz), telas[(n * 7 + Math.floor(n / 3)) % 4]), "muro"); m.position.set(x, y, zz); m.castShadow = m.receiveShadow = true; m.userData.i = n++; panel.add(m); };
  for (let f = 0; f < 4; f++) { const h = 0.62 + f * 0.62; pon(0.72, 0.03, h, 1.2, 0.05, 0.6); pon(6.28, 0.03, h, 1.2, 0.05, 0.6); }
  for (let c = 0; c < 6; c++) pon(0.03, 0.9 + c * 1.22, 0.52, 0.05, 1.2, 0.6);

  // Bloques del juego: cada material tiene 4 lugares que se llenan uno por uno
  const bloques = { panel: [], curtain: [], tile: [], carpet: [] };
  for (const m of [...panel.children]) { const c = m.clone(); c.userData = {}; const g = Math.floor((m.userData.i * 4) / panel.children.length); (bloques.panel[g] ??= new Group()).add(c); }
  const telaCortina = new MeshStandardMaterial({ color: "#8c2440", roughness: 0.92, side: DoubleSide, envMapIntensity: 0.7 });
  const cortina = (y, ancho) => {
    const g = new BufferGeometry(), n = 40, p = [], u = [], ix = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= 1; j++) { p.push(0.13 + 0.045 * Math.sin((i / n) * Math.PI * 9) * (j ? 0.6 : 1), y + (i / n) * ancho, j ? 2.75 : 0.35); u.push(i / n, j); }
    for (let i = 0; i < n; i++) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    g.setAttribute("position", new Float32BufferAttribute(p, 3)); g.setAttribute("uv", new Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals();
    const m = new Mesh(g, telaCortina), t = new Mesh(new BoxGeometry(0.03, ancho + 0.16, 0.03), canto); t.position.set(0.13, y + ancho / 2, 2.78); m.castShadow = m.receiveShadow = true;
    return new Group().add(m, t);
  };
  [[0.25, 1.1], [2.55, 1.0], [5.0, 1.0], [6.9, 0.9]].forEach(([y, a]) => bloques.curtain.push(cortina(y, a)));
  const plafon = new MeshStandardMaterial({ color: "#fffaf0", roughness: 0.95, transparent: true, opacity: 0.62 }), alfombra = new MeshStandardMaterial({ color: "#24584a", roughness: 1, envMapIntensity: 0.6 }), orilla = new MeshStandardMaterial({ color: "#f6c453", roughness: 1, envMapIntensity: 0.6 });
  for (let k = 0; k < 4; k++) {
    const f = new Group(); // tira de plafones colgada del lado del pizarrón y las ventanas
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const m = new Mesh(new BoxGeometry(0.72, 0.6, 0.05), plafon); m.position.set(0.45 + (k % 2) * 3.1 + i * 0.77, 0.5 + Math.floor(k / 2) * 1.35 + j * 0.65, H + 0.1); f.add(m); }
    bloques.tile.push(f);
    const a = new Group(), y = 2 + k * 1.67, tapete = new Mesh(new BoxGeometry(6.3, 1.35, 0.02), alfombra), borde = new Mesh(new BoxGeometry(6.5, 1.52, 0.012), orilla);
    tapete.position.set(3.5, y, 0.016); borde.position.set(3.5, y, 0.008); tapete.receiveShadow = borde.receiveShadow = true; a.add(borde, tapete); bloques.carpet.push(a);
  }
  for (const l of Object.values(bloques)) for (const g of l) { g.visible = false; z.add(g); }
  const caida = { panel: [0, 0.5, 0], curtain: [0, 0, 1.2], tile: [0, 0, 1.6], carpet: [0, 0, 1.4] };
  function poner(cuantos) {
    if (Object.keys(cuantos).length === 0) panelesDe(false);
    for (const [k, l] of Object.entries(bloques)) l.forEach((g, i) => {
      const va = i < (cuantos[k] || 0);
      if (va === g.visible) return;
      g.visible = va; r.shadowMap.needsUpdate = true;
      if (!va || quieto) { g.position.set(0, 0, 0); pide(); return; }
      const [x, y, h] = caida[k];
      anima((s) => { const t = Math.min(1, s / 0.55), q = (1 - t) ** 3; g.position.set(x * q, y * q, h * q); r.shadowMap.needsUpdate = true; return t < 1; });
    });
    pide();
  }
  function panelesDe(si) { if (!si && panel.visible) { panel.visible = false; r.shadowMap.needsUpdate = true; } }

  // Alumnos de papel: siempre voltean a ver a quien mira
  const gente = [];
  for (const [id, f, c] of [["sofi", 0, 3], ["beto", 1, 1], ["ana", 2, 3], ["memo", 3, 1], ["lupita", 3, 4], ["profe", -1, 2]]) {
    const map = await tex(`g-${id}.webp`), papel = new MeshBasicMaterial({ map, alphaTest: 0.5, toneMapped: false }), m = nombra(new Mesh(new BoxGeometry(0.72, 1, 0.012), [0, 1, 2, 3].map(() => canto).concat([papel, papel])), `g:${id}`);
    // Por atrás son cartón, como una figura recortada de verdad
    const dorso = new MeshBasicMaterial({ map, alphaTest: 0.5, toneMapped: false });
    dorso.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n float raya = 0.94 + 0.06 * sin(vMapUv.x * 420.0); diffuseColor.rgb = diffuse * vec3(0.50, 0.33, 0.19) * raya * (0.86 + 0.14 * vMapUv.y);"); };
    m.material[5] = dorso;
    for (let k = 0; k < 4; k++) m.material[k] = new MeshBasicMaterial({ visible: false });
    const x = f < 0 ? 3.2 : ((c + 0.5) / 5) * (W - 0.8) + 0.4, y = f < 0 ? 1.1 : 2.2 + (f * (L - 3)) / 3;
    const s = f < 0 ? 1.75 : 1.3; m.scale.setScalar(s); m.position.set(x, f < 0 ? 0.88 : 1.12, -y); m.castShadow = true; m.userData.y0 = m.position.y; m.userData.asiento = f < 0 ? -1 : f * 5 + c; m.userData.fase = gente.length * 1.3; m.userData.s = s; todo.add(m); gente.push(m);
  }

  // Carteles y papel picado
  for (const [i, x] of [[0, 6.45], [1, 0.62]]) { const m = new Mesh(plano([[x + 0.3, 0.012, 1.34], [x - 0.3, 0.012, 1.34], [x - 0.3, 0.012, 2.11], [x + 0.3, 0.012, 2.11]], [[0, 0], [1, 0], [1, 1], [0, 1]]), new MeshStandardMaterial({ map: await tex(`cartel-${i}.webp`), roughness: 0.85, envMapIntensity: 2.2 })); m.receiveShadow = true; z.add(m); }
  const tPicado = await tex("picado.webp"), papelPicado = new MeshBasicMaterial({ map: tPicado, alphaTest: 0.45, side: DoubleSide, toneMapped: false }), hilo = new MeshBasicMaterial({ color: "#5a4636" });
  const banderas = [];
  // Una tira sobre el pizarrón y otra sobre las ventanas
  for (const lado of [0, 1]) for (let i = 0; i < 14; i++) {
    const t = (i + 0.5) / 14, largo = lado ? 7.8 : 6.8, sobra = 0.07, y = lado, x = 0.1 + largo * t, alto = H - 0.04 - sobra * 4 * t * (1 - t), k = (i * 5 + lado * 2) % 6;
    const m = new Mesh(plano([[0.21, 0, -0.35], [-0.21, 0, -0.35], [-0.21, 0, 0], [0.21, 0, 0]], [[k / 6, 0], [(k + 1) / 6, 0], [(k + 1) / 6, 1], [k / 6, 1]]), papelPicado);
    m.position.set(...(lado ? [0.14, x, alto] : [x, 0.14, alto])); m.rotation.order = "ZXY"; m.rotation.z = lado ? -Math.PI / 2 : 0; m.userData.fase = i * 0.7 + y; m.castShadow = true; z.add(m); banderas.push(m);
    const h = new Mesh(lado ? new BoxGeometry(0.006, largo / 14 + 0.01, 0.006) : new BoxGeometry(largo / 14 + 0.01, 0.006, 0.006), hilo); h.position.copy(m.position); z.add(h);
  }

  // ---- Detalles del salón ----
  const mat = (color, roughness = 0.8, mas = {}) => new MeshStandardMaterial({ color, roughness, envMapIntensity: 1.7, ...mas });
  const pieza = (geo, material, x, y, h, en = todo) => { const m = new Mesh(geo, material); m.position.set(x, h, -y); m.castShadow = m.receiveShadow = true; en.add(m); return m; };
  const rb = (a, b, c, q = 0.03) => new RoundedBoxGeometry(a, b, c, 4, q);
  const cosas = []; // entran al final de la animación de llegada
  // Mochilas colgadas del respaldo
  [[1, "#d9583a"], [3, "#2f7d8f"], [8, "#e0a23f"], [10, "#3f7d57"], [14, "#b23a5e"], [15, "#4f8fd0"]].forEach(([i, c]) => {
    const g = new Group(), tela = mat(c, 0.86), oscuro = mat(new Color(c).multiplyScalar(0.55), 0.9), l = lugar[i];
    pieza(rb(0.31, 0.4, 0.15, 0.06), tela, 0, 0, 0.2, g); pieza(rb(0.23, 0.18, 0.07, 0.03), oscuro, 0, -0.095, 0.11, g); pieza(rb(0.2, 0.012, 0.075, 0.005), mat("#e9dfcf", 0.4, { metalness: 0.5 }), 0, -0.097, 0.185, g);
    const asa = pieza(new TorusGeometry(0.04, 0.009, 8, 18, Math.PI), oscuro, 0, 0.02, 0.39, g); asa.castShadow = false;
    for (const lado of [-0.09, 0.09]) pieza(rb(0.035, 0.3, 0.02, 0.008), oscuro, lado, 0.08, 0.22, g);
    g.position.set(l.x + 0.32 * Math.sin(l.giro), 0.4, -l.y - 0.31); g.rotation.set(-0.12, l.giro + Math.PI, 0, "YXZ"); todo.add(g); cosas.push(g);
  });
  // Cuadernos y lápices en algunas paletas
  [[2, "#fbf8f0"], [5, "#f6c453"], [7, "#fbf8f0"], [12, "#a9d8e6"], [17, "#fbf8f0"], [18, "#e8795a"]].forEach(([i, c], n) => {
    const l = lugar[i], g = new Group(); pieza(rb(0.2, 0.012, 0.26, 0.004), mat(c, 0.75), 0, 0, 0, g); pieza(rb(0.19, 0.006, 0.25, 0.002), mat("#ffffff", 0.9), 0, 0, 0.008, g);
    const lapiz = pieza(new CylinderGeometry(0.005, 0.005, 0.15, 6), mat(n % 2 ? "#d8452b" : "#2f7d8f", 0.4), 0.15, 0.02, 0.004, g); lapiz.rotation.set(Math.PI / 2, 0, 0.5);
    g.position.set(l.x - 0.02, 0.745, -l.y + 0.34); g.rotation.y = 0.2 * Math.sin(n * 4) + l.giro; todo.add(g); cosas.push(g);
  });
  // Globo terráqueo sobre el escritorio (dibujado aquí, sin copiar un mapa real)
  {
    const k = document.createElement("canvas"); k.width = 256; k.height = 128; const c = k.getContext("2d"); c.fillStyle = "#4f9fc4"; c.fillRect(0, 0, 256, 128); c.fillStyle = "#e3c27a";
    for (const [x, y, a, b] of [[45, 38, 26, 18], [66, 82, 13, 25], [134, 40, 18, 13], [142, 74, 17, 24], [190, 40, 37, 20], [216, 92, 15, 10]]) { c.beginPath(); for (let q = 0; q <= 24; q++) { const t = (q / 24) * 6.283, d = 1 + 0.2 * Math.sin(t * 5 + x) + 0.1 * Math.sin(t * 9 + y); c.lineTo(x + Math.cos(t) * a * d, y + Math.sin(t) * b * d); } c.fill(); }
    const t = new CanvasTexture(k); t.colorSpace = SRGBColorSpace; const g = new Group(), metal = mat("#c79a4a", 0.35, { metalness: 0.7 });
    var globo = pieza(new SphereGeometry(0.13, 32, 20), new MeshStandardMaterial({ map: t, roughness: 0.35 }), 0, 0, 0.21, g); globo.rotation.z = 0.41;
    const arco = pieza(new TorusGeometry(0.15, 0.007, 8, 32, Math.PI), metal, 0, 0, 0.21, g); arco.rotation.z = -Math.PI / 2 + 0.41; pieza(new CylinderGeometry(0.07, 0.085, 0.025, 24), metal, 0, 0, 0.012, g); pieza(new CylinderGeometry(0.01, 0.01, 0.06, 8), metal, 0, 0, 0.045, g);
    g.position.set(6.08, 0.76, -1.0); todo.add(g); cosas.push(g);
  }
  // Planta en la esquina de las ventanas
  {
    const g = new Group(); pieza(new CylinderGeometry(0.17, 0.12, 0.28, 24), mat("#c0603f", 0.85), 0, 0, 0.14, g); pieza(new TorusGeometry(0.168, 0.018, 8, 28), mat("#a94f33", 0.85), 0, 0, 0.27, g).rotation.x = Math.PI / 2; pieza(new CircleGeometry(0.155, 24), mat("#3a2417", 1), 0, 0, 0.262, g).rotation.x = -Math.PI / 2;
    const hoja = new SphereGeometry(1, 10, 8); hoja.translate(0, 1, 0);
    for (let i = 0; i < 17; i++) { const a = i * 2.4, q = 0.3 + 0.55 * ((i % 5) / 4), m = pieza(hoja, mat(["#3f7d57", "#2f6a48", "#5b9a5f"][i % 3], 0.6, { side: DoubleSide }), 0, 0, 0.26, g); m.scale.set(0.045, 0.2 + 0.1 * Math.cos(i * 1.7) ** 2 + (1 - q) * 0.12, 0.012); m.rotation.set(0, a, q, "YXZ"); }
    g.position.set(0.42, 0, -0.55); todo.add(g); cosas.push(g); var planta = g;
  }
  // Bote de basura con bolitas de papel
  {
    const g = new Group(), azul = mat("#3b6f86", 0.55, { side: DoubleSide }); pieza(new CylinderGeometry(0.16, 0.125, 0.34, 24, 1, true), azul, 0, 0, 0.17, g); pieza(new CylinderGeometry(0.125, 0.125, 0.01, 24), azul, 0, 0, 0.01, g);
    [[0.02, 0.03, 0.29], [-0.06, -0.04, 0.27], [0.06, -0.05, 0.26], [0.32, 0.1, 0.045]].forEach(([x, y, h], i) => { pieza(new IcosahedronGeometry(0.05, 1), mat("#f2ecdf", 0.95, { flatShading: true }), x, y, h, g).rotation.set(i, i * 2, 0); });
    g.position.set(6.72, 0, -1.75); todo.add(g); cosas.push(g);
  }
  // Reloj de pared: marca la hora de tu aparato
  const reloj = new Group();
  {
    const k = document.createElement("canvas"); k.width = k.height = 256; const c = k.getContext("2d"); c.fillStyle = "#fffaf0"; c.fillRect(0, 0, 256, 256); c.translate(128, 128); c.strokeStyle = "#22101a";
    for (let i = 0; i < 60; i++) { c.save(); c.rotate((i * Math.PI) / 30); c.lineWidth = i % 5 ? 2 : 8; c.beginPath(); c.moveTo(0, -118); c.lineTo(0, i % 5 ? -110 : -94); c.stroke(); c.restore(); }
    const t = new CanvasTexture(k); t.colorSpace = SRGBColorSpace;
    reloj.add(new Mesh(new CircleGeometry(0.17, 40), new MeshStandardMaterial({ map: t, roughness: 0.5 }))); const aro = new Mesh(new TorusGeometry(0.175, 0.018, 10, 40), mat("#5a1a2b", 0.4)); aro.castShadow = true; reloj.add(aro);
    reloj.userData.manos = [[0.085, 0.014, "#22101a"], [0.13, 0.009, "#22101a"], [0.14, 0.004, "#d8452b"]].map(([l, a, color], i) => { const p = new Group(), m = new Mesh(new BoxGeometry(a, l, 0.003), new MeshBasicMaterial({ color })); m.position.set(0, l / 2 - 0.012, 0.006 + i * 0.004); p.add(m); reloj.add(p); return p; });
    reloj.applyMatrix4(new Matrix4().makeBasis(new Vector3(-1, 0, 0), new Vector3(0, 0, 1), new Vector3(0, 1, 0))); reloj.position.set(1.18, 0.03, 1.98); z.add(reloj);
  }
  let segundo = -1;
  const ponReloj = () => { const f = new Date(), q = f.getSeconds(); if (q === segundo) return; segundo = q; const [h, m, s] = reloj.userData.manos; s.rotation.z = -(q * Math.PI) / 30; m.rotation.z = -((f.getMinutes() + q / 60) * Math.PI) / 30; h.rotation.z = -(((f.getHours() % 12) + f.getMinutes() / 60) * Math.PI) / 6; };
  // Lo que solo se ve desde adentro: muros que faltan, techo, puerta y jardín.
  // Son caras de un solo lado: por fuera no estorban a la maqueta.
  const adentro = new Group(); z.add(adentro);
  const muroDe = (p, largo) => { const m = new Mesh(plano(p, [[0, 0], [largo / W, 0], [largo / W, 1], [0, 1]]), new MeshStandardMaterial({ map: t[4], normalMap: t[6], roughnessMap: t[5], envMapIntensity: 1.5 })); m.receiveShadow = true; adentro.add(m); };
  muroDe([[W, L, 0], [W, 0, 0], [W, 0, H], [W, L, H]], W); muroDe([[0, L, 0], [W, L, 0], [W, L, H], [0, L, H]], W);
  const techo = new Mesh(plano([[0, 0, H], [W, 0, H], [W, L, H], [0, L, H]], [[0, 0], [1, 0], [1, 1], [0, 1]]), mat("#ece3d3", 0.95, { emissive: new Color("#e8d6b8") })); techo.geometry.setIndex([0, 2, 1, 0, 3, 2]); techo.geometry.computeVertexNormals(); techo.material.shadowSide = DoubleSide; adentro.add(techo);
  const madera = mat("#6b4222", 0.6, { envMapIntensity: 0.6 }), marcoP = mat("#d9d6cf", 0.5), caja3 = (a, b, c, m, x, y, h) => { const q = new Mesh(new BoxGeometry(a, b, c), m); q.position.set(x, y, h); adentro.add(q); };
  caja3(0.05, 0.95, 2.1, madera, W - 0.02, 0.83, 1.05); caja3(0.06, 0.06, 2.16, marcoP, W - 0.02, 0.33, 1.08); caja3(0.06, 0.06, 2.16, marcoP, W - 0.02, 1.33, 1.08); caja3(0.06, 1.06, 0.06, marcoP, W - 0.02, 0.83, 2.13);
  const vista = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: jardin, toneMapped: false })); vista.applyMatrix4(new Matrix4().makeBasis(new Vector3(0, 1, 0), new Vector3(0, 0, 1), new Vector3(1, 0, 0))); vista.scale.set(30, 9, 1); vista.position.set(-5, 4, 2.2); adentro.add(vista);
  adentro.visible = false;
  // Lámparas: cuelgan del techo y se prenden de noche
  const lamparas = new Group(), foco = new MeshBasicMaterial({ color: "#8b867c", toneMapped: false }), focos = [];
  for (const y of [2.5, 5.6]) for (const x of [2.1, 4.9]) {
    pieza(rb(1.25, 0.05, 0.2, 0.015), mat("#e9e4da", 0.5, { emissive: new Color("#6e695f") }), x, y, H - 0.22, lamparas).castShadow = false;
    for (const q of [-0.05, 0.05]) { const m = pieza(new CylinderGeometry(0.018, 0.018, 1.15, 10), foco, x, y + q, H - 0.255, lamparas); m.rotation.z = Math.PI / 2; m.castShadow = m.receiveShadow = false; }
    for (const q of [-0.5, 0.5]) pieza(new CylinderGeometry(0.006, 0.006, 0.2, 6), canto, x + q, y, H - 0.1, lamparas).castShadow = false;
  }
  todo.add(lamparas); lamparas.visible = false;
  for (const y of [2.5, 5.6]) { const p = new PointLight("#ffe2b0", 0, 11, 1.4); p.position.set(3.5, H - 0.4, -y); todo.add(p); focos.push(p); }
  // Sombra suave de toda la maqueta sobre la página
  {
    const k = document.createElement("canvas"); k.width = k.height = 128; const c = k.getContext("2d"); c.filter = "blur(9px)"; c.fillStyle = "#12202b"; c.fillRect(26, 24, 76, 80);
    const m = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: new CanvasTexture(k), transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false })); m.scale.set((W * 128) / 74, (L * 128) / 74, 1); m.position.set(W / 2 + 0.25, L / 2 + 0.25, -0.2); m.renderOrder = -1; z.add(m); var sombraBase = m;
  }

  // Sol y sombras
  const sol = new DirectionalLight("#ffd9a8", 5.6); escena.add(sol, sol.target);
  let hora = 0, horaMeta = 0, dentro = 0, dentroMeta = 0;
  const NOCHE = new Color("#8fb0ff"), TARDE = new Color("#ff9a5c"), DIA = new Color("#ffd9a8"), rumbo = new Vector3();
  const ponSol = () => {
    const tarde = Math.min(1, hora), noche = Math.max(0, hora - 1), a = 0.62 - tarde * 0.3 + noche * 0.35;
    sol.position.set(-12 * Math.cos(a), 12 * Math.sin(a), -2.4 + tarde * 5 - noche * 3); sol.target.position.set(0, -0.9, 0);
    sol.color.copy(DIA).lerp(TARDE, tarde).lerp(NOCHE, noche); sol.intensity = 5.6 * (1 - noche * 0.88);
    const aqui = adentro.visible; escena.environmentIntensity = 0.55 * (1 - noche * 0.62) * (aqui ? 2.1 : 1); techo.material.emissiveIntensity = 0.42 * (1 - 0.35 * tarde - 0.55 * noche); cara.material.envMapIntensity = aqui ? 1.5 : 0.5; for (const m of Object.values(mats)) m.lightMapIntensity = m.userData.luz * (1 - noche * 0.72);
    foco.color.set("#8b867c").lerp(new Color("#fff3d6"), noche); for (const f of focos) f.intensity = 9 * noche; lamparas.visible = noche > 0.02 || dentro > 0.5;
    vista.material.color.setRGB(1 - 0.06 * tarde - 0.86 * noche, 1 - 0.28 * tarde - 0.62 * noche, 1 - 0.5 * tarde - 0.3 * noche);
    for (const m of gente) for (const q of [4, 5]) m.material[q].color.setRGB(1 - 0.22 * tarde - 0.05 * noche, 1 - 0.34 * tarde + 0.02 * noche, 1 - 0.42 * tarde - 0.02 * noche);
    ponRayos(noche); r.shadowMap.needsUpdate = true;
  };
  // Rayos de luz que entran por cada ventana: láminas transparentes con polvo en movimiento
  const brillo = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { t: { value: 0 }, fuerza: { value: 1 }, tinte: { value: new Color() } },
    vertexShader: "varying vec2 u; varying vec3 p; void main(){ u = uv; p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 u; varying vec3 p; uniform float t, fuerza; uniform vec3 tinte;
      float h(vec3 q){ return fract(sin(dot(q, vec3(12.9, 78.2, 37.7))) * 43758.5); }
      float n(vec3 q){ vec3 i = floor(q), f = fract(q); f = f*f*(3.0-2.0*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){ float humo = 0.45 + 0.75 * n(p * 1.5 + vec3(t * 0.12, 0.0, -t * 0.07)); float a = smoothstep(0.0, 0.2, u.y) * smoothstep(1.0, 0.8, u.y) * pow(1.0 - u.x, 0.8); gl_FragColor = vec4(tinte, a * humo * fuerza); }` });
  const LAM = 9, gRayos = new BufferGeometry(), pRayos = new Float32Array(VENTANAS.length * LAM * 12), uRayos = [], iRayos = [];
  for (let k = 0; k < VENTANAS.length * LAM; k++) { uRayos.push(0, 0, 0, 1, 1, 1, 1, 0); const o = k * 4; iRayos.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  gRayos.setAttribute("position", new BufferAttribute(pRayos, 3)); gRayos.setAttribute("uv", new Float32BufferAttribute(uRayos, 2)); gRayos.setIndex(iRayos);
  const rayos = new Mesh(gRayos, brillo); rayos.frustumCulled = false; rayos.renderOrder = 3; z.add(rayos);
  function ponRayos(noche) {
    rumbo.copy(sol.target.position).sub(sol.position).normalize(); const dx = rumbo.x, dy = -rumbo.z, dh = rumbo.y; let o = 0;
    VENTANAS.forEach(([a, b]) => { for (let k = 0; k < LAM; k++) { const y = a + ((k + 0.5) / LAM) * (b - a); for (const [h, fin] of [[1.05, 0], [2.6, 0], [2.6, 1], [1.05, 1]]) { const q = fin ? Math.min(-h / dh, 6.6 / dx) : 0; pRayos[o++] = dx * q; pRayos[o++] = y + dy * q; pRayos[o++] = h + dh * q; } } });
    gRayos.attributes.position.needsUpdate = true; brillo.uniforms.tinte.value.copy(sol.color); brillo.uniforms.fuerza.value = 0.085 * (1 - noche * 0.75);
  }
  sol.castShadow = true; Object.assign(sol.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: 2, far: 26 }); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.012; sol.shadow.radius = 2.2;
  sol.shadow.mapSize.set(2048, 2048);
  for (const m of [piso, frente, cara]) m.receiveShadow = true;
  z.children.forEach((m) => { if (m.material === mats.left) m.receiveShadow = true; });
  ponSol();

  // Sonido: puntos que salen del profe y rebotan
  const N = 420, dir = Array.from({ length: N }, () => new Vector3().randomDirection()), pos = new Float32Array(N * 3);
  const pg = new BufferGeometry(); pg.setAttribute("position", new BufferAttribute(pos, 3));
  const bolita = (() => { const k = document.createElement("canvas"); k.width = k.height = 64; const c = k.getContext("2d"), q = c.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, "#fff"); q.addColorStop(0.35, "#ffffffd0"); q.addColorStop(1, "#fff0"); c.fillStyle = q; c.fillRect(0, 0, 64, 64); return new CanvasTexture(k); })();
  // Polvo que flota dentro de los rayos de sol
  const P = 150, pp = new Float32Array(P * 3), semillas = Array.from({ length: P }, () => [Math.random(), Math.random(), Math.random(), Math.random() * 6.28]), gp = new BufferGeometry(); gp.setAttribute("position", new BufferAttribute(pp, 3));
  const polvo = new Points(gp, new PointsMaterial({ map: bolita, color: "#ffe9c4", size: 0.035, transparent: true, opacity: 0.75, depthWrite: false, blending: AdditiveBlending })); polvo.frustumCulled = false; z.add(polvo);
  const ponPolvo = (t) => { for (let i = 0; i < P; i++) { const [a, b, c, f] = semillas[i], v = VENTANAS[i % 3], h = 1.05 + 1.55 * b, q = ((a + t * 0.008) % 1) * Math.min(-h / rumbo.y, 6.6 / rumbo.x); pp[i * 3] = rumbo.x * q + 0.05 * Math.sin(t * 0.5 + f); pp[i * 3 + 1] = v[0] + c * (v[1] - v[0]) - rumbo.z * q + 0.06 * Math.sin(t * 0.37 + f * 2); pp[i * 3 + 2] = h + rumbo.y * q + 0.07 * Math.sin(t * 0.6 + f); } gp.attributes.position.needsUpdate = true; };
  // Frente de onda: la primera esfera de sonido que sale del aplauso
  r.localClippingEnabled = true;
  const caja6 = [new Plane(new Vector3(1, 0, 0), W / 2), new Plane(new Vector3(-1, 0, 0), W / 2), new Plane(new Vector3(0, 1, 0), 0.9), new Plane(new Vector3(0, -1, 0), H - 0.9), new Plane(new Vector3(0, 0, 1), L / 2), new Plane(new Vector3(0, 0, -1), L / 2)];
  const onda = new Mesh(new SphereGeometry(1, 48, 32), new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, clipping: true, clippingPlanes: caja6, uniforms: { a: { value: 0 } },
    vertexShader: "#include <clipping_planes_pars_vertex>\nvarying float f; void main(){ vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); f = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(mvPosition.xyz))); gl_Position = projectionMatrix * mvPosition;\n#include <clipping_planes_vertex>\n}",
    fragmentShader: "#include <clipping_planes_pars_fragment>\nvarying float f; uniform float a; void main(){\n#include <clipping_planes_fragment>\n gl_FragColor = vec4(vec3(1.0, 0.8, 0.58), a * (0.12 + 0.88 * pow(f, 2.5))); }" })); onda.visible = false; onda.position.set(3.5, 0.8, 1.5); z.add(onda);
  const puntos = new Points(pg, new PointsMaterial({ map: bolita, color: "#fff0dc", size: 0.17, transparent: true, opacity: 0, depthWrite: false })); puntos.frustumCulled = false; z.add(puntos);
  const rebote = (v, T) => { const m = ((v % (2 * T)) + 2 * T) % (2 * T); return m > T ? 2 * T - m : m; };
  const anillo = new Mesh(new RingGeometry(0.92, 1, 64), new MeshBasicMaterial({ color: "#ffe3c9", transparent: true, opacity: 0, depthWrite: false, side: DoubleSide })); anillo.position.z = 0.02; z.add(anillo);

  // Cámara: gira con el dedo, siempre dentro del lado abierto de la maqueta
  let giro = 0.72, giroMeta = 0.72, alto = 0.62, altoMeta = 0.62;
  const encuadra = () => {
    const w = lienzo.clientWidth, h = lienzo.clientHeight; if (!w || !h) return;
    r.setSize(w, h, false); camara.aspect = w / h; camara.updateProjectionMatrix(); sucio = true;
  };
  // Desde adentro: la vista de quien está sentado en una banca
  const ojo = new Vector3(3.5, 0.3, 0), ojoMeta = new Vector3(3.5, 0.3, 0), va = new Vector3(), ve = new Vector3(); let asiento = null, cabeza = 0, cabezaMeta = 0, menton = -0.05, mentonMeta = -0.05;
  const suave = (t) => t * t * (3 - 2 * t);
  const mira = () => {
    const dist = 16.8 * Math.max(1, 1.18 / camara.aspect) + (camara.aspect < 1 ? 1 : 0), k = suave(dentro);
    camara.position.set(dist * Math.cos(alto) * Math.sin(giro), dist * Math.sin(alto), -dist * Math.cos(alto) * Math.cos(giro)); ve.set(0, -0.15, 0);
    if (k > 0) { camara.position.lerp(ojo, k); va.set(ojo.x + Math.sin(cabeza) * Math.cos(menton) * 4, ojo.y + Math.sin(menton) * 4, ojo.z + Math.cos(cabeza) * Math.cos(menton) * 4); ve.lerp(va, k); }
    const f = 32 + (camara.aspect < 0.9 ? 44 : 30) * k; if (Math.abs(f - camara.fov) > 0.01) { camara.fov = f; camara.updateProjectionMatrix(); }
    camara.lookAt(ve);
  };
  // Qué se enciende y se apaga al cruzar los muros
  const cruzar = () => { const si = dentro > 0.62; if (si === adentro.visible) return; adentro.visible = si; techo.castShadow = si; sombraBase.visible = !si; lamparas.visible = si || hora > 1.02; for (const g of bloques.tile) for (const m of g.children) m.position.z = si ? H - 0.03 : H + 0.1; ponSol(); };

  // Calidad: baja sola si el aparato va lento
  let calidad = Math.min(2, devicePixelRatio || 1), sucio = true, visible = false, antes = 0, lentos = 0, cuadros = 0;
  r.setPixelRatio(calidad);
  const vigila = (dt) => {
    cuadros++; if (dt > (reposo ? 0.055 : 0.034)) lentos++;
    if (cuadros < 45) return;
    if (lentos > 22 && calidad > 0.75) { calidad = Math.max(0.75, calidad * 0.75); r.setPixelRatio(calidad); if (calidad < 1.2) { sol.shadow.mapSize.set(1024, 1024); sol.shadow.map?.dispose(); sol.shadow.map = null; r.shadowMap.needsUpdate = true; } if (calidad < 1) rayos.visible = false; encuadra(); }
    cuadros = lentos = 0;
  };

  const activas = []; // cada una recibe el tiempo y devuelve false al terminar
  const anima = (f) => { activas.push({ f, t: 0 }); pide(); };
  let pedido = 0;
  const pide = () => { if (!pedido && visible && !document.hidden) { antes = 0; pedido = requestAnimationFrame(cuadro); } };
  let reposo = false, turno = 0;
  function cuadro(ahora) {
    pedido = 0;
    if (reposo && antes && turno++ % 2 && Math.abs(dentroMeta - dentro) < 0.001 && !arrastre) { pedido = requestAnimationFrame(cuadro); return; } // en reposo, la mitad de cuadros para cuidar la pila
    const dt = Math.min(0.07, antes ? (ahora - antes) / 1000 : 0.016); if (antes) vigila((ahora - antes) / 1000); antes = ahora;
    reposo = !quieto && !activas.length;
    for (let i = activas.length - 1; i >= 0; i--) { const a = activas[i]; a.t += dt; if (a.f(a.t) === false) activas.splice(i, 1); }
    giro += (giroMeta - giro) * Math.min(1, dt * 7); alto += (altoMeta - alto) * Math.min(1, dt * 7);
    if (Math.abs(horaMeta - hora) > 0.002) { hora += (horaMeta - hora) * Math.min(1, dt * 2.4); ponSol(); }
    if (Math.abs(dentroMeta - dentro) > 0.0005) dentro = quieto ? dentroMeta : limita(dentro + Math.sign(dentroMeta - dentro) * dt / 1.9, 0, 1);
    ojo.lerp(ojoMeta, quieto ? 1 : Math.min(1, dt * 4)); cabeza += (cabezaMeta - cabeza) * Math.min(1, dt * 7); menton += (mentonMeta - menton) * Math.min(1, dt * 7); cruzar();
    const seg = ahora / 1000; ponReloj(); ponPolvo(quieto ? 0 : seg);
    if (!quieto) { brillo.uniforms.t.value = seg; globo.rotation.y = seg * 0.25; planta.rotation.z = 0.012 * Math.sin(seg * 0.9); }
    for (const m of banderas) m.rotation.x = 0.16 * Math.sin(ahora / 620 + m.userData.fase) * (quieto ? 0 : 1);
    mira(); for (const m of gente) {
      const f = m.userData.fase, vivo = quieto ? 0 : 1, alPizarron = dentro > 0.5 && m.userData.asiento >= 0;
      m.visible = !(dentro > 0.55 && m.userData.asiento === asiento);
      const meta = alPizarron ? 0.12 * Math.sin(f) : Math.atan2(camara.position.x - (m.position.x - W / 2), camara.position.z - (m.position.z + L / 2));
      let dif = ((meta - m.rotation.y + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; m.rotation.y += dif * (dentro > 0.01 && dentro < 0.99 ? Math.min(1, dt * 6) : 1);
      m.rotation.z = vivo * 0.035 * Math.sin(seg * 1.3 + f); m.scale.y = m.userData.s * (1 + vivo * 0.012 * Math.sin(seg * 2.1 + f));
    } r.render(escena, camara); sucio = false;
    const sigue = !quieto || activas.length || Math.abs(dentroMeta - dentro) > 0.0005 || ojo.distanceTo(ojoMeta) > 0.002 || Math.abs(cabezaMeta - cabeza) > 0.0008 || Math.abs(mentonMeta - menton) > 0.0008 || Math.abs(giroMeta - giro) > 0.0008 || Math.abs(altoMeta - alto) > 0.0008 || Math.abs(horaMeta - hora) > 0.002;
    if (sigue && visible && !document.hidden) pedido = requestAnimationFrame(cuadro); else antes = 0;
  }

  const limita = (v, a, b) => Math.max(a, Math.min(b, v));
  let arrastre = null;
  lienzo.addEventListener("pointerdown", (ev) => { arrastre = { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY }; });
  addEventListener("pointermove", (ev) => {
    if (!arrastre) return;
    if (dentroMeta) { cabezaMeta = limita(cabezaMeta + (ev.clientX - arrastre.x) * 0.005, -1.7, 1.7); mentonMeta = limita(mentonMeta + (ev.clientY - arrastre.y) * 0.003, -0.55, 0.5); }
    else { giroMeta = limita(giroMeta + (ev.clientX - arrastre.x) * 0.006, 0.08, 1.45); altoMeta = limita(altoMeta + (ev.clientY - arrastre.y) * 0.003, 0.3, 1.1); }
    arrastre.x = ev.clientX; arrastre.y = ev.clientY; pide();
  });
  addEventListener("pointercancel", () => { arrastre = null; });
  const rayo = new Raycaster(), punto = new Vector2();
  let mesaTocada = 12;
  addEventListener("pointerup", (ev) => {
    const a = arrastre; arrastre = null;
    if (!a || Math.hypot(ev.clientX - a.x0, ev.clientY - a.y0) > 8) return;
    const c = lienzo.getBoundingClientRect();
    punto.set(((ev.clientX - c.left) / c.width) * 2 - 1, 1 - ((ev.clientY - c.top) / c.height) * 2);
    rayo.setFromCamera(punto, camara);
    const v = rayo.intersectObjects(tocables.filter((m) => m.parent !== panel || panel.visible), false)[0];
    if (!v) return;
    if (v.object === mesas) mesaTocada = v.instanceId;
    alTocar(v.object.userData.objeto, v.object === mesas ? v.instanceId : null);
  });

  const brilla = (materiales) => anima((s) => { const k = Math.max(0, Math.sin(Math.min(1, s / 0.9) * Math.PI)) * 0.35; for (const m of materiales) { m.emissive ??= new Color(); m.emissive.set("#ff9d6b"); m.emissiveIntensity = k; } return s < 0.9; });
  const materialesDe = (objeto) => [...new Set(tocables.filter((m) => m.userData.objeto === objeto).flatMap((m) => m.material))].filter((m) => m.emissive);

  const salta = (m, fuerza = 0.4, espera = 0) => anima((s) => { const t = limita((s - espera) / 0.8, 0, 1); m.position.y = m.userData.y0 + (quieto ? 0 : Math.abs(Math.sin(t * Math.PI * 2)) * fuerza * (1 - t)); r.shadowMap.needsUpdate = true; return t < 1; });
  const festejar = () => { if (!quieto) for (let v = 0; v < 3; v++) gente.forEach((m, i) => setTimeout(() => salta(m, 0.45), v * 850 + i * 90)); };
  // Sentarse en una banca y volver a salir
  function sentar(i) { asiento = i; const l = lugar[i]; ojoMeta.set(l.x - W / 2, 1.2 - 0.9, -l.y - 0.02 + L / 2); if (dentro < 0.05) ojo.copy(ojoMeta); cabezaMeta = limita(Math.atan2(3.5 - l.x, l.y + 0.2), -0.6, 0.6); mentonMeta = camara.aspect < 0.9 ? 0.02 : -0.02; dentroMeta = 1; pide(); }
  function salir() { dentroMeta = 0; pide(); }
  // Llegada: los muebles caen en su lugar la primera vez que se ve la maqueta
  let llego = quieto;
  function llegar() {
    if (llego) return; llego = true;
    anima((s) => {
      let listo = true;
      lugar.forEach((l, i) => { const t = limita((s - i * 0.045) / 0.62, 0, 1), q = 1 - t; l.salto = t < 1 ? 2.6 * q * q * Math.abs(Math.cos(t * 7.85)) : 0; colocar(i); if (t < 1) listo = false; }); mesas.instanceMatrix.needsUpdate = true;
      gente.forEach((m, i) => { const t = limita((s - 0.95 - i * 0.1) / 0.45, 0, 1), k = t === 1 ? 1 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2; m.scale.x = m.scale.z = m.userData.s * Math.max(0.001, k); if (t < 1) listo = false; });
      cosas.forEach((g, i) => { const t = limita((s - 0.8 - i * 0.05) / 0.4, 0, 1); g.scale.setScalar(Math.max(0.001, 1 - (1 - t) ** 3)); if (t < 1) listo = false; });
      r.shadowMap.needsUpdate = true; return !listo;
    });
  }

  function reaccionar(objeto, { paneles, eco }) {
    if (objeto.startsWith("g:")) { const m = gente.find((q) => q.userData.objeto === objeto); anima((s) => { const t = Math.min(1, s / 0.8); m.position.y = m.userData.y0 + (quieto ? 0 : Math.abs(Math.sin(t * Math.PI * 2)) * 0.4 * (1 - t)); r.shadowMap.needsUpdate = true; return t < 1; }); }
    if (objeto === "aplauso") {
      const lento = 12;
      anima((s) => {
        const t = s < 1.3 ? 0.026 * (s / 1.3) ** 1.25 : 0.026 + (s - 1.3) / lento, queda = Math.max(0, 1 - Math.max(0, s - 1.1) / (eco * 1.6)), radio = 343 * t; // al principio casi se detiene, para ver salir la onda
        onda.visible = radio < 9; onda.scale.setScalar(Math.max(0.01, radio)); onda.material.uniforms.a.value = 0.5 * Math.max(0, 1 - radio / 9);
        for (let i = 0; i < N; i++) { const q = 343 * t; pos[i * 3] = rebote(3.5 + dir[i].x * q, W); pos[i * 3 + 1] = rebote(0.8 + dir[i].y * q, L); pos[i * 3 + 2] = rebote(1.5 + dir[i].z * q, H); }
        pg.attributes.position.needsUpdate = true; puntos.material.opacity = 0.35 + 0.65 * queda; puntos.material.color.setRGB(1, 0.62 + 0.32 * queda, 0.4 + 0.46 * queda); pg.setDrawRange(0, Math.ceil(N * queda));
        if (queda <= 0) puntos.material.opacity = 0;
        return queda > 0;
      });
      if (!quieto) gente.forEach((m) => { const d = Math.hypot(m.position.x - 3.5, m.position.z + 0.8) / 7; salta(m, 0.16, d); });
    }
    if (objeto === "muro") {
      if (quieto) { panel.visible = paneles; r.shadowMap.needsUpdate = true; pide(); return; }
      if (paneles) panel.visible = true;
      anima((s) => {
        let listo = true;
        for (const m of panel.children) { const k = limita((s - m.userData.i * 0.045) / 0.4, 0, 1), u = paneles ? 1 - (1 - k) ** 3 : 1 - k * k; m.scale.setScalar(Math.max(0.001, u)); if (k < 1) listo = false; }
        r.shadowMap.needsUpdate = true;
        if (listo && !paneles) panel.visible = false;
        return !listo;
      });
    }
    if (objeto === "ventana") { horaMeta = (Math.round(horaMeta) + 1) % 3; alCambiarHora(horaMeta); if (quieto) hora = horaMeta, ponSol(); pide(); }
    if (objeto === "piso") anima((s) => { const k = s / 1.4; anillo.position.set(3.5, 4, 0.02); anillo.scale.setScalar(0.3 + k * 4.4); anillo.material.opacity = Math.max(0, 1 - k); return k < 1; });
    if (objeto === "pizarron") brilla([cara.material]);
    if (objeto === "mesabanco") { const i = mesaTocada; anima((s) => { const k = Math.min(1, s / 0.75); lugar[i].salto = quieto ? 0 : Math.abs(Math.sin(k * Math.PI * 2)) * 0.32 * (1 - k); colocar(i); mesas.instanceMatrix.needsUpdate = true; r.shadowMap.needsUpdate = true; return k < 1; }); }
    if (objeto === "escritorio") { const y0 = 0; anima((s) => { const k = Math.min(1, s / 1.6); escritorio.position.z = quieto ? y0 : -Math.sin(k * Math.PI) * 0.35; r.shadowMap.needsUpdate = true; return k < 1; }); brilla(materialesDe("escritorio")); }
  }

  new ResizeObserver(() => { encuadra(); if (visible) pide(); }).observe(lienzo);
  new IntersectionObserver(([v]) => { visible = v.isIntersecting; if (visible) { pide(); if (v.intersectionRatio > 0.3) llegar(); } }, { threshold: [0, 0.35] }).observe(lienzo);
  document.addEventListener("visibilitychange", pide);
  lienzo.addEventListener("webglcontextlost", (ev) => { ev.preventDefault(); lienzo.parentElement.classList.remove("lista"); });
  encuadra(); cuadro(performance.now()); void sucio;
  return { reaccionar, poner, sentar, salir, festejar, girar: (v) => { giroMeta = v; pide(); }, voltear: (d) => { cabezaMeta = limita(cabezaMeta - d, -1.7, 1.7); pide(); } };
}
