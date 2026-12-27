"""Pintura da textura: cor em planos, sombra violeta, arestas claras e desgaste. Tudo por posição, sem emendas."""
import numpy as np
from pecas import smooth, unit

def hx(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
SHADE = hx('#4a3f78')  # a sombra tem cor

def noise(p, f, seed=0):
    q = np.asarray(p) * f + seed * 17.31; i = np.floor(q).astype(np.int64); t = q - i; t = t * t * (3 - 2 * t); out = 0
    def h(a): 
        n = (a[:, 0] * 374761393 + a[:, 1] * 668265263 + a[:, 2] * 1274126177) & 0x7fffffff; n = ((n ^ (n >> 13)) * 1103515245) & 0x7fffffff; return ((n ^ (n >> 16)) & 0xffff) / 65535
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1): out = out + h(i + [dx, dy, dz]) * (t[:, 0] if dx else 1 - t[:, 0]) * (t[:, 1] if dy else 1 - t[:, 1]) * (t[:, 2] if dz else 1 - t[:, 2])
    return out
def fbm(p, f, seed=0): return (noise(p, f, seed) + noise(p, f * 2.1, seed + 1) * .5 + noise(p, f * 4.3, seed + 2) * .25) / 1.75
def mix(a, b, t): t = np.clip(np.asarray(t, float), 0, 1)[:, None]; return a * (1 - t) + b * t
def lay(n, c): return np.tile(c, (n, 1))
def band(x, c, w, s=.35): return 1 - smooth(w * (1 - s), w * (1 + s), np.abs(x - c))

def light(col, x, ao=1.0, top=.16, edge=.5, dark=.35):
    """Luz pintada: oclusão violeta, topo mais claro, arestas de pincel."""
    a = smooth(.12, .92, x['ao']); k = (1 - a) * ao
    col = col * (1 - k[:, None] * (1 - SHADE * 1.15) * .86)
    col = col * (1 - top * .5 + top * smooth(-.6, .9, x['N'][:, 1]))[:, None]
    j = noise(x['P'], 60, 5) * .5 + .5
    col = mix(col, col * 1.35 + .10, smooth(.10, .36, x['c']) * edge * j); return mix(col, col * .55, smooth(.08, .32, -x['c']) * dark)

def planes(x, f=(30, 2.2, 30), amt=.12, seed=0, slant=.45):
    """Dobras a pincel: riscos longos em diagonal, claros e escuros, que afinam nas pontas."""
    p = x['P'].copy(); y = p[:, 1].copy(); w = noise(p, 7, seed + 9) * .06; p[:, 0] += slant * y * .5 + w; p[:, 2] += slant * y * .35 + w
    q = np.stack([p[:, 0] * f[0], y * f[1], p[:, 2] * f[2]], 1); n = noise(q, 1, seed); m = noise(q * [2.1, 1.6, 2.1], 1, seed + 3); big = noise(x['P'], 5, seed + 5)
    return 1 + amt * (.9 * smooth(.62, .74, n) - 1.25 * (1 - smooth(.24, .36, n)) + .45 * smooth(.72, .80, m) - .6 * (1 - smooth(.18, .26, m)) + .8 * (big - .5))

def cloth(base, amt=.13, wear=.5, hemc=None, hemw=.0, seed=0):
    def f(x):
        n = len(x['P']); c = lay(n, hx(base) if isinstance(base, str) else base) * planes(x, amt=amt, seed=seed)[:, None]
        c = c * (.95 + .1 * noise(x['P'], 140, seed))[:, None]
        if hemc is not None: c = mix(c, lay(n, hx(hemc)), band(x['e'], .016, hemw) * smooth(.25, .45, noise(x['P'], 45, 9)))
        # Barra gasta e suja.
        c = mix(c, c * .62 + hx('#5a4436') * .22, (1 - smooth(.0, .05, x['e'])) * wear * smooth(.3, .7, fbm(x['P'], 28, 4)))
        return light(c, x, top=.22)
    return f

NEUTRAL = np.array([.80, .80, .80])
def emblem(P):
    """Fuso e roda partida nas costas."""
    x, y = P[:, 0], P[:, 1] - 1.31; r = np.hypot(x, y); a = np.arctan2(y, x); g = np.zeros(len(P))
    broken = np.abs(np.angle(np.exp(1j * (a + .9)))) > .42
    g = np.maximum(g, band(r, .078, .0042) * broken); g = np.maximum(g, band(r, .047, .0032) * (np.abs(np.angle(np.exp(1j * (a - 2.2)))) > .5))
    sp = np.clip(.0125 * (1 - np.abs(y + .01) / .125), 0, 1); g = np.maximum(g, (np.abs(x) < sp) * 1.0 * (np.abs(np.abs(x) - sp) < .0035)); g = np.maximum(g, band(x, 0, .0022) * (np.abs(y) < .115))
    for k in range(8): t = k * np.pi / 4 + .2; d = np.abs(x * np.sin(t) - y * np.cos(t)); g = np.maximum(g, band(d, 0, .0026) * (r > .078) * (r < .096) * ((x * np.cos(t) + y * np.sin(t)) > 0))
    return g * (P[:, 2] < 0)

GOLD, GOLDL = hx('#D9A83E'), hx('#FFE08A')
def jacket(x):
    P = x['P']; n = len(P); c = lay(n, NEUTRAL) * planes(x, amt=.15, seed=2)[:, None] * (.95 + .1 * noise(P, 140, 1))[:, None]; g = np.zeros(n)
    if x['part'].tag == 'espadachim':
        c = c * .66; g = np.maximum(np.maximum(emblem(P), band(x['e'], .013, .0042)), band(x['e'], .024, .0018))
        # Três voltas de fio no peito, do lado sem ombreira.
        for k, yy in enumerate((1.375, 1.335, 1.297)): g = np.maximum(g, band(np.hypot(P[:, 0] - .105, (P[:, 1] - yy)), .018, .003) * (P[:, 2] > 0))
        g = g * smooth(.2, .38, noise(P, 70, 8))
    else:
        c = mix(c, c * .6, smooth(.58, .72, fbm(P, 11, 6)) * .5); 
        # Remendo costurado nas costas.
        X, Y = P[:, 0] + .05, P[:, 1] - 1.22; inb = (np.abs(X + Y * .2) < .05) & (np.abs(Y - X * .15) < .042) & (P[:, 2] < 0); c = mix(c, lay(n, hx('#a08e78')) * planes(x, amt=.1, seed=7)[:, None], inb * .85)
        ed = (np.maximum(np.abs(X + Y * .2) / .05, np.abs(Y - X * .15) / .042)); st = (np.abs(ed - 1.0) < .09) & (P[:, 2] < 0) & (np.sin((X + Y) * 520) > -.1); c = mix(c, lay(n, hx('#e0d2b4')), st * .8)
    c = mix(c, c * .68, (1 - smooth(.0, .035, x['e'])) * smooth(.35, .7, fbm(P, 30, 4)) * .7)
    c = light(c, x, top=.24); lit = np.maximum(emblem(P) * .85, band(x['e'], .013, .0042) * .42) if x['part'].tag == 'espadachim' else np.zeros(n); return mix(c, lay(n, GOLD) * (.72 + .5 * smooth(.2, .9, x['ao']))[:, None], g), 1 - g, lit

def skirt(x):
    P = x['P']; n = len(P); esp = x['part'].tag == 'espadachim'; c = lay(n, NEUTRAL * (.62 if esp else 1)) * planes(x, f=(24, 1.3, 24), amt=.24, seed=3)[:, None] * (.95 + .1 * noise(P, 140, 1))[:, None]
    c = mix(c, c * .45 + hx('#6a4a34') * .08, (1 - smooth(.0, .07, x['e'])) * smooth(.4, .65, fbm(P, 24, 4)) * .6); c = c * (1 - .30 * smooth(.3, 1.0, x['b']))[:, None]
    g = np.maximum(band(x['e'], .016, .0052), band(x['e'], .030, .0020)) * smooth(.22, .34, noise(P, 34, 8)) if esp else np.zeros(n)
    return mix(light(c, x, top=.12), lay(n, GOLD) * (.72 + .5 * smooth(.2, .9, x['ao']))[:, None], g), 1 - g, g * .40

def leather(base='#5f3d2c', stitch=True, edge='#a87850'):
    def f(x):
        n = len(x['P']); c = lay(n, hx(base)) * (.86 + .28 * fbm(x['P'], 34, 3))[:, None]; c = mix(c, c * .7, smooth(.62, .68, noise(x['P'], 22, 6)) * .5)
        if stitch and np.ptp(x['b']) > 1.5:
            b = np.abs(x['b']); c = mix(c, lay(n, hx(edge)), smooth(.84, .92, b) * .55 * smooth(.2, .5, noise(x['P'], 60, 2)))
            c = mix(c, lay(n, hx('#c9a878')), band(b, .68, .055) * (np.sin(x['a'] * 700) > .05) * .7)
        return light(c, x, top=.3, edge=.75)
    return f

def metal(base='#7d8794', rust=.25, hi='#d9e2ee', rustc='#7a4a30', edge=.45):
    def f(x):
        P, N = x['P'], x['N']; n = len(P); c = lay(n, hx(base))
        # Reflexo pintado em faixas, como chapa polida à mão.
        s = N[:, 1] * .8 + N[:, 0] * .25 + N[:, 2] * .25 + (fbm(P, 9, 2) - .5) * .5; c = c * (.60 + .5 * smooth(-.5, .55, s))[:, None]; c = mix(c, lay(n, hx(hi)), smooth(.62, .70, s) * .55); c = mix(c, c * .62 + SHADE * .10, 1 - smooth(-.45, -.35, s))
        q = P @ np.array([[.3, .9, .1], [.7, -.3, .5], [-.5, .3, .8]]); scr = (noise(q * [260, 18, 260], 1, 4) > .86) * (noise(P, 16, 5) > .5); c = mix(c, c * 1.35 + .06, scr * .6)
        c = mix(c, lay(n, hx(hi)), smooth(.16, .34, x['c']) * edge)  # quina batida, quase branca
        r = smooth(.5 - rust * .35, .62 - rust * .3, fbm(P, 20, 11) * .8 + (1 - x['ao']) * .35 - .02) * min(1, rust * 1.9); c = mix(c, lay(n, hx(rustc)) * (.65 + .6 * noise(P, 70, 3))[:, None], r)
        return light(c, x, top=.12, edge=.55 if edge < .4 else 1.0)
    return f

def wood(x):
    n = len(x['P']); c = lay(n, hx('#5a3a28')) * (.7 + .5 * noise(x['P'] * [120, 9, 120], 1, 3))[:, None]; return light(c, x, edge=.6)

# --- Rosto ---
FACE = {}
def skin(x):
    P, N = x['P'], x['N']; n = len(P); F = FACE; c = lay(n, np.array([.93, .93, .93])); tint = np.ones(n)
    a = smooth(.1, .9, x['ao']); c = c * (1 - (1 - a)[:, None] * np.array([.30, .46, .42])); c = c * (.93 + .09 * smooth(-.7, .6, N[:, 1]))[:, None]
    if 'eye' in F:
        X, Y, Z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; ex, ey, ez = F['eye']; head = (Y > F['chin'] - .03) & (Z > ez - .075); h = F['h'] / .235
        def blob(cx, cy, rx, ry): return np.exp(-(((X - cx * h) / (rx * h)) ** 2 + ((Y - cy) / (ry * h)) ** 2)) * head
        my = F['mouth']
        # Planos de manhwa: maçã, lateral do nariz, sob o lábio e sombra do cabelo.
        plane = smooth(.50, .56, X / h / .062 * .5 + (ey - Y) / h * 2.2 - (Z - ez) / h * 3.0 + .06) * head * (1 - smooth(ey - .03 * h, ey - .006 * h, Y)) * smooth(F['chin'] - .02, F['chin'] + .01, Y); c = mix(c, c * [.86, .80, .82], plane * F.get('hollow', .55))
        c = mix(c, c * [1.0, .80, .76], blob(.040, ey - .034 * h, .017, .012) * .45); c = mix(c, c * [.86, .78, .80], blob(.022, ey + .002, .020, .011) * .55)
        c = mix(c, c * [.80, .58, .56], (np.exp(-((X / (.021 * h)) ** 4 + ((Y - my) / (.0075 * h)) ** 2)) * (Z > ez)) * .38); c = mix(c, c * .30, np.exp(-((X / (.020 * h)) ** 6 + ((Y - my - .0004) / (.0014 * h)) ** 2)) * (Z > ez) * .85); c = mix(c, c * [.84, .78, .80], blob(0, my - .015 * h, .012, .0045) * .8)
        c = mix(c, c * [.80, .72, .74], np.exp(-(((X - .0125 * h) / (.004 * h)) ** 2 + ((Y - F['nose']) / (.0045 * h)) ** 2)) * head * .8)
        # Sobrancelhas: risco grosso que afina para fora.
        u = (X - F['b0'] * h) / ((F['b1'] - F['b0']) * h); yc = F['browy'] + F['arch'] * h * np.sin(np.clip(u, 0, 1) * 2.0) - F['tilt'] * h * (1 - np.clip(u, 0, 1)); wd = F['browt'] * h * np.clip(1.05 - u ** 2 * .9, .05, 1)
        br = (1 - smooth(wd * .75, wd * 1.15, np.abs(Y - yc) + (noise(P * [1, .35, 1], 900, 3) - .5) * .0016)) * (u > -.03) * (u < 1) * (Z > ez - .02); c = mix(c, lay(n, F['browc']), br * .95); tint = 1 - br * .95
        c = mix(c, c * [.55, .45, .52], (1 - smooth(.0, .0055 * h, np.abs(Y - ey - .008 * h - .001) )) * blob(ex / h, ey + .008 * h, .018, .02) * .95)
        c = mix(c, c * [.62, .50, .58], np.exp(-(((Y - ey - .0165 * h - (X - ex) * .12) / (.0016 * h)) ** 2)) * blob(ex / h, ey + .016 * h, .015, .02) * .7)  # dobra da pálpebra
        if F.get('stubble'):
            jaw = smooth(my + .018 * h, my - .004, Y) if False else (1 - smooth(my - .002, my + .022 * h, Y + X * -.35)); must = np.exp(-(((Y - my - .011 * h) / (.006 * h)) ** 2)) * (X < .03 * h)
            st = np.maximum(jaw * (Y > F['chin'] - .02), must) * head * (.55 + .45 * (noise(P, 700, 3) > .45)); c = mix(c, c * [.52, .47, .50], st * F['stubble'])
        for (x0, y0, x1, y1, w) in F.get('scars', ()):
            A, Bq = np.array([x0, y0]), np.array([x1, y1]); q = np.stack([P[:, 0] / h, (Y - ey) / h], 1); t = np.clip(((q - A) @ (Bq - A)) / ((Bq - A) @ (Bq - A)), 0, 1); d = np.linalg.norm(q - A - t[:, None] * (Bq - A), axis=1); k = w * (1 - (2 * t - 1) ** 4 * .7)
            c = mix(c, c * [1.02, .80, .78], (d < k * 1.9) * head * .55); c = mix(c, c * [.70, .46, .46], (d < k * .7) * head * .75)
    if 'eye' in F and F.get('lines'):  # rugas: riscos finos e espelhados
        q = np.stack([X / h, (Y - ey) / h], 1)
        for (x0, y0, x1, y1, w) in F['lines']:
            A, Bq = np.array([x0, y0]), np.array([x1, y1]); t = np.clip(((q - A) @ (Bq - A)) / ((Bq - A) @ (Bq - A)), 0, 1); d = np.linalg.norm(q - A - t[:, None] * (Bq - A), axis=1); k = w * (1 - (2 * t - 1) ** 4 * .6); c = mix(c, c * [.66, .52, .56], (1 - smooth(k * .8, k * 2.2, d)) * head * .75)
    for (p0, r) in F.get('soot', ()): d = np.linalg.norm(P - p0, axis=1); c = mix(c, c * .42 + .02, (1 - smooth(r * .35, r, d)) * smooth(.30, .62, fbm(P, 26, 17)) * .85)
    if x['part'].tag == 'descartado':  # selo de registro riscado no peito
        d = np.hypot(P[:, 0] - .035, P[:, 1] - 1.375); s = np.maximum(band(d, .018, .003), band(P[:, 0] - .035 + (P[:, 1] - 1.375), 0, .003) * (d < .028)); c = mix(c, c * [.45, .38, .5], s * (P[:, 2] > 0) * .85)
    for (cen, r) in F.get('mark', ()):
        d = np.linalg.norm(P - cen, axis=1); c = mix(c, c * [.35, .30, .42], np.maximum(band(d, r, r * .16), band(d, r * .45, r * .14)) * .9)
    if F.get('torso'):  # corpo à mostra: clavícula, peito, escápulas, sulco das costas e barriga, a pincel
        ax, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; fr, bk = smooth(.0, .04, z), smooth(.01, -.03, z); on = (x['part'].W[:, 0].sum() == 0) * (y > .95)
        k = fr * np.maximum(band(y, 1.462 + .10 * ax, .008, .95) * smooth(.02, .05, ax) * smooth(.17, .13, ax), band(ax, 0, .009, .9) * smooth(1.44, 1.38, y)); k = np.maximum(k, bk * np.maximum(band(ax, 0, .013, .9) * smooth(1.50, 1.44, y), band(ax, .075 + .35 * (1.47 - y), .010, .8) * smooth(1.33, 1.37, y) * smooth(1.47, 1.43, y))); k = np.maximum(k, fr * band(ax, .062, .009, .9) * smooth(1.20, 1.16, y) * .7); c = mix(c, c * [.84, .76, .77], k * on * .62)
        arm = smooth(.17, .21, ax) * (y > 1.2); c = mix(c, c * [.84, .74, .76], arm * band(y, 1.375 - .12 * (ax - .2), .012, .9) * .7)
    for (p0, p1, w) in F.get('cuts', ()):
        t = np.clip(((P - p0) @ (p1 - p0)) / ((p1 - p0) @ (p1 - p0)), 0, 1); d = np.linalg.norm(P - p0 - t[:, None] * (p1 - p0), axis=1); c = mix(c, c * [.74, .52, .52], (d < w * (1 - (2 * t - 1) ** 4)) * .75)
    c = mix(c, c * 1.07, smooth(.10, .3, x['c']) * .5); return mix(c, c * [.60, .50, .56], smooth(.10, .35, -x['c']) * .45), tint

def F_ember(): return 1.0 if FACE.get('ember') else 0.0
def eye(x):
    P = x['P']; n = len(P); s = np.sign(P[:, 0]); e = np.stack([FACE['eye'][0] * s, np.full(n, FACE['eye'][1]), np.full(n, FACE['eye'][2])], 1); d = P - e; h = FACE['h'] / .235
    r = np.hypot(d[:, 0] - FACE['look'] * 0, d[:, 1] - FACE.get('irisy', 0)) / (FACE['iris'] * h); c = lay(n, hx('#dcd6da')); c = c * (1 - .45 * smooth(.0, .009, d[:, 1]))[:, None]
    ir = hx(FACE['irisc']); c = mix(c, lay(n, ir * .28), 1 - smooth(.94, 1.04, r)); c = mix(c, lay(n, ir) * (1.15 - .9 * smooth(-.006, .006, d[:, 1]))[:, None], 1 - smooth(.74, .84, r)); c = mix(c, lay(n, hx('#0c0912')), 1 - smooth(.36, .44, r))
    g = np.hypot(d[:, 0] + .0022 * h, d[:, 1] - .0026 * h) / (.0016 * h); c = mix(c, lay(n, hx('#ffffff')), 1 - smooth(.8, 1.2, g)); return c, 1.0, (1 - smooth(.86, 1.04, r)) * smooth(.30, .44, r) * F_ember()

def hair(x):
    n = len(x['P']); a, b = x['a'], x['b']; c = lay(n, np.array([.62, .62, .62])); c = c * (.72 + .4 * smooth(.05, .8, a))[:, None]
    c = mix(c, c * 1.55 + .05, band(a, .42 + .08 * noise(x['P'], 40, 2), .10) * smooth(.4, .9, b) * .75); c = c * (.86 + .28 * noise(x['P'] * [1, .25, 1], 260, 1))[:, None]; return light(c, x, ao=.8, top=.35, edge=.6)
def strands(w, h):
    """Quatro faixas de mecha, da raiz à ponta: raiz escura, fios, aresta clara e o brilho em dentes, como cabelo de manhwa."""
    out = np.zeros((h, w, 4)); u = (np.arange(w) + .5) / w; H = h // 4; v = (np.arange(H) + .5) / H; U, V = np.meshgrid(np.clip((u - .10) / .80, 0, 1), np.clip((v - .03) / .94, 0, 1))
    for k in range(4):
        P = np.stack([U.ravel() * 1.0, V.ravel() * .12, np.full(U.size, k * 3.7)], 1); fio = noise(P, 9, 50 + k); fino = noise(P, 23, 60 + k); x, y = U.ravel(), V.ravel()
        c = lay(U.size, np.array([.60, .60, .60])) * (.50 + .62 * smooth(.0, .7, y))[:, None] * (.80 + .34 * fio)[:, None]; c = mix(c, c * .52, 1 - smooth(.24, .30, fino)); c = c * (1.08 - .42 * smooth(.42, .60, x))[:, None]
        teeth = .16 * noise(P, 13, 70 + k); hi = smooth(.24, .27, y + teeth) * (1 - smooth(.40, .43, y - teeth * .9)) * (x < .62) * smooth(.30, .42, fio + .12); c = mix(c, lay(len(c), np.array([.62, .70, 1.0])), hi * .26); c = mix(c, c * 1.5 + .05, band(x, .46, .035) * smooth(.3, .6, y) * .7)
        tint = 1 - .34 * hi; out[k * H:(k + 1) * H] = np.concatenate([c, (.5 + .5 * tint)[:, None]], 1).reshape(H, w, 4)
    return out
def flat(h): return lambda x: lay(len(x['P']), hx(h))
def boot(x):
    c = leather('#4a3126', stitch=False)(x); P = x['P']; n = len(P); f = x['b']
    # Cadarço na frente do cano.
    if np.ptp(x['a']) > .1:
        w = np.abs(((f - .25 + .5) % 1) - .5); z = x['a'] * 15; tri = np.abs((z % 1) - .5) * 2; on = (w < .075) * (x['a'] > .12) * (x['a'] < .86); l = np.maximum(np.abs(w / .075 - tri) < .17, np.abs(w / .075 - (1 - tri)) < .17); c = mix(c, lay(n, hx('#a58a66')) * (.7 + .3 * x['ao'])[:, None], on * l * .85); c = mix(c, c * .5, on * (~l) * .4)
    return c

PAINT = {
    'pele': skin, 'olho': eye, 'cilio': flat('#120d18'), 'cabelo': hair, 'pano': jacket, 'pano_aba': skirt,
    'linho': cloth('#b9aa90', amt=.12, wear=.8, seed=5), 'calca': cloth('#373645', amt=.30, wear=.4, seed=6), 'calca_gasta': cloth('#4a443f', amt=.26, wear=.8, seed=6), 'trapo': cloth('#7C7465', amt=.16, wear=1, seed=8), 'faixa': cloth('#6e383c', amt=.16, wear=1, seed=8),
    'couro': leather(), 'couro_escuro': leather('#40302b', edge='#7e6048'), 'couro_cravo': leather('#5c3828', edge='#9c6a48'), 'bota': boot, 'sola': leather('#2c2224', stitch=False),
    'aco': metal(), 'ferro': metal('#5a5d68', rust=.24), 'ferro_cravo': metal('#4b4a56', rust=.30, hi='#a9a8b6', rustc='#6b4030'), 'latao': metal('#86693a', rust=.16, hi='#dcbf78', rustc='#5a4024'), 'madeira': wood,
    'manto': None, 'gibao': cloth('#2b2735', amt=.16, wear=.6, seed=3),
}
def manto(x):
    P = x['P']; n = len(P); c = lay(n, hx('#3b3148')) * planes(x, f=(17, .9, 17), amt=.30, seed=4)[:, None] * (.94 + .12 * noise(P, 120, 1))[:, None]
    if x['part'].tag.startswith('listra'):
        w = float(x['part'].tag[6:] or .09); u = x['a'] - w; pale = np.maximum(band(u, -.024, .013, .12), band(u, .024, .013, .12)) * smooth(.22, .34, fbm(P, 26, 5)); c = mix(c, lay(n, hx('#a39179')) * (.8 + .3 * noise(P, 50, 2))[:, None], pale * .9)
    c = mix(c, lay(n, hx('#6d4634')), (1 - smooth(.0, .16, x['e'])) * smooth(.50, .66, fbm(P, 15, 4)) * .42); c = c * (1 - .2 * smooth(.3, 1.0, x['b']))[:, None]; return light(c, x, top=.12)
PAINT['manto'] = manto

# --- Brasa: o que brilha sozinho ---
BRASAS = []  # (ponto, raio) de cada cravo; as rachaduras saem daqui
def ember(x, near=1.0):
    P = x['P']; h = np.zeros(len(P))
    for p, r in BRASAS: h = np.maximum(h, np.exp(-(np.linalg.norm(P - p, axis=1) / r) ** 2))
    w = P + (np.stack([noise(P, 24, k) for k in (31, 32, 33)], 1) - .5) * .035; a = np.abs(noise(w, 21, 34) - .5); b = np.abs(noise(w, 43, 35) - .5)
    line = np.maximum(1 - smooth(.008, .036, a), (1 - smooth(.012, .06, b)) * .8 * (h > .55)); return np.clip(line * smooth(.16, .55, h) * near + smooth(.93, 1, h) * .8, 0, 1)
def cracked(paint):
    """Rachaduras acesas em volta dos cravos, com a borda queimada."""
    def f(x):
        c = paint(x); g = ember(x); c = mix(c, c * .35, np.clip(g * 3, 0, 1)); return mix(c, lay(len(c), hx('#ff7a2f')), g), 1.0, g
    return f
def burnt(x):
    """Pano com a barra em brasa."""
    c = manto(x); P = x['P']; n = len(P); k = fbm(P, 24, 21); hot = (1 - smooth(.002, .007 + .010 * k, x['e'])) * smooth(.52, .60, k); c = mix(c, c * .22, (1 - smooth(.01, .10, x['e'])) * smooth(.40, .60, k)); return mix(c, lay(n, hx('#ff7a2f')), hot), 1.0, hot
def glowing(x): n = len(x['P']); k = .40 + .5 * smooth(-.2, .7, x['N'][:, 1] + x['N'][:, 0] * .5); return lay(n, hx('#ffb45a')) * k[:, None], 1.0, k
def nailed(x):
    c = metal('#3d3846', rust=.10, hi='#8d86a0', rustc='#5a3428', edge=.30)(x); g = np.clip(smooth(.34, .98, x['a'] + (noise(x['P'], 60, 3) - .5) * .5), 0, 1); return mix(c, lay(len(c), hx('#ff7a2f')), g), 1.0, g
def hot_blade(x):
    """Machado: rachaduras no corpo e gume em brasa."""
    c = metal('#37333f', rust=.10, hi='#8f889e', rustc='#5f382b', edge=.35)(x); P = x['P']; r = np.hypot(P[:, 0] + .04, (P[:, 1] - .86) * .72); g = np.maximum(ember(x), smooth(.318, .352, r + (noise(P, 34, 6) - .5) * .05) * (P[:, 0] < -.18)); c = mix(c, c * .4, np.clip(g * 2.5, 0, 1)); return mix(c, lay(len(c), hx('#ff7a2f')), g), 1.0, g
def rune_blade(x):
    """Espada: letras de luz dentro do canal."""
    c = metal('#52627c', rust=.04, hi='#c9d8ee', edge=.7)(x); P = x['P']; u = (P[:, 1] - .16) / .062; k = np.floor(u); t = u - k; rnd = noise(np.stack([k, k * 0, k * 0], 1), 1, 40); X = np.abs(P[:, 0]) * .72; on = (P[:, 1] > .16) & (P[:, 1] < .80)
    g = on * np.maximum(band(P[:, 0], 0, .0034) * (t < .80), np.maximum(band(t, .22 + .2 * rnd, .055), band(t, .62, .05) * (rnd > .45)) * (X < .0072)); return mix(c, lay(len(c), hx('#ffd36a')), g), 1.0, g
PAINT['aco'] = metal('#46536e', rust=.03, hi='#cfe0ff', edge=.62)
PAINT.update(ferro_cravo=cracked(metal('#3f3b4a', rust=.18, hi='#9d97ae', rustc='#5f382b', edge=.38)), couro_cravo=cracked(PAINT['couro_cravo']), manto=burnt, gema=glowing, prego=nailed, ferro_brasa=hot_blade, lamina=rune_blade,
             cachecol=cloth('#6a0f1c', amt=.46, wear=.35, hemc='#f0b34a', hemw=.006, seed=12), latao=metal('#a06f1c', rust=.05, hi='#e8b23c', rustc='#6a4a20', edge=.30))

# --- Roupa simples ---
def dyed(k=1.0, amt=.24, seed=6, wear=.7):
    """Tecido na cor escolhida pelo jogador, gasto e sem enfeite."""
    f = cloth(NEUTRAL * k, amt=amt, wear=wear, seed=seed); return lambda x: (f(x), .86, 0.0)
def old_linen(x):
    """Camisa que já foi branca: encardida embaixo, com um resto do bordado da festa na gola."""
    P = x['P']; n = len(P); c = cloth('#b3a58c', amt=.20, wear=1, seed=5)(x); c = mix(c, c * [.74, .66, .56], smooth(.50, .70, fbm(P, 9, 14)) * .6); c = mix(c, c * [.66, .58, .50], (1 - smooth(.92, 1.10, P[:, 1])) * smooth(.3, .7, fbm(P, 22, 15)) * .7)
    neck = (P[:, 1] > 1.27) * (np.abs(P[:, 0]) < .13); z = np.sin((P[:, 1] * 1.0 + np.abs(P[:, 0]) * .8) * 330) > -.1; g = np.maximum(band(x['e'], .013, .0035) * z, band(x['e'], .024, .0022)) * neck * smooth(.30, .42, noise(P, 26, 8)); return mix(c, lay(n, hx('#b98a35')) * (.7 + .4 * x['ao'])[:, None], g * .9)
def wraps(x):
    """Ataduras: faixas inclinadas, cada uma com a sua sombra."""
    P = x['P']; n = len(P); c = cloth('#a3967f', amt=.10, wear=.6, seed=11)(x); u = (P[:, 1] * 1.0 + P[:, 2] * .55 + np.abs(P[:, 0] * 1.0) * .10) / .030; t = u - np.floor(u); c = c * (.80 + .22 * noise(np.stack([np.floor(u)] * 3, 1), 1, 3))[:, None]; c = mix(c, c * .42, (1 - smooth(.02, .16, t)) * .9); return mix(c, c * [.62, .52, .44], (1 - smooth(.01, .10, P[:, 1])) * .7)
def rope(x):
    P = x['P']; n = len(P); c = lay(n, hx('#8c7048')); u = (P @ np.array([.9, 1.1, .7])) / .0135; t = u - np.floor(u); c = c * (.62 + .55 * np.sin(t * np.pi))[:, None]; return light(c * (.85 + .3 * noise(P, 90, 2))[:, None], x, edge=.3)
def vest(x):
    """Colete de couro: painéis costurados e couro batido."""
    P = x['P']; n = len(P); c = leather('#6b442c', stitch=False)(x) * planes(x, f=(14, 3, 14), amt=.10, seed=4)[:, None]; seam = np.maximum(band(np.abs(P[:, 0]), .098, .0030), band(P[:, 1], 1.205, .0026)); c = mix(c, c * .38, seam * .8)
    st = np.maximum(band(np.abs(np.abs(P[:, 0]) - .098), .0085, .0016) * (np.sin(P[:, 1] * 620) > 0), band(np.abs(P[:, 1] - 1.205), .0085, .0016) * (np.sin(P[:, 0] * 620) > 0)); c = mix(c, lay(n, hx('#c9a878')), st * .75); c = mix(c, lay(n, hx('#c08a58')), band(x['e'], .005, .005) * .6 * smooth(.3, .5, noise(P, 50, 2))); return mix(c, lay(n, hx('#c9a878')), band(x['e'], .017, .0016) * (np.sin((P[:, 0] + P[:, 1] + P[:, 2]) * 560) > 0) * .7)
def cape(x):
    P = x['P']; n = len(P); c = lay(n, NEUTRAL * .74) * planes(x, f=(22, 1.3, 22), amt=.26, seed=3)[:, None]; c = mix(c, c * .5, (1 - smooth(.0, .07, x['e'])) * smooth(.4, .65, fbm(P, 24, 4)) * .6) * (1 - .25 * smooth(.3, 1.0, x['b']))[:, None]; g = band(x['e'], .018, .0050) * smooth(.20, .32, noise(P, 34, 8)); return mix(light(c, x, top=.12), lay(n, GOLD) * (.72 + .5 * smooth(.2, .9, x['ao']))[:, None], g), 1 - g, g * .30
PAINT.update(lamina_gasta=metal('#6c7480', rust=.20, hi='#c3cbd6', edge=.5), calca_trapo=dyed(.60), camisa=dyed(.78, amt=.18, seed=5), linho_velho=old_linen, atadura=wraps, corda=rope, colete=vest, capa=cape, bainha=wood, faixa=cloth('#9a7434', amt=.20, wear=.8, seed=8))
# --- Primeiras peças de cada classe: a cor é a da classe, apagada ---
def paper(x):
    P = x['P']; n = len(P); c = lay(n, hx('#c9b78f')) * (.86 + .22 * fbm(P, 40, 3))[:, None]; return light(mix(c, lay(n, hx('#5b4a63')), (np.sin(P[:, 1] * 900) > .72) * smooth(.45, .6, noise(P, 55, 7)) * .45), x, edge=.4)
def patched(x):
    """Escudo: tábuas de épocas diferentes, com um remendo claro e lascas."""
    P = x['P']; n = len(P); u = P[:, 0] / .105; k = np.floor(u); t = u - k; r = noise(np.stack([k, k * 0, k * 0], 1), 1, 21); c = mix(lay(n, hx('#4d3324')), lay(n, hx('#7a5638')), r) * (.70 + .5 * noise(P * [95, 7, 95], 1, 3))[:, None]; c = mix(c, c * .25, 1 - smooth(.02, .07, np.minimum(t, 1 - t)))
    cut = P @ np.array([.8, .6, 0]); return light(mix(c, hx('#a98558') * np.ones((n, 1)), band(cut, .09, .006) * (noise(P, 13, 5) > .45) * .8), x, edge=.8)
PAINT.update(capuz=cloth('#2b3c58', amt=.36, wear=.8, hemc='#7d97b8', hemw=.005, seed=14), lenco=cloth('#3d2b4e', amt=.40, wear=.8, hemc='#8a6da6', hemw=.004, seed=15), couro_ombro=leather('#7a4426', edge='#c98a52'), papel=paper, tabua=patched, cabo_claro=lambda x: light(lay(len(x['P']), hx('#8a6a48')) * (.62 + .55 * noise(x['P'] * [110, 8, 110], 1, 3))[:, None], x, edge=.6))
def raw_mana(x): n = len(x['P']); k = .30 + .45 * smooth(-.3, .8, x['N'][:, 1] * .7 + x['N'][:, 0] * .5); return lay(n, hx('#7cc4ff')) * k[:, None], 1.0, k * .8
PAINT.update(mana=raw_mana, ferro_velho=metal('#59606b', rust=.30, hi='#c9d0da', edge=.6))
# --- Classes únicas: Lâmina Arcana e Ceifador de Fios ---
def runed(x):
    """Prata gasta com uma fileira de letras de luz, nas medidas da própria peça."""
    c = metal('#5d6b80', rust=.10, hi='#dcebf5', rustc='#3c4654', edge=.75)(x); n = len(c); p0, d, a, b = x['part'].runa; q = x['P'] - p0; th = np.arctan2(q @ b, q @ a); u = (q @ d) / .036; k = np.floor(u); t = u - k; w = th / .62; j = np.floor(w + .5); X = (w - j); r1, r2 = (noise(np.stack([k + s, j, k * 0], 1), 1, 40 + s) for s in (0, 7))
    on = (np.abs(j) <= 1) * smooth(.004, .007, x['e']); g = np.maximum(band(X, -.16 + .32 * r1, .055) * (t > .16) * (t < .84), np.maximum(band(t, .25 + .2 * r2, .055), band(t, .70 - .15 * r1, .055) * (r2 > .42)) * (np.abs(X) < .27)) * on
    c = mix(c, c * .35, np.clip(band(X, -.16 + .32 * r1, .11) * on, 0, 1) * .6); g = g * .72; return mix(c, lay(n, hx('#9fe9ff')), g), 1.0, g
def glass(x):
    """Vidro: facetas claras e fundas, trincas brancas e gume aceso."""
    P = x['P']; n = len(P); f = x['N'] @ unit(np.array([.7, .35, .6])); c = mix(lay(n, hx('#1c4a66')), lay(n, hx('#a6e4f5')), smooth(-.85, .95, f) ** 1.3) * (.80 + .35 * noise(P * [30, 9, 30], 1, 5))[:, None]; v = fbm(P * [1, .6, 1], 16, 9); tr = band(v, .5, .014); k = np.clip(.06 + .16 * smooth(.2, .95, f) + tr * .5, 0, .7); return mix(c, lay(n, hx('#f2feff')), tr * .85), 1.0, k
def spun(h, h2):
    """Fio enrolado: voltas finas, uma mais clara que a outra."""
    def f(x): P = x['P']; n = len(P); u = (P @ np.array([.25, 1., .2])) / .0052; t = u - np.floor(u); return light(mix(lay(n, hx(h)), lay(n, hx(h2)), noise(np.stack([np.floor(u)] * 3, 1), 1, 6)) * (.58 + .55 * np.sin(t * np.pi))[:, None], x, edge=.3)
    return f
PAINT.update(couro_runa=leather('#26364f', edge='#6f8fb3'), prata_runa=runed, vidro=glass, fio=spun('#5b2f74', '#8d55a8'), fio_claro=spun('#8f8373', '#bdb19b'), fio_escuro=spun('#2a1f33', '#493753'), luva=leather('#33252f', edge='#7a5a6e'), lamina_foice=metal('#5b5868', rust=.12, hi='#dcd6ec', rustc='#4a3040', edge=.7))
# --- Guarda Esquecido ---
def quilted(x):
    """Gibão acolchoado: gomos na vertical, com a costura funda."""
    P = x['P']; n = len(P); c = cloth('#3a3440', amt=.14, wear=.9, seed=31)(x); u = np.arctan2(P[:, 0], P[:, 2] + .02) * 5.2 if np.ptp(P[:, 0]) < .5 else np.where(np.abs(P[:, 0]) < .19, np.arctan2(P[:, 0], P[:, 2] + .02) * 5.2, np.arctan2(P[:, 2], P[:, 1] - 1.3) * 3 + P[:, 0] * 22); t = np.abs(u - np.round(u)); return mix(c * (.80 + .45 * smooth(.02, .4, t))[:, None], hx('#15121c') * np.ones((n, 1)), (1 - smooth(.03, .10, t)) * .8)
def old_plate(x):
    """Ferro do Conclave escurecido: borda batida, ferrugem nos cantos e riscos de faca."""
    c = metal('#363a4a', rust=.20, hi='#8390ac', rustc='#5c382c', edge=.42)(x); P = x['P']; n = len(P); c = mix(c, lay(n, hx('#8e9ab6')), band(x['e'], .005, .004) * .5 * smooth(.3, .5, noise(P, 40, 2)))
    if x['part'].tag == 'elmo':  # furos de respirar, só de um lado
        F = FACE; h = F['h'] / .235; u, v = (np.arctan2(P[:, 0], P[:, 2] - F['eye'][2] + .066 * h) + 1.25) / .16, (P[:, 1] - F['eye'][1] + .118 * h) / (.021 * h); d = np.hypot((u - np.round(u)) * 1.0, v - np.round(v)); c = mix(c, lay(n, hx('#0d0b12')), (1 - smooth(.20, .30, d)) * (np.round(u) >= 0) * (np.round(u) <= 4) * (np.round(v) >= 0) * (np.round(v) <= 3))
    return c
def scratched(x, y, seed, k=3):
    """Riscos de faca por cima de uma marca: `k` cortes tortos."""
    g = np.zeros(len(x))
    for i in range(k): a = (-.7, .55, -.25, .95, -1.1)[i]; d = x * np.sin(a) - y * np.cos(a) + (.012, -.02, .03, -.04, .05)[i]; g = np.maximum(g, band(d + .006 * np.sin(x * 40 + seed), 0, .0050) * (np.hypot(x, y) < .16 - .015 * i))
    return g
def conclave(x, y, R):
    """O selo do Conclave: anel perfeito, anel menor e o fuso em pé."""
    r = np.hypot(x, y); w = np.clip(R * .15 * (1 - np.abs(y) / (R * .82)), 0, 1); return np.maximum(np.maximum(band(r, R, R * .075), band(r, R * .74, R * .030)), np.maximum((np.abs(x) < w) * 1.0, band(r, R * .87, R * .05) * (np.abs(np.sin(np.arctan2(y, x) * 6)) > .93)))
def tabard(x):
    P = x['P']; n = len(P); c = cloth('#8e8a86', amt=.26, wear=1, seed=33)(x); c = mix(c, c * [.50, .42, .42], smooth(.10, .62, x['b']) * smooth(.25, .65, fbm(P, 13, 7)) * .9); c = c * (1 - .28 * smooth(.2, .6, x['b']))[:, None]; gold = band(x['e'], .014, .0045) * smooth(.26, .40, noise(P, 28, 8))
    if x['part'].tag == 'marca': X, Y = P[:, 0], P[:, 1] - (P[:, 1].max() - .20); gold = np.maximum(gold, conclave(X, Y, .052) * smooth(.24, .36, noise(P, 50, 4))); c = mix(c, hx('#9a7a3a') * np.ones((n, 1)), gold * .9); return mix(c, lay(n, hx('#1e1820')), scratched(X * 1.4, Y * 1.4, 3))
    return mix(c, lay(n, hx('#8a6c34')), gold * .85)
def seal_shield(x):
    """Escudo de torre: chapa escura com o selo dourado riscado à faca, muitas vezes."""
    c = old_plate(x); P = x['P']; n = len(P); X, Y = P[:, 0], P[:, 1] - .03; g = conclave(X, Y, .135) * (P[:, 2] > .03) * smooth(.25, .36, fbm(P, 24, 6)); c = mix(c, hx('#b48d42') * (.65 + .5 * smooth(.2, .9, x['ao']))[:, None], g * .95); s = np.maximum(scratched(X * .62, Y * .62, 5, 5), scratched(-X * .8 + .03, Y * .8 - .05, 9, 3)) * (P[:, 2] > .03); return mix(mix(c, lay(n, hx('#16131c')), s * .9), lay(n, hx('#aab4c8')), band(s, .5, .22) * .5)
def bone(x):
    P = x['P']; n = len(P); c = lay(n, hx('#b3a68a')) * (.78 + .34 * noise(P, 60, 2))[:, None]; return light(mix(c, c * [.55, .44, .42], smooth(.45, .7, fbm(P, 34, 5)) * .7), x, top=.35)
PAINT.update(acolchoado=quilted, ferro_guarda=old_plate, tabardo=tabard, escudo_selo=seal_shield, osso=bone, ferro_aro=metal('#4c515f', rust=.28, hi='#98a2b6', rustc='#5c382c', edge=.40), vazio=flat('#0b0910'), ouro_velho=metal('#7a6030', rust=.22, hi='#e0c47a', rustc='#3d3428', edge=.7))
# --- Moradores do Patamar ---
def forge_apron(x):
    """Avental de couro: chamuscado embaixo, com furos de fagulha e a costura à vista."""
    P = x['P']; n = len(P); c = leather('#6a4630', stitch=False)(x) * planes(x, f=(12, 2, 12), amt=.12, seed=4)[:, None]; c = mix(c, c * .30, smooth(.42, .72, fbm(P, 9, 27)) * .75); c = mix(c, c * .35, (1 - smooth(.62, .92, P[:, 1])) * smooth(.30, .62, fbm(P, 16, 28)) * .8); v = noise(P, 48, 29); c = mix(c, lay(n, hx('#120d10')), smooth(.86, .90, v)); c = mix(c, lay(n, hx('#b8743c')), band(v, .845, .018) * .6)
    c = mix(c, lay(n, hx('#c09060')), band(x['e'], .005, .005) * .6 * smooth(.3, .5, noise(P, 50, 2))); return mix(c, lay(n, hx('#cbb083')), band(x['e'], .018, .0018) * (np.sin((P[:, 0] + P[:, 1]) * 460) > 0) * .8)
def shawl(x):
    """Xale de retalhos: faixas de lã, cerzidos em fio dourado e franja escura."""
    P = x['P']; n = len(P); c = cloth('#7d7590', amt=.24, wear=.5, seed=36)(x); e = x['e']; c = mix(c, c * [.66, .56, .74], band(e, .050, .011) * .9); c = mix(c, lay(n, hx('#c3b8cc')) * (.7 + .4 * x['ao'])[:, None], np.maximum(band(e, .034, .0030), band(e, .066, .0030)) * .75); c = mix(c, hx('#3c3148') * np.ones((n, 1)), (1 - smooth(.010, .016, e)) * (.55 + .45 * (np.sin((P[:, 0] * 1.0 + P[:, 2] * .8) * 620) > 0)))
    k = fbm(P, 11, 38); return mix(c, lay(n, hx('#d0a24a')), band(k, .62, .010) * (np.sin((P[:, 0] + P[:, 1] * 1.3) * 520) > -.2) * .9)
def velvet(x):
    """Colete vinho, puído nas bordas, com listras finas do mesmo tom."""
    P = x['P']; n = len(P); c = cloth('#6b2a38', amt=.22, wear=.7, seed=41)(x); a = np.arctan2(P[:, 0], P[:, 2] + .02) * 9; c = mix(c, c * .68, band(a - np.round(a), 0, .07) * .8); return mix(c, lay(n, hx('#c79a4c')), band(x['e'], .013, .0035) * smooth(.24, .36, noise(P, 36, 8)))
PAINT.update(avental=forge_apron, xale=shawl, colete_vinho=velvet, camisa_forja=cloth('#7a6a5a', amt=.24, wear=1, seed=25), couro_forja=leather('#4d342a', edge='#a8744c'), vestido=cloth('#51405c', amt=.28, wear=.6, hemc='#a98bb0', hemw=.004, seed=34),
             saia=cloth('#3d3448', amt=.36, wear=1, hemc='#8c7aa0', hemw=.005, seed=35), casaco_zita=cloth('#6f3a4c', amt=.32, wear=.9, hemc='#c9a050', hemw=.005, seed=37), faixa_ocre=cloth('#8a6230', amt=.30, wear=.6, seed=42), faixa_zita=cloth('#5a3042', amt=.30, wear=.6, hemc='#c9a050', hemw=.004, seed=44), feltro=cloth('#4c2430', amt=.16, wear=.3, seed=43))
# --- Esqueletos do Poço ---
def pit_bone(x):
    """Marfim sujo: ponta gasta e clara, fresta azulada, manchas de terra e rachaduras finas."""
    P = x['P']; n = len(P); ao = x['ao']; c = lay(n, hx('#b9ac8c')) * (.80 + .30 * noise(P, 44, 2))[:, None]; c = mix(c, lay(n, hx('#6d5a45')), smooth(.44, .72, fbm(P, 21, 5)) * .75); c = mix(c, lay(n, hx('#4a5560')), (1 - smooth(.30, .85, ao)) * .8); k = fbm(P * [1, .35, 1], 60, 11); c = mix(c, lay(n, hx('#2a2230')), band(k, .50, .008) * smooth(.45, .6, noise(P, 14, 12)) * .8); return light(c, x, top=.30)
def skull_bone(x):
    """O mesmo osso, com o fundo das órbitas e do nariz escuro."""
    c = pit_bone(x); F = FACE; h = F['h'] / .235; q = (x['P'] - np.array([0, F['eye'][1], F['eye'][2]])) / h; q[:, 0] = np.abs(q[:, 0]); up = q[:, 1] > -.055
    r = np.linalg.norm((q - [.0305, -.003, -.002]) / [.0205, .0175, .022], axis=1); s = np.linalg.norm((q - [.0060, -.033, .012]) / [.0080, .0155, .020], axis=1); c = mix(c, c * [.62, .52, .50], (1 - smooth(1.0, 1.7, r)) * up * .55)
    return mix(c, lay(len(c), hx('#0f0b14')), np.maximum(1 - smooth(.80, 1.12, r), 1 - smooth(.80, 1.10, s)) * up)
def rotten(base, seed):
    """Pano podre: manchas d'água e lodo embaixo."""
    def f(x): P = x['P']; c = cloth(base, amt=.28, wear=1, seed=seed)(x); c = mix(c, c * [.42, .40, .44], smooth(.42, .70, fbm(P, 10, seed + 1)) * .8); return mix(c, c * [.45, .50, .45], (1 - smooth(.45, .95, P[:, 1])) * .7)
    return f
def ashes(x): c, *_ = glowing(x); k = np.full(len(x['P']), .22); return c * .5, 1.0, k
PAINT.update(osso_poco=pit_bone, osso_cranio=skull_bone, dente=bone, trapo_poco=rotten('#7c7465', 51), pano_vigia=rotten('#3f3a4c', 53), couro_vigia=leather('#54382a', edge='#a0714c'), pena=cloth('#7a2f34', amt=.2, wear=.4, seed=55), gema_fria=ashes)
# --- Estágio II das classes ---
def tinted(f, m):
    """A mesma pintura, puxada para outra cor."""
    return lambda x: f(x) * np.array(m)
def robe(base, trim, amt=.34, seed=60, w=.0060, glow=0.0, inner=None, wear=.4):
    """Pano bom: dobras fundas e um galão na borda, que pode ter um resto de luz."""
    c0 = cloth(base, amt=amt, wear=wear, seed=seed)
    def f(x):
        P = x['P']; n = len(P); c = c0(x) * (1 - .16 * smooth(.35, 1.0, x['b']) * (np.ptp(x['b']) < 1.2))[:, None]; g = np.maximum(band(x['e'], .017, w), band(x['e'], .017 + w * 2.6, w * .35)) * smooth(.14, .26, noise(P, 34, 8)); t = lay(n, hx(trim)) * (.70 + .5 * smooth(.2, .9, x['ao']))[:, None]; return mix(c, t, g), 1.0, g * glow
    return f
def scorched(x):
    """Manto do Piromante: índigo com galão de bronze, e a barra que ainda queima."""
    c, _, _ = robe('#23264c', '#a87434', seed=61, w=.0050)(x); P = x['P']; n = len(P); e = x['e']; k = fbm(P, 22, 21); L = np.ptp(x['b']); low = smooth(1.42, 1.30, P[:, 1]) * (.12 + .88 * smooth(.35, .85, x['b'] / L) if L > .05 else 1.0); c = mix(c, c * .20 + hx('#1a0f12') * .5, (1 - smooth(.02, .13, e + (k - .5) * .10)) * low); hot = (1 - smooth(.003, .012 + .022 * k, e)) * smooth(.40, .52, k) * low; sp = smooth(.86, .90, noise(P, 70, 3)) * (1 - smooth(.03, .11, e)) * low; hot = np.maximum(hot, sp * .8); return mix(c, lay(n, hx('#ff7a2f')), hot), 1.0, hot
def frosted(base):
    """Manto do Criomante: azul que clareia até a geada da barra."""
    f0 = robe(base, '#e6f4ff', amt=.24, seed=63, w=.0050, wear=.0)
    def f(x):
        c, _, g = f0(x); P = x['P']; n = len(P); y = smooth(.62, .16, P[:, 1] + (fbm(P, 14, 5) - .5) * .20); c = mix(c, lay(n, hx('#b4d2ea')) * (.70 + .35 * smooth(.2, .9, x['ao']))[:, None], y * .85); v = np.abs(fbm(P, 30, 9) - .5); return mix(c, lay(n, hx('#f4fbff')), (1 - smooth(.004, .016, v)) * smooth(.25, .8, y) * .8), 1.0, g * .15
    return f
def ice(x):
    P = x['P']; n = len(P); f = x['N'] @ unit(np.array([.5, .6, .6])); v = band(fbm(P, 26, 9), .5, .020); c = mix(lay(n, hx('#3a7fb4')), lay(n, hx('#d9f4ff')), smooth(-.8, .9, f)); return mix(c, lay(n, hx('#ffffff')), v * .8), 1.0, np.clip(.16 + .30 * smooth(.0, .9, f) + v * .3, 0, .75)
def smoky(base='#262036', seed=65):
    """Capa da Sombra: a ponta de cada tira vira fumaça violeta."""
    f0 = robe(base, '#4a3c6c', amt=.40, seed=seed, w=.0035)
    def f(x):
        c, _, _ = f0(x); P = x['P']; n = len(P); L = max(.05, np.ptp(x['b'])); k = smooth(.60, 1.0, x['b'] / L + (fbm(P, 18, 7) - .5) * .35); c = c * (1 - .35 * k)[:, None]; g = k * smooth(.46, .62, fbm(P * [1, .45, 1], 26, 11)); return mix(c, lay(n, hx('#8f5cff')), g * .85), 1.0, g * .55
    return f
def broken_plate(x):
    """Placa branca do Conclave, rachada, com o resto da luz lá dentro."""
    c = metal('#928d84', rust=.12, hi='#ddd6c8', rustc='#6f5a44', edge=.5)(x); P = x['P']; n = len(P); w = P + (np.stack([noise(P, 16, k) for k in (31, 32, 33)], 1) - .5) * .06; a = np.abs(noise(w, 11, 34) - .5); on = smooth(.42, .58, noise(P, 7, 35)); ln = (1 - smooth(.006, .020, a)) * on; wide = (1 - smooth(.02, .07, a)) * on; c = mix(c, lay(n, hx('#a8843c')), band(x['e'], .010, .006) * .9); c = mix(c, c * .45, wide * .7); return mix(c, lay(n, hx('#ffcf6a')), ln), 1.0, ln * .62
def half_cross(x):
    """Tabardo do Paladino: linho claro e metade de uma cruz, com o selo arrancado."""
    P = x['P']; n = len(P); c = cloth('#93887a', amt=.30, wear=1, seed=67)(x); up = P[:, 1] > 1.0; X_, Y = P[:, 0], np.where(up, P[:, 1] - 1.26, P[:, 1] - .80); g = np.maximum(band(X_, -.004, .021, .12) * smooth(.125, .118, Y) * smooth(-.160, -.150, Y), band(Y, .035, .021, .12) * (X_ < .0) * smooth(-.092, -.086, X_)) * smooth(.14, .30, noise(P, 40, 8)); c = mix(c, lay(n, hx('#6a3a1c')) * (.7 + .5 * x['ao'])[:, None], g); c = mix(c, c * [.52, .44, .42], (1 - smooth(.30, .62, P[:, 1])) * smooth(.30, .62, fbm(P, 13, 6)) * .85); return mix(c, hx('#8b6c34') * np.ones((n, 1)), band(x['e'], .015, .005) * .8)
def rune_coat(x):
    """Casaco do Cavaleiro Rúnico: azul da noite, galão de prata e uma linha de letras acesas perto da barra."""
    c, _, _ = robe('#17223f', '#93a6bf', amt=.30, seed=69, w=.0050)(x); P = x['P']; n = len(P); e = x['e']; u = (P[:, 0] * .9 + P[:, 2] * .5 + P[:, 1] * .8) / .060; k = np.floor(u); t = u - k; r = noise(np.stack([k, k * 0, k * 0], 1), 1, 44); on = (P[:, 1] < 1.0) * (np.ptp(P[:, 1]) > .3); g = on * np.maximum(band(t, .3 + .2 * r, .055) * band(e, .056, .014, .15), band(e, .050 + .012 * r, .0032) * (np.abs(t - .5) < .28)); return mix(c, lay(n, hx('#7fe0ff')), g), 1.0, g * .60
def flask_glass(h, h2):
    def f(x): n = len(x['P']); k = smooth(-.5, .9, x['N'][:, 1] * .4 + x['N'][:, 0] * .4 + x['N'][:, 2] * .3); return mix(lay(n, hx(h)), lay(n, hx(h2)), k), 1.0, .40 + .35 * smooth(.2, .7, x['a'] * -1 + 1) * .8
    return f
PAINT.update(colete_mago2=tinted(vest, [.62, .60, .92]), colete_assassino2=tinted(vest, [.40, .42, .58]), colete_guardiao2=tinted(vest, [.52, .48, .52]), colete_lamina2=tinted(vest, [.5, .6, .95]), colete_ceifador2=tinted(vest, [.52, .40, .66]),
             manto_piro=scorched, luva_piro=leather('#5a3020', edge='#c07a3a'), vidro_ambar=flask_glass('#c4501a', '#ffd27a'), vidro_verde=flask_glass('#2f7a3a', '#c8ff8a'), manto_crio=frosted('#34527f'), ombro_crio=robe('#6f8fb3', '#e6f3ff', amt=.24, seed=64, w=.0050, wear=.1), faixa_crio=robe('#24395e', '#cfe6f7', amt=.22, seed=62, w=.0045, wear=.2), gelo=ice, prata=metal('#8a97a8', rust=.04, hi='#f2f8ff', rustc='#4a5564', edge=.8),
             capa_sombra=smoky(), capuz_sombra=robe('#221c33', '#54447c', amt=.42, seed=66, w=.0035), lenco_sombra=cloth('#1c1828', amt=.36, wear=.5, seed=68), couro_sombra=leather('#2c2939', edge='#6a628c'), luva_sombra=leather('#1f1b28', edge='#4a4260'), ferro_sombra=metal('#4a4a5c', rust=.08, hi='#b8b4d6', rustc='#3a3048', edge=.7),
             pano_veneno=robe('#26332a', '#6f7c3c', amt=.34, seed=70, w=.0040, wear=.7), couro_veneno=leather('#4a4a2c', edge='#a8a45c'),
             ferro_bastiao=metal('#474f5e', rust=.18, hi='#a9b6ca', rustc='#5e3d2b', edge=.50), ferro_escuro=metal('#3b404c', rust=.14, hi='#98a4b8', rustc='#5c382c', edge=.6), ambar=metal('#8f5f24', rust=.08, hi='#e0ac54', rustc='#5c3c20', edge=.45), placa_branca=broken_plate, tabardo_paladino=half_cross,
             casaco_runico=rune_coat, prata_fina=metal('#56647a', rust=.06, hi='#c3d2e6', rustc='#3c4a60', edge=.55), manto_colhedor=robe('#22182e', '#8c44a2', amt=.42, seed=72, w=.0045, glow=.10, wear=.8), faixa_colhedor=robe('#4a2350', '#c86fd0', amt=.3, seed=73, w=.0035), fio_vivo=lambda x: (spun('#a83fc0', '#ff9be8')(x), 1.0, .30))

# --- Estágio III das classes ---
def dead_sun(x):
    """Manto do Arquimago: preto quente, galão de ouro gasto e a barra que se apaga em cinza e brasa."""
    c, _, _ = robe('#1b1720', '#a8782e', amt=.42, seed=81, w=.0050)(x); P = x['P']; n = len(P); k = fbm(P, 20, 23); low = smooth(.62, .24, P[:, 1]); hot = (1 - smooth(.003, .010 + .020 * k, x['e'])) * smooth(.42, .54, k) * low; ash = low * smooth(.42, .62, fbm(P, 15, 4)); c = mix(c, lay(n, hx('#4d4650')) * (.6 + .5 * x['ao'])[:, None], ash * .55); return mix(c, lay(n, hx('#ff9a3c')), hot), 1.0, hot * .9
def eclipse(x):
    """O disco morto: preto no meio, com a borda acesa e uma rachadura."""
    P = x['P']; n = len(P); r = x['a']; k = fbm(P, 24, 25); c = mix(lay(n, hx('#0b090f')), lay(n, hx('#2a1c22')), smooth(.4, .9, k) * .8); w = P + (np.stack([noise(P, 18, j) for j in (41, 42, 43)], 1) - .5) * .05; ln = (1 - smooth(.008, .024, np.abs(noise(w, 9, 44) - .5))) * smooth(.45, .75, r) * smooth(.4, .6, noise(P, 8, 45)); g = np.maximum(smooth(.84, .95, r + (k - .5) * .05), ln * .8); return mix(c, mix(lay(n, hx('#ff8a2a')), lay(n, hx('#fff0b8')), smooth(.90, 1.0, r)), g), 1.0, g
def flare(x): n = len(x['P']); a = x['a']; return mix(lay(n, hx('#fff0b8')), lay(n, hx('#e8641e')), smooth(.0, .9, a)), 1.0, .95 - .45 * a
def ice_plate(x):
    """Placa da capa de inverno: funda no alto, quase branca na ponta, com veios."""
    P = x['P']; n = len(P); a = x['a']; f = x['N'] @ unit(np.array([.4, .5, -.7])); v = band(fbm(P, 16, 9), .5, .014); c = mix(lay(n, hx('#1f4a80')), lay(n, hx('#a9dcf6')), smooth(.05, .95, a + (fbm(P, 9, 3) - .5) * .5)); c = c * (.82 + .30 * smooth(-.6, .9, f))[:, None]; ed = smooth(.10, .30, x['c']); c = mix(c, lay(n, hx('#f2fbff')), np.maximum(v * .7, ed)); return c, 1.0, np.clip(.05 + .20 * smooth(.5, 1, a) + v * .30 + ed * .25, 0, .7)
def half_mask(x):
    """Meia máscara lisa, com um corte de luz no lugar do olho."""
    P = x['P']; n = len(P); F = FACE; h = F['h'] / .235; c = light(lay(n, hx('#2b2638')) * (.8 + .4 * noise(P, 30, 5))[:, None], x, top=.5, edge=.5); u = (P[:, 0] - F['eye'][0]) / (.020 * h); y = (P[:, 1] - F['eye'][1] - .004 * h * u) / (.0055 * h); g = (1 - smooth(.55, 1.0, np.abs(y) + u ** 2 * .7)); t = band(P[:, 0], F['eye'][0], .0022 * h) * smooth(F['eye'][1] - .055 * h, F['eye'][1] - .012 * h, P[:, 1]) * (P[:, 1] < F['eye'][1]); g = np.maximum(g, t * .7); return mix(c, lay(n, hx('#c9a4ff')), g), 1.0, g * .9
def bark(x):
    """Casca seca: sulcos compridos, com um resto de seiva verde no fundo."""
    P = x['P']; n = len(P); q = P * [1, .28, 1]; v = np.abs(fbm(q, 42, 51) - .5); c = lay(n, hx('#4c3e2d')) * (.62 + .75 * fbm(q, 30, 52))[:, None]; c = mix(c, c * .32, 1 - smooth(.015, .06, v)); c = mix(c, lay(n, hx('#6f7f3e')), smooth(.60, .72, noise(P, 17, 53)) * .30); g = (1 - smooth(.004, .016, v)) * smooth(.60, .74, noise(P, 11, 54)); return mix(light(c, x, top=.24, edge=.8), lay(n, hx('#8dff5a')), g), 1.0, g * .55
def thorn(base, tip, glow=0.0):
    def f(x): n = len(x['P']); a = x['a']; c = light(lay(n, hx(base)) * (.7 + .6 * noise(x['P'], 60, 5))[:, None], x, top=.3, edge=.8); k = smooth(.35, .95, a); return mix(c, lay(n, hx(tip)), k), 1.0, k * glow
    return f
def masonry(x):
    """Pedra viva: fiadas talhadas, musgo nas juntas e uma luz âmbar no fundo das rachaduras."""
    x = dict(x, c=x['c'] * (len(x['part'].v) > 60)); P, N = x['P'], x['N']; n = len(P); y = (P[:, 1] + (noise(P, 6, 60) - .5) * .02) / .082; row = np.floor(y); s = np.where(np.abs(N[:, 2]) > np.abs(N[:, 0]), P[:, 0], P[:, 2]) / .125 + (row % 2) * .5 + row * .13; t, m = y - row, s - np.floor(s); j = np.maximum(1 - smooth(.03, .10, np.minimum(t, 1 - t)), 1 - smooth(.02, .07, np.minimum(m, 1 - m))) * (np.abs(N[:, 1]) < .75); tone = noise(np.stack([np.floor(s), row, row * 0], 1), 1, 61)
    c = lay(n, hx('#625f6e')) * (.50 + .42 * tone + .44 * fbm(P, 26, 62))[:, None]; c = mix(c, lay(n, hx('#b9b4bd')), smooth(.14, .30, x['c']) * .5); c = mix(c, c * .36, j * .85); c = mix(c, lay(n, hx('#5f7042')), np.maximum(j * .7, smooth(.3, .9, N[:, 1]) * .6) * smooth(.52, .66, fbm(P, 13, 63))); w = P + (np.stack([noise(P, 15, i) for i in (64, 65, 66)], 1) - .5) * .06; ln = (1 - smooth(.006, .020, np.abs(noise(w, 10, 67) - .5))) * smooth(.58, .72, noise(P, 7, 68)); return mix(light(c, x, top=.26, edge=.4), lay(n, hx('#ffb648')), ln), 1.0, ln * .75
def burnt_white(x):
    """Capa do Juiz: branca em cima, comida pelo fogo de baixo para cima."""
    c, _, _ = robe('#a9a199', '#b58d3c', amt=.26, seed=83, w=.0055, wear=.3)(x); P = x['P']; n = len(P); k = fbm(P, 15, 27); y = P[:, 1] + (k - .5) * .55; b = 1 - smooth(.42, .72, y); c = mix(c, c * [.62, .48, .38], 1 - smooth(.62, .95, y)); c = mix(c, lay(n, hx('#1a1418')) * (.7 + .7 * noise(P, 50, 3))[:, None], b); g = np.maximum(band(y, .57, .016) * smooth(.45, .6, noise(P, 26, 28)), (1 - smooth(.003, .014, x['e'])) * b * smooth(.45, .6, noise(P, 30, 29))); return mix(c, lay(n, hx('#ffb04a')), g), 1.0, g * .85
def blank_helm(x):
    """Elmo do Juiz: esmalte branco sem traço nenhum no rosto, rachado de um lado."""
    c = metal('#a39d95', rust=.03, hi='#f0eadf', rustc='#6f5a44', edge=.5)(x); P = x['P']; n = len(P); w = P + (np.stack([noise(P, 20, j) for j in (31, 32, 33)], 1) - .5) * .05; ln = (1 - smooth(.006, .020, np.abs(noise(w, 15, 71) - .5))) * smooth(-.01, .03, P[:, 0]) * smooth(.45, .6, noise(P, 12, 72)); return mix(c, lay(n, hx('#ffcf6a')), ln), 1.0, ln * .7
def halo(x): n = len(x['P']); c = metal('#b98a35', rust=.02, hi='#fff0bc', rustc='#6a4a20', edge=.7)(x); k = smooth(.35, .75, fbm(x['P'], 18, 73)); return mix(c, lay(n, hx('#ffe39a')), .35 + .4 * k), 1.0, .30 + .40 * k
def night_sky(x):
    """Casaco do Firmamento: noite que clareia na barra, estrelas soltas e constelações ligadas por linhas finas."""
    P = x['P']; n = len(P); c, _, _ = robe('#141c42', '#c3d2ea', amt=.24, seed=85, w=.0055, wear=.0)(x); y = smooth(.85, .15, P[:, 1] + (fbm(P, 8, 5) - .5) * .25); c = mix(c, lay(n, hx('#3b3f9a')) * (.65 + .4 * x['ao'])[:, None], y * .75); q = np.stack([np.where(np.abs(x['N'][:, 2]) > .5, P[:, 0], P[:, 2] + 3), P[:, 1]], 1) / .088; i = np.floor(q)
    def star(cell): h = lambda s: noise(np.stack([cell[:, 0], cell[:, 1], cell[:, 0] * 0], 1), 1, s); return cell + .2 + .6 * np.stack([h(91), h(92)], 1), h(93)
    g = np.zeros(n); me, on = star(i)
    for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
        s, k = star(i + [dx, dy]); d = q - s; r = np.linalg.norm(d, axis=1); size = .05 + .10 * k ** 2; g = np.maximum(g, np.maximum(1 - smooth(size * .6, size, r), (1 - smooth(.0, size * 3.2, np.abs(d[:, 0]) + np.abs(d[:, 1]) * 9)) + (1 - smooth(.0, size * 3.2, np.abs(d[:, 1]) + np.abs(d[:, 0]) * 9))) * (k > .30))
        if (dx, dy) != (0, 0): e = s - me; t = np.clip(np.sum((q - me) * e, 1) / np.sum(e * e, 1), 0, 1); w = np.linalg.norm(q - me - e * t[:, None], axis=1); g = np.maximum(g, (1 - smooth(.012, .034, w)) * (on > .55) * (k > .50) * .55)
    g = np.clip(g, 0, 1); return mix(c, lay(n, hx('#dff0ff')), g), 1.0, g * .70
def crystal(lo, hi, g0=.18):
    def f(x): P = x['P']; n = len(P); f_ = x['N'] @ unit(np.array([.5, .6, .6])); v = band(fbm(P, 24, 9), .5, .020); c = mix(lay(n, hx(lo)), lay(n, hx(hi)), smooth(-.8, .9, f_)); return mix(c, lay(n, hx('#ffffff')), np.maximum(v * .8, smooth(.12, .32, x['c']))), 1.0, np.clip(g0 + .30 * smooth(.0, .9, f_) + v * .3, 0, .8)
    return f
def sky_blade(x):
    """Lâmina solta: prata fria, com o fio e a ponta acesos."""
    P = x['P']; n = len(P); a = x['a']; c = metal('#7387ad', rust=.0, hi='#f4faff', rustc='#4a5a78', edge=.8)(x); g = np.maximum(smooth(.10, .28, x['c']), smooth(.55, 1.0, a) * .7); return mix(c, lay(n, hx('#a9e4ff')), g), 1.0, g * .75
def unravel(x):
    """Manto do Fim da Linha: a trama abre na barra e os fios acendem."""
    c, _, _ = robe('#191322', '#9a4cb4', amt=.44, seed=87, w=.0040, wear=.9)(x); P = x['P']; n = len(P); L = max(.05, np.ptp(x['b'])); k = smooth(.60, 1.0, x['b'] / L + (fbm(P, 12, 7) - .5) * .30) * (np.ptp(x['b']) > .2); u = P[:, 0] * 95 + P[:, 2] * 60 + noise(P, 14, 88) * 2.5; th = smooth(.55, .85, np.abs(np.sin(u))); c = mix(c, c * .35, k * (1 - th) * .9); g = k * th * smooth(.45, .62, noise(P * [1, .25, 1], 40, 89)); return mix(c, lay(n, hx('#d86cf0')), np.maximum(g * .9, 0)), 1.0, g * .5
PAINT.update(colete_mago3=PAINT['colete_mago2'], colete_assassino3=tinted(vest, [.36, .42, .36]), colete_guardiao3=PAINT['colete_guardiao2'], colete_lamina3=PAINT['colete_lamina2'], colete_ceifador3=PAINT['colete_ceifador2'],
             manto_sol=dead_sun, chapeu_sol=robe('#1b1720', '#b07c2c', amt=.36, seed=82, w=.0060), faixa_sol=robe('#5a2a1c', '#e0a040', amt=.28, seed=80, w=.0045, glow=.25), disco_sol=eclipse, raio_sol=flare,
             manto_inverno=robe('#24406e', '#dcefff', amt=.24, seed=84, w=.0055, wear=.0, glow=.12), gelo_placa=ice_plate,
             casaco_penumbra=robe('#1a1726', '#5d4a8a', amt=.40, seed=86, w=.0040, glow=.15), capa_penumbra=smoky('#1c1828', seed=88), meia_mascara=half_mask,
             pano_toxina=robe('#1f2c22', '#7f9a3c', amt=.40, seed=90, w=.0045, glow=.12, wear=1), casca=bark, espinho=thorn('#4a3b2a', '#b8a878'), espinho_verde=thorn('#2f4a26', '#a8ff5a', .75),
             pedra_viva=masonry, ferro_muralha=metal('#454a55', rust=.22, hi='#a4b0c2', rustc='#6a4028', edge=.5), pano_muralha=robe('#4a2f26', '#b88a3c', amt=.3, seed=79, w=.0050),
             pano_juiz=burnt_white, elmo_juiz=blank_helm, halo=halo, casaco_ceu=night_sky, cristal_ceu=crystal('#2a3da6', '#a4c6ff', .06), lamina_ceu=sky_blade,
             manto_fim=unravel, capuz_fim=robe('#191322', '#9a4cb4', amt=.44, seed=78, w=.0040, glow=.10))

# --- Armaduras do Ossuário ---
def ash_cloth(x):
    """Manto de Cinzas: lã cinza com pó claro nas dobras de cima, e a barra comida pelo fogo, já fria."""
    P = x['P']; n = len(P); c = cloth('#55525d', amt=.34, wear=.6, seed=95)(x); c = mix(c, lay(n, hx('#8f8a90')) * (.75 + .35 * x['ao'])[:, None], smooth(.1, .9, x['N'][:, 1]) * smooth(.40, .62, fbm(P, 12, 96)) * .45); c = mix(c, c * .55, band(x['e'], .017, .0035) * (np.sin((P[:, 0] + P[:, 1] + P[:, 2]) * 420) > -.2) * .8)
    k = fbm(P, 17, 97); low = smooth(.66, .30, P[:, 1] + (k - .5) * .34); c = mix(c, c * [.50, .42, .42], low); burn = (1 - smooth(.008, .060, x['e'] + (k - .5) * .05)) * smooth(.60, .40, P[:, 1]); c = mix(c, lay(n, hx('#17131a')), burn * .92); return mix(c, lay(n, hx('#8c5a3c')), band(x['e'] + (k - .5) * .05, .066, .010) * smooth(.60, .40, P[:, 1]) * .55)
def worn_bone(x):
    """Osso limpo e amarrado: mais claro que o dos inimigos, com sujeira nos vãos e riscos finos."""
    P = x['P']; n = len(P); c = lay(n, hx('#cfc3a6')) * (.80 + .28 * noise(P, 50, 2))[:, None]; c = mix(c, c * [.56, .45, .42], smooth(.52, .74, fbm(P, 30, 5)) * .6); c = mix(c, c * .5, band(fbm(P * [1, .5, 1], 34, 98), .5, .010) * .6); return light(c, x, top=.36, edge=.6, dark=.6)
def bone_token(x):
    """Ficha de osso: um fuso riscado e escurecido no meio."""
    p = x['part']; c = worn_bone(x); P = x['P']; o = p.v.mean(0); y = P[:, 1] - o[1]; s = np.hypot(P[:, 0] - o[0], P[:, 2] - o[2]); return mix(c, lay(len(c), hx('#3a2a30')), np.maximum(band(s, .0042 * (1 - np.abs(y) / .016), .0013), band(s, 0, .0010)) * (np.abs(y) < .014) * .9)
def straw(x): P = x['P']; n = len(P); u = P[:, 2] * 150; return light(lay(n, hx('#a48a55')) * (.62 + .30 * np.abs(np.sin(u)) + .18 * noise(P * [60, 60, 200], 1, 4))[:, None], x, edge=.5)
PAINT.update(manto_cinza=ash_cloth, osso_roupa=worn_bone, ficha_osso=bone_token, tira_crua=leather('#7a5a3c', stitch=False, edge='#b8905c'), colete_osso=tinted(vest, [.52, .47, .52]), calca_treino=dyed(.86, amt=.34, seed=6, wear=.5), faixa_treino=cloth('#3b4660', amt=.30, wear=.7, hemc='#8b97b0', hemw=.004, seed=99), palha=straw, corda_treino=leather('#4a3a34', stitch=False, edge='#8a7058'))

# --- Os contados do Ossuário ---
def counted_skull(x):
    """Caveira limpa com a conta riscada na testa: quatro traços e um atravessado."""
    c = tinted(skull_bone, [1.14, 1.12, 1.10])(x).clip(0, 1); F = FACE; h = F['h'] / .235; P = x['P']; u, v = P[:, 0] / h, (P[:, 1] - F['eye'][1]) / h - .062; g = np.zeros(len(P))
    for k in range(4): g = np.maximum(g, band(u - (k - 1.5) * .0125, .0015 * np.sin(v * 200 + k), .0032) * (np.abs(v) < .019))
    g = np.maximum(g, band(v - u * .55, 0, .0032) * (np.abs(u) < .029)); return mix(c, lay(len(c), hx('#4a1f22')), g * (P[:, 2] > F['eye'][2] - .05) * .92)
def counted_plate(x):
    """Rosto da Sóror: osso polido, dividido em casas, cada casa com a sua conta."""
    c = worn_bone(x) * 1.10; F = FACE; h = F['h'] / .235; P = x['P']; u, v = P[:, 0] / h, (P[:, 1] - F['eye'][1]) / h; g = np.zeros(len(P)); side = np.abs(u)
    for j in range(5):
        y = .058 - j * .026
        for k in range(4): g = np.maximum(g, band(side - (.024 + k * .0085), 0, .0019) * (np.abs(v - y) < .0085))
        g = np.maximum(g, band((v - y) - (side - .037) * .5, 0, .0018) * (np.abs(side - .037) < .018))
    c = mix(c, lay(len(c), hx('#3a2a30')), g * (P[:, 2] > F['eye'][2] - .03) * .85); return mix(c, c * [.60, .52, .56], smooth(-.03, -.09, v) * .4)
def tallied(x):
    """Escapulário: linho com a contagem bordada em colunas."""
    c = robe('#b8ab8c', '#4d3d30', amt=.26, seed=102, w=.0050, wear=1)(x)[0]; P = x['P']; n = len(P); c = mix(c, c * [.52, .50, .46], smooth(.75, .12, P[:, 1] + (fbm(P, 12, 103) - .5) * .3) * .8)
    if x['part'].tag != 'conta': return c
    r = P[:, 1] / .058; row = np.floor(r); y = r - row; g = np.zeros(n)
    for k in range(4): g = np.maximum(g, band(P[:, 0] - (k - 1.5) * .0145, 0, .0032) * (y > .18) * (y < .82))
    g = np.maximum(g, band((y - .5) * .058 - P[:, 0] * .55, 0, .0030) * (np.abs(P[:, 0]) < .030)); return mix(c, lay(n, hx('#4a2226')), g * (noise(np.stack([row] * 3, 1), 1, 7) > .18) * .85)
def sackcloth(x): P = x['P']; c = cloth('#8a7654', amt=.26, wear=.4, seed=105)(x); c = c * (.86 + .22 * (np.sin(P[:, 0] * 900) * np.sin(P[:, 1] * 900) > 0))[:, None]; return mix(c, c * [.45, .38, .38], smooth(.46, .70, fbm(P, 14, 106)) * .75)
def drawer(x): P = x['P']; n = len(P); c = lay(n, hx('#4e3a30')) * (.62 + .60 * noise(P * [9, 110, 40], 1, 3))[:, None]; return light(mix(c, c * [.6, .7, .55], smooth(.55, .7, fbm(P, 8, 107)) * .7), x, edge=.8)
def wax(x): n = len(x['P']); return light(lay(n, hx('#d9cfae')) * (.82 + .25 * noise(x['P'] * [1, .3, 1], 90, 3))[:, None], x, top=.4)
PAINT.update(osso_claro=tinted(pit_bone, [1.14, 1.12, 1.10]), cranio_contado=counted_skull, placa_conta=counted_plate, escapulario=tallied, saco=sackcloth, gaveta=drawer, cera=wax,
             habito=robe('#2b3a33', '#9c9168', amt=.38, seed=108, w=.0045, wear=1), habito_soror=robe('#18231f', '#cbbf98', amt=.44, seed=109, w=.0060, wear=.9), veu=robe('#1c2824', '#8a8260', amt=.40, seed=110, w=.0050, wear=1), veu_soror=robe('#121b18', '#cbbf98', amt=.44, seed=111, w=.0065, wear=.4), pele_cinza=lambda x: (tinted(cloth('#8f8a86', amt=.08, wear=0, seed=112), [1, .96, .94])(x)))
PAINT.update(camisa_carga=rotten('#6a5b52', 115), lapide=lambda x: light(mix(lay(len(x['P']), hx('#6f7268')) * (.70 + .5 * fbm(x['P'], 14, 113))[:, None], lay(len(x['P']), hx('#4c5a3c')), smooth(.52, .68, fbm(x['P'], 7, 114)) * .7), x, edge=1.0))
# --- Prólogo ---
def clay(f, h='#c98a5e', amt=.8):
    """Pano com barro seco: manchas claras de dedo e respingo, mais fortes embaixo."""
    def g(x): P = x['P']; n = len(P); c = f(x); k = smooth(.50, .70, fbm(P, 9, 121)) * (.45 + .55 * smooth(1.25, .55, P[:, 1])); s = smooth(.80, .86, noise(P, 42, 122)); return mix(c, lay(n, hx(h)) * (.72 + .4 * noise(P, 60, 123))[:, None], np.maximum(k * .75, s * .7) * amt)
    return g
def enamel(x):
    """Esmalte branco, novo, com o friso de ouro na borda."""
    c = metal('#aaa59c', rust=.0, hi='#fffaf0', rustc='#8a7a60', edge=.5)(x); return mix(c, lay(len(c), hx('#c4902e')) * (.72 + .5 * smooth(.2, .9, x['ao']))[:, None], band(x['e'], .008, .009))
def baby_skin(x): P = x['P']; n = len(P); a = smooth(.1, .9, x['ao']); return lay(n, np.array([.95, .95, .95])) * (1 - (1 - a)[:, None] * np.array([.22, .36, .34]))
PAINT.update(vestido_barro=clay(cloth('#8a4a34', amt=.30, wear=.7, seed=124), amt=.45), saia_barro=clay(cloth('#5a3530', amt=.36, wear=.9, hemc='#b07a50', hemw=.005, seed=125), amt=.6), avental_barro=clay(cloth('#a4937a', amt=.22, wear=.8, hemc='#7a6448', hemw=.004, seed=126), h='#a8623c'),
             lenco_marga=cloth('#b8862e', amt=.26, wear=.4, hemc='#7a4a20', hemw=.004, seed=127), manta=cloth('#c9bda2', amt=.24, wear=.3, hemc='#a8623c', hemw=.004, seed=128), pele_bebe=baby_skin, boca_bebe=flat('#8a4a44'), tunica=cloth('#aaa6a2', amt=.15, wear=.4, seed=129),
             seda_branca=robe('#b8b0a6', '#c4902e', amt=.12, seed=130, w=.0070, wear=.05), esmalte=enamel, ouro_novo=metal('#a87826', rust=.0, hi='#ffe08a', rustc='#6a4a20', edge=.7), calca_clara=cloth('#8e8790', amt=.24, wear=.1, seed=131), luva_clara=leather('#8f8478', stitch=False, edge='#d8c8a8'), couro_claro=leather('#6e4c2c', edge='#c4902e'), bota_clara=leather('#9a9088', stitch=False, edge='#e2d8c8'),
             carmim=robe('#6e1420', '#c4902e', amt=.42, seed=132, w=.0060, wear=.1), murca=robe('#8a1a28', '#d0a040', amt=.34, seed=133, w=.0075, wear=.05), estola=robe('#b0a690', '#c4902e', amt=.24, seed=134, w=.0080, wear=.1), linho_fino=cloth('#bdb6ac', amt=.22, wear=.1, seed=135), mitra=robe('#b6ada0', '#c4902e', amt=.18, seed=136, w=.0060, wear=.05))
PAINT.update(bronze_sino=metal('#7a5c30', rust=.34, hi='#e2bc6c', rustc='#3f6a5a', edge=.6))
PAINT.update(tinta_alvo=lambda x: light(mix(lay(len(x['P']), hx('#9c2f2a')), lay(len(x['P']), hx('#5a4030')), smooth(.55, .70, fbm(x['P'], 26, 140)) * .8), x, edge=.5))
