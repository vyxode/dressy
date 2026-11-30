# dressy

Web para elegir qué ponerse cada día. Cada mañana propone un outfit de tu armario según el tiempo que haga, y puedes pedir otro si no te convence.

## Cómo se usa

1. Abre la web y elige el tiempo: **Calor**, **Templado** o **Frío**.
2. Verás el outfit del día: chaqueta (si hace falta), parte de arriba, pantalón y zapatillas. El dibujo de la izquierda muestra cómo quedan los colores juntos.
3. ¿No te convence? Pulsa **Otro outfit**. La elección se guarda y se mantiene todo el día aunque recargues la página.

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
| `color`     | Sí | Hexadecimal, p. ej. `"#2c3e66"` |
| `tono`      | Sí | `claro`, `medio`, `oscuro` |
| `abrigo`    | Solo chaquetas | `1` ligera, `2` media, `3` de invierno |
| `llamativa` | No | `true` si es estampada o muy llamativa |
| `nota`      | No | Talla, color, marca… |

## Publicar con GitHub Pages

*Settings → Pages → Deploy from a branch → `main` / root.* La web queda en `https://vyxode.github.io/dressy/`.

## Desarrollo

Sin dependencias ni compilación: HTML, CSS y JavaScript.

- `js/outfit.js`: lógica de combinaciones (sin DOM).
- `js/app.js`: interfaz.
- Pruebas: `npm test` (Node 20 o superior). Comprueban `prendas.json` y las reglas.
- Para probarla en local, sírvela con un servidor (por ejemplo `python3 -m http.server`), porque abriendo el archivo directamente no carga `prendas.json`.
