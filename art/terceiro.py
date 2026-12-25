"""Estágio III das classes: a silhueta nova de cada caminho, em grupos, sobre a mesma base do estágio II."""
import math
import numpy as np
import pintura
from base import BI
from pecas import *
from segundo import bell, cape, chesty, coat, collar, crystals, cuirass, flask, greave, hang, hood, mantle, open_helm, rigid, rivets, sash, seat, skirt, spread

X = np.array
# O que a roupa nova cobre por inteiro sai do arquivo.
UNUSED = {'mago3': ('colete', 'cinto', 'bracal', 'cano'), 'assassino3': ('bracal',), 'guardiao3': ('cinto', 'bracal'), 'lamina3': ('colete', 'cinto', 'bracal'), 'ceifador3': ('cinto',)}
NO_FLAPS = ('guardiao3', 'ceifador3')  # as abas do colete furariam a saia de lajes e os panos
polar = lambda c, s, u, r, a: c + s * (math.cos(a) * r) + u * (math.sin(a) * r)


def solid(k): o = k['over']; return Part(o.v, o.t.tolist(), 'x', o.W)
def mirrored(q): return Part(q.v * [-1, 1, 1], [f[::-1] for f in q.f], q.mat, a=q.a, b=q.b, e=q.e, uv=q.uv, line=q.line, flat=q.flat)


def spike(c, d, L, r, mat, bend=(0, 0, 0), n=5, seg=3, uv=1.0):
    """Ponta curva: espinho, garra ou labareda. `a` vai de 0, na base, a 1, na ponta."""
    d = unit(d); s, u, _ = frame(d, (0, 1, .1)); t = np.linspace(0, 1, seg + 1)
    q = loft([ellipse(X(c) + d * L * x + X(bend) * L * x * x, s, u, r * max(.05, 1 - x ** 1.25), r * max(.05, 1 - x ** 1.25), n) for x in t], mat, uv=uv, line=.5); q.flat = True; return q


def blade(c, along, face, L, w, mat, thick=.010, waist=.3):
    """Lâmina ou placa comprida em losango, com a ponta em `along`."""
    y = unit(along); z = unit(X(face, float) - y * (X(face, float) @ y)); x = np.cross(y, z)
    q = extrude([(-w * .28, 0), (w * .28, 0), (w * .5, L * waist), (w * .34, L * .72), (0, L), (-w * .34, L * .72), (-w * .5, L * waist)], thick, thick * .4, mat, uv=1.1, line=.7); q.a = np.clip(q.v[:, 1] / L, 0, 1)
    q.v = q.v @ np.stack([x, y, z]) + X(c); return fix(q)


def sway(B, parts):
    """O mesmo balanço de uma capa, para peças que não são de pano."""
    W = spread(B)
    for p in parts: p.W = X([W(v, 0, 0) for v in p.v])
    return parts


def ring(c, s, u, r, a0, a1, out, w, t, mat, n=24):
    a = np.radians(np.linspace(a0, a1, n)); q = X([polar(X(c), s, u, r, x) for x in a]); return strap(q, np.tile(X(out, float), (n, 1)), w, t, mat, uv=1.0, line=.7)


# --- Mago ---
def mage(B, rng, k, H):
    k['rng'] = rng; zc = B.J['chest'][2]; ang = lambda p: math.atan2(p[0], p[2] - zc); el = k['elbow']; under = Skin.of(k['shirt'], k['pants'])
    # Arquimago do Sol Morto: manto preto aberto na frente, chapéu largo partido e um eclipse nas costas.
    robe = coat(B, k, 'manto_sol', .030, lambda y: .018 + .055 * smooth(1.30, 1.47, y), 1.72, k['w_y'] - .01, under, target=1150, fold=.003); rs = Skin.of(robe, k['pants'])
    panels = skirt(B, k, [(118, 180, .86), (176, 269, .92), (271, 364, .92), (360, 422, .86)], 'manto_sol', body=rs, leg=.96, rag=.045, depth=.012, flare=.32, nv=10, folds=1.6, clear=.070); out = [robe, *panels] + [bell(k, s, 'manto_sol', 1.35) for s in el]
    yoke = mantle(B, k, 'manto_sol', lambda p: 1.33 - .11 * smooth(.55, 1, abs(math.cos(ang(p)))) + .05 * smooth(.6, 1, abs(math.sin(ang(p)))), arm=.40, off=.058, gap=.026, target=380, under=rs); ys = Skin.of(yoke, robe); out.append(yoke)
    out.append(collar(k, ys, 'manto_sol', H=.085, a0=132, a1=408, flare=1.50, tip=.30, front=.6))
    b, bp, bo = sash(B, k, Skin.of(robe, k['pants'], *panels), 'faixa_sol', .075, gap=.005, thick=.012); out += b; i = int(np.argmax(bp[:, 2])); out += [H.set_weights(q, {'hips': .5, 'spine': .5}) for q in gem(bp[i] + bo[i] * .014, bo[i], (0, 1, 0), .026, 'ouro_velho')]
    out += skirt(B, k, [(74, 106, .66)], 'faixa_sol', body=rs, leg=.5, rag=.03, nu=5, folds=.5, depth=.005, gap=.034, flare=.24)
    c, n = hang(ys, 0, 1.285, front=False); n = X([0, .06, -1.]); n = unit(n); s, u, _ = frame(n); c = c + n * .030; rr = [ellipse(c + n * z, s, u, r, r, 28) for r, z in ((.02, -.012), (.150, -.012), (.158, -.004), (.158, .004), (.146, .010), (.120, .013), (.03, .015))]
    disc = loft(rr, 'disco_sol', uv=1.3); disc.a = np.linalg.norm(disc.v - c, axis=1) / .158; sun = [disc]
    for j in range(18):  # labaredas de tamanhos diferentes, com uma falha onde o sol quebrou
        a = math.radians(j * 20 + 8)
        if j in (2, 3): continue
        d = polar(X([0, 0, 0.]), s, u, 1, a); sun.append(spike(c + d * .150, d, (.085, .050, .066)[j % 3], .015, 'raio_sol', bend=polar(X([0, 0, 0.]), s, u, .35, a + 1.57), n=4))
    out += rigid(sun); P = H.group('solmorto', *out) + H.group('chapeu', *hat(B))
    # Soberano do Inverno: coroa baixa de gelo e uma capa rígida, em placas abertas como leque.
    robe = coat(B, k, 'manto_inverno', .030, lambda y: .012 + .045 * smooth(1.34, 1.47, y), 1.72, k['w_y'] - .01, under, target=1000, fold=.003); rs = Skin.of(robe, k['pants'])
    panels = skirt(B, k, [(112, 180, .84), (176, 269, .84), (271, 364, .84), (360, 428, .84)], 'manto_inverno', body=rs, leg=.96, rag=.006, depth=.010, flare=.24, nv=9, folds=1.4, clear=.066); out = [robe, *panels] + [bell(k, s, 'manto_inverno', .8) for s in el]
    yoke = mantle(B, k, 'ombro_crio', lambda p: 1.37 - .12 * smooth(.5, 1, abs(math.cos(ang(p)))) * (p[2] > zc), arm=.30, off=.052, gap=.020, target=320, under=rs); ys = Skin.of(yoke, robe); out.append(yoke)
    plates = []
    for j, t in enumerate(np.linspace(-1, 1, 7)):
        a = math.radians(27 * t); q, _ = hang(ys, .125 * t, 1.42 - .03 * t * t, front=False); q = q + X([0, 0, -.030 - .010 * (j % 2)]); plates.append(blade(q, (math.sin(a), -math.cos(a), -.29 - .05 * (1 - t * t)), (.35 * t, 0, -1), 1.02 - .26 * abs(t), .150, 'gelo_placa', thick=.013, waist=.62))
    out += sway(B, plates)
    for t in np.linspace(-1, 1, 5): q, _ = hang(ys, .120 * t, 1.455 - .01 * t * t, front=False); out += rigid(crystals(q + X([0, -.02, -.006]), X([.95 * t, 1, -.42]), ((0, 0, .235 - .045 * abs(t), .024),)))
    for sg in (1, -1): c = B.J['upperarm.l'] * [sg, 1, 1] + X([-.015 * sg, .5, 0]); q = ys.ray(c, X([0, -1., 0])); q = c - X([0, .42, 0]) if q is None else q; out += rigid(crystals(q - X([0, .014, 0]), X([.75 * sg, 1, -.15]), ((0, 0, .165, .026), (.032, .012, .110, .020), (-.030, .014, .100, .018))))
    g, n = hang(ys, 0, 1.375); out += rigid(gem(g + n * .012, n, (0, 1, 0), .034, 'prata'))
    b, bp, bo = sash(B, k, Skin.of(robe, k['pants'], *panels), 'prata', .050, gap=.005, thick=.012); out += b; i = int(np.argmax(bp[:, 2])); out += [H.set_weights(q, {'hips': .5, 'spine': .5}) for q in crystals(bp[i] + bo[i] * .006, (0, -1, .10), ((0, 0, .190, .020), (.034, 0, .130, .015), (-.034, 0, .130, .015)))]
    F = pintura.FACE; h = F['h'] / .235 * 1.12; C = X([0, F['eye'][1] + .062 * h, F['eye'][2] - .062 * h]); n = 30; e = ellipse(C, (1, 0, 0), (0, .10, 1), .108 * h, .124 * h, n, 2.2); o = unit(e - e.mean(0)); out.append(strap(e, o, .020 * h, .010, 'prata', closed=True, uv=1.1, line=.6).rigid('head'))
    for j in range(0, n, 3): f = o[j][2]; L = .050 + .030 * smooth(.2, 1, f) + .010 * (j % 2); out += [q.rigid('head') for q in crystals(e[j] + o[j] * .004, X([0, 1, 0]) + o[j] * .28, ((0, 0, L, .0125),))]
    return P + H.group('inverno', *out)


def hat(B):
    """Chapéu de aba larga: a aba tem um rasgo e a copa cai para trás."""
    F = pintura.FACE; h = F['h'] / .235 * 1.12; C = X([0, F['eye'][1], F['eye'][2] - .066 * h]); n = 36; t = np.linspace(0, 2 * np.pi, n, endpoint=False); rr = []
    rows = ((.034, .097, .111, 0), (.040, .150, .160, 0), (.030, .262, .262, 0), (.036, .266, .266, 0), (.052, .160, .170, 0), (.050, .104, .119, 0), (.100, .095, .108, -.006), (.155, .076, .084, -.026), (.205, .052, .056, -.058), (.240, .030, .032, -.098), (.250, .008, .008, -.140))
    for j, (y, rx, rz, dz) in enumerate(rows):
        q = ellipse(C + X([0, y * h, dz * h]), (1, 0, 0), (0, 0, 1), rx * h, rz * h, n); w = smooth(.12, .26, rx) if j < 5 else 0.0; tear = np.exp(-((np.angle(np.exp(1j * (t - .98))) / .13) ** 2)) * w
        q[:, [0, 2]] -= (q - C)[:, [0, 2]] * (tear * .46)[:, None]; q[:, 1] += (np.cos(2 * t) * .020 - .018 * np.sin(t) + .008 * np.sin(5 * t + 1)) * w * h; rr.append(q)
    q = loft(rr, 'chapeu_sol', caps=(False, True), uv=1.1); q.e = np.repeat([.12, .11, .0, .0, .11, .13, .2, .3, .4, .5, .6], n); out = [q]
    e = ellipse(C + X([0, .070 * h, -.002 * h]), (1, 0, 0), (0, 0, 1), .102 * h, .116 * h, 24); o = unit(e - e.mean(0)); out.append(strap(e, o, .030 * h, .007, 'faixa_sol', closed=True, uv=1.0, line=.6)); out += gem(C + X([0, .070 * h, .124 * h]), (0, .1, 1), (0, 1, 0), .022, 'ouro_velho'); return [p.rigid('head') for p in out]


# --- Assassino ---
def assassin(B, rng, k, H):
    k['rng'] = rng; over = k['over']; el, lod, ll = k['elbow'], k['lod'], k['ll']; F = pintura.FACE; h = F['h'] / .235; J = B.J; overp = solid(k)
    # Senhor da Penumbra: três capas que se desfazem na barra, gola alta e meio rosto coberto.
    out = []; c = coat(B, k, 'casaco_penumbra', .031, lambda y: .010 + .050 * smooth(1.32, 1.46, y), 1.66, k['w_y'] - .01, Skin.of(k['shirt'], k['pants']), target=1000); cs = Skin.of(c, k['pants'])
    front = skirt(B, k, [(112, 172, .58), (368, 428, .58)], 'capa_penumbra', body=cs, leg=.30, rag=.10, nu=9, flare=.34, folds=1); out += [c, *front]
    teeth = lambda f, p: (lambda u: (.05 + .22 * abs(math.sin(u * f + p)) ** 3) * (.7 + .3 * math.sin(u * 5 + p)))
    for x0, w, L, gap, p in ((.120, .085, .78, .012, 0), (-.120, .085, .78, .012, 2), (0, .115, .92, .034, 1)): out.append(cape(B, cs, rng, 'capa_penumbra', w, 1.455 if x0 == 0 else 1.435, L, flare=.75 if x0 == 0 else 1.0, nu=17, nv=10, gap=gap, depth=.016, folds=1.6, dip=.02, cut=teeth(13, p), drift=.10, x0=x0))
    yoke = mantle(B, k, 'casaco_penumbra', lambda p: 1.36 - .05 * (p[2] > 0), arm=.34, off=.056, gap=.030, target=300, under=cs); ys = Skin.of(yoke, c); out += [yoke, collar(k, ys, 'casaco_penumbra', H=.120, a0=126, a1=414, flare=1.62, tip=.35, front=.62, n=25)]
    for s, n in (('.l', 3), ('.r', 3)):
        out += H.pauldron(B, s, n, .120, 'couro_sombra', 'ferro_sombra', wide=1.2, inset=.020); sg = 1 if s == '.l' else -1; q = J['upperarm' + s] + X([.045 * sg, .100, -.010]); z = spike(q, (sg * .9, 1, -.35), .150, .022, 'ferro_sombra', bend=(-.25 * sg, .35, 0)); out.append(H.set_weights(z, {'chest': .45, 'upperarm' + s: .55}))
    b, bp, bo = sash(B, k, Skin.of(c, k['pants'], *front), 'couro_sombra', .056, gap=.005, buckle='ferro_sombra'); out += b
    for s in el: out.append(H.bracer(B, k['full'], s, el, lod, ll, 'couro_sombra', .026, .30, .92))
    out += H.glove(B, '.r', '.R', k['solta'], k['solta'], lod, 'luva_sombra', 'ferro_sombra', full=True) + H.glove(B, '.l', '.L', k['fist'], k['solta'], lod, 'luva_sombra', 'ferro_sombra', full=True)
    mask = shell(B, lambda c_, W: W[BI['head']] > .5 and c_[2] > F['eye'][2] - .060 * h and F['chin'] - .02 < c_[1] < F['eye'][1] + .075 * h and c_[0] > -.02, .0085, 'meia_mascara', relaxes=8, target=420, thick=.005, drop=lambda p: min(p[0] + .004 + .012 * math.sin((p[1] - F['eye'][1]) * 60), p[1] - F['chin'] + .004, F['eye'][1] + .058 * h - p[1], p[2] - F['eye'][2] + .048 * h), uv=1.6)
    backs = [p for p in out if p.mat == 'capa_penumbra']; sheaths = [p for p in H.assassin(B, rng, Skin.of(overp, *backs), k['full'], k['c0']) if p.grupo == 'bainhas']
    P = H.group('penumbra', *out) + H.group('meiorosto', mask.rigid('head'))
    # Rei das Mil Toxinas: coroa de espinhos secos, ombreira de casca, garras e uma coluna de espinhos verdes.
    out = [mantle(B, k, 'pano_toxina', lambda p: 1.33 + .05 * math.sin(math.atan2(p[0], p[2]) * 7), arm=.50, off=.050, gap=.030, target=420, front=lambda p: 1.0 if p[2] < 0 else abs(p[0]) - .07)]; ms = Skin.of(out[0], overp)
    tails = skirt(B, k, [(150, 208, .60), (204, 268, .86), (272, 336, .86), (332, 390, .60)], 'pano_toxina', leg=.55, clear=.040, rag=.10, nu=9, flare=.40, folds=1.2, depth=.018); out += tails + [collar(k, ms, 'pano_toxina', H=.085, a0=150, a1=390, flare=1.60, tip=.20, front=.4)]
    for i, (y, w) in enumerate(((1.345, .128), (1.275, .136), (1.205, .130), (1.140, .124))):  # lascas de casca no peito
        a = np.linspace(-1, 1, 9); q = X([hang(over, x * w, y - .030 * (1 - abs(x)), gap=.004)[0] for x in a]); o = X([hang(over, x * w, y)[1] for x in a]); st = strap(q, o, .074, .012, 'casca', uv=1.0, line=.8); st.W = k['full'].weights(st.v); out.append(chesty(st))
    out += H.pauldron(B, '.r', 4, .150, 'casca', 'casca', wide=1.5, inset=.034) + H.pauldron(B, '.l', 2, .110, 'casca', 'casca', wide=1.2, inset=.020)
    for s, rows in (('.r', ((.02, .150, -.02, .150), (.075, .120, -.03, .125), (.01, .135, .06, .110), (.12, .070, -.02, .095))), ('.l', ((.03, .108, -.02, .090), (.07, .080, -.02, .075)))):
        sg = 1 if s == '.l' else -1
        for dx, dy, dz, L in rows: out.append(H.set_weights(spike(J['upperarm' + s] + X([dx * sg, dy - .012, dz]), (sg * (.5 + dx * 5), 1, dz * 3), L, .020, 'espinho', bend=(-.35 * sg, .25, -.15)), {'chest': .45, 'upperarm' + s: .55}))
    bs = Skin.of(*out[:1], overp, *tails)
    for i, y in enumerate(np.linspace(1.44, .98, 8)):
        c, _ = hang(bs, 0, y, front=False); z = spike(c + X([0, 0, .014]), (.10 * (-1) ** i, .55, -1), .165 - .012 * i, .023 - .001 * i, 'espinho_verde', bend=(0, .55, 0), n=6, seg=4); out.append(z.rigid('chest') if y > 1.2 else H.set_weights(z, {'spine': .5, 'hips' if y < 1.1 else 'chest': .5}))
    b, bp, bo = sash(B, k, Skin.of(overp, *tails), 'couro_veneno', .046, gap=.004, dy=-.006, buckle='latao'); out += b
    for a, L, r in ((36, .090, .021), (54, .110, .025), (72, .080, .019), (128, .100, .023), (146, .085, .020)):
        i = int(np.argmin(np.abs((np.degrees(np.arctan2(bo[:, 2], bo[:, 0])) - a + 180) % 360 - 180))); out += rigid(flask(bp[i] + bo[i] * (r + .016) + X([0, -.105, 0]), (0, 1, 0), L, r, 'vidro_verde', bo[i]), 'hips')
    for s, S, v in (('.r', '.R', k['solta']), ('.l', '.L', k['fist'])):
        out += H.glove(B, s, S, v, k['solta'], lod, 'casca', 'casca', full=True); out.append(H.bracer(B, k['full'], s, el, lod, ll, 'casca', .022, .30, .90)); sg = 1 if s == '.l' else -1
        for t, L in ((.40, .095), (.58, .080), (.76, .065)): p = el[s] + lod[s] * ll * t + X([.036 * sg, .010, -.026]); out.append(spike(p, X([.9 * sg, .2, -.6]) - lod[s] * .7, L, .014, 'espinho').rigid('lowerarm' + s))
        B.v = v; kn = [B.head_of(f'finger{i}-1' + S) for i in (2, 3, 4, 5)]; w0 = J['wrist' + s]; pal = np.mean(kn, 0); f = unit(pal - w0); o = unit(np.cross(kn[-1] - kn[0], f)); o = o if o[0] * sg > 0 else -o
        for q in kn: out.append(spike(q + o * .006, f + o * .8, .075, .0095, 'espinho', bend=tuple(-o * .5), n=4, seg=2).rigid('hand' + s))
        B.v = k['solta']
    C = X([0, F['eye'][1] + .058 * h, F['eye'][2] - .066 * h]); n = 26; hh = h * 1.14
    for j, tilt in enumerate(((.10, .10), (-.08, .16))):  # dois ramos trançados
        e = ellipse(C, (1, tilt[0], 0), (0, tilt[1] * .5, 1), .107 * hh, .124 * hh, n, 2.2); e[:, 1] += np.sin(np.arange(n) * 2 * np.pi / n * 5 + j * 3) * .006; o = unit(e - e.mean(0)); out.append(H.cord(e, o, .0085, 'espinho', closed=True, sides=5, uv=1.0, line=.5).rigid('head'))
        for i in range(j, n, 2): out.append(spike(e[i], o[i] * (.55 + .3 * (i % 3)) + X([0, 1.0, 0]), .050 + .050 * smooth(-.2, 1, o[i][2]) * (i % 4 < 2) + .012 * (i % 3), .0085, 'espinho', bend=tuple(o[i] * -.25), n=4, seg=2).rigid('head'))
    return P + H.group('bainhas', *sheaths) + H.group('toxinas', *out)


# --- Guardião ---
def guardian(B, rng, k, H):
    k['rng'] = rng; el, lod, ll = k['elbow'], k['lod'], k['ll']; J = B.J; overp = solid(k)
    # Muralha Viva: blocos de pedra cintados de ferro, com ameias nos ombros e nas costas.
    cu = cuirass(B, k, 'pedra_viva', off=.052, low=1.105, gap=.024); cs = Skin.of(cu, overp); out = [cu]
    for y, w in ((1.335, .125), (1.150, .118)):
        for f in (True, False): a = np.linspace(-1, 1, 9); q = [hang(cs, x * w, y, front=f, gap=.001) for x in a]; st = strap(X([p for p, _ in q]), X([n for _, n in q]), .034, .010, 'ferro_escuro', uv=1.0, line=.7).rigid('chest'); out += [st] + rigid(rivets(st, 'ambar', 2, r=.0085))
    def wall(c, R, w, hh, d, teeth, W):
        """Trecho de muro: bloco, faixa de ferro e dentes em cima."""
        c = X(c, float); R = np.stack(R); q = [box(c, R, (w, hh, d), 'pedra_viva', bevel=.011, uv=1.0), box(c + R[1] * (hh * .5 - .010), R, (w + .012, .026, d + .012), 'ferro_escuro', bevel=.004, uv=.8)]; tw = w / (teeth * 2 - 1)
        for i in range(teeth): q.append(box(c + R[0] * (-w / 2 + tw * (i * 2 + .5)) + R[1] * (hh * .5 + .026), R, (tw, .056, d), 'pedra_viva', bevel=.007, uv=1.0))
        return [H.set_weights(p, W) for p in q]
    for s in el:
        sg = 1 if s == '.l' else -1; up = unit(X([-.34 * sg, 1, 0])); x = unit(X([1, .34 * sg, 0])); W = {'upperarm' + s: .5, 'chest': .5}; c = J['upperarm' + s] + X([.030 * sg, .062, -.004])
        out += wall(c, (X([0, 0, 1.]), up, -x), .215, .100, .150, 3, W); out.append(H.set_weights(box(c + x * sg * .046 - up * .088, (X([0, 0, 1.]), up, -x), (.180, .085, .085), 'pedra_viva', bevel=.012), W))
        out += [H.bracer(B, k['full'], s, el, lod, ll, 'ferro_muralha', .030, .16, .94)] + greave(B, s, 'pedra_viva')
        q = el[s] + lod[s] * ll * .55; out.append(H.bracer(B, k['full'], s, el, lod, ll, 'pedra_viva', .040, .34, .70))
    c, _ = hang(cs, 0, 1.335, front=False); out += wall(c + X([0, .010, -.030]), (X([1., 0, 0]), X([0, 1., 0]), X([0, 0, 1.])), .330, .250, .066, 4, {'chest': 1}); c, _ = hang(cs, 0, 1.160, front=False); out.append(box(c + X([0, .005, -.018]), np.eye(3), (.240, .100, .050), 'pedra_viva', bevel=.010).rigid('chest'))
    for a0 in (-8, 26, 112, 146, 180, 214, 248, 282, 316):  # saia de lajes
        L = .30 if a0 in (26, 112) else .34; t = skirt(B, k, [(a0, a0 + 31, L)], 'pedra_viva', rag=0, nu=4, nv=4, folds=0, depth=0, gap=.026, flare=.42, thick=.020, stiff=.5)[0]; out.append(t); c = t.v[2 * 4 + 1:2 * 4 + 3].mean(0); o = unit((c - k['c0']) * [1, 0, 1]); d = dome(c, o, .013, .010, 'ambar'); d.W = np.tile(t.W[9], (len(d.v), 1)); out.append(d)
    out += skirt(B, k, [(60, 110, .42)], 'pano_muralha', leg=.30, rag=.04, flare=.26, gap=.020, nu=7, folds=1)
    b, bp, bo = sash(B, k, Skin.of(overp, *[p for p in out if p.mat == 'pedra_viva' and p.W is not None and p.v[:, 1].max() < 1.12 and p.v[:, 1].min() > .7]), 'ferro_escuro', .070, gap=.004, dy=.004, buckle='ambar', thick=.013); out += b
    F = pintura.FACE; h = F['h'] / .235 * 1.12; helm = open_helm(B, 'ferro_muralha', 'ambar'); C = X([0, F['eye'][1] + .066 * h, F['eye'][2] - .064 * h]); e = ellipse(C, (1, 0, 0), (0, 0, 1), .106 * h, .122 * h, 8, 2.3, .3927)
    for q in e: o = unit((q - C) * [1, 0, 1]); helm.append(box(q + X([0, .012, 0]), (np.cross((0, 1, 0), o), X([0, 1., 0]), o), (.042, .058, .020), 'pedra_viva', bevel=.005).rigid('head'))
    P = H.group('muralha', *out) + H.group('elmo', *helm)
    # Juiz sem Deus: elmo sem rosto, capa branca queimada, balança partida e um halo quebrado.
    cu = cuirass(B, k, 'placa_branca', off=.042, low=1.115, dip=.02); cs = Skin.of(cu, overp); out = [cu]
    for s in el: out += H.pauldron(B, s, 4, .148, 'placa_branca', 'ouro_velho', wide=1.5, inset=.038) + [H.bracer(B, k['full'], s, el, lod, ll, 'placa_branca', .024, .20, .92)] + greave(B, s, 'placa_branca')
    out.append(collar(k, cs, 'placa_branca', H=.070, a0=100, a1=440, flare=1.50, front=.30, n=25, base=1.28, seat=False))
    out += skirt(B, k, [(58, 122, .74)], 'pano_juiz', leg=.30, rag=.05, flare=.28, gap=.036, clear=.040, nu=9, folds=1.4, thick=.008) + [cape(B, cs, rng, 'pano_juiz', .185, 1.45, 1.04, flare=.42, nu=23, nv=12, gap=.016, depth=.020, folds=3.2, rag=.07, dip=.05, drift=.10)]
    for a0, a1 in ((-20, 40), (140, 200)): out += skirt(B, k, [(a0, a1, .34)], 'placa_branca', rag=0, nu=5, nv=4, folds=0, depth=0, gap=.024, flare=.40, thick=.012, stiff=.5)
    b, bp, bo = sash(B, k, Skin.of(overp, *out[-4:-3], *out[-2:]), 'couro', .054, gap=.004, dy=.0, buckle='ouro_velho'); out += b
    c, n = hang(cs, 0, 1.375, gap=.014); n = unit(n * [0, .4, 1]); s, u, _ = frame(n); bar_ = lambda p, q, w, t=.012: strap(X([p, (X(p) + X(q)) / 2, q]), np.tile(n, (3, 1)), w, t, 'ouro_velho', uv=1.0, line=.6)
    L, R = c + s * .092 - u * .030, c - s * .092 + u * .022; sc = [bar_(c + u * .040, c - u * .150, .017), bar_(L, R, .015, .016), dome(c + n * .012, n, .016, .012, 'ouro_velho', seg=8)]  # o travessão pende para o prato que sobrou
    lo = hang(cs, L[0], L[1] - .110, gap=.030)[0]
    for dx in (-.030, .030): sc.append(chain([L + n * .006, lo + s * dx], 'ouro_velho', R=.0070, r=.0026, long=.005, seg=6))
    sc.append(loft([ellipse(lo + X([0, y, 0]), (1, 0, 0), (0, 0, 1), r, r * .62, 12) for y, r in ((.004, .036), (.0, .042), (-.012, .036), (-.022, .016))], 'ouro_velho', uv=1.0)); sc.append(chain([R + n * .006, R - u * .040 + n * .004], 'ouro_velho', R=.0070, r=.0026, long=.005, seg=6)); out += rigid(sc)
    F = pintura.FACE; hc = X([0, F['eye'][1] + .015, J['head'][2] - .165]); s, u, _ = frame((0, 0, -1))
    for a0, a1, sh in ((-62, 170, (0, 0, 0)), (186, 262, (.012, -.016, -.006))): q = ring(hc + X(sh), s, u, .205, a0, a1, (0, 0, -1), .026, .012, 'halo', n=max(8, int((a1 - a0) / 9))); q.v[:, 2] -= 0; out.append(q.rigid('chest'))
    for j in range(12):
        a = math.radians(j * 30 + 15)
        if -62 < j * 30 + 15 < 172 or 186 < j * 30 + 15 < 262: d = polar(X([0, 0, 0.]), s, u, 1, a); out.append(blade(hc + d * .214 + X([0, 0, -.006]), d, (0, 0, -1), .080 if j % 3 else .125, .026, 'halo', thick=.008).rigid('chest'))
    out.append(bar_(hc + X([0, -.19, .0]), hang(cs, 0, 1.40, front=False)[0], .020, .012).rigid('chest'))
    return P + H.group('juiz', *out) + H.group('semrosto', *faceless(B), H.face_cloth(B, 'couro_escuro'))


def faceless(B):
    """Elmo liso, sem olhos nem boca: só uma aresta no meio e um friso de ouro."""
    from ossos import ball, bar, carve, join
    F = pintura.FACE; h = F['h'] / .235 * 1.03; C = X([0, F['eye'][1], F['eye'][2]]); nk = (B.J['head'] - C) / h
    def f(p):
        d = ball(p, (0, .036, -.062), (.103, .116, .124)); d = join(d, ball(p, (0, -.040, -.018), (.080, .100, .082)), .05); d = join(d, bar(p, (0, -.03, -.070), nk + X([0, .015, -.005]), .084, .086), .04)
        d = join(d, bar(p, (0, .100, .020), (0, -.115, .044), .012, .006), .030); return np.maximum(d, nk[1] - .012 - p[..., 1])
    q = carve(f, (-.14, nk[1] - .05, -.23), (.14, .19, .13), .0075, 1100, 'elmo_juiz', uv=1.4); q.v = q.v * h + C; out = [q]; sk = Skin.of(q)
    ctr = C + X([0, .03 * h, -.062 * h]); a = np.radians(np.linspace(-8, 172, 15)); cr = [sk.ray(ctr + X([0, math.sin(x), math.cos(x)]) * .4, -X([0, math.sin(x), math.cos(x)]), .5) for x in a]; cr = X([c for c in cr if c is not None]); out.append(strap(cr, unit(cr - ctr), .016 * h, .007, 'ouro_velho', uv=1.0, line=.6))
    e, o = ring_on(sk, C + X([0, .048 * h, -.062 * h]), unit([0, 1, -.12]), 26, far=.3, gap=-.001); out.append(strap(e, o, .018 * h, .007, 'ouro_velho', closed=True, uv=1.0, line=.6)); return [p.rigid('head') for p in out]


# --- Lâmina Arcana ---
def arcane(B, rng, k, H):
    """Lâmina do Firmamento: casaco azul-noite com constelações, ombreira de cristal e oito lâminas em arco nas costas."""
    k['rng'] = rng; el, lod, ll = k['elbow'], k['lod'], k['ll']; J = B.J
    c = coat(B, k, 'casaco_ceu', .027, lambda y: .014 + .046 * smooth(1.26, 1.45, y) + .03 * (1 - smooth(1.02, 1.12, y)), 1.68, k['w_y'] - .01, Skin.of(k['shirt'], k['pants']), target=1250); cs = Skin.of(c, k['pants'], k['shirt']); k['over'] = cs
    panels = skirt(B, k, [(124, 186, .74), (184, 266, .94), (274, 356, .94), (354, 416, .74)], 'casaco_ceu', body=cs, leg=.40, rag=.010, flare=.46, depth=.016, nv=10, gap=.008); out = [c, *panels, collar(k, Skin.of(c), 'casaco_ceu', H=.110, a0=124, a1=416, flare=1.56, tip=.34, front=.55)]
    for sg in (1, -1):  # chapas de prata no peito, em asa
        for poly, x, y in (([(-.040, .055), (.050, .078), (.044, .010), (.018, -.046), (-.030, -.070), (-.046, -.02)], .082, 1.365), ([(-.034, .026), (.040, .034), (.022, -.040), (-.030, -.062)], .074, 1.232)): q = seat(H.curved(poly, .009, .13, 'prata_fina'), cs, x, y, True); out.append(q if sg > 0 else mirrored(q).rigid('chest'))
    g, n = hang(cs, 0, 1.425); out += rigid(gem(g + n * .016, n, (0, 1, 0), .028, 'prata'))
    out += H.pauldron(B, '.l', 3, .128, 'cristal_ceu', 'prata', wide=1.3, inset=.026) + H.pauldron(B, '.r', 2, .108, 'prata_fina', 'prata', wide=1.1, inset=.024)
    for dx, dy, dz, L, r in ((.010, .110, -.010, .200, .028), (.055, .095, -.035, .150, .023), (.020, .100, .045, .130, .022), (.090, .062, .005, .115, .020)): out += [H.set_weights(q, {'chest': .45, 'upperarm.l': .55}) for q in crystals(J['upperarm.l'] + X([dx, dy - .055, dz]), (.55 + dx * 6, 1, dz * 5), ((0, 0, L, r),), 'cristal_ceu')]
    b, bp, bo = sash(B, k, Skin.of(c, k['pants'], *panels), 'couro_runa', .052, gap=.005, buckle='prata'); out += b
    out.append(H.bracer(B, k['full'], '.l', el, lod, ll, 'prata_fina', .028, .30, .92))
    m, _ = hang(cs, 0, 1.335, front=False); m = m + X([0, 0, -.034]); s, u, _ = frame((0, 0, -1)); hub = [strap(ellipse(m, s, u, .050, .050, 14), np.tile(X([0, 0, -1.]), (14, 1)), .016, .012, 'prata', closed=True, uv=1.0, line=.6)] + gem(m + X([0, 0, -.004]), (0, 0, -1), (0, 1, 0), .022, 'prata')
    for i, a in enumerate(np.linspace(-6, 186, 8)): x = math.radians(a); d = polar(X([0, 0, 0.]), s, u, 1, x); f = abs(a - 90) / 96; hub.append(blade(m + d * .095 + X([0, 0, -.012 - .006 * (i % 2)]), d + X([0, 0, -.16]), (0, 0, -1), .330 - .060 * f, .050, 'lamina_ceu', thick=.011, waist=.30))
    out += rigid(hub); return H.group('firmamento', *out) + H.arcane(B, [k['full'], Skin.of(k['shirt']), Skin.of(c)], el, k['upd'], lod, ll, k['ul'])


# --- Ceifador de Fios ---
def reaper(B, rng, k, H):
    """Fim da Linha: capuz fundo, gola de fusos em pé e um manto comprido que termina em fios soltos."""
    k['rng'] = rng; over = k['over']; zc = B.J['chest'][2]; overp = solid(k); nc = k['nc']; ang = lambda p: math.atan2(p[0], p[2] - zc)
    m = mantle(B, k, 'manto_fim', lambda p: 1.17 + .10 * smooth(.2, 1.0, abs(math.sin(ang(p)))) + .06 * (p[2] < 0), arm=.74, off=.060, gap=.048, target=620); body = Skin.of(m, overp)
    front = skirt(B, k, [(16, 82, .74), (98, 164, .74)], 'manto_fim', leg=.94, rag=.05, flare=.32, nv=9, clear=.062); back = cape(B, body, rng, 'manto_fim', .185, 1.43, .88, flare=.62, nu=23, nv=12, gap=.012, depth=.018, folds=3.4, rag=.06, dip=.05, drift=.09); out = [m, *front, back]
    def fringe(p, nu, nv, step, L):  # cada fio continua a barra e balança com ela; nenhum chega ao chão
        for i in range(1, nu - 1, step):
            j = (nv - 1) * nu + i; q = p.v[j]; l = min(L * (.55 + .45 * abs(math.sin(i * 2.3))), q[1] - .035); t = np.linspace(-.03, 1, 6); w = q + np.stack([.014 * np.sin(t * 6 + i) * t, -l * t, .010 * np.cos(t * 5 + i * 2) * t - .02 * t], 1); f = H.cord(w, np.tile(X([0, .1, -1.]), (6, 1)), .0052, mat=('fio_vivo', 'fio', 'fio_escuro')[i % 3], sides=3, uv=.5, line=.5); f.W = np.tile(p.W[j], (len(f.v), 1)); out.append(f)
    fringe(back, 23, 12, 1, .34)
    for p in front: nu = max(4, int(66 / 11)); fringe(p, nu, 9, 1, .24)
    for i in range(9):  # gola: fusos em pé, mais altos atrás
        a = math.radians(np.interp(i, [0, 8], [146, 394])); f = smooth(.3, -1, math.sin(a)); L = .150 + .085 * f; p = nc + X([math.cos(a) * .172, .5, math.sin(a) * .140]); q = body.ray(p, X([0, -1., 0])); q = nc + X([math.cos(a) * .172, -.03, math.sin(a) * .140]) if q is None else q; d = unit(X([math.cos(a) * .42, 1, math.sin(a) * .42 - .05])); out += rigid(spindles(H, q + d * L * .44, d, L, .021, ('fio', 'fio_claro', 'fio_escuro')[i % 3]))
    b, bp, bo = sash(B, k, Skin.of(overp, *front), 'faixa_colhedor', .072, gap=.006); out += b; i = int(np.argmax(bp[:, 2]))
    for dx, L in ((-.050, .110), (0, .150), (.050, .120)): out += [H.set_weights(z, {'hips': 1}) for z in spindles(H, bp[i] + bo[i] * .034 + X([dx, -.050 - L * .5, 0]), X([0, -1., 0]), L, .019, 'fio')]
    k2 = Skin.of(overp, m, back)
    return H.group('fim', *out) + H.group('fundo', hood(B, k, 'capuz_fim', deep=.030)) + H.reaper(B, k2, k['solta'], k['fist'], k['elbow'], k['lod'], k['ll'])
def spindles(H, c, d, L, r, thread): return H.spindle(X(c, float), unit(d), L, r, thread)


OUTFITS = {'mago3': mage, 'assassino3': assassin, 'guardiao3': guardian, 'lamina3': arcane, 'ceifador3': reaper}
