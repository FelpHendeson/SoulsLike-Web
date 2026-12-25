"""Estágio II das classes: cada arquivo tem o Couro de Guarda por baixo e, em grupos, as peças de cada caminho."""
import math
import numpy as np
import pintura
from base import BI, BONES
from pecas import *

X = np.array
CLASSES = ('mago2', 'assassino2', 'guardiao2', 'lamina2', 'ceifador2', 'mago3', 'assassino3', 'guardiao3', 'lamina3', 'ceifador3')


def dress(B, outfit, rng, P, k):
    """Separa as partes da armadura que a classe pode cobrir e põe as peças dos caminhos. O estágio III está em terceiro.py."""
    import heroi as H, terceiro
    for p in P:
        if p.mat == 'colete': p.mat = 'colete_' + outfit; H.group('colete', p)
        elif outfit in ('mago2', 'mago3') and p.mat in ('couro_escuro', 'couro', 'latao') and p.W is not None and p.W[:, [BI['lowerleg.l'], BI['lowerleg.r']]].sum(1).mean() > .5: H.group('cano', p)  # a volta do cano da bota sobra debaixo do manto reto
        elif p.mat == 'couro' and p.W is not None and max(p.W[0, BI['lowerarm.l']], p.W[0, BI['lowerarm.r']]) == 1: H.group('bracal', p)
        elif p.mat in ('couro', 'couro_escuro') and p.W is not None and p.W[0, BI['hips']] == 1: H.group('cinto', p)
    k['legs'] = Skin.of(k['pants'], *[p for p in P if p.mat == 'bota'], H.body_part(B, 'body', 'pele')); k['nc'] = X([0, k['neck'][1] - .05, k['neck'][2] - .012]); P[:] = [p for p in P if getattr(p, 'grupo', '') not in terceiro.UNUSED.get(outfit, ()) and not (outfit in terceiro.NO_FLAPS and p.mat.startswith('colete') and p.v[:, 1].max() < k['w_y'] + .04)]
    return {**terceiro.OUTFITS, 'mago2': mage, 'assassino2': assassin, 'guardiao2': guardian, 'lamina2': arcane, 'ceifador2': reaper}[outfit](B, rng, k, H)


# --- Peças comuns ---
def trunk(W): return sum(W[BI[b]] for b in ('chest', 'spine', 'hips', 'upperarm.l', 'upperarm.r')) > .5
def spread(B, y0=1.16, y1=.96):
    """Pano comprido: preso ao peito em cima, e com o balanço das abas da cintura para baixo."""
    def W(p, u, v):
        w = np.zeros(len(BONES)); k = smooth(y0, y1, p[1]); low = smooth(.92, .62, p[1]); l = smooth(-.10, .10, p[0]); w[BI['chest']] = 1 - k
        for s, i in ((l, 2), (1 - l, 3)): w[BI[f'aba{i}a']] = k * s * (1 - low); w[BI[f'aba{i}b']] = k * s * low
        return w
    return W


def cape(B, body, rng, mat, width, y0, length, flare=.35, nu=16, nv=12, gap=.022, drift=.05, folds=3.0, depth=.016, rag=.03, wrap=.0, thick=.008, x0=0.0, dip=.06, cut=None, cling=False, **kw):
    """Capa nas costas: cai reta do ponto mais saliente, sem entrar no corpo. `length` e `cut` recebem u, de 0 (direita) a 1; `cling` acompanha as costas."""
    L = length if callable(length) else (lambda u: length); rr = cut or H_ragged(rng, max(9, nu), rag); ph = rng.uniform(0, 6)
    def back(x, y):
        for k in (1, .8, .6, .3):
            q = body.ray(X([x * k, y, -.6]), X([0, 0, 1.]), .75)
            if q is not None: return min(q[2], -.02)
        return -.05
    memo = {}
    def pos(u, v):
        s = 2 * u - 1; far = L(u) + (rr(u) if v > .99 else 0); key = round(u, 5)
        if key not in memo: memo[key] = [(t, back(x0 + s * width * (1 + flare * t), y0 - dip * s * s - L(u) * t)) for t in np.linspace(0, 1, 26)]
        z = min(b for t, b in memo[key] if t <= v + .001 and (not cling or t > v - .09)); y = y0 - dip * s * s - far * v; x = x0 + s * width * (1 + flare * v)
        return X([x, y, z - gap - drift * v ** 1.3 + wrap * s * s + math.sin(u * folds * 2 * np.pi + ph) * depth * (.2 + v)])
    return sheet(pos, nu, nv, thick, mat, spread(B), lambda u: X([0, .2, -1.]), **kw)
def H_ragged(rng, n, amp): import heroi; return heroi.ragged(rng, n, amp)


def mantle(B, k, mat, bar, arm=.36, off=.052, gap=.030, front=None, target=460, thick=.010, under=None, **kw):
    """Gola larga sobre os ombros, até a altura `bar(p)`. `front` abre a frente."""
    import heroi as H
    d = (lambda p: p[1] - bar(p)) if front is None else (lambda p: min(p[1] - bar(p), front(p)))
    return shell(B, lambda c, W: W[BI['head']] < .3 and c[1] > 1.05 and trunk(W), off, mat, relaxes=16, target=target, thick=thick, under=under or k['over'], min_gap=gap, drop=d,
                 cuts=[(H.ARM(s), B.J['upperarm' + s] + k['upd'][s] * k['ul'] * arm, k['upd'][s]) for s in k['upd']] + [((), X([0, k['neck'][1] - .050, 0]), X([0, 1, -.35]))], uv=.85, **kw)


def coat(B, k, mat, off, open_w, sleeve, low, under, target=1100, gap=.011, thick=.010, sides=('.l', '.r'), fold=.004, **kw):
    """Casaco ou túnica: tronco e mangas em uma peça. `sleeve` é a fração do braço inteiro, de 0 a 2."""
    import heroi as H; J = B.J; cuts = []
    for s in ('.l', '.r'):
        t = sleeve if s in sides else .1
        cuts.append((H.ARM(s), J['upperarm' + s] + k['upd'][s] * k['ul'] * t, k['upd'][s]) if t <= 1 else (H.ARM(s), k['elbow'][s] + k['lod'][s] * k['ll'] * (t - 1), k['lod'][s]))
    return shell(B, lambda c, W: W[BI['head']] < .3 and (W[BI['chest']] + W[BI['spine']] + W[BI['hips']] > .5 and c[1] > low - .05 or sum(H_arm(W, s) for s in ('.l', '.r')) > .35), off, mat, relaxes=9, target=target, thick=thick, under=under, min_gap=gap,
                 drop=lambda p: 1.0 if p[2] < 0 or abs(p[0]) > .2 else abs(p[0]) - open_w(p[1]), cuts=cuts + [((), X([0, k['neck'][1] - .045, 0]), X([0, 1, -.35])), ((), X([0, low, 0]), X([0, -1, 0]))], disp=lambda p: fold * math.sin(p[1] * 70 + p[0] * 22) * (1 - smooth(1.12, 1.3, p[1])) + (fold * 1.2 * math.sin((abs(p[0]) - p[1]) * 75) if abs(p[0]) > .24 else 0), **kw)
def H_arm(W, s): return sum(W[BI[b + s]] for b in ('upperarm', 'lowerarm', 'wrist'))


def collar(k, over, mat, H=.060, a0=118, a1=422, flare=1.34, tip=0.0, front=.42, n=21, base=1.42, lean=0.0, seat=True):
    """Gola em pé, aberta na frente. `tip` levanta uma ponta atrás de cada orelha."""
    nc = k['nc']; ang = np.radians(np.linspace(a0, a1, n)); rings = []
    for h, r0 in ((-.050, base), (.004, 1.06), (.5, 1.10 + (flare - 1.1) * .3), (1.0, flare), (1.0, flare - .06), (.5, 1.03 + (flare - 1.1) * .3), (-.02, .98)):
        z = []
        for x in ang:
            fr = smooth(.25, 1, math.sin(x)); g = 1 + tip * math.exp(-((abs(math.cos(x)) - .62) / .22) ** 2) * (math.sin(x) < .35); hh = h * H * g * (1 - front * fr) if h > .1 else h
            z.append(nc + X([math.cos(x) * .078 * r0, hh - .020 * math.sin(x) - (.026 if h < .1 else .018) * fr, math.sin(x) * .083 * r0 - (lean * h if h > .1 and math.sin(x) < .2 else 0)]))
        rings.append(X(z))
    for i, q in enumerate(rings[0]) if seat else (): h, nn, _, _ = over.near(q); rings[0][i] = h + nn * .004 - X([0, .004, 0])
    q = loft(rings, mat, caps=(False, False), closed=False, uv=1); q.e[:] = np.where((q.a > .45) & (q.a < .72), .013, .2); return q.rigid('chest')


def skirt(B, k, parts, mat, body=None, dy=-.004, leg=0.0, **kw):
    """Painéis de pano presos na cintura: (ângulo inicial, final, comprimento). `leg` é o quanto o painel segue a perna do lado dele, para ela não furar o pano na corrida."""
    import heroi as H
    out = [H.tail(B, body or k['over'], k['c0'] + X([0, dy, 0]), (0, 1, 0), a0, a1, L, k['rng'], mat=mat, legs=k['legs'], **{**dict(nu=max(4, int((a1 - a0) / 11)), nv=8, folds=(a1 - a0) / 46, gap=.010, rag=.03, flare=.36, uv=.9), **kw}) for a0, a1, L in parts]
    for p in out if leg else ():
        y = p.v[:, 1]; q = leg * smooth(1.0, .78 if leg > .5 else .62, y); low = smooth(.62, .40, y); l = smooth(-.05, .05, p.v[:, 0]); p.W *= (1 - q)[:, None]
        for s, w in (('.l', l), ('.r', 1 - l)): p.W[:, BI['upperleg' + s]] += q * w * (1 - low); p.W[:, BI['lowerleg' + s]] += q * w * low
    return out


def sash(B, k, body, mat, width=.05, gap=.006, dy=.0, tilt=(0, 1, 0), buckle=None, thick=.010):
    import heroi as H
    b, bp, bo = H.belt(body, k['c0'] + X([0, dy, 0]), unit(tilt), 26, width, thick, mat, gap=gap); H.set_weights(b, {'hips': .5, 'spine': .5}); out = [b]
    if buckle: i = int(np.argmax(bp[:, 2])); out.append(H.set_weights(H.buckle(bp[i] + bo[i] * (thick + .003), bo[i], tilt, width * 1.05, width * 1.15, mat=buckle), {'hips': .5, 'spine': .5}))
    return out, bp, bo


def flask(c, d, L, r, glass, out=(0, 0, 1)):
    """Frasco: bojo de vidro aceso, gargalo, rolha e um cordão."""
    import heroi as H; s, u, d = frame(d, out); at = lambda rows, mat, n=7: loft([ellipse(X(c) + d * L * z, s, u, r * m, r * m, n) for z, m in rows], mat, uv=.8, line=.6)
    return [at([(-.02, .4), (.0, .85), (.22, 1.0), (.52, .92), (.66, .48), (.80, .42)], glass), at([(.78, .55), (.98, .50), (1.0, .3)], 'cabo_claro', 6), at([(.68, .62), (.76, .62)], 'couro_escuro', 6)]


def hang(body, x, y, z=None, front=True, gap=.0):
    """Ponto na superfície do tronco, visto de frente ou de costas."""
    s = 1 if front else -1; q = body.ray(X([x, y, .6 * s]), X([0, 0, -1. * s]), 1.2); q = X([x, y, .12 * s]) if q is None else q; _, n, _, _ = body.near(q); n = n if n[2] * s > 0 else X([0, 0, 1. * s]); return q + n * gap, n


def rigid(parts, bone='chest'):
    for p in parts:
        if p.W is None: p.rigid(bone)
    return parts


# --- Mago ---
def mage(B, rng, k, H):
    k['rng'] = rng; over = k['over']; nc = k['nc']; zc = B.J['chest'][2]; el, lod, ll = k['elbow'], k['lod'], k['ll']
    # Piromante: manto curto de barra chamuscada, painéis compridos, uma luva grossa e frascos de brasa no cinto.
    ang = lambda p: math.atan2(p[0], p[2] - zc)
    sk = skirt(B, k, [(128, 200, .56), (196, 268, .66), (272, 344, .66), (340, 412, .56)], 'manto_piro', rag=.05, depth=.016, flare=.34, leg=.30)
    m = mantle(B, k, 'manto_piro', lambda p: 1.235 - .05 * math.cos(ang(p) * 2) + .020 * math.sin(ang(p) * 11 + 1) + .012 * math.sin(ang(p) * 23), arm=.62, off=.050, front=lambda p: 1.0 if p[2] < 0 or p[1] > 1.40 else abs(p[0]) - .10 * smooth(1.42, 1.25, p[1]), target=620)
    body = Skin.of(m, *[Part(over.v, over.t.tolist(), 'x', over.W)])
    cp = cape(B, body, rng, 'manto_piro', .165, 1.40, lambda u: .47 + .09 * math.sin(u * 7), flare=.30, nu=15, nv=8, gap=.012, rag=.055, depth=.018, dip=.03)
    out = [m, cp, *sk, collar(k, Skin.of(m), 'manto_piro', H=.105, a0=140, a1=400, flare=1.42, tip=.25, front=.5)]
    g, n = hang(body, 0, nc[1] - .100); out += rigid(gem(g + n * .010, n, (0, 1, 0), .024)); out += rigid(H.across(body, [(-.115, 1.40, .10), (-.05, 1.385, .14), (0, 1.375, .15), (.05, 1.385, .14), (.115, 1.40, .10)], .006, .013, 'latao', n=9))
    w = Skin.of(*[Part(over.v, over.t.tolist(), 'x', over.W)], *sk); belt_, bp, bo = sash(B, k, w, 'couro_escuro', .044, gap=.004, dy=-.012, buckle='latao'); out += belt_
    for a, L, r in ((38, .085, .020), (56, .100, .023), (128, .092, .021), (147, .080, .019)):
        i = int(np.argmin(np.abs((np.degrees(np.arctan2(bo[:, 2], bo[:, 0])) - a + 180) % 360 - 180))); c = bp[i] + bo[i] * (r + .010); out += rigid(flask(c + X([0, -.100, 0]) + bo[i] * .006, (0, 1, 0), L, r, 'vidro_ambar', bo[i]), 'hips')
    out += H.glove(B, '.l', '.L', k['solta'], k['solta'], lod, 'luva_piro', 'latao', full=True, puff=.0075); out.append(H.bracer(B, k['full'], '.l', el, lod, ll, 'luva_piro', .024, .42, .98)); out.append(H.bracer(B, k['full'], '.r', el, lod, ll, 'couro_escuro', .016, .34, .86))
    P = H.group('piro', *out)
    # Criomante: manto reto até o tornozelo, mangas longas, gola alta em pontas e um broche de gelo.
    robe = coat(B, k, 'manto_crio', .030, lambda y: .012 + .045 * smooth(1.34, 1.47, y), 1.72, k['w_y'] - .01, Skin.of(k['shirt'], k['pants']), target=1350, fold=.003); rs = Skin.of(robe, k['pants'])
    out = [robe] + skirt(B, k, [(112, 180, .84), (176, 269, .88), (271, 364, .88), (360, 428, .84)], 'manto_crio', body=rs, leg=.96, rag=.006, depth=.011, flare=.30, nv=10, folds=1.6, clear=.070)
    out += [bell(k, s, 'manto_crio') for s in el]
    yoke = mantle(B, k, 'ombro_crio', lambda p: 1.375 - .10 * smooth(.55, 1, abs(math.cos(ang(p)))) + 0 * p[0], arm=.30, off=.052, gap=.020, target=360, under=rs); ys = Skin.of(yoke, robe); out.append(yoke)
    out.append(collar(k, ys, 'ombro_crio', H=.098, a0=128, a1=412, flare=1.74, tip=.55, front=.70, lean=.045, n=25))
    g, n = hang(ys, 0, 1.385); out += rigid(crystals(g, n, ((0, 0, .075, .020), (-.028, .010, .050, .014), (.028, .010, .050, .014), (-.016, -.020, .042, .012), (.016, -.020, .042, .012))))
    for sg in (1, -1):  # cristais curtos no alto dos ombros
        c = B.J['upperarm.l'] * [sg, 1, 1] + X([-.030 * sg, .5, 0]); q = ys.ray(c, X([0, -1., 0])); q = c - X([0, .42, 0]) if q is None else q; out += rigid(crystals(q - X([0, .012, 0]), X([.35 * sg, 1, -.25]), ((0, 0, .105, .017), (.026, .012, .075, .014), (-.024, .014, .070, .013), (.0, -.026, .060, .012))))
    b, bp, bo = sash(B, k, Skin.of(robe, k['pants'], *out[1:5]), 'faixa_crio', .070, gap=.005, buckle=None, thick=.012); out += b; i = int(np.argmax(bp[:, 2])); out += [H.set_weights(q, {'hips': .5, 'spine': .5}) for q in gem(bp[i] + bo[i] * .014, bo[i], (0, 1, 0), .022, 'prata')]
    out += skirt(B, k, [(80, 100, .52)], 'faixa_crio', body=Skin.of(robe, k['pants']), rag=.0, nu=4, folds=.3, depth=.004, gap=.030, flare=.22)
    return P + H.group('crio', *out)


def bell(k, s, mat, wide=1.0):
    """Boca da manga, aberta em sino."""
    a, b, d = frame(k['lod'][s]); rr = []
    for t, g in ((.42, .000), (.42, .012), (.62, .018), (.84, .030), (1.00, .044), (.995, .038), (.80, .020)): pth, _ = ring_on(k['full'], k['elbow'][s] + k['lod'][s] * k['ll'] * t, k['lod'][s], 14, far=.13); mm = pth.mean(0); r = np.linalg.norm(pth - mm, axis=1).mean() + g * wide + .012; rr.append(ellipse(mm + X([0, -.30 * g * wide, 0]), a, b, r, r * 1.12, 16))
    q = loft(rr, mat, caps=(False, False), uv=.9); q.e[:] = np.where((q.a > .6) & (q.a < .7), .012, .2); return q.rigid('lowerarm' + s)


def crystals(c, n, rows, mat='gelo'):
    """Pontas de gelo: prismas de cinco lados que saem do mesmo lugar."""
    n = unit(n); s, u, _ = frame(n, (0, 1, .1)); out = []
    for x, y, L, r in rows: d = unit(n + s * x * 14 + u * y * 14); a, b, _ = frame(d, (0, 1, .1)); p = X(c) + s * x + u * y; q = loft([ellipse(p + d * L * t, a, b, r * m, r * m, 5) for t, m in ((-.15, .8), (.45, 1.0), (.78, .62), (1.0, .05))], mat, uv=1.2, line=.5); q.flat = True; out.append(q)
    return out


# --- Assassino ---
def assassin(B, rng, k, H):
    k['rng'] = rng; over = k['over']; nc = k['nc']; el, lod, ll = k['elbow'], k['lod'], k['ll']; F = pintura.FACE; h = F['h'] / .235
    overp = Part(over.v, over.t.tolist(), 'x', over.W)
    # Sombra: capuz angular, capa curta rasgada em pontas e luvas pretas.
    hood_ = hood(B, k); hs = Skin.of(hood_, overp); teeth = X([.0, .20, .03, .26, .05, .30, .04, .22, .02]); cut = lambda u: float(np.interp(abs((u * 5) % 1 - .5) * 2, [0, 1], [.0, .24])) * (.75 + .5 * abs(math.sin(u * 9)))
    out = [cape(B, hs, rng, 'capa_sombra', .175, 1.45, .50, flare=.42, nu=31, nv=9, gap=.010, depth=.014, folds=2.5, dip=.04, cut=cut, drift=.07)]
    out += [H.face_cloth(B, 'lenco_sombra')] + H.scarf(B, nc, rng, 'lenco_sombra', ((-.004, .100, .14, -.10, .7),), (), .02)[:1]; backs = [p for p in out if p.mat == 'capa_sombra']
    # Peito de couro em lâminas.
    for i, (y, w) in enumerate(((1.36, .150), (1.295, .148), (1.232, .140), (1.172, .132))):
        a = np.linspace(-1, 1, 9); q = X([hang(over, x * w, y - .022 * (1 - abs(x)) , gap=.004)[0] for x in a]); o = X([hang(over, x * w, y)[1] for x in a]); st = strap(q, o, .066, .009, 'couro_sombra', uv=1.0, line=.8); st.W = k['full'].weights(st.v); out.append(chesty(st))
    out += H.pauldron(B, '.l', 3, .104, 'couro_sombra', 'ferro_sombra', wide=1.0) + H.pauldron(B, '.r', 2, .098, 'couro_sombra', 'ferro_sombra', wide=1.0)
    for s in el: out.append(H.bracer(B, k['full'], s, el, lod, ll, 'couro_sombra', .017, .20, .92))
    out += H.glove(B, '.r', '.R', k['solta'], k['solta'], lod, 'luva_sombra', 'ferro_sombra', full=True); out += H.glove(B, '.l', '.L', k['fist'], k['solta'], lod, 'luva_sombra', 'ferro_sombra', full=True)
    out += skirt(B, k, [(150, 205, .30), (335, 390, .30)], 'capa_sombra', rag=.10, nu=9, folds=1, flare=.40, gap=.014)
    P = H.group('sombra', *out) + H.group('touca', hood_)
    # Venéfico: máscara de couro com filtros, bandoleira de frascos verdes e casaco comprido atrás.
    out = [mantle(B, k, 'pano_veneno', lambda p: 1.37 - .05 * (p[2] < 0), arm=.42, off=.054, gap=.034, target=460, front=lambda p: 1.0 if p[2] < 0 else abs(p[0]) - .05)]; ms = Skin.of(out[0], overp)
    out += skirt(B, k, [(196, 266, .62), (274, 344, .62)], 'pano_veneno', rag=.05, flare=.38) + [collar(k, ms, 'pano_veneno', H=.075, a0=135, a1=405, flare=1.40, front=.5)]
    backs += out[1:3]; P += [p for p in H.assassin(B, rng, Skin.of(overp, *backs), k['full'], k['c0']) if p.grupo == 'bainhas']  # por cima das duas capas
    fwd = [(.115, 1.50, .06), (.095, 1.44, .12), (.05, 1.35, .15), (-.01, 1.26, .16), (-.07, 1.17, .15), (-.125, 1.09, .09)]; bck = [(.115, 1.50, -.04), (.095, 1.43, -.12), (.05, 1.34, -.15), (-.01, 1.25, -.15), (-.07, 1.16, -.14), (-.125, 1.09, -.08)]
    for path, idx in ((fwd, (5, 8, 11, 14)), (bck, (4, 7, 10, 13))):
        st = H.across(ms, path, .010, .046, 'couro', n=18)[0]; out.append(st)
        for i in idx: p, o, d = st.path[i], st.o[i], unit(st.d[i]); up = unit(st.s[i] * (1 if st.s[i][1] > 0 else -1)); out += rigid(flask(p + o * .022 - up * .040, up, .085, .0165, 'vidro_verde', o)); 
    out += H.pauldron(B, '.r', 3, .112, 'couro_veneno', 'latao', wide=1.1)
    out += H.glove(B, '.r', '.R', k['solta'], k['solta'], lod, 'couro_veneno', 'latao', full=True); out += H.glove(B, '.l', '.L', k['fist'], k['solta'], lod, 'couro_veneno', 'latao', full=True)
    ey = F['eye'][1]; mask = H.face_cloth(B, 'couro_veneno', ([0, 14, 40, 62, 80, 180], [F['nose'] + .026 * h, F['nose'] + .018 * h, ey - .026 * h, ey - .046 * h, ey - .058 * h, ey - .050 * h]), ([0, 45, 62, 80, 180], [F['chin'] - .022, F['chin'] - .006, F['chin'] + .022, ey - .084 * h, ey - .076 * h]), loose=.0); mk = Skin.of(mask); filt = [mask]
    for sg in (1, -1):
        g = math.radians(38 * sg); d = unit(X([math.sin(g), -.25, math.cos(g)])); c = X([0, F['mouth'] - .002, F['eye'][2] - .03]); q = mk.ray(c + d * .3, -d); s_, u_, _ = frame(d); at = lambda rows, mat: loft([ellipse(q + d * z * h, s_, u_, r * h, r * h, 10) for z, r in rows], mat, uv=1.4, line=.6)
        filt += [at([(-.012, .020), (.004, .023), (.010, .023), (.012, .020)], 'latao'), at([(.008, .0185), (.030, .0185), (.033, .015)], 'ferro_sombra'), at([(.0325, .0145), (.0345, .0125)], 'vidro_verde')]
    q = mk.ray(X([0, F['nose'] - .010, .5]), X([0, 0, -1.])); filt.append(strap(X([q + X([0, .020, .001]), q + X([0, .004, .004]), q + X([0, -.014, .003]), q + X([0, -.034, .001])]), np.tile(X([0, .1, 1.]), (4, 1)), .013, .004, 'latao', line=.4))
    return P + H.group('veneno', *out) + H.group('filtro', *rigid(filt, 'head'))


def chesty(st):
    """Tira do peito: o peso do braço passa para o tronco, para a peça não rasgar ao erguer a arma."""
    a = [BI['upperarm.l'], BI['upperarm.r']]; st.W[:, BI['chest']] += st.W[:, a].sum(1); st.W[:, a] = 0; return st


def hood(B, k, mat='capuz_sombra', deep=0.0):
    """Capuz erguido, em planos, com um bico que avança sobre a testa e a gola que cobre os ombros."""
    from ossos import ball, bar, carve, join
    F = pintura.FACE; h = F['h'] / .235; C = X([0, F['eye'][1], F['eye'][2]]); nk = (k['neck'] - C) / h
    def solid(p, g):
        d = ball(p, (0, .040, -.070), (.104 + g, .112 + g, .124 + g)); d = join(d, bar(p, (0, .112, -.050), (0, .092 - deep * .3, .040 + deep), .050 + g, .018 + g), .03); d = join(d, bar(p, (0, .080, -.130), (0, .070, -.215), .050 + g, .010 + g), .05); d = join(d, bar(p, (0, -.03, -.066), nk + X([0, -.01, -.005]), .090 + g, .092 + g), .04); return join(d, ball(p, nk + X([0, -.105, -.002]), (.235 + g, .092 + g, .150 + g)), .05)
    def f(p):
        a = np.arctan2(p[..., 0], p[..., 2] + .07); fold = .0040 * np.sin(a * 7 + 1) * (p[..., 1] < -.07); d = np.maximum(solid(p, .0) + fold, -(solid(p, -.011) + fold)); V = np.abs(p[..., 0]) * .55
        face = ball(p, (0, -.030, .085), (.072, .104 , .120 + deep)) ; face = np.maximum(face, p[..., 1] - .058 + V); d = np.maximum(d, -face); hemy = nk[1] - .150 - .030 * np.abs(np.cos(a)) - .055 * np.clip(np.cos(a), 0, 1) ** 3 + .018 * np.abs(np.sin(a * 5)); return np.maximum(d, hemy - p[..., 1])
    q = carve(f, (-.27, nk[1] - .29, -.27), (.27, .175, .12 + deep), .0068, 1250, mat, uv=1.0); q.v = q.v * h + C; w = smooth(k['neck'][1] + .05, k['neck'][1] - .03, q.v[:, 1])
    q.v[:] = np.where((q.v[:, 1] < k['neck'][1] - .06)[:, None], k['over'].push(q.v, .012), q.v); q.W = np.zeros((len(q.v), len(BONES))); q.W[:, BI['head']] = 1 - w; q.W[:, BI['chest']] = w; bw = smooth(.17, .26, np.abs(q.v[:, 0])) * .5 * w; q.W[:, BI['chest']] -= bw; q.W[:, BI['upperarm.l']] = bw * (q.v[:, 0] > 0); q.W[:, BI['upperarm.r']] = bw * (q.v[:, 0] < 0); return q


# --- Guardião ---
def rivets(st, mat, step=3, r=.0062, side=0.0):
    return [dome(st.path[i] + st.o[i] * .009 + st.s[i] * side, st.o[i], r, .0048, mat) for i in range(1, len(st.path) - 1, step)]


def cuirass(B, k, mat, off=.040, low=1.115, neck=.095, target=700, dip=.0, gap=.012):
    """Peitoral e costas de chapa, sem braços."""
    import heroi as H
    return shell(B, lambda c, W: W[BI['head']] < .2 and W[BI['chest']] + W[BI['spine']] > .5 and c[1] > low - .06, off, mat, relaxes=18, target=target, thick=.012, under=k['over'], min_gap=gap, drop=lambda p: p[1] - low + dip * (1 - min(1, abs(p[0]) / .12)),
                 cuts=[(H.ARM(s), B.J['upperarm' + s] - k['upd'][s] * .03, k['upd'][s] + X([0, .9, 0])) for s in k['upd']] + [((), X([0, k['neck'][1] - neck, 0]), X([0, 1, -.25]))], uv=1.0)


def guardian(B, rng, k, H):
    k['rng'] = rng; over = k['over']; el, lod, ll = k['elbow'], k['lod'], k['ll']; J = B.J; overp = Part(over.v, over.t.tolist(), 'x', over.W)
    # Bastião: placas rebitadas nos dois ombros, elmo aberto e saia de tiras de ferro.
    cu = cuirass(B, k, 'ferro_bastiao'); cs = Skin.of(cu, overp); out = [cu]
    for s in el: out += H.pauldron(B, s, 4, .146, 'ferro_bastiao', 'ambar', wide=1.5, inset=.040)
    for y, w in ((1.300, .118), (1.180, .108)):
        for f in (True, False): a = np.linspace(-1, 1, 9); q = [hang(cs, x * w, y, front=f, gap=.001) for x in a]; st = strap(X([p for p, _ in q]), X([n for _, n in q]), .026, .007, 'ferro_escuro', uv=1.0, line=.7).rigid('chest'); out += [st] + rigid(rivets(st, 'ambar', 1))
    out.append(H.set_weights(collar(k, cs, 'ferro_bastiao', H=.062, a0=100, a1=440, flare=1.50, front=.35, n=25, base=1.30, seat=False), {'chest': 1}))
    for a0 in range(-6, 354, 30):  # tiras de ferro sobre couro, uma por uma
        if 76 < (a0 + 13) % 360 < 104: continue
        L = .29 if 60 < (a0 + 13) % 360 < 120 else .33; t = skirt(B, k, [(a0, a0 + 27, L)], 'ferro_bastiao', rag=0, nu=4, nv=4, folds=0, depth=0, gap=.020, flare=.40, thick=.010, stiff=.5)[0]; out.append(t); n = 4 * 4
        for j in (1, 3): c = t.v[j * 4 + 1:j * 4 + 3].mean(0); o = unit((c - k['c0']) * [1, 0, 1]); d = dome(c, o, .0085, .006, 'ambar'); d.W = np.tile(t.W[j * 4 + 1], (len(d.v), 1)); out.append(d)
    b, bp, bo = sash(B, k, Skin.of(overp, *[p for p in out if p.mat == 'ferro_bastiao' and p.v[:, 1].max() < 1.12]), 'couro', .058, gap=.004, dy=.004, buckle='ferro_escuro'); out += b
    for s in el:
        out += [H.bracer(B, k['full'], s, el, lod, ll, 'ferro_bastiao', .022, .22, .92)]
        out += greave(B, s, 'ferro_bastiao')
    P = H.group('bastiao', *out) + H.group('elmo', *open_helm(B, 'ferro_bastiao', 'ambar'))
    # Paladino Quebrado: peitoral branco rachado, tabardo rasgado e a corrente com o símbolo partido.
    cu = cuirass(B, k, 'placa_branca', off=.040, low=1.12, dip=.02); cs = Skin.of(cu, overp); out = [cu]
    out += H.pauldron(B, '.l', 4, .132, 'placa_branca', 'ouro_velho', wide=1.35, inset=.036) + H.pauldron(B, '.r', 2, .112, 'placa_branca', 'ouro_velho', wide=1.2, inset=.030)
    out.append(collar(k, cs, 'placa_branca', H=.050, a0=105, a1=435, flare=1.36, front=.3, n=23, base=1.28, seat=False))
    out += skirt(B, k, [(62, 118, .60)], 'tabardo_paladino', leg=.30, rag=.075, flare=.30, gap=.030, nu=9, folds=1.2, thick=.008) + skirt(B, k, [(236, 304, .66)], 'tabardo_paladino', leg=.30, rag=.085, flare=.34, gap=.030, nu=11, folds=1.4)
    back = cape(B, cs, rng, 'tabardo_paladino', .100, 1.465, .43, flare=.10, nu=11, nv=9, gap=.008, depth=.003, folds=1.5, rag=.0, drift=.0, dip=.01, cling=True); out.append(back)
    b, bp, bo = sash(B, k, Skin.of(overp, *out[-3:]), 'couro', .050, gap=.004, dy=.0, buckle='ouro_velho'); out += b
    path = [(-.135, 1.47, .07), (-.095, 1.40, .13), (-.045, 1.335, .16), (.0, 1.305, .17), (.045, 1.335, .16), (.095, 1.40, .13), (.135, 1.47, .07)]; q = X(path); L = np.linspace(0, 6, 19); q = np.stack([np.interp(L, range(7), q[:, j]) for j in range(3)], 1); pp, oo = project(cs, q, .012); out.append(chain(pp, 'ouro_velho', R=.0125, r=.0042, long=.007, seg=6).rigid('chest'))
    c, n = pp[9] + X([0, -.062, 0]), X([0, .0, 1.]); c, n = hang(cs, c[0], c[1], gap=.012); s_, u_, _ = frame(n)
    for a0, a1 in ((100, 318),):  # o anel do Conclave, com um pedaço a menos, e meia cruz
        a = np.radians(np.linspace(a0, a1, 14)); q = c + np.outer(np.cos(a), s_) * .040 + np.outer(np.sin(a), u_) * .040; out.append(strap(q, np.tile(n, (14, 1)), .013, .010, 'ouro_velho', uv=1.0, line=.6).rigid('chest'))
    for d0, d1 in ((X([0, .058]), X([0, -.066])), (X([.0, .008]), X([-.052, .008]))): q = X([c + s_ * x + u_ * y for x, y in np.linspace(d0, d1, 3)]); out.append(strap(q, np.tile(n, (3, 1)), .014, .012, 'ouro_velho', uv=1.0, line=.6).rigid('chest'))
    return P + H.group('paladino', *out)


def greave(B, s, mat):
    """Joelheira e chapa da canela."""
    import heroi; J = B.J; out = []; kn, an, to = J['lowerleg' + s], J['foot' + s], J['toes' + s]; f = unit((to - an) * [1, 0, 1]); sd = np.cross((0, 1, 0), f); ax = unit(an - kn); M = np.stack([sd, -ax, unit(f + ax * -(f @ ax))], 1)
    for poly, off_, z, th, r in (([(-.048, -.045), (-.054, .015), (-.036, .060), (0, .080), (.036, .060), (.054, .015), (.048, -.045), (0, -.070)], .0, .072, .014, .13), ([(-.034, -.125), (-.044, -.02), (-.047, .095), (0, .115), (.047, .095), (.044, -.02), (.034, -.125), (0, -.140)], .230, .074, .012, .14)):
        g = heroi.curved(poly, th, r, mat); g.v = g.v @ M.T + kn + ax * off_ + f * z; out.append(fix(g).rigid('lowerleg' + s))
    return out


def open_helm(B, mat, trim):
    """Elmo aberto: calota, nuca e protetores de bochecha. O rosto fica à mostra."""
    F = pintura.FACE; h = F['h'] / .235 * 1.12; ey, ez = F['eye'][1], F['eye'][2]; C = X([0, 0, ez - .066 * h]); n = 20; t = np.linspace(0, 2 * np.pi, n, endpoint=False) + np.pi / n; out = []; rings = []
    lev = ((.026, .098, .114, .006), (.034, .102, .118, .006), (.075, .097, .110, .0), (.112, .076, .088, -.006), (.136, .042, .050, -.010), (.143, .008, .010, -.010))
    for y, rx, rz, dz in ((.030, .092, .107, .006),) + lev: rings.append(ellipse(C + X([0, ey + y * h, dz * h]), (1, 0, 0), (0, 0, 1), rx * h, rz * h, n, 2.3))
    dome_ = loft(rings, mat, caps=(False, True), uv=1.4); dome_.flat = True; out.append(dome_); sk = Skin.of(dome_)
    # Lateral e nuca: do lado de uma maçã do rosto ao da outra, por trás.
    g = np.radians(np.linspace(52, 308, 23)); rr = []
    for j, (v, w) in enumerate(((0, 1.0), (.35, 1.0), (.7, 1.0), (1, 1.04), (1, .97), (.5, .93), (0, .92))):
        z = []
        for x in g: a = abs((math.degrees(x) + 180) % 360 - 180); y1 = .036; y0 = np.interp(a, [52, 66, 86, 104, 135, 180], [-.090, -.112, -.080, -.060, -.105, -.118]); y = y1 + (y0 - y1) * v; f = 1 + .10 * v * (a > 110); d = X([math.sin(x) * .101 * w * f, y, math.cos(x) * .117 * w * f + .006]); z.append(C + X([0, ey, 0]) + d * h)
        rr.append(X(z))
    q = loft(rr, mat, caps=(False, False), closed=False, uv=1.4); tt = fan(q.f); nn = np.cross(q.v[tt[:, 1]] - q.v[tt[:, 0]], q.v[tt[:, 2]] - q.v[tt[:, 0]]); mid = q.v[tt].mean(1) - (C + X([0, ey, 0])); own = tt[:, 0] < 23 * 2
    if (nn * mid)[own].sum() < 0: q.flip()
    out.append(q); a = np.linspace(0, 2 * np.pi, 25)[:-1]; el = ellipse(C + X([0, ey + .034 * h, .006 * h]), (1, 0, 0), (0, 0, 1), .1025 * h, .1185 * h, 24, 2.3); o = unit(el - el.mean(0)); st = strap(el, o, .024 * h, .008, trim, closed=True, uv=1.0, line=.6); out.append(st); out += [dome(el[i] + o[i] * .008, o[i], .0058, .005, 'ferro_escuro') for i in range(0, 24, 3)]
    ctr = C + X([0, ey + .02 * h, 0]); cr = X([sk.ray(ctr + X([0, math.sin(x), math.cos(x)]) * .4, -X([0, math.sin(x), math.cos(x)]), .5) for x in np.radians(np.linspace(14, 166, 11))]); out.append(strap(cr, unit(cr - ctr), .024 * h, .013, trim, uv=1.0, line=.7))
    # Nasal curto.
    p = C + X([0, ey + .034 * h, .122 * h]); nz = H_poly([(-.010, .010), (.010, .010), (.011, -.030), (0, -.046), (-.011, -.030)], .007, trim, h); nz.v = nz.v + p + X([0, 0, .006]); out.append(nz)
    return [q.rigid('head') for q in out]
def H_poly(poly, thick, mat, h=1.0): return fix(extrude([(x * h, y * h) for x, y in poly], thick, .002, mat, uv=1.2, line=.6))


# --- Lâmina Arcana ---
def arcane(B, rng, k, H):
    """Cavaleiro Rúnico: casaco comprido aberto atrás, gola alta e placas finas de prata."""
    k['rng'] = rng; el, lod, ll = k['elbow'], k['lod'], k['ll']; inner = Skin.of(k['shirt'], k['pants']); J = B.J
    open_w = lambda y: .016 + .050 * smooth(1.26, 1.45, y) + .03 * (1 - smooth(1.02, 1.12, y)); c = coat(B, k, 'casaco_runico', .026, open_w, 1.66, k['w_y'] - .01, inner, target=1350); cs = Skin.of(c, k['pants'], k['shirt']); k['over'] = cs
    out = [c] + skirt(B, k, [(130, 186, .62), (188, 262, .86), (278, 352, .86), (354, 410, .62)], 'casaco_runico', body=cs, leg=.30, rag=.008, flare=.42, depth=.014, nv=9, gap=.006)
    out.append(collar(k, Skin.of(c), 'casaco_runico', H=.092, a0=122, a1=418, flare=1.42, tip=.22, front=.45))
    # Placas: peito em V, costas, ombros e coxas.
    plate = lambda poly, x, y, front, r=.13, th=.009: seat(H.curved(poly, th, r, 'prata_fina'), cs, x, y, front)
    def twin(q): m = Part(q.v * [-1, 1, 1], [f[::-1] for f in q.f], q.mat, a=q.a, b=q.b, e=q.e, uv=q.uv, line=q.line, flat=q.flat); return [q, m.rigid('chest')]
    out += twin(plate([(-.040, .062), (.034, .070), (.050, .020), (.030, -.050), (-.030, -.072), (-.046, -.02)], .082, 1.355, True)) + twin(plate([(-.034, .030), (.040, .034), (.034, -.030), (-.030, -.046)], .076, 1.225, True))
    out.append(plate([(-.030, .085), (.030, .085), (.050, .040), (.026, -.050), (0, -.110), (-.026, -.050), (-.050, .040)], 0, 1.335, False))
    out += H.pauldron(B, '.r', 3, .116, 'prata_fina', 'prata', wide=1.15, inset=.024) + H.pauldron(B, '.l', 2, .104, 'prata_fina', 'prata', wide=1.1, inset=.024)
    b, bp, bo = sash(B, k, Skin.of(c, k['pants'], *out[1:5]), 'couro_runa', .046, gap=.005, buckle='prata'); out += b
    for sg in (1, -1): i = int(np.argmin(np.abs((np.degrees(np.arctan2(bo[:, 2], bo[:, 0])) - (90 - 62 * sg) + 180) % 360 - 180))); g = H.curved([(-.044, .055), (.044, .055), (.040, -.050), (0, -.090), (-.040, -.050)], .009, .16, 'prata_fina'); o = unit(bo[i] * [1, 0, 1]); R = np.stack([np.cross((0, 1, 0), o), X([0, 1., 0]), o], 1); g.v = g.v @ R.T + bp[i] + o * .038 - X([0, .090, 0]); s = '.l' if sg > 0 else '.r'; out.append(H.set_weights(fix(g), {'hips': .55, 'upperleg' + s: .45}))
    g, n = hang(cs, 0, 1.440); out += rigid(gem(g + n * .016, n, (0, 1, 0), .020, 'prata'))
    out.append(H.bracer(B, k['full'], '.l', el, lod, ll, 'prata_fina', .026, .42, .92))
    return H.group('runico', *out) + H.arcane(B, [k['full'], Skin.of(k['shirt']), Skin.of(c)], el, k['upd'], lod, ll, k['ul'])


def seat(g, body, x, y, front):
    """Assenta uma chapa curva no tronco, virada para a normal média do lugar."""
    c, n = hang(body, x, y, front=front, gap=.010); n = unit(n * [1, .5, 1]); s = unit(np.cross((0, 1, 0), n)); g.v = g.v @ np.stack([s, np.cross(n, s), n], 1).T + c; return fix(g).rigid('chest')


# --- Ceifador de Fios ---
def reaper(B, rng, k, H):
    """Colhedor: manto curto na frente e longo atrás, em duas pontas, com costuras largas no peito. O colar e as luvas ficam."""
    k['rng'] = rng; over = k['over']; zc = B.J['chest'][2]; overp = Part(over.v, over.t.tolist(), 'x', over.W); ang = lambda p: math.atan2(p[0], p[2] - zc)
    m = mantle(B, k, 'manto_colhedor', lambda p: 1.205 + .10 * smooth(.2, 1.0, abs(math.sin(ang(p)))) + .05 * (p[2] < 0), arm=.66, off=.046, gap=.026, target=700, front=lambda p: 1.0 if p[2] < 0 else abs(p[0] - .02) - .004); body = Skin.of(m, overp)
    pts = lambda u: .72 + .42 * math.exp(-((abs(2 * u - 1) - .62) / .26) ** 2); out = [m, cape(B, body, rng, 'manto_colhedor', .180, 1.43, pts, flare=.62, nu=21, nv=13, gap=.010, depth=.016, folds=3, rag=.012, dip=.05, drift=.09)]
    out += skirt(B, k, [(20, 74, .34), (106, 160, .34)], 'manto_colhedor', rag=.03, flare=.36) + [collar(k, body, 'manto_colhedor', H=.070, a0=130, a1=410, flare=1.46, front=.5)]
    # Costuras largas: pontos grossos de fio que fecham o manto no peito.
    for i, y in enumerate((1.405, 1.365, 1.325, 1.285, 1.245)):
        w = .036 + .008 * (i % 2); a = np.linspace(-1, 1, 5); q = X([hang(body, .02 + t * w, y + t * .016 * (1 if i % 2 else -1), gap=.004 + .005 * (1 - t * t))[0] for t in a]); o = X([hang(body, .02 + t * w, y)[1] for t in a]); c = H.cord(q, o, .0068, 'fio_vivo', sides=5, uv=.7, line=.5); out.append(c.rigid('chest'))
    for sg in (1, -1):  # pesos de fuso nas duas pontas
        d = X([0, -1., 0]); j = int(np.argmin(np.linalg.norm(out[1].v - X([sg * .15, .25, -.25]), axis=1))); p = out[1].v[j]
        for z in H.spindle(p + X([0, -.03, .004]), d, .110, .019, 'fio'): z.W = np.tile(out[1].W[j], (len(z.v), 1)); out.append(z)
    b, bp, bo = sash(B, k, Skin.of(overp, *out[2:4]), 'faixa_colhedor', .062, gap=.006, dy=.0); out += b
    k2 = Skin.of(overp, *[p for p in out if p.mat == 'manto_colhedor' and p.v[:, 1].min() > 1.0], out[1])
    return H.group('colhedor', *out) + H.reaper(B, k2, k['solta'], k['fist'], k['elbow'], k['lod'], k['ll'])
