"""Peças do Patamar: a casa de máquinas que virou abrigo. Reboco sobre tijolo, madeira, canos de bronze, pano e lanternas.

Uso: python3 art/patamar.py && npm run art -- patamar
Reaproveita as formas de art/cenario.py com outra pintura; medidas e nomes são os mesmos, porque a colisão não muda.
"""
import os
from multiprocessing import Pool
import numpy as np
from PIL import Image
import cenario as C
from cenario import EDGE, FACE, FLOORS, INK, Kit, PAINT, REG, WALLS, banner, cloth, footing, grid, hx, masonry, metal, mix, pfbm, pnoise, posterize, skull, smooth, wood  # noqa: F401

# ---------------------------------------------------------------- pintura

C.STONES[:] = [hx(c) for c in ('#8a7062', '#7d6660', '#94786a', '#806a70', '#8c7a68', '#74626a')]
HONEY = ('#87684e', '#755a46', '#957558', '#6b5142')

def plaster(i, seed, base='#b89470'):
    """Reboco quente em pinceladas largas, que caiu em alguns pontos e mostra o tijolo."""
    n = 1024; x, y = grid(n); b = masonry(WALLS[i], seed, bright=1.02); f = pfbm(x, y, 5, 4, seed + 1, 5); st = pfbm((x + y * .5) % 1, (y - x * .5) % 1, 8, 4, seed + 2, 3); p = posterize(np.clip(f * .8 + st * .6 - .2, 0, .999), 5)
    col = hx(base) * (.74 + .42 * p)[..., None]; col = mix(col, hx('#6f5a72') * (.8 + .4 * p)[..., None], smooth(.52, .72, pfbm(x, y, 2, 3, seed + 3)) * .5); col = mix(col, col * .62, smooth(.55, .75, pfbm(x, y, 22, 2, seed + 5, 3)) * .35)
    e = pfbm(x, y, 3, 3, seed + 7, 5) - .635; m = smooth(-.004, .004, e); col = mix(col, col * 1.28 + .03, smooth(.016, .004, np.abs(e + .012)) * .8); col = mix(col, INK, smooth(.012, .002, np.abs(e)) * .85)
    v = np.abs(pfbm(x, y, 5, 5, seed + 9, 5) - .5); col = mix(col, col * .42, smooth(.006, .0015, v) * smooth(.55, .68, pnoise(x, y, 4, 4, seed + 11)) * .8); return np.clip(mix(col, b * (1 - .45 * smooth(.03, 0, e))[..., None], m), 0, 1)
def plates(seed):
    """Chapas rebitadas da casa de máquinas, com faixa de bronze gasto."""
    n = 1024; x, y = grid(n); X, Y = x * 4, y * 4; a = metal(n, seed, '#3b3440', '#857a82', '#7a4a30', .65); br = metal(n, seed + 3, '#5a4028', '#b8925a', '#4a6a5e', .4); row = np.floor(Y).astype(int); sx = X + (row % 2) * 1.; fx, fy = (sx / 2) % 1 * 2, Y % 1
    d = np.minimum(np.minimum(fx, 2 - fx), np.minimum(fy, 1 - fy)); col = a * (.86 + .26 * ((np.floor(sx / 2) * 7 + row * 3) % 4 / 3))[..., None]; band = (row == 1); col = np.where(band[..., None], br * .95, col)
    u, w = (X * 7) % 1 - .5, (Y * 7) % 1 - .5; q = np.where((np.floor(X * 7) + np.floor(Y * 7)) % 2 < 1, 1, -1); r = np.hypot((u + q * w) * .75, (u - q * w) * 2.4); col = mix(col, col * 1.45 + .03, smooth(.42, .3, r) * smooth(.12, .16, d) * .5 * ~band)
    for ox in np.arange(.12, 2, .44):
        for oy in (.085, .915): k = np.hypot(fx - ox, fy - oy); col = mix(col, INK, smooth(.045, .035, k) * .6); col = mix(col, col * 1.9 + .08, smooth(.032, .022, np.hypot(fx - ox + .006, fy - oy - .008)))
    col = mix(col, col * 1.5 + .05, smooth(.014, .006, np.abs(d - .028)) * .6); return np.clip(mix(col, INK, smooth(.02, .008, d)), 0, 1)
def rug(seed):
    """Tapete tecido à mão: barras, losangos e o fuso no centro."""
    n = 1024; x, y = grid(n); f = pfbm(x, y, 60, 6, seed, 2) * .5 + pfbm(x, y, 6, 60, seed + 1, 2) * .5; wine, plum, sand, teal = map(hx, ('#7a2f3a', '#46354e', '#c9a06a', '#3f6468')); X, Y = np.abs(x - .5) * 2, np.abs(y - .5) * 2; d = np.minimum(1 - X, 1 - Y); col = np.tile(wine, (n, n, 1))
    col = np.where((d < .16)[..., None], plum, col); t = np.where(1 - X < 1 - Y, y, x); z = np.abs((t * 14) % 1 - .5) * 2; col = np.where(((d > .045) & (d < .13) & (np.abs((d - .0875) / .0425) < z))[..., None], sand, col)
    for a, b, c in ((.035, .045, sand), (.13, .14, sand), (.16, .172, teal)): col = np.where(((d > a) & (d < b))[..., None], c, col)
    o = X + Y; 
    for a, b, c in ((.62, .70, sand), (.44, .60, teal), (.40, .44, sand), (.0, .30, plum)): col = np.where(((o > a) & (o < b) & (d > .18))[..., None], c, col)
    s = (np.abs(x - .5) < .055 * np.clip(1 - np.abs(y - .5) / .13, 0, 1)) | ((np.abs(np.hypot(x - .5, y - .5) - .085) < .008)); col = np.where(s[..., None], hx('#dcb878'), col); q = np.abs(((x * 7) % 1) - .5) + np.abs(((y * 7) % 1) - .5); col = np.where(((q < .16) & (o > .74) & (d > .2))[..., None], sand, col)
    p = posterize(np.clip(pfbm(x, y, 4, 4, seed + 3) * 1.5 - .25, 0, .999), 4); col = col * (.62 + .36 * p + .3 * f)[..., None]; return np.clip(mix(col, col * .6 + .1, smooth(.58, .75, pfbm(x, y, 3, 3, seed + 5)) * .5), 0, 1)
def patchwork(seed):
    """Lona remendada dos toldos: retalhos costurados."""
    n = 1024; x, y = grid(n); wx = x + (pfbm(x, y, 5, 5, seed) - .5) * .05; wy = y + (pfbm(x, y, 5, 5, seed + 1) - .5) * .05; g = np.random.RandomState(seed); cs = [hx(c) for c in ('#7d3a3e', '#8a6a4a', '#5a4664', '#a07a50', '#4a5e60', '#93555a', '#6e5a50')]
    row = np.floor(wy * 5).astype(int) % 5; k = np.array([3, 4, 3, 5, 4])[row]; off = np.array([.1, .3, .55, .2, .7])[row]; fx, fy = ((wx + off) * k) % 1, (wy * 5) % 1; i = (np.floor((wx + off) * k).astype(int) % k + row * 5); col = np.array([cs[q] * v for q, v in zip(g.randint(0, 7, 30), g.uniform(.8, 1.15, 30))])[i]
    d = np.minimum(np.minimum(fx, 1 - fx) / k, np.minimum(fy, 1 - fy) / 5); p = posterize(np.clip(pfbm(x, y, 8, 3, seed + 3, 4) * 1.5 - .25, 0, .999), 4); st = (i % 3 == 0) & ((np.floor((x + y) * 30) % 3) < 1); col = np.where(st[..., None], col * 1.35, col) * (.7 + .55 * p)[..., None]
    col = mix(col, INK, smooth(.004, .001, d) * .8); dash = (np.abs(d - .011) < .0022) & (((x + y) * 70 % 1) < .55); return np.clip(np.where(dash[..., None], hx('#d8bd8c'), col), 0, 1)
def medal(seed):
    """Medalhão do piso: anéis de bronze e raios em volta da Roca."""
    n = 1024; x, y = grid(n); X, Y = (x - .5) * 2, (y - .5) * 2; r = np.hypot(X, Y); a = np.arctan2(Y, X); br = metal(n, seed, '#8a6232', '#ecc478', '#5f7f70', .25); st = masonry(FLOORS[1], seed + 1, floor=True, joint='#3a2e36', bright=.72); col = st * .9; g = np.zeros((n, n)); lines = np.full((n, n), 9.)
    for q in (.955, .80, .47): lines = np.minimum(lines, np.maximum(np.abs(r - q) - .018, 0))
    for k in range(12): t = k * np.pi / 6; s, w = X * np.cos(t) + Y * np.sin(t), -X * np.sin(t) + Y * np.cos(t); lines = np.minimum(lines, np.maximum.reduce([np.abs(w) - .012, .47 - s, s - .80, np.zeros((n, n))])); lines = np.minimum(lines, np.maximum(np.abs(w) - .034 * np.clip(1 - np.abs(s - .635) / .1, 0, 1), np.maximum(np.abs(s - .635) - .1, 0)).clip(0))
    g = smooth(.004, .0, lines); col = mix(col, INK, smooth(.02, .004, lines) * .75); z = np.abs(((a / (2 * np.pi) * 48) % 1) - .5) * 2; col = np.where(((r > .83) & (r < .93) & (np.abs((r - .88) / .05) < z * .9))[..., None], hx('#5a4458') * (.8 + .4 * pfbm(x, y, 6, 6, seed + 4))[..., None], col); return np.clip(mix(col, br, g), 0, 1)
def enamel(seed):
    """Cinco faixas de esmalte gasto, uma por raridade, para os setores da Roda."""
    n = 512; x, y = grid(n); cs = np.array([hx(c) for c in ('#85808a', '#3f69a8', '#79498f', '#c08a34', '#e2d8c0')]); f = pfbm(x, y, 10, 5, seed, 5); p = posterize(np.clip(f * 1.5 - .25, 0, .999), 4); col = cs[np.minimum((x * 5).astype(int), 4)] * (.66 + .5 * p)[..., None]; return np.clip(mix(col, metal(n, seed + 2, '#4a3324', '#8a6a40', '#3f6a62', .4), smooth(.60, .64, pfbm(x, y, 8, 8, seed + 7, 5))), 0, 1)
def glass(seed):
    """Vidro âmbar em losangos de chumbo."""
    n = 256; x, y = grid(n); a, b = (x * 3 + y * 3) % 1, (x * 3 - y * 3) % 1; d = np.minimum(np.minimum(a, 1 - a), np.minimum(b, 1 - b)); c = mix(np.tile(hx('#ffb347'), (n, n, 1)), hx('#ffe2a0'), pfbm(x, y, 3, 3, seed)); return mix(c, INK, smooth(.09, .05, d))

for k in ('floor3', 'ruin', 'drum', 'dirt', 'floor2'): REG.pop(k); PAINT.pop(k)
REG.update(plate=(1536, 1536, 512, 512, 4, 4), rug=(1536, 1024, 512, 512, 4, 4), awning=(0, 1536, 512, 512, 4, 4), plank=(1536, 512, 512, 512, 4, 4), medal=(1024, 512, 512, 512, 2, 2), enamel=(1280, 1792, 256, 256, 5, 1), glass=(1152, 1856, 128, 128, 1, 1))
# A faixa clara das arestas ocupava este canto; aqui ela é mais curta para caber o vidro.
for k, y in (('stoneedge', 1792), ('woodedge', 1856), ('ironedge', 1920)): REG[k] = (1024, y, 128, 64, 1, .2)
PAINT.update({**{f'wall{i}': lambda i=i: plaster(i, 41 + i * 13, ('#b9a288', '#ab9484', '#b9a288', '#8c7688')[i]) for i in range(4)}, **{f'floor{i}': lambda i=i: masonry(FLOORS[i], 17 + i, floor=True, joint='#3a2e36', bright=.9) for i in range(2)}},
  plate=lambda: plates(3), rug=lambda: rug(5), awning=lambda: patchwork(9), medal=lambda: medal(13), enamel=lambda: enamel(3), glass=lambda: glass(3), plank=lambda: wood(1024, 12, 19, base=HONEY, worn=.45), wood=lambda: wood(1024, 8, 3, base=HONEY, worn=.35), deck=lambda: wood(1024, 12, 9, base=('#6b5148', '#5d4640', '#785c50', '#544046'), worn=.4),
  bronze=lambda: metal(512, 13, '#5c3f28', '#c79a58', '#4b7a6c', .35), linen=lambda: cloth(512, 512, '#a08a70', 23), cut=lambda: masonry(C.CUT, 31, bright=1.1), stoneedge=lambda: C.strip('#8d7768', '#cdb198'), woodedge=lambda: C.strip('#8a5e3e', '#cf9860'))

# ---------------------------------------------------------------- paredes

def sides(K, fn):
    for i, sg in enumerate((1, -1)):
        with K.at(0, 0, 0, ry=0 if sg > 0 else np.pi): fn(K, i)
def dado(K, x0=-2., x1=2.):
    """Lambri de tábuas até a cintura, com régua."""
    n = max(1, round((x1 - x0) * 1.)); 
    for i in range(n): a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n; K.quad([(a, .3, FACE + .06), (b, .3, FACE + .06), (b, 1.2, FACE + .06), (a, 1.2, FACE + .06)], 'deck', [(a + 2, .3), (b + 2, .3), (b + 2, 1.2), (a + 2, 1.2)], sub=(1, 3))
    K.box(((x0 + x1) / 2, 1.24, FACE + .05), (x1 - x0, .1, .14), 'wood', .025, along='x', skip='-x +x -z')
def post(K, x, w, y0, y1, d=.1): K.box((x, (y0 + y1) / 2, FACE + d / 2), (w, y1 - y0, d), 'wood', .02, along='y', skip='-z -y +y')
def pipe(K, x0, x1, y, r=.07, z=FACE + .2, clamp=True):
    """Cano de bronze deitado, com luva e braçadeira."""
    with K.at(x0, y, z, rz=-np.pi / 2):
        K.lathe([(r, 0), (r, x1 - x0)], 7, 'bronze', .12)
        if clamp: K.lathe([(r, .0), (r + .03, .02), (r + .03, .14), (r, .16)], 7, 'bronze', .12)
    if clamp: K.box(((x0 + x1) / 2, y, FACE + .1), (.07, .26, .24), 'iron', .015, skip='-z')
def riser(K, x, y0, y1, r=.09, z=FACE + .2):
    with K.at(x, y0, z): K.lathe([(r, 0), (r, y1 - y0)], 7, 'bronze', .12); [K.lathe([(r, h), (r + .035, h + .02), (r + .035, h + .12), (r, h + .14)], 7, 'bronze', .12) for h in (.05, (y1 - y0) * .5, y1 - y0 - .2)]
def hoop(K, x, y, z, r, mat='bronze', n=10, w=.05, spokes=4):
    """Volante de registro ou roda pequena, de frente."""
    with K.at(x, y, z):
        for i in range(n):
            a = 2 * np.pi * i / n
            with K.at(np.cos(a) * r, np.sin(a) * r, 0, rz=a): K.box((0, 0, 0), (w, 2 * r * np.tan(np.pi / n) + w * .6, w), mat, 0, skip='-y +y')
        for i in range(spokes // 2):
            with K.at(0, 0, 0, rz=i * 2 * np.pi / spokes + .4): K.box((0, 0, 0), (2 * r, w * .7, w * .7), mat, 0, skip='-x +x')
        K.box((0, 0, .02), (w * 2, w * 2, w * 1.8), mat, .015)
def dial(K, x, y, r=.17):
    with K.at(x, y, FACE + .02, rx=np.pi / 2): K.lathe([(r, 0), (r, .12), (r - .035, .14), (r - .04, .11)], 12, 'bronze', .1); K.lathe([(r - .04, .11), (0, .11)], 12, 'wax', .06)
    with K.at(x, y, FACE + .145, rz=.7): K.box((0, r * .28, 0), (.018, r * .6, .01), 'dark', 0)
def side(K, i, kind, up=False, dado_=True):
    m = f'wall{i}'; Y = (0, 2, 4)
    for y0, y1 in zip(Y[:-1], Y[1:]):
        for x in range(4): K.quad([(x - 2, y0, FACE), (x - 1, y0, FACE), (x - 1, y1, FACE), (x - 2, y1, FACE)], m, [(x, y0), (x + 1, y0), (x + 1, y1), (x, y1)])
    for s in (-1, 1): post(K, s * 1.93, .14, 0 if up else .3, 4 if up else 3.7)
    if not up: dado(K); pipe(K, -2, 2, 3.42)
    if kind == 'cano':
        riser(K, .9, 1.28, 3.42); hoop(K, .9, 2.2, FACE + .42, .2); K.box((.9, 2.2, FACE + .3), (.07, .07, .2), 'bronze', 0); dial(K, .35, 2.55); K.box((.62, 2.55, FACE + .06), (.4, .05, .05), 'bronze', 0)
    if kind == 'escora':
        for s in (-1, 1):
            with K.at(s * 1.0, 2.5, FACE + .045, rz=s * .72): K.box((0, 0, 0), (.13, 2.6, .09), 'wood', .02, along='y', skip='-z')
        post(K, 0, .15, 1.28, 3.7)
    if kind == 'x':
        for s in (-1, 1):
            with K.at(0, 2.0, FACE + .04 + .012 * s, rz=s * .78): K.box((0, 0, 0), (.14, 5.1, .09), 'wood', .02, along='y', skip='-z -y +y')
    if kind == 'janela':
        # Janela de vidro âmbar: alguém mora aqui.
        K.quad([(-.75, 1.0, FACE + .03), (.75, 1.0, FACE + .03), (.75, 2.7, FACE + .03), (-.75, 2.7, FACE + .03)], 'glass', [(0, 0), (1, 0), (1, 1), (0, 1)])
        for s in (-1, 1): post(K, s * .8, .14, .92, 2.8, .14)
        post(K, 0, .07, 1, 2.7, .09)
        for y, h in ((.95, .14), (2.76, .14)): K.box((0, y, FACE + .09), (1.9, h, .2), 'wood', .025, along='x', skip='-z')
        K.box((0, 1.85, FACE + .05), (1.5, .07, .09), 'wood', .01, along='x', skip='-z')
    if up: K.box((0, 3.86, FACE + .06), (4, .28, .16), 'wood', .03, along='x', skip='-x +x -z'); K.box((0, .1, FACE + .05), (4, .2, .12), 'wood', .025, along='x', skip='-x +x -z')
def wall(a, b, up=False):
    K = Kit(7 + len(f'{a}{b}')); sides(K, lambda K, i: side(K, (3 if up else (0, 1)[i]), (a, b)[i], up))
    if not up: footing(K)
    return K
def wall_half():
    K = Kit(3)
    def one(K, i):
        o = 1 if i == 0 else -1
        for y0 in (0, 2): 
            for x in (-1, 0): K.quad([(o + x, y0, FACE), (o + x + 1, y0, FACE), (o + x + 1, y0 + 2, FACE), (o + x, y0 + 2, FACE)], 'wall0', [(x + 1, y0), (x + 2, y0), (x + 2, y0 + 2), (x + 1, y0 + 2)])
        dado(K, o - 1, o + 1); pipe(K, o - 1, o + 1, 3.42, clamp=False)
        for s in (-1, 1): post(K, o + s * .93, .14, .3, 3.7)
    sides(K, one)
    with K.at(1): footing(K, -1, 1)
    return K
def faced(front, seed):
    """Parede com um móvel embutido só na frente; as costas são lisas."""
    K = Kit(seed); side(K, 0, None); front(K)
    with K.at(0, 0, 0, ry=np.pi): side(K, 1, None)
    footing(K); return K
def pot(K, x, y, z, r, h, mat):
    with K.at(x, y, z): K.lathe([(r * .7, 0), (r, h * .35), (r * .92, h * .7), (r * .5, h * .85), (r * .6, h), (0, h * .96)], 7, mat, .1)
def shelf(K):
    """Prateleiras do Tomé: potes, livros, rolos de pano e caixinhas."""
    g = np.random.RandomState(5)
    for s in (-1, 1): K.box((s * 1.45, 1.75, FACE + .16), (.1, 2.9, .34), 'wood', .02, along='y', skip='-z')
    for y in (.75, 1.45, 2.15, 2.85):
        K.box((0, y, FACE + .16), (2.9, .07, .34), 'wood', .012, along='x', skip='-z -x +x'); x = -1.3
        while x < 1.2 and y < 2.8:
            k = g.randint(4); w = g.uniform(.16, .3)
            if k == 0: pot(K, x + w / 2, y + .035, FACE + .18, w * .45, g.uniform(.25, .42), ('bronze', 'linen', 'wax')[g.randint(3)])
            elif k == 1:
                for j in range(3): h = g.uniform(.26, .4); K.box((x + .04 + j * .075, y + .035 + h / 2, FACE + .16), (.065, h, .22), ('banner', 'deck', 'linen')[j], 0, skip='-y -z')
                w = .26
            elif k == 2: K.box((x + w / 2, y + .13, FACE + .17), (w, .19, .24), 'wood', .015, skip='-y -z'); K.box((x + w / 2, y + .13, FACE + .3), (.05, .06, .02), 'gold', 0, skip='-z')
            else:
                for j in range(3):
                    with K.at(x + .07 + (j % 2) * .1 + (j == 2) * .05 - .05 * (j == 1) * 0, y + .09 + (j == 2) * .1, FACE + .04, rx=np.pi / 2): K.lathe([(.055, 0), (.055, .28), (0, .28)], 6, ('awning', 'linen', 'banner')[j], .08)
                w = .24
            x += w + .08
def forge(K):
    """Forja do Bento: boca em arco com brasas, coifa de bronze e ferramentas ao lado. Fica dentro da espessura da parede."""
    z = FACE + .02
    for s in (-1, 1): K.box((s * 1.02, .95, z + .1), (.42, 1.9, .3), 'cut', .04, skip='-z -y')
    K.box((0, .34, z + .12), (1.7, .62, .34), 'cut', .04, skip='-z -y'); K.quad([(-.82, .64, z + .01), (.82, .64, z + .01), (.82, 1.95, z + .01), (-.82, 1.95, z + .01)], 'dark')
    C.ring(K, .82, 1.2, z + .1, .16, 1.62, 9, k=.5); K.quad([(-.8, .66, z + .27), (.8, .66, z + .27), (.72, .86, z + .02), (-.72, .86, z + .02)], 'ember')
    g = np.random.RandomState(3)
    for i in range(12): K.rock((g.uniform(-.7, .7), .74, z + g.uniform(.08, .24)), (.09, .07, .08), 'ember' if i % 3 else 'dark')
    # Coifa: sobe acima da cabeça e some no alto.
    y0, y1 = 2.32, 3.75; a, b, d0, d1 = 1.3, .5, .62, .3; f = [(-a, y0, z + d0), (a, y0, z + d0), (b, y1, z + d1), (-b, y1, z + d1)]; K.quad(f, 'bronze', sub=(3, 3)); K.quad([(a, y0, z + d0), (a, y0, z), (b, y1, z), (b, y1, z + d1)], 'bronze'); K.quad([(-a, y0, z), (-a, y0, z + d0), (-b, y1, z + d1), (-b, y1, z)], 'bronze'); K.quad([(-a, y0, z), (a, y0, z), (a, y0, z + d0), (-a, y0, z + d0)], 'dark'); K.box((0, y0, z + d0 / 2), (2 * a + .08, .12, d0 + .06), 'bronze', .025, skip='-z')
    for x in np.linspace(-1.15, 1.15, 7): K.box((x, y0, z + d0 + .04), (.06, .06, .03), 'gold', 0, skip='-z')
    tools(K, 1.55, .5)
def tools(K, x0=-1.2, w=2.4):
    """Ferramentas penduradas em régua."""
    K.box((x0 + w / 2 - (.25 if w < 1 else 0), 2.35, FACE + .1), (w, .1, .07), 'wood', .015, along='x', skip='-z'); n = max(2, int(w / .38))
    for i in range(n):
        x = x0 + w * (i + .5) / n - (.25 if w < 1 else 0); h = (.75, .95, .62)[i % 3]; K.box((x, 2.3 - h / 2, FACE + .12), (.045, h, .045), 'wood' if i % 2 == 0 else 'iron', 0, skip='-z')
        if i % 3 == 0: K.box((x, 2.3 - h, FACE + .13), (.24, .12, .12), 'iron', .02)
        elif i % 3 == 1:
            for s in (-1, 1):
                with K.at(x + s * .05, 2.3 - h, FACE + .12, rz=s * .35): K.box((0, -.08, 0), (.035, .26, .035), 'iron', 0)
        else: hoop(K, x, 2.3 - h, FACE + .12, .1, 'iron', 8, .035, 0)
def rack(K):
    tools(K); K.box((0, 1.42, FACE + .2), (2.9, .09, .42), 'wood', .02, along='x', skip='-z')
    for x in (-1.2, 1.2): K.box((x, 1.3, FACE + .16), (.09, .2, .3), 'wood', .015, skip='-z')
    for x, r, h, m in ((-.9, .13, .3, 'bronze'), (-.55, .09, .22, 'wax'), (.95, .15, .26, 'bronze')): pot(K, x, 1.46, FACE + .22, r, h, m)
def quilt(K):
    """Colcha de retalhos pendurada num varão, e um banco de parede embaixo."""
    K.box((0, 3.12, FACE + .14), (2.7, .07, .07), 'bronze', .015, along='x'); n, m = 6, 4; Z = lambda i, j: FACE + .11 + .05 * np.sin(i * 2.1 + .3) * (.35 + j / m)
    for i in range(n):
        for j in range(m): a, b, c, d = -1.2 + 2.4 * i / n, -1.2 + 2.4 * (i + 1) / n, 3.1 - 1.75 * (j + 1) / m, 3.1 - 1.75 * j / m; K.quad([(a, c, Z(i, j + 1)), (b, c, Z(i + 1, j + 1)), (b, d, Z(i + 1, j)), (a, d, Z(i, j))], 'awning', [(a + 1.4, c), (b + 1.4, c), (b + 1.4, d), (a + 1.4, d)])
def machine(K):
    """Quadro de máquinas do elevador: mostradores, registros e engrenagens."""
    K.box((0, 2.1, FACE + .06), (2.7, 1.55, .14), 'iron', .04, skip='-z'); [dial(K, x, 2.5, .2) for x in (-.95, -.4)]
    with K.at(0, 0, .1): dial(K, -.95, 2.5, .2); dial(K, -.4, 2.5, .2)
    for x in (-1.0, -.65, -.3): K.box((x, 1.85, FACE + .16), (.09, .32, .06), 'dark', 0, skip='-z'); K.box((x, 1.95, FACE + .24), (.05, .05, .2), 'bronze', 0, skip='-z')
    cog(K, .75, 2.2, FACE + .2, .46, 12); cog(K, .28, 1.72, FACE + .24, .24, 8); riser(K, 1.18, 2.85, 3.42, .06); riser(K, -1.1, 2.85, 3.42, .06)
def cog(K, x, y, z, r, n, d=.1):
    with K.at(x, y, z):
        m = n * 2; w = r * .24
        for i in range(n):
            a, b = 2 * np.pi * i / n, 2 * np.pi * (i + 1) / n; p = lambda t, q, h: (np.cos(t) * q, np.sin(t) * q, h); K.quad([p(a, r - w, d / 2), p(a, r, d / 2), p(b, r, d / 2), p(b, r - w, d / 2)], 'bronze'); K.quad([p(a, r, d / 2), p(a, r, -d / 2), p(b, r, -d / 2), p(b, r, d / 2)], 'ironedge'); K.quad([p(b, r - w, d / 2), p(b, r - w, -d / 2), p(a, r - w, -d / 2), p(a, r - w, d / 2)], 'bronze')
            with K.at(np.cos(a) * (r + w * .32), np.sin(a) * (r + w * .32), 0, rz=a): K.box((0, 0, 0), (w * .85, r * 2.6 / n, d), 'bronze', 0, skip='-x -z')
        for i in range(3):
            with K.at(0, 0, 0, rz=i * np.pi / 3): K.box((0, 0, 0), (2 * (r - w * .6), w * .7, d * .7), 'bronze', 0, skip='-x +x -z')
        K.box((0, 0, d * .3), (w * 1.5, w * 1.5, d * 1.3), 'iron', .02, skip='-z')
def wall_cogs():
    """Fiada alta com engrenagens paradas: o que sobrou da casa de máquinas."""
    K = Kit(61)
    def one(K, i): side(K, 3, None, True); cog(K, -.5, 1.9, FACE + .22, 1.15, 16, .14); cog(K, 1.02, 2.75, FACE + .26, .48, 9, .12)
    sides(K, one); return K

# ---------------------------------------------------------------- piso, pano e luz

def sheet(mat, seed, turn=False):
    K = Kit(seed)
    for x in range(2):
        for z in range(2): a, b, c, d = x * 2 - 2, x * 2, z * 2 - 2, z * 2; V = [(a, 0, d), (b, 0, d), (b, 0, c), (a, 0, c)]; K.quad(V, mat, [(v[2] + 2, v[0] + 2) if turn else (v[0] + 2, 2 - v[2]) for v in V])
    return K
def slab(i): K = sheet(f'floor{i}', 70 + i); return K
def disc():
    """Medalhão de bronze em volta da Roca; rente ao piso."""
    K = Kit(75); n = 24; r = 3.4
    for i in range(n):
        a, b = 2 * np.pi * i / n, 2 * np.pi * (i + 1) / n; V = [(0, 0, 0), (np.sin(a) * r, 0, np.cos(a) * r), (np.sin(b) * r, 0, np.cos(b) * r)]; K.add(V, [(0, 1, 0)] * 3, C.uv('medal', [1 + v[0] / r for v in V], [1 - v[2] / r for v in V]), [(0, 1, 2)])
    return K
def carpet():
    K = Kit(76); w, h = 1.75, 1.2
    for i in range(3): a, b = -w + 2 * w * i / 3, -w + 2 * w * (i + 1) / 3; K.quad([(a, 0, h), (b, 0, h), (b, 0, -h), (a, 0, -h)], 'rug', [((a + w) / w * 2, 0), ((b + w) / w * 2, 0), ((b + w) / w * 2, 4), ((a + w) / w * 2, 4)])
    for s in (-1, 1):
        for i in range(12): z = -h + 2 * h * (i + .5) / 12; K.quad([(s * (w + .05), 0, z - s * .06), (s * (w + .05), 0, z + s * .06), (s * (w - .05), 0, z + s * .06), (s * (w - .05), 0, z - s * .06)][::-1], 'linen')
    return K
def tent():
    """Toldo de retalhos, só o lado de baixo: visto de cima ele some, então nunca tapa a câmera."""
    K = Kit(77); n = 6; q = np.linspace(-1, 1, n + 1); H = lambda u, v: -.75 * (1 - u * u) * (1 - v * v * .6) + .06 * np.sin(u * 7 + v * 5)
    for i in range(n):
        for j in range(n):
            V = [(u * 2.9, H(u, v), w * 2.1) for u, v, w in ((q[i], q[j], q[j]), (q[i + 1], q[j], q[j]), (q[i + 1], q[j + 1], q[j + 1]), (q[i], q[j + 1], q[j + 1]))]; K.quad(V, 'awning', [(v[0] * .69 + 2, v[2] * .95 + 2) for v in V])
    for u in (-1, 1):
        for v in (-1, 1): a = np.array([u * 2.9, 0, v * 2.1]); b = a + [u * .8, .7, v * .8]; rope(K, a, b)
    return K
def rope(K, a, b, r=.022):
    a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; L = np.linalg.norm(d); s = np.cross(d, (0, 1, 0)); s = s / np.linalg.norm(s) * r; t = np.cross(s / r, d / L) * r
    for p, q in ((s, t), (t, -s), (-s, -t), (-t, s)): K.quad([a + p, a + q, b + q, b + p][::-1], 'rope', [(0, 0), (.1, 0), (.1, .2), (0, .2)], (p + q) / np.linalg.norm(p + q))
def lamp(K, x, y, z, k=1.):
    """Lanterna de papel e bronze; o miolo acende sozinho."""
    with K.at(x, y, z, k=k): K.lathe([(.09, -.42), (.17, -.32), (.17, -.12), (.09, -.02)], 7, 'glass', .14); K.lathe([(.0, .06), (.12, -.02), (.09, -.04)][::-1], 7, 'bronze', .1); K.lathe([(0, -.47), (.1, -.44), (.1, -.41)], 7, 'bronze', .1)
def lanterns():
    """Varal de lanternas, 8 m em x, preso nas duas pontas."""
    K = Kit(78); f = lambda u: -1.0 * (1 - u * u); q = np.linspace(-1, 1, 9)
    for a, b in zip(q[:-1], q[1:]): rope(K, (a * 4, f(a), 0), (b * 4, f(b), 0))
    for s in (-1, 1): rope(K, (s * 4, 0, 0), (s * 3.98, 4, 0))
    for u, k in ((-.74, 1.), (-.36, 1.25), (0, 1.05), (.4, 1.3), (.76, .95)): lamp(K, u * 4, f(u), 0, k)
    return K
def sconce():
    """Candeeiro de bronze no lugar do tocheiro; a chama fica no mesmo ponto."""
    K = Kit(96); K.box((0, .02, -.06), (.2, .5, .1), 'wood', .025)
    with K.at(0, .02, 0, rx=np.pi / 2): K.lathe([(.13, 0), (.10, .04), (0, .05)], 8, 'bronze', .1)
    with K.at(0, .04, .2, rx=-.35): K.box((0, 0, 0), (.05, .05, .44), 'bronze', .012)
    with K.at(0, .1, .42):
        K.lathe([(0, -.1), (.06, -.08), (.15, .06), (.23, .2), (.24, .27), (.2, .27), (.12, .16), (0, .14)], 10, 'bronze', .14); K.lathe([(.18, .22), (0, .25)], 8, 'ember', .1)
        for i in range(3): a = i * 2.094; rope(K, (np.sin(a) * .23, .26, np.cos(a) * .23), (0, .95, -.2), .01)
    return K

# ---------------------------------------------------------------- a Roda quebrada

def fate_base():
    """Suporte da Roda: dois montantes de bronze lavrado, eixo e travessa. A origem é o eixo, a 2,2 m do chão."""
    K = Kit(120)
    for s in (-1, 1):
        for z in (-.34, .34):
            with K.at(s * .62, -1.12, z, rz=s * .5): K.box((0, 0, 0), (.17, 2.35, .13), 'wood', .03, along='y')
            K.box((s * 1.2, -2.12, z), (.4, .16, .28), 'bronze', .04, skip='-y')
        K.box((s * 1.02, -1.8, 0), (.12, .12, .7), 'wood', .02, along='z')
    for z in (-.34, .34): K.box((0, -.02, z), (.34, .4, .14), 'bronze', .05); K.box((0, -1.45, z), (1.5, .12, .1), 'wood', .02, along='x')
    with K.at(0, 0, 0, rx=np.pi / 2): K.lathe([(.07, -.5), (.07, .5)], 8, 'bronze', .1); [K.lathe([(0, s * .5), (.11, s * .48), (.11, s * .4)][::s], 8, 'gold', .1) for s in (-1, 1)]
    # O pedaço que caiu, encostado no pé.
    with K.at(-.35, -2.05, .62, rx=-.35, rz=.25): sector(K, .2, .62, 3, 1.62)
    return K
def sector(K, a, b, c, R=1.6, r=.6):
    """Um setor de esmalte com aro de ouro gasto, dos dois lados."""
    P = lambda t, q, z: (np.cos(t) * q, np.sin(t) * q, z); m = (a + b) / 2
    for z, f in ((.035, 1), (-.035, -1)):
        for t0, t1 in ((a, m), (m, b)): V = [P(t0, r, z), P(t0, R, z), P(t1, R, z), P(t1, r, z)]; K.quad(V[::f], 'enamel', [(c + .15, .1), (c + .15, .9), (c + .85, .9), (c + .85, .1)][::f])
def fate_wheel():
    """A Roda das Almas gasta: quinze setores, três arrancados, aro partido e raios de fuso."""
    K = Kit(121); n = 15; R = 1.62; gone = (3, 4, 5); ranks = [0, 1, 0, 2, 0, 1, 3, 0, 1, 0, 2, 0, 1, 4, 0]
    for i in range(n):
        a, b = 2 * np.pi * i / n, 2 * np.pi * (i + 1) / n
        if i not in gone: sector(K, a + .012, b - .012, ranks[i], R, .62)
        for j in range(2):
            if i == 4 or (i == 3 and j) or (i == 5 and not j): continue
            t = a + (b - a) * (j + .5) / 2
            for q, w, d in ((R + .06, .16, .2), (.56, .11, .16)):
                if q < 1 or i not in gone or True:
                    with K.at(np.cos(t) * q, np.sin(t) * q, 0, rz=t): K.box((0, 0, 0), (w, 2 * q * np.tan(np.pi / n / 2) + .02, d), 'bronze', .025, skip='-y +y')
        broken = i in (4, 5); L = .42 if broken else 1.0
        with K.at(0, 0, 0, rz=a + (.05 if broken else 0)):
            with K.at(.6, 0, 0, rz=-np.pi / 2): K.lathe([(.03, 0), (.05, L * .2), (.075, L * .5), (.05, L * .8), (.03, L)], 6, 'wood' if broken else 'gold', .1)
        if i not in (4, 5):
            with K.at(np.cos(a) * (R + .16), np.sin(a) * (R + .16), 0, rz=a - np.pi / 2): K.lathe([(.05, 0), (.075, .05), (.03, .13), (0, .17)], 6, 'gold', .1)
    for i in range(3):
        with K.at(0, 0, 0, rz=i * np.pi / 3): K.box((0, 0, 0), (1.1, .08, .1), 'bronze', .015, skip='-x +x')
    with K.at(0, 0, 0, rx=np.pi / 2): K.lathe([(0, -.17), (.12, -.16), (.24, -.08), (.24, .08), (.12, .16), (0, .17)], 12, 'gold', .1)
    return K

KEEP = 'pier pier_up door_arch barrel_large barrel_small box_large box_small box_stacked crates_stacked keg trunk_large_A table_medium stool candle_triple coin_stack_small chest chest_gold roca_base roca_roda elevador'.split()
C.PIECES = {**{k: C.PIECES[k] for k in KEEP}, **dict(wall=lambda: wall(None, 'cano'), wall_b=lambda: wall('escora', None), wall_c=lambda: wall('cano', 'escora'), wall_up=lambda: wall('x', 'janela', True), wall_up_b=lambda: wall('janela', 'x', True), wall_cogs=wall_cogs, wall_half=wall_half,
  wall_shelf=lambda: faced(shelf, 63), wall_forge=lambda: faced(forge, 64), wall_tools=lambda: faced(rack, 65), wall_quilt=lambda: faced(quilt, 66), wall_machine=lambda: faced(machine, 67),
  floor_tile_large=lambda: slab(0), floor_tile_b=lambda: slab(1), floor_plank=lambda: sheet('plank', 73, True), floor_plate=lambda: sheet('plate', 74), floor_medal=disc, floor_rug=carpet, tent=tent, lanterns=lanterns, torch_mounted=sconce, roda_base=fate_base, roda_aro=fate_wheel)}
def piece(name):
    V, N, U, F = C.PIECES[name]().done(); A = C.occlude(V, N, F, ground=not name.startswith(('floor', 'tent', 'lanterns', 'torch', 'wall_up', 'wall_cogs', 'pier_up', 'roda'))); return name, C.weld(V, N, U, A, F)

if __name__ == '__main__':
    os.makedirs(C.SAIDA, exist_ok=True)
    with Pool(4) as pool: paint = pool.map_async(C.swatch, REG, 1); parts = dict(pool.map(piece, C.PIECES, 1)); im = C.atlas(dict(zip(REG, paint.get())))
    for name, (V, N, U, A, F) in parts.items(): print(f'{name:26s} {len(F):5d} tri {len(V):5d} vert  {V.min(0).round(2)} {V.max(0).round(2)}')
    im.save(os.path.join(C.SAIDA, 'patamar.png')); C.glb(os.path.join(C.SAIDA, 'patamar.glb'), parts, im); print('total', sum(len(p[4]) for p in parts.values()))
