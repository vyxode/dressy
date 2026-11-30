# dressy

Web para elegir qué ponerse cada día. Cada mañana propone un outfit de tu armario según el tiempo que haga, y puedes pedir otro si no te convence.

## Cómo se usa

1. Abre la web y elige el tiempo: **Calor**, **Templado** o **Frío**.
2. Verás el outfit del día montado en 3D sobre un maniquí de 1,91 m: chaqueta (si hace falta), parte de arriba, pantalón y zapatillas. Arrástralo para girarlo y usa la rueda o el pellizco para acercarte.
3. ¿No te convence? Pulsa **Otro outfit**. La elección se guarda y se mantiene todo el día aunque recargues la página.

En el armario, cada prenda tiene su miniatura en 3D. Pulsa una para verla suelta en el visor; **Ver outfit** vuelve al del día. Si el navegador no tiene WebGL o no carga three.js, se muestra una figura plana con los colores del outfit.

## Reglas para combinar

| Tiempo   | Qué se pone |
|----------|-------------|
| Calor    | Camiseta, sin chaqueta |
| Templado | Sudadera sin chaqueta, o camiseta con chaqueta ligera o media |
| Frío     | Sudadera con chaqueta media o de invierno |

Además:
- Como máximo una prenda llamativa por outfit (estampado grande o color fuerte).
- Las zapatillas claras no van con pantalón oscuro, ni las oscuras con pantalón claro. El tono "medio" combina con todo.

## Añadir prendas

**Desde la web:** en *Armario → Añadir prenda*. Se guardan en ese navegador. Para llevarlas al repositorio (y tenerlas en cualquier dispositivo), pulsa **Descargar prendas.json** y sustituye el archivo `prendas.json` del repo por el descargado.

**Editando `prendas.json`:** cada prenda tiene estos campos:

| Campo       | Obligatorio | Valores |
|-------------|-------------|---------|
| `id`        | Sí | Texto único, p. ej. `"sudadera-verde"` |
| `nombre`    | Sí | Texto que se muestra |
| `tipo`      | Sí | `chaqueta`, `sudadera`, `camiseta`, `pantalon`, `zapatillas` |
| `forma`     | No | Forma del modelo 3D (abajo). Si falta, se usa la primera de su tipo |
| `color`     | Sí | Hexadecimal, p. ej. `"#2c3e66"` |
| `color2`    | No | Color de detalles: franja de las zapatillas bajas, suela de las chunky o paneles de los hombros de las chaquetas |
| `tono`      | Sí | `claro`, `medio`, `oscuro` |
| `abrigo`    | Solo chaquetas | `1` ligera, `2` media, `3` de invierno |
| `llamativa` | No | `true` si es estampada o muy llamativa |
| `nota`      | No | Talla, color, marca… |

Formas disponibles:

| Tipo | Formas |
|------|--------|
| `chaqueta` | `cazadora`, `plumifero`, `bomber`, `cortavientos` |
| `sudadera` | `capucha`, `cremallera`, `redondo` (también jerséis) |
| `camiseta` | `corta`, `larga` |
| `pantalon` | `baggy`, `superbaggy`, `cargo`, `jogger` |
| `zapatillas` | `baja`, `chunky` |

## Publicar con GitHub Pages

*Settings → Pages → Deploy from a branch → `main` / root.* La web queda en `https://vyxode.github.io/dressy/`.

## Desarrollo

Sin compilación: HTML, CSS y JavaScript. La única dependencia es [three.js](https://threejs.org) 0.187, que se carga desde jsDelivr con el `importmap` de `index.html`.

- `js/outfit.js`: lógica de combinaciones y formas (sin DOM).
- `js/visor3d.js`: maniquí y prendas 3D generadas con geometría (sin modelos externos), visor y miniaturas.
- `js/app.js`: interfaz.
- Pruebas: `npm test` (Node 20 o superior). Comprueban `prendas.json` y las reglas.
- Para probarla en local, sírvela con un servidor (por ejemplo `python3 -m http.server`), porque abriendo el archivo directamente no carga `prendas.json`.
