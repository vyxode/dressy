// Interfaz de dressy: pinta el outfit del día y gestiona el armario.
import { combinaciones, outfitDelDia } from './outfit.js';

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

/** Armario = repo + añadidas (mismo id: gana la local) - quitadas. */
function prendas() {
  const porId = new Map([...base, ...extra].map((p) => [p.id, p]));
  return [...porId.values()].filter((p) => !quitadas.includes(p.id));
}

const clave = (o) => o && [o.chaqueta?.id, o.arriba.id, o.pantalon.id, o.zapatillas.id].join();

function pintarOutfit() {
  actual = outfitDelDia(prendas(), clima, fecha, vuelta[clima] ?? 0);
  $('.figura').hidden = $('#piezas').hidden = $('#otro').hidden = !actual;
  $('#vacio').hidden = !!actual;
  if (!actual) {
    $('#vacio').textContent = `Para este tiempo hace falta ${NECESITA[clima]}. Añádelos en el armario.`;
    return;
  }
  const figura = $('.figura').style;
  for (const parte of ['arriba', 'pantalon', 'zapatillas']) figura.setProperty(`--${parte}`, actual[parte].color);
  figura.setProperty('--chaqueta', (actual.chaqueta ?? actual.arriba).color);
  const filas = [['Chaqueta', actual.chaqueta], ['Arriba', actual.arriba], ['Pantalón', actual.pantalon], ['Zapatillas', actual.zapatillas]];
  $('#piezas').replaceChildren(...filas.filter(([, p]) => p).map(([etiqueta, p]) =>
    el('div', { className: 'pieza' }, el('dt', { textContent: etiqueta }), el('dd', {}, p.nombre, p.nota ? el('small', { textContent: p.nota }) : null))));
}

function pintarArmario() {
  const todas = prendas();
  $('#total').textContent = `${todas.length} prendas`;
  $('#grupos').replaceChildren(...Object.entries(TIPOS).map(([tipo, titulo]) => {
    const lista = todas.filter((p) => p.tipo === tipo);
    return el('div', { className: 'grupo' }, el('h3', { textContent: `${titulo} (${lista.length})` }),
      el('ul', {}, ...lista.map((p) => {
        const muestra = el('span', { className: 'muestra' });
        muestra.style.setProperty('--c', p.color);
        return el('li', {}, muestra,
          el('span', { className: 'nombre' }, p.nombre, p.nota ? el('small', { textContent: p.nota }) : null),
          el('button', { type: 'button', className: 'quitar', textContent: 'Quitar', ariaLabel: `Quitar ${p.nombre}`, onclick: () => quitar(p) }));
      })));
  }));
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

const form = $('#nueva');
form.tipo.addEventListener('change', () => { $('#campo-abrigo').hidden = form.tipo.value !== 'chaqueta'; });
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const nombre = form.nombre.value.trim();
  if (!nombre) return;
  const p = { id: `${slug(nombre)}-${Date.now().toString(36)}`, nombre, tipo: form.tipo.value, color: form.color.value, tono: form.tono.value };
  if (p.tipo === 'chaqueta') p.abrigo = Number(form.abrigo.value);
  if (form.llamativa.checked) p.llamativa = true;
  if (form.nota.value.trim()) p.nota = form.nota.value.trim();
  extra.push(p);
  escribir('extra', extra);
  form.reset();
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
