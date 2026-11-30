import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAPAS, FORMAS, combinaciones, outfitDelDia } from '../js/outfit.js';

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
      assert.ok(!(o.zapatillas.tono === 'claro' && o.pantalon.tono === 'oscuro'));
      assert.ok(!(o.zapatillas.tono === 'oscuro' && o.pantalon.tono === 'claro'));
    }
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
