"""Quem aparece no prólogo: Dona Marga com o bebê, as duas crianças do telhado, Aurel e o Cardeal Othon."""
import math
import numpy as np
import pintura
from base import BI, BONES
from pecas import *
from cravo import out_fix
from contados import habit, sleeve
from gente import FACE, OLD, X, beard, bright, bun, cuffs, hands_skin, hairline, head_skin, person, place, scalp_cap, side_frame, top, trousers, waist
from heroi import ARM, across, belt, body_part, boots, bracer, buckle, cord, eyes, hair, pauldron, set_weights, skin_part, tail
from ossos import ball, carve, join
from segundo import cape, collar, cuirass, greave, hang


def seal(c, n, r, bone, teeth=12, mat='ouro_novo'):
    """Selo do Conclave: um anel perfeito com dentes, o desenho da Roda."""
    n = unit(n); s, u, _ = frame(n); at = lambda a, k: X(c) + (s * math.cos(a) + u * math.sin(a)) * r * k; t = np.linspace(0, 2 * np.pi, 20, endpoint=False); out = []
    for k, w in ((1.0, .22), (.46, .16)): out.append(strap(X([at(a, k) for a in t]), np.tile(n, (20, 1)), r * w, r * .12, mat, closed=True, uv=1.4, line=.5))
    for i in range(teeth): a = i / teeth * 2 * np.pi; out.append(strap(X([at(a, .52), at(a, .95)]), np.tile(n, (2, 1)), r * .10, r * .08, mat, uv=1.2, line=.3)) if i % 2 == 0 else out.append(box(at(a, 1.17), X([s * math.cos(a) + u * math.sin(a), u * math.cos(a) - s * math.sin(a), n]), (r * .20, r * .20, r * .14), mat, bevel=.0, flat=True, line=.4))
    out.append(dome(X(c) + n * r * .05, n, r * .20, r * .16, 'gema', seg=10)); return [q.rigid(bone) for q in out]


# --- Dona Marga ---
MARGA = {
    'macrodetails/caucasian-female-young': .55, 'macrodetails/caucasian-female-old': .45, 'macrodetails/universal-female-young-averagemuscle-averageweight': .45, 'macrodetails/universal-female-young-averagemuscle-maxweight': .55,
    'nose/nose-width2-incr': .3, 'nose/nose-point-up': .2, 'cheek/{s}-cheek-volume-incr': .4, 'mouth/mouth-angles-up': .7, 'eyes/{s}-eye-scale-incr': .7, 'eyes/{s}-eye-height2-incr': .4, 'armslegs/{s}-lowerarm-muscle-incr': .5, 'armslegs/{s}-hand-scale-incr': .4,
}


def potter(rng):
    """Oleira: mangas arregaçadas, avental sujo de barro e o bebê enrolado, preso ao peito dela."""
    B, M = person(MARGA, 1.66, 1.03, dict(irisc='#7a5632', browc=pintura.hx('#4a2c20'), browt=.0044, tilt=-.0016, arch=.0070, hollow=.45, lines=[OLD[0], OLD[4], OLD[5], OLD[7]])); J, P = M.J, []
    pintura.FACE['soot'] = [(J['hand.r'], .13), (J['hand.l'], .13), (J['head'] + X([.050, .055, .085]), .026)]
    P += [head_skin(B, M, 2400, .19)] + eyes(B) + [hands_skin(B, M, .02, 900)]
    dress = top(B, M, 'vestido_barro', .10, off=.018, target=850, low=.03, v=.034); P += [dress] + cuffs(M, Skin.of(dress), .10, 'linho')
    arm = [BI[b + s] for s in M.el for b in ('upperarm', 'lowerarm', 'wrist', 'hand')]; trunk = body_part(B, 'body', 'pele'); trunk.f = [f for f in trunk.f if trunk.W[f].mean(0)[arm].sum() < .2]
    core = Part(dress.v, [f for f in dress.f if dress.W[f].mean(0)[arm].sum() < .2], 'vestido_barro', dress.W); H = M.wy - .10; legs = Skin.of(trunk); base_ = Skin.of(core, trunk)
    for s in M.el: P += boots(B, s, M.full, top_t=.62, k=.94)
    for a0, a1 in ((-4, 184), (176, 364)): P.append(tail(B, base_, M.c0, (0, 1, 0), a0, a1, lambda u: H, rng, mat='saia_barro', legs=legs, nu=17, nv=9, folds=4.0, depth=.018, rag=.012, gap=.008, flare=.26, stiff=.45))
    skirt = Skin.of(core, *P[-2:])
    bib = shell(B, lambda c, W: W[BI['head']] < .3 and c[2] > .0 and abs(c[0]) < .22 and M.wy - .03 < c[1] < M.neck[1] and W[BI['chest']] + W[BI['spine']] + W[BI['hips']] > .5, .030, 'avental_barro', relaxes=9, target=300, thick=.009, under=Skin.of(core), min_gap=.010, drop=lambda p: min(.150 - .070 * smooth(M.Y(.35), M.Y(.70), p[1]) - abs(p[0]), M.Y(.70) - p[1])); P.append(bib)
    over = Skin.of(core, *P[-3:]); P.append(tail(B, over, M.c0 + X([0, .010, 0]), (0, 1, 0), 22, 158, lambda u: .54 + .02 * math.sin(u * 6), rng, mat='avental_barro', legs=skirt, nu=14, nv=8, folds=1.4, depth=.008, rag=.016, gap=.006, flare=.24, stiff=.35, thick=.009))
    for sg in (1, -1): P += across(Skin.of(core, bib), [(sg * .070, M.Y(.62), .2), (sg * .092, M.Y(.80), .13), (sg * .100, M.Y(.98), .0), (sg * .070, M.Y(.80), -.12), (0, M.Y(.45), -.17), (-sg * .10, M.Y(.12), -.14)], .005, .026, 'linho', n=20)
    b1, bp, bo = belt(over, M.c0 + X([0, .014, 0]), (0, 1, 0), 22, .034, .009, 'linho', gap=.012); P.append(waist(b1))
    # Lenço na cabeça, com o nó atrás, por cima do coque.
    P += bun(B, rng); F = pintura.FACE; h = F['h'] / .235; line = hairline(B, .070); hs = Skin.of(*[q for q in P if q.mat == 'cabelo'])
    band_, o = ring_on(hs, X([0, F['eye'][1] + .078 * h, F['eye'][2] - .070 * h]), unit([0, 1, .34]), 24, gap=.003); P.append(strap(band_, o, .036 * h, .008, 'lenco_marga', closed=True, uv=1.0).rigid('head')); k = int(np.argmax(band_[:, 0])); P.append(box(band_[k] + o[k] * .014, side_frame(o[k]).T, (.034, .030, .024), 'lenco_marga', bevel=.008).rigid('head'))
    for dy, dz in ((-.052, -.020), (-.030, -.052)): q = np.linspace(band_[k] + o[k] * .012, band_[k] + o[k] * .030 + X([0, dy, dz]), 4); P.append(strap(q, np.tile(o[k], (4, 1)), X([.012, .022, .026, .020]), .006, 'lenco_marga', uv=.8).rigid('head'))
    B.blink(P); P += infant(M, Skin.of(core, bib)); return B, P


def infant(M, body):
    """Recém-nascido na manta: deitado no braço esquerdo dela, com a cabeça à esquerda. A pele dele tem a cor escolhida para o herói."""
    ax = unit(X([.94, .30, .16])); c = X([-.015, M.Y(.40), 0.]); c[2] = body.ray(X([0, c[1], .6]), X([0, 0, -1.]))[2] + .092; s, u, _ = frame(ax, (0, 0, 1)); out = []; n = 14; rows = []
    for i, (t, r) in enumerate(((-.235, .012), (-.225, .040), (-.17, .064), (-.08, .082), (.02, .090), (.09, .084), (.135, .076), (.150, .066))): x = np.linspace(0, 2 * np.pi, n, endpoint=False); k = 1 + .045 * np.sin(x * 3 + i * .9); rows.append(c + ax * t + np.outer(np.cos(x) * r * k, s) + np.outer(np.sin(x) * r * k * .92, u) + X([0, -.010 * math.cos(t * 9), 0]))
    q = loft(rows, 'manta', uv=1.1); out.append(q)
    sk = Skin.of(q)
    for t0, t1, ph in ((-.15, .06, .4), (-.05, .15, 1.5)):  # as dobras da manta cruzam o corpo
        p = X([c + ax * (t0 + (t1 - t0) * j / 9) + (s * math.cos(ph + j * .27) + u * math.sin(ph + j * .27)) * .2 for j in range(10)]); pp, oo = [], []
        for j, z in enumerate(p): m = c + ax * (t0 + (t1 - t0) * j / 9); d = unit(m - z); r = sk.ray(z, d, .4); pp.append(r if r is not None else m - d * .08); oo.append(-d)
        out.append(cord(X(pp) + X(oo) * .001, X(oo), .010, mat='manta', uv=.8))
    # Cabeça: rosto virado para cima e para a frente, dentro de um capuz da mesma manta.
    H = c + ax * .200; up = ax; f = unit(X([-.10, .50, .86]) - up * (X([-.10, .50, .86]) @ up)); sd = np.cross(up, f); R = np.stack([sd, up, f], 1)
    face = carve(lambda p: join(join(ball(p, (0, .008, 0), (.058, .066, .060)), ball(p, (0, -.022, .022), (.046, .034, .036)), .02), ball(p, (0, -.008, .060), (.0075, .0065, .009)), .010), (-.08, -.08, -.08), (.08, .09, .09), .0060, 620, 'pele_bebe', uv=2.2, line=.45); out.append(place(face, R, H)); fs = Skin.of(face)
    def on(x, y): q = fs.ray(H + R @ X([x, y, .2]), -f, .4); return q if q is not None else H + R @ X([x, y, .05])
    for sg in (1, -1):  # olhos fechados e sobrancelha rala
        q = X([on(sg * (.012 + .022 * t), .003 - .0050 * math.sin(t * math.pi)) for t in np.linspace(0, 1, 5)]); out.append(strap(q + f * .0006, np.tile(f, (5, 1)), X([.0012, .0030, .0034, .0030, .0012]), .0012, 'cilio', line=0))
    q = X([on(x, -.027 - .0018 * (1 - (x / .011) ** 2)) for x in np.linspace(-.011, .011, 5)]); out.append(strap(q + f * .0005, np.tile(f, (5, 1)), X([.0008, .0026, .0030, .0026, .0008]), .0010, 'boca_bebe', line=0))
    wrap = carve(lambda p: np.maximum(np.maximum(ball(p, (0, .006, -.006), (.080, .088, .080)), -ball(p, (0, .006, -.006), (.068, .076, .068))), -ball(p, (0, -.002, .078), (.056, .064, .058))), (-.10, -.10, -.10), (.10, .11, .09), .0062, 420, 'manta', uv=1.2); out.append(place(wrap, R, H)); return [q.rigid('chest') for q in out]


# --- As crianças ---
CRIANCA = {
    'macrodetails/caucasian-male-child': 1.0, 'macrodetails/universal-male-child-averagemuscle-averageweight': 1.0,
    'eyes/{s}-eye-scale-incr': .9, 'eyes/{s}-eye-height2-incr': .6, 'nose/nose-scale-depth-decr': .2, 'cheek/{s}-cheek-volume-incr': .4,
}


def child(rng):
    """Seis anos, modelado em tamanho de adulto; o painel reduz. A mesma malha serve aos dois meninos: a cor de pele, cabelo e túnica muda."""
    B, M = person(CRIANCA, 1.70, 1.26, dict(iris=.0088, irisc='#7a5a34', browc=pintura.hx('#2a2026'), browt=.0040, tilt=-.0010, arch=.0060, hollow=.18)); J, P = M.J, []
    P += [head_skin(B, M, 2300, .16)] + eyes(B) + [hands_skin(B, M, -.1, 900), skin_part(B, lambda c, W: any(W[BI['lowerleg' + s]] > .5 for s in M.el), 420)]
    tunic = top(B, M, 'tunica', -.06, off=.022, target=900, low=.03, neck=.085); P.append(tunic); pants = trousers(B, M, 'calca_gasta', .42, 700); P.append(pants)
    over = Skin.of(tunic, pants); P.append(tail(B, over, M.c0, (0, 1, 0), 0, 360, .17, rng, mat='tunica', legs=Skin.of(pants), nu=24, nv=5, folds=6, depth=.008, rag=.014, gap=.004, flare=.34)); b1, bp, bo = belt(Skin.of(tunic, P[-1]), M.c0 + X([0, .010, 0]), (0, 1, 0), 20, .036, .010, 'corda', gap=.006); P.append(waist(b1))
    for s in M.el: P += boots(B, s, M.full, top_t=.66, k=1.0, mat='couro', cuff=False)
    P += hair(B, rng, 'curto', n_scale=.85); B.blink(P); return B, P


def swept(locks, k=.60):
    """Franja mais curta no meio: os dois olhos ficam à vista."""
    F = pintura.FACE; h = F['h'] / .235
    for q in locks[1:]:
        c = q.v.mean(0)
        if c[2] > F['eye'][2] and abs(c[0]) < .052 * h and q.v[:, 1].min() < F['eye'][1] + .040 * h: top_ = q.v[:, 1].max(); q.v[:, 1] = top_ - (top_ - q.v[:, 1]) * k
    return locks


# --- Aurel ---
AUREL = {
    'macrodetails/caucasian-male-young': 1.0, 'macrodetails/universal-male-young-averagemuscle-averageweight': .35, 'macrodetails/universal-male-young-maxmuscle-minweight': .65, 'macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions': .9,
    'chin/chin-width-decr': .5, 'chin/chin-bones-incr': .4, 'nose/nose-width1-decr': .4, 'nose/nose-width3-decr': .5, 'nose/nose-point-width-decr': .5, 'eyes/{s}-eye-scale-incr': 1.0, 'eyes/{s}-eye-height2-incr': .7, 'eyes/{s}-eye-height1-incr': .5, 'eyes/{s}-eye-height3-incr': .6, 'cheek/{s}-cheek-volume-decr': .4, 'neck/neck-scale-horiz-decr': .2,
}


def saint(rng):
    """Santo da Espada, aos dezoito: esmalte branco com friso de ouro, tudo em par, e o anel perfeito no peito."""
    B, M = person(AUREL, 1.86, 1.02, dict(iris=.0082, irisc='#c79a35', browc=pintura.hx('#8a6428'), browt=.0046, tilt=.0030, arch=.0055, brow_up=.0205, hollow=.35), {'.R': .0168}); J, P = M.J, []; pl, au = 'esmalte', 'ouro_novo'
    P += [head_skin(B, M, 2500)] + eyes(B)
    coat = top(B, M, 'seda_branca', .90, off=.016, target=900, low=.05); P.append(coat); pants = trousers(B, M, 'calca_clara', .30, 600); P.append(pants)
    for s in M.el: P.append(shell(B, lambda c, W, s=s: M.fore(c, W, s) > .74, .0045, 'luva_clara', relaxes=1, target=560, thick=.006, min_gap=.003, uv=.9, line=.6))
    under = Skin.of(coat, pants); k = dict(over=under, upd=M.ud, neck=M.neck, nc=M.nc, elbow=M.el, lod=M.ld, ll=M.ll)
    cu = cuirass(B, k, pl, off=.038, low=M.Y(.12), dip=.030, gap=.012); P.append(cu); cs = Skin.of(cu, coat)
    P += [q.rigid('chest') if q.W is None else q for q in [collar(k, cs, 'seda_branca', H=.075, a0=112, a1=428, flare=1.30, front=.35, base=1.12, seat=False)]]
    c, n = hang(cs, 0, M.Y(.60), gap=.006); P += seal(c, n * [0, .5, 1], .062, 'chest')
    for y, w in ((.30, .110),):  # friso do peitoral, na frente e nas costas
        for f in (True, False): a = np.linspace(-1, 1, 11); q = [hang(cs, x * w, M.Y(y) - .030 * (1 - abs(x)), front=f, gap=.001) for x in a]; P.append(strap(X([p for p, _ in q]), X([n_ for _, n_ in q]), .013, .005, au, uv=.8, line=.4).rigid('chest'))
    for a0, a1, L in ((42, 86, .66), (94, 138, .66), (150, 268, .60), (272, 390, .60)): P.append(tail(B, under, M.c0, (0, 1, 0), a0, a1, L, rng, mat='seda_branca', legs=Skin.of(pants), nu=9 if L < .7 else 12, nv=8, folds=1.2, depth=.010, rag=.004, gap=.010, flare=.24, stiff=.4))
    sk = Skin.of(coat, pants, *P[-4:]); b1, bp, bo = belt(sk, M.c0 + X([0, .012, 0]), (0, 1, 0), 24, .056, .012, 'couro_claro', gap=.008); fr = bp[np.argmax(bp[:, 2])]; P.append(waist(b1)); P += seal(fr + X([0, 0, .018]), (0, 0, 1), .032, 'hips', teeth=8)
    for a0 in (2, 144):  # lâminas do quadril, em par
        t = tail(B, sk, M.c0 + X([0, -.006, 0]), (0, 1, 0), a0, a0 + 34, .25, rng, mat=pl, legs=Skin.of(pants), nu=5, nv=4, folds=0, depth=0, rag=0, gap=.022, flare=.42, thick=.012, stiff=.5); P.append(t)
    for s in M.el: P += pauldron(B, s, 3, .128, pl, au, wide=1.25) + [bracer(B, M.full, s, M.el, M.ld, M.ll, pl, .022, .24, .86)] + boots(B, s, M.full, top_t=.36, mat='bota_clara', cuff=False, k=1.0) + greave(B, s, pl)
    P.append(cape(B, Skin.of(cu, coat, *[q for q in P if q.mat == pl and q.v[:, 1].min() > M.Y(.5)]), rng, 'seda_branca', .180, M.Y(.97), 1.14, flare=.40, nu=21, nv=12, gap=.020, depth=.020, folds=3.0, rag=.004, dip=.05, drift=.08))
    for sg in (1, -1): c, n = hang(cs, sg * .118, M.Y(.90), gap=.012); P += [dome(c, n, .020, .012, au, seg=10).rigid('chest')]
    P += swept(hair(B, rng, 'curto')); B.blink(P); return B, P


# --- Cardeal Othon ---
OTHON = {
    'macrodetails/caucasian-male-old': 1.0, 'macrodetails/universal-male-old-averagemuscle-minweight': .7, 'macrodetails/universal-male-old-averagemuscle-averageweight': .3,
    'nose/nose-hump-incr': .5, 'nose/nose-scale-vert-incr': .4, 'nose/nose-width2-decr': .3, 'chin/chin-prominent-incr': .4, 'chin/chin-width-decr': .5, 'cheek/{s}-cheek-bones-incr': .6, 'cheek/{s}-cheek-volume-decr': .6, 'mouth/mouth-angles-down': .5, 'eyes/{s}-eye-scale-incr': .3, 'neck/neck-scale-vert-incr': .3,
}


def cardinal(rng):
    """Alto, seco e impecável: hábito carmim, murça, mitra em ponta e a Roda de ouro no peito."""
    B, M = person(OTHON, 1.90, 1.0, dict(irisc='#9aa6b4', browc=pintura.hx('#b9b6bf'), browt=.0046, tilt=.0085, arch=.0030, hollow=1.0, lines=OLD)); J, P = M.J, []; au = 'ouro_novo'
    P += [head_skin(B, M, 2400, .06)] + eyes(B) + [hands_skin(B, M, .70, 820)]
    h_, over, bp, bo = habit(B, M, rng, 'carmim', 'estola'); P += h_
    for s in M.el: P += boots(B, s, M.full, top_t=.74, cuff=False, k=.98) + [sleeve(M, s, .30, 1.0, .060, .118, 'carmim', .050), sleeve(M, s, .62, .97, .046, .066, 'linho_fino', .012)]
    zc = J['chest'][2]; ang = lambda p: math.atan2(p[0], p[2] - zc); dress = P[P.index(h_[0])]
    mo = shell(B, lambda c, W: W[BI['head']] < .4 and c[1] > M.wy and W[BI['chest']] + W[BI['spine']] + W[BI['upperarm.l']] + W[BI['upperarm.r']] > .5, .044, 'murca', relaxes=14, target=720, thick=.010, under=Skin.of(dress), min_gap=.026, drop=lambda p: p[1] - (M.Y(.34) + .030 * math.cos(ang(p) * 2) + .006 * math.sin(ang(p) * 16)), cuts=[(ARM(s), J['upperarm' + s] + M.ud[s] * .19, M.ud[s]) for s in M.el] + [((), X([0, M.neck[1] - .045, 0]), X([0, 1, -.35]))], uv=1.0); P.append(mo); ms = Skin.of(mo, dress)
    P.append(collar(dict(nc=M.nc), ms, 'linho_fino', H=.050, a0=96, a1=444, flare=1.18, front=.15, n=23, seat=False))
    t = np.linspace(0, 1, 21); ch = []  # corrente larga com a Roda pendurada
    for x in t: a = (x - .5) * math.pi; p, n = hang(ms, math.sin(a) * .118, M.Y(.88) - .150 * math.cos(a), gap=.008); ch.append(p)
    P.append(chain(X(ch), au, R=.0115, r=.0040, long=.006, seg=7).rigid('chest')); c, n = hang(ms, 0, M.Y(.88) - .205, gap=.012); P += seal(c, n * [0, .6, 1], .050, 'chest')
    for i in range(5): c, n = hang(ms, 0, M.Y(.86) - .052 * i, gap=.001); P.append(dome(c, n, .0085, .007, au, seg=8).rigid('chest'))
    P += mitre(B) + beard(B, rng, .80); hd = body_part(B, 'body', 'pele'); P.append(scalp_cap(B, hairline(B))); F = pintura.FACE; h = F['h'] / .235; sk = Skin(hd.v, hd.f, hd.W)
    for y, L in ((.030, .062), (.004, .058)):
        for g in range(74, 287, 14):
            if y < .01 and (g < 108 or g > 252): continue
            a = math.radians(g + rng.uniform(-3, 3)); d = X([math.sin(a), 0, math.cos(a)]); p = sk.ray(X([0, F['eye'][1] + y * h, F['eye'][2] - .075 * h]) + d * .3, -d, .4)
            if p is not None: P.append(lock(sk, p, X([0, -1, -.2]) + d * .05, L * h * rng.uniform(.9, 1.2), .030 * h, 'cabelo', gap=.006 * h, drop=.4, flick=.04, seg=4, uv=.8).rigid('head'))
    B.blink(P); return B, P


def mitre(B):
    """Mitra: duas pontas altas, faixa de ouro na testa e a Roda no meio."""
    F = pintura.FACE; h = F['h'] / .235; C = X([0, F['eye'][1] + .058 * h, F['eye'][2] - .066 * h]); up = unit(X([0, 1, -.10])); x = np.linspace(0, 2 * np.pi, 24, endpoint=False); z = np.cross((1, 0, 0), up); out = []; rr = []
    for t, rx, rz, k in ((-.02, .098, .114, 0), (0, .101, .117, 0), (.25, .106, .118, .3), (.55, .110, .108, .62), (.82, .098, .074, .88), (.97, .074, .040, 1), (1.0, .066, .028, 1)): peak = np.abs(np.sin(x)) ** 1.0; y = .265 * t * (1 - .42 * k * (1 - peak)); w = np.where(np.abs(np.sin(x)) > 0, 1 - .62 * smooth(.5, 1, t) * peak, 1); rr.append(C + (np.outer(np.cos(x) * rx * w, [1., 0, 0]) - np.outer(np.sin(x) * rz, z) * 1.0 + np.outer(y, up)) * h)
    q = loft(rr, 'mitra', caps=(False, True), uv=1.3); out.append(q); s = Skin.of(q)
    for y, w in ((.012, .026), (.050, .008)): p, o = ring_on(s, C + up * y * h, up, 26, gap=.0005); out.append(strap(p, o, w * h, .006, 'ouro_novo', closed=True, uv=1.0, line=.5))
    for sg in (1, -1):
        p = X([s.ray(C + up * y * h + X([0, 0, sg * .4]), X([0, 0, -sg * 1.]), .6) for y in np.linspace(.055, .235, 6)]); out.append(strap(p, np.tile(X([0, .3, sg * 1.]), (6, 1)), .018 * h, .005, 'ouro_novo', uv=.8, line=.4))
    c = s.ray(C + up * .125 * h + X([0, 0, .4]), X([0, 0, -1.]), .6); out += seal(c + X([0, 0, .006]), (0, .25, 1), .036 * h, 'head', teeth=10); return [q.rigid('head') for q in out]


QUEM = {'marga': (potter, 51), 'crianca': (child, 53), 'aurel': (saint, 55), 'othon': (cardinal, 57)}
def build(name): f, seed = QUEM[name]; return f(np.random.default_rng(seed))
