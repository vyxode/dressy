# Genera el avatar de dressy a partir de la malla base de MakeHuman (CC0) aplicando sus targets.
# Hombre joven, delgado, alto. Salida: OBJ en metros, Z arriba, pies en z=0, 1,91 m.
# Uso: python3 avatar_makehuman.py <carpeta makehuman/data> <salida.obj>
import sys, os, math

DATA, SALIDA = sys.argv[1], sys.argv[2]
ALTURA = 1.91
MD = os.path.join(DATA, 'targets', 'macrodetails')

# Peso del cuerpo 0.4 (algo delgado) => 20 % minweight + 80 % averageweight
PESOS = {'minweight': 0.2, 'averageweight': 0.8}
TARGETS = [(f'{raza}-male-young.target', 1 / 3) for raza in ('caucasian', 'african', 'asian')]
for w, f in PESOS.items():
    TARGETS += [
        (f'universal-male-young-averagemuscle-{w}.target', f),
        (f'height/male-young-averagemuscle-{w}-maxheight.target', f),
        (f'proportions/male-young-averagemuscle-{w}-idealproportions.target', f),
    ]

verts, caras, grupo = [], [], None
with open(os.path.join(DATA, '3dobjs', 'base.obj')) as fh:
    for linea in fh:
        if linea.startswith('v '):
            verts.append([float(x) for x in linea.split()[1:4]])
        elif linea.startswith('g '):
            grupo = linea.split()[1]
        elif linea.startswith('f ') and grupo == 'body':
            caras.append([int(t.split('/')[0]) - 1 for t in linea.split()[1:]])

for nombre, peso in TARGETS:
    with open(os.path.join(MD, nombre)) as fh:
        for linea in fh:
            if linea[0] == '#' or not linea.strip():
                continue
            i, dx, dy, dz = linea.split()
            v = verts[int(i)]
            v[0] += float(dx) * peso; v[1] += float(dy) * peso; v[2] += float(dz) * peso

# Solo los vértices del cuerpo, reindexados; MakeHuman usa Y arriba en decímetros.
usados = sorted({i for c in caras for i in c})
nuevo = {old: n for n, old in enumerate(usados)}
# OBJ estándar (Y arriba, frente +Z): el importador de Blender lo pasa a Z arriba y frente -Y.
pts = [verts[i] for i in usados]
ymin = min(p[1] for p in pts); ymax = max(p[1] for p in pts)
s = ALTURA / (ymax - ymin)
pts = [[x * s, (y - ymin) * s, z * s] for x, y, z in pts]


def enderezar_antebrazos(pts):
    """La malla de MakeHuman trae los codos doblados hacia delante; la ropa de Marvelous/CLO se hace en pose A
    con el brazo recto. Se gira antebrazo y mano sobre el codo hasta seguir la línea del brazo."""
    sub = lambda a, b: [a[i] - b[i] for i in range(3)]
    dot = lambda a, b: sum(a[i] * b[i] for i in range(3))
    cruz = lambda a, b: [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    unit = lambda a: [x / dot(a, a) ** 0.5 for x in a]
    for lado in (1, -1):
        # hombro, codo y muñeca medidos en este avatar (coordenadas del OBJ: Y arriba, frente +Z)
        H, C, M = [0.19 * lado, 1.52, 0.01], [0.44 * lado, 1.32, 0.05], [0.52 * lado, 1.18, 0.28]
        d1, d2 = unit(sub(C, H)), unit(sub(M, C))
        eje, ang = unit(cruz(d2, d1)), math.acos(max(-1.0, min(1.0, dot(d1, d2))))
        for p in pts:
            if p[0] * lado < 0.30: continue
            q = sub(p, C); u = dot(q, d2)
            if u < -0.05: continue  # más allá de x = 0,30 solo hay brazo y mano
            a = ang * max(0.0, min(1.0, (u + 0.03) / 0.07))  # transición suave en el codo
            c, s_ = math.cos(a), math.sin(a)  # Rodrigues
            k = cruz(eje, q); kd = dot(eje, q)
            p[:] = [C[i] + q[i] * c + k[i] * s_ + eje[i] * kd * (1 - c) for i in range(3)]


enderezar_antebrazos(pts)
with open(SALIDA, 'w') as fh:
    fh.write('# Avatar dressy generado desde MakeHuman (CC0)\n')
    for x, y, z in pts:
        fh.write(f'v {x:.5f} {y:.5f} {z:.5f}\n')
    for c in caras:
        fh.write('f ' + ' '.join(str(nuevo[i] + 1) for i in c) + '\n')
print(len(pts), 'vertices', len(caras), 'caras, escala', round(s, 4))
