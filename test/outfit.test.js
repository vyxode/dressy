import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAPAS, FORMAS, combinaciones, outfitDelDia, puntuar } from '../js/outfit.js';

const prendas = JSON.parse(readFileSync(new URL('../prendas.json', import.meta.url)));
const TIPOS = Object.keys(FORMAS);

test('prendas.json es válido', () => {
  assert.equal(new Set(prendas.map((p) => p.id)).size, prendas.length, 'ids repetidos');
  for (const p of prendas) {
    assert.ok(TIPOS.includes(p.tipo), `${p.id}: tipo`);
    assert.match(p.color, /^#[0-9a-f]{6}$/i, `${p.id}: color`);
    assert.ok(['claro', 'medio', 'oscuro'].includes(p.tono), `${p.id}: tono`);
    if (p.tipo === 'chaqueta') assert.ok([1, 2, 3].includes(p.abrigo), `${p.id}: abrigo`);
    if (p.forma) assert.ok(p.forma in FORMAS[p.tipo], `${p.id}: forma`);
    if (p.color2) assert.match(p.color2, /^#[0-9a-f]{6}$/i, `${p.id}: color2`);
  }
});

test('cada clima respeta sus capas y reglas', () => {
  for (const clima of Object.keys(CAPAS)) {
    const lista = combinaciones(prendas, clima);
    assert.ok(lista.length > 0, `${clima}: sin outfits`);
    for (const o of lista) {
      if (clima === 'calor') assert.ok(!o.chaqueta && o.arriba.tipo === 'camiseta');
      if (clima === 'frio') assert.ok(o.chaqueta.abrigo >= 2 && o.arriba.tipo === 'sudadera');
      if (clima === 'templado') assert.ok(o.arriba.tipo === 'sudadera' ? !o.chaqueta : o.chaqueta.abrigo <= 2);
      assert.ok([o.chaqueta, o.arriba, o.pantalon, o.zapatillas].filter((p) => p?.llamativa).length <= 1);
      assert.equal(typeof o.puntos, 'number');
    }
  }
});

test('la puntuación premia lo que combina y castiga lo apagado', () => {
  const id = (x) => prendas.find((p) => p.id === x);
  const blanca = { arriba: id('camiseta-blanca'), pantalon: id('jeans-super-baggy-negro'), zapatillas: id('air-force-azul') };
  // camiseta blanca + vaquero negro + Air Force blancas (antes prohibido): sale y suma por el sándwich de tonos
  assert.ok(combinaciones(prendas, 'calor').some((o) => o.arriba === blanca.arriba && o.pantalon === blanca.pantalon && o.zapatillas === blanca.zapatillas));
  assert.ok(puntuar(blanca).motivos.includes('Las zapatillas repiten el tono de arriba'));
  // la vaquera con el vaquero del mismo azul puntúa menos que con el gris
  const vaquera = { chaqueta: id('chaqueta-denim-bomber'), arriba: id('camiseta-blanca'), zapatillas: id('air-force-azul') };
  assert.ok(puntuar({ ...vaquera, pantalon: id('jeans-baggy-azul-oscuro') }).puntos < puntuar({ ...vaquera, pantalon: id('jeans-super-baggy-gris') }).puntos);
});

test('el outfit del día sale del mejor tercio', () => {
  for (const clima of Object.keys(CAPAS)) {
    const puntos = combinaciones(prendas, clima).map((o) => o.puntos).sort((a, b) => b - a);
    const corte = puntos[Math.max(2, Math.ceil(puntos.length / 3)) - 1];
    for (const v of [0, 1, 2, 3]) assert.ok(outfitDelDia(prendas, clima, '2026-12-09', v).puntos >= corte, clima);
  }
});

test('el outfit del día es fijo y cambia con la vuelta', () => {
  const a = outfitDelDia(prendas, 'templado', '2026-11-30');
  assert.deepEqual(outfitDelDia(prendas, 'templado', '2026-11-30'), a);
  const distintos = new Set([0, 1, 2, 3, 4].map((v) => JSON.stringify(outfitDelDia(prendas, 'templado', '2026-11-30', v))));
  assert.ok(distintos.size > 1);
});

test('sin prendas suficientes no hay outfit', () => {
  assert.equal(outfitDelDia(prendas.filter((p) => p.tipo !== 'zapatillas'), 'calor', '2026-11-30'), null);
});
