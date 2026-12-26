"""Armaduras do Ossuário: Manto de Cinzas, Colete de Costelas e Faixas de Treino. Cada uma veste o corpo e deixa lugar para as peças da classe."""
import math
import numpy as np
import pintura
from base import BI, BONES
from pecas import *
from segundo import coat, collar, hang, mantle, rigid, sash, skirt, spread

X = np.array
OUTFITS = ('cinzas', 'costelas', 'treino')


def tapered(path, out, radii, mat, flat=.72, sides=6, **kw):
    """Osso curvo: seção achatada que engrossa e afina ao longo do caminho."""
    p = X(path, float); d = unit(np.gradient(p, axis=0)); rings = []
    for q, e, o, r in zip(p, d, unit(X(out, float)), radii): s = unit(np.cross(e, o)); rings.append(ellipse(q, s, unit(np.cross(s, e)), r, r * flat, sides))
    return loft(rings, mat, uv=1.1, line=.7, **kw)


def hung(c, o, W, w=.020, L=.036, drop=.022, down=(0, -1, 0)):
    """Ficha de osso pendurada por um fio, com os pesos do ponto da costura."""
    up = -unit(down); o = X([o[0], 0, o[2]], float); o = unit(o - up * (o @ up)); s = np.cross(up, o); R = np.stack([s, up, o]); k = c + o * .010
    plate = extrude([(-w * .36, 0), (w * .36, 0), (w * .5, -L * .28), (w * .44, -L * .9), (0, -L), (-w * .44, -L * .9), (-w * .5, -L * .28)], .007, .002, 'ficha_osso', uv=1.6, line=.5)
    plate.v = plate.v @ R + k - up * drop; plate = fix(plate); thread = strap(X([k + up * .004, k - up * (drop + .006)]), X([o, o]), .005, .003, 'couro_escuro', line=.2)
    for p in (plate, thread): p.W = np.tile(W, (len(p.v), 1))
    return [plate, thread]


def ashes(B, rng, P, k, H):
    """Manto de Cinzas: manto cinza até a canela, com a barra queimada e fichas de osso penduradas na costura."""
    zc = B.J['chest'][2]; ang = lambda p: math.atan2(p[0], p[2] - zc); shirt = k['shirt']; under = Skin.of(shirt, k['pants']); k['rng'] = rng
    k['legs'] = Skin.of(k['pants'], *[p for p in P if p.mat == 'bota'], H.body_part(B, 'body', 'pele')); k['nc'] = X([0, k['neck'][1] - .05, k['neck'][2] - .012])
    robe = coat(B, k, 'manto_cinza', .029, lambda y: .014 + .050 * smooth(1.32, 1.47, y), 1.70, k['w_y'] - .01, under, target=1150, fold=.0035); rs = Skin.of(robe, k['pants'])
    panels = skirt(B, k, [(114, 180, .78), (176, 269, .84), (271, 364, .84), (360, 426, .78)], 'manto_cinza', body=rs, leg=.96, rag=.085, depth=.015, flare=.30, nv=10, folds=1.6, clear=.066)
    yoke = mantle(B, k, 'manto_cinza', lambda p: 1.345 - .085 * smooth(.3, 1, -math.cos(ang(p))) + .012 * math.sin(ang(p) * 9), arm=.34, off=.045, gap=.020, target=420, under=rs, front=lambda p: 1.0 if p[2] < 0 else abs(p[0]) - .050 * smooth(1.28, 1.44, p[1]))
    out = [robe, yoke, *panels, collar(k, Skin.of(yoke, robe), 'manto_cinza', H=.066, a0=128, a1=412, flare=1.30, tip=.25, front=.55)]
    # A camisa fica só na abertura do peito, e as mangas dela somem dentro do manto.
    shirt.f = [f for f in shirt.f if (lambda c: c[2] > 0 and c[1] > 1.22 and abs(c[0]) < .115)(shirt.v[f].mean(0))]; H.clean(shirt); P[:] = [p for p in P if p is shirt or p.mat != 'camisa']
    # Fichas: na barra da gola, na beira da frente e na barra das costas.
    ys = Skin.of(yoke)
    for i in range(15):
        a = math.radians(24 + i * 312 / 14); o = X([math.sin(a), 0, math.cos(a)]); y = 1.345 - .085 * smooth(.3, 1, -math.cos(a)) + .012 * math.sin(math.atan2(o[0], o[2]) * 9) + .012; q = next((h for h in (ys.ray(X([0, y + d, zc]) + o * .6, -o, .6) for d in (0, .012, .024, .036)) if h is not None), None)
        if q is not None and abs(q[0]) < .195: out += hung(q, o, ys.weights([q])[0], w=.032 + .006 * (i % 3 == 0), L=.056 + .018 * (i % 3 == 0), drop=.014 + .010 * (i % 2))
    nv = 10
    for p, col in ((panels[0], 0), (panels[3], -1)):
        nu = len(p.v) // 2 // nv
        for j in (3, 5, 7): i = j * nu + col % nu; o = X([p.v[i][0] * .5, 0, .2]); out += hung(p.v[i], o, p.W[i], w=.030, L=.052, drop=.012, down=p.v[i + nu] - p.v[i])
    for p in panels[1:3]:
        nu = len(p.v) // 2 // nv
        for c in range(1, nu - 1, 2): i = 6 * nu + c; out += hung(p.v[i], p.v[i] - k['c0'], p.W[i], w=.034, L=.062, drop=.014 + .018 * (c % 4 == 1), down=p.v[i + nu] - p.v[i])
    b, bp, bo = sash(B, k, Skin.of(robe, k['pants'], *panels), 'couro_escuro', .040, gap=.004, thick=.009); i = int(np.argmax(bp[:, 2])); c, o = bp[i] + bo[i] * .012, bo[i]
    clasp = [H.set_weights(tapered(X([c + X([x, .004 * math.cos(x * 60), 0]) for x in np.linspace(-.034, .034, 5)]), np.tile(o, (5, 1)), (.012, .0085, .0075, .0085, .012), 'osso_roupa'), {'hips': .5, 'spine': .5})]
    out += H.group('cinto', *b, *clasp); return out, Skin.of(yoke, robe, k['pants'], *panels), [Skin.of(robe)]


def ribs(B, P, k, vest, H):
    """Colete de Costelas: costelas amarradas sobre o couro e a coluna de um bicho grande descendo pelas costas."""
    trunk = Skin.of(vest); out = []; mid = {}
    def axis(y):
        q = round(y, 3)
        if q not in mid: a, b = trunk.ray(X([0, y, -.6]), X([0, 0, 1.]), 1.2), trunk.ray(X([.07, y, .7]), X([0, 0, -1.]), 1.2); mid[q] = (a[2] + b[2]) / 2 if a is not None and b is not None else 0
        return mid[q]
    for i, stop in enumerate((.34, .30, .32, .44, .72)):
        y0 = 1.415 - .064 * i
        for sg in (1, -1):
            q, last = [], .12
            for a in np.linspace(math.pi * .965, stop, 10):
                o = X([math.sin(a) * sg, 0, math.cos(a)]); f = (math.cos(a) + 1) / 2; y = y0 - .072 * math.sin(min(1, f * 1.25) * math.pi / 2) + .022 * smooth(.78, 1, f); c = X([0, y, axis(y)]); p = trunk.ray(c + o * .4, -o, .4); last = min(np.linalg.norm(p - c), last * 1.3) if p is not None else last; q.append(c + o * (last + .006))
            q = X(q); q[1:-1] = (q[:-2] + q[1:-1] * 2 + q[2:]) / 4; o = unit((q - X([0, 0, axis(y0)])) * [1, 0, 1]); t = np.linspace(0, 1, 10); r = .0215 * (1 - .18 * i / 4) * (.80 + .35 * np.sin(np.clip(t * 1.1, 0, 1) * math.pi)) * np.where(t > .95, .62, 1); out.append(tapered(q, o, r, 'osso_roupa', flat=.80).rigid('chest' if i < 4 else 'spine'))
    bones = Skin.of(vest, *out)
    # Amarras de couro cru que prendem uma costela na outra.
    for x in (.082, -.082):
        for front in (True, False): ys = np.linspace(1.375 if front else 1.430, 1.115, 9); q = X([hang(bones, x * (1.0 if front else .9), y, front=front, gap=.003)[0] for y in ys]); q[1:-1] = (q[:-2] + q[1:-1] * 2 + q[2:]) / 4; o = np.tile(X([0, 0, 1. if front else -1.]), (9, 1)); out.append(strap(q, o, .013, .005, 'tira_crua', line=.4).rigid('chest'))
    # Esterno partido e clavículas.
    top, low = hang(trunk, 0.034, 1.345, gap=.012)[0] * [0, 1, 1], hang(trunk, .02, 1.185, gap=.012)[0] * [0, 1, 1]; t = X([0, .08, .25, .5, .8, 1, 1.12]); out.append(loft([ellipse(top + (low - top) * a, (1, 0, 0), (0, 0, 1), w, .010, 6) for a, w in zip(t, (.018, .031, .020, .024, .021, .012, .004))], 'osso_roupa', uv=1.1, line=.7).rigid('chest'))
    # Coluna: vértebras com espinho, da nuca até uma cauda solta sobre as abas.
    ys = np.linspace(1.462, 1.085, 9); back = X([hang(trunk, 0, y, front=False, gap=.010)[0] for y in ys]); back[1:-1] = (back[:-2] + back[1:-1] * 2 + back[2:]) / 4; end = back[-1]; chain_ = np.concatenate([back, [end + X([0, -.052 * j, -.016 - .030 * math.sin(min(1, j / 4) * 1.57)]) for j in range(1, 7)]]); W = spread(B); n = len(chain_)
    for j, c in enumerate(chain_):
        d = unit(chain_[min(n - 1, j + 1)] - chain_[max(0, j - 1)]); s, u, _ = frame(d, (0, 0, 1)); z = unit(np.cross(d, (1, 0, 0))); z = z if z[2] < 0 else -z; g = 1.0 if j < 9 else 1 - .10 * (j - 8); r = .038 * g; hh = .0235 * g
        body = loft([ellipse(c + d * h, s, u, r * m, r * m * .74, 6) for h, m in ((-hh, 1), (0, .74), (hh, 1))], 'osso_roupa', uv=1.1, line=.7); tip = loft([ellipse(c + z * r * .5, s, d, .010 * g, .013 * g, 4), ellipse(c + z * r * 2.0 + X([0, -.016 * g, 0]), s, d, .003, .004, 4)], 'osso_roupa', uv=1.1, line=.6); wing = tapered(X([c + s * x * r + z * .004 + X([0, -.010 * abs(x), 0]) for x in (-1.9, -.8, .8, 1.9)]), np.tile(z, (4, 1)), (.0055, .0115 * g, .0115 * g, .0055), 'osso_roupa', sides=4)
        for q in (body, tip, wing):
            if j < 7: q.rigid('chest')
            elif j < 9: H.set_weights(q, {'hips': .5, 'spine': .5})
            else: q.W = np.tile(W(c, 0, 0), (len(q.v), 1))
            out.append(q)
    # Escápulas, uma de cada lado, por cima das costelas de cima.
    for sg in (1, -1):
        c, o = hang(bones, .096 * sg, 1.350, front=False, gap=.002); o = unit(o * [.5, .3, 1]); s = unit(np.cross((0, 1, 0), o)); q = extrude([(-.052, .044), (.034, .058), (.046, .030), (.014, -.030), (-.006, -.082), (-.022, -.040)], .014, .005, 'osso_roupa', uv=1.1, line=.7); q.v = q.v * [-sg, 1, 1]; q.v = q.v @ np.stack([s, np.cross(o, s), o]) + c + o * .004; out.append(fix(q).rigid('chest'))
    # A camisa não precisa existir debaixo do couro.
    shirt = k['shirt']; shirt.f = [f for f in shirt.f if not (lambda c, W: W[BI['chest']] + W[BI['spine']] + W[BI['hips']] > .92 and (c[2] < 0 or c[1] < 1.24 or abs(c[0]) > .10) and c[1] < 1.42)(shirt.v[f].mean(0), shirt.W[f].mean(0))]; H.clean(shirt)
    return out


def bare_keep(B, waist, fim):
    """Quanto do corpo aparece com as Faixas de Treino: tudo da cintura para cima, menos o que o pano cobre."""
    J = B.J; ll = np.linalg.norm(J['wrist.l'] - J['lowerarm.l'])
    def wrapped(c, W): s = '.l' if c[0] > 0 else '.r'; return W[BI['lowerarm' + s]] > .97 and .12 < (c - J['lowerarm' + s]) @ unit(J['wrist' + s] - J['lowerarm' + s]) / ll < .82
    ch = lambda W: W[BI['chest']] + W[BI['spine']]
    return lambda c, W: fim(c) and c[1] > waist - .03 and W[BI['hips']] < .9 and not (1.215 < c[1] < 1.345 and ch(W) > .93) and not wrapped(c, W)


def loose_pants(B, k, LEG, H):
    """Calça larga, presa na canela."""
    J = B.J; lx = abs(J['lowerleg.l'][0]); kn, an = J['lowerleg.l'][1], J['foot.l'][1]; hem_ = kn + (an - kn) * .62; w_y = k['w_y']
    def off(p): y = p[1]; side = .42 + .58 * smooth(lx - .07, lx + .03, abs(p[0])); return .015 + .044 * smooth(w_y - .02, .72, y) * smooth(hem_ - .02, hem_ + .16, y) * side + .004
    folds = {s: H.limb_folds(B, s, ('upperleg', 'lowerleg'), [(.2, .3, .8), (.9, .3, 1.2), (1.35, .14, 1.6)], .0085) for s in ('.l', '.r')}
    return shell(B, lambda c, W: c[1] < w_y + .05 and sum(W[BI[b + s]] for s in ('.l', '.r') for b in ('upperleg', 'lowerleg')) + W[BI['hips']] + W[BI['spine']] > .5, off, 'calca_treino', relaxes=10, target=1150,
                 cuts=[((), X([0, w_y + .015, 0]), X([0, 1, 0]))] + [(H.LEG(s), J['lowerleg' + s] + (J['foot' + s] - J['lowerleg' + s]) * .62, X([0, -1, 0])) for s in ('.l', '.r')], disp=lambda p: folds['.l' if p[0] > 0 else '.r'](p))


def chest_wrap(B, H):
    """Faixas em volta do peito, de baixo do braço até a última costela."""
    J = B.J
    return shell(B, lambda c, W: W[BI['head']] < .2 and 1.12 < c[1] < 1.44 and W[BI['chest']] + W[BI['spine']] + W[BI['upperarm.l']] + W[BI['upperarm.r']] > .5, .010, 'atadura', relaxes=8, target=520, thick=.007, drop=lambda p: min(p[1] - 1.182 - .012 * math.sin(p[0] * 9), 1.385 - .018 * abs(p[0]) / .15 - p[1]),
                 cuts=[(H.ARM(s), J['upperarm' + s] + unit(J['lowerarm' + s] - J['upperarm' + s]) * -.012, unit(J['lowerarm' + s] - J['upperarm' + s])) for s in ('.l', '.r')], disp=lambda p: .0022 * math.sin((p[1] + p[2] * .22) * 200))


def training(B, rng, P, k, H):
    """Faixas de Treino: peito e braços enfaixados, calça larga, sandália de palha. Pouca roupa, bem amarrada."""
    J = B.J; full = k['full']; el, lod, ll = k['elbow'], k['lod'], k['ll']; body = H.body_part(B, 'body', 'pele'); out = []; k['rng'] = rng; arms = []; wrap = k['shirt']; ARMS = [BI[b + s] for s in ('.l', '.r') for b in ('upperarm', 'lowerarm', 'wrist', 'hand')]; low = [i for i in ARMS if i not in (BI['upperarm.l'], BI['upperarm.r'])]
    part = lambda ids: Part(body.v, [f for f in body.f if body.W[f].mean(0)[ids].sum() < .3 and body.W[f].mean(0)[[i for i, b in enumerate(BONES) if b.startswith('hand') or b.startswith('dedo')]].sum() < .1], 'x', body.W)  # os raios de fora não podem parar no braço
    trunk, bust = part(ARMS), part(low); base_ = Skin.of(wrap, trunk)
    # Voltas soltas no peito e uma que sobe pelo ombro direito.
    for y, tilt, w in ((1.345, .10, .044), (1.268, -.13, .046), (1.212, .07, .042)): b, bp, bo = H.belt(base_, X([0, y, J['chest'][2]]), unit([tilt, 1, .05]), 24, w, .006, 'atadura', gap=.004); b.W = full.weights(b.v); a_ = [BI['upperarm.l'], BI['upperarm.r']]; b.W[:, BI['chest']] += b.W[:, a_].sum(1); b.W[:, a_] = 0; out.append(b)
    for path in ([(-.105, 1.56, -.01), (-.108, 1.47, .10), (-.06, 1.38, .15), (.01, 1.30, .16), (.08, 1.235, .15)], [(-.105, 1.56, -.01), (-.110, 1.47, -.10), (-.06, 1.37, -.15), (.01, 1.29, -.16), (.08, 1.23, -.15)]): out += H.across(Skin.of(wrap, bust), path, .009, .046, 'atadura', n=17)
    # Antebraços e um pouco acima do cotovelo, com voltas desencontradas.
    for s in el:
        fore = shell(B, lambda c, W: W[BI['upperarm' + s]] + W[BI['lowerarm' + s]] + W[BI['wrist' + s]] > .5, .0065, 'atadura', relaxes=5, target=240, thick=.005, cuts=[(H.ARM(s), el[s] + lod[s] * ll * .93, lod[s]), (H.ARM(s), el[s] - k['upd'][s] * k['ul'] * (.26 if s == '.l' else .44), -k['upd'][s])]); arms.append(fore); fs = Skin.of(fore, body); a, b_, d = frame(lod[s])
        for t, tl in ((.16, .25), (.38, -.22), (.60, .2), (.80, -.15)): c = el[s] + lod[s] * ll * t; pth, o = ring_on(fs, c, unit(lod[s] + a * tl), 12, far=.12); q = strap(pth, o, .030, .005, 'atadura', closed=True, uv=.8, line=.4); q.rigid('lowerarm' + s); arms.append(q)
    e = arms[-1]; tip = pth[int(np.argmin(pth[:, 1]))]  # ponta solta no pulso direito
    q = strap(X([tip, tip + X([-.012, -.05, .004]), tip + X([-.010, -.105, -.010]), tip + X([-.020, -.150, .0])]), np.tile(unit(X([-1., 0, .4])), (4, 1)), X([.026, .024, .024, .016]), .004, 'atadura', line=.4).rigid('lowerarm.r'); out += arms + [q]
    # Pés: pele, sola de palha, tiras e a canela enfaixada.
    feet = H.skin_part(B, lambda c, W: c[1] < .17 and sum(W[BI[b + s]] for s in el for b in ('foot', 'toes', 'lowerleg')) > .5, 900); feet.line = np.full(len(feet.v), .5); out.append(feet); fsk = Skin.of(body)
    for s in el:
        sole = H.boots(B, s, full, top_t=.5, mat='bota', cuff=False, k=.97)[2]; sole.mat = 'palha'; sole.v[:, 1] = sole.v[:, 1] * .80 - .004; out.append(sole); an, to = J['foot' + s], J['toes' + s]; f = unit((to - an) * [1, 0, 1]); r = np.cross((0, 1, 0), f); toe = to + f * .030
        for sg in (1, -1):
            pts = X([toe * [1, 0, 1] + X([0, .03, 0]) + r * .004 * sg, to + X([0, .03, 0]) - f * .02 + r * .026 * sg, an + X([0, -.02, 0]) + f * .035 + r * .045 * sg, an + X([0, -.035, 0]) - f * .025 + r * .050 * sg]); L = np.linspace(0, 3, 8); pts = np.stack([np.interp(L, range(4), pts[:, j]) for j in range(3)], 1); pp, oo = project(fsk, pts, .001); st = strap(pp, oo, .015, .006, 'corda_treino', line=.5); st.W = H.leg_weights(B, st.v, s); out.append(st)
        shin = shell(B, lambda c, W: W[BI['lowerleg' + s]] + W[BI['foot' + s]] > .5, .007, 'atadura', relaxes=5, target=240, thick=.005, cuts=[((), J['foot' + s] + X([0, .012, 0]), X([0, -1., 0])), ((), J['lowerleg' + s] + (an - J['lowerleg' + s]) * .50, X([0, 1., 0]))]); ss = Skin.of(shin, body); out.append(shin)
        for t, tl in ((.68, .16), (.84, -.14)): c = J['lowerleg' + s] + (an - J['lowerleg' + s]) * t; pth, o = ring_on(ss, c, unit(X([tl, 1., .05])), 12, far=.12); q = strap(pth, o, .034, .006, 'atadura', closed=True, uv=.8, line=.4); q.W = H.leg_weights(B, q.v, s); out.append(q)
    # Faixa larga na cintura, com nó nas costas e duas pontas.
    over = Skin.of(wrap, k['pants'], trunk); b, bp, bo = sash(B, k, over, 'faixa_treino', .088, gap=.005, dy=.004, tilt=(.05, 1, 0), thick=.012); w = Skin.of(k['pants'], trunk, *b); belt_ = list(b)
    b2, _, _ = sash(B, k, w, 'faixa_treino', .034, gap=.002, dy=.0, tilt=(-.10, 1, .05), thick=.008); belt_ += b2; i = int(np.argmin(bp[:, 2])); c = bp[i] + bo[i] * .030
    for sg in (1, -1): belt_.append(H.set_weights(tapered(X([c, c + X([.030 * sg, .020, -.010]), c + X([.066 * sg, .012, -.012]), c + X([.052 * sg, -.014, -.008]), c + X([.004 * sg, -.004, 0])]), np.tile(X([0, .2, -1.]), (5, 1)), (.014, .018, .020, .017, .012), 'faixa_treino', flat=.55), {'hips': .5, 'spine': .5}))
    belt_ += [H.set_weights(box(c, np.eye(3), (.040, .042, .034), 'faixa_treino', bevel=.011), {'hips': .5, 'spine': .5})] + skirt(B, k, [(252, 268, .40), (270, 285, .30)], 'faixa_treino', body=w, rag=.012, nu=4, folds=.6, depth=.006, gap=.030, flare=.14)
    for q in belt_: q.e[:] = np.where(q.e < .012, q.e, .2) if q.mat == 'faixa_treino' and len(q.v) < 60 else q.e
    return out + H.group('cinto', *belt_), Skin.of(wrap, k['pants'], bust, *out[:5]), [Skin.of(*arms)]
