# Mapas de normales de tejido, repetibles y procedurales (sin descargas). Uso: python3 texturas_tela.py <carpeta>
# Cada textura representa ~6 cm de tela (cube_size de la proyección UV en generar_prendas.py).
import sys, os
import numpy as np
from PIL import Image

N = 512
SAL = sys.argv[1]
os.makedirs(SAL, exist_ok=True)
y, x = np.mgrid[0:N, 0:N] / N  # 0..1, repetible
rng = np.random.default_rng(7)


def ruido(frec):
    """Ruido periódico: filtra ruido blanco en frecuencia (bajo `frec` ciclos por tesela)."""
    f = np.fft.fft2(rng.standard_normal((N, N)))
    fy, fx = np.meshgrid(np.fft.fftfreq(N) * N, np.fft.fftfreq(N) * N, indexing='ij')
    f *= np.exp(-(fx ** 2 + fy ** 2) / (2 * frec ** 2))
    r = np.real(np.fft.ifft2(f))
    return (r - r.mean()) / (r.std() + 1e-9)


def normal(h, fuerza):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * fuerza
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * fuerza
    n = np.dstack([-gx, gy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8))


tw = 2 * np.pi
telas = {
    # Punto de camiseta: columnas de puntos en V (~40 por tesela)
    'jersey': (np.abs(np.sin(tw * 40 * x + 0.5 * np.sign(np.sin(tw * 50 * y)))) * 0.8 + 0.15 * ruido(60), 6),
    # Felpa: superficie mullida, ruido suave + grano fino
    'felpa': (0.7 * ruido(14) + 0.35 * ruido(90), 4),
    # Canalé 1x1: costillas verticales marcadas
    'canale': (np.abs(np.sin(tw * 22 * x)) ** 0.6 + 0.1 * ruido(80), 10),
    # Denim: sarga diagonal 3x1 + irregularidad del hilo
    'denim': (np.sin(tw * 60 * (x + y)) + 0.35 * np.sin(tw * 120 * y) + 0.5 * ruido(30), 5),
    # Nailon ripstop: cuadrícula fina
    'nailon': ((np.abs(np.sin(tw * 12 * x)) < 0.08) + (np.abs(np.sin(tw * 12 * y)) < 0.08) + 0.2 * ruido(120), 3),
    # Polipiel: granulado tipo poro
    'cuero': (0.6 * ruido(45) + 0.4 * np.abs(ruido(18)), 5),
    # Plumífero: nailon liso con arrugas suaves
    'plumon': (0.8 * ruido(6) + 0.1 * ruido(100), 3),
}
for nombre, (h, fuerza) in telas.items():
    normal(h.astype(np.float64), fuerza).save(os.path.join(SAL, f'{nombre}.png'))
print('texturas:', ', '.join(telas))
