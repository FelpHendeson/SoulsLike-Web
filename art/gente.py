"""Quem o jogador encontra: o Guarda Esquecido do Poço e os moradores do Patamar (Bento, Nona Zita e Tomé)."""
import math
from types import SimpleNamespace
import numpy as np
import base
import pintura
from base import BI, BONES
from pecas import *
from cravo import curved_plate, out_fix
from heroi import ARM, LEG, across, belt, body_part, boots, bracer, buckle, cord, eyes, face_landmarks, hair, limb_folds, pauldron, scale_head, scarf, set_weights, skin_part, spindle, tail

X = np.array
FACE = dict(iris=.0072, irisc='#6f7f95', look=0, irisy=-.0004, b0=.0095, b1=.050, brow_up=.0185, arch=.0040, tilt=.0060, browt=.0050, hollow=.8)


TORSO = ('chest', 'spine', 'hips', 'upperarm.l', 'upperarm.r')  # a soma inteira: no ombro nenhum osso passa da metade sozinho


def person(targets, height, head, face, grips=(), stoop=0.0):
    """Corpo, mãos e medidas. `grips` são os raios dos cabos por mão; sem cabo, a mão fica solta."""
    B = base.Body(targets, height); scale_head(B, head); grips = dict(grips)
    if stoop:  # costas curvas: a cabeça vai à frente sem mexer nos braços
        arms = B.W[:, [BI[b + s] for s in ('.l', '.r') for b in ('lowerarm', 'hand')]].sum(1).clip(0, 1); B.v = B.v + X([0, -.25, 1.0]) * (stoop * smooth(height * .70, height * .90, B.v[:, 1]) * (1 - arms))[:, None]
    for S in ('.R', '.L'):
        if S in grips: B.grip(S, grips[S])
        else: B.relax(S)
    B.make_joints(); J = B.J; pintura.BRASAS.clear(); face_landmarks(B, {**FACE, 'browc': pintura.hx('#241c22'), **face})
    el = {s: J['lowerarm' + s] for s in ('.l', '.r')}; M = SimpleNamespace(J=J, el=el, ud={s: unit(el[s] - J['upperarm' + s]) for s in el}, ld={s: unit(J['wrist' + s] - el[s]) for s in el}, ll=np.linalg.norm(J['wrist.l'] - el['.l']), ul=np.linalg.norm(el['.l'] - J['upperarm.l']), neck=J['head'], wy=J['spine'][1])
    M.full = Skin.of(body_part(B, 'body', 'pele')); M.c0 = X([0, M.wy - .010, J['spine'][2] + .012]); M.nc = X([0, M.neck[1] - .05, M.neck[2] - .012]); M.Y = lambda t: M.wy + (M.neck[1] - M.wy) * t
    M.fore = lambda c, W, s: (c - el[s]) @ M.ld[s] / M.ll if W[BI['lowerarm' + s]] + W[BI['hand' + s]] + W[BI['wrist' + s]] > .5 else -9
    return B, M


def head_skin(B, M, target=2300, chest=.10): return skin_part(B, lambda c, W: W[BI['head']] > .35 or c[1] > M.neck[1] - chest and abs(c[0]) < .10, target)
def hands_skin(B, M, t0, target=800, sides=('.l', '.r')): q = skin_part(B, lambda c, W: any(M.fore(c, W, s) > t0 for s in sides), target); q.line = .5 * np.ones(len(q.v)); return q


def top(B, M, mat, sleeve, off=.014, target=900, low=.05, neck=.050, amp=.0050, v=0.0, **kw):
    """Camisa ou gibão: tronco e mangas até a fração `sleeve` do antebraço. `v` abre a gola."""
    folds = {s: limb_folds(B, s, ('upperarm', 'lowerarm'), [(.9, .22, 1), (.45, .2, .5)], amp) for s in M.el}; y0 = M.Y(.55)
    return shell(B, lambda c, W: W[BI['head']] < .25 and (W[BI['chest']] + W[BI['spine']] + W[BI['hips']] > .5 and c[1] > M.wy - .06 or sum(W[BI[b]] for s in M.el for b in ARM(s)) > .4), off, mat, relaxes=7, target=target, drop=(lambda p: 1.0 if p[2] < M.neck[2] or p[1] < y0 else abs(p[0]) - v * smooth(y0, M.Y(.95), p[1]) - .001) if v else None,
                 cuts=[(ARM(s), M.el[s] + M.ld[s] * M.ll * sleeve, M.ld[s]) for s in M.el] + [((), X([0, M.neck[1] - neck, 0]), X([0, 1, -.35])), ((), X([0, M.wy - low, 0]), X([0, -1, 0]))],
                 disp=lambda p: sum(folds[s](p) for s in M.el if (p[0] > 0) == (s == '.l') and abs(p[0]) > .2) + .004 * math.sin(p[0] * 58 + math.sin(p[1] * 13) * 1.6) * (1 - smooth(M.Y(.25), M.Y(.6), p[1])) * (abs(p[0]) < .2), **kw)


def cuffs(M, under, t, mat):
    out = []
    for s in M.el:
        pth, _ = ring_on(under, M.el[s] + M.ld[s] * M.ll * (t - .05), M.ld[s], 14, far=.14); m = pth.mean(0); r = np.linalg.norm(pth - m, axis=1).mean(); a, b, d = frame(M.ld[s])
        q = loft([ellipse(m + d * z, a, b, r + g, r + g, 14) for z, g in ((-.022, -.002), (-.026, .008), (-.006, .013), (.014, .012), (.034, .011), (.037, .001), (.028, -.006))], mat, caps=(False, False)); q.e[:] = .2; q.W = M.full.weights(q.v); out.append(q)
    return out


def trousers(B, M, mat, end, target=750, off=.016):
    f = {s: limb_folds(B, s, ('upperleg', 'lowerleg'), [(.05, .10, .7), (1.0, .16, 1.1), (1.28, .10, 1.3)], .0065) for s in M.el}; J = M.J
    return shell(B, lambda c, W: c[1] < M.wy + .05 and sum(W[BI[b]] for s in M.el for b in LEG(s)) + W[BI['hips']] + W[BI['spine']] > .5, off, mat, relaxes=8, target=target, disp=lambda p: f['.l' if p[0] > 0 else '.r'](p),
                 cuts=[((), X([0, M.wy + .015, 0]), X([0, 1, 0]))] + [(LEG(s), J['lowerleg' + s] + (J['foot' + s] - J['lowerleg' + s]) * end, X([0, -1, 0])) for s in M.el])


def waist(q): return set_weights(q, {'spine': .5, 'hips': .5})
def side_frame(o): o = unit(o * X([1, 0, 1])); return np.stack([np.cross((0, 1, 0), o), X([0, 1., 0]), o], 1)
def place(q, R, c): q.v = q.v @ R.T + c; return fix(q)


# --- Guarda Esquecido ---
GUARDA = {
    'macrodetails/caucasian-male-young': 1.0, 'macrodetails/universal-male-young-maxmuscle-averageweight': .75, 'macrodetails/universal-male-young-averagemuscle-maxweight': .25,
    'torso/torso-scale-horiz-incr': .7, 'torso/torso-vshape-incr': .5, 'armslegs/{s}-upperarm-shoulder-muscle-incr': .5, 'armslegs/{s}-hand-scale-incr': .5,
}


def forgotten(rng):
    """Armadura do Conclave, escura e incompleta. Falta a chapa do flanco esquerdo, e ali dentro só há costela."""
    B, M = person(GUARDA, 1.84, .90, {}, {'.R': .0200, '.L': .0180}); J, P = M.J, []; plate = 'ferro_guarda'
    hole = lambda p, g=0.0: math.hypot((math.atan2(p[0], p[2] - J['chest'][2]) - .82) / (.52 + g), (p[1] - M.Y(.30)) / (.105 + g * .2)) - 1 - .10 * math.sin(p[1] * 90) - .08 * math.sin(p[2] * 70)
    gib = top(B, M, 'acolchoado', .80, off=.018, target=950, amp=.004); gib.f = [f for f in gib.f if not (abs(gib.v[f].mean(0)[0]) < .22 and hole(gib.v[f].mean(0)) < 0)]; P.append(gib)
    dark = shell(B, lambda c, W: abs(c[0]) < .22 and hole(c, .35) < 0 and W[BI['chest']] + W[BI['spine']] > .5, -.020, 'vazio', relaxes=2, target=120, thick=.002, min_gap=-.05, line=0); P.append(dark)
    for i in range(5):  # costelas
        y = M.Y(.13 + .082 * i); a = np.linspace(-.15, 1.65, 10); q = []
        for t in a: o = X([math.sin(t), 0, math.cos(t)]); c = X([0, y - .035 * math.cos(t), J['chest'][2]]); h = M.full.ray(c + o * .4, -o, .5); q.append(h - o * .002)
        q = X(q); q[1:-1] = (q[:-2] + q[1:-1] * 2 + q[2:]) / 4; P.append(cord(q, unit((q - [0, y, J['chest'][2]]) * [1, 0, 1]), .0088, 'osso', sides=5, line=.5).rigid('chest'))
    pants = trousers(B, M, 'gibao', .34, 600, .018); P.append(pants)
    # Peitoral com quina no centro; o rasgo do lado deixa ver o que sobrou.
    cuir = shell(B, lambda c, W: W[BI['head']] < .3 and c[1] > M.wy - .02 and sum(W[BI[b]] for b in TORSO) > .5, .040, plate, relaxes=16, target=760, thick=.016, under=Skin.of(gib), min_gap=.014, drop=lambda p: hole(p) * .10,
                 cuts=[(ARM(s), J['upperarm' + s] + M.ud[s] * M.ul * .12, M.ud[s] + X([0, .20, 0])) for s in M.el] + [((), X([0, M.neck[1] - .055, 0]), X([0, 1, -.30])), ((), X([0, M.wy + .015, 0]), X([0, -1, 0]))], cut_smooth=2,
                 disp=lambda p: .026 * max(0, 1 - abs(p[0]) / .11) * (p[2] > 0) * smooth(M.Y(1.0), M.Y(.7), p[1]) - .012 * (1 - smooth(M.Y(.05), M.Y(.32), p[1])), uv=1.1, line=1.1); P.append(cuir); body = Skin.of(cuir, gib, pants)
    a, b, _ = frame((0, 1, 0), (0, 0, 1))
    for i, (y0, y1, g) in enumerate(((.030, -.030, .012), (-.018, -.082, .020))):  # escarcela em anéis
        rr = []; n = 22
        for y, k in ((y0, -.004), (y0, .006), ((y0 + y1) / 2, .012), (y1, .018), (y1, .008)): pth, o = ring_on(Skin.of(gib, pants), M.c0 + X([0, y, 0]), (0, 1, 0), n, gap=g + k, far=.4); rr.append(pth)
        q = loft(rr, plate, caps=(False, False), uv=1.0); q = waist(out_fix(q, M.c0)); P.append(q)
    hipskin = Skin.of(*P[-2:], pants)
    # Tabardo do Conclave: o anel perfeito foi riscado à faca.
    P.append(tail(B, hipskin, M.c0 + X([0, -.015, 0]), (0, 1, 0), 66, 114, lambda u: .60 - .05 * u, rng, mat='tabardo', legs=Skin.of(pants), nu=8, nv=8, folds=1.3, depth=.012, rag=.055, gap=.006, flare=.16, tag='marca')); P.append(tail(B, hipskin, M.c0 + X([0, -.015, 0]), (0, 1, 0), 218, 322, lambda u: .66 + .06 * math.sin(u * 7), rng, mat='tabardo', legs=Skin.of(pants), nu=11, nv=7, folds=3.0, depth=.018, rag=.085, gap=.006, flare=.26))
    b1, bp, bo = belt(hipskin, M.c0 + X([0, -.004, 0]), (0, 1, 0), 22, .046, .011, 'couro_escuro', gap=.004); fr = bp[np.argmax(bp[:, 2])]; P += [waist(b1), waist(buckle(fr + X([0, 0, .013]), (0, 0, 1), (0, 1, 0), .056, .058, 'ferro_aro', t=.007))]
    # Chapas da coxa: a da esquerda se soltou e pende de um elo.
    for g, w, L, loose in ((32, .070, .115, 1), (148, .074, .125, 0), (4, .066, .105, 0), (176, .066, .110, 0)):
        x = math.radians(g); o = X([math.cos(x), 0, math.sin(x)]); h = hipskin.ray(M.c0 + o * .5 + X([0, -.075, 0]), -o); R = side_frame(o); pl = curved_plate([(0, L), (w * .9, L * .9), (w, 0), (w * .8, -L * .75), (0, -L * 1.1), (-w * .8, -L * .75), (-w, 0), (-w * .9, L * .9)], .013, .25, plate, uv=1.1, line=.9)
        if loose: r = .42; pl.v = pl.v @ X([[math.cos(r), math.sin(r), 0], [-math.sin(r), math.cos(r), 0], [0, 0, 1]]); c = h + o * .030 + X([0, -.155, 0]); k = link(.014, .005, .004, 'ferro_aro', 8, 4); P.append(set_weights(place(k, R, h + o * .026 + X([0, -.042, 0])), {'hips': 1}))
        else: c = h + o * .024 + X([0, -.105, 0])
        s = '.l' if o[0] > 0 else '.r'; P.append(set_weights(place(pl, R, c), {'upperleg' + s: .55, 'hips': .45})); P += [] if loose else [set_weights(dome(c + R @ X([k * w * .62, L * .72, .012]), o, .009, .007, 'ferro_aro'), {'upperleg' + s: .55, 'hips': .45}) for k in (-1, 1)]
    P += pauldron(B, '.r', 4, .142, plate, 'ferro_aro', wide=1.30) + pauldron(B, '.l', 2, .136, plate, 'ferro_aro', wide=1.30)
    for s, R_ in (('.r', .142), ('.l', .136)):  # fecha a boca da primeira lâmina, do lado da gola
        ax = M.ud[s]; up = unit([.55 if s == '.l' else -.55, 1, -.05]); up = unit(up - ax * (up @ ax) * .55); q = dome(J['upperarm' + s] - ax * .086 + up * .012, -ax, R_ * .60, .018, plate, seg=10); P.append(set_weights(q, {'upperarm' + s: .55, 'chest': .45}))
    for s in M.el:  # braços e pernas
        P.append(bracer(B, Skin.of(gib), s, M.el, M.ld, M.ll, plate, .012, .22, .74)); back = unit(np.cross(M.ld[s], np.cross((0, 1, 0), M.ld[s]))); cop = dome(M.el[s] + back * .050, back, .056, .034, plate, seg=8); cop.flat = True; P.append(cop.rigid('lowerarm' + s))
        P.append(shell(B, lambda c, W, s=s: M.fore(c, W, s) > .78, .0045, 'couro_escuro', relaxes=1, target=520, thick=.006, min_gap=.003, uv=.9, line=.6))
        wr = J['wrist' + s] + M.ld[s] * .040 + back * .026; pl = curved_plate([(-.036, -.040), (-.042, .010), (-.030, .044), (0, .052), (.030, .044), (.042, .010), (.036, -.040), (0, -.046)], .009, .25, plate, uv=1.1, line=.6); P.append(place(pl, np.stack([np.cross(M.ld[s], back), M.ld[s], back], 1), wr).rigid('hand' + s))
        P += boots(B, s, M.full, top_t=.30, mat='couro_escuro', cuff=False, wide=1.10, k=1.08); kn, an, to = J['lowerleg' + s], J['foot' + s], J['toes' + s]; f = unit((to - an) * [1, 0, 1]); sd = np.cross((0, 1, 0), f); ax = unit(an - kn); ln = np.linalg.norm(an - kn)
        for t0, t1, r0, r1 in ((.24, .60, .084, .076), (.56, .96, .077, .068)):
            t_ = np.linspace(-1.6, 1.6, 9); q = loft([X([kn + ax * ln * t + f * .004 + (sd * math.sin(x) + f * math.cos(x) * 1.10) * (r + g) for x in t_]) for t, r, g in ((t0, r0, -.006), (t0, r0, .005), ((t0 + t1) / 2, (r0 + r1) / 2, .010), (t1, r1, .010), (t1, r1, -.004))], plate, caps=(False, False), closed=False, uv=.9); P.append(out_fix(q, kn + ax * ln * (t0 + t1) / 2).rigid('lowerleg' + s))
        kp = curved_plate([(-.054, -.050), (-.062, .018), (-.040, .062), (0, .088), (.040, .062), (.062, .018), (.054, -.050), (0, -.080)], .014, .16, plate, uv=1.1); P.append(place(kp, np.stack([sd, X([0, 1., 0]), f], 1), kn + f * .092).rigid('lowerleg' + s))
        rr = [np.array([an + f * z + sd * math.cos(x) * w + X([0, 1, 0]) * (math.sin(x) * h - an[1] + .020) for x in np.linspace(0, np.pi, 8)]) for z, w, h in ((.055, .052, .100), (.060, .058, .108), (.130, .060, .088), (.185, .055, .066), (.190, .049, .058))]; P.append(out_fix(loft(rr, plate, caps=(False, False), closed=False, uv=.8), an + f * .12).rigid('foot' + s))
    # Gola de ferro.
    n = 18; x = np.linspace(0, 2 * np.pi, n, endpoint=False); nc = M.nc + X([0, .006, 0]); q = loft([nc + np.stack([np.cos(x) * r * 1.02, h - .022 * np.sin(x) * (1 if h > 0 else 1.7), np.sin(x) * r], 1) for h, r in ((-.055, .176), (-.018, .138), (.050, .124), (.058, .129), (.058, .138), (.046, .136), (-.016, .151), (-.062, .188))], plate, caps=(False, False), uv=1.0); P.append(out_fix(q, nc, half=True).rigid('chest'))
    P += helm(B, M, plate)
    return B, P


def helm(B, M, plate, k=1.07):
    """Elmo fechado de fenda estreita. Atrás dele, metade de um anel do Conclave."""
    F = pintura.FACE; h = F['h'] / .235 * k; ey, ez = F['eye'][1], F['eye'][2]; C = X([0, 0, ez - .066 * h]); n = 16; t = np.linspace(0, 2 * np.pi, n, endpoint=False); out = []; rings = []
    for y, rx, rz, dz in ((-.158, .088, .098, .006), (-.150, .094, .108, .008), (-.075, .092, .112, .012), (.0, .096, .112, .008), (.020, .099, .114, .006), (.075, .094, .108, .0), (.118, .072, .084, -.006), (.142, .036, .044, -.010), (.148, .006, .008, -.010)):
        r = ellipse(C + X([0, ey + y * h, dz * h]), (1, 0, 0), (0, 0, 1), rx * h, rz * h, n, 2.6); f = np.clip(np.sin(t), 0, 1) ** 6; r[:, 2] += f * .020 * h * (1 if y < .1 else .3); rings.append(r)
    dome_ = loft(rings, plate, caps=(False, True), uv=1.5, tag='elmo'); dome_.flat = True; out.append(dome_); sk = Skin.of(dome_)
    def arc(y, g0, g1, m, gap=.002, bend=0.0):
        p, o = [], []
        for g in np.linspace(math.radians(g0), math.radians(g1), m): d = X([math.sin(g), 0, math.cos(g)]); q = sk.ray(C + X([0, ey + (y + bend * abs(g)) * h, 0]) + d * .4, -d, .5); p.append(q + d * gap); o.append(d)
        return X(p), X(o)
    p, o = arc(.0, -64, 64, 11, .0005); out.append(strap(p, o, .021 * h, .002, 'vazio', line=0))
    for g0, g1 in ((-34, -13), (13, 34)): p, o = arc(.0, g0, g1, 4, .002); out.append(strap(p, o, .0075 * h, .0015, 'gema', line=0))
    p, o = arc(.020, -72, 72, 11, 0, .004); out.append(strap(p, o, .020 * h, .011, 'ferro_aro', uv=1.2, line=.6)); p, o = arc(-.019, -72, 72, 11, 0, -.004); out.append(strap(p, o, .015 * h, .008, 'ferro_aro', uv=1.2, line=.5))
    ys = np.linspace(-.030, -.150, 5); q = X([sk.ray(C + X([0, ey + y * h, .4]), X([0, 0, -1.]), .5) for y in ys]); out.append(strap(q, np.tile(X([0, 0, 1.]), (5, 1)), .020 * h, .006, 'ferro_aro', uv=1.2, line=.5))
    p, o = arc(-.142, 0, 340, 18, 0); out.append(strap(p, o, .018 * h, .006, 'ferro_aro', closed=True, uv=1.0, line=.5))
    g = np.radians(np.linspace(12, 168, 11)); ctr = C + X([0, ey + .02 * h, 0]); crest = X([sk.ray(ctr + X([0, math.sin(a), math.cos(a)]) * .4, -X([0, math.sin(a), math.cos(a)]), .5) for a in g]); out.append(strap(crest, unit(crest - ctr), .016 * h, .013, 'ferro_aro', uv=1.0, line=.7))
    # O anel partido.
    hc = X([0, ey + .050 * h, C[2] - .128 * h]); a = np.radians(np.linspace(-28, 142, 17)); R = .176 * h; o = np.stack([np.cos(a), np.sin(a), 0 * a], 1); rr = [hc + o[i] * R + np.stack([o[i] * x + X([0, 0, 1]) * z for x, z in ((.013, .004), (.010, .008), (-.010, .008), (-.013, .004), (-.013, -.004), (-.010, -.008), (.010, -.008), (.013, -.004))]) * (1 if 0 < i < 16 else .55) for i in range(17)]; q = loft(rr, 'ouro_velho', uv=1.1, line=.7); q.flat = True; out.append(q)
    for g_ in (8, 62, 112): x = math.radians(g_); d = X([math.cos(x), math.sin(x), 0]); s_, u_, _ = frame(d, (0, 0, 1)); q = loft([ellipse(hc + d * R * k, s_, u_, w, w * .7, 4) for k, w in ((.98, .013), (1.10, .010), (1.26, .001))], 'ouro_velho', uv=1.0, line=.6); q.flat = True; out.append(q)
    for g_ in (20, 100): x = math.radians(g_); d = X([math.cos(x), math.sin(x), 0]); e = sk.ray(hc + d * R * .55 + X([0, 0, -.2]), X([0, 0, 1.]), .5); e = e if e is not None else hc + X([0, 0, .05]); out.append(cord(np.linspace(hc + d * R, e, 3), np.tile(X([0, .3, -1.]), (3, 1)), .0060, 'ferro_aro', sides=4, line=.5))
    return [q.rigid('head') for q in out]


# --- Bento ---
BENTO = {
    'macrodetails/caucasian-male-young': .35, 'macrodetails/caucasian-male-old': .65, 'macrodetails/universal-male-young-maxmuscle-averageweight': .35, 'macrodetails/universal-male-young-maxmuscle-maxweight': .65,
    'torso/torso-scale-horiz-incr': .7, 'armslegs/{s}-upperarm-muscle-incr': .7, 'armslegs/{s}-lowerarm-muscle-incr': .9, 'armslegs/{s}-upperarm-shoulder-muscle-incr': .5, 'armslegs/{s}-hand-scale-incr': .8, 'neck/neck-scale-horiz-incr': .6, 'neck/neck-scale-depth-incr': .4,
    'chin/chin-width-incr': .5, 'nose/nose-width2-incr': .5, 'nose/nose-hump-incr': .35, 'cheek/{s}-cheek-bones-incr': .3, 'eyes/{s}-eye-scale-incr': .35, 'eyes/{s}-eye-height2-incr': .3,
}


def smith(rng):
    B, M = person(BENTO, 1.86, .97, dict(irisc='#7a5a3a', browc=pintura.hx('#6f6c74'), browt=.0068, tilt=.0070, lines=OLD[:5]), {'.R': .0185}); J, P = M.J, []
    pintura.FACE['soot'] = [(J['hand.r'], .16), (J['wrist.r'], .14), (J['head'] + X([-.05, .06, .09]), .035)]
    P += [head_skin(B, M, 2300, .13)] + eyes(B) + [hands_skin(B, M, .02, 620, ('.r',)), skin_part(B, lambda c, W: .02 < M.fore(c, W, '.l') < .62, 200)]
    shirt = top(B, M, 'camisa_forja', .10, off=.016, target=950, v=.050); P += [shirt] + cuffs(M, Skin.of(shirt), .10, 'camisa_forja'); pants = trousers(B, M, 'calca_gasta', .44); P.append(pants)
    for s in M.el: P += boots(B, s, M.full, top_t=.40, k=1.08, wide=1.08)
    # A mão da tenaz usa luva grossa até o meio do braço.
    glove = shell(B, lambda c, W: M.fore(c, W, '.l') > .52, .007, 'couro_forja', relaxes=1, target=620, thick=.007, min_gap=.004, uv=1.0, line=.7); P += [glove, bracer(B, M.full, '.l', M.el, M.ld, M.ll, 'couro_forja', .020, .40, .66)]
    # Avental de couro: peito, saia e correias cruzadas atrás.
    body = Skin.of(shirt, pants); bib = shell(B, lambda c, W: W[BI['head']] < .3 and c[2] > .0 and abs(c[0]) < .22 and M.wy - .03 < c[1] < M.neck[1] and W[BI['chest']] + W[BI['spine']] + W[BI['hips']] > .5, .030, 'avental', relaxes=9, target=330, thick=.010, under=body, min_gap=.010, drop=lambda p: min(.165 - .085 * smooth(M.Y(.35), M.Y(.72), p[1]) - abs(p[0]), M.Y(.72) - p[1])); P.append(bib); over = Skin.of(shirt, pants, bib)
    P.append(tail(B, over, M.c0 + X([0, .010, 0]), (0, 1, 0), 18, 162, lambda u: .50 + .02 * math.sin(u * 6), rng, mat='avental', legs=Skin.of(pants), nu=14, nv=8, folds=1.4, depth=.008, rag=.018, gap=.004, flare=.18, stiff=.25, thick=.010))
    y = lambda t: M.Y(t)
    for sg in (1, -1): P += across(over, [(sg * .066, y(.60), .2), (sg * .092, y(.80), .13), (sg * .108, y(1.0), .0), (sg * .080, y(.86), -.12), (0, y(.55), -.17), (-sg * .10, y(.20), -.14), (-sg * .15, y(.02), -.05)], .006, .034, 'couro', n=22, buckle_at=2)
    w = Skin.of(shirt, pants, bib, P[-1 - 4]) if False else over; b1, bp, bo = belt(w, M.c0 + X([0, .012, 0]), (0, 1, 0), 24, .052, .011, 'couro_escuro', gap=.010); fr = bp[np.argmax(bp[:, 2])]; P += [waist(b1), waist(buckle(fr + X([0, 0, .013]), (0, 0, 1), (0, 1, 0), .060, .062, 'latao', t=.007))]
    # Ferramentas: tenaz e punção na direita, bolsa de pregos na esquerda.
    at = lambda g: (lambda i: (bp[i], bo[i], side_frame(bo[i])))(int(np.argmin(np.abs(np.angle(np.exp(1j * (np.arctan2(bo[:, 2], bo[:, 0]) - math.radians(g))))))))
    c, o, R = at(196); c = c + o * .020
    for sg in (1, -1): q = X([[sg * .008, .060, 0], [sg * .010, -.02, .004], [-sg * .004, -.13, .004], [-sg * .024, -.17, .004], [-sg * .020, -.215, .004], [-sg * .002, -.235, .004]]); P.append(cord(q @ R.T + c, np.tile(o, (6, 1)), .0085, 'ferro_velho', sides=5, line=.6).rigid('hips'))
    P.append(strap(X([[-.030, -.035, .010], [0, -.035, .016], [.030, -.035, .010]]) @ R.T + c, np.tile(o, (3, 1)), .030, .007, 'couro').rigid('hips'))
    c, o, R = at(222); P += [q.move(R, c + o * .020 + X([0, -.02, 0])).rigid('hips') for q in (loft([ellipse((0, z, 0), (1, 0, 0), (0, 0, 1), r, r, 7) for z, r in ((.075, .011), (.07, .014), (-.01, .012))], 'cabo_claro'), loft([ellipse((0, z, 0), (1, 0, 0), (0, 0, 1), r, r, 6) for z, r in ((-.005, .009), (-.13, .007), (-.16, .002))], 'ferro_velho'))]
    c, o, R = at(-12); P += [box(c + o * .030 + X([0, -.060, 0]), R.T, (.105, .115, .054), 'couro', bevel=.011, uv=.9).rigid('hips'), box(c + o * .034 + X([0, -.030, 0]), R.T, (.112, .058, .060), 'couro_escuro', bevel=.008, uv=.9).rigid('hips')]
    P += hair(B, rng, 'curto', n_scale=.75) + beard(B, rng, 1.25); B.blink(P); return B, P


OLD = [(.030, -.012, .046, -.020, .0009), (.012, .056, .034, .058, .0009), (.0, .066, .030, .069, .0008), (.020, -.040, .032, -.064, .0014), (.056, .000, .066, -.006, .0008), (.056, .004, .067, .004, .0008), (.012, -.016, .026, -.022, .0009), (.040, -.045, .046, -.066, .0009), (.0, .048, .026, .049, .0007), (.010, -.082, .012, -.074, .0007), (.018, -.078, .019, -.070, .0006)]


def bright(q, k=.36):
    """Mecha curta: pula a raiz escura da faixa pintada."""
    if getattr(q, 'fita', None) is not None: q.fita = q.fita * X([1, 1 - k]) + X([0, k])
    return q


def beard(B, rng, L=1.0, full=True):
    """Barba e bigode em mechas, como o cabelo. A barba cheia nasce de um volume à frente do queixo, para não colar no pescoço."""
    F = pintura.FACE; h = F['h'] / .235; my, ez, chin = F['mouth'], F['eye'][2], F['chin']; hd = body_part(B, 'body', 'pele'); sk = Skin(hd.v, hd.f, hd.W); out = []
    if full:
        front = sk.ray(X([0, chin + .012 * h, ez + .3]), X([0, 0, -1.]), .5)[2]; n = 14; t = np.linspace(-.25, np.pi + .25, n); rr = []
        rows = ((my - .004 * h, .066, .072, .000), (my - .018 * h, .070, .078, .008), (chin + .004 * h, .067, .078, .014), (chin - .026 * h, .058, .068, .014), (chin - .060 * h, .042, .050, .012), (chin - .095 * h * L, .012, .016, .010))
        for y, rx, rz, dz in rows: rr.append(X([0, y, front - rz * h + dz * h]) + np.stack([np.cos(t) * rx * h, 0 * t, np.sin(t) * rz * h], 1))
        vol = loft(rr, 'cabelo', caps=(False, True), closed=False, line=.6, uv=.8); out_fix(vol, X([0, chin, front - .05 * h])); vol.a[:] = .25; vol.b[:] = .4; out.append(vol); vs = Skin.of(vol)
        for k, (f, m, ln, wd) in enumerate(((.03, 9, .075, .032), (.20, 10, .080, .034), (.42, 9, .085, .036), (.64, 7, .080, .036))):
            y = rr[0][0, 1] * (1 - f) + rr[-1][0, 1] * f
            for i, g in enumerate(np.linspace(-78, 78, m)):
                x = math.radians(g + rng.uniform(-4, 4)); d = X([math.sin(x), 0, math.cos(x)]); q = vs.ray(X([0, y, front - .05 * h]) + d * .3, -d, .4)
                if q is not None: out.append(lock(vs, q, X([-math.sin(x) * .25, -1, .05]), ln * h * L * rng.uniform(.85, 1.2) * (.7 + .4 * math.cos(x)), wd * h, 'cabelo', gap=.004 * h + .002 * k, drop=.6, flick=.10, bend=X([-math.sin(x) * .3, 0, 0]), seg=4, uv=.8))
    for sg in (1, -1):  # bigode
        for x, y, ln, dy in ((.006, .0165, .046, -.42), (.013, .0150, .040, -.62)):
            q = sk.ray(X([sg * x * h, my + y * h, ez + .2]), X([0, 0, -1.]), .4); out.append(lock(sk, q, X([sg, dy, .1]), ln * h, .019 * h, 'cabelo', gap=.004 * h, drop=.25, flick=.10, seg=4, uv=.8))
    return [bright(q).rigid('head') for q in out]


# --- Nona Zita ---
ZITA = {
    'macrodetails/caucasian-female-old': 1.0, 'macrodetails/universal-female-old-averagemuscle-averageweight': .6, 'macrodetails/universal-female-old-minmuscle-averageweight': .4,
    'nose/nose-hump-incr': .4, 'nose/nose-point-down': .4, 'chin/chin-prominent-incr': .4, 'cheek/{s}-cheek-bones-incr': .5, 'cheek/{s}-cheek-volume-decr': .5, 'eyes/{s}-eye-scale-incr': .4, 'eyes/{s}-eye-height2-incr': .3, 'mouth/mouth-scale-horiz-decr': .2,
}


def spinner(rng):
    B, M = person(ZITA, 1.60, 1.04, dict(irisc='#8a78a8', browc=pintura.hx('#a9a5b0'), browt=.0036, tilt=.0020, arch=.0060, hollow=1.0, lines=OLD), stoop=.060); J, P = M.J, []
    P += [head_skin(B, M, 2500)] + eyes(B) + [hands_skin(B, M, .74, 820)]
    dress = top(B, M, 'vestido', .84, off=.018, target=800, low=.03); P.append(dress); trunk = body_part(B, 'body', 'pele'); trunk.f = [f for f in trunk.f if trunk.W[f].mean(0)[[BI[b + s] for s in M.el for b in ('upperarm', 'lowerarm', 'wrist', 'hand')]].sum() < .2]; legs = Skin.of(trunk); core = Part(dress.v, [f for f in dress.f if dress.W[f].mean(0)[[BI[b + s] for s in M.el for b in ('upperarm', 'lowerarm', 'wrist', 'hand')]].sum() < .2], 'vestido', dress.W); base_ = Skin.of(core, trunk); H = M.wy - .035
    for s in M.el: P += boots(B, s, M.full, top_t=.72, cuff=False, k=.90)
    for a0, a1 in ((-4, 184), (176, 364)): P.append(tail(B, base_, M.c0, (0, 1, 0), a0, a1, lambda u: H - .030, rng, mat='saia', legs=legs, nu=17, nv=9, folds=4.0, depth=.018, rag=.010, gap=.008, flare=.24, stiff=.45))
    skirt = Skin.of(core, *P[-2:]); P.append(tail(B, skirt, M.c0 + X([0, .012, 0]), (0, 1, 0), 122, 418, lambda u: .44 + .05 * math.sin(u * 8), rng, mat='casaco_zita', legs=skirt, nu=22, nv=8, folds=4.6, depth=.010, rag=.022, gap=.022, flare=.34)); coat = Skin.of(core, P[-1], P[-2], P[-3])
    b1, bp, bo = belt(Skin.of(core), M.c0 + X([0, .018, 0]), (0, 1, 0), 22, .060, .010, 'faixa_zita', gap=.016); P.append(waist(b1))
    # Xale: cai em ponta nas costas e fecha com um nó no peito.
    zc = J['chest'][2]
    def bar(p): a = math.atan2(p[0], p[2] - zc); return np.interp(abs(a), [0, .5, 1.3, 2.2, math.pi], [M.Y(.50), M.Y(.42), M.Y(.36), M.Y(.26), M.Y(.02)]) + .008 * math.sin(a * 22)
    shawl = shell(B, lambda c, W: W[BI['head']] < .4 and c[1] > M.wy - .03 and W[BI['chest']] + W[BI['spine']] + W[BI['upperarm.l']] + W[BI['upperarm.r']] > .5, .042, 'xale', relaxes=14, target=760, thick=.011, under=Skin.of(dress), min_gap=.024, drop=lambda p: p[1] - bar(p), cuts=[(ARM(s), J['upperarm' + s] + M.ud[s] * M.ul * .62, M.ud[s]) for s in M.el] + [((), X([0, M.neck[1] - .045, 0]), X([0, 1, -.45]))], disp=lambda p: .005 * math.sin(math.atan2(p[0], p[2] - zc) * 13 + p[1] * 22), uv=1.1); P.append(shawl); sk = Skin.of(shawl, dress)
    roll = []  # gola enrolada do xale
    for k in range(6):
        t = k / 6 * 2 * np.pi; roll.append(X([M.nc + X([math.cos(x) * (.100 + .017 * math.cos(t)), .012 + .024 * math.sin(t) * (1 + .2 * math.sin(x * 5)) - .062 * smooth(0, 1, math.sin(x)), math.sin(x) * (.104 + .016 * smooth(0, 1, math.sin(x)) + .017 * math.cos(t))]) for x in np.linspace(0, 2 * np.pi, 20, endpoint=False)]))
    P.append(loft(roll + roll[:1], 'xale', caps=(False, False), uv=.9).rigid('chest')); P[-1].e[:] = .2
    kn = sk.ray(X([0, M.Y(.62), .5]), X([0, 0, -1.])) + X([0, 0, .010]); P.append(box(kn, np.eye(3), (.052, .046, .036), 'xale', bevel=.013).rigid('chest')); P[-1].e[:] = .2
    for sg, L in ((1, .17), (-1, .21)):
        t = np.linspace(0, 1, 6); q = kn + np.stack([sg * (.012 + .035 * t), -L * t, .004 + 0 * t], 1); q = X([(lambda n_: n_[0] + n_[1] * .012 if (p - n_[0]) @ n_[1] < .012 else p)(sk.near(p)) for p in q]); P.append(strap(q, np.tile(X([sg * .1, .1, 1.]), (6, 1)), X([.030, .040, .050, .056, .060, .060]), .008, 'xale').rigid('chest')); P[-1].e[:] = .05
    # Chaveiro de fusos: quatro, de tamanhos diferentes, em uma argola de latão.
    i = int(np.argmin(np.linalg.norm(bp - (M.c0 + X([-.13, .018, .12])), axis=1))); o = unit(bo[i] * X([1, 0, 1])); R = side_frame(o); h = coat.ray(bp[i] + X([0, -.10, 0]) + o * .3, -o, .5); c = X([bp[i][0], bp[i][1] - .055, bp[i][2]]); c = c + o * max(.022, (h - c) @ o + .028); P.append(place(link(.026, .0042, 0, 'latao', 12, 5), R, c).rigid('chaves')); J['chaves'] = c + X([0, .03, 0])
    for k, (a, L, m) in enumerate(((-.42, .120, 'fio'), (-.14, .150, 'fio_claro'), (.14, .135, 'fio_escuro'), (.42, .110, 'fio'))): d = R @ X([math.sin(a), -math.cos(a), .05]); P += [q.rigid('chaves') for q in spindle(c + d * (.024 + L / 2) + o * (.006 * (k % 2)), d, L, .0165, m)]
    P += bun(B, rng); B.blink(P); return B, P


def scalp_cap(B, line, gap=.008, target=330):
    F = pintura.FACE; q = shell(B, lambda c, W: W[BI['head']] > .5 and c[1] > line(c) - .01, gap, 'cabelo', relaxes=5, thick=.004, drop=lambda p: p[1] - line(p), target=target, uv=.8, line=.6); q.a[:] = .4; q.b[:] = .4; return q.rigid('head')
def hairline(B, front=.064):
    F = pintura.FACE; h = F['h'] / .235; ey, z = F['eye'][1], F['eye'][2] - .075 * h
    return lambda p: np.interp(abs(math.degrees(math.atan2(p[0], p[2] - z))), [0, 25, 48, 62, 80, 100, 125, 180], [ey + k * h for k in (front, front - .004, .045, .014, .002, .004, -.050, -.070)])


def bun(B, rng):
    """Cabelo puxado para trás e preso em um coque, com um fuso atravessado."""
    F = pintura.FACE; h = F['h'] / .235; ey, ez = F['eye'][1], F['eye'][2]; hd = body_part(B, 'body', 'pele'); sk = Skin(hd.v, hd.f, hd.W); line = hairline(B); out = [scalp_cap(B, line)]; C = X([0, ey + .040 * h, ez - .075 * h]); b = C + X([0, .062 * h, -.128 * h])
    for g in list(range(-150, 151, 15)):
        x = math.radians(g); d = X([math.sin(x), 0, math.cos(x)]); y = line(C + d); p = sk.ray(X([0, y + .004 * h, C[2]]) + d * .3, -d, .4)
        if p is None: continue
        way = b - p; ln = np.linalg.norm(way); out.append(lock(sk, p, way + X([0, .05 * h, 0]), ln * .84, .040 * h, 'cabelo', gap=.009 * h, drop=0.0, flick=.0, bend=unit(way) * .8, uv=.9, seg=6))
    for i in range(6):  # voltas do coque
        a = i / 6 * 2 * np.pi; q = X([b + X([math.cos(a + t) * .026, math.sin(a + t) * .026, 0]) * h * (1 - .5 * k) + X([0, .010, -.030]) * h * (.2 + k) for k, t in ((0, 0), (.25, .6), (.55, 1.2), (.85, 1.9), (1.0, 2.6))]); r = [.012, .019, .020, .016, .008]; dd = unit(np.gradient(q, axis=0)); c = fix(loft([ellipse(q[j], *frame(dd[j], (0, 0, 1))[:2], r[j] * h, r[j] * h, 6) for j in range(5)], 'cabelo', uv=.8, line=.7)); c.a[:] = np.repeat(np.linspace(.2, .8, 5), 6); c.b[:] = np.tile([0, .5, 1, 1, .5, 0], 5); out.append(c)
    out += spindle(b + X([0, .012, -.022]) * h, unit(X([.9, .40, -.05])), .165 * h, .0135 * h, 'fio')
    for sg in (1, -1): p = sk.ray(X([sg * .3, ey + .020 * h, ez - .030 * h]), X([-sg, 0, 0]), .4); out.append(lock(sk, p, X([0, -1, .25]), .095 * h, .014 * h, 'cabelo', gap=.007 * h, drop=.5, flick=.12, seg=5, uv=.8))
    return [bright(q, .42).rigid('head') for q in out]


# --- Tomé ---
TOME = {
    'macrodetails/caucasian-male-young': .5, 'macrodetails/caucasian-male-old': .5, 'macrodetails/universal-male-young-averagemuscle-maxweight': 1.0,
    'nose/nose-width2-incr': .5, 'nose/nose-point-up': .3, 'cheek/{s}-cheek-volume-incr': .5, 'mouth/mouth-angles-up': .8, 'mouth/mouth-scale-horiz-incr': .3, 'eyes/{s}-eye-scale-incr': .5, 'eyes/{s}-eye-height2-incr': .4, 'eyes/{s}-eye-corner1-up': .5, 'head/head-round': .4,
}


def trader(rng):
    B, M = person(TOME, 1.74, 1.0, dict(irisc='#7d8a4a', browc=pintura.hx('#1d1a24'), browt=.0060, tilt=-.0010, arch=.0085, hollow=.35, lines=[OLD[0], OLD[3], OLD[4], OLD[5]])); J, P = M.J, []
    P += [head_skin(B, M, 2300, .12)] + eyes(B) + [hands_skin(B, M, .42, 820)]
    shirt = top(B, M, 'linho', .50, off=.016, target=950, v=.040); P += [shirt] + cuffs(M, Skin.of(shirt), .50, 'linho'); pants = trousers(B, M, 'calca_gasta', .44); P.append(pants)
    for s in M.el: P += boots(B, s, M.full, top_t=.44, k=1.0)
    vest = shell(B, lambda c, W: W[BI['head']] < .3 and c[1] > M.wy - .06 and sum(W[BI[b]] for b in TORSO) > .5, .026, 'colete_vinho', relaxes=10, target=900, thick=.012, under=Skin.of(shirt), min_gap=.011, drop=lambda p: 1.0 if p[2] < 0 else abs(p[0]) - .030 - .040 * smooth(M.Y(.2), M.Y(.95), p[1]),
                 cuts=[(ARM(s), J['upperarm' + s] + M.ud[s] * M.ul * .13, M.ud[s] + X([0, .22, 0])) for s in M.el] + [((), X([0, M.neck[1] - .050, 0]), X([0, 1, -.35])), ((), X([0, M.wy - .02, 0]), X([0, -1, 0]))]); P.append(vest); body = Skin.of(vest, shirt, pants)
    for a0, a1, L in ((104, 262, .24), (278, 436, .24)): P.append(tail(B, body, M.c0, (0, 1, 0), a0, a1, L, rng, mat='colete_vinho', legs=Skin.of(pants), nu=11, nv=5, folds=1.4, depth=.008, rag=.008, gap=.004, flare=.40, thick=.010))
    for i in range(4): t = .10 + .17 * i; q = body.ray(X([.052 + .030 * t, M.Y(t), .5]), X([0, 0, -1.])); P.append(dome(q, (.2, 0, 1), .009, .007, 'latao', seg=8).rigid('chest' if t > .3 else 'spine'))
    over = Skin.of(vest, shirt, pants, *[p for p in P if p.mat == 'colete_vinho']); b1, bp, bo = belt(over, M.c0 + X([0, .020, 0]), (0, 1, 0), 24, .085, .012, 'faixa_ocre', gap=.004); P.append(waist(b1))
    P += scarf(B, M.nc, rng, 'faixa_ocre', ((-.002, .112, .14, -.10, .7),), (), .046)[:1]
    # Bolsa atravessada, cheia, com a coberta enrolada por cima.
    y = M.Y; fwd = [(-.110, y(1.02), -.01), (-.115, y(.85), .10), (-.075, y(.65), .15), (-.01, y(.47), .18), (.07, y(.28), .18), (.14, y(.08), .12), (.19, y(-.06), .03)]; P += across(over, fwd, .006, .040, 'couro_escuro', buckle_at=6) + across(over, [(a, b_, -abs(c) - .01) for a, b_, c in fwd], .006, .040, 'couro_escuro')
    h = over.ray(M.c0 + X([.6, -.130, -.045]), X([-1, 0, 0])); o = unit(X([1, .04, -.22])); R = side_frame(o); at = lambda *p: h + R @ X(p); bag = loft([at(0, yy, .078) + np.stack([R @ X([math.cos(a) * w, 0, math.sin(a) * d]) for a in np.linspace(0, 2 * np.pi, 14, endpoint=False)]) for yy, w, d in ((-.150, .075, .040), (-.140, .118, .068), (-.060, .138, .084), (.030, .126, .074), (.075, .108, .058), (.078, .080, .040))], 'couro', uv=.9)
    flap = [at(x, yy, z) for yy, z in ((.080, .030), (.092, .085), (.070, .146), (.0, .166), (-.050, .168)) for x in (-.112, -.040, .040, .112)]; flap = loft([X(flap[i:i + 4]) for i in range(0, 20, 4)], 'couro_escuro', caps=(False, False), closed=False, uv=.9); flap.f += [[i + 20 for i in f[::-1]] for f in flap.f]; k = len(flap.v); flap.v = np.concatenate([flap.v, flap.v - R @ X([0, 0, .006])]); flap.a, flap.b, flap.e = (np.tile(z, 2) for z in (flap.a, flap.b, flap.e)); out_fix(flap, at(0, 0, 0)) if False else None
    P += [bag, flap, buckle(at(0, -.040, .172), o, (0, 1, 0), .036, .042, 'latao')]
    c = at(0, .118, .070); d = R[:, 0]; s_, u_, _ = frame(d, (0, 1, 0)); P.append(loft([ellipse(c + d * z, s_, u_, r, r, 12) for z, r in ((-.150, .020), (-.152, .036), (-.146, .044), (.146, .044), (.152, .036), (.150, .020))], 'xale', uv=.8)); P[-1].e[:] = .2
    for z in (-.085, .085): e = ellipse(c + d * z, s_, u_, .045, .045, 12); P.append(strap(e, unit(e - e.mean(0)), .016, .006, 'couro_escuro', closed=True, uv=.6, line=.4))
    for q in P:
        if q.W is None: q.rigid('hips')
    # Do outro lado: saquinho de moedas, duas caixinhas e uma moeda furada de amostra.
    spot = lambda g: (lambda i: (bp[i] + bo[i] * .014, unit(bo[i] * X([1, 0, 1])), side_frame(bo[i])))(int(np.argmin(np.abs(np.angle(np.exp(1j * (np.arctan2(bo[:, 2], bo[:, 0]) - math.radians(g))))))))
    c, o, R = spot(138); P += [loft([c + o * .034 + X([0, z, 0]) + np.stack([R @ X([math.cos(a) * r, 0, math.sin(a) * r * .8]) for a in np.linspace(0, 2 * np.pi, 9, endpoint=False)]) for z, r in ((-.125, .012), (-.115, .036), (-.085, .046), (-.050, .034), (-.034, .014), (-.018, .026))], 'couro', uv=.9).rigid('hips'), cord(c + o * .034 + X([0, -.036, 0]) + np.stack([R @ X([math.cos(a) * .017, 0, math.sin(a) * .015]) for a in np.linspace(0, 2 * np.pi, 8, endpoint=False)]), bo[:8] * 0 + o, .0045, closed=True, sides=4, line=.4).rigid('hips')]
    c, o, R = spot(178); P += [box(c + o * .034 + X([0, -.070, 0]), R.T, (.088, .072, .056), 'cabo_claro', bevel=.006, uv=.9).rigid('hips'), box(c + o * .034 + X([0, -.030, 0]), R.T, (.094, .020, .062), 'bainha', bevel=.004, uv=.7).rigid('hips'), dome(c + o * .064 + X([0, -.052, 0]), o, .010, .007, 'latao', 8).rigid('hips')]
    c, o, R = spot(214); P += [box(c + o * .028 + X([0, -.062, 0]), R.T, (.060, .090, .044), 'bainha', bevel=.006, uv=.9).rigid('hips'), strap(X([[0, -.018, .052], [0, -.062, .053], [0, -.106, .052]]) @ R.T + c, np.tile(o, (3, 1)), .016, .005, 'latao', uv=.6, line=.4).rigid('hips')]
    P += cap(B) + short_sides(B, rng) + beard(B, rng, full=False); B.blink(P); return B, P


def cap(B):
    """Boina de feltro, larga e caída para um lado, com uma pena curta."""
    F = pintura.FACE; h = F['h'] / .235; ey, ez = F['eye'][1], F['eye'][2]; c = X([0, ey + .072 * h, ez - .078 * h]); up = unit(X([-.10, 1, -.16])); s, u, _ = frame(up, (0, 0, 1)); drift = X([.030, -.006, -.006]) * h; rr = []
    for y, r, k in ((-.012, .096, 0), (-.012, .103, 0), (.010, .105, 0), (.012, .110, .1), (.028, .136, .6), (.044, .140, 1.0), (.062, .118, 1.0), (.074, .070, .9), (.076, .010, .8)): x = np.linspace(0, 2 * np.pi, 20, endpoint=False); w = 1 + .025 * np.sin(x * 5 + y * 60) * (k > .3); rr.append(c + up * y * h + drift * k + (np.outer(np.cos(x) * w, s) + np.outer(np.sin(x) * w * 1.08, u)) * r * h)
    out = [loft(rr, 'feltro', caps=(False, True), uv=1.1)]; e = c + (np.outer(np.cos(x), s) + np.outer(np.sin(x) * 1.08, u)) * .105 * h; out.append(strap(e, unit(e - c), .020 * h, .005, 'couro_escuro', closed=True, uv=.7, line=.5))
    p = c + (s * -.80 + u * .62 * 1.08) * .112 * h; t = np.linspace(0, 1, 7); d = unit(X([-.35, .80, -.75])); q = p + np.outer(t, d) * .135 * h + np.outer(t ** 2, [.0, -.030 * h, -.02 * h]); out.append(strap(q, np.tile(X([-1., .1, .3]), (7, 1)), X([.006, .020, .028, .030, .026, .016, .003]) * h, .004, 'faixa_ocre', uv=.8, line=.6)); out.append(dome(p, p - c, .010 * h, .007, 'latao', 8))
    return [q.rigid('head') for q in out]


def short_sides(B, rng):
    """O que a boina deixa ver: têmporas e nuca."""
    F = pintura.FACE; h = F['h'] / .235; ey, ez = F['eye'][1], F['eye'][2]; hd = body_part(B, 'body', 'pele'); sk = Skin(hd.v, hd.f, hd.W); out = [scalp_cap(B, hairline(B))]
    for y, L in ((.052, .060), (.028, .055), (.0, .050)):
        for g in range(68, 293, 15):
            if y < .02 and (g < 105 or g > 255): continue
            x = math.radians(g + rng.uniform(-4, 4)); d = X([math.sin(x), 0, math.cos(x)]); p = sk.ray(X([0, ey + y * h, ez - .075 * h]) + d * .3, -d, .4)
            if p is not None: out.append(lock(sk, p, X([0, -1, 0]) + d * .1 + X([0, 0, -.4]), L * h * rng.uniform(.85, 1.2), .030 * h, 'cabelo', gap=.006 * h, drop=.5, flick=.10, seg=4, uv=.8))
    return [q.rigid('head') for q in out]


QUEM = {'esquecido': (forgotten, 5), 'bento': (smith, 3), 'zita': (spinner, 9), 'tome': (trader, 4)}
def build(name): f, seed = QUEM[name]; return f(np.random.default_rng(seed))
