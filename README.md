# dressy

Web para elegir qué ponerse cada día. Cada mañana propone un outfit de tu armario según el tiempo que haga, y puedes pedir otro si no te convence.

## Cómo se usa

1. Abre la web y elige el tiempo: **Calor**, **Templado** o **Frío**.
2. Verás el outfit del día montado en 3D, estilo maniquí invisible (solo la ropa, sin cuerpo): chaqueta (si hace falta), parte de arriba, pantalón y zapatillas. Las prendas están simuladas como tela real (caída, pliegues, puños fruncidos). Arrástralo en horizontal para girarlo y usa la rueda o el pellizco para acercarte (en el móvil, deslizar en vertical baja la página).
3. ¿No te convence? Pulsa **Otro outfit**. La elección se guarda y se mantiene todo el día aunque recargues la página.

Debajo del outfit sale **por qué** combina (ver *Reglas para combinar*).

En el armario, cada prenda tiene su miniatura en 3D. Pulsa una para verla suelta en el visor; **Ver outfit** vuelve al del día. Si el navegador no tiene WebGL o no carga three.js, se muestra una figura plana con los colores del outfit.

Si una prenda aún no ha llegado o está para lavar, pulsa **Quitar**: deja de salir en los outfits y se queda en el armario, atenuada, con el botón **Poner** para devolverla cuando quieras.

### En el iPhone

Está hecha para el iPhone (probada a 402 × 874, el tamaño del iPhone 17 Pro): respeta la isla dinámica y la barra de inicio, y todos los botones miden al menos 44 px. Para tenerla como una app:

1. Ábrela en Safari.
2. **Compartir** → **Añadir a pantalla de inicio**.

Se abre a pantalla completa con su icono y, después de la primera visita, también funciona sin conexión (un *service worker* guarda la web, los modelos 3D y three.js).

## Reglas para combinar

| Tiempo   | Qué se pone |
|----------|-------------|
| Calor    | Camiseta, sin chaqueta |
| Templado | Sudadera sin chaqueta, o camiseta con chaqueta ligera o media |
| Frío     | Sudadera con chaqueta media o de invierno |

Además, nunca se rompen estas dos:
- Como máximo una prenda llamativa por outfit (estampado grande).
- Como máximo un color de acento (azul eléctrico, rojo...). Negro, blanco, gris, marino y vaquero son neutros.

Y cada outfit suma puntos de estilo; el del día sale siempre del mejor tercio y la web enseña por qué:
- Zapatillas que repiten el tono de arriba (camiseta blanca con zapatillas blancas), o todo oscuro de arriba abajo: +2.
- Contraste entre arriba y el pantalón: +1. Arriba y abajo del mismo gris o del mismo vaquero: −2.
- Zapatillas chunky con pantalón ancho (baggy, super baggy, cargo): +1.
- El color de detalle de las zapatillas (`color2`) se repite en la ropa: +1.
- Una sola prenda de color con el resto neutro: +1.

## Añadir prendas

**Desde la web:** en *Armario → Añadir prenda*. Se guardan en ese navegador. Para llevarlas al repositorio (y tenerlas en cualquier dispositivo), pulsa **Descargar prendas.json** y sustituye el archivo `prendas.json` del repo por el descargado.

**Editando `prendas.json`:** cada prenda tiene estos campos:

| Campo       | Obligatorio | Valores |
|-------------|-------------|---------|
| `id`        | Sí | Texto único, p. ej. `"sudadera-verde"` |
| `nombre`    | Sí | Texto que se muestra |
| `tipo`      | Sí | `chaqueta`, `sudadera`, `camiseta`, `pantalon`, `zapatillas` |
| `forma`     | No | Modelo 3D que se usa (abajo). Si falta, se usa el primero de su tipo |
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
- `js/visor3d.js`: visor 3D; carga los modelos de `modelos/` y los tiñe con el color de cada prenda.
- `js/app.js`: interfaz.
- `modelos/`: una prenda por forma (`<tipo>-<forma>.glb`), con materiales `tela` y `detalle` en blanco.
- `herramientas/`: cómo se fabrican esos modelos (ver abajo).

### Cómo se hacen los modelos 3D

Todo con software libre y sin descargas de pago, en `herramientas/`:

1. `avatar_makehuman.py`: crea el cuerpo sobre el que se hace la ropa (hombre delgado de 1,91 m, en pose A con los brazos rectos, como los maniquíes de Marvelous Designer y CLO) aplicando los *targets* de [MakeHuman](https://github.com/makehumancommunity/makehuman) (CC0) a su malla base. En la web no se ve: solo sirve de molde.
2. `texturas_tela.py`: genera los mapas de relieve de cada tejido (punto, felpa, canalé, denim, nailon, polipiel, plumón).
3. `generar_prendas.py`: en Blender, recorta la zona del cuerpo de cada prenda, le da holgura y **simula la tela** con gravedad y colisión contra el avatar (puños y bajos que se ajustan, capucha que cae sobre la espalda, bajo del pantalón que se acumula en el suelo). Exporta un `.glb` por forma.
4. Compresión para la web con [glTF-Transform](https://gltf-transform.dev): `npx @gltf-transform/cli optimize entrada.glb modelos/salida.glb --compress meshopt --texture-compress webp --texture-size 256`.

```bash
python3 herramientas/avatar_makehuman.py <makehuman/data> avatar.obj
python3 herramientas/texturas_tela.py texturas/
blender -b -P herramientas/generar_prendas.py -- avatar.obj texturas/ salida/ todas
```

Para una forma nueva, añádela a `FORMAS` en `js/outfit.js` y en `generar_prendas.py` (zona, holgura y tela), genera su `.glb` y cópialo a `modelos/`.

- Pruebas: `npm test` (Node 20 o superior). Comprueban `prendas.json`, las reglas y la puntuación.
- Para probarla en local, sírvela con un servidor (por ejemplo `python3 -m http.server`), porque abriendo el archivo directamente no carga `prendas.json`.
