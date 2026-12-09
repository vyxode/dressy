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

/** Tono, saturación y luz (0–1, matiz en grados) de un color #rrggbb. */
function hsl(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return { h: 0, s: 0, l };
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: d / (1 - Math.abs(2 * l - 1)), l };
}

// Negro, blanco, gris, marino y vaquero son neutros; un color vivo (azul eléctrico, rojo...) es un acento.
const acento = (hex) => { const { s, l } = hsl(hex); return s > 0.45 && l > 0.25 && l < 0.8; };
// Misma familia de color: los dos tienen color (no gris) y su matiz se parece.
const familia = (a, b) => {
  const x = hsl(a), y = hsl(b), dh = Math.abs(x.h - y.h);
  return x.s > 0.3 && y.s > 0.3 && Math.min(dh, 360 - dh) < 20;
};
// Casi el mismo color (gris con gris, vaquero con vaquero del mismo lavado).
const igual = (a, b) => Math.hypot(...[1, 3, 5].map((i) => (parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)) / 255)) < 0.12;

const ANCHOS = ['baggy', 'superbaggy', 'cargo'];

/** Reglas que no se rompen: como mucho una prenda llamativa y un solo color de acento. */
export function valido({ chaqueta, arriba, pantalon, zapatillas }) {
  const ropa = [chaqueta, arriba, pantalon, zapatillas].filter(Boolean);
  return ropa.filter((p) => p.llamativa).length <= 1 && ropa.filter((p) => acento(p.color)).length <= 1;
}

/** Puntos de estilo de un outfit válido y el porqué, en frases cortas para enseñarlas. */
export function puntuar({ chaqueta, arriba, pantalon, zapatillas }) {
  const fuera = chaqueta ?? arriba; // lo que más se ve de arriba
  const ropa = [chaqueta, arriba, pantalon].filter(Boolean);
  let puntos = 0;
  const motivos = [];
  const sumar = (n, motivo) => { puntos += n; if (motivo) motivos.push(motivo); };
  if ([fuera, arriba, pantalon, zapatillas].every((p) => p.tono === 'oscuro')) sumar(2, 'Todo oscuro, de arriba abajo');
  else if (zapatillas.tono === fuera.tono || zapatillas.tono === arriba.tono) sumar(2, 'Las zapatillas repiten el tono de arriba');
  if (fuera.tono !== pantalon.tono) sumar(1, 'Contraste entre arriba y el pantalón');
  // arriba y abajo del mismo gris o del mismo vaquero quedan apagados; el negro con negro sí vale
  if (igual(fuera.color, pantalon.color) && hsl(fuera.color).s + (fuera.tono === 'oscuro' ? 0 : 1) > 0.2) sumar(-2);
  if (zapatillas.forma === 'chunky' && ANCHOS.includes(pantalon.forma)) sumar(1, 'Suela gorda para un pantalón ancho');
  if (zapatillas.color2 && ropa.some((p) => familia(p.color, zapatillas.color2))) sumar(1, 'El detalle de color de las zapatillas sale también en la ropa');
  const color = ropa.find((p) => acento(p.color));
  if (color) sumar(1, `${color.nombre} pone el color y el resto acompaña`);
  return { puntos, motivos };
}

/** Todas las combinaciones válidas del armario para un clima, con sus puntos y motivos. */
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
            if (valido(o)) lista.push({ ...o, ...puntuar(o) });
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

/** Outfit fijo para un día y clima, elegido entre el mejor tercio por puntos; `vuelta` cambia al pulsar
 * "Otro outfit". null si no hay ninguno. */
export function outfitDelDia(prendas, clima, fecha, vuelta = 0) {
  const lista = combinaciones(prendas, clima).sort((a, b) => b.puntos - a.puntos);
  const mejores = lista.slice(0, Math.max(2, Math.ceil(lista.length / 3))); // al menos 2: "Otro outfit" siempre cambia
  return mejores.length ? mejores[semilla(`${fecha}|${clima}|${vuelta}`) % mejores.length] : null;
}
