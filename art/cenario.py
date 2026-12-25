"""Peças do cenário: alvenaria irregular, lajes, pilares, arcos e adereços, com pintura à mão em um único atlas.

Uso: python3 art/cenario.py && npm run art
As medidas seguem as peças antigas, porque a colisão do jogo não muda. Tudo em metros, y para cima.
"""
import io, json, os, struct
from multiprocessing import Pool
import bpy  # noqa: F401 — traz o mathutils
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image

SAIDA = os.environ.get('ARTE_SAIDA', os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), '.cache/arte'))
def hx(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * np.clip(t, 0, 1)[..., None]
INK, SHADE = hx('#191624'), hx('#4a3f78')

# ---------------------------------------------------------------- ruído periódico

def pnoise(x, y, fx, fy, seed):
    """Ruído de valor que se repete a cada célula: x e y de 0 a 1, fx e fy inteiros."""
    g = np.random.RandomState(seed).rand(fy, fx); X, Y = x * fx, y * fy; i, j = np.floor(X).astype(int), np.floor(Y).astype(int); u, v = X - i, Y - j
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v); a = lambda dj, di: g[(j + dj) % fy, (i + di) % fx]
    return (a(0, 0) * (1 - u) + a(0, 1) * u) * (1 - v) + (a(1, 0) * (1 - u) + a(1, 1) * u) * v
def pfbm(x, y, fx, fy, seed, oct=4): return sum(pnoise(x, y, fx << k, fy << k, seed + k * 7) * .5 ** k for k in range(oct)) / sum(.5 ** k for k in range(oct))
def grid(n, m=None):
    m = m or n; return np.meshgrid((np.arange(n) + .5) / n, 1 - (np.arange(m) + .5) / m)  # y cresce para cima
def blur(a, r):
    for ax in (0, 1):
        k = np.arange(-r, r + 1); w = np.exp(-(k / (r * .5)) ** 2); w /= w.sum(); a = sum(np.roll(a, int(s), ax) * c for s, c in zip(k, w))
    return a
def posterize(v, n, soft=.35):
    q = v * n; f = np.floor(q); return (f + smooth(.5 - soft / 2, .5 + soft / 2, q - f)) / n

# ---------------------------------------------------------------- alvenaria: o mesmo desenho vira pintura e malha

def layout(seed, rows, wmin, wmax, size=4., jit=.022, half=.5, high=.09):
    """Fiadas de blocos. Nas fiadas ímpares um bloco atravessa a borda, igual em todas as variantes, então a emenda some."""
    rng = np.random.RandomState(seed); out = []; y = 0.
    for r, h in enumerate(rows):
        edge = np.random.RandomState(1000 + r * 13); odd = r % 2; xs = [half if odd else 0.]; end = size - (half if odd else 0.)
        while True:
            w = rng.uniform(wmin, wmax); rest = end - xs[-1]
            if rest < wmin * 1.75: xs.append(end); break
            xs.append(min(xs[-1] + w, end - wmin * .8))
        cells = [(a, b, rng) for a, b in zip(xs[:-1], xs[1:])]
        shared = dict(c=edge.rand(4), z=edge.uniform(.2, .5) * high)
        if odd: cells = [(-half, half, None)] + cells + [(size - half, size + half, None)]
        for a, b, g in cells:
            if g is None: out.append(dict(q=np.array([[a, y], [b, y], [b, y + h], [a, y + h]]), whole=False, **shared)); continue
            j = g.uniform(-jit, jit, (4, 2)); q = np.array([[a, y], [b, y], [b, y + h], [a, y + h]]) + j
            if a <= 0: q[[0, 3], 0] = 0
            if b >= size: q[[1, 2], 0] = size
            out.append(dict(q=q, whole=a > 0 and b < size, c=g.rand(4), z=g.rand() ** 1.6 * high))
        y += h
    return out

def inside(q, X, Y):
    d = np.full(X.shape, 9.)
    for k in range(4):
        a, b = q[k], q[(k + 1) % 4]; e = (b - a) / np.linalg.norm(b - a); d = np.minimum(d, (X - a[0]) * -e[1] + (Y - a[1]) * e[0])
    return d

STONES = [hx(c) for c in ('#68747f', '#5e6a76', '#6c7079', '#756f69', '#615f73', '#66757a')]
def masonry(blocks, seed, n=1024, size=4., gap=.007, floor=False, crack=None, joint='#24212f', bright=1.):
    x, y = grid(n); X, Y = x * size, y * size; k = int(size)
    wx, wy = (pfbm(x, y, 6 * k, 6 * k, 31, 3) - .5) * .055, (pfbm(x, y, 6 * k, 6 * k, 37, 3) - .5) * .055
    d = np.full(X.shape, -1.); bid = np.zeros(X.shape, int)
    for i, b in enumerate(blocks):
        q = b['q']; box = (X > q[:, 0].min() - .1) & (X < q[:, 0].max() + .1) & (Y > q[:, 1].min() - .1) & (Y < q[:, 1].max() + .1)
        t = np.where(box, inside(q, X + wx, Y + wy), -1.); w = t > d; d = np.where(w, t, d); bid = np.where(w, i, bid)
    d = d - gap; Z = np.array([b['z'] for b in blocks])[bid]; C = np.array([b['c'] for b in blocks])[bid]
    # Cantos lascados: mordidas onde o ruído é alto, perto da borda.
    chip = smooth(.56, .74, pfbm(x, y, 5 * k, 5 * k, 53, 3)) * (.045 if floor else .075); d = d - chip * smooth(.12, 0, d)
    bevel = smooth(0, .055, d); face = pfbm(x, y, 3 * k, 3 * k, 61, 5)
    H = bevel * (.05 + Z) + (face - .5) * .05 * bevel
    if crack is not None: c = crack(X, Y); H = H - smooth(.05, 0, c) * .08; bevel = bevel * smooth(.004, .02, c)
    s = size / n; gx, gy = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / (2 * s), (np.roll(H, 1, 0) - np.roll(H, -1, 0)) / (2 * s)
    # Pedra talhada: planos largos de pincel, em poucos tons.
    strokes = pfbm((x * 1.0 + y * 1.0) % 1, (y - x) % 1, 5 * k, 2 * k, 71, 4); plane = posterize(np.clip(.5 + (face - .5) * 1.5 + (strokes - .5) * 1.1, 0, .999), 5)
    base = STONES[0] * 0 + np.array(STONES)[(C[..., 0] * 5.999).astype(int)]
    col = base * (.86 + .24 * C[..., 1])[..., None] * (.72 + .56 * plane)[..., None]
    col = mix(col, col * hx('#8a7f9c') * 1.45, smooth(.5, .8, pfbm(x, y, 2, 2, 83, 4)) * .55)       # manchas frias
    col = mix(col, col * .55 + hx('#7a5638') * .16, smooth(.62, .8, pfbm(x, y, 3, 2, 91, 4)) * .55)  # terra e ferrugem
    if not floor:
        drip = pfbm(x, y * .999, 26, 2, 97, 3); col = mix(col, col * hx('#5a6474') * 1.15, smooth(.56, .72, drip) * .45)
        light = np.clip((-gx * .45 + -gy * .9) * 1.1, -1, 1)
    else: light = np.clip(np.hypot(gx, gy) * .55 * smooth(.09, .02, np.abs(d - .035)), 0, 1)
    brush = .45 + .75 * pnoise(x, y, 24 * k, 24 * k, 101)
    col = col * (1 + .85 * np.minimum(light, 0))[..., None]; col = mix(col, col * 1.45 + hx('#a9b4c4') * .16, np.maximum(light, 0) * brush * (.65 if floor else 1.15))
    # Aresta gasta: fio claro logo depois do chanfro, falhado como pincel seco.
    dry = smooth(.44, .6, pfbm(x, y, 9 * k, 9 * k, 107, 3)); col = mix(col, col * 1.5 + .05, smooth(.022, 0, np.abs(d - .046)) * dry * (.62 if not floor else .24) * smooth(-.35, .15, light))
    ao = np.clip((blur(H, max(2, n // 64)) - H) * 13, 0, 1); col = mix(col, col * SHADE * 1.25, ao * .8)
    if not floor:
        cast = np.zeros_like(H)
        for t in range(1, 9): cast = np.maximum(cast, np.roll(np.roll(H, t * 2, 0), t, 1) - H - t * .008)
        col = mix(col, col * SHADE * 1.2, smooth(.01, .05, cast) * .75)
    j = hx(joint) * (.8 + .5 * pfbm(x, y, 8 * k, 8 * k, 113, 3))[..., None]; col = mix(j, col, smooth(-.004, .012, d))
    ink = smooth(.012, .002, np.abs(d - .002)) * smooth(.38, .55, pnoise(x, y, 5 * k, 5 * k, 119)); col = mix(col, INK, ink * .75)
    # Fissuras finas.
    v = np.abs(pfbm(x, y, 2 * k, 2 * k, 127, 5) - .5); col = mix(col, INK * 1.1, smooth(.0075, .002, v) * smooth(.55, .66, pnoise(x, y, k, k, 131)) * bevel * .8)
    if crack is not None: col = mix(col, INK * .8, smooth(.026, .008, c)); col = mix(col, col * 1.35 + .03, smooth(.012, 0, np.abs(c - .036)) * .55)
    return np.clip(col * bright, 0, 1)

# ---------------------------------------------------------------- outros materiais

def wood(n, planks, seed, base=('#7a5236', '#6a4630', '#865c3c', '#5e4234'), gap=.035, worn=.5):
    x, y = grid(n); u = x * planks; i = np.floor(u).astype(int); f = u - i; rng = np.random.RandomState(seed); C = np.array([hx(base[k]) * v for k, v in zip(rng.randint(0, len(base), planks), rng.uniform(.82, 1.12, planks))])[i]
    off = rng.rand(planks)[i]; yy = (y + off) % 1; bend = (pnoise(x, yy, planks, 3, seed + 3) - .5) * .5
    gr = pnoise((f + bend * .25) % 1, yy, 9, 5, seed + 5) * .5 + pnoise(x, yy, planks * 14, 5, seed + 9) * .5; plane = posterize(np.clip(gr * 1.2 - .1, 0, .999), 4)
    col = C * (.70 + .58 * plane)[..., None]; k = np.abs(gr - .52); col = mix(col, col * .5, smooth(.035, .008, k) * .75)
    col = mix(col, col * .62 + hx('#4c4a56') * .22, smooth(.52, .72, pfbm(x, y, 3, 3, seed + 11)) * worn)
    e = np.minimum(f, 1 - f); col = mix(col, col * 1.5 + .05, smooth(gap * 2.6, gap * 1.6, np.abs(f - gap * 1.6) + gap) * .45); col = mix(col, INK * 1.1, smooth(gap, gap * .35, e))
    return np.clip(col, 0, 1)
def metal(n, seed, dark, lit, rust, amount=.5):
    x, y = grid(n); h = pfbm(x, y, 4, 4, seed, 5); st = pfbm((x + y) % 1, (y - x) % 1, 6, 3, seed + 5, 3); p = posterize(np.clip(h * .7 + st * .5 - .1, 0, .999), 5)
    col = hx(dark) + (hx(lit) - hx(dark)) * p[..., None]; r = smooth(.5, .68, pfbm(x, y, 3, 3, seed + 9, 5)); col = mix(col, hx(rust) * (.6 + .8 * h)[..., None], r * amount)
    pit = smooth(.70, .78, pfbm(x, y, 14, 14, seed + 13, 2)); col = mix(col, col * .5, pit * .7); s = np.abs(pfbm(x, y, 2, 9, seed + 17, 3) - .5); return np.clip(mix(col, col * 1.5 + .06, smooth(.008, .002, s) * .18), 0, 1)
def dirt(n, seed):
    x, y = grid(n); h = pfbm(x, y, 4, 4, seed, 6); p = posterize(np.clip(h * 1.5 - .25, 0, .999), 5); col = mix(np.tile(hx('#3f3a40'), (n, n, 1)), hx('#6d6157'), p); rng = np.random.RandomState(seed)
    col = mix(col, hx('#3a4650'), smooth(.52, .7, pfbm(x, y, 2, 2, seed + 3)) * .6)
    # Pedrinhas soltas, com sombra e topo claro.
    for _ in range(230):
        cx, cy, r = rng.rand(), rng.rand(), rng.uniform(.004, .017) * (1 + (rng.rand() > .9)); a = rng.uniform(0, 3); dx, dy = (x - cx + .5) % 1 - .5, (y - cy + .5) % 1 - .5
        X, Y = dx * np.cos(a) + dy * np.sin(a), (-dx * np.sin(a) + dy * np.cos(a)) * 1.45; t = np.arctan2(Y, X); d = r * (1 + .16 * np.sin(t * 3 + a) + .1 * np.sin(t * 5)) - np.hypot(X, Y); c = STONES[rng.randint(6)] * rng.uniform(.75, 1.1)
        sh = r * 1.25 - np.hypot(dx + r * .1, dy + r * .45); col = mix(col, INK * 1.2, smooth(-.002, .004, sh) * .7); col = mix(col, c * (.82 + .38 * smooth(-.4 * r, .5 * r, dy))[..., None], smooth(0, .002, d))
    return np.clip(col, 0, 1)
def cloth(n, m, base, seed, emblem=False):
    x, y = grid(n, m); f = pfbm(x, y, 7, 2, seed, 3); p = posterize(np.clip(f * 1.5 - .25, 0, .999), 4); col = np.tile(hx(base), (m, n, 1)) * (.6 + .72 * p)[..., None]; col = mix(col, col * .6 + hx('#4a4038') * .15, smooth(.5, .7, pfbm(x, y, 3, 5, seed + 5)) * .7)
    if emblem:
        # Roda partida e fuso do Conclave, em ouro gasto.
        X, Y = (x - .5) * n / m * 2.0, (y - .60) * 2.0; r = np.hypot(X, Y); a = np.arctan2(Y, X); g = smooth(.024, .014, np.abs(r - .33)) * (np.abs(np.angle(np.exp(1j * (a + .9)))) > .38); g = np.maximum(g, smooth(.016, .009, np.abs(r - .21)))
        for k in range(8): t = k * np.pi / 4 + .2; g = np.maximum(g, smooth(.017, .009, np.abs(X * np.sin(t) - Y * np.cos(t))) * (r > .21) * (r < .33))
        g = np.maximum(g, smooth(.004, -.004, np.abs(X) - .05 * np.clip(1 - np.abs(Y) / .56, 0, 1))); g = np.maximum(g, smooth(.012, .007, np.abs(np.abs(x - .5) - .43)) * (y > .1)); wear = smooth(.36, .5, pfbm(x, y, 12, 20, seed + 8, 3)); col = mix(col, hx('#b8924c') * (.6 + .6 * p)[..., None], g * wear)
    return np.clip(mix(col, INK, smooth(.03, .005, np.minimum(x, 1 - x)) * .6), 0, 1)
def papers(n, seed):
    """Registros de descartados: folhas com linhas, selo e canto rasgado."""
    x, y = grid(n); col = np.tile(INK * 1.3, (n, n, 1)); rng = np.random.RandomState(seed)
    for k in range(4):
        X, Y = (x * 2) % 1, (y * 2) % 1; here = ((x * 2).astype(int) + 2 * (y * 2).astype(int)) == k; d = np.minimum(np.minimum(X, 1 - X), np.minimum(Y, 1 - Y)) - .03 - .035 * pfbm(x, y, 12, 12, seed + k, 3); c = mix(np.tile(hx('#b9a57f'), (n, n, 1)), hx('#7d6648'), smooth(.4, .75, pfbm(x, y, 4, 4, seed + 9 + k)))
        ln = smooth(.012, .006, np.abs((Y * 9) % 1 - .5) / 9) * (X > .16) * (X < .55 + .3 * pnoise(x, y, 2, 18, seed + k)) * (Y > .22) * (Y < .86); c = mix(c, hx('#3b2f35'), ln * .8); s = np.hypot(X - .7, Y - .2); c = mix(c, hx('#8e2f30'), smooth(.1, .09, s)); c = mix(c, hx('#c05a4a'), smooth(.012, .006, np.abs(s - .06))); col = np.where(here[..., None], mix(col, c, smooth(0, .01, d)), col)
    return col
def flat(n, c, seed, amt=.3):
    x, y = grid(n); p = posterize(np.clip(pfbm(x, y, 3, 3, seed), 0, .999), 4); return np.clip(hx(c) * (1 - amt + 2 * amt * p)[..., None], 0, 1)

WALL_ROWS = (.62, .56, .54, .60, .52, .58, .58)
FLOOR_ROWS = (1.05, .86, 1.17, .92)
WALLS = [layout(s, WALL_ROWS, .62, 1.25) for s in (3, 14, 27, 41)]
RUIN = layout(58, WALL_ROWS, .55, 1.05)
FLOORS = [layout(s, FLOOR_ROWS, .8, 1.55, jit=.03, high=.045) for s in (5, 19, 33)]
DRUM = layout(77, (.5,) * 8, .5, .8, jit=.012, high=.03)
def fracture(X, Y):
    """Rachadura da parede falsa: do chão ao alto, com dois galhos."""
    w = lambda t, a, b: a * np.sin(t * 3.1 + b) + a * .6 * np.sin(t * 7.7 + b * 2) + a * .35 * np.sin(t * 17 + b)
    d = np.abs(X - 2.05 - w(Y, .22, .4)) * .8 + np.clip(Y - 3.5, 0, 9); e = np.abs(Y - 1.5 - (X - 2) * .7 - w(X, .1, 1.)) * .8 + np.clip(1.95 - X, 0, 9) + np.clip(X - 3.4, 0, 9); f = np.abs(Y - 2.3 + (X - 2) * .8 - w(X, .1, 2.2)) * .8 + np.clip(X - 2.2, 0, 9) + np.clip(.6 - X, 0, 9); return np.minimum(d, np.minimum(e, f))

def gouges(X, Y):
    """Marcas do machado de Cravo no piso da arena: riscos fundos em arco e um golpe em cheio."""
    d = np.full(X.shape, 9.)
    for cx, cy, r, a0, a1 in ((.2, -.6, 3.1, .5, 1.25), (.3, -.7, 3.45, .55, 1.1), (4.6, 1.2, 2.6, 2.3, 3.1)):
        t = np.arctan2(Y - cy, X - cx); out = np.maximum(np.maximum(a0 - t, t - a1), 0) * r; d = np.minimum(d, np.abs(np.hypot(X - cx, Y - cy) - r) + out + .02 * np.abs(t - (a0 + a1) / 2) / (a1 - a0) * 2)
    for a in (.3, 1.5, 2.4, 3.7, 5.1): u, v = X - 1.25, Y - 2.75; s, w = u * np.cos(a) + v * np.sin(a), -u * np.sin(a) + v * np.cos(a); d = np.minimum(d, np.abs(w + .04 * np.sin(s * 14 + a)) + np.maximum(np.maximum(-s, s - .55), 0) + .03 * s)
    return d

# ---------------------------------------------------------------- atlas: nome -> (x, y, largura, altura em px; metros na largura e na altura)
ATLAS, PAD = 2048, 6
REG = {**{f'wall{i}': (i * 512, 0, 512, 512, 4, 4) for i in range(4)}, **{f'floor{i}': (i * 512, 512, 512, 512, 4, 4) for i in range(3)}, 'floor3': (1536, 1536, 512, 512, 4, 4), 'dirt': (1536, 512, 512, 512, 4, 4),
  'cut': (0, 1024, 512, 512, 4, 4), 'wood': (512, 1024, 512, 512, 2, 2), 'deck': (1024, 1024, 512, 512, 4, 4), 'ruin': (1536, 1024, 512, 512, 4, 4),
  'drum': (0, 1536, 512, 512, 4, 4), 'iron': (512, 1536, 256, 256, 1, 1), 'bronze': (768, 1536, 256, 256, 1, 1), 'banner': (512, 1792, 256, 256, 1, 2), 'paper': (768, 1792, 256, 256, .8, .8),
  'linen': (1024, 1536, 256, 256, 1.5, 1.5), 'dark': (1280, 1536, 128, 128, 1, 1), 'wax': (1408, 1536, 128, 128, .5, .5), 'gold': (1280, 1664, 128, 128, .5, .5), 'bone': (1408, 1664, 128, 128, .5, .5),
  'stoneedge': (1024, 1792, 256, 64, 2, .2), 'woodedge': (1024, 1856, 256, 64, 2, .2), 'ironedge': (1024, 1920, 256, 64, 2, .2), 'ember': (1024, 1984, 128, 64, .5, .2), 'rope': (1152, 1984, 128, 64, .5, .2)}
EDGE = dict(cut='stoneedge', drum='stoneedge', wood='woodedge', deck='woodedge', iron='ironedge', bronze='ironedge')
CUT = [dict(q=np.array([[-1., -1], [5, -1], [5, 5], [-1, 5]]), c=np.array([.05, .6, 0, 0]), z=0.)]  # pedra lisa, sem junta
def strip(a, b):
    x, y = grid(512); h = pfbm(x, y, 12, 2, 7, 4); return mix(np.tile(hx(a), (512, 512, 1)), hx(b), posterize(np.clip(h * 1.5 - .25, 0, .999), 4))
PAINT = {**{f'wall{i}': lambda i=i: masonry(WALLS[i], 7 + i) for i in range(4)}, **{f'floor{i}': lambda i=i: masonry(FLOORS[i], 17 + i, floor=True, joint='#34313d', bright=.95) for i in range(3)}, 'floor3': lambda: masonry(FLOORS[1], 18, floor=True, joint='#34313d', bright=.93, crack=gouges), 'dirt': lambda: dirt(1024, 5),
  'ruin': lambda: masonry(RUIN, 21, crack=fracture, bright=1.05), 'cut': lambda: masonry(CUT, 31, bright=1.12), 'drum': lambda: masonry(DRUM, 33, bright=1.05), 'wood': lambda: wood(1024, 8, 3), 'deck': lambda: wood(1024, 12, 9, base=('#5f4a3e', '#54423a', '#6a5244', '#4b3f3e'), worn=.7),
  'iron': lambda: metal(512, 3, '#2b2d3a', '#747d90', '#7a4a30', .55), 'bronze': lambda: metal(512, 13, '#4a3324', '#b08a4e', '#3f6a62', .4), 'banner': lambda: cloth(512, 512, '#6e2c3a', 7, True), 'paper': lambda: papers(512, 5), 'linen': lambda: cloth(512, 512, '#8a8070', 23),
  'dark': lambda: flat(256, '#17151f', 3, .25), 'wax': lambda: flat(256, '#d8c59a', 5, .16), 'gold': lambda: metal(256, 23, '#8a5a22', '#ffd977', '#6a4020', .3), 'bone': lambda: flat(256, '#b8ab8e', 9, .22), 'ember': lambda: flat(256, '#ff8a34', 11, .3), 'rope': lambda: wood(256, 10, 4, base=('#8f7a58', '#7c6848'), gap=.12),
  'stoneedge': lambda: strip('#6d7a88', '#a9b3be'), 'woodedge': lambda: strip('#75503a', '#b07e54'), 'ironedge': lambda: strip('#5a6274', '#a2abbc')}
def swatch(k):
    _, _, w, h, _, _ = REG[k]; a = Image.fromarray((np.clip(PAINT[k](), 0, 1) ** .96 * 255).astype(np.uint8)).resize((w - 2 * PAD, h - 2 * PAD), Image.LANCZOS); return np.pad(np.asarray(a), ((PAD, PAD), (PAD, PAD), (0, 0)), 'edge')
def atlas(done):
    im = Image.new('RGB', (ATLAS, ATLAS), (30, 27, 40))
    for k, a in done.items(): im.paste(Image.fromarray(a), REG[k][:2])
    return im
def uv(mat, s, t):
    """Metros dentro da região -> coordenada do atlas (v para baixo, como no glTF)."""
    x, y, w, h, mw, mh = REG[mat]; s, t = np.asarray(s, float) / mw, np.asarray(t, float) / mh; return np.stack([(x + PAD + np.clip(s, 0, 1) * (w - 2 * PAD)) / ATLAS, (y + PAD + (1 - np.clip(t, 0, 1)) * (h - 2 * PAD)) / ATLAS], -1)

# ---------------------------------------------------------------- malha

class Kit:
    def __init__(s, seed=1): s.V, s.N, s.U, s.F, s.n, s.r, s.M = [], [], [], [], 0, np.random.RandomState(seed), [np.eye(4)]
    def add(s, V, N, U, F):
        m = s.M[-1]; s.V.append(np.asarray(V, float) @ m[:3, :3].T + m[:3, 3]); n = np.asarray(N, float) @ np.linalg.inv(m[:3, :3]); s.N.append(n / np.maximum(1e-9, np.linalg.norm(n, axis=1, keepdims=True))); s.U.append(U); s.F.append(np.asarray(F, int).reshape(-1, 3) + s.n); s.n += len(V)
    def at(s, x=0, y=0, z=0, ry=0, rx=0, rz=0, k=1.):
        """Contexto de posição: with kit.at(...)."""
        a, b, c = ry, rx, rz; R = lambda i, j, t: (lambda m: (m.__setitem__((i, i), np.cos(t)), m.__setitem__((j, j), np.cos(t)), m.__setitem__((i, j), -np.sin(t)), m.__setitem__((j, i), np.sin(t)), m)[-1])(np.eye(4))
        m = np.eye(4); m[:3, 3] = (x, y, z); s.M.append(s.M[-1] @ m @ R(2, 0, a) @ R(1, 2, b) @ R(0, 1, c) @ np.diag([k, k, k, 1])); return s
    def __enter__(s): return s
    def __exit__(s, *_): s.M.pop()
    def quad(s, P, mat, st=None, normal=None, sub=(1, 1)):
        """Quatro cantos em volta, vistos de fora no sentido anti-horário; st são as coordenadas em metros dos cantos."""
        P = np.asarray(P, float); N = np.cross(P[1] - P[0], P[3] - P[0]); N = N / np.linalg.norm(N) if normal is None else np.asarray(normal, float)
        if st is None:
            w, h = (np.linalg.norm(P[1] - P[0]) + np.linalg.norm(P[2] - P[3])) / 2, (np.linalg.norm(P[3] - P[0]) + np.linalg.norm(P[2] - P[1])) / 2; mw, mh = REG[mat][4:]; k = min(1, mw / w, mh / h); w, h = w * k, h * k; a, b = s.r.rand() * (mw - w), s.r.rand() * (mh - h); st = [(a, b), (a + w, b), (a + w, b + h), (a, b + h)]
        st = np.asarray(st, float); nu, nv = sub; g = [((1 - i / nu) * (1 - j / nv), i / nu * (1 - j / nv), i / nu * j / nv, (1 - i / nu) * j / nv) for j in range(nv + 1) for i in range(nu + 1)]; W = np.array(g); V = W @ P; Q = W @ st
        nn = np.tile(N, (len(V), 1)) if N.ndim == 1 else W @ N; F = [t for j in range(nv) for i in range(nu) for a in [j * (nu + 1) + i] for t in ((a, a + 1, a + nu + 2), (a, a + nu + 2, a + nu + 1))]; s.add(V, nn, uv(mat, Q[:, 0], Q[:, 1]), F)
    def box(s, c, size, mat, ch=.03, skip='', along=None, sub=1):
        """Caixa chanfrada: a aresta usa a faixa clara do material. `along` vira o veio da madeira para o eixo dado."""
        c, h = np.asarray(c, float), np.asarray(size, float) / 2; ch = min(ch, h.min() * .8); ed = EDGE.get(mat); I = h - ch
        ax = {'x': 0, 'y': 1, 'z': 2}
        for a in range(3):
            for sg in (-1, 1):
                if ('+' if sg > 0 else '-') + 'xyz'[a] in skip.split(): continue
                u, v = [(2, 1), (0, 2), (0, 1)][a]; e = np.zeros((4, 3)); e[:, a] = sg * h[a]; k = np.array([(-1, -1), (1, -1), (1, 1), (-1, 1)]); 
                if np.cross(np.eye(3)[u], np.eye(3)[v])[a] * sg < 0: k = k[:, :] * [-1, 1]
                e[:, u], e[:, v] = k[:, 0] * I[u], k[:, 1] * I[v]; st = None
                if along is not None and ax[along] == u:
                    w, l = 2 * I[v], 2 * I[u]; mw, mh = REG[mat][4:]; f = min(1, mw / w, mh / l); a0, b0 = s.r.randint(0, max(1, int((mw - w * f) / .25) + 1)) * .25, s.r.rand() * (mh - l * f); st = [(a0 + (kk[1] + 1) / 2 * w * f, b0 + (kk[0] + 1) / 2 * l * f) for kk in k]
                    st = [(min(q[0], mw), q[1]) for q in st]
                s.quad(c + e, mat, st, sub=(max(1, int(np.ceil(2 * I[u] / sub))), max(1, int(np.ceil(2 * I[v] / sub)))) if sub < .5 or sub < 1.01 and max(h) > .8 else (1, 1))
        if ch <= .004: return
        for a in range(3):  # 12 arestas
            u, v = (a + 1) % 3, (a + 2) % 3
            for su in (-1, 1):
                for sv in (-1, 1):
                    nm = [('+' if su > 0 else '-') + 'xyz'[u], ('+' if sv > 0 else '-') + 'xyz'[v]]
                    if any(q in skip.split() for q in nm): continue
                    P = np.zeros((4, 3)); P[:, a] = [-I[a], I[a], I[a], -I[a]]; P[:2, u], P[:2, v], P[2:, u], P[2:, v] = su * h[u], sv * I[v], su * I[u], sv * h[v]; nu, nv = np.eye(3)[u] * su, np.eye(3)[v] * sv; N = np.array([nu, nu, nv, nv])
                    if np.dot(np.cross(P[1] - P[0], P[3] - P[0]), nu + nv) < 0: P, N = P[::-1], N[::-1]
                    s.quad(c + P, ed or mat, None, N)
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    nm = [('+' if q > 0 else '-') + 'xyz'[k] for k, q in enumerate((sx, sy, sz))]
                    if any(q in skip.split() for q in nm): continue
                    S = np.array([sx, sy, sz]); P = np.array([S * [h[0], I[1], I[2]], S * [I[0], h[1], I[2]], S * [I[0], I[1], h[2]]]); 
                    if sx * sy * sz < 0: P = P[::-1]
                    s.add(c + P, np.tile(S / 3 ** .5, (3, 1)), uv(ed or mat, [.1, .15, .1], [.1, .1, .15]), [(0, 1, 2)])
    def lathe(s, prof, n, mat, step=None, phase=0., arc=(0, 1), cap=True, smoothn=True):
        """Perfil (raio, y) girado; `step` é a largura da textura por gomo, em metros."""
        prof = [np.array(p, float) for p in prof]; mw, mh = REG[mat][4:]; A = 2 * np.pi * np.linspace(arc[0], arc[1], n + 1) + phase; L = np.concatenate([[0], np.cumsum([np.linalg.norm(b - a) for a, b in zip(prof[:-1], prof[1:])])]); kv = min(1, mh / max(L[-1], 1e-6)); t0 = s.r.rand() * (mh - L[-1] * kv); step = step or min(2 * np.pi * max(p[0] for p in prof) / n, mw / 2); slots = max(1, int(mw / step + 1e-6))
        for i in range(n):
            a, b = A[i], A[i + 1]; o = (i % slots) * step; m = (a + b) / 2
            for j in range(len(prof) - 1):
                p, q = prof[j], prof[j + 1]; d = q - p; nr, ny = d[1], -d[0]; k = np.hypot(nr, ny) + 1e-9; nr, ny = nr / k, ny / k; na, nb = (a, b) if smoothn else (m, m)
                P = [[p[0] * np.sin(a), p[1], p[0] * np.cos(a)], [p[0] * np.sin(b), p[1], p[0] * np.cos(b)], [q[0] * np.sin(b), q[1], q[0] * np.cos(b)], [q[0] * np.sin(a), q[1], q[0] * np.cos(a)]]; N = [[nr * np.sin(na), ny, nr * np.cos(na)], [nr * np.sin(nb), ny, nr * np.cos(nb)], [nr * np.sin(nb), ny, nr * np.cos(nb)], [nr * np.sin(na), ny, nr * np.cos(na)]]
                U = uv(mat, [o, o + step, o + step, o], [t0 + L[j] * kv] * 2 + [t0 + L[j + 1] * kv] * 2); tri = [(0, 1, 2), (0, 2, 3)]
                if p[0] < 1e-6: tri = [(0, 2, 3)]
                elif q[0] < 1e-6: tri = [(0, 1, 2)]
                s.add(P, N, U, tri)
    def rock(s, c, r, mat='cut', seed=None):
        """Pedra solta: icosaedro amassado, com faces planas."""
        g = np.random.RandomState(s.r.randint(1 << 30) if seed is None else seed); t = (1 + 5 ** .5) / 2; V = np.array([(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]) / np.hypot(1, t); V = V * g.uniform(.72, 1.12, (12, 1)) * np.asarray(r) + np.asarray(c)
        for f in [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]:
            P = V[list(f)]; N = np.cross(P[1] - P[0], P[2] - P[0]); N /= np.linalg.norm(N)
            if P[:, 1].max() < .02: continue
            a, b = s.r.rand(2) * 3; w = np.max(np.abs(r)); s.add(P, np.tile(N, (3, 1)), uv(mat, [a, a + w, a + w / 2], [b, b, b + w]), [(0, 1, 2)])
    def chain(s, x, y0, y1, z, link=.13):
        """Elos alternados, chatos: de longe leem como corrente e custam pouco."""
        for i in range(int((y1 - y0) / (link * .8))):
            with s.at(x, y1 - (i + .5) * link * .8, z, ry=(i % 2) * np.pi / 2 + .3): s.box((0, 0, 0), (link * .62, link, link * .2), 'iron', 0, skip='+y -y')
    def done(s): V, N, U, F = map(np.concatenate, (s.V, s.N, s.U, s.F)); return V, N, U, F

def occlude(V, N, F, ground=True, rays=48, reach=1.1):
    """Oclusão por vértice contra a própria peça e o chão."""
    T = BVHTree.FromPolygons([Vector(v) for v in V], [tuple(map(int, f)) for f in F]); g = np.random.RandomState(1); D = g.normal(size=(rays, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); out = np.ones(len(V)); seen = {}
    for i, (v, n) in enumerate(zip(V, N)):
        key = (tuple(np.round(v, 3)), tuple(np.round(n, 2)))
        if key in seen: out[i] = seen[key]; continue
        d = D * np.where(D @ n < 0, -1, 1)[:, None]; w = d @ n; hit = 0.; o = Vector(v + n * .02)
        for e, k in zip(d, w):
            t = T.ray_cast(o, Vector(e), reach)[3]; h = 0 if t is None else 1 - t / reach
            if ground and e[1] < -1e-3 and v[1] > -.02: t2 = (max(v[1], 0) + .02) / -e[1]; h = max(h, (1 - t2 / reach) * .8 if t2 < reach else 0)
            hit += h * k
        out[i] = seen[key] = 1 - hit / w.sum()
    return np.clip(out, 0, 1)

# ---------------------------------------------------------------- peças

FACE = .36
def face(K, blocks, mat, z, back=False, keep=9, hole=None, rows=7, cols=5):
    """Um lado da parede: pano de fundo em grade e os blocos mais salientes como volume."""
    sg = -1 if back else 1; P = lambda u, y, d: (sg * (u - 2), y, sg * (z + d)); Y = np.concatenate([[0], np.cumsum(WALL_ROWS)]) if rows == 7 else np.linspace(0, 4, rows + 1); X = np.linspace(0, 4, cols + 1)
    for y0, y1 in zip(Y[:-1], Y[1:]):
        for x0, x1 in zip(X[:-1], X[1:]):
            if hole and hole(x0, x1, y0, y1): continue
            K.quad([P(x0, y0, 0), P(x1, y0, 0), P(x1, y1, 0), P(x0, y1, 0)], mat, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)])
    top = sorted([b for b in blocks if b['whole'] and b['q'][:, 1].max() < 3.72 and not (hole and hole(b['q'][:, 0].min(), b['q'][:, 0].max(), b['q'][:, 1].min(), b['q'][:, 1].max()))], key=lambda b: -b['z'])[:keep]
    for b in top: relief(K, b['q'], mat, P, .03 + b['z'] * .9)
def relief(K, q, mat, P, h, bev=.05, tilt=0.):
    c = q.mean(0); o = c + (q - c) * (1 - .012 / np.abs(q - c).max(0)); i = np.array([a + np.sign(c - a) * bev for a in o]); t = np.array([0, tilt, tilt * .6, 0]); 
    A = np.array([P(*a, 0) for a in o]); B = np.array([P(*a, h + dt) for a, dt in zip(i, t)]); K.quad(B, mat, i); f = np.cross(B[1] - B[0], B[3] - B[0]); f /= np.linalg.norm(f)
    for k in range(4):
        m = (k + 1) % 4; Q = np.array([A[k], A[m], B[m], B[k]]); n = np.cross(Q[1] - Q[0], Q[3] - Q[0]); n /= np.linalg.norm(n); K.quad(Q, mat, [o[k], o[m], i[m], i[k]], np.array([n, n, n * .4 + f * .6, n * .4 + f * .6]))
def footing(K, x0=-2., x1=2., cornice=True):
    w, c = x1 - x0, (x0 + x1) / 2
    for sg in (-1, 1):
        for (y0, y1, d) in ((0, .34, .5),) + (((3.70, 4.0, .5),) if cornice else ()):
            z0, z1 = FACE - .02, d; b = .07; Q = [(z1, y0), (z1, y1 - b), (z1 - b, y1), (z0, y1)] if y0 == 0 else [(z0, y0 - .1), (z1, y0 + .06), (z1, y1), (z0, y1)]; n = max(1, round(w / 1.0))
            for i in range(n):
                a, e = x0 + w * i / n, x0 + w * (i + 1) / n
                for k, (p, q) in enumerate(zip(Q[:-1], Q[1:])):
                    if y0 and k == 2: continue
                    V = [(sg * a, p[1], sg * p[0]), (sg * e, p[1], sg * p[0]), (sg * e, q[1], sg * q[0]), (sg * a, q[1], sg * q[0])]; m = 'stoneedge' if (k == 1 and y0 == 0) or (k == 0 and y0) else 'cut'; h = np.hypot(p[0] - q[0], p[1] - q[1]); t = 1.45 if y0 else .1; K.quad(V, m, [(0, 0), (e - a, 0), (e - a, .2), (0, .2)] if m == 'stoneedge' else [(a + 2, t), (e + 2, t), (e + 2, t + h), (a + 2, t + h)])
def wall(a, b, keep=9, up=False):
    K = Kit(a * 7 + b); 
    for i, back in ((a, False), (b, True)): face(K, WALLS[i], f'wall{i}', FACE, back, 3 if up else keep, rows=4 if up else 7, cols=3 if up else 5)
    if not up: footing(K)
    return K
def wall_half():
    K = Kit(3)
    for back in (False, True):
        sg = -1 if back else 1; bl = WALLS[1]; P = lambda u, y, d: (sg * (u - 1) + 1, y, sg * (FACE + d)); Y = np.concatenate([[0], np.cumsum(WALL_ROWS)])
        for y0, y1 in zip(Y[:-1], Y[1:]):
            for x0, x1 in ((0, 1), (1, 2)): K.quad([P(x0, y0, 0), P(x1, y0, 0), P(x1, y1, 0), P(x0, y1, 0)], 'wall1', [(x0, y0), (x1, y0), (x1, y1), (x0, y1)])
        for b in sorted([b for b in bl if b['whole'] and b['q'][:, 0].max() < 2 and b['q'][:, 1].max() < 3.7], key=lambda b: -b['z'])[:4]: relief(K, b['q'], 'wall1', P, .03 + b['z'] * .9)
    with K.at(1): footing(K, -1, 1)
    return K
def ring(K, r0, r1, zc, depth, spring, n, mat='cut', k=1.):
    """Aduelas de um arco: blocos em leque, alternando a saliência."""
    for i in range(n):
        a, b = np.pi * i / n, np.pi * (i + 1) / n; d = depth + (.03 if i % 2 else 0); R = r1 + (.05 if i % 2 else 0) + (.09 if n % 2 and i == n // 2 else 0); C = [(np.cos(t) * r * 1., spring + np.sin(t) * r * k) for r, t in ((r0, a), (R, a), (R, b), (r0, b))]; F_ = np.array([(x, y, zc + d) for x, y in C]); B = np.array([(x, y, zc - d) for x, y in C]); K.quad(F_, mat); K.quad(B[::-1], mat); K.quad([F_[0], F_[3], B[3], B[0]], mat); K.quad([F_[2], F_[1], B[1], B[2]], 'stoneedge')
def arch_door():
    """Moldura das passagens: não entra na colisão, então avança só 16 cm no vão."""
    K = Kit(5); r = 1.84; sp = 2.35; n = 11
    for sx in (-1, 1):
        y = 0
        for i, h in enumerate((.5, .44, .5, .42, .49)):
            w = .34 if i % 2 else .42; K.box((sx * (r + .21), y + h / 2, 0), (w, h - .012, 1.12 if i % 2 else 1.2), 'cut', .035, skip='-y' if i == 0 else ''); y += h
        K.box((sx * (r + .15), sp + .1, 0), (.56, .24, 1.3), 'cut', .04)
    ring(K, r, r + .44, 0, .52, sp + .14, n, k=.76)
    A = [np.pi * i / n for i in range(n + 1)]
    for sg in (-1, 1):  # tímpano: fecha do arco até a verga
        for a, b in zip(A[:-1], A[1:]):
            p, q = [(np.cos(t) * (r + .3), sp + .14 + np.sin(t) * (r + .3) * .76) for t in (a, b)]; P = [(p[0], p[1]), (p[0], 4.02), (q[0], 4.02), (q[0], q[1])]; V = [(x, y_, sg * .4) for x, y_ in (P if sg < 0 else P[::-1])]; K.quad(V, 'wall2', [(abs(v[0] + 2.1) * .95, min(v[1], 4)) for v in V])
    K.box((0, 3.92, 0), (4.3, .18, 1.06), 'cut', .04, skip='-x +x'); return K
def niche(kind):
    """Parede com vão cego em arco: nicho de ossos e registros, ou janela gradeada."""
    K = Kit(11); hw, sp, y0 = (.8, 1.75, .62) if kind == 'nicho' else (.7, 2.15, 1.35); top = sp + hw
    for i, back in ((0, False), (2, True)):
        sg = -1 if back else 1; mat = f'wall{i}'
        face(K, WALLS[i], mat, FACE, back, 6, hole=lambda a, b, c, d: b > 1.19 and a < 2.81 and d > .6 and c < 3.4)
        P = lambda x, y, z: (sg * x, y, sg * z); Y1 = np.concatenate([[0], np.cumsum(WALL_ROWS)]); lo, hi = Y1[1], Y1[6]; wd = lambda a, b, c, d: K.quad([P(a, c, FACE), P(b, c, FACE), P(b, d, FACE), P(a, d, FACE)], mat, [(a + 2, c), (b + 2, c), (b + 2, d), (a + 2, d)])
        wd(-.8, -hw, lo, sp) if hw < .8 else None; wd(hw, .8, lo, sp) if hw < .8 else None
        if y0 > lo + .01: wd(-hw, hw, lo, y0)
        n = 6; A = [np.pi * k / n for k in range(n + 1)]; ins = -.02
        for a, b in zip(A[:-1], A[1:]):
            p, q = [(np.cos(t) * hw, sp + np.sin(t) * hw) for t in (a, b)]; V = [(q[0], q[1]), (p[0], p[1]), (p[0], hi), (q[0], hi)]; K.quad([P(x, y, FACE) for x, y in V], mat, [(x + 2, y) for x, y in V]); K.quad([P(q[0], q[1], ins), P(p[0], p[1], ins), P(p[0], p[1], FACE), P(q[0], q[1], FACE)], 'cut', None, [P(-np.cos((a + b) / 2), -np.sin((a + b) / 2), 0)] * 4); K.add([P(0, sp, ins), P(p[0], p[1], ins), P(q[0], q[1], ins)], [P(0, 0, 1)] * 3, uv('dark', [.5, .9, .1], [.1, .5, .9]), [(0, 1, 2)])
        if hw < .8: wd(-.8, -hw, sp, hi); wd(hw, .8, sp, hi)
        K.quad([P(-hw, y0, ins), P(hw, y0, ins), P(hw, sp, ins), P(-hw, sp, ins)], 'dark')
        for s2 in (-1, 1): V = [P(s2 * hw, y0, FACE), P(s2 * hw, y0, ins), P(s2 * hw, sp, ins), P(s2 * hw, sp, FACE)]; K.quad(V if s2 > 0 else V[::-1], 'cut')
        K.quad([P(-hw, y0, FACE), P(hw, y0, FACE), P(hw, y0, ins), P(-hw, y0, ins)], 'cut')
        with K.at(0, 0, 0, ry=np.pi if back else 0):
            for k in range(7):
                a, b = np.pi * k / 7 + .015, np.pi * (k + 1) / 7 - .015; d = .1 + .03 * (k % 2); R = hw + .24 + .04 * (k % 2) + .07 * (k == 3); C = [(np.cos(t) * r, sp + np.sin(t) * r) for r, t in ((hw - .02, a), (R, a), (R, b), (hw - .02, b))]; F_ = np.array([(x, y, FACE + d) for x, y in C]); B = np.array([(x, y, FACE - .02) for x, y in C]); K.quad(F_, 'cut')
                for m in range(4): K.quad([F_[(m + 1) % 4], F_[m], B[m], B[(m + 1) % 4]], 'stoneedge' if m == 1 else 'cut')
            for s2 in (-1, 1): K.box((s2 * (hw + .12), (y0 + sp) / 2, FACE + .04), (.24, sp - y0 - .02, .14), 'cut', .03, skip='-z')
            K.box((0, y0 - .06, FACE + .08), (hw * 2 + .56, .14, .26), 'cut', .035, skip='-z')
            if kind == 'nicho':
                g = np.random.RandomState(i + 4)
                for x in (-.45, -.1, .3): skull(K, x + g.uniform(-.05, .05), y0, .17, g.uniform(-.5, .5), .16)
                for j in range(4): K.box((-.5 + j * .3, y0 + .03, .30), (.34, .05, .05), 'bone', .015)
                with K.at(.06, y0 + .78, .02): K.quad([(-.5, -.3, .0), (.5, -.3, 0), (.5, .3, 0), (-.5, .3, 0)], 'paper')
            else:
                for x in np.linspace(-hw + .18, hw - .18, 5): K.box((x, (y0 + sp + np.sqrt(max(0, hw ** 2 - x * x))) / 2, .24), (.06, sp + np.sqrt(max(0, hw ** 2 - x * x)) - y0, .06), 'iron', 0)
                for y in (y0 + .35, sp): K.box((0, y, .24), (hw * 2, .08, .08), 'iron', 0)
    footing(K); return K
def skull(K, x, y, z, ry, r):
    with K.at(x, y, z, ry=ry):
        K.lathe([(0, .3 * r), (.62 * r, .35 * r), (.98 * r, 1.0 * r), (.8 * r, 1.6 * r), (0, 1.95 * r)], 7, 'bone', .12)
        K.box((0, .28 * r, .55 * r), (.8 * r, .5 * r, .7 * r), 'bone', .02)
        for s in (-1, 1): K.box((s * .38 * r, 1.02 * r, .82 * r), (.4 * r, .42 * r, .2 * r), 'dark', 0)
def pier(h=4., half=.5, cap=True):
    K = Kit(9); K.box((0, .3, 0), (half * 2 + .22, .6, half * 2 + .22), 'cut', .06, skip='-y'); y = .6
    for i in range(5): e = (3.6 - .6) / 5; K.box((0, y + e / 2, 0), (half * 2 + (.05 if i % 2 else 0), e - .015, half * 2 + (.05 if i % 2 else 0)), 'cut', .05, skip='-y +y'); y += e
    if cap: K.box((0, 3.68, 0), (half * 2 + .14, .2, half * 2 + .14), 'cut', .05); K.box((0, 3.89, 0), (half * 2 + .28, .24, half * 2 + .28), 'cut', .06)
    return K
def pier_up():
    K = Kit(10)
    for i in range(4): K.box((0, .5 + i, 0), (1 + (.05 if i % 2 else 0), .985, 1 + (.05 if i % 2 else 0)), 'cut', .05, skip='-y +y')
    return K
def buttress():
    """Contraforte: pilar embutido na parede, dos dois lados."""
    K = wall(1, 3, 5)
    for sg in (-1, 1):
        with K.at(0, 0, 0, ry=0 if sg > 0 else np.pi):
            K.box((0, .33, .5), (1.24, .66, .5), 'cut', .06, skip='-y -z')
            for i in range(4): K.box((0, .66 + .7 * (i + .5), .48), (.94 + (.06 if i % 2 else 0), .685, .4), 'cut', .05, skip='-z')
            K.box((0, 3.56, .5), (1.16, .26, .48), 'cut', .05, skip='-z'); K.box((0, 3.83, .52), (1.36, .3, .56), 'cut', .06, skip='-z')
    return K
def rib():
    """O mesmo contraforte nas fiadas de cima."""
    K = wall(1, 2, up=True)
    for sg in (-1, 1):
        with K.at(0, 0, 0, ry=0 if sg > 0 else np.pi):
            for i in range(4): K.box((0, i + .5, .46), (.94 + (.06 if i % 2 else 0), .985, .36), 'cut', .05, skip='-z -y +y')
    return K
def boards():
    """Parede de registros: tábuas pregadas, folhas e estandarte rasgado do Conclave."""
    K = wall(2, 0, 6)
    for sg in (-1, 1):
        with K.at(0, 0, 0, ry=0 if sg > 0 else np.pi):
            if sg > 0:
                for i, (y, r) in enumerate(((1.25, .02), (1.62, -.03), (2.0, .015))):
                    with K.at(-.35, y, .47, rz=r): K.box((0, 0, 0), (2.3, .32, .06), 'wood', .015, along='x', skip='-z')
                for x in (-1.25, .55): K.box((x, 1.62, .53), (.16, 1.3, .06), 'wood', .015, skip='-z')
                g = np.random.RandomState(2)
                for i, (x, y) in enumerate(((-1.0, 1.75), (-.6, 1.45), (-.2, 1.82), (.2, 1.5))):
                    with K.at(x, y, .515 + .004 * i, rz=g.uniform(-.2, .2)): u, v = (i % 2) * .4, (i // 2) * .4; K.quad([(-.17, -.21, 0), (.17, -.21, .03), (.17, .21, 0), (-.17, .21, 0)], 'paper', [(u + .01, v + .01), (u + .39, v + .01), (u + .39, v + .39), (u + .01, v + .39)])
            else: banner(K, 0, 3.3, .46)
    return K
def banner(K, x, top, z, w=1.05, h=2.1):
    K.box((x, top + .03, z + .03), (w + .3, .08, .08), 'wood', .02, along='x')
    n, m = 4, 4; g = np.random.RandomState(8); Z = lambda i, j: z + .05 + .045 * np.sin(i * 1.9 + j * .5) * (.4 + j / m)
    for i in range(n):
        for j in range(m):
            a, b = i / n, (i + 1) / n; c, d = 1 - (j + 1) / m, 1 - j / m; lo = [0, 0]
            if j == m - 1: lo = [(.16, .0, .2, .05, .22)[i], (.16, .0, .2, .05, .22)[i + 1]]
            K.quad([(x + (a - .5) * w, top - h + (c + lo[0]) * h, Z(i, j + 1)), (x + (b - .5) * w, top - h + (c + lo[1]) * h, Z(i + 1, j + 1)), (x + (b - .5) * w, top - h + d * h, Z(i + 1, j)), (x + (a - .5) * w, top - h + d * h, Z(i, j))], 'banner', [(a, (c + lo[0]) * 2), (b, (c + lo[1]) * 2), (b, d * 2), (a, d * 2)])
def hanging():
    K = Kit(2); banner(K, 0, 0, 0, 1.2, 2.6); return K
def wall_cracked():
    K = Kit(6)
    for back in (False, True): face(K, RUIN, 'ruin', FACE, back, 12)
    footing(K)
    for x, z, r in ((-.3, .62, .16), (.25, .7, .11), (.6, .58, .13), (.1, -.64, .15), (-.5, -.6, .1)): K.rock((x, r * .5, z), r)
    return K

def tile(i, raised=5):
    K = Kit(20 + i); P = lambda u, y, d: (u - 2, d, 2 - y); m = f'floor{i}'; i = 1 if i == 3 else i; Y = np.concatenate([[0], np.cumsum(FLOOR_ROWS)])
    for y0, y1 in zip(Y[:-1], Y[1:]):
        for x in range(4): K.quad([P(x, y0, 0), P(x + 1, y0, 0), P(x + 1, y1, 0), P(x, y1, 0)], m, [(x, y0), (x + 1, y0), (x + 1, y1), (x, y1)])
    for k, b in enumerate(sorted([b for b in FLOORS[i] if b['whole']], key=lambda b: -b['z'])[:raised]): relief(K, b['q'], m, P, .012 + b['z'] * .4, .045, tilt=(.022 if k % 2 else -.004))
    return K
def soil(rocks=0):
    K = Kit(30 + rocks); g = np.random.RandomState(4); n = 5; q = np.linspace(-2, 2, n + 1); h = np.zeros((n + 1, n + 1)); h[1:-1, 1:-1] = g.uniform(-.005, .07, (n - 1, n - 1)); V = np.array([(x, h[j, i], z) for j, z in enumerate(q) for i, x in enumerate(q)]); dx, dz = np.gradient(h, 4 / n, axis=1), np.gradient(h, 4 / n, axis=0); N = np.stack([-dx, np.ones_like(h), -dz], -1).reshape(-1, 3)
    K.add(V, N, uv('dirt', V[:, 0] + 2, 2 - V[:, 2]), [t for j in range(n) for i in range(n) for a in [j * (n + 1) + i] for t in ((a, a + n + 1, a + n + 2), (a, a + n + 2, a + 1))])
    for _ in range(rocks): x, z = g.uniform(-1.7, 1.7, 2); r = g.uniform(.07, .19); K.rock((x, r * .35, z), (r * 1.3, r * .8, r))
    return K
def grate():
    """Grade no piso: moldura de lajes, poço escuro e barras de ferro."""
    K = Kit(40); o, r = 2., 1.42; P = lambda x, z, y=0: (x, y, z); st = lambda x, z: (x + 2, 2 - z)
    for a, b, c, d in ((-o, o, r, o), (-o, o, -o, -r), (-o, -r, -r, r), (r, o, -r, r)):
        n, m = max(1, round((b - a) / 1.)), max(1, round((d - c) / 1.)); V = [P(a, d), P(b, d), P(b, c), P(a, c)]; K.quad(V, 'floor1', [st(v[0], v[2]) for v in V], sub=(n, m))
    for i in range(4):
        with K.at(0, 0, 0, ry=i * np.pi / 2): K.box((0, .02, r + .1), (2 * r + .42, .1, .22), 'cut', .03, skip='-y'); K.quad([(-r, -.9, -r), (r, -.9, -r), (r, .02, -r), (-r, .02, -r)], 'cut')
    K.quad([(-r, -.9, r), (r, -.9, r), (r, -.9, -r), (-r, -.9, -r)], 'dark')
    for i, x in enumerate(np.linspace(-r, r, 8)[1:-1]): K.box((x, .01, 0), (.075, .06, 2 * r), 'iron', 0, skip='-y'); K.box((0, -.02, x), (2 * r, .06, .075), 'iron', 0, skip='-y')
    return K
def ramp_deck():
    K = Kit(41); w = 4 / 12
    for i in range(6): x = -2 + 4 * (i + .5) / 6; K.box((x, -.03 + .012 * (i % 3), 0), (4 / 6 - .02, .1, 4), 'deck', .02, skip='-y -z +z', sub=1)
    for z in (-1.4, 1.4): K.box((0, -.16, z), (4, .16, .2), 'deck', 0, along='x')
    return K
def tread():
    """Travessa da rampa; mesmo lugar da peça antiga, que ia de 0 a 2 em x."""
    K = Kit(42); K.box((1, 1.0, 0), (2, .11, .16), 'wood', .025, along='x', skip='-y'); return K

def pillar(rich=False):
    K = Kit(50 + rich); r = .56 if not rich else .62; K.box((0, .17, 0), (1.5, .34, 1.5), 'cut', .06, skip='-y'); K.lathe([(r + .16, .34), (r + .16, .46), (r + .04, .58)], 8, 'cut', .5, np.pi / 8, smoothn=False); y = .58
    for i in range(5):
        h = .52; q = r + (.02 if i % 2 else 0); K.lathe([(q - .03, y), (q, y + .035), (q, y + h - .035), (q - .03, y + h)], 8, 'drum' if not rich else 'cut', .5, np.pi / 8, smoothn=False); y += h
    K.lathe([(r, y), (r + .2, y + .22), (r + .2, y + .3)], 8, 'cut', .5, np.pi / 8, smoothn=False); K.box((0, 3.71, 0), (1.5, .3, 1.5), 'cut', .05); K.box((0, 3.93, 0), (1.34, .14, 1.34), 'cut', .02, skip='-y')
    if rich:
        # Pilar da arena: cintas de ferro, argolas e correntes do carcereiro.
        for yy in (1.05, 2.45):
            K.lathe([(r + .015, yy - .1), (r + .06, yy - .08), (r + .06, yy + .08), (r + .015, yy + .1)], 8, 'iron', .45, np.pi / 8, smoothn=False)
            for i in range(4):
                a = i * np.pi / 2 + np.pi / 4
                with K.at(np.sin(a) * (r + .03), yy, np.cos(a) * (r + .03), ry=a): K.box((0, 0, .03), (.1, .1, .08), 'iron', .02, skip='-z')
        for x, z in ((.3, .66), (-.62, -.38)): K.chain(x, 1.2, 2.45, z, .17)
        with K.at(.3, 1.02, .68, rx=.2): K.lathe([(.1, -.05), (.13, 0), (.1, .05)], 8, 'iron', .1)
    return K

def barrel(K, r, h, n=12, seed=0):
    bulge = lambda t: r * (.80 + .20 * np.sin(np.pi * t)); T = np.linspace(0, 1, 6); K.lathe([(bulge(t), h * t) for t in T], n, 'wood', .5 if r > .6 else .25, seed); K.lathe([(bulge(1) - .0, h), (bulge(1) - .06, h), (bulge(1) - .06, h - .07)], n, 'woodedge', .3, seed); K.lathe([(bulge(1) - .06, h - .07), (0, h - .07)], n, 'wood', .25, seed)
    for t in (.09, .30, .70, .91): q = bulge(t) + .012; d = .035 * h / 2 + .012; K.lathe([(q, h * t - d), (q + .018, h * t - d), (q + .018, h * t + d), (q, h * t + d)], n, 'iron', .3, seed)
def barrel_piece(r, h, n): K = Kit(int(r * 100)); barrel(K, r, h, n); return K
def barrels():
    K = Kit(60)
    for x, y, a in ((-.47, .45, .2), (.47, .45, .8), (0, 1.27, .5)):
        with K.at(x, y, -.5, rx=np.pi / 2, ): 
            with K.at(0, 0, 0, ry=a): barrel(K, .46, 1.0, 9)
    for x in (-.93, .93): K.box((x * .98, .09, 0), (.12, .18, .8), 'wood', .02, along='z')
    return K
def crate(K, s, seed=0, open_=False):
    """Caixote: tábuas com moldura e travessa em diagonal."""
    e = s * .13; h = s / 2; K.box((0, h, 0), (s - .07, s - .05, s - .07), 'wood', .0, skip='-y', sub=min(.49, s * .34))
    for x in (-1, 1):
        for z in (-1, 1): K.box((x * (h - e / 2), h, z * (h - e / 2)), (e, s, e), 'wood', .018, skip='-y')
    for i in range(4):
        with K.at(0, 0, 0, ry=i * np.pi / 2):
            for y in (e / 2, s - e / 2): K.box((0, y, h - e / 2 + .004), (s - 2 * e, e, e), 'wood', .015, along='x', skip='-x +x -z')
            if i % 2 == seed % 2:
                with K.at(0, h, h - .045, rz=np.pi / 4): K.box((0, 0, 0), ((s - 2 * e) * 1.32, e * .85, .05), 'wood', 0, along='x', skip='-x +x -z')
    for x in (-1, 1): K.box((x * s * .22, s - .012, 0), (.1 * s, .03, .3 * s), 'iron', 0, skip='-y')
def crate_piece(s): K = Kit(int(s * 10)); crate(K, s); return K
def crates(small):
    K = Kit(70 + small)
    if small:  # crates_stacked
        with K.at(-.4, 0, .1, ry=.12): crate(K, 1.15)
        with K.at(.55, 0, -.45, ry=-.3): crate(K, .8, 1)
        with K.at(-.3, 1.15, .05, ry=-.35): crate(K, .85, 1)
        with K.at(.5, 0, .55, ry=.4): barrel(K, .36, .8, 8)
    else:
        with K.at(-.75, 0, -.6, ry=.06): crate(K, 1.6)
        with K.at(.95, 0, -.55, ry=-.12): crate(K, 1.45, 1)
        with K.at(-.2, 0, 1.0, ry=.2): crate(K, 1.2, 1)
        with K.at(-.35, 1.6, -.5, ry=-.25): crate(K, 1.25, 1)
        with K.at(1.05, 0, 1.0): barrel(K, .5, 1.05, 9)
        with K.at(1.0, 1.45, -.5): barrel(K, .42, .9, 9)
        sack(K, -.4, 2.85, -.5, .36)
    return K
def sack(K, x, y, z, r):
    with K.at(x, y, z): K.lathe([(r * .8, 0), (r * 1.05, r * .35), (r * .95, r * .9), (r * .4, r * 1.25), (r * .18, r * 1.35), (r * .36, r * 1.6), (0, r * 1.5)], 9, 'linen', .3)
def keg():
    K = Kit(75)
    with K.at(0, 1.12, -.98, rx=np.pi / 2): barrel(K, .92, 1.96, 14)
    for z in (-.55, .55):
        K.box((0, .12, z), (1.6, .24, .22), 'wood', .03, along='x', skip='-y')
        for x in (-.62, .62):
            with K.at(x, .38, z, rz=-.5 * np.sign(x)): K.box((0, 0, 0), (.24, .5, .2), 'wood', .02)
    K.lathe([(.05, 0), (.05, .1)], 6, 'bronze', .1)
    K.box((0, .55, 1.0), (.09, .09, .2), 'bronze', .015); K.box((0, .64, 1.05), (.16, .04, .04), 'bronze', 0); return K
def rubble():
    K = Kit(80); g = np.random.RandomState(12)
    for i in range(30):
        t = g.rand() ** 1.5; x = 1.6 + g.normal() * .62 * (1.1 - .4 * t); z = g.normal() * .52; d = np.hypot((x - 1.6) / 1.6, z / 1.2); y = max(0, 1.05 * (1 - d) * g.uniform(.5, 1)); r = g.uniform(.12, .34)
        if abs(z) > 1.2 or not .2 < x < 3.2: continue
        if g.rand() < .45:
            with K.at(x, y + r * .4, z, ry=g.uniform(0, 3), rx=g.uniform(-.6, .6), rz=g.uniform(-.5, .5)): K.box((0, 0, 0), (r * 2.4, r * 1.2, r * 1.5), 'cut', .035)
        else: K.rock((x, y + r * .3, z), (r * 1.2, r * .9, r))
    K.lathe([(1.5, 0), (1.05, .32), (.55, .68), (0, .86)], 9, 'dirt', .5)
    for v in K.V[-27:]: v[:, 0] += 1.6; v[:, 2] *= .8
    with K.at(2.2, .5, .55, rx=.5, rz=.7): K.box((0, 0, 0), (.14, 1.7, .12), 'wood', .02)
    return K
def plank_table(L, W=2., H=1.):
    K = Kit(int(L * 10)); n = 5
    for i in range(n): K.box((-W / 2 + W * (i + .5) / n, H - .06, .02 * (i % 2)), (W / n - .02, .12, L - .06 * (i % 3)), 'wood', .02, along='z')
    for z in (-1, 1):
        for x in (-1, 1): K.box((x * (W / 2 - .2), (H - .12) / 2, z * (L / 2 - .25)), (.18, H - .12, .18), 'wood', .025, skip='-y +y')
        K.box((0, .3, z * (L / 2 - .25)), (W - .5, .13, .09), 'wood', .015, along='x')
    K.box((0, .3, 0), (.13, .1, L - .5), 'wood', .015, along='z'); return K
def broken_table():
    K = Kit(83)
    with K.at(.0, .42, -1.0, rx=.42):
        for i in range(4): K.box((-.66 + .44 * i, 0, .06 * (i % 2)), (.41, .11, 1.9 - .22 * (i % 3)), 'wood', .02, along='z')
        for x in (-.7, .7): K.box((x, .32, -.75), (.16, .6, .16), 'wood', .02)
    with K.at(-.15, .40, 1.05, rx=-.48, ry=.2):
        for i in range(4): K.box((-.66 + .44 * i, 0, -.09 * (i % 2)), (.41, .11, 1.8 - .25 * ((i + 1) % 3)), 'wood', .02, along='z')
        for x in (-.7, .7): K.box((x, -.28, .72), (.16, .5, .16), 'wood', .02)
    with K.at(-.9, .07, .1, ry=.5): K.box((0, 0, 0), (.16, .14, 1.1), 'wood', .02, along='z')
    return K
def stool():
    K = Kit(85); K.lathe([(.33, .40), (.36, .43), (.36, .48), (.33, .5), (0, .5)], 10, 'wood', .25); K.lathe([(0, .40), (.33, .40)], 10, 'dark', .2)
    for i in range(4):
        a = i * np.pi / 2 + .7
        with K.at(np.sin(a) * .22, .2, np.cos(a) * .22, ry=a, rx=-.18): K.box((0, 0, 0), (.08, .42, .08), 'wood', .012, skip='+y')
    return K
def bed():
    """Enxerga: estrado baixo, palha e cobertor remendado."""
    K = Kit(86)
    for x in (-.68, .68): K.box((x, .13, 0), (.13, .2, 3.0), 'wood', .025, along='z')
    for z in (-1.42, 1.42): K.box((0, .16 + (.1 if z < 0 else 0), z), (1.5, .26 + (.2 if z < 0 else 0), .12), 'wood', .025, along='x')
    n, m = 4, 7; g = np.random.RandomState(3); H = .32 + g.uniform(-.03, .05, (m + 1, n + 1)); H[:, 0] = H[:, -1] = .16; X, Z = np.linspace(-.63, .63, n + 1), np.linspace(-1.36, 1.36, m + 1)
    for j in range(m):
        for i in range(n): V = [(X[i], H[j + 1, i], Z[j + 1]), (X[i + 1], H[j + 1, i + 1], Z[j + 1]), (X[i + 1], H[j, i + 1], Z[j]), (X[i], H[j, i], Z[j])]; K.quad(V, 'linen', [((x + .7), (1.4 - z) * .5) for x, _, z in V])
    with K.at(0, .4, -1.05): K.box((0, 0, 0), (.95, .2, .42), 'linen', .08)
    return K
def coffer(K, w, d, h, body='wood', metal_='iron', band=3, glow=False):
    """Arca: corpo de tábuas, tampa em arco e ferragens."""
    b = h * .56; K.box((0, b / 2 + .05, 0), (w, b, d), body, .03, along='x'); K.box((0, .05, 0), (w + .08, .1, d + .08), metal_, .02, skip='-y'); n = 6; A = np.linspace(0, np.pi, n + 1); R = d / 2; top = h - b - .05; pt = lambda t, k=0: (b + .06 + np.sin(t) * (top + k), np.cos(t) * (R + k))
    for a, e in zip(A[:-1], A[1:]):
        (y0, z0), (y1, z1) = pt(a), pt(e); K.quad([(-w / 2, y0, z0), (w / 2, y0, z0), (w / 2, y1, z1), (-w / 2, y1, z1)], body, [(o, q) for o, q in ((.0, .1), (.0, 1.6), (.25, 1.6), (.25, .1))])
        for s in (-1, 1): V = [(s * w / 2, y0, z0), (s * w / 2, y1, z1), (s * w / 2, b + .06, 0)]; K.add(V if s < 0 else V[::-1], [(s, 0, 0)] * 3, uv(body, [.3, .7, .5], [.2, .2, .6]), [(0, 1, 2)])
        for x in np.linspace(-w / 2 + .09, w / 2 - .09, band):
            (p0, q0), (p1, q1) = pt(a, .03), pt(e, .03); K.quad([(x - .07, p0, q0), (x + .07, p0, q0), (x + .07, p1, q1), (x - .07, p1, q1)], metal_); 
            for s in (-1, 1): V = [(x + s * .07, p0, q0), (x + s * .07, p1, q1), (x + s * .07, y1, z1), (x + s * .07, y0, z0)]; K.quad(V if s < 0 else V[::-1], EDGE[metal_])
    for x in np.linspace(-w / 2 + .09, w / 2 - .09, band):
        for s in (-1, 1): K.box((x, b / 2 + .06, s * (d / 2 + .012)), (.14, b, .03), metal_, .01)
    K.box((0, b + .055, 0), (w + .05, .07, d + .05), metal_, .015); K.box((0, b + .02, d / 2 + .05), (.24, .28, .09), 'bronze' if metal_ == 'iron' else 'iron', .025); K.box((0, b, d / 2 + .1), (.05, .1, .02), 'dark', 0)
def chest(gold):
    K = Kit(90 + gold); coffer(K, 1.6, 1.15, 1.22, 'wood', 'bronze' if gold else 'iron')
    if gold:
        for x in (-.55, .55):
            with K.at(x, .42, .6): K.box((0, 0, .02), (.12, .12, .05), 'gold', .03)
        with K.at(0, .98, .46, rx=-.75): wheel(K, .17)
    return K
def wheel(K, r):
    for i in range(10): a, b = i * np.pi / 5, (i + 1) * np.pi / 5; K.quad([(np.cos(a) * r * .72, np.sin(a) * r * .72, .03), (np.cos(a) * r, np.sin(a) * r, .03), (np.cos(b) * r, np.sin(b) * r, .03), (np.cos(b) * r * .72, np.sin(b) * r * .72, .03)], 'gold')
    for i in range(3):
        with K.at(0, 0, .02, rz=i * np.pi / 3): K.quad([(-r, -.012, 0), (r, -.012, 0), (r, .012, 0), (-r, .012, 0)], 'gold')
def trunk(): K = Kit(95); coffer(K, 1.42, 1.15, .96, 'wood', 'iron', 2); return K
def torch():
    """Tocheiro: chapa na parede, braço curvo, cesto de ferro e brasas."""
    K = Kit(96); K.box((0, .02, -.06), (.2, .62, .1), 'iron', .025)
    for y in (-.18, .22): K.box((0, y, 0), (.07, .07, .05), 'bronze', .015)
    with K.at(0, .0, .2, rx=-.5): K.box((0, 0, 0), (.07, .07, .46), 'iron', .015)
    with K.at(0, .1, .42):
        K.lathe([(.03, -.12), (.10, .0), (.17, .10), (.19, .26)], 6, 'iron', .2, smoothn=False); K.lathe([(.17, .26), (.17, .12), (.0, .12)], 6, 'ember', .1)
        for i in range(6):
            a = i * np.pi / 3
            with K.at(np.sin(a) * .19, .33, np.cos(a) * .19, ry=a, rx=.18): K.box((0, 0, 0), (.035, .2, .03), 'iron', 0)
        for i in range(3):
            with K.at(.05 * np.cos(i * 2.1), .24, .05 * np.sin(i * 2.1), rx=.3 * np.sin(i * 2), rz=.4 * np.cos(i * 2.4)): K.box((0, 0, 0), (.07, .34, .07), 'wood', 0)
    return K
def candle(K, x, z, h, r=.075):
    with K.at(x, 0, z): K.lathe([(r * 1.7, 0), (r * 1.3, .03), (r, .06), (r * .96, h), (r * .5, h + .008), (0, h - .01)], 7, 'wax', .12); K.box((0, h + .03, 0), (.016, .06, .016), 'dark', 0); K.lathe([(0, h + .04), (.03, h + .09), (.018, h + .15), (0, h + .22)], 5, 'ember', .1)
def candles():
    K = Kit(97); K.lathe([(.27, 0), (.24, .025), (0, .03)], 9, 'wax', .15)
    for a in ((-.04, -.02, .62), (.14, .07, .40), (.05, -.13, .28), (-.14, .1, .2)): candle(K, *a)
    return K
def coins():
    K = Kit(98); g = np.random.RandomState(6)
    for i in range(26):
        r = g.rand() ** .7 * .38; a = g.uniform(0, 6.28); y = .2 * (1 - r / .42)
        with K.at(np.sin(a) * r, y, np.cos(a) * r, rx=g.uniform(-.35, .35), rz=g.uniform(-.35, .35)): K.lathe([(.075, 0), (.075, .024), (0, .024)], 7, 'gold', .06)
    K.lathe([(.4, 0), (.2, .13), (0, .2)], 9, 'gold', .1); return K
def chains():
    """Correntes do teto, para dar altura à sala: penduram de y = 0 para baixo."""
    K = Kit(99); K.chain(0, -2.6, 0, 0, .26); K.chain(.5, -1.5, 0, .15, .2)
    with K.at(0, -2.75, 0): K.lathe([(.05, .12), (.16, .02), (.13, -.12), (.03, -.22)], 6, 'iron', .1)
    return K
def beam():
    """Viga alta atravessada, com mão-francesa nas pontas; 4 m em x."""
    K = Kit(100); K.box((0, 0, 0), (4.02, .42, .4), 'deck', .04, along='x', skip='-x +x', sub=1); return K

def roca_base():
    """Roca: degraus de pedra, montantes de madeira e o fuso; a roda gira à parte."""
    K = Kit(110); K.lathe([(.98, 0), (.98, .11), (.93, .15), (.80, .15)], 8, 'cut', .5, np.pi / 8, smoothn=False); K.lathe([(.80, .15), (.80, .27), (.75, .31), (0, .31)], 8, 'cut', .5, np.pi / 8, smoothn=False); K.lathe([(.60, .31), (.60, .34), (.52, .34), (.52, .31)], 16, 'bronze', .2)
    for z in (-.16, .46):
        for s in (-1, 1):
            with K.at(s * .13, .86, z, rz=s * .16): K.box((0, 0, 0), (.1, 1.2, .1), 'wood', .02, along='y')
        K.box((0, 1.45, z), (.17, .2, .12), 'wood', .03)
    with K.at(0, 1.45, .15, rx=np.pi / 2): K.lathe([(.035, -.42), (.035, .42)], 8, 'bronze', .1)
    K.box((0, .42, .15), (.5, .1, .72), 'wood', .025, along='z'); K.box((-.66, .52, .1), (.09, .5, .09), 'wood', .02)
    with K.at(-.66, .74, .1): K.lathe([(0, 0), (.05, .06), (.085, .2), (.05, .36), (.016, .42), (.012, .62), (0, .64)], 8, 'linen', .15)
    return K
def roca_wheel():
    K = Kit(111); n = 16; r = .62
    for i in range(n):
        a = 2 * np.pi * (i + .5) / n
        with K.at(np.cos(a) * r, np.sin(a) * r, 0, rz=a): K.box((0, 0, 0), (.1, 2 * r * np.tan(np.pi / n) + .03, .12), 'wood', .02, along='y', skip='-y +y')
    for i in range(8):
        with K.at(0, 0, 0, rz=i * np.pi / 4): K.box((.33, 0, 0), (.5, .045, .05), 'wood', .012, along='x', skip='-x +x')
    with K.at(0, 0, 0, rx=np.pi / 2): K.lathe([(0, -.1), (.07, -.1), (.12, -.05), (.12, .05), (.07, .1), (0, .1)], 10, 'bronze', .1)
    return K
def portcullis():
    K = Kit(112)
    for i in range(9):
        x = -1.72 + i * .43; K.box((x, 2.0, 0), (.09, 3.7, .09), 'iron', .02, sub=1.)
        with K.at(x, .15, 0, rx=np.pi): K.lathe([(.065, 0), (0, .15)], 4, 'ironedge', .1, np.pi / 4, smoothn=False)
        for y in (.62, 2.0, 3.4): K.box((x, y, .08), (.07, .07, .04), 'bronze', .015, skip='-z')
    for y in (.62, 2.0, 3.4): K.box((0, y, 0), (3.7, .16, .13), 'iron', .025)
    K.box((0, 1.28, .05), (.42, .52, .12), 'bronze', .04); K.box((0, 1.28, .12), (.07, .16, .03), 'dark', 0); return K
def lift():
    K = Kit(113); K.box((0, .05, 0), (2.7, .1, 2.7), 'iron', .02)
    for i in range(6): K.box((-1.05 + i * .42, .12, 0), (.40, .06, 2.5), 'deck', .012, along='z', skip='-y')
    for x in (-1.24, 1.24):
        for z in (-1.24, 1.24): K.box((x, 1.55, z), (.15, 2.95, .15), 'iron', .03, sub=1.); K.box((x, .35, z), (.24, .4, .24), 'bronze', .03); K.box((x, 2.85, z), (.24, .2, .24), 'bronze', .03)
        for i in range(6): K.box((x, 1.0, -1.0 + i * .4), (.05, 1.7, .05), 'iron', 0)
        K.box((x, 1.85, 0), (.09, .09, 2.4), 'iron', .015)
    for i in range(6): K.box((-1.0 + i * .4, 1.5, -1.24), (.05, 2.7, .05), 'iron', 0)
    K.lathe([(1.95, 3.0), (1.95, 3.14), (.35, 3.62), (.35, 3.72), (0, 3.72)], 4, 'bronze', .5, np.pi / 4, smoothn=False); K.lathe([(0, 3.0), (1.95, 3.0)], 4, 'dark', .5, np.pi / 4); K.chain(0, 3.7, 15, 0, .5); return K

PIECES = dict(wall=lambda: wall(0, 1), wall_b=lambda: wall(2, 3), wall_c=lambda: wall(3, 0), wall_up=lambda: wall(1, 2, up=True), wall_up_b=lambda: wall(3, 0, up=True), wall_half=wall_half, wall_cracked=wall_cracked, wall_arched=lambda: niche('nicho'), wall_archedwindow_gated=lambda: niche('janela'), wall_pillar=buttress, wall_rib=rib, wall_scaffold=boards,
  door_arch=arch_door, pier=pier, pier_up=pier_up, floor_tile_large=lambda: tile(0), floor_tile_b=lambda: tile(1), floor_tile_c=lambda: tile(2), floor_scar=lambda: tile(3, 0), floor_dirt_large=lambda: soil(0), floor_dirt_large_rocky=lambda: soil(9), floor_tile_big_grate=grate, floor_wood_large_dark=ramp_deck, barrier_half=tread,
  pillar=pillar, pillar_decorated=lambda: pillar(True), barrel_large=lambda: barrel_piece(.9, 2., 14), barrel_small=lambda: barrel_piece(.5, 1.02, 10), barrel_small_stack=barrels, box_large=lambda: crate_piece(1.5), box_small=lambda: crate_piece(1.), box_stacked=lambda: crates(0), crates_stacked=lambda: crates(1),
  keg=keg, rubble_half=rubble, bed_floor=bed, trunk_large_A=trunk, table_medium=lambda: plank_table(2.), stool=stool, table_long_broken=broken_table, candle_triple=candles, coin_stack_small=coins, chest=lambda: chest(0), chest_gold=lambda: chest(1), torch_mounted=torch, banner=hanging, chains=chains, beam=beam, roca_base=roca_base, roca_roda=roca_wheel, grade=portcullis, elevador=lift)

def weld(V, N, U, A, F):
    k = np.round(np.concatenate([V * 2000, N * 60, U * ATLAS * 2], 1)).astype(np.int64); _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); F = inv.reshape(-1)[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; return V[i], N[i], U[i], A[i], F
def glb(path, parts, image):
    """Escreve o GLB direto: um nó por peça e uma textura só."""
    blob, views, acc, meshes, nodes = bytearray(), [], [], [], []
    def push(a, target=None):
        while len(blob) % 4: blob.append(0)
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(a), **({'target': target} if target else {}))); blob.extend(a); return len(views) - 1
    def access(a, kind, ct, target): d = dict(bufferView=push(a.tobytes(), target), componentType=ct, count=len(a), type=kind); d.update(dict(min=a.min(0).tolist(), max=a.max(0).tolist()) if kind == 'VEC3' and ct == 5126 else {}); acc.append(d); return len(acc) - 1
    for name, (V, N, U, A, F) in parts.items():
        f = lambda a: a.astype(np.float32); at = dict(POSITION=access(f(V), 'VEC3', 5126, 34962), NORMAL=access(f(N), 'VEC3', 5126, 34962), TEXCOORD_0=access(f(U), 'VEC2', 5126, 34962), _AO=access(f(A), 'SCALAR', 5126, 34962)); meshes.append(dict(name=name, primitives=[dict(attributes=at, indices=access(F.astype(np.uint16).reshape(-1), 'SCALAR', 5123, 34963), material=0)])); nodes.append(dict(name=name, mesh=len(meshes) - 1))
    b = io.BytesIO(); image.save(b, 'PNG'); v = push(b.getvalue()); doc = dict(asset=dict(version='2.0', generator='art/cenario.py'), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes, accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(blob))], images=[dict(bufferView=v, mimeType='image/png', name='cenario')], textures=[dict(source=0)], materials=[dict(name='cenario', pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=0))])
    j = json.dumps(doc).encode(); j += b' ' * (-len(j) % 4); blob += b'\0' * (-len(blob) % 4); open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(blob)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(blob), b'BIN\0') + bytes(blob))

def piece(name):
    V, N, U, F = PIECES[name]().done(); A = occlude(V, N, F, ground=not name.startswith(('chains', 'banner', 'beam', 'torch', 'wall_up', 'wall_rib', 'pier_up', 'floor'))); return name, weld(V, N, U, A, F)

if __name__ == '__main__':
    os.makedirs(SAIDA, exist_ok=True)
    with Pool(4) as pool: paint = pool.map_async(swatch, REG, 1); parts = dict(pool.map(piece, PIECES, 1)); im = atlas(dict(zip(REG, paint.get())))
    for name, (V, N, U, A, F) in parts.items(): print(f'{name:26s} {len(F):5d} tri {len(V):5d} vert  {V.min(0).round(2)} {V.max(0).round(2)}')
    im.save(os.path.join(SAIDA, 'cenario.png')); glb(os.path.join(SAIDA, 'cenario.glb'), parts, im); print('total', sum(len(p[4]) for p in parts.values()))
