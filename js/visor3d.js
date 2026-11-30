// Visor 3D de dressy: un maniquí de 1,91 m vestido con prendas generadas a partir de prendas.json.
// Las prendas se construyen con geometría simple (sin modelos externos), así cualquier prenda nueva se ve en 3D.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FORMAS } from './outfit.js';

// Contorno del tronco del maniquí: [radio, altura] en metros. Se ensancha en X y se aplana en Z.
const TRONCO = [[0.15, 0.86], [0.16, 0.98], [0.145, 1.12], [0.155, 1.28], [0.17, 1.42], [0.15, 1.52], [0.07, 1.6]];
const ESCALA = new THREE.Vector3(1.35, 1, 0.78);
const HOMBRO = { x: 0.215, y: 1.49 };
const BRAZO = 0.2; // inclinación de brazos y piernas (pose en A), en radianes
const PIERNA = 0.06;
const CADERA = { x: 0.095, y: 0.98 };
const PIEL = '#b9bbb6';

function radioEn(y) {
  for (let i = 1; i < TRONCO.length; i++) {
    const [r0, y0] = TRONCO[i - 1];
    const [r1, y1] = TRONCO[i];
    if (y <= y1) return r0 + (r1 - r0) * Math.max(0, (y - y0) / (y1 - y0));
  }
  return TRONCO.at(-1)[0];
}

const material = (color, rugosidad = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rugosidad, side: THREE.DoubleSide });
const detalle = (color, f = 0.72) => material(new THREE.Color(color).multiplyScalar(f));
const malla = (geometria, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geometria, mat); m.position.set(x, y, z); return m; };

/** Tronco de una prenda: contorno del cuerpo + grosor entre `bajo` y `alto`. `hueco`: abertura delantera (radianes). */
function tronco({ grosor, bajo, alto = 1.6, hueco = 0, recto = 0, bultos = 0 }, mat) {
  const pasos = Math.round((alto - bajo) / 0.02);
  const puntos = Array.from({ length: pasos + 1 }, (_, i) => {
    const y = bajo + ((alto - bajo) * i) / pasos;
    // `recto` hace que la prenda caiga recta desde el pecho (corte boxy); `bultos` simula el acolchado.
    const r = Math.max(radioEn(y), y < 1.45 ? recto : 0) + grosor + bultos * Math.abs(Math.sin(((y - bajo) * Math.PI) / 0.1));
    return new THREE.Vector2(r, y);
  });
  const m = malla(new THREE.LatheGeometry(puntos, 40, hueco / 2, Math.PI * 2 - hueco), mat);
  m.scale.copy(ESCALA);
  return m;
}

/** Tubo que sale del hombro (lado 1 derecha, -1 izquierda) siguiendo el brazo, desde `desde` hasta `desde + largo`. */
function manga(lado, { largo, arriba, abajo, desde = 0, bultos = 0 }, mat) {
  const metido = desde ? 0 : 0.05; // la manga arranca dentro del hombro para que no quede un hueco
  const puntos = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    const r = arriba + (abajo - arriba) * t + bultos * Math.abs(Math.sin((t * largo * Math.PI) / 0.1));
    return new THREE.Vector2(r, metido - desde - (largo + metido) * t);
  });
  const m = malla(new THREE.LatheGeometry(puntos, 20), mat, HOMBRO.x * lado, HOMBRO.y);
  m.rotation.z = BRAZO * lado;
  return m;
}

/** Pernera o pierna desde la cadera, con radio por altura `radio(t)` (t: 0 arriba, 1 abajo). */
function pierna(lado, largo, radio, mat) {
  const puntos = Array.from({ length: 21 }, (_, i) => new THREE.Vector2(radio(i / 20), -largo * (i / 20)));
  const m = malla(new THREE.LatheGeometry(puntos, 24), mat, CADERA.x * lado, CADERA.y);
  m.rotation.z = PIERNA * lado;
  m.scale.z = 0.82; // perneras algo aplanadas: así no asoman por delante de camisetas y sudaderas
  return m;
}

function capucha(mat, radio = 0.11, grueso = 0.05) {
  const g = new THREE.TorusGeometry(radio, grueso, 12, 28, Math.PI * 1.3);
  g.rotateZ(Math.PI * 0.85); // centra el arco en la espalda
  g.rotateX(Math.PI / 2);
  g.scale(1.3, 1, 1);
  return malla(g, mat, 0, 1.585, -0.02);
}

function cuello(mat, grueso = 0.016) {
  const g = new THREE.TorusGeometry(0.075, grueso, 8, 28);
  g.rotateX(Math.PI / 2);
  g.scale(1.3, 1, 0.95);
  return malla(g, mat, 0, 1.6, 0);
}

const ambosLados = (crear) => [crear(1), crear(-1)];

// --- Prendas por tipo ---------------------------------------------------------------

function chaqueta(p) {
  const forma = p.forma ?? 'cazadora';
  const mat = material(p.color, { cazadora: 0.42, cortavientos: 0.5 }[forma] ?? 0.85);
  const rib = detalle(p.color);
  const g = new THREE.Group();
  const cfg = {
    cazadora: { tronco: { grosor: 0.035, bajo: 0.92 }, manga: { arriba: 0.085, abajo: 0.066 } },
    plumifero: { tronco: { grosor: 0.06, bajo: 0.9, bultos: 0.012 }, manga: { arriba: 0.1, abajo: 0.08, bultos: 0.01 } },
    bomber: { tronco: { grosor: 0.035, bajo: 0.98 }, manga: { arriba: 0.085, abajo: 0.068 } },
    cortavientos: { tronco: { grosor: 0.042, bajo: 0.88 }, manga: { arriba: 0.09, abajo: 0.07 } },
  }[forma];
  g.add(tronco({ ...cfg.tronco, hueco: 0.65, recto: 0.175 }, mat));
  g.add(...ambosLados((l) => manga(l, { largo: 0.6, ...cfg.manga }, mat)));
  if (forma === 'bomber') {
    g.add(tronco({ grosor: 0.03, bajo: 0.93, alto: 0.99, hueco: 0.65, recto: 0.175 }, rib));
    g.add(...ambosLados((l) => manga(l, { desde: 0.6, largo: 0.06, arriba: 0.062, abajo: 0.062 }, rib)));
  }
  if (forma === 'plumifero' || forma === 'cortavientos') g.add(capucha(mat, 0.12, 0.06));
  else g.add(cuello(rib, 0.024));
  // color2: paneles de los hombros (p. ej. cazadoras combinadas).
  if (p.color2) g.add(tronco({ ...cfg.tronco, grosor: cfg.tronco.grosor + 0.004, bajo: 1.36, alto: 1.56, hueco: 0.65, recto: 0.175, bultos: 0 }, material(p.color2, 0.5)));
  return g;
}

function sudadera(p) {
  const forma = p.forma ?? 'capucha';
  const mat = material(p.color, 0.95);
  const rib = detalle(p.color, 0.85);
  const g = new THREE.Group();
  const hueco = forma === 'cremallera' ? 0.14 : 0;
  g.add(tronco({ grosor: 0.022, bajo: 0.94, hueco, recto: 0.165 }, mat));
  g.add(tronco({ grosor: 0.026, bajo: 0.9, alto: 0.95, hueco, recto: 0.165 }, rib));
  g.add(...ambosLados((l) => manga(l, { largo: 0.56, arriba: 0.075, abajo: 0.06 }, mat)));
  g.add(...ambosLados((l) => manga(l, { desde: 0.56, largo: 0.06, arriba: 0.055, abajo: 0.055 }, rib)));
  g.add(forma === 'redondo' ? cuello(rib) : capucha(mat));
  return g;
}

function camiseta(p) {
  const larga = p.forma === 'larga';
  const mat = material(p.color, 0.95);
  const g = new THREE.Group();
  g.add(tronco({ grosor: 0.012, bajo: 0.9, recto: 0.17 }, mat));
  g.add(...ambosLados((l) => manga(l, larga ? { largo: 0.62, arriba: 0.06, abajo: 0.05 } : { largo: 0.22, arriba: 0.075, abajo: 0.072 }, mat)));
  g.add(cuello(detalle(p.color, 0.9), 0.01));
  return g;
}

function pantalon(p) {
  const forma = p.forma ?? 'baggy';
  const mat = material(p.color, 0.92);
  const g = new THREE.Group();
  const ancho = { baggy: 0.115, superbaggy: 0.135, cargo: 0.125, jogger: 0.12 }[forma];
  const largo = forma === 'jogger' ? 0.86 : 0.94;
  // Radio por altura: las baggy caen rectas y se arrugan abajo; el jogger se estrecha en el tobillo.
  const radio = forma === 'jogger'
    ? (t) => (t < 0.85 ? ancho - 0.02 * t : 0.06)
    : (t) => ancho * (forma === 'baggy' ? 1 - 0.1 * t : 1) + (t > 0.82 ? 0.007 * Math.abs(Math.sin(t * 60)) : 0);
  g.add(tronco({ grosor: 0.014, bajo: 0.84, alto: 1.02 }, mat));
  g.add(tronco({ grosor: 0.018, bajo: 0.985, alto: 1.025 }, detalle(p.color, 0.8)));
  g.add(...ambosLados((l) => pierna(l, largo, radio, mat)));
  if (forma === 'cargo') {
    g.add(...ambosLados((l) => {
      const bolsillo = malla(new RoundedBoxGeometry(0.035, 0.17, 0.13, 2, 0.01), detalle(p.color, 0.9), l * (CADERA.x + Math.sin(PIERNA) * 0.46 + ancho + 0.012), 0.52, 0);
      bolsillo.rotation.z = PIERNA * l;
      return bolsillo;
    }));
  }
  return g;
}

function zapatillas(p) {
  const chunky = p.forma === 'chunky';
  const alto = chunky ? 0.055 : 0.032;
  const suela = material(chunky ? p.color2 ?? p.color : '#f1f1ee', 0.7);
  const empeine = material(p.color, 0.6);
  return new THREE.Group().add(...ambosLados((l) => {
    const pie = new THREE.Group();
    pie.add(malla(new RoundedBoxGeometry(0.115, alto, 0.3, 3, 0.012), suela, 0, alto / 2, 0.04));
    const arriba = malla(new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), empeine, 0, alto, 0.035);
    arriba.scale.set(0.058, 0.075, 0.148);
    pie.add(arriba);
    if (p.color2 && !chunky) {
      const franja = malla(new RoundedBoxGeometry(0.006, 0.026, 0.13, 1, 0.003), material(p.color2, 0.6), l * 0.057, alto + 0.025, 0.03);
      franja.rotation.x = -0.25;
      pie.add(franja);
    }
    pie.position.x = l * (CADERA.x + Math.sin(PIERNA) * 0.94);
    return pie;
  }));
}

const PRENDAS = { chaqueta, sudadera, camiseta, pantalon, zapatillas };

/** Modelo 3D de una prenda suelta. */
export function prenda3D(p) {
  return PRENDAS[p.tipo]({ ...p, forma: p.forma in FORMAS[p.tipo] ? p.forma : undefined });
}

function maniqui() {
  const piel = material(PIEL, 0.9);
  const g = new THREE.Group();
  g.add(tronco({ grosor: 0, bajo: 0.86 }, piel));
  g.add(malla(new THREE.CylinderGeometry(0.048, 0.055, 0.12), piel, 0, 1.62, 0));
  const cabeza = malla(new THREE.SphereGeometry(0.1, 32, 24), piel, 0, 1.76, 0.01);
  cabeza.scale.set(0.9, 1.12, 1);
  g.add(cabeza);
  g.add(...ambosLados((l) => manga(l, { largo: 0.62, arriba: 0.045, abajo: 0.035 }, piel)));
  g.add(...ambosLados((l) => malla(new THREE.SphereGeometry(0.042, 16, 12), piel, (HOMBRO.x + Math.sin(BRAZO) * 0.66) * l, HOMBRO.y - Math.cos(BRAZO) * 0.66)));
  g.add(...ambosLados((l) => pierna(l, 0.92, (t) => 0.065 - 0.02 * t, piel)));
  return g;
}

/** Outfit montado sobre el maniquí. */
export function outfit3D(o) {
  return new THREE.Group().add(maniqui(), ...[o.pantalon, o.zapatillas, o.arriba, o.chaqueta].filter(Boolean).map(prenda3D));
}

// --- Escena -------------------------------------------------------------------------

function luces(escena) {
  escena.add(new THREE.HemisphereLight(0xffffff, 0x7d807a, 1.7));
  const sol = new THREE.DirectionalLight(0xffffff, 2.2);
  sol.position.set(1.5, 3, 2.5);
  escena.add(sol);
  const contra = new THREE.DirectionalLight(0xffffff, 0.8);
  contra.position.set(-2, 2, -2);
  escena.add(contra);
}

function sombra() {
  const lienzo = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
  const ctx = lienzo.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0,0,0,0.35)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const m = malla(new THREE.PlaneGeometry(0.9, 0.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(lienzo), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

function liberar(obj) {
  obj.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
}

/** Coloca la cámara para que el objeto quepa entero; `giro` lo mira de tres cuartos. */
function encuadrar(obj, camara, giro = 0) {
  const caja = new THREE.Box3().setFromObject(obj);
  const centro = caja.getCenter(new THREE.Vector3());
  const tam = caja.getSize(new THREE.Vector3());
  const tan = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
  const dist = (Math.max(tam.y, tam.x / camara.aspect) / 2 / tan) * 1.12 + tam.z / 2;
  camara.position.set(centro.x + Math.sin(giro) * dist, centro.y + tam.y * 0.04, centro.z + Math.cos(giro) * dist);
  camara.lookAt(centro);
  return centro;
}

export function crearVisor(lienzo) {
  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const escena = new THREE.Scene();
  luces(escena);
  const suelo = sombra();
  const camara = new THREE.PerspectiveCamera(26, 1, 0.05, 30);
  const controles = new OrbitControls(camara, lienzo);
  Object.assign(controles, { enablePan: false, enableDamping: true, minDistance: 0.6, maxDistance: 9, maxPolarAngle: Math.PI * 0.62 });
  controles.autoRotate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  controles.autoRotateSpeed = 1.1;
  controles.addEventListener('start', () => { controles.autoRotate = false; });

  let actual = null;
  function mostrar(obj, conSuelo) {
    if (actual) { escena.remove(actual); liberar(actual); }
    actual = obj;
    escena.add(obj);
    suelo.visible = conSuelo;
    controles.target.copy(encuadrar(obj, camara));
    controles.update();
  }
  escena.add(suelo);

  new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = lienzo;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camara.aspect = w / h;
    camara.updateProjectionMatrix();
    if (actual) controles.target.copy(encuadrar(actual, camara));
  }).observe(lienzo);

  renderer.setAnimationLoop(() => { controles.update(); renderer.render(escena, camara); });

  // Miniaturas: un segundo renderer pequeño que pinta cada prenda una vez y guarda la imagen.
  let mini = null;
  const cache = new Map();
  function miniatura(p) {
    const clave = JSON.stringify([p.tipo, p.forma, p.color, p.color2]);
    if (cache.has(clave)) return cache.get(clave);
    if (!mini) {
      const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      r.setSize(112, 112);
      const e = new THREE.Scene();
      luces(e);
      mini = { r, e, c: new THREE.PerspectiveCamera(26, 1, 0.05, 30) };
    }
    const obj = prenda3D(p);
    mini.e.add(obj);
    encuadrar(obj, mini.c, 0.55);
    mini.r.render(mini.e, mini.c);
    const url = mini.r.domElement.toDataURL('image/png');
    mini.e.remove(obj);
    liberar(obj);
    cache.set(clave, url);
    return url;
  }

  return {
    outfit: (o) => mostrar(outfit3D(o), true),
    prenda: (p) => mostrar(prenda3D(p), false),
    miniatura,
  };
}
