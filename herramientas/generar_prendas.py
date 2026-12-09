# Genera las prendas 3D de dressy simulando tela real sobre el avatar (Blender 5.x, sin interfaz).
# Uso: blender -b -P generar_prendas.py -- avatar.obj texturas/ salida/ [forma,forma...|todas] [--render]
#  (o con el módulo bpy: python -I generar_prendas.py -- ...)
# Cada forma sale como salida/<tipo>-<forma>.glb con dos materiales: "tela" (se tiñe con el color de la
# prenda) y "detalle" (canalé, suela, cremallera...; se tiñe con color2 o un tono más oscuro).
import bpy, bmesh, sys, math, os
from mathutils import Vector, Matrix
from mathutils.geometry import intersect_point_line, convex_hull_2d

AVATAR = TEX = None  # se fijan al ejecutarlo (abajo); si se importa como módulo, los fija quien lo importa

# Esqueleto aproximado del brazo derecho del avatar (hombro, codo, muñeca; brazo recto en pose A); el izquierdo es simétrico.
HOMBRO, CODO, MUNECA = Vector((0.19, -0.01, 1.52)), Vector((0.44, -0.05, 1.32)), Vector((0.658, -0.085, 1.146))
L1, L2 = (CODO - HOMBRO).length, (MUNECA - CODO).length
CUELLO = 1.645
CORTE = 1.04  # las prendas de arriba se copian del cuerpo solo por encima de esta altura

# Telas: parámetros de simulación + material (textura de normales, rugosidad, brillo textil)
TELAS = {
    'jersey': dict(masa=0.25, tension=8, flexion=0.3, rug=0.9, sheen=0.5, normal=0.6),
    'felpa': dict(masa=0.45, tension=12, flexion=0.8, rug=0.95, sheen=0.7, normal=0.35),
    'punto': dict(masa=0.5, tension=12, flexion=1.0, rug=0.95, sheen=0.6, normal=0.5, tex='canale'),
    'denim': dict(masa=0.6, tension=25, flexion=12, rug=0.85, sheen=0.2, normal=0.6),
    'cuero': dict(masa=0.8, tension=40, flexion=25, rug=0.45, sheen=0.0, normal=0.25),
    'plumon': dict(masa=0.5, tension=20, flexion=6, rug=0.55, sheen=0.1, normal=0.4),
    'nailon': dict(masa=0.2, tension=15, flexion=0.5, rug=0.6, sheen=0.1, normal=0.3),
}

# Formas: zona del cuerpo, holgura (m), tela y detalles
FORMAS = {
    'camiseta-corta': dict(tipo='top', bajo=0.96, manga=0.22, holgura=0.035, tela='jersey', cuello_canale=True),
    'camiseta-larga': dict(tipo='top', bajo=0.96, manga=0.60, holgura=0.028, tela='jersey', cuello_canale=True),
    'sudadera-capucha': dict(tipo='top', bajo=0.97, manga=0.60, holgura=0.055, tela='felpa', punos=True, bajo_canale=True, capucha=True),
    'sudadera-cremallera': dict(tipo='top', bajo=0.97, manga=0.60, holgura=0.055, tela='felpa', punos=True, bajo_canale=True, capucha=True, cremallera=True),
    'sudadera-redondo': dict(tipo='top', bajo=0.97, manga=0.60, holgura=0.05, tela='punto', punos=True, bajo_canale=True, cuello_canale=True),
    'chaqueta-cazadora': dict(tipo='top', bajo=0.99, manga=0.60, holgura=0.05, tela='cuero', abierta=True, cuello_alto=True),
    'chaqueta-bomber': dict(tipo='top', bajo=1.0, manga=0.60, holgura=0.055, tela='denim', abierta=True, punos=True, bajo_canale=True, cuello_alto=True),
    'chaqueta-plumifero': dict(tipo='top', bajo=0.97, manga=0.62, holgura=0.07, tela='plumon', abierta=True, capucha=True, acolchado=True),
    'chaqueta-cortavientos': dict(tipo='top', bajo=0.96, manga=0.61, holgura=0.06, tela='nailon', abierta=True, capucha=True, punos=True),
    'pantalon-baggy': dict(tipo='pantalon', holgura=(0.02, 0.045), tela='denim', arrastre=True),
    'pantalon-superbaggy': dict(tipo='pantalon', holgura=(0.03, 0.075), tela='denim', arrastre=True),
    'pantalon-cargo': dict(tipo='pantalon', holgura=(0.025, 0.055), tela='denim', arrastre=True, bolsillos=True),
    'pantalon-jogger': dict(tipo='pantalon', holgura=(0.02, 0.045), tela='felpa', tobillo_canale=True),
    'zapatillas-baja': dict(tipo='zapatillas', suela=0.028, cana=0.105),
    'zapatillas-chunky': dict(tipo='zapatillas', suela=0.048, cana=0.115),
}


def brazo(co):
    """Distancia al eje del brazo y posición a lo largo de él (0 = hombro, L1+L2 = muñeca)."""
    p = Vector((abs(co.x), co.y, co.z))
    mejor = (9.0, 0.0)
    for a, b, t0 in ((HOMBRO, CODO, 0.0), (CODO, MUNECA, L1)):
        _, f = intersect_point_line(p, a, b)
        f = max(0.0, min(1.0, f))
        d = (p - a.lerp(b, f)).length
        if d < mejor[0]: mejor = (d, t0 + f * (b - a).length)
    return mejor


def es_brazo(co):
    d, t = brazo(co)
    return abs(co.x) > 0.17 and d < 0.085 and co.z > 1.0 and t > 0.02, t


def nueva_escena():
    global _REMALLADO
    _REMALLADO = None
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.wm.obj_import(filepath=AVATAR)
    a = bpy.context.selected_objects[0]
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    a.name = 'avatar'
    for p in a.data.polygons: p.use_smooth = True
    a.modifiers.new('colision', 'COLLISION')
    a.collision.thickness_outer = 0.005
    a.collision.cloth_friction = 8
    return a


_REMALLADO = None


def remallado(avatar):
    """Avatar rehecho con vóxeles de 9 mm: malla cerrada y uniforme, buena base para recortar prendas."""
    global _REMALLADO
    if _REMALLADO is None:
        tmp = bpy.data.objects.new('tmp', avatar.data.copy())
        bpy.context.collection.objects.link(tmp)
        r = tmp.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = 0.009
        _REMALLADO = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(tmp)
    return _REMALLADO


def copia_zona(avatar, dentro, nombre):
    """Copia la parte del avatar donde `dentro(co)` es cierto, suavizada y con bordes limpios (boceto de la prenda)."""
    ob = bpy.data.objects.new(nombre, remallado(avatar).copy())
    bpy.context.collection.objects.link(ob)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not dentro(v.co)], context='VERTS')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    for _ in range(8):  # quita músculos y detalles del cuerpo
        bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=0.5,
                              use_axis_x=True, use_axis_y=True, use_axis_z=True)
    suavizar_bordes(bm)
    bm.normal_update()
    return ob, bm


def suavizar_bordes(bm, vueltas=12):
    """Endereza los bordes recortados (cuello, puños, bajo) promediando cada vértice con sus vecinos de borde."""
    borde = [v for v in bm.verts if v.is_boundary]
    for _ in range(vueltas):
        nuevas = {}
        for v in borde:
            vec = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
            if len(vec) == 2:
                nuevas[v] = v.co * 0.4 + (vec[0].co + vec[1].co) * 0.3
        for v, co in nuevas.items():
            v.co = co


def grupo(ob, nombre, peso):
    """Grupo de vértices; `peso(co)` devuelve 0..1 (0 = fuera del grupo)."""
    g = ob.vertex_groups.new(name=nombre)
    for v in ob.data.vertices:
        w = float(peso(v.co))
        if w > 0: g.add([v.index], w, 'REPLACE')
    return g


def simular(ob, tela, frames=80, encoger=None, fijar=None):
    t = TELAS[tela]
    m = ob.modifiers.new('tela', 'CLOTH')
    s = m.settings
    s.quality = 8
    s.mass = t['masa']
    s.tension_stiffness = s.compression_stiffness = t['tension']
    s.shear_stiffness = t['tension'] / 2
    s.bending_stiffness = t['flexion']
    s.air_damping = 1.5
    if encoger:
        s.shrink_min, s.shrink_max, s.vertex_group_shrink = 0.0, 0.6, encoger
    if fijar:
        s.pin_stiffness, s.vertex_group_mass = 1.0, fijar
    m.collision_settings.distance_min = 0.006
    m.point_cache.frame_end = frames
    esc = bpy.context.scene
    esc.frame_end = frames
    for f in range(1, frames + 1):
        esc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    malla = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear()
    vieja, ob.data = ob.data, malla
    bpy.data.meshes.remove(vieja)
    for p in ob.data.polygons: p.use_smooth = True
    quitar_picos(ob)


def quitar_picos(ob, umbral=0.012):
    """Vértices sueltos que la simulación deja disparados: se llevan a la media de sus vecinos."""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    for _ in range(3):
        for v in bm.verts:
            vec = [e.other_vert(v).co for e in v.link_edges]
            if vec:
                media = sum(vec, Vector()) / len(vec)
                if (v.co - media).length > umbral: v.co = media
    bm.to_mesh(ob.data); bm.free()


def materiales(ob, tela, detalle_tela, caras_detalle):
    """Material 'tela' y 'detalle' en blanco (dressy los tiñe) con su mapa de normales."""
    for nombre, clave in (('tela', tela), ('detalle', detalle_tela)):
        t = TELAS.get(clave, TELAS['jersey'])
        m = bpy.data.materials.new(nombre); m.use_nodes = True
        nt = m.node_tree; bsdf = nt.nodes['Principled BSDF']
        bsdf.inputs['Base Color'].default_value = (0.8, 0.8, 0.8, 1)
        bsdf.inputs['Roughness'].default_value = t['rug']
        bsdf.inputs['Sheen Weight'].default_value = t['sheen']
        img = bpy.data.images.load(os.path.join(TEX, f"{t.get('tex', clave)}.png"))
        img.colorspace_settings.name = 'Non-Color'
        tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = img
        nmap = nt.nodes.new('ShaderNodeNormalMap'); nmap.inputs['Strength'].default_value = t['normal']
        nt.links.new(tex.outputs['Color'], nmap.inputs['Color'])
        nt.links.new(nmap.outputs['Normal'], bsdf.inputs['Normal'])
        ob.data.materials.append(m)
    for i in caras_detalle:
        ob.data.polygons[i].material_index = 1
    # UV a escala real (proyección por caras del cubo): una tesela de textura cada 6 cm
    bm = bmesh.new(); bm.from_mesh(ob.data)
    uv = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        eje = max(range(3), key=lambda i: abs(f.normal[i]))
        a, b = ((1, 2), (0, 2), (0, 1))[eje]
        for l in f.loops:
            l[uv].uv = (l.vert.co[a] / 0.06, l.vert.co[b] / 0.06)
    bm.to_mesh(ob.data); bm.free()


def caras_donde(ob, cond):
    return [p.index for p in ob.data.polygons if all(cond(ob.data.vertices[i].co) for i in p.vertices)]


# --- Prendas de arriba -------------------------------------------------------------------

def top(avatar, nombre, c):
    def dentro(co):
        ab, t = es_brazo(co)
        if ab: return t < c['manga']
        if co.z >= CUELLO:
            if c.get('cuello_alto') and co.z < 1.69: return True
            return bool(c.get('capucha')) and co.y > -0.005 and co.z < 1.95
        return CORTE < co.z and abs(co.x) < 0.32

    ob, bm = copia_zona(avatar, dentro, nombre)
    pivote, giro = Vector((0, 0.07, 1.63)), Matrix.Rotation(math.radians(-105), 3, 'X')
    for v in bm.verts:
        capucha = v.co.z >= 1.69 or (v.co.z >= CUELLO and not c.get('cuello_alto'))
        ab, t = es_brazo(v.co)
        # holgura: algo más en la cintura; en la manga se estrecha hacia el puño
        h = c['holgura'] * (1 - 0.45 * max(0.0, min(1.0, (t - 0.3) / 0.3))) if ab else c['holgura'] + (0.012 if v.co.z < 1.2 else 0)
        if v.co.z > 1.45 and not ab: h *= 0.5
        v.co += v.normal * (0.06 if capucha else h)
        if capucha:  # la capucha empieza bajada sobre la espalda
            v.co = pivote + giro @ (v.co - pivote)
    # Bajo recto: el borde inferior (cortado sobre la cadera) se alarga hasta `bajo` y cae con la gravedad
    borde = [e for e in bm.edges if e.is_boundary and all(v.co.z < CORTE + 0.06 for v in e.verts)]
    ext = bmesh.ops.extrude_edge_only(bm, edges=borde)['geom']
    for v in [g for g in ext if isinstance(g, bmesh.types.BMVert)]:
        v.co.z = c['bajo']
    verticales = [e for e in ext if isinstance(e, bmesh.types.BMEdge) and abs(e.verts[0].co.z - e.verts[1].co.z) > 0.01]
    bmesh.ops.subdivide_edges(bm, edges=verticales, cuts=4, use_grid_fill=True)
    if c.get('abierta'):  # abertura delantera de la chaqueta
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(abs(v.co.x) < 0.012 and v.co.y < 0 for v in f.verts)], context='FACES')
    bm.to_mesh(ob.data); bm.free()

    def rib(co):
        ab, t = es_brazo(co)
        return (c.get('punos') and ab and t > c['manga'] - 0.07) or (c.get('bajo_canale') and co.z < c['bajo'] + 0.07 and not ab)
    def cuello(co):
        return c.get('cuello_canale') and CUELLO - 0.035 < co.z < CUELLO + 0.02
    def peso_rib(co):  # puños muy ajustados, bajo y cuello algo menos
        ab, t = es_brazo(co)
        if c.get('punos') and ab and t > c['manga'] - 0.07: return 1.0
        return 0.4 if rib(co) or cuello(co) else 0.0
    grupo(ob, 'canale', peso_rib)
    if c.get('abierta'):  # sin cierre, la chaqueta se sujeta en hombros y cuello
        grupo(ob, 'hombros', lambda co: 1.0 if co.z > 1.53 and abs(co.x) < 0.2 and not es_brazo(co)[0] else 0)
    simular(ob, c['tela'], encoger='canale', fijar='hombros' if c.get('abierta') else None)

    if c.get('acolchado'):  # pespuntes del plumífero: bandas horizontales
        for v in ob.data.vertices:
            v.co += v.normal * 0.013 * abs(math.sin(v.co.z * math.pi / 0.1))
    detalle = caras_donde(ob, lambda co: rib(co) or cuello(co) or (c.get('cremallera') and abs(co.x) < 0.007 and co.y < 0))
    if c.get('cuello_alto'):
        detalle += caras_donde(ob, lambda co: co.z > CUELLO - 0.01)
    materiales(ob, c['tela'], 'canale' if c['tela'] != 'cuero' else 'cuero', detalle)
    return ob


# --- Pantalones --------------------------------------------------------------------------

def pantalon(avatar, nombre, c):
    CINTURA = 1.0
    def dentro(co):
        return 0.08 < co.z < CINTURA and abs(co.x) < 0.3 and not es_brazo(co)[0]
    ob, bm = copia_zona(avatar, dentro, nombre)
    h0, h1 = c['holgura']
    for v in bm.verts:  # holgura que crece de la cintura al bajo
        f = max(0.0, min(1.0, (CINTURA - 0.08 - v.co.z) / 0.5))
        v.co += v.normal * (0.008 + (h0 + (h1 - h0) * f) * min(1.0, (CINTURA - v.co.z) / 0.12))
        if v.co.z > 0.8 and abs(v.co.x) < 0.1:  # tiro: delante y detrás la tela pasa recta entre las piernas
            v.co.y += math.copysign(0.03 * (0.1 - abs(v.co.x)) / 0.1 * min(1.0, (v.co.z - 0.8) / 0.08), v.co.y)
    if c.get('arrastre'):  # el bajo llega hasta el suelo para que se acumule sobre las zapatillas
        borde = [e for e in bm.edges if e.is_boundary and all(v.co.z < 0.2 for v in e.verts)]
        nuevos = bmesh.ops.extrude_edge_only(bm, edges=borde)['geom']
        for v in [g for g in nuevos if isinstance(g, bmesh.types.BMVert)]:
            v.co.z = 0.02
    bm.to_mesh(ob.data); bm.free()
    grupo(ob, 'cintura', lambda co: co.z > CINTURA - 0.035)
    grupo(ob, 'canale', lambda co: 1.0 if c.get('tobillo_canale') and co.z < 0.15 else 0.3 if co.z > CINTURA - 0.035 else 0)
    # Suelo para que el bajo se apoye
    bpy.ops.mesh.primitive_plane_add(size=3, location=(0, 0, 0))
    bpy.context.object.modifiers.new('col', 'COLLISION')
    bpy.context.object.hide_render = True
    simular(ob, c['tela'], encoger='canale', fijar='cintura')
    detalle = caras_donde(ob, lambda co: co.z > CINTURA - 0.04 or (c.get('tobillo_canale') and co.z < 0.15))
    if c.get('bolsillos'):  # bolsillos laterales de cargo: abultados y de otro tono
        lat = lambda co: 0.42 < co.z < 0.6 and abs(co.x) > 0.17
        for v in ob.data.vertices:
            if lat(v.co): v.co += v.normal * 0.012
        detalle += caras_donde(ob, lat)
    materiales(ob, c['tela'], c['tela'], detalle)
    return ob


# --- Zapatillas --------------------------------------------------------------------------

def chaikin(poly, vueltas=3):
    """Redondea un contorno cerrado (curva de Chaikin)."""
    for _ in range(vueltas):
        poly = [q for i, p in enumerate(poly) for q in (p.lerp(poly[(i + 1) % len(poly)], 0.25), p.lerp(poly[(i + 1) % len(poly)], 0.75))]
    return poly


def zapatillas(avatar, nombre, c):
    ob, bm = copia_zona(avatar, lambda co: co.z < c['cana'], nombre)
    for v in bm.verts:  # empeine: el pie con 1,3 cm de holgura; su borde inferior queda dentro de la suela
        v.co += v.normal * 0.013
        v.co.z = max(v.co.z, 0.022)
    H = c['suela']
    for lado in (1, -1):
        pts = [v.co for v in bm.verts if v.co.x * lado > 0 and v.co.z < 0.06]
        idx = convex_hull_2d([(p.x, p.y) for p in pts])
        poly = [Vector((pts[i].x, pts[i].y)) for i in idx]
        centro = sum(poly, Vector((0.0, 0.0))) / len(poly)
        poly = chaikin([centro + Vector(((p.x - centro.x) * 1.12, (p.y - centro.y) * 1.06)) for p in poly])
        punta = min(p.y for p in poly)
        # Suela por capas: entresuela (color del empeine) y suela (detalle), algo redondeada y con la punta levantada
        capas = [(0.03, 0.96), (0.03 - H * 0.6, 1.0), (0.03 - H * 0.8, 1.0), (0.03 - H, 0.95)]
        anillos = []
        for z, k in capas:
            anillo = []
            for p in poly:
                q = centro + (p - centro) * k
                sube = 0.014 * max(0.0, min(1.0, (punta + 0.07 - q.y) / 0.07)) if z < 0.03 else 0
                anillo.append(bm.verts.new((q.x, q.y, z + sube)))
            anillos.append(anillo)
        n = len(poly)
        for k in range(len(anillos) - 1):
            for i in range(n):
                f = bm.faces.new((anillos[k][i], anillos[k][(i + 1) % n], anillos[k + 1][(i + 1) % n], anillos[k + 1][i]))
                f.material_index = 1 if k >= 1 else 0
        bm.faces.new(anillos[0]).material_index = 0
        bm.faces.new(anillos[-1][::-1]).material_index = 1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(ob.data); bm.free()
    for p in ob.data.polygons: p.use_smooth = True
    detalle = [p.index for p in ob.data.polygons if p.material_index == 1]
    for p in ob.data.polygons: p.material_index = 0
    materiales(ob, 'cuero', 'nailon', detalle)
    return ob


def exportar(ob, ruta):
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=ruta, use_selection=True, export_apply=True, export_yup=True,
                              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
                              export_image_format='WEBP', export_materials='EXPORT')


def render(objs, ruta):
    esc = bpy.context.scene
    ob0 = objs[0][0]
    zs = [(ob0.matrix_world @ v.co).z for v in ob0.data.vertices]
    zc, alto = (max(zs) + min(zs)) / 2, max(zs) - min(zs)
    d = alto * 2.3 + 0.9
    bpy.ops.object.camera_add(location=(d * 0.34, -d * 0.94, zc), rotation=(math.radians(90), 0, math.radians(20)))
    esc.camera = bpy.context.object
    bpy.ops.object.light_add(type='AREA', location=(2, -2.5, 3)); bpy.context.object.data.energy = 180; bpy.context.object.data.size = 3
    bpy.ops.object.light_add(type='AREA', location=(-2.5, 1.5, 2.5)); bpy.context.object.data.energy = 70; bpy.context.object.data.size = 3
    w = bpy.data.worlds.new('w'); esc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.6, 0.61, 0.59, 1)
    for ob, color in objs:
        for m in ob.data.materials:
            m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*color, 1) if m.name.startswith('tela') else (*[x * 0.6 for x in color], 1)
    esc.render.engine = 'CYCLES'; esc.cycles.samples = 20; esc.cycles.use_denoising = True
    esc.view_settings.view_transform = 'Standard'
    esc.render.resolution_x, esc.render.resolution_y = 420, 620
    esc.render.filepath = ruta
    bpy.ops.render.render(write_still=True)


CREAR = {'top': top, 'pantalon': pantalon, 'zapatillas': zapatillas}
if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    AVATAR, TEX, SALIDA = args[0], args[1], args[2]
    PEDIDAS = args[3] if len(args) > 3 else 'todas'
    RENDER = '--render' in args
    os.makedirs(SALIDA, exist_ok=True)
    lista = FORMAS if PEDIDAS == 'todas' else {k: FORMAS[k] for k in PEDIDAS.split(',')}
    for clave, conf in lista.items():
        avatar = nueva_escena()
        ob = CREAR[conf['tipo']](avatar, clave, conf)
        exportar(ob, os.path.join(SALIDA, f'{clave}.glb'))
        print('OK', clave, len(ob.data.vertices), 'vertices')
        if RENDER:
            mat = bpy.data.materials.new('maniqui'); mat.use_nodes = True
            mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.35, 0.36, 0.34, 1)
            avatar.data.materials.append(mat)
            render([(ob, (0.12, 0.13, 0.16))], os.path.join(SALIDA, f'{clave}.png'))
