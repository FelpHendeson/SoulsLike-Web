"""Cravo, o Carcereiro que Não Subiu."""
import math
import numpy as np
import base
import pintura
from base import BI, BONES
from pecas import *
from heroi import ARM, LEG, belt, body_part, boots, buckle, clean, eyes, face_landmarks, hair, limb_folds, ragged, scale_head, skin_part, tail

TARGETS = {
    'macrodetails/caucasian-male-young': .55, 'macrodetails/caucasian-male-old': .45, 'macrodetails/universal-male-young-maxmuscle-averageweight': .7, 'macrodetails/universal-male-young-maxmuscle-maxweight': .3,
    'torso/torso-scale-horiz-incr': .8, 'torso/torso-vshape-incr': .5, 'torso/torso-muscle-pectoral-incr': .5, 'torso/torso-muscle-dorsi-incr': .7, 'armslegs/{s}-upperarm-shoulder-muscle-incr': .8, 'armslegs/{s}-upperarm-muscle-incr': .8, 'armslegs/{s}-lowerarm-muscle-incr': .8,
    'armslegs/{s}-upperarm-scale-horiz-incr': .4, 'armslegs/{s}-upperarm-scale-depth-incr': .4, 'armslegs/{s}-lowerarm-scale-horiz-incr': .4, 'armslegs/{s}-lowerarm-scale-depth-incr': .4, 'armslegs/{s}-hand-scale-incr': 1.0,
    'neck/neck-scale-horiz-incr': .8, 'neck/neck-scale-depth-incr': .5, 'chin/chin-width-incr': .5, 'chin/chin-prominent-incr': .5, 'chin/chin-bones-incr': .5, 'nose/nose-hump-incr': .4, 'nose/nose-width2-incr': .3, 'cheek/{s}-cheek-volume-decr': .6, 'cheek/{s}-cheek-bones-incr': .5,
    'eyes/{s}-eye-height2-incr': .35, 'eyes/{s}-eye-scale-incr': .35, 'forehead/forehead-nubian-incr': .2,
}


def build(rng):
    B = base.Body(TARGETS, 1.84); scale_head(B, .96)
    B.v[:, [0, 2]] *= 1 + .13 * (1 - B.W[:, [BI['head']]] * .75)  # corpo mais largo que o de uma pessoa comum
    # Costas curvas: cabeça à frente e ombros pesados.
    B.v = B.v + np.array([0, -.012, .032]) * smooth(1.36, 1.56, B.v[:, 1])[:, None] * (1 - np.clip(B.W[:, [BI['lowerarm.l'], BI['lowerarm.r'], BI['hand.l'], BI['hand.r']]].sum(1), 0, 1))[:, None]
    for S in ('.R', '.L'): B.grip(S, .029)  # o cabo mais a luva
    B.make_joints(); J = B.J; X = np.array; P = []; full = Skin.of(body_part(B, 'body', 'pele'))
    pintura.BRASAS.clear(); face_landmarks(B, dict(ember=True, iris=.0070, irisc='#ff8a3a', look=0, irisy=-.0008, b0=.010, b1=.050, brow_up=.0165, arch=.002, tilt=.0075, browt=.0050, browc=pintura.hx('#241c22'), hollow=.95, stubble=.55, scars=[(-.045, .030, -.020, -.040, .0022), (.030, -.030, .055, -.052, .0020), (-.005, .055, .022, .032, .0018), (-.012, -.012, .014, -.020, .0016)]))
    el = {s: J['lowerarm' + s] for s in ('.l', '.r')}; ud = {s: unit(J['lowerarm' + s] - J['upperarm' + s]) for s in el}; ld = {s: unit(J['wrist' + s] - J['lowerarm' + s]) for s in el}; ll = np.linalg.norm(J['wrist.l'] - el['.l']); ul = np.linalg.norm(el['.l'] - J['upperarm.l']); neck = J['head']; wy = J['spine'][1] - .005
    pintura.FACE['cuts'] = [(J['upperarm' + s] + ud[s] * ul * a + X([0, .05, z]), J['upperarm' + s] + ud[s] * ul * b + X([0, .02, .07]), .0035) for s in el for a, b, z in ((.62, .72, .02), (.76, .88, .0), (.9, 1.02, .02))]
    arm = lambda W, s: sum(W[BI[b]] for b in ARM(s))
    face = skin_part(B, lambda c, W: W[BI['head']] > .35 or c[1] > neck[1] - .10 and abs(c[0]) < .11, 2800, face_scale=3.4); P += [face] + eyes(B)
    arms = skin_part(B, lambda c, W: any(W[BI['upperarm' + s]] + W[BI['lowerarm' + s]] > .5 and (c - J['upperarm' + s]) @ ud[s] > ul * .30 and (c - el[s]) @ ld[s] < ll * .5 for s in el), 900); arms.line = .6 * np.ones(len(arms.v)); P.append(arms)
    # Luvas de couro.
    gl = shell(B, lambda c, W: any(W[BI['lowerarm' + s]] + W[BI['hand' + s]] + W[BI['wrist' + s]] > .5 and (c - el[s]) @ ld[s] > ll * .55 for s in el), .005, 'couro_escuro', relaxes=1, target=900, thick=.006, min_gap=.003, uv=1.0, line=.7); P.append(gl)
    # Gibão com manga curta rasgada.
    jy = wy - .02; rg = {s: ragged(rng, 17, .075) for s in el}
    def sleeve(p):
        s = '.l' if p[0] > 0 else '.r'; q = p - J['upperarm' + s]; t = q @ ud[s]
        if t < .06 or abs(p[0]) < .2: return 1.0
        a, b, _ = frame(ud[s], (0, 0, 1)); return ul * .58 + rg[s]((math.atan2(q @ b, q @ a) / (2 * np.pi)) % 1) - t
    jer = shell(B, lambda c, W: W[BI['head']] < .3 and (W[BI['chest']] + W[BI['spine']] + W[BI['hips']] > .5 and c[1] > jy - .06 or W[BI['upperarm.l']] + W[BI['upperarm.r']] > .35), lambda p: .018 + .022 * smooth(.03, .16, max((p - J['upperarm' + s]) @ ud[s] for s in el)), 'manto', relaxes=7, drop=sleeve, target=1050, thick=.012, min_gap=.010, cut_smooth=1,
                cuts=[((), X([0, neck[1] - .035, 0]), X([0, 1, -.3])), ((), X([0, jy, 0]), X([0, -1, 0]))], disp=lambda p: .005 * math.sin(p[1] * 55 + p[0] * 18)); P.append(jer); body = Skin.of(jer)
    # Peitilho de linho encardido com correias.
    bib = shell(B, lambda c, W: W[BI['head']] < .3 and c[2] > .02 and abs(c[0]) < .13 and wy - .02 < c[1] < neck[1] - .02, .026, 'trapo', relaxes=7, target=260, thick=.008, under=body, min_gap=.006, drop=lambda p: .092 - abs(p[0]) - .02 * smooth(1.25, 1.45, p[1])); P.append(bib)
    chest = Skin.of(jer, bib); legs0 = Skin.of(body_part(B, 'body', 'pele')); c0 = X([0, wy, J['spine'][2] + .012])
    for yy in (1.20, 1.265, 1.33):
        pts = [(x, yy + .004 * math.cos(x * 20), .3) for x in np.linspace(-.115, .115, 9)]; q = []; o = []
        for p in pts: h = chest.ray(X(p), X([0, 0, -1])); q.append(h + X([0, 0, .003])); o.append(X([p[0] * 3, 0, 1]))
        st = strap(q, o, .030, .008, 'couro_cravo', uv=.9); P += [st.rigid('chest'), buckle(q[5] + X([0, 0, .011]), (0, 0, 1), (0, 1, 0), .034, .036, 'ferro').rigid('chest')]
    # Calça e botas de placa.
    f_ = {s: limb_folds(B, s, ('upperleg', 'lowerleg'), [(1.0, .16, 1.2), (1.2, .1, 1.2)], .007) for s in el}
    pants = shell(B, lambda c, W: c[1] < wy + .02 and sum(W[BI[b]] for s in el for b in ('upperleg' + s, 'lowerleg' + s)) + W[BI['hips']] + W[BI['spine']] > .5, .018, 'gibao', relaxes=7, target=800, cuts=[((), X([0, wy - .02, 0]), X([0, 1, 0]))] + [(LEG(s), J['lowerleg' + s] + (J['foot' + s] - J['lowerleg' + s]) * .34, X([0, -1, 0])) for s in el], disp=lambda p: f_['.l' if p[0] > 0 else '.r'](p)); P.append(pants); legs = Skin.of(pants, body_part(B, 'body', 'pele'))
    for s in el:
        P += boots(B, s, full, top_t=.28, mat='bota', k=1.13, wide=1.10)
        kn, an, to = J['lowerleg' + s], J['foot' + s], J['toes' + s]; f = unit((to - an) * [1, 0, 1]); sd = np.cross((0, 1, 0), f); ax = unit(an - kn); L = np.linalg.norm(an - kn)
        for t0, t1, r0, r1 in ((.36, .60, .088, .079), (.56, .80, .080, .070), (.76, .97, .073, .068)):  # caneleira em lâminas
            a = np.linspace(-1.5, 1.5, 9); rr = []
            for t, r, g in ((t0, r0, -.006), (t0, r0, .004), ((t0 + t1) / 2, (r0 + r1) / 2, .009), (t1, r1, .010), (t1, r1, -.004)): m = kn + ax * L * t + f * .004; rr.append(np.array([m + (sd * math.sin(x) + f * math.cos(x) * 1.10) * (r + g) + ax * .012 * math.cos(x * 1.25) * (t - t0) / (t1 - t0) for x in a]))
            q = loft(rr, 'ferro_cravo', caps=(False, False), closed=False, uv=.9); out_fix(q, kn + ax * L * (t0 + t1) / 2); P.append(q.rigid('lowerleg' + s))
        pts = [(-.052, -.05), (-.058, .02), (-.040, .062), (0, .085), (.040, .062), (.058, .02), (.052, -.05), (0, -.085)]; kc = kn + f * .142 + X([0, .005, 0]); q = curved_plate(pts, .014, .16, 'ferro_cravo'); R = np.stack([sd, X([0, 1., 0]), f], 1); q.v = q.v @ R.T + kc; P.append(fix(q).rigid('lowerleg' + s)); P.append(dome(kc + f * .012, f, .013, .010, 'latao', 8).rigid('lowerleg' + s))
        z0 = an + f * .115; rr = [np.array([z0 + f * z + sd * math.cos(x) * w + X([0, 1, 0]) * (math.sin(x) * h - an[1] + .022) for x in np.linspace(0, np.pi, 9)]) for z, w, h in ((-.05, .053, .105), (-.045, .060, .112), (.02, .062, .092), (.075, .058, .070), (.080, .052, .062))]; q = loft(rr, 'ferro_cravo', caps=(False, False), closed=False, uv=.9); out_fix(q, z0); P.append(q.rigid('foot' + s))
    # Sobretudo em painéis rasgados, com listras de carcereiro.
    outer = Skin.of(jer, pants)
    for a0, a1, L, tg, gp, fl in ((112, 190, .62, 'listra.17', .006, .24), (178, 262, .70, '', .009, .30), (250, 335, .72, 'listra.13', .005, .30), (326, 420, .66, 'listra.24', .010, .26), (205, 300, .46, '', .020, .34), (290, 372, .40, 'listra.10', .022, .36), (118, 160, .36, '', .020, .26)):
        P.append(tail(B, outer, c0 + X([0, .0, 0]), (0, 1, 0), a0, a1, lambda u, L=L: L * (1 + .10 * math.sin(u * 5 + L * 9)), rng, mat='manto', legs=legs, nu=max(9, int((a1 - a0) / 6)), nv=6, folds=(a1 - a0) / 24, depth=.018, rag=.075, gap=gp, flare=fl, stiff=.30, thick=.010, tag=tg, uv=.8))
    waist = Skin.of(jer, *P[-7:]); b1, bp, bo = belt(waist, c0 + X([0, .015, 0]), (0, 1, 0), 28, .072, .012, 'couro_cravo', gap=.004); b1.W = np.zeros((len(b1.v), len(BONES))); b1.W[:, BI['spine']] = .4; b1.W[:, BI['hips']] = .6; P.append(b1); fr = bp[np.argmax(bp[:, 2])]; bk = buckle(fr + X([0, 0, .015]), (0, 0, 1), (0, 1, 0), .078, .082, 'ferro_cravo', t=.010); bk.W = np.tile(b1.W[:1], (len(bk.v), 1)); P.append(bk)
    for i in range(1, 28, 3): d = dome(bp[i] + bo[i] * .012 + X([0, .022, 0]), bo[i], .007, .006, 'ferro'); d.W = np.tile(b1.W[:1], (len(d.v), 1)); P.append(d)
    nrm = unit(X([-.26, 1, .06])); w2 = Skin.of(*[q for q in P if q.mat in ('manto', 'gibao')]); b2, bp2, bo2 = belt(w2, c0 + X([0, -.075, 0]), nrm, 24, .046, .010, 'couro_escuro', gap=.004); P.append(b2.rigid('hips'))
    # Argola de chaves no quadril direito.
    k = int(np.argmin(np.linalg.norm(bp2 - (c0 + X([-.13, -.09, .2])), axis=1))); kc = bp2[k] + bo2[k] * .060 + X([0, -.070, 0]); o = unit(bo2[k] * [1, 0, 1]); R = np.stack([np.cross((0, 1, 0), o), X([0, 1., 0]), o], 1); ks = [link(.050, .0065, 0, 'latao', 14, 5)]
    for a, L in ((-.22, .135), (.0, .160), (.24, .125)): ks.append(key(L).move(axis_z(a), (math.sin(a) * .050, -.050 * math.cos(a), .004 + a * .03)))
    ks = merge(ks, line=.5, uv=1.0); ks.v = ks.v @ R.T + kc; P.append(ks.rigid('chaves')); J['chaves'] = kc + X([0, .055, 0])
    # Correias cruzadas e ombreiras em placas.
    ch = Skin.of(jer, bib)
    for sg in (1, -1):
        for z in (1, -1):
            path = X([(sg * .13, 1.62, -.01), (sg * .135, 1.50, z * .11), (sg * .09, 1.40, z * .18), (sg * .02, 1.27, z * .19), (-sg * .07, 1.14, z * .17), (-sg * .11, wy + .03, z * .13)])
            if z == 1: path[2:, 0] = [sg * .125, sg * .128, sg * .13, sg * .13]  # na frente descem retas, ao lado do peitilho
            t = np.linspace(0, 5, 13); q = np.stack([np.interp(t, range(6), path[:, i]) for i in range(3)], 1); pp, oo = project(ch, q, .005); pp[1:-1] = (pp[:-2] + pp[1:-1] * 2 + pp[2:]) / 4; oo = unit(X([oo[max(0, i - 2):i + 3].mean(0) for i in range(len(oo))])); st = strap(pp, oo, .046, .010, 'couro_cravo'); st.W = ch.weights(st.v); st.W[:, BI['chest']] += st.W[:, [BI['upperarm.l'], BI['upperarm.r']]].sum(1); st.W[:, [BI['upperarm.l'], BI['upperarm.r']]] = 0; P.append(st)
            if z == 1: P.append(buckle(pp[7] + oo[7] * .013, oo[7], unit(pp[6] - pp[8]), .054, .046, 'ferro_cravo', t=.006).rigid('chest'))
    for s in el: P += shoulder(B, s, s == '.r')
    P += spikes(B, chest_skin := Skin.of(jer, bib), ld, ll, full)
    # Gola de couro alta, com fivela e argola.
    nc = X([0, neck[1] - .045, neck[2] - .012]); n = 22; rr = []
    for h, r in ((-.055, .165), (-.02, .128), (.045, .112), (.052, .116), (.052, .124), (.043, .122), (-.018, .140), (-.058, .178)): rr.append(X([nc + X([math.cos(x) * r * 1.02, h + .022 * -math.sin(x) * (1 if h > 0 else 1.6), math.sin(x) * r]) for x in np.linspace(0, 2 * np.pi, n, endpoint=False)]))
    g = loft(rr, 'couro_cravo', caps=(False, False)); out_fix(g, nc, half=True); P.append(g.rigid('chest'))
    nb = [(math.cos(x) * .1285, .012 - .022 * math.sin(x), math.sin(x) * .126) for x in np.linspace(0, 2 * np.pi, 22, endpoint=False)]; nb = X(nb) + nc; st = strap(nb, (nb - nc) * [1, 0, 1], .034, .008, 'couro_escuro', closed=True); P += [st.rigid('chest'), buckle(nc + X([.03, -.010, .135]), (.2, 0, 1), (0, 1, 0), .046, .046, 'ferro_cravo', t=.006).rigid('chest')]
    lk = link(.020, .0055, 0, 'ferro_cravo', 10, 5); lk.v = lk.v + nc + X([-.012, -.052, .146]); P.append(lk.rigid('chest'))
    # Braçadeiras; a corrente enrolada vai no braço direito.
    for s in el:
        a, b, d = frame(ld[s]); pr = [(t, np.linalg.norm((q := ring_on(full, el[s] + ld[s] * ll * t, ld[s], 14, far=.16)[0]) - q.mean(0), axis=1).mean(), q.mean(0)) for t in (.40, .62, .84, .98)]
        rr = []
        for t, g in ((.38, .004), (.375, .022), (.44, .020), (.60, .015), (.80, .014), (.93, .018), (.97, .024), (.975, .006)): r = np.interp(t, [q[0] for q in pr], [q[1] for q in pr]) + g; m = X([np.interp(t, [q[0] for q in pr], [q[2][k] for q in pr]) for k in range(3)]); rr.append(ellipse(m, a, b, r, r, 14))
        P.append(loft(rr, 'couro_cravo', caps=(False, False), uv=1.0).rigid('lowerarm' + s))
        for t in (.62, .86): r = np.interp(t, [q[0] for q in pr], [q[1] for q in pr]) + .013; m = X([np.interp(t, [q[0] for q in pr], [q[2][k] for q in pr]) for k in range(3)]); e_ = ellipse(m, a, b, r, r, 14); P.append(strap(e_, e_ - m, .022, .007, 'couro_escuro', closed=True, uv=.7, line=.5).rigid('lowerarm' + s))
        back = unit(np.cross(ld[s], np.cross((0, 1, 0), ld[s]))); pl = curved_plate([(-.040, -.065), (-.046, 0), (-.036, .070), (0, .086), (.036, .070), (.046, 0), (.040, -.065), (0, -.078)], .010, .30, 'ferro_cravo'); pl.v = pl.v @ np.stack([np.cross(ld[s], back), ld[s], back], 1).T + el[s] + ld[s] * ll * .72 + back * (pr[2][1] + .018); P.append(fix(pl).rigid('lowerarm' + s))
        if s == '.r':
            th = np.linspace(0, 2 * np.pi * 3.3, 90); tt = np.linspace(.02, .46, 90) + .02 * np.sin(th * 1.3); r = np.interp(tt, [q[0] for q in pr], [q[1] for q in pr]) + .026 + .008 * np.sin(th * .8 + 1); path = X([el[s] + ld[s] * ll * t + (a * math.cos(x) + b * math.sin(x)) * q for t, x, q in zip(tt, th, r)]); ups = None
            P.append(chain(path, 'ferro_cravo', R=.0185, r=.0072, long=.012, seg=6, sec=3).rigid('lowerarm' + s)); e = path[0]; P.append(chain([e, e + X([-.012, -.07, .01]), e + X([-.008, -.15, 0])], 'ferro_cravo', R=.0185, r=.0072, long=.012, seg=6, sec=3).rigid('pingor')); J['pingor'] = e
    P += hair(B, rng, 'longo', n_scale=.85); B.blink(P)
    P += mask(B)
    # Pedra em brasa na fivela.
    P += [q.rigid('hips') for q in gem(fr + X([0, 0, .026]), (0, 0, 1), (0, 1, 0), .034, 'ferro_cravo')]; pintura.BRASAS.append((fr, .10))
    return B, P


def axis_z(a): return X3([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
X3 = np.array
def out_fix(q, c, half=False):
    """Casca aberta: a face de fora aponta para longe do centro."""
    t = fan(q.f); m = q.v[t].mean(1); n = np.cross(q.v[t[:, 1]] - q.v[t[:, 0]], q.v[t[:, 2]] - q.v[t[:, 0]]); d = m - c; k = np.linalg.norm(d, axis=1); far = k > np.median(k)
    if (n[far] * d[far]).sum() < 0: q.flip()
    return q


def curved_plate(poly, thick, bend, mat, **kw):
    """Chapa chanfrada, com nervura central, curvada em volta do eixo Y."""
    p = np.asarray(poly, float); lay = lambda k, z: np.concatenate([p * k, np.full((len(p), 1), z)], 1); n = len(p)
    rr = [lay(.90, -thick * .5), lay(1.0, -thick * .3), lay(1.0, thick * .25), lay(.88, thick * .6)]; q = loft(rr, mat, caps=(True, False), **kw); c = len(q.v); q.v = np.concatenate([q.v, [[0, p[:, 1].max() * .45, thick * 1.5], [0, p[:, 1].min() * .45, thick * 1.5]]]); top = 3 * n
    for k in ('a', 'b', 'e'): setattr(q, k, np.concatenate([getattr(q, k), [getattr(q, k)[-1]] * 2]))
    for i in range(n):
        j = (i + 1) % n; hub = c if p[i, 1] + p[j, 1] > 0 else c + 1; q.f.append([top + j, top + i, hub])
    # Liga as duas pontas da nervura nas laterais.
    for i in range(n):
        j = (i + 1) % n; a, b = (p[i, 1] + p[(i - 1) % n, 1] > 0), (p[i, 1] + p[j, 1] > 0)
        if a != b: q.f.append([top + i, c, c + 1] if a and not b else [top + i, c + 1, c])
    w = np.abs(p[:, 0]).max(); q.v[:, 2] -= bend * (q.v[:, 0] ** 2) / max(.02, w); q.flat = True; return q


def key(L):
    t = np.linspace(0, 2 * np.pi, 10, endpoint=False); bow = link(.021, .005, 0, 'latao', 10, 4); shaft = loft([ellipse((0, y, 0), (1, 0, 0), (0, 0, 1), r, r, 6) for y, r in ((-.021, .008), (-.030, .0055), (-L + .004, .0055), (-L, .004))], 'latao')
    return merge([bow, shaft, box((.014, -L + .012, 0), np.eye(3), (.024, .009, .006), 'latao', 0), box((.012, -L + .030, 0), np.eye(3), (.020, .009, .006), 'latao', 0)])


def shoulder(B, s, big):
    """Ombreira de placas rebitadas: uma larga e outra menor, para a silhueta ficar torta."""
    out = []; sh = B.J['upperarm' + s]; sg = 1 if s == '.l' else -1; ax = unit(B.J['lowerarm' + s] - sh); up = unit(np.array([sg * .5, 1, -.05])); up = unit(up - ax * (up @ ax) * .6); side = unit(np.cross(ax, up)); R = .150 if big else .132
    for i in range(3 if big else 2):
        c = sh + ax * (-.03 + .055 * i) + up * (.020 - .010 * i); r = R * (1 - .05 * i); half = 1.35 - .1 * i; m = 11; rr = []
        for t, k in ((0, .55 if i == 0 else .93), (.5, .90 if i == 0 else .98), (1, 1.03), (1, .97), (.5, .88)):
            a = np.linspace(-half, half, m); rr.append(np.array([c + ax * ((-.075 if i == 0 else -.012) * (1 - t) + .046 * t + .010 * math.cos(x * 1.2) * t) + (up * math.cos(x) * (1 + .06 * math.cos(2 * x)) + side * math.sin(x)) * r * k for x in a]))
        q = loft(rr, 'ferro_cravo', caps=(False, False), closed=False, uv=1.1); out_fix(q, c - up * .06); out.append(q); e = rr[2]; o = unit(e - (c + ax * .046)); out.append(strap(e, o, .014, .006, 'couro_cravo', uv=.6, line=.4))
        for x in (1, 3, 5, 7, 9): out.append(dome(rr[1][x] * .35 + rr[2][x] * .65 + o[x] * .002, o[x], .0095, .008, 'ferro'))
    if big:  # placa de pescoço
        c = sh + up * .085 - ax * .075; pl = curved_plate([(-.085, -.02), (-.075, .035), (0, .055), (.075, .035), (.085, -.02), (0, -.03)], .012, .10, 'ferro_cravo'); inn = unit(-ax * .8 + up * .5); pl.v = pl.v @ np.stack([side, up, np.cross(side, up)], 1).T + c; out.append(fix(pl))
    for q in out: q.W = np.zeros((len(q.v), len(BONES))); q.W[:, BI['upperarm' + s]] = .5; q.W[:, BI['chest']] = .5
    return out


def spikes(B, skin, ld, ll, full):
    """Os cravos que dão nome a ele: fincados nos ombros, nas costas e no braço da corrente, ainda em brasa."""
    out = []; X = np.array; brasa = pintura.BRASAS
    def put(p, d, L, r, W, **kw):
        q = nail(p, d, L, r, **kw); q.W = np.zeros((len(q.v), len(BONES)))
        for b, w in W.items(): q.W[:, BI[b]] = w
        out.append(q); brasa.append((np.asarray(p, float), .11 if L > .2 else .08))
    for s, rows in (('.r', ((-.02, -.55, .30, .021), (.035, .10, .34, .024), (.02, .75, .24, .019), (.095, -.25, .22, .018), (.09, .50, .19, .017))), ('.l', ((.0, -.35, .24, .019), (.045, .35, .20, .018)))):
        sh = B.J['upperarm' + s]; sg = 1 if s == '.l' else -1; ax = unit(B.J['lowerarm' + s] - sh); up = unit(X([sg * .5, 1, -.05])); up = unit(up - ax * (up @ ax) * .6); side = unit(np.cross(ax, up)); R = .150 if s == '.r' else .132
        for t, a, L, r in rows:
            o = up * math.cos(a) + side * math.sin(a); put(sh + ax * t + o * R * .93, unit(o + ax * (.25 + t * 2) + X([0, .18, 0])), L, r, {'upperarm' + s: .5, 'chest': .5})
    for x, y, L, r, dx in ((-.055, 1.50, .27, .022, -.35), (.06, 1.45, .31, .023, .30), (-.03, 1.36, .33, .024, -.12), (.07, 1.28, .25, .021, .40), (-.075, 1.24, .22, .019, -.45)):
        h = skin.ray(X([x, y, -.6]), X([0, 0, 1.0])); put(h, X([dx, .62, -1.0]), L, r, {'chest': 1.0})
    s = '.r'; back = unit(np.cross(ld[s], np.cross((0, 1, 0), ld[s])))
    for t in (.10, .30): put(B.J['lowerarm' + s] + ld[s] * ll * t + back * .055, unit(back + ld[s] * -.35), .15, .014, {'lowerarm' + s: 1.0})
    return out


def mask(B):
    """Máscara de ferro: alongada, torta, com uma fenda vertical. Fica em peças marcadas para o jogo esconder na fase 2."""
    F = pintura.FACE; h = F['h'] / .235; ey, ez = F['eye'][1], F['eye'][2]; X = np.array; out = []
    # Seções horizontais: meia volta em torno do rosto, com quina no centro.
    top, bot = ey + .178 * h, F['chin'] - .050 * h; c = X([0, 0, ez - .060 * h]); secs = []
    prof = [(1.0, .012, .062, .0), (.90, .058, .098, .03), (.76, .086, .116, .02), (.58, .092, .118, .012), (.43, .092, .119, .008), (.29, .086, .118, .0), (.15, .070, .113, -.004), (.04, .045, .100, -.006), (.0, .030, .088, -.008)]
    ang = X([-1.72, -1.42, -1.08, -.70, -.36, -.10, .10, .36, .70, 1.08, 1.42, 1.72])
    def ring(t, w, d, sk, g):
        y = bot + (top - bot) * t; r = []
        for a in ang:
            x = math.sin(a) * (w * h + g); z = max(0, math.cos(a)) ** .72 * (d * h + g) * (1 if math.cos(a) > 0 else 1) + min(0, math.cos(a)) * .06; ridge = .012 * h * max(0, 1 - abs(a) / .5); r.append(c + X([x + sk * .25 * h, y + (.012 * math.sin(a) * h), z + ridge]))
        return X(r)
    N = len(ang); outer = [ring(*p, .010) for p in prof]; inner = [ring(*p, .003) for p in prof]; v = np.concatenate(outer + inner); K = len(prof) * N; f = []
    slit = lambda i, j: j == 5 and 1 <= i <= 6  # a fenda fica entre as duas colunas centrais
    for i in range(len(prof) - 1):
        for j in range(N - 1):
            a, b, d, e = i * N + j, i * N + j + 1, (i + 1) * N + j + 1, (i + 1) * N + j
            if slit(i, j): f += [[a, e, e + K, a + K], [d, b, b + K, d + K]]; f += ([[b, a, a + K, b + K]] if i == 1 else []) + ([[e, d, d + K, e + K]] if i == 6 else []); continue
            f += [[a, b, d, e], [e + K, d + K, b + K, a + K]]
    for i in range(len(prof) - 1): f += [[(i + 1) * N, i * N, i * N + K, (i + 1) * N + K][::-1], [(i + 1) * N + N - 1, i * N + N - 1, i * N + N - 1 + K, (i + 1) * N + N - 1 + K]]
    for j in range(N - 1): f += [[j, j + 1, j + 1 + K, j + K], [K - N + j + 1, K - N + j, K - N + j + K, K - N + j + 1 + K]]
    m = Part(v, f, 'ferro_cravo', uv=1.9, flat=True); out_fix(m, c + X([0, (top + bot) / 2, 0])); out.append(m)
    sk = Skin(np.concatenate(outer), [[i * N + j, i * N + j + 1, (i + 1) * N + j + 1, (i + 1) * N + j] for i in range(len(prof) - 1) for j in range(N - 1)])
    # Reforços: aro da fenda, testeira e placa pregada só de um lado.
    for sg in (1, -1):
        q = X([sk_ray(sk, sg * .021 * h, y, c) for y in np.linspace(outer[1][5][1] + .004, outer[7][5][1] - .006, 8)]); out.append(strap(q + X([0, 0, .001]), np.tile(X([sg * .35, 0, 1.0]), (8, 1)), .013 * h, .007, 'ferro_cravo', uv=1.4, line=.4))
    pp = X([sk_dir(sk, a, ey + .062 * h + .010 * math.sin(a), c) for a in np.linspace(-1.5, 1.5, 13)]); out.append(strap(pp, (pp - c) * [1, 0, 1], .024 * h, .007, 'ferro', uv=1.4, line=.5))
    pp = X([sk_dir(sk, a, ey - .072 * h + .012 * a, c) for a in np.linspace(.22, 1.5, 8)]); out.append(strap(pp, (pp - c) * [1, 0, 1], (.040 * h), .008, 'ferro_cravo', uv=1.4, line=.5))
    for a, dy in [(x, .062) for x in (-1.3, -.8, -.35, .35, .8, 1.3)] + [(.4, -.070), (.85, -.066), (1.3, -.060), (-.55, -.05), (-.9, -.02), (-1.1, .03)]: p = sk_dir(sk, a, ey + dy * h, c); o = unit((p - c) * [1, 0, 1]); out.append(dome(p + o * .006, o, .0065, .006, 'ferro'))
    for dy in (.050, -.060):  # tiras de couro que prendem atrás
        hd = Skin.of(body_part(B, 'body', 'pele')); q = [];
        for a in np.linspace(1.5, 2 * np.pi - 1.5, 13): o = X([math.sin(a), 0, math.cos(a)]); hh = hd.ray(c + X([0, ey + dy * h, 0]) + o * .4, -o, .4); q.append((hh if hh is not None else c + o * .09) + o * (.030 if dy > 0 else .018) * h)
        q = X(q); out.append(strap(q, (q - c) * [1, 0, 1], .022 * h, .006, 'couro_cravo', uv=.8, line=.5))
    # Coroa de pontas em brasa e o clarão atrás da fenda.
    for j, L in ((1, .11), (3, .15), (5, .235), (8, .15), (10, .11)):
        a = 0.0 if j == 5 else ang[j]; p = outer[1][j] if j != 5 else (outer[1][5] + outer[1][6]) / 2; out.append(nail(p + X([0, .004, -.012]), X([math.sin(a) * .55, 1.0, .10 * math.cos(a)]), L * h, .0165 * h if j == 5 else .0135 * h, tip=True))
        pintura.BRASAS.append((p, .035))
    q = X([(outer[i][5] + outer[i][6]) / 2 - X([0, 0, .020]) for i in range(1, 8)])[::-1]; q[:, 0] = 0; q[:, 1] += np.linspace(.004, -.004, 7); out.append(strap(q, np.tile(X([0, 0, 1.0]), (7, 1)), .034 * h, .004, 'gema', line=0))
    for q in out: q.rigid('head'); q.tag = 'mascara'
    return out
def sk_dir(sk, a, y, c): o = np.array([math.sin(a), 0, math.cos(a)]); p = np.array([c[0], y, c[2]]); h = sk.ray(p + o * .4, -o, .45); return h if h is not None else p + o * .1
def sk_ray(sk, x, y, c): h = sk.ray(np.array([x, y, c[2] + .4]), np.array([0, 0, -1.0]), .5); return h if h is not None else np.array([x, y, c[2] + .11])
