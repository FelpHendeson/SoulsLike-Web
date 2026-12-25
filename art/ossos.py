"""Os esqueletos do Poço: o Colono e o Besteiro de Vigia. O osso segue as juntas do corpo do MakeHuman, então os clipes servem."""
import math
import numpy as np
import pintura
from base import BI, BONES
from pecas import *
from gente import person, place, side_frame, waist
from heroi import ARM, LEG, belt, body_part, boots, bracer, buckle, cord, pauldron, set_weights, tail

X = np.array
SIDES = (('.L', '.l', 1), ('.R', '.r', -1))


# --- Volumes por distância: crânio, bacia e capuz saem de somas e cortes de elipsoides ---
def ball(p, c, r):
    """Elipsoide: distância aproximada, boa perto da superfície."""
    q = (p - X(c)) / X(r); k = np.linalg.norm(q, axis=-1); g = np.linalg.norm(q / X(r), axis=-1); return k * (k - 1) / np.maximum(g, 1e-9)
def bar(p, a, b, ra, rb=None):
    a, b = X(a, float), X(b, float); d = b - a; t = np.clip((p - a) @ d / (d @ d), 0, 1); return np.linalg.norm(p - a - t[..., None] * d, axis=-1) - (ra + ((ra if rb is None else rb) - ra) * t)
def join(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def cut(a, b, k): return -join(-a, b, k)


def carve(f, lo, hi, step, target, mat, **kw):
    """Malha da superfície f = 0, com um vértice por célula atravessada."""
    ax = [np.arange(l, h + step, step) for l, h in zip(lo, hi)]; g = np.stack(np.meshgrid(*ax, indexing='ij'), -1); d = f(g); s = d < 0; n = X(d.shape) - 1
    acc = np.zeros((*n, 3)); cnt = np.zeros(n); quads = []
    for k in range(3):
        a = [slice(None)] * 3; b = [slice(None)] * 3; a[k] = slice(0, -1); b[k] = slice(1, None); da, db = d[tuple(a)], d[tuple(b)]; idx = np.argwhere(s[tuple(a)] != s[tuple(b)]); u, w = (k + 1) % 3, (k + 2) % 3
        idx = idx[(idx[:, u] > 0) & (idx[:, w] > 0) & (idx[:, u] < n[u]) & (idx[:, w] < n[w])]; va, vb = da[tuple(idx.T)], db[tuple(idx.T)]; p = idx.astype(float); p[:, k] += va / (va - vb); cells = []
        for i, j in ((1, 1), (0, 1), (0, 0), (1, 0)): c = idx.copy(); c[:, u] -= i; c[:, w] -= j; np.add.at(acc, tuple(c.T), p); np.add.at(cnt, tuple(c.T), 1); cells.append(np.ravel_multi_index(tuple(c.T), n))
        q = np.stack(cells, 1); flip = va > 0; q[flip] = q[flip][:, ::-1]; quads.append(q)
    q = np.concatenate(quads); ids, inv = np.unique(q, return_inverse=True); c = np.unravel_index(ids, n); v = acc[c] / cnt[c][:, None] * step + X(lo); fs = inv.reshape(q.shape).tolist(); v = relax(v, fs, 1)
    v, fs = decimate(v, fs, target); fs = list({tuple(sorted(f)): f for f in fs if len(set(f)) == len(f)}.values())  # parede fina pode dobrar um triângulo em cima de outro
    return fix(Part(v, fs, mat, **kw))


def bone(a, b, r, ea, eb=None, n=6, mat='osso_poco', bow=(0, 0, 0), flat=1.0, side=(1, 0, 0)):
    """Osso longo: cabeça grossa nas pontas e o meio fino, com uma leve curva."""
    a, b = X(a, float), X(b, float); eb = ea if eb is None else eb; L = np.linalg.norm(b - a); s, u, d = frame(b - a, np.cross(side, b - a)); rr = []
    for t, k, e in ((-ea * .5 / L, .55, ea), (ea * .25 / L, 1.0, ea), (ea * 1.5 / L, .86, ea), (.35, 0, r * .95), (.70, 0, r * .92), (1 - eb * 1.5 / L, .84, eb), (1 - eb * .25 / L, 1.0, eb), (1 + eb * .5 / L, .55, eb)):
        w = e * k if k else e; rr.append(ellipse(a + (b - a) * t + X(bow) * math.sin(np.clip(t, 0, 1) * math.pi), s, u, w * (1.12 if k else 1), w * (.92 if k else flat), n))
    return loft(rr, mat, uv=1.1, line=.8)


def stick(a, b, prof, n=4, mat='osso_poco'):
    """Osso pequeno: poucos anéis, para mãos e pés."""
    a, b = X(a, float), X(b, float); s, u, _ = frame(b - a); return loft([ellipse(a + (b - a) * t, s, u, w, w, n, start=.785) for t, w in prof], mat, uv=.8, line=.5)


def lined(q, d=.004):
    """Pano por cima de osso é oco: a face de dentro também aparece."""
    n = normals(q.v, q.f); k = len(q.v); q.f = q.f + [[i + k for i in f[::-1]] for f in q.f]; q.v = np.concatenate([q.v, q.v - n * d]); q.W = np.tile(q.W, (2, 1)); q.a, q.b, q.e = (np.tile(z, 2) for z in (q.a, q.b, q.e)); return q


def skull(B, yaw=0.0, jaw=(0.0, 0.0, 0.0), eye='gema_fria', target=1100):
    """Caveira adulta. `jaw` é quanto o maxilar desencaixou: para o lado, para baixo e o giro."""
    F = pintura.FACE; h = F['h'] / .235; C = X([0, F['eye'][1], F['eye'][2]])
    def head(p):
        q = p * X([1, 1, 1]); m = q.copy(); m[..., 0] = np.abs(m[..., 0]); d = ball(q, (0, .044, -.072), (.070, .063, .083)); d = join(d, ball(q, (0, -.006, -.070), (.052, .034, .058)), .02); d = join(d, bar(m, (.052, .0, -.070), (.050, -.030, -.074), .0150, .0105), .012); d = join(d, ball(q, (0, .034, -.028), (.057, .044, .048)), .03); d = join(d, ball(q, (0, -.012, -.028), (.048, .056, .040)), .02)
        d = join(d, bar(m, (.012, .019, .017), (.050, .016, -.008), .0115, .0095), .012); d = join(d, bar(m, (.026, -.027, .008), (.058, -.023, -.024), .0125, .0095), .012); d = join(d, bar(m, (.058, -.023, -.024), (.066, -.014, -.072), .0085, .0065), .008); d = join(d, bar(m, (.052, .014, -.010), (.058, -.022, -.024), .0065), .008)
        d = join(d, ball(q, (0, -.050, -.012), (.031, .026, .031)), .014); d = join(d, bar(q, (0, .012, .016), (0, -.012, .026), .0075, .0060), .008)
        d = cut(d, ball(m, (.0305, -.003, .012), (.0200, .0170, .034)), .005); d = cut(d, ball(m, (.0068, -.033, .024), (.0072, .0150, .024)), .004); d = cut(d, ball(m, (.086, .008, -.020), (.022, .032, .028)), .014)
        return cut(d, ball(q, (0, -.075, -.066), (.040, .034, .050)), .010)
    out = [carve(head, (-.090, -.095, -.180), (.090, .125, .045), .0042, target, 'osso_cranio', uv=2.2, line=.7)]; out[0].line = np.where((out[0].v[:, 2] > -.03) & (out[0].v[:, 1] < .03), .35, .8)
    def low(p):
        m = p.copy(); m[..., 0] = np.abs(m[..., 0]); d = bar(m, (.060, -.028, -.052), (.052, -.082, -.040), .0085, .0105); d = join(d, bar(m, (.052, -.082, -.040), (.020, -.104, .012), .0110, .0115), .010); d = join(d, bar(m, (.022, -.104, .010), (.0, -.106, .018), .0120, .0140), .008); return join(d, bar(m, (.036, -.082, -.012), (.0, -.086, .016), .0070), .008)
    j = [carve(low, (-.078, -.128, -.070), (.078, -.012, .040), .0042, 300, 'osso_cranio', uv=2.0, line=.6)]
    def teeth(y0, y1, z, r, n, skip=()):
        for i in range(n):
            if i in skip: continue
            x = (i - (n - 1) / 2) / ((n - 1) / 2) * 1.05; c = X([math.sin(x) * r, (y0 + y1) / 2, z - r * (1 - math.cos(x)) * 1.1]); o = X([math.sin(x), 0, math.cos(x)]); R = side_frame(o); k = .0040 if abs(x) < .9 else .0046; yield box(c, R.T, (k * 1.85, abs(y1 - y0), .0065), 'dente', bevel=0, flat=True, uv=1.0, line=.15)
    out += list(teeth(-.062, -.076, .017, .027, 8, (6,))); j += list(teeth(-.080, -.092, .017, .025, 8, (1, 4)))
    a = jaw[2]; R = X([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]]); t = .06 + jaw[1] * 8; Rx = X([[1, 0, 0], [0, math.cos(t), -math.sin(t)], [0, math.sin(t), math.cos(t)]]); piv = X([0, -.028, -.052])
    for q in j: q.v = (q.v - piv) @ (R @ Rx).T + piv + X([jaw[0], -jaw[1] * .3, 0])
    out += j
    for sg in (1, -1): out.append(dome(X([sg * .0300, -.003, -.010]), (sg * .12, 0, 1), .0062, .005, eye, seg=7))
    for q in out: q.v = q.v * h + C
    return [q.rigid('head') for q in out]


def trunk_part(B):
    b = body_part(B, 'body', 'pele'); arms = [BI[k + s] for _, s, _ in SIDES for k in ('upperarm', 'lowerarm', 'wrist', 'hand')]
    b.f = [f for f in b.f if b.W[f].mean(0)[arms].sum() < .35]; return b


def slim(p, by=.010):
    """O mesmo corpo sem a carne: o pano pendura no osso."""
    return Skin(p.v - normals(p.v, p.f) * by, p.f, p.W)


def cage(B, M, trunk, broken=(), hidden=()):
    """Coluna, costelas, esterno, clavículas e escápulas."""
    J, P = M.J, []; zc = J['chest'][2]; y = M.Y
    # Coluna: segue as costas por dentro e entra na base do crânio.
    F = pintura.FACE; h = F['h'] / .235; base_ = X([0, F['eye'][1] - .034 * h, F['eye'][2] - .070 * h]); pts = [X([0, J['hips'][1] + .015, J['hips'][2] - .018])]
    for t in (.12, .30, .50, .70, .88): q = trunk.ray(X([0, y(t), -.6]), X([0, 0, 1.])); pts.append(q + X([0, 0, .040 if t > .4 else .052]))
    pts += [J['head'] + X([0, -.012, -.004]), base_]; pts = X(pts)
    for _ in range(2): pts[1:-1] = (pts[:-2] + pts[1:-1] * 2 + pts[2:]) / 4
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]); at = lambda s: X([np.interp(s, L, pts[:, k]) for k in range(3)]); s = .0
    while s < L[-1] - .008:
        c = at(s); d = unit(at(s + .01) - at(s - .01)); nk = smooth(y(.80), y(1.0), c[1]); r = .0215 - .0065 * nk; hh = .0165 - .0050 * nk; s_, u_, _ = frame(d, (0, 0, 1)); q = loft([ellipse(c + d * z, s_, u_, r * k, r * k * .9, 6) for z, k in ((-hh, 1.0), (0, .78), (hh, 1.0))], 'osso_poco', uv=1.0, line=.6)
        back = unit(np.cross(d, (1, 0, 0))); back = back if back[2] < 0 else -back; tip = c + back * r * 2.1 - d * .012; sp = loft([ellipse(c + back * r * .7, s_, d, .0065, .0085, 4), ellipse(tip, s_, d, .0035, .0055, 4)], 'osso_poco', uv=1.0, line=.6); b = 'hips' if c[1] < J['spine'][1] - .02 else 'spine' if c[1] < J['chest'][1] else 'chest' if c[1] < J['head'][1] else 'head'; P += [] if hidden and y(.36) < c[1] < y(.82) else [q.rigid(b), sp.rigid(b)]; s += hh * 2 + .0040
    # Costelas: saem de trás, descem e voltam ao esterno; as de baixo não chegam lá.
    top_, bot = y(.86), y(.17); mid = {}
    def axis(yy):  # o meio do tronco nesta altura: com as costas curvas ele anda para a frente
        k = round(yy, 3)
        if k not in mid: a_, b_ = trunk.ray(X([0, yy, -.6]), X([0, 0, 1.]), 1.2), trunk.ray(X([0, yy, .7]), X([0, 0, -1.]), 1.2); mid[k] = (a_[2] + b_[2]) / 2
        return mid[k]
    ends = [.30, .22, .20, .20, .24, .34, .55, .95]
    for k, e in enumerate(ends):
        if k in hidden: continue
        y0 = top_ - (top_ - bot) * k / 7.6; fall = .030 + .062 * min(1, k / 4)
        for sg in (1, -1):
            stop = 1.35 + .1 * k % .3 if (k, sg) in broken else e; a = np.linspace(math.pi * .955, stop, 8 if stop < 1 else 5); q = []; last = .10
            for t in a:
                o = X([math.sin(t) * sg, 0, math.cos(t)]); f = (math.cos(t) + 1) / 2; yy = y0 - fall * math.sin(min(1, f * 1.25) * math.pi / 2) + (.028 * smooth(.75, 1, f) if k > 1 else 0); c = X([0, yy, axis(yy)]); p = trunk.ray(c + o * .4, -o, .4); last = min(np.linalg.norm(p - c), last * 1.35) if p is not None else last; q.append(c + o * (last * (1 if k else .86) - .012))
            q = X(q); q[1:-1] = (q[:-2] + q[1:-1] * 2 + q[2:]) / 4; o = unit((q - [0, 0, zc]) * [1, 0, 1]); P.append(cord(q, o, .0092, 'osso_poco', sides=4, line=.6, uv=1.0).rigid('chest' if k < 6 else 'spine'))
    f0 = trunk.ray(X([0, y(.82), .6]), X([0, 0, -1.])); f1 = trunk.ray(X([0, y(.40), .6]), X([0, 0, -1.])); P.append(loft([ellipse(f0 + (f1 - f0) * t - X([0, 0, .012]), (1, 0, 0), (0, 0, 1), w, .0075, 6) for t, w in ((0, .020), (.08, .027), (.22, .017), (.50, .020), (.85, .019), (1.0, .010), (1.12, .004))], 'osso_poco', uv=1.0, line=.7).rigid('chest'))
    for S, s, sg in SIDES:
        sh = J['upperarm' + s]; a = f0 + X([sg * .020, .012, -.010]); b = sh + X([-sg * .012, .030, .010]); P.append(set_weights(bone(a, b, .0085, .0125, .0125, bow=(0, .012, .016)), {'chest': 1}))
        pl = curved_blade(sg); bk = trunk.ray(X([sg * .092, y(.66), -.6]), X([0, 0, 1.])); o = unit(trunk.near(bk)[1] + X([sg * .15, 0, 0])); r_ = unit(np.cross((0, 1, 0), o)); bk = bk - o * .012; P.append(set_weights(place(pl, np.stack([r_, np.cross(o, r_), o], 1), bk), {'chest': 1})); P.append(set_weights(bone(bk + X([0, .055, .0]), sh + X([sg * .006, .030, -.012]), .0085, .010, .0130), {'chest': 1}))
    return P


def curved_blade(sg): return extrude([(-.052 * sg, .060), (.050 * sg, .072), (.062 * sg, .045), (.012 * sg, -.040), (-.010 * sg, -.085), (-.040 * sg, -.040)], .010, .003, 'osso_poco', uv=1.0, line=.7)


def pelvis(B, M):
    J = M.J; c = X([0, J['hips'][1] + .010, J['hips'][2] + .010]); hx = abs(J['upperleg.l'][0]); drop = J['upperleg.l'] - c
    def f(p):
        m = p.copy(); m[..., 0] = np.abs(m[..., 0]); w = m - X([.058, .040, -.004]); a = .55; w = np.stack([w[..., 0] * math.cos(a) - w[..., 1] * math.sin(a) * .6, w[..., 1], w[..., 2]], -1); d = ball(w, (0, 0, 0), (.015, .052, .056)); d = join(d, ball(p, (0, .020, -.038), (.034, .056, .018)), .012)
        d = join(d, bar(m, (.070, .010, .0), (hx, drop[1] + .004, drop[2]), .018, .022), .012); d = join(d, bar(m, (hx - .014, drop[1], drop[2] + .010), (.0, drop[1] - .012, .048), .0120, .0125), .010); return join(d, bar(m, (hx - .012, drop[1] - .010, drop[2] - .008), (.030, drop[1] - .040, .018), .0110, .0095), .010)
    q = carve(f, (-.16, -.12, -.10), (.16, .13, .09), .0062, 300, 'osso_poco', uv=1.0, line=.7); q.v = q.v + c; return q.rigid('hips')


def hand_bones(B, M, S, s, long=1.0, claw=True, k=1.0):
    """Ossos da mão na pose em que a mão de carne ficou; `long` estica os dedos."""
    P = []; wr = M.J['wrist' + s]; mat = 'osso_poco'
    P.append(dome(wr + (B.head_of('finger3-1' + S) - wr) * .02, B.head_of('finger3-1' + S) - wr, .0185 * k, .022, mat, seg=6))
    for i in (1, 2, 3, 4, 5):
        seq = [B.head_of(f'finger{i}-1{S}')] + [B.tail_of(f'finger{i}-{j}{S}') for j in (1, 2, 3)]; q = [seq[0]]; root = wr + (seq[0] - wr) * .16
        for a, b in zip(seq, seq[1:]): q.append(q[-1] + (b - a) * long)
        P.append(stick(root, q[0], ((0, .0085 * k), (.45, .0062 * k), (.88, .0098 * k), (1.0, .0085 * k))))
        for j in range(3):
            r = (.0072 - .0009 * j) * k; a, b = q[j], q[j + 1]; P.append(stick(a, b, ((.0, r * 1.25), (.5, r * .82), (1.0, r * 1.12)) if j < 2 else ((.0, r * 1.2), (.55, r * .95), (1.18 if claw else 1.0, r * .2))))
    return [q.rigid('hand' + s) for q in P]


def arm_bones(B, M, s):
    J = M.J; sh, el, wr = J['upperarm' + s], J['lowerarm' + s], J['wrist' + s]; ax = unit(wr - el); sd = unit(np.cross(ax, (0, 1, 0))); sg = 1 if s == '.l' else -1
    return [bone(sh + X([-sg * .004, .004, 0]), el, .0125, .0215, .0190, bow=(0, .004, 0), n=7).rigid('upperarm' + s), bone(el + sd * .009, wr + sd * .011, .0085, .0140, .0120, bow=sd * .006).rigid('lowerarm' + s), bone(el - sd * .010 - ax * .012, wr - sd * .010, .0080, .0150, .0095, bow=-sd * .006).rigid('lowerarm' + s)]


def leg_bones(B, M, s, S, feet=True):
    J = M.J; hp, kn, an, to = (J[b + s] for b in ('upperleg', 'lowerleg', 'foot', 'toes')); sg = 1 if s == '.l' else -1; f = unit((to - an) * X([1, 0, 1])); P = []
    head = hp + X([sg * .022, -.006, 0]); P += [bone(hp, head + X([sg * .010, -.010, 0]), .0125, .0190, .0175).rigid('upperleg' + s), bone(head, kn + X([0, .012, 0]), .0150, .0200, .0270, bow=(0, 0, .012), n=7).rigid('upperleg' + s), dome(kn + f * .030 + X([0, .010, 0]), f, .021, .016, 'osso_poco', seg=7).rigid('lowerleg' + s)]
    P += [bone(kn - X([0, .014, 0]), an + X([0, .012, 0]), .0130, .0255, .0185, bow=f * .006, n=7).rigid('lowerleg' + s), bone(kn + X([sg * .024, -.040, -.012]), an + X([sg * .020, .004, -.004]), .0062, .0095, .0115).rigid('lowerleg' + s)]
    if not feet: return P
    side = np.cross((0, 1, 0), f); heel = X([an[0], .024, an[2]]) - f * .050; P.append(loft([ellipse(heel + f * z + X([0, yy, 0]), side, (0, 1, 0), w, hh, 7) for z, yy, w, hh in ((-.012, 0, .012, .014), (.0, .002, .021, .022), (.030, .010, .021, .026), (.062, .026, .024, .026), (.092, .022, .026, .018), (.104, .018, .020, .010))], 'osso_poco', uv=1.0).rigid('foot' + s))
    for i in range(5):
        x = (i - 1.6) * .0155 * sg; a = heel + f * .098 + side * x * .7 + X([0, .012, 0]); L = (.076, .078, .074, .068, .060)[i]; b = a + unit(f + side * x * 3.2) * L; b[1] = .013; P.append(stick(a, b, ((0, .0095), (.5, .0068), (1, .0105 if i else .0135))).rigid('foot' + s)); d = unit(f + side * x * 2.2); s_, u_, _ = frame(d); r = .0085 if i == 0 else .0066
        P.append(loft([ellipse(b + d * L * t + X([0, yy, 0]), s_, u_, r * w, r * w, 4, start=.785) for t, w, yy in ((.02, 1.1, 0), (.36, 1.0, .003), (.74, .15, -.006))], 'osso_poco', uv=.8, line=.5).rigid('toes' + s))
    return P


# --- Colono do Poço ---
COLONO = {'macrodetails/caucasian-male-young': .3, 'macrodetails/caucasian-male-old': .7, 'macrodetails/universal-male-young-averagemuscle-minweight': .5, 'macrodetails/universal-male-young-minmuscle-minweight': .5, 'torso/torso-scale-horiz-incr': .35, 'armslegs/{s}-hand-scale-incr': .6}


def settler(rng):
    """Anos de descarte entortaram os ossos. Sobrou meia camisa, a corda do cinto e o grilhão."""
    B, M = person(COLONO, 1.76, 1.10, {}, stoop=.090); J, P = M.J, []; torso = trunk_part(B); trunk = Skin.of(torso); zc = J['chest'][2]
    P += skull(B, jaw=(.008, .010, -.10)) + cage(B, M, trunk, {(3, -1), (6, 1)}) + [pelvis(B, M)]
    for S, s, _ in SIDES: P += arm_bones(B, M, s) + hand_bones(B, M, S, s, 1.32) + leg_bones(B, M, s, S)
    # Meia camisa: presa no ombro direito, atravessa o peito e acaba em farrapo.
    def keep(p): u = p[0] * 1.0 + .012 * math.sin(p[1] * 60) + .010 * math.sin(p[1] * 23 + p[2] * 31); return min(-u + .075 - .42 * (M.Y(.98) - p[1]) * (1 if p[2] > zc else .5) + .02, p[1] - M.Y(.10) - .035 * math.sin(p[0] * 38 + p[2] * 20))
    shirt = shell(B, lambda c, W: W[BI['head']] < .25 and c[1] > M.wy - .02 and sum(W[BI[b]] for b in ('chest', 'spine', 'upperarm.r', 'lowerarm.r', 'upperarm.l')) > .5, .006, 'trapo_poco', relaxes=5, target=250, thick=.005, drop=keep, cut_smooth=1, cuts=[(ARM('.r'), J['upperarm.r'] + M.ud['.r'] * M.ul * .62, M.ud['.r'] + X([.3, .2, .3])), ((), X([0, M.neck[1] - .055, 0]), X([0, 1, -.35]))], disp=lambda p: .005 * math.sin(p[0] * 50 + p[1] * 34), uv=1.0); P.append(lined(shirt))
    # Calça que virou tanga, amarrada com corda.
    hips = slim(torso); legs = slim(body_part(B, 'body', 'pele')); H = M.c0 + X([0, -.030, 0])
    P.append(tail(B, hips, H, (0, 1, 0), 28, 152, lambda u: .36 + .07 * math.sin(u * 7 + 1), rng, mat='trapo_poco', legs=legs, nu=12, nv=6, folds=2.2, depth=.014, rag=.055, gap=.004, flare=.10)); P.append(tail(B, hips, H, (0, 1, 0), 196, 344, lambda u: .40 + .08 * math.sin(u * 5), rng, mat='trapo_poco', legs=legs, nu=12, nv=6, folds=2.4, depth=.016, rag=.065, gap=.004, flare=.12))
    P.append(tail(B, hips, H, (0, 1, 0), 146, 204, lambda u: .19, rng, mat='trapo_poco', legs=legs, nu=6, nv=4, folds=1, depth=.010, rag=.045, gap=.008, flare=.16)); P.append(tail(B, hips, H, (0, 1, 0), 336, 394, lambda u: .27, rng, mat='trapo_poco', legs=legs, nu=6, nv=4, folds=1, depth=.010, rag=.055, gap=.008, flare=.16))
    for dy, tilt in ((.004, .06), (-.016, -.05)): pth, o = ring_on(hips, H + X([0, dy, 0]), unit([tilt, 1, .05]), 14, gap=.008); P.append(waist(cord(pth, o, .0092, closed=True, uv=.8, sides=4)))
    i = int(np.argmin(np.linalg.norm(pth - (H + X([.05, 0, .16])), axis=1))); K = pth[i] + o[i] * .012; P.append(dome(K, o[i], .021, .018, 'corda', seg=8).rigid('hips'))
    for dx, L in ((-.02, .20), (.03, .14)): t = np.linspace(0, 1, 6); path = K + np.outer(t, [dx, -L, .010]); P.append(set_weights(cord(path, np.tile(o[i], (6, 1)), .0065, uv=.7), {'hips': .5, 'aba0a': .5}))
    # Grilhão no tornozelo e no pulso: é a mesma ferragem do Descartado.
    P += shackle(M, 'lowerarm.r', J['lowerarm.r'] + M.ld['.r'] * M.ll * .84, M.ld['.r'], .027, 'pingor', J); kn, an = J['lowerleg.l'], J['foot.l']; P += shackle(M, 'lowerleg.l', kn + (an - kn) * .82, unit(an - kn), .035, None, J)
    return B, P


def shackle(M, bone_, c, ax, r, swing, J):
    a, b, d = frame(ax); P = [loft([ellipse(c + d * z, a, b, r + g, r + g, 12) for z, g in ((-.019, -.005), (-.019, .004), (-.012, .008), (.012, .008), (.019, .004), (.019, -.005), (-.019, -.005))], 'ferro_aro', caps=(False, False), uv=1.0, flat=True).rigid(bone_)]
    low = min((c + a * r * math.cos(x) + b * r * math.sin(x) for x in np.linspace(0, 6.28, 24)), key=lambda q: q[1] - q[2] * .2); P.append(chain([low, low + X([.004, -.060, .006]), low + X([.012, -.125, .004])], 'ferro_aro', R=.0150, r=.0055, long=.010, seg=6, sec=3).rigid(swing or bone_))
    if swing: J[swing] = low
    return P


# --- Besteiro de Vigia ---
BESTEIRO = {'macrodetails/caucasian-male-young': 1.0, 'macrodetails/universal-male-young-averagemuscle-minweight': .3, 'macrodetails/universal-male-young-minmuscle-minweight': .7, 'torso/torso-scale-horiz-decr': .35}


def watcher(rng):
    """Vigia magro: capuz curto, peitoral de tiras, um ombro coberto e a aljava no quadril."""
    B, M = person(BESTEIRO, 1.83, 1.06, {}, {'.R': .0150}); J, P = M.J, []; torso = trunk_part(B); trunk = Skin.of(torso); y = M.Y
    P += skull(B, jaw=(.0, .003, .0), eye='gema') + cage(B, M, trunk, hidden=(1, 2, 3, 4)) + [pelvis(B, M)]
    for S, s, _ in SIDES: P += arm_bones(B, M, s) + hand_bones(B, M, S, s, 1.0, claw=False, k=1.05) + leg_bones(B, M, s, S, feet=False) + boots(B, s, M.full, top_t=.46, mat='couro_escuro', cuff=False, k=.80, wide=.92)
    P += hood(B, M, rng)
    # Peitoral: tiras de couro em volta das costelas, cada uma por cima da de baixo, e duas correias nos ombros.
    for i, (t, w, tilt) in enumerate(((.26, .078, .04), (.39, .080, -.04), (.52, .080, .03), (.65, .078, -.02))):
        pth, o = ring_on(trunk, X([0, y(t), J['chest'][2]]), unit([tilt, 1, 0]), 16, gap=-.012 + .0045 * i); q = strap(pth, unit(o * [1, 0, 1]), w, .010, 'couro_vigia', closed=True, uv=1.0); P.append(set_weights(q, {'chest': 1} if t > .3 else {'spine': .6, 'chest': .4})); k = int(np.argmax(pth[:, 2] + pth[:, 0] * .5)); P.append(set_weights(buckle(pth[k] + o[k] * .014, o[k], (0, 1, 0), .034, .040, 'ferro_aro', t=.005), {'chest': 1} if t > .3 else {'spine': .6, 'chest': .4}))
    for sg in (1, -1):
        way = [(sg * .078, y(.70), .2), (sg * .084, y(.82), .16), (sg * .095, y(1.0), .02), (sg * .088, y(.86), -.14), (sg * .078, y(.70), -.18)]; q = X(way); L = np.linspace(0, 4, 14); q = np.stack([np.interp(L, range(5), q[:, k]) for k in range(3)], 1); pp, oo = project(trunk, q, -.002); pp[1:-1] = (pp[:-2] + pp[1:-1] * 2 + pp[2:]) / 4; P.append(strap(pp, oo, .038, .009, 'couro_escuro', uv=1.0).rigid('chest'))
    P += pauldron(B, '.l', 3, .112, 'ferro_guarda', 'ferro_aro', wide=1.1)
    for s in M.el: P.append(bracer(B, M.full, s, M.el, M.ld, M.ll, 'couro_vigia', .004, .30, .86))
    # Saiote curto e rasgado, com o cinto da aljava.
    H = M.c0 + X([0, -.020, 0]); body = slim(body_part(B, 'body', 'pele')); hips = slim(torso)
    for a0, a1, L in ((20, 160, .30), (152, 270, .34), (262, 388, .32)): P.append(tail(B, hips, H, (0, 1, 0), a0, a1, lambda u, L=L: L + .04 * math.sin(u * 6), rng, mat='pano_vigia', legs=body, nu=11, nv=6, folds=2.0, depth=.012, rag=.045, gap=.005, flare=.12))
    b1, bp, bo = belt(hips, H, (0, 1, 0), 22, .046, .011, 'couro_escuro', gap=.010); P.append(waist(b1)); k = int(np.argmax(bp[:, 2])); P.append(waist(buckle(bp[k] + X([0, 0, .013]), (0, 0, 1), (0, 1, 0), .052, .054, 'ferro_aro', t=.006)))
    # Aljava no quadril direito, inclinada para trás, com os virotes à mostra.
    i = int(np.argmin(bp[:, 0] + bp[:, 2] * .3)); o = unit(bo[i] * X([1, 0, 1])); d = unit(X([-.10, 1, .38])); s_, u_, _ = frame(d, o); c = bp[i] + o * .058 + X([0, -.06, 0]); P.append(loft([ellipse(c + d * z, s_, u_, w, w * .72, 9, 2.4) for z, w in ((-.235, .030), (-.225, .042), (-.05, .050), (.085, .056), (.100, .059), (.100, .050), (.070, .046))], 'couro_vigia', caps=(True, False), uv=.9).rigid('hips'))
    for z in (-.17, .06): e = ellipse(c + d * z, s_, u_, .047 + .035 * (z + .17), (.047 + .035 * (z + .17)) * .74, 10, 2.4); P.append(strap(e, unit(e - e.mean(0)), .020, .006, 'ferro_aro', closed=True, uv=.7, line=.4).rigid('hips'))
    P.append(dome(c + d * .070, d, .044, .004, 'vazio', seg=8).rigid('hips'))
    for u, w, L in ((-.024, .006, .17), (.0, -.014, .20), (.022, .010, .165), (.004, .016, .19), (-.008, .0, .215)):
        a = c + s_ * u + u_ * w; e = d + s_ * u * 2.0 + u_ * w * 2; e = unit(e); P.append(loft([ellipse(a + e * z, s_, u_, .0045, .0045, 4) for z in (.03, L)], 'cabo_claro', uv=.7, line=.4).rigid('hips'))
        for g in (0, 2.09, 4.19): n = s_ * math.cos(g) + u_ * math.sin(g); t = unit(np.cross(e, n)); v = [a + e * (L - .062), a + e * (L - .050) + n * .017, a + e * (L - .006) + n * .017, a + e * (L + .002)]; v = X([p + t * .0012 for p in v] + [p - t * .0012 for p in v]); P.append(Part(v, [[0, 1, 2, 3], [7, 6, 5, 4]], 'pena', uv=.8, line=0).rigid('hips'))
    return B, P


def hood(B, M, rng):
    """Capuz curto em bico, com uma gola que cobre os ombros. A abertura deixa a caveira à vista."""
    F = pintura.FACE; h = F['h'] / .235; C = X([0, F['eye'][1], F['eye'][2]]); nk = (M.neck - C) / h; ph = rng.uniform(0, 6)
    def solid(p, g):
        d = ball(p, (0, .036, -.074), (.094 + g, .104 + g, .118 + g)); d = join(d, bar(p, (0, .095, -.115), (0, .110, -.205), .055 + g, .012 + g), .05); d = join(d, bar(p, (0, -.02, -.060), nk + X([0, -.01, .01]), .080 + g, .078 + g), .04); return join(d, ball(p, nk + X([0, -.078, .004]), (.172 + g, .084 + g, .122 + g)), .05)
    def f(p):
        fold = .0035 * np.sin(np.arctan2(p[..., 0], p[..., 2] + .07) * 9 + ph) * (p[..., 1] < -.06); d = np.maximum(solid(p, .0) + fold, -(solid(p, -.012) + fold)); face = ball(p, (0, -.018, .075), (.064, .092, .120)); d = np.maximum(d, -face); a = np.arctan2(p[..., 0], p[..., 2] + .07); hemy = nk[1] - .118 - .022 * np.cos(a * 2 + 3.14) + .012 * np.sin(a * 11 + ph) + .008 * np.sin(a * 23); return np.maximum(d, hemy - p[..., 1])
    q = carve(f, (-.20, nk[1] - .19, -.25), (.20, .165, .11), .0062, 950, 'pano_vigia', uv=1.1); q.v = q.v * h + C; q.tag = 'capuz'
    w = smooth(M.neck[1] + .05, M.neck[1] - .03, q.v[:, 1]); q.W = np.zeros((len(q.v), len(BONES))); q.W[:, BI['head']] = 1 - w; q.W[:, BI['chest']] = w; return [q]


QUEM = {'colono': (settler, 13), 'besteiro': (watcher, 21)}
def build(name): f, seed = QUEM[name]; return f(np.random.default_rng(seed))
