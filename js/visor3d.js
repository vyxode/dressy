// Visor 3D de dressy: prendas simuladas en Blender (modelos/*.glb), mostradas sin cuerpo (maniquí invisible).
// Cada modelo trae dos materiales en blanco, "tela" y "detalle", que aquí se tiñen con los colores de la prenda.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { FORMAS } from './outfit.js';

const cargador = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const modelos = new Map(); // url -> Promise<escena glTF>, cada modelo se descarga una sola vez
const cargar = (url) => {
  if (!modelos.has(url)) modelos.set(url, cargador.loadAsync(url).then((g) => g.scene));
  return modelos.get(url);
};
const forma = (p) => (p.forma in FORMAS[p.tipo] ? p.forma : Object.keys(FORMAS[p.tipo])[0]);

/** Prenda suelta, teñida con su color (y color2 o un tono más oscuro en los detalles). */
async function prenda3D(p) {
  const obj = (await cargar(`modelos/${p.tipo}-${forma(p)}.glb`)).clone(true);
  const tela = new THREE.Color(p.color);
  const detalle = p.color2 ? new THREE.Color(p.color2) : tela.clone().multiplyScalar(0.72);
  obj.traverse((m) => {
    if (!m.isMesh) return;
    m.castShadow = true;
    // material propio de cada prenda (la geometría se comparte), con brillo de fibra (sheen) en tejidos mates
    const { name, map, normalMap, normalScale, roughness, roughnessMap, metalness } = m.material;
    const color = name.startsWith('detalle') ? detalle : tela;
    m.material = new THREE.MeshPhysicalMaterial({
      name, map, normalMap, normalScale, roughness, roughnessMap, metalness, color,
      sheen: roughness > 0.7 ? 0.35 : 0, sheenRoughness: 0.8, sheenColor: color, // poco: más aclara los colores oscuros
    });
  });
  return obj;
}

// Todas las prendas se modelaron sobre el mismo cuerpo de 1,91 m, así que encajan entre sí sin mostrarlo.
async function outfit3D(o) {
  const ropa = await Promise.all([o.pantalon, o.zapatillas, o.arriba, o.chaqueta].filter(Boolean).map(prenda3D));
  if (o.chaqueta) ropa[2].scale.set(0.95, 1, 0.95); // la capa de dentro, algo más estrecha: así no asoma a través de la chaqueta
  return new THREE.Group().add(...ropa);
}

function escenaBase(renderer) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const escena = new THREE.Scene();
  escena.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  escena.environmentIntensity = 0.7;
  const sol = new THREE.DirectionalLight(0xffffff, 2.2);
  sol.position.set(1.2, 3, 2);
  escena.add(sol);
  return { escena, sol };
}

function liberar(obj) {
  obj.traverse((m) => { if (m.isMesh) m.material.dispose(); });
}

/** Coloca la cámara para que el objeto quepa entero; `giro` lo mira de tres cuartos. */
function encuadrar(obj, camara, giro = 0) {
  const caja = new THREE.Box3().setFromObject(obj);
  const centro = caja.getCenter(new THREE.Vector3());
  const tam = caja.getSize(new THREE.Vector3());
  const tan = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
  const dist = (Math.max(tam.y, tam.x / camara.aspect) / 2 / tan) * 1.1 + tam.z / 2;
  camara.position.set(centro.x + Math.sin(giro) * dist, centro.y + tam.y * 0.03, centro.z + Math.cos(giro) * dist);
  camara.lookAt(centro);
  return { centro, caja };
}

export function crearVisor(lienzo) {
  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoftShadowMap ya no existe en three r187
  const { escena, sol } = escenaBase(renderer);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, { left: -1, right: 1, top: 1.2, bottom: -1.2, near: 0.5, far: 8 });
  sol.shadow.radius = 4;
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.22 }));
  suelo.rotation.x = -Math.PI / 2;
  suelo.receiveShadow = true;
  escena.add(suelo);

  const camara = new THREE.PerspectiveCamera(26, 1, 0.05, 30);
  const controles = new OrbitControls(camara, lienzo);
  Object.assign(controles, { enablePan: false, enableDamping: true, minDistance: 0.6, maxDistance: 9, maxPolarAngle: Math.PI * 0.62 });
  controles.autoRotate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  controles.autoRotateSpeed = 1.1;
  controles.addEventListener('start', () => { controles.autoRotate = false; });
  lienzo.style.touchAction = 'pan-y'; // en el móvil, deslizar en vertical baja la página; en horizontal, gira

  let actual = null;
  let peticion = 0;
  async function mostrar(promesa, conSuelo) {
    const yo = ++peticion;
    const obj = await promesa;
    if (yo !== peticion) return liberar(obj); // llegó otra petición mientras se descargaba
    if (actual) { escena.remove(actual); liberar(actual); }
    actual = obj;
    escena.add(obj);
    const { centro, caja } = encuadrar(obj, camara);
    suelo.visible = conSuelo;
    suelo.position.y = caja.min.y;
    controles.target.copy(centro);
    controles.update();
  }

  new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = lienzo;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camara.aspect = w / h;
    camara.updateProjectionMatrix();
    if (actual) controles.target.copy(encuadrar(actual, camara).centro);
  }).observe(lienzo);
  renderer.setAnimationLoop(() => { controles.update(); renderer.render(escena, camara); });

  // Miniaturas: un renderer pequeño aparte; se pintan de una en una porque comparten escena.
  let mini = null;
  let cola = Promise.resolve();
  const cache = new Map();
  function miniatura(p) {
    const clave = JSON.stringify([p.tipo, forma(p), p.color, p.color2]);
    if (!cache.has(clave)) {
      cache.set(clave, (cola = cola.catch(() => {}).then(async () => { // un fallo no frena las siguientes
        if (!mini) {
          const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
          r.setSize(112, 112);
          mini = { r, ...escenaBase(r), c: new THREE.PerspectiveCamera(26, 1, 0.05, 30) };
        }
        const obj = await prenda3D(p);
        mini.escena.add(obj);
        encuadrar(obj, mini.c, 0.5);
        mini.r.render(mini.escena, mini.c);
        mini.escena.remove(obj);
        liberar(obj);
        return mini.r.domElement.toDataURL('image/png');
      })));
    }
    return cache.get(clave);
  }

  return {
    outfit: (o) => mostrar(outfit3D(o), true),
    prenda: (p) => mostrar(prenda3D(p), false),
    miniatura,
  };
}
