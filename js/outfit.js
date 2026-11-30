// Lógica de dressy sin DOM: decide qué outfits son válidos y cuál toca hoy.
// Se prueba con `npm test` (node --test).

/** Capas por clima. `abrigo`: rango de abrigo de la chaqueta; sin `abrigo` = sin chaqueta. */
export const CAPAS = {
  calor: [{ arriba: 'camiseta' }],
  templado: [{ arriba: 'sudadera' }, { arriba: 'camiseta', abrigo: [1, 2] }],
  frio: [{ arriba: 'sudadera', abrigo: [2, 3] }],
};

/** Formas 3D de cada tipo (la primera es la de por defecto), con su nombre visible. */
export const FORMAS = {
  chaqueta: { cazadora: 'Cazadora', plumifero: 'Plumífero', bomber: 'Bomber', cortavientos: 'Cortavientos con capucha' },
  sudadera: { capucha: 'Con capucha', cremallera: 'Con cremallera y capucha', redondo: 'Cuello redondo o jersey' },
  camiseta: { corta: 'Manga corta', larga: 'Manga larga' },
  pantalon: { baggy: 'Baggy', superbaggy: 'Super baggy', cargo: 'Cargo', jogger: 'Jogger o balloon' },
  zapatillas: { baja: 'Baja', chunky: 'Chunky' },
};

// Zapatillas claras no van con pantalón oscuro ni al revés; "medio" combina con todo.
const CHOCA = { claro: 'oscuro', oscuro: 'claro' };

export function valido({ chaqueta, arriba, pantalon, zapatillas }) {
  const llamativas = [chaqueta, arriba, pantalon, zapatillas].filter((p) => p?.llamativa).length;
  return llamativas <= 1 && CHOCA[zapatillas.tono] !== pantalon.tono;
}

/** Todas las combinaciones válidas del armario para un clima. */
export function combinaciones(prendas, clima) {
  const de = (tipo) => prendas.filter((p) => p.tipo === tipo);
  const lista = [];
  for (const capa of CAPAS[clima]) {
    const chaquetas = capa.abrigo
      ? de('chaqueta').filter((c) => c.abrigo >= capa.abrigo[0] && c.abrigo <= capa.abrigo[1])
      : [null];
    for (const chaqueta of chaquetas)
      for (const arriba of de(capa.arriba))
        for (const pantalon of de('pantalon'))
          for (const zapatillas of de('zapatillas')) {
            const o = { chaqueta, arriba, pantalon, zapatillas };
            if (valido(o)) lista.push(o);
          }
  }
  return lista;
}

/** Hash FNV-1a: el mismo texto da siempre el mismo número. */
export function semilla(texto) {
  let h = 2166136261;
  for (const c of texto) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}

/** Outfit fijo para un día y clima; `vuelta` cambia al pulsar "Otro outfit". null si no hay ninguno. */
export function outfitDelDia(prendas, clima, fecha, vuelta = 0) {
  const lista = combinaciones(prendas, clima);
  return lista.length ? lista[semilla(`${fecha}|${clima}|${vuelta}`) % lista.length] : null;
}
