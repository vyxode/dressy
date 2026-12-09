// Interfaz de dressy: pinta el outfit del día y gestiona el armario.
import { combinaciones, FORMAS, outfitDelDia } from './outfit.js';

const TIPOS = { chaqueta: 'Chaquetas', sudadera: 'Sudaderas', camiseta: 'Camisetas', pantalon: 'Pantalones', zapatillas: 'Zapatillas' };
const NECESITA = {
  calor: 'una camiseta, un pantalón y unas zapatillas',
  templado: 'una sudadera (o una camiseta y una chaqueta ligera), un pantalón y unas zapatillas',
  frio: 'una sudadera, una chaqueta de abrigo, un pantalón y unas zapatillas',
};

// localStorage puede fallar (navegación privada): la web sigue funcionando, solo que sin guardar.
const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(`dressy.${k}`)) ?? def; } catch { return def; } };
const escribir = (k, v) => { try { localStorage.setItem(`dressy.${k}`, JSON.stringify(v)); } catch { /* sin guardado */ } };

const $ = (s) => document.querySelector(s);
const el = (tag, props, ...hijos) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...hijos.filter((h) => h != null));
  return e;
};

const fecha = new Date().toLocaleDateString('sv'); // AAAA-MM-DD en hora local
let base = []; // prendas.json del repo
let extra = leer('extra', []); // añadidas desde este navegador
let quitadas = leer('quitadas', []); // ids del repo ocultadas desde este navegador
let clima = leer('clima', 'templado');
let vuelta = leer('vuelta', {}); // veces que se ha pulsado "Otro outfit" hoy, por clima
if (vuelta.dia !== fecha) vuelta = { dia: fecha };
let actual = null;
let visor = null; // visor 3D; null si el navegador no tiene WebGL o no carga three.js
const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Armario = repo + añadidas (mismo id: gana la local) - quitadas. */
function prendas() {
  const porId = new Map([...base, ...extra].map((p) => [p.id, p]));
  return [...porId.values()].filter((p) => !quitadas.includes(p.id));
}

const clave = (o) => o && [o.chaqueta?.id, o.arriba.id, o.pantalon.id, o.zapatillas.id].join();

function pintarOutfit() {
  actual = outfitDelDia(prendas(), clima, fecha, vuelta[clima] ?? 0);
  $('.escena').hidden = $('#piezas').hidden = $('#motivo').hidden = $('#otro').hidden = !actual;
  $('#viendo').hidden = true;
  $('#vacio').hidden = !!actual;
  if (!actual) {
    $('#vacio').textContent = `Para este tiempo hace falta ${NECESITA[clima]}. Añádelos en el armario.`;
    return;
  }
  const figura = $('.figura').style;
  for (const parte of ['arriba', 'pantalon', 'zapatillas']) figura.setProperty(`--${parte}`, actual[parte].color);
  figura.setProperty('--chaqueta', (actual.chaqueta ?? actual.arriba).color);
  visor?.outfit(actual);
  const filas = [['Chaqueta', actual.chaqueta], ['Arriba', actual.arriba], ['Pantalón', actual.pantalon], ['Zapatillas', actual.zapatillas]];
  $('#piezas').replaceChildren(...filas.filter(([, p]) => p).map(([etiqueta, p]) =>
    el('div', { className: 'pieza' }, el('dt', { textContent: etiqueta }), el('dd', {}, p.nombre, p.nota ? el('small', { textContent: p.nota }) : null))));
  $('#motivo').textContent = actual.motivos.length ? `Por qué: ${actual.motivos.join('. ')}.` : '';
}

// Las miniaturas 3D se piden cuando la prenda va a verse en pantalla (evita descargar todos los modelos de golpe).
const pendientes = new Map(); // <img> -> prenda
const observador = new IntersectionObserver((entradas) => entradas.forEach(({ isIntersecting, target }) => {
  if (!isIntersecting || !pendientes.has(target)) return;
  visor.miniatura(pendientes.get(target)).then((url) => { target.src = url; }).catch(() => {});
  pendientes.delete(target);
  observador.unobserve(target);
}), { rootMargin: '300px' });

function miniatura(p) {
  const img = el('img', { className: 'mini', alt: '' });
  pendientes.set(img, p);
  observador.observe(img);
  return img;
}

function pintarArmario() {
  observador.disconnect();
  pendientes.clear();
  const todas = prendas();
  const guardadas = base.filter((p) => quitadas.includes(p.id)); // fuera del armario pero se pueden volver a poner
  $('#total').textContent = `${todas.length} prendas${guardadas.length ? `, ${guardadas.length} fuera` : ''}`;
  $('#grupos').replaceChildren(...Object.entries(TIPOS).map(([tipo, titulo]) => {
    const lista = [...todas, ...guardadas].filter((p) => p.tipo === tipo);
    return el('div', { className: 'grupo' }, el('h3', { textContent: `${titulo} (${lista.length})` }),
      el('ul', {}, ...lista.map((p) => {
        const nombre = el('span', { className: 'nombre' }, p.nombre, p.nota ? el('small', { textContent: p.nota }) : null);
        const muestra = el('span', { className: 'muestra' });
        muestra.style.setProperty('--c', p.color);
        const ficha = visor
          ? el('button', { type: 'button', className: 'ver', title: 'Ver en 3D', onclick: () => verPrenda(p) }, miniatura(p), nombre)
          : el('span', { className: 'ver' }, muestra, nombre);
        const fuera = guardadas.includes(p);
        return el('li', { className: fuera ? 'fuera' : '' }, ficha, fuera
          ? el('button', { type: 'button', className: 'quitar', textContent: 'Poner', ariaLabel: `Volver a poner ${p.nombre}`, onclick: () => poner(p) })
          : el('button', { type: 'button', className: 'quitar', textContent: 'Quitar', ariaLabel: `Quitar ${p.nombre}`, onclick: () => quitar(p) }));
      })));
  }));
}

function verPrenda(p) {
  visor.prenda(p);
  $('#viendo span').textContent = p.nombre;
  $('#viendo').hidden = false;
  $('.escena').scrollIntoView({ behavior: sinMovimiento ? 'auto' : 'smooth', block: 'center' });
}

function refrescar() {
  pintarOutfit();
  pintarArmario();
}

function quitar(p) {
  extra = extra.filter((x) => x.id !== p.id);
  if (base.some((b) => b.id === p.id)) quitadas.push(p.id);
  escribir('extra', extra);
  escribir('quitadas', quitadas);
  $('#aviso').textContent = `${p.nombre} quitada del armario.`;
  refrescar();
}

function poner(p) {
  quitadas = quitadas.filter((id) => id !== p.id);
  escribir('quitadas', quitadas);
  $('#aviso').textContent = `${p.nombre} vuelve al armario.`;
  refrescar();
}

const slug = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// --- Eventos ---
document.querySelectorAll('input[name="clima"]').forEach((r) => {
  r.checked = r.value === clima;
  r.addEventListener('change', () => { clima = r.value; escribir('clima', clima); pintarOutfit(); });
});

$('#otro').addEventListener('click', () => {
  if (combinaciones(prendas(), clima).length < 2) return;
  const antes = clave(actual);
  do vuelta[clima] = (vuelta[clima] ?? 0) + 1;
  while (clave(outfitDelDia(prendas(), clima, fecha, vuelta[clima])) === antes);
  escribir('vuelta', vuelta);
  pintarOutfit();
});

$('#volver').addEventListener('click', pintarOutfit);

const form = $('#nueva');
const ponerFormas = () => form.forma.replaceChildren(...Object.entries(FORMAS[form.tipo.value]).map(([valor, texto]) => el('option', { value: valor, textContent: texto })));
ponerFormas();
form.tipo.addEventListener('change', () => { $('#campo-abrigo').hidden = form.tipo.value !== 'chaqueta'; ponerFormas(); });
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const nombre = form.nombre.value.trim();
  if (!nombre) return;
  const p = { id: `${slug(nombre)}-${Date.now().toString(36)}`, nombre, tipo: form.tipo.value, forma: form.forma.value, color: form.color.value, tono: form.tono.value };
  if (form.usar2.checked) p.color2 = form.color2.value;
  if (p.tipo === 'chaqueta') p.abrigo = Number(form.abrigo.value);
  if (form.llamativa.checked) p.llamativa = true;
  if (form.nota.value.trim()) p.nota = form.nota.value.trim();
  extra.push(p);
  escribir('extra', extra);
  form.reset();
  ponerFormas();
  $('#campo-abrigo').hidden = true;
  $('#aviso').textContent = `${nombre} añadida al armario.`;
  refrescar();
});

$('#exportar').addEventListener('click', () => {
  const blob = new Blob([`${JSON.stringify(prendas(), null, 2)}\n`], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  el('a', { href: url, download: 'prendas.json' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

// --- Arranque ---
const titulo = new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
$('#fecha').textContent = titulo[0].toUpperCase() + titulo.slice(1);

fetch('prendas.json')
  .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then((datos) => { base = datos; })
  .catch(() => { $('#aviso').textContent = 'No se pudo cargar prendas.json: solo se ven las prendas añadidas desde este navegador.'; })
  .finally(refrescar);

navigator.serviceWorker?.register('sw.js').catch(() => { /* sin service worker: funciona igual, sin modo sin conexión */ });

import('./visor3d.js')
  .then(({ crearVisor }) => {
    visor = crearVisor($('#visor'));
    $('#visor').hidden = false;
    $('.figura').hidden = true;
    refrescar();
  })
  .catch(() => { /* sin WebGL o sin conexión al CDN: se queda la figura 2D */ });
