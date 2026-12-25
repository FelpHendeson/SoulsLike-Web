"""Os contados do Ossuário: Ossário, Lanceiro das Costelas, Acólita da Contagem, Porta-Osso e Sóror Catraca. Osso limpo, numerado e amarrado por alguém."""
import math
import numpy as np
import pintura
from base import BI, BONES
from pecas import *
from gente import hands_skin, person, place, side_frame, top, trousers, waist
from heroi import across, belt, body_part, boots, bracer, buckle, cord, pauldron, set_weights, spindle, tail
from ossos import SIDES, arm_bones, ball, bar, bone, cage, carve, hand_bones, hood, join, leg_bones, lined, pelvis, skull, slim, trunk_part
from ossuario import hung, tapered

X = np.array
CLARO = {'osso_poco': 'osso_claro', 'osso_cranio': 'cranio_contado'}


def counted(P):
    for q in P: q.mat = CLARO.get(q.mat, q.mat)
    return P
def at_bone(name): W = np.zeros(len(BONES)); W[BI[name]] = 1; return W
def flap(B, M, skin, legs, a0, a1, L, rng, mat, dy=-.030, **kw):
    kw = {**dict(nu=10, nv=6, folds=1.8, depth=.012, rag=.040, gap=.005, flare=.11), **kw}; return tail(B, skin, M.c0 + X([0, dy, 0]), (0, 1, 0), a0, a1, lambda u: L + .03 * math.sin(u * 6), rng, mat=mat, legs=legs, **kw)


def candle(c, h, r, b, lean=(0, 0, 0)):
    """Toco de vela com a cera escorrida e a chama."""
    d = unit(X([0, 1, 0]) + X(lean)); s, u, _ = frame(d, (0, 0, 1)); w = loft([ellipse(c + d * h * t, s, u, r * k, r * k, 6, start=t) for t, k in ((0, 1.35), (.12, 1.05), (.55, .92), (.95, 1.0), (1.0, .70))], 'cera', uv=1.0, line=.6)
    f = loft([ellipse(c + d * (h + z * r), s, u, r * k, r * k, 5) for z, k in ((.3, .16), (.9, .46), (1.7, .30), (2.9, .02))], 'gema', uv=.8, line=0); return [w.rigid(b), f.rigid(b)]


def rack(M, trunk, n, r, gap, mat='osso_roupa', stop=.42, y1=.90, y0=.22, fall=.075):
    """Costelas de bicho grande amarradas por fora do tronco."""
    J, out = M.J, []; mid = {}
    def axis(y):
        k = round(y, 3)
        if k not in mid: a, b = trunk.ray(X([0, y, -.6]), X([0, 0, 1.]), 1.2), trunk.ray(X([.05, y, .7]), X([0, 0, -1.]), 1.2); mid[k] = (a[2] + b[2]) / 2 if a is not None and b is not None else J['chest'][2]
        return mid[k]
    for i in range(n):
        yy = M.Y(y1 + (y0 - y1) * i / (n - 1))
        for sg in (1, -1):
            q, last = [], .14
            for a in np.linspace(math.pi * .95, stop + .05 * i, 9):
                o = X([math.sin(a) * sg, 0, math.cos(a)]); f = (math.cos(a) + 1) / 2; y = yy - fall * math.sin(min(1, f * 1.25) * math.pi / 2) + .024 * smooth(.78, 1, f); c = X([0, y, axis(y)]); p = trunk.ray(c + o * .45, -o, .45); last = min(np.linalg.norm(p - c), last * 1.25) if p is not None else last; q.append(c + o * (last + gap))
            q = X(q); q[1:-1] = (q[:-2] + q[1:-1] * 2 + q[2:]) / 4; o = unit((q - X([0, 0, axis(yy)])) * [1, 0, 1]); t = np.linspace(0, 1, 9); out.append(tapered(q, o, r * (.82 + .32 * np.sin(np.clip(t * 1.1, 0, 1) * math.pi)) * np.where(t > .95, .45, 1), mat, flat=.8).rigid('chest' if i < n - 1 else 'spine'))
    return out


def horn(c, d, L, r, mat='osso_roupa', bend=(0, 0, 0), seg=5):
    d = unit(d); t = np.linspace(0, 1, seg); p = X([c + d * L * k + X(bend) * k * k for k in t]); return tapered(p, np.tile(unit(np.cross(d, (.3, .1, 1))), (seg, 1)), r * (1 - t) ** .7 + .002, mat, flat=.85, sides=5)


# --- Ossário ---
OSSARIO = {'macrodetails/caucasian-male-young': 1.0, 'macrodetails/universal-male-young-averagemuscle-minweight': .8, 'macrodetails/universal-male-young-minmuscle-minweight': .2, 'torso/torso-scale-horiz-incr': .55, 'armslegs/{s}-hand-scale-incr': .4}
def ossary(rng):
    """Esqueleto remontado e numerado: ficha grande no peito, corda nas juntas e uma ombreira de osso."""
    B, M = person(OSSARIO, 1.80, 1.12, {}, {'.R': .0165}, stoop=.030); J, P = M.J, []; torso = trunk_part(B); trunk = Skin.of(torso); hips = slim(torso); legs = slim(body_part(B, 'body', 'pele'))
    P += skull(B, jaw=(.0, .006, .05), eye='gema') + cage(B, M, trunk, {(5, 1)}) + [pelvis(B, M)]
    for S, s, _ in SIDES: P += arm_bones(B, M, s) + hand_bones(B, M, S, s, 1.12, k=1.05) + leg_bones(B, M, s, S)
    P += [flap(B, M, hips, legs, 40, 140, .44, rng, 'manto_cinza'), flap(B, M, hips, legs, 206, 334, .52, rng, 'manto_cinza', nu=12)]
    b1, bp, bo = belt(hips, M.c0 + X([0, -.028, 0]), (.06, 1, .04), 18, .050, .012, 'couro_escuro', gap=.008); P.append(waist(b1)); H = X([.5 if b in ('hips', 'spine') else 0. for b in BONES])
    for i in range(0, 18, 3):
        if bp[i][2] < .06: P += hung(bp[i] + bo[i] * .006, bo[i], H, w=.034, L=.062, drop=.016)
    # Colar de corda com a ficha de registro.
    nc = M.nc + X([0, -.004, 0]); a = np.linspace(0, 2 * np.pi, 16, endpoint=False); neck = X([nc + X([math.cos(x) * .120, .012 - .085 * smooth(0, 1, math.sin(x)), math.sin(x) * .115 + .012]) for x in a]); P.append(cord(neck, unit((neck - nc) * [1, 0, 1]), .0085, closed=True, uv=.8).rigid('chest')); k = int(np.argmax(neck[:, 2])); P += hung(neck[k] + X([0, -.004, .008]), X([0, 0, 1.]), at_bone('chest'), w=.082, L=.125, drop=.014)
    # Juntas amarradas: cotovelo, joelho e a primeira costela.
    for s in M.el:
        for c, ax, r, b in ((M.el[s] + M.ld[s] * .040, M.ld[s], .027, 'lowerarm' + s), (J['lowerleg' + s] + X([0, -.055, 0]), X([0, 1., 0]), .034, 'lowerleg' + s)):
            u, w, d = frame(ax)
            for z in (-.012, .006): e = ellipse(c + d * z, u, w, r, r, 8); P.append(cord(e, unit(e - c), .0072, 'tira_crua', closed=True, sides=4, uv=.7).rigid(b))
    # Ombreira: a bacia de alguém, com três pontas.
    P += pauldron(B, '.r', 2, .122, 'osso_roupa', 'couro_escuro', wide=1.15); sh = J['upperarm.r']; w = {'upperarm.r': .55, 'chest': .45}
    for dz, L in ((-.050, .100), (.0, .145), (.050, .105)): P.append(set_weights(horn(sh + X([-.018, .098, dz]), X([-.55, 1, dz * 4]), L, .020, bend=(.035, 0, 0)), w))
    return B, counted(P)


# --- Lanceiro das Costelas ---
LANCEIRO = {'macrodetails/caucasian-male-young': 1.0, 'macrodetails/universal-male-young-averagemuscle-averageweight': .5, 'macrodetails/universal-male-young-averagemuscle-minweight': .5, 'torso/torso-scale-horiz-incr': .7, 'torso/torso-vshape-incr': .5}
def lancer(rng):
    """Alto e estreito, com a caixa de um bicho por armadura e uma crista de costelas nas costas."""
    B, M = person(LANCEIRO, 1.90, 1.04, {}, {'.R': .0175, '.L': .0175}); J, P = M.J, []; torso = trunk_part(B); trunk = Skin.of(torso); hips = slim(torso); legs = slim(body_part(B, 'body', 'pele'))
    P += skull(B, jaw=(.0, .002, .0), eye='gema', target=900) + cage(B, M, trunk, hidden=(1, 2, 3, 4, 5, 6)) + [pelvis(B, M)]
    for S, s, _ in SIDES: P += arm_bones(B, M, s) + hand_bones(B, M, S, s, 1.0, claw=False, k=1.08) + leg_bones(B, M, s, S)
    vest = shell(B, lambda c, W: W[BI['head']] < .3 and M.wy - .02 < c[1] < M.neck[1] - .03 and W[BI['chest']] + W[BI['spine']] + W[BI['hips']] > .6, .004, 'couro_escuro', relaxes=8, target=300, thick=.008, cuts=[((), X([0, M.neck[1] - .085, 0]), X([0, 1, -.25])), ((), X([0, M.wy + .02, 0]), X([0, -1, 0]))]); P.append(vest); body = Skin.of(vest, torso)
    P += rack(M, body, 5, .0215, .012)
    # Crista: costelas compridas que saem da coluna, abertas em leque.
    for i, (t, a, L) in enumerate(((.98, .62, .30), (.80, .85, .36), (.62, 1.08, .33), (.44, 1.30, .26))):
        bk = trunk.ray(X([0, M.Y(t), -.6]), X([0, 0, 1.]))
        for sg in (1, -1): P.append(horn(bk + X([sg * .030, 0, .0]), X([sg * math.sin(a), math.cos(a) * .9, -.55]), L, .0175, bend=X([-sg * .05, .10, .02])).rigid('chest'))
    # Elmo: tampa de crânio de bicho com dois chifres para trás.
    F = pintura.FACE; h = F['h'] / .235; C = X([0, F['eye'][1], F['eye'][2]]); f = lambda p: np.maximum(np.maximum(ball(p, (0, .046, -.070), (.089, .086, .105)), -ball(p, (0, .040, -.070), (.077, .073, .093))), .030 - .10 * np.abs(p[..., 0]) - p[..., 1] - np.maximum(0, -p[..., 2] - .06) * .5)
    cap = carve(f, (-.11, -.06, -.20), (.11, .15, .06), (.0044), 700, 'osso_roupa', uv=1.4, line=.8); cap.v = cap.v * h + C; P.append(cap.rigid('head')); P.append(horn(C + X([0, .062, .028]) * h, X([0, .35, 1]), .070, .015).rigid('head'))
    for sg in (1, -1): P.append(horn(C + X([sg * .066, .062, -.060]) * h, X([sg * 1, .55, -.7]), .185, .021, bend=X([-sg * .035, .085, -.02])).rigid('head'))
    for s in M.el: P += pauldron(B, s, 3, .112, 'osso_roupa', 'couro_escuro', wide=1.1) + [bracer(B, M.full, s, M.el, M.ld, M.ll, 'couro_vigia', .002, .24, .84)]
    for s in M.el:  # caneleira de osso
        kn, an = J['lowerleg' + s], J['foot' + s]; f_ = unit((J['toes' + s] - an) * [1, 0, 1]); a_ = kn + (an - kn) * .06 + f_ * .046; b_ = kn + (an - kn) * .86 + f_ * .040; t = np.linspace(0, 1, 5); P.append(tapered(a_ + np.outer(t, b_ - a_) + np.outer(np.sin(t * math.pi) * .010, f_), np.tile(f_, (5, 1)), (.036, .046, .040, .034, .020), 'osso_roupa', flat=.45).rigid('lowerleg' + s))
    P += [flap(B, M, hips, legs, 48, 132, .56, rng, 'manto_cinza'), flap(B, M, hips, legs, 190, 350, .74, rng, 'manto_cinza', nu=14, folds=2.6, flare=.22)]; b1, bp, bo = belt(hips, M.c0 + X([0, -.024, 0]), (0, 1, 0), 18, .058, .012, 'couro_escuro', gap=.010); P.append(waist(b1)); H = X([.5 if b in ('hips', 'spine') else 0. for b in BONES])
    for i in range(0, 18, 3): P += hung(bp[i] + bo[i] * .006, bo[i], H, w=.032, L=.058, drop=.016) if abs(bp[i][0]) > .07 else []
    return B, counted(P)


# --- Hábito: a Acólita e a Sóror usam o mesmo corte ---
def sleeve(M, s, t0, t1, r0, r1, mat, droop=.06):
    """Manga larga que cai do antebraço."""
    c0, d = M.el[s], M.ld[s]; dn = unit(X([0, -1, 0]) - d * (-d[1])); sd = np.cross(d, dn); rr = []
    for t in np.linspace(0, 1, 6):
        k = smooth(0, 1, t); c = c0 + d * M.ll * (t0 + (t1 - t0) * t) + dn * droop * k; r = r0 + (r1 - r0) * k; rr.append(X([c + dn * math.cos(x) * r * (1.35 if math.cos(x) > 0 else .75) + sd * math.sin(x) * r * .82 + d * .035 * k * math.cos(x) for x in np.linspace(0, 2 * np.pi, 12, endpoint=False)]))
    q = loft(rr, mat, caps=(False, False), uv=1.0); q.e = np.concatenate([np.full(12, (1 - i / 5) * .2) for i in range(6)]); return lined(q.rigid('lowerarm' + s), .006)


def habit(B, M, rng, mat, scap, wide=1.0):
    J = M.J; P = []; dress = top(B, M, mat, .60, off=.018, target=700, low=.03); P.append(dress); trunk = body_part(B, 'body', 'pele'); arm = [BI[b + s] for s in M.el for b in ('upperarm', 'lowerarm', 'wrist', 'hand')]; trunk.f = [f for f in trunk.f if trunk.W[f].mean(0)[arm].sum() < .2]; legs = Skin.of(trunk); core = Part(dress.v, [f for f in dress.f if dress.W[f].mean(0)[arm].sum() < .2], mat, dress.W); base = Skin.of(core, trunk); H = M.wy - .020
    for a0, a1 in ((-4, 184), (176, 364)): P.append(tail(B, base, M.c0, (0, 1, 0), a0, a1, lambda u: H, rng, mat=mat, legs=legs, nu=17, nv=9, folds=4.0, depth=.020, rag=.030, gap=.008, flare=.20 * wide, stiff=.42))
    over = Skin.of(core, *P[-2:])
    for a0, a1, L in ((62, 118, .80), (246, 294, .82)): P.append(tail(B, over, M.c0 + X([0, .02, 0]), (0, 1, 0), a0, a1, lambda u, L=L: L * H, rng, mat=scap, legs=over, nu=7, nv=9, folds=.6, depth=.006, rag=.020, gap=.012, flare=.20 * wide, tag='conta'))
    for front in (True, False):  # o escapulário sobe até a gola
        z = 1. if front else -1.; ys = np.linspace(M.wy + .015, M.Y(.93), 6); hit = lambda y: next(r for r in (over.ray(X([dx, y + dy, z * .6]), X([0, 0, -z]), 1.2) for dy in (0, .01, -.01, .03, -.03, .06, -.06) for dx in (0, .02, -.02)) if r is not None); q = X([[0, y, hit(y)[2] + z * .010] for y in ys]); P.append(strap(q, np.tile(X([0, 0, z]), (6, 1)), X([.150, .146, .142, .138, .130, .118]), .009, scap, uv=1.0, tag='conta').rigid('chest'))
    b1, bp, bo = belt(Skin.of(core, *P[-4:]), M.c0 + X([0, .016, 0]), (0, 1, 0), 20, .050, .012, 'couro_escuro', gap=.010); P.append(waist(b1)); return P, over, bp, bo


ACOLITA = {'macrodetails/caucasian-female-young': 1.0, 'macrodetails/universal-female-young-averagemuscle-minweight': .4, 'macrodetails/universal-female-young-minmuscle-minweight': .6}
def acolyte(rng):
    """Devota magra, com o capuz pesado e cinco velas acesas na cabeça."""
    B, M = person(ACOLITA, 1.70, 1.12, {}, {'.R': .0140}, stoop=.035); J, P = M.J, []; P += skull(B, jaw=(0, .002, 0), eye='gema', target=700)
    h_, over, bp, bo = habit(B, M, rng, 'habito', 'escapulario'); P += h_
    for S, s, _ in SIDES: P += hand_bones(B, M, S, s, 1.10, k=.95) + [sleeve(M, s, .35, 1.02, .056, .105, 'habito', .040)] + [q for q in arm_bones(B, M, s) if q.W[0][BI['lowerarm' + s]] > .5]
    q = hood(B, M, rng); q[0].mat = 'veu'; P += q; hs = Skin.of(q[0]); F = pintura.FACE; h = F['h'] / .235; C = X([0, F['eye'][1] + .05 * h, F['eye'][2] - .075 * h])
    for g, up, L, r in ((0, .95, .085, .0145), (48, .85, .062, .0135), (-48, .85, .070, .0135), (104, .80, .046, .0130), (-104, .80, .054, .0130)): a = math.radians(g); d = unit(X([math.sin(a) * .75, up, math.cos(a) * .75])); c = hs.ray(C + d * .4, -d, .5); P += candle(c - d * .006, L * h, r * h, 'head', lean=(math.sin(a) * .16, 0, math.cos(a) * .16))
    H = X([.5 if b in ('hips', 'spine') else 0. for b in BONES])
    for i in range(0, 20, 2): P += hung(bp[i] + bo[i] * .008, bo[i], H, w=.030, L=.054 + .02 * (i % 4 == 0), drop=.014 + .012 * (i % 4 == 0)) if abs(bp[i][0]) > .085 else []
    return B, counted(P)


# --- Porta-Osso ---
PORTA = {'macrodetails/caucasian-male-young': .5, 'macrodetails/caucasian-male-old': .5, 'macrodetails/universal-male-young-maxmuscle-averageweight': .4, 'macrodetails/universal-male-young-maxmuscle-maxweight': .6, 'torso/torso-scale-horiz-incr': 1.0, 'torso/torso-vshape-incr': .6, 'armslegs/{s}-upperarm-shoulder-muscle-incr': .8, 'armslegs/{s}-lowerarm-muscle-incr': .9, 'armslegs/{s}-hand-scale-incr': 1.0, 'neck/neck-scale-horiz-incr': .8}
def bearer(rng):
    """Carregador enorme e curvado: saco na cabeça, uma gaveta do arquivo por costela e o Fuso Rachado no alto do fardo."""
    B, M = person(PORTA, 1.88, .92, {}, {'.R': .0270, '.L': .0270}, stoop=.075); J, P = M.J, []; P.append(hands_skin(B, M, .55, 700)); P[-1].mat = 'pele_cinza'
    shirt = top(B, M, 'camisa_carga', .22, off=.020, target=800); P.append(shirt); pants = trousers(B, M, 'gibao', .40, 600); P.append(pants)
    for s in M.el: P += boots(B, s, M.full, top_t=.40, mat='couro_escuro', k=1.14, wide=1.12) + [shell(B, lambda c, W, s=s: .12 < M.fore(c, W, s) < .82, .008, 'atadura', relaxes=3, target=180, thick=.006)]
    # Saco amarrado no pescoço, com um buraco só.
    F = pintura.FACE; h = F['h'] / .235; C = X([0, F['eye'][1], F['eye'][2]]); f = lambda p: join(ball(p, (0, .012, -.062), (.093, .128, .112)), bar(p, (.012, .10, -.08), (.030, .165, -.10), .040, .016), .05) + .0040 * np.sin(p[..., 1] * 70 + np.sin(p[..., 0] * 40) * 2) * (p[..., 1] < 0)
    sack = carve(f, (-.12, -.15, -.20), (.12, .20, .08), .0062, 620, 'saco', uv=1.5); sack.v = sack.v * h + C; P.append(sack.rigid('head')); hs = Skin.of(sack); e = hs.ray(C + X([-.026 * h, .004, .3]), X([0, 0, -1.])); P += [dome(e + X([0, 0, -.003]), (-.1, 0, 1), .024 * h, .004, 'vazio', seg=9).rigid('head'), dome(e + X([0, 0, .000]), (-.1, 0, 1), .0095 * h, .008, 'gema', seg=7).rigid('head')]
    pth, o = ring_on(hs, C + X([0, -.092 * h, -.062 * h]), (0, 1, .1), 14, gap=.002); P.append(cord(pth, o, .010, closed=True).rigid('head'))
    body = Skin.of(shirt, pants); over = body
    P.append(flap(B, M, body, Skin.of(pants), 24, 156, .56, rng, 'avental', dy=.0, nu=13, folds=1.2, rag=.05)); P += [flap(B, M, body, Skin.of(pants), 176, 364, .50, rng, 'manto_cinza', dy=.0, nu=15, folds=3)]
    b1, bp, bo = belt(Skin.of(shirt, pants, *P[-2:]), M.c0 + X([0, .010, 0]), (0, 1, 0), 22, .080, .014, 'couro_escuro', gap=.006); P += [waist(b1)]; k = int(np.argmax(bp[:, 2])); P.append(waist(buckle(bp[k] + X([0, 0, .016]), (0, 0, 1), (0, 1, 0), .085, .088, 'ferro_velho', t=.009)))
    for sg in (1, -1): P += across(body, [(sg * .12, M.Y(1.02), -.10), (sg * .125, M.Y(1.02), .04), (sg * .125, M.Y(.80), .2), (sg * .13, M.Y(.45), .2), (sg * .17, M.Y(.12), .08)], .006, .056, 'couro', n=18, buckle_at=9)
    # Fardo: armação de paus, gavetas tortas e o que não coube nelas.
    bk = body.ray(X([0, M.Y(.60), -.8]), X([0, 0, 1.])); z0 = bk[2] - .020; y0 = M.Y(-.05); out = []
    for sg in (1, -1): out.append(bone(X([sg * .175, y0 - .02, z0]), X([sg * .200, M.Y(1.75), z0 - .10]), .018, .022, mat='madeira'))
    for i, (y, w, hh, d, a, dx) in enumerate(((.10, .44, .16, .24, .05, .0), (.42, .50, .18, .27, -.07, .015), (.80, .46, .17, .26, .09, -.02), (1.16, .52, .19, .28, -.05, .02))):
        R = X([[math.cos(a), math.sin(a), 0], [-math.sin(a), math.cos(a), 0], [0, 0, 1]]); c = X([dx, M.Y(y), z0 - .02 - d / 2 - .025 * i]); out.append(box(c, R, (w, hh, d), 'gaveta', bevel=.008, uv=.8, flat=True))
        for sx in (-.25, .25): out += [box(c + X([sx * w, 0, -d / 2 - .004]) @ np.eye(3), R, (w * .42, hh * .72, .012), 'cabo_claro', bevel=.003, flat=True, uv=.8), dome(c + X([sx * w, -.01, -d / 2 - .010]), (0, 0, -1), .016, .012, 'ferro_velho')]
        out.append(box(c + X([(w / 2 + .004) * (1 if i % 2 else -1), 0, 0]), R, (.010, hh * .7, d * .75), 'papel', bevel=.001, uv=.7))
    ty = M.Y(1.42); zc = z0 - .24
    for x, z, rr in ((-.16, .02, .072), (.05, -.05, .078), (.18, .03, .068)):  # crânios soltos, vistos de longe
        c = X([x, ty + rr * .7, zc + z]); out.append(loft([ellipse(c + X([0, yy * rr, dz * rr]), (1, 0, 0), (0, 0, 1), rr * w, rr * d, 8) for yy, w, d, dz in ((-1.0, .45, .5, .25), (-.55, .62, .85, .12), (.1, .92, 1.12, 0), (.65, .72, .86, -.05), (.98, .18, .2, -.05))], 'osso_claro', uv=1.0)); out += [dome(c + X([sx * rr * .36, -.02 * rr, rr * 1.0]), (sx * .3, 0, 1), rr * .26, .004, 'vazio', seg=6) for sx in (-1, 1)]
    for x, z, a, b, L in ((-.23, -.04, -.55, -.1, .42), (-.10, -.09, -.25, -.4, .50), (.13, -.08, .30, -.3, .46), (.24, -.02, .62, .0, .40), (-.02, .07, -.05, .15, .34)): c = X([x, ty - .06, zc + z]); out.append(bone(c, c + unit(X([a, 1, b])) * L, .014, .026, mat='osso_claro'))
    c = X([.0, ty + .30, zc + .01]); out += spindle(c, X([.14, 1, .05]), .62, .058, 'fio_claro'); out.append(loft([ellipse(c + X([.14, 1, .05]) * y, (1, 0, 0), (0, 0, 1), r, r, 7) for y, r in ((-.085, .0665), (.0, .0700), (.050, .0655))], 'gema', caps=(False, False), uv=.8, line=0))
    for y in (.26, .98): pth = X([(x * .275, M.Y(y), z0 - .15 + z * .175) for x, z in ((1, 1), (1, -1), (0, -1.08), (-1, -1), (-1, 1))]); out.append(cord(pth, unit((pth - [0, M.Y(y), z0 - .15]) * [1, 0, 1]), .011))
    P += [q.rigid('chest') for q in out]; H = X([.5 if b in ('hips', 'spine') else 0. for b in BONES])
    for i in range(1, 22, 3): P += hung(bp[i] + bo[i] * .010, bo[i], H, w=.042, L=.080, drop=.020) if abs(bp[i][0]) > .10 else []
    P += pauldron(B, '.r', 3, .150, 'osso_roupa', 'ferro_velho', wide=1.3) + pauldron(B, '.l', 2, .146, 'osso_roupa', 'ferro_velho', wide=1.3)
    return B, counted(P)


# --- Sóror Catraca ---
CATRACA = {'macrodetails/caucasian-female-old': .5, 'macrodetails/caucasian-female-young': .5, 'macrodetails/universal-female-young-averagemuscle-minweight': .7, 'macrodetails/universal-female-young-minmuscle-minweight': .3, 'torso/torso-scale-horiz-incr': .3, 'neck/neck-scale-vert-incr': .5, 'armslegs/{s}-hand-scale-incr': .8}
def gear(c, R, r, teeth, thick, mat, hole=.62, tooth=.13):
    """Roda de catraca: dentes todos virados para o mesmo lado, raios e furo no meio."""
    out = []; n = teeth * 2; rings = []; ang = np.linspace(0, 2 * np.pi, n, endpoint=False); ro = X([r * (1 + tooth) if i % 2 else r for i in range(n)]); a2 = ang + np.where(np.arange(n) % 2 == 1, -.55 * np.pi / teeth, 0)
    for rad, z in ((r * hole, thick), (ro, thick * .7), (ro, -thick * .7), (r * hole, -thick)): k = np.broadcast_to(rad, n); rings.append(np.stack([np.cos(a2) * k, np.sin(a2) * k, np.full(n, z)], 1))
    q = loft(rings + rings[:1], mat, caps=(False, False), uv=1.0, line=.8); q.flat = True; out.append(q); m = max(4, teeth // 3)
    for i in range(m): a = i / m * 2 * np.pi + .2; d = X([math.cos(a), math.sin(a), 0]); out.append(bone(d * r * .16, d * r * hole * 1.04, r * .040, r * .070, mat=mat))
    out.append(loft([ellipse((0, 0, z), (1, 0, 0), (0, 1, 0), r * k, r * k, 8) for z, k in ((-thick * 1.5, .12), (-thick, .20), (thick, .20), (thick * 1.5, .12))], mat, uv=1.0))
    for p in out: p.v = p.v @ X(R).T + c; fix(p)
    return out


def nun(rng):
    """Freira alta de véu largo. O rosto é uma placa lisa de osso com a conta riscada; atrás da cabeça gira a roda dentada."""
    B, M = person(CATRACA, 1.84, 1.02, {}, {'.R': .0165}, stoop=.020); J, P = M.J, []; F = pintura.FACE; h = F['h'] / .235; C = X([0, F['eye'][1], F['eye'][2]])
    # Rosto: placa sem olhos nem boca, com a rachadura acesa no meio.
    f = lambda p: join(np.maximum(ball(p, (0, -.010, -.050), (.074, .108, .078)), -.02 - p[..., 2]), bar(p, (0, .020, .020), (0, -.030, .030), .010, .008), .025)
    face = carve(f, (-.10, -.13, -.03), (.10, .12, .06), .0050, 700, 'placa_conta', uv=2.6, line=.7); face.v = face.v * h + C; P.append(face.rigid('head')); fs = Skin.of(face)
    crack = [(.004, .084), (-.012, .060), (.010, .034), (-.006, .004), (.012, -.030), (.002, -.062)]; q = X([fs.ray(C + X([x * h, y * h, .3]), X([0, 0, -1.])) for x, y in crack]); P.append(strap(q + X([0, 0, .0010]), np.tile(X([0, 0, 1.]), (6, 1)), X([.004, .010, .008, .011, .008, .003]) * h, .0025, 'gema', line=0).rigid('head'))
    h_, over, bp, bo = habit(B, M, rng, 'habito_soror', 'escapulario', 1.30); P += h_
    for S, s, _ in SIDES: P += hand_bones(B, M, S, s, 1.45, k=.95) + [sleeve(M, s, .30, 1.06, .062, .165, 'habito_soror', .075), sleeve(M, s, .55, .98, .045, .075, 'escapulario', .02)] + [q for q in arm_bones(B, M, s) if q.W[0][BI['lowerarm' + s]] > .5]
    # Touca justa e o véu armado, largo como um telhado.
    g = lambda p: np.maximum(np.maximum(ball(p, (0, .004, -.062), (.094, .132, .112)), -ball(p, (0, .004, -.062), (.084, .122, .102))), -ball(p, (0, -.008, .070), (.066, .092, .090)))
    wim = carve(g, (-.11, -.14, -.19), (.11, .15, .07), .0062, 420, 'escapulario', uv=1.2); wim.v = wim.v * h + C; P.append(wim.rigid('head')); nu, nv = 17, 9; ph = rng.uniform(0, 6)
    def pos(u, v):
        a = (u - .5) * 2 * 1.92; w = smooth(0, 1, v); y = .150 - .30 * v - .36 * v * v; r = .094 + .125 * math.sin(min(1, v * 1.5) * math.pi / 2) + .060 * v + .013 * math.sin(u * 26 + ph) * v; flat = .92 + .10 * v; return C + X([math.sin(a) * r * 1.12, y + .030 * abs(math.sin(a)) ** 3 * (1 - v), -.062 - math.cos(a) * r * flat]) * h
    W = lambda p, u, v: at_bone('head') * (1 - smooth(.25, .80, v)) + at_bone('chest') * smooth(.25, .80, v); P.append(sheet(pos, nu, nv, .008, 'veu_soror', W, lambda u: X([math.sin((u - .5) * 3.84), .1, -math.cos((u - .5) * 3.84)]), uv=1.0)); top_ = loft([X([C + X([math.sin(a) * r * 1.12, y, -.062 - math.cos(a) * r * .92]) * h for a in np.linspace(-math.pi, math.pi, 16, endpoint=False)]) for r, y in ((.096, .150), (.088, .176), (.050, .192), (.004, .196))], 'veu_soror', caps=(False, True), uv=1.0); P.append(fix(top_).rigid('head'))
    # Roda dentada: a auréola dela.
    P += [q.rigid('head') for q in gear(C + X([0, .070, -.205]) * h, np.eye(3), .215 * h, 14, .010, 'osso_claro', hole=.80)]
    # Rosário de caveirinhas: do pescoço até o cinto.
    sk = Skin.of(*P[-30:], *h_); a = np.linspace(0, 1, 23)
    for i, t in enumerate(a):
        x = math.sin((t - .5) * 2 * math.pi * .5) * .105; y = M.Y(.98) - .40 * math.cos((t - .5) * math.pi) ** .8; p = over.ray(X([x, y, .7]), X([0, 0, -1.])); p = p if p is not None else X([x, y, .13]); big = i == 11; r = .030 if big else .0150; b = 'chest' if y > M.wy else 'hips'; P.append(loft([ellipse(p + X([0, yy * r, r * .8 + .012]), (1, 0, 0), (0, 0, 1), r * w, r * w, 6) for yy, w in ((-1, .4), (-.4, .75), (.2, 1.0), (.8, .65), (1, .2))], 'osso_claro', uv=.9, line=.6).rigid(b))
    H = X([.5 if b in ('hips', 'spine') else 0. for b in BONES])
    for i in range(20): P += hung(bp[i] + bo[i] * .010, bo[i], H, w=.038, L=.074 + .03 * (i % 3 == 0), drop=.016 + .030 * (i % 2)) if abs(bp[i][0]) > .085 else []
    return B, counted(P)


QUEM = {'ossario': (ossary, 31), 'lanceiro': (lancer, 33), 'acolita': (acolyte, 35), 'portaosso': (bearer, 37), 'catraca': (nun, 41)}
def build(name): f, seed = QUEM[name]; return f(np.random.default_rng(seed))
