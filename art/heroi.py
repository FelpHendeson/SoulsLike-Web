"""O herói: a mesma pessoa em cada roupa. As peças da classe vão no mesmo arquivo, em grupos que o jogo liga e desliga."""
import math
import sys
import numpy as np
import base
import ossuario
import pintura
import segundo
from base import BI, BONES
from pecas import *

TARGETS = {
    'macrodetails/caucasian-male-young': .45, 'macrodetails/asian-male-young': .55,
    'macrodetails/universal-male-young-averagemuscle-averageweight': .45, 'macrodetails/universal-male-young-maxmuscle-minweight': .55,
    'macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions': .9,
    'chin/chin-width-decr': .8, 'chin/chin-prominent-incr': .3, 'chin/chin-bones-incr': .35, 'chin/chin-height-incr': .15, 'nose/nose-width1-decr': .4, 'nose/nose-width3-decr': .55, 'nose/nose-nostrils-width-decr': .4,
    'nose/nose-point-width-decr': .5, 'nose/nose-scale-depth-incr': .2, 'eyes/{s}-eye-scale-incr': 1.0, 'eyes/{s}-eye-height1-incr': .5, 'eyes/{s}-eye-height2-incr': .7, 'eyes/{s}-eye-height3-incr': .5, 'eyes/{s}-eye-corner1-up': .6, 'mouth/mouth-scale-horiz-decr': .4, 'cheek/{s}-cheek-volume-decr': .5, 'cheek/{s}-cheek-bones-incr': .2, 'neck/neck-scale-horiz-decr': .3,
}
ARM = lambda s: ('upperarm' + s, 'lowerarm' + s, 'wrist' + s, 'hand' + s)
LEG = lambda s: ('upperleg' + s, 'lowerleg' + s, 'foot' + s, 'toes' + s)


def scale_head(B, k):
    p = B.J['head']; w = B.W[:, [BI['head']]]; B.v = B.v + w * (B.v - p) * (k - 1)


def body_part(B, group, mat, **kw):
    fs = [f for f, g in zip(B.all_faces, B.groups) if g == group]; ids = np.unique([i for f in fs for i in f]); m = {i: k for k, i in enumerate(ids)}
    return Part(B.v[ids], [[m[i] for i in f] for f in fs], mat, B.W[ids], **kw)


def face_landmarks(B, F):
    e = B.v[B.vert_ids('helper-l-eye')]; c = (e.min(0) + e.max(0)) / 2; h = body_part(B, 'body', 'pele'); hv = h.v[h.W[:, BI['head']] > .9]
    F['eye'] = np.abs(c); F['h'] = hv[:, 1].max() - (F_chin := front_low(B)); F['chin'] = F_chin
    F['mouth'] = B.head_of('oris05')[1] * .5 + B.head_of('oris01')[1] * .5; nz = hv[np.argmax(hv[:, 2] * (np.abs(hv[:, 0]) < .01))]; F['nose'] = nz[1] - .008
    F['browy'] = F['eye'][1] + F['brow_up'] * F['h'] / .235; pintura.FACE.clear(); pintura.FACE.update(F)


def front_low(B):
    c = B.tail_of('jaw'); return c[1] - .008


def skin_part(B, keep, target, face_scale=3.2):
    p = body_part(B, 'body', 'pele'); c = np.array([p.v[f].mean(0) for f in p.f]); w = np.array([p.W[f].mean(0) for f in p.f])
    fs = [f for f, a, b in zip(p.f, c, w) if keep(a, b)]; ids = np.unique([i for f in fs for i in f]); m = {i: k for k, i in enumerate(ids)}
    v, W = p.v[ids], p.W[ids]; fs = [[m[i] for i in f] for f in fs]; src = Skin(v, fs, W)
    # Rosto inteiro com a malha original; o resto simplificado.
    if target: v, fs = decimate(v, fs, target); W = src.weights(v)
    q = Part(v, fs, 'pele', W, line=.55); q.line = np.where(W[:, BI['head']] > .7, .40, .6)
    ez, ch = B.J['head'][2], B.J['head'][1]
    q.uvf = lambda x: np.where((x[:, 1] > ch - .01) & (x[:, 2] > ez + .015), face_scale, np.where(x[:, 1] > ch - .05, 1.2, 1.1))
    return q


def eyes(B, iris_line=True):
    out = []
    for s in 'lr':
        e = body_part(B, f'helper-{s}-eye', 'olho', uv=3.0, line=0); c = (e.v.min(0) + e.v.max(0)) / 2; e.f = [f for f in e.f if e.v[f].mean(0)[2] > c[2] + .003]; clean(e); fix_front(e, c); out.append(e)
        for k in (2,):
            l = body_part(B, f'helper-{s}-eyelashes-{k}', 'cilio', uv=.5, line=0); l.v = l.v + np.array([0, .0006, .0008]); g = Part(l.v.copy(), [f[::-1] for f in l.f], 'cilio', l.W, uv=.5, line=0); out += [l, g]
    return out


def clean(p):
    ids = np.unique([i for f in p.f for i in f]); m = {i: k for k, i in enumerate(ids)}; p.f = [[m[i] for i in f] for f in p.f]
    for k in ('v', 'W', 'a', 'b', 'e'): setattr(p, k, getattr(p, k)[ids])
    if isinstance(p.line, np.ndarray): p.line = p.line[ids]
    return p
def fix_front(p, c):
    t = fan(p.f); n = np.cross(p.v[t[:, 1]] - p.v[t[:, 0]], p.v[t[:, 2]] - p.v[t[:, 0]])
    if (n * (p.v[t].mean(1) - c)).sum() < 0: p.flip()


def hair(B, rng, style='curto', cap_gap=.010, n_scale=1.0):
    """Cabelo desarrumado: calota e camadas de mechas saindo do redemoinho."""
    F = pintura.FACE; h = F['h'] / .235; hd = body_part(B, 'body', 'pele'); w = hd.W[:, BI['head']]; top = hd.v[w > .9][:, 1].max(); ey = F['eye'][1]; ez = F['eye'][2]
    scalp = Skin(hd.v, hd.f, hd.W); C = np.array([0, ey + .045 * h, ez - .075 * h]); crown = np.array([.012, top - .012 * h, C[2] - .035 * h])
    def line(p):  # altura da linha do cabelo conforme o ângulo
        a = abs(math.degrees(math.atan2(p[0], p[2] - C[2]))); return np.interp(a, [0, 25, 48, 62, 80, 100, 125, 180], [ey + .066 * h, ey + .062 * h, ey + .045 * h, ey + .012 * h, ey - .004 * h, ey + .006 * h, ey - .055 * h, ey - .075 * h])
    cap = shell(B, lambda c, W: W[BI['head']] > .5 and c[1] > line(c) - .01 and c[1] > ey - .09 * h, cap_gap * .7, 'cabelo', relaxes=6, thick=.004, drop=lambda p: p[1] - line(p), target=360, uv=.8, line=.6)
    cap.a[:] = .3; cap.b[:] = .3
    out = [cap]
    def at(az, el):
        d = np.array([math.sin(az) * math.cos(el), math.sin(el), math.cos(az) * math.cos(el)]); q = scalp.ray(C + d * .4, -d, .5); return q if q is not None else C + d * .1
    long = style == 'longo'
    # az em graus: 0 = testa, 180 = nuca
    layers = [(-22, 13, .090, .040, .16), (-6, 12, .110, .044, .24), (14, 13, .130, .046, .34), (34, 12, .140, .050, .40), (54, 10, .145, .056, .44), (72, 7, .140, .058, .42), (80, 5, .12, .06, .4)]
    for li, (el, n, L, wd, fl) in enumerate(layers):
        for i in range(int(n * n_scale)):
            az = 360 / int(n * n_scale) * (i + .5 * (li % 2)) + rng.uniform(-7, 7); a180 = abs((az + 180) % 360 - 180)
            if li == 0 and a180 < 112: continue
            if li == 1 and a180 < 62: continue
            if li == 2 and a180 < 40: continue
            if li == 1 and 62 <= a180 < 100: e2 = el + 14
            else: e2 = el + rng.uniform(-4, 4)
            p = at(math.radians(az), math.radians(e2))
            if p[1] < line(p) - .012 * h: p = at(math.radians(az), math.radians(e2 + 12))
            away = p - crown; q, nn, _, _ = scalp.near(p); d = away - nn * (away @ nn); ln = L * h * rng.uniform(.85, 1.25) * (1.7 if long and a180 > 70 else 1.35 if long else 1); 
            if a180 < 70 and li >= 3: ln *= .92
            if 62 <= a180 < 105 and li < 3: ln *= .72
            if long and a180 < 48: ln *= .55  # o rosto de Cravo aparece quando a máscara cai
            side = np.cross(nn, unit(d)); d = unit(d) + side * rng.uniform(-.38, .38)
            out.append(lock(scalp, q, d, ln, wd * h * rng.uniform(.85, 1.2), 'cabelo', gap=.007 * h + .0032 * li, drop=.55, flick=fl * rng.uniform(.3, 1.5), bend=side * rng.uniform(-.5, .5), uv=.9, seg=5))
    for k in range(5):  # redemoinho
        t = k * 1.257 + .4; q, nn, _, _ = scalp.near(crown + np.array([math.sin(t), .0, math.cos(t)]) * .004); out.append(lock(scalp, q, np.array([math.sin(t), 0, math.cos(t)]), .085 * h, .046 * h, 'cabelo', gap=.020 * h, drop=.35, flick=.22, uv=.9, seg=5))
    # Franja: mechas grandes que abrem sobre a testa.
    for az, ln, wd, bx in ((-54, .098, .030, -.5), (-38, .084, .034, -.35), (-22, .054, .032, .25), (-6, .047, .031, .45), (9, .060, .031, .50), (24, .055, .032, .15), (40, .086, .034, .35), (55, .100, .030, .5)):
        p = at(math.radians(az), math.radians(47)); q, nn, _, _ = scalp.near(p); d = np.array([bx * .6, -.55, 1.0]); d = d - nn * (d @ nn)
        out.append(lock(scalp, q, d, ln * h * (1.0 if not long else .95 if abs(az) > 30 else .62), wd * h, 'cabelo', gap=.014 * h, drop=.75, flick=.13, bend=np.array([(bx if not long else math.copysign(.9, az)) * .55, 0, 0]), uv=1.0))
    for p in out[1:]:
        q = p.v[:4].mean(0) - C; g = abs(math.degrees(math.atan2(q[0], q[2]))); b = 'mechaf' if g < 50 else 'mechat' if g > 125 else 'mechal' if q[0] > 0 else 'mechar'
        p.W = np.zeros((len(p.v), len(BONES))); p.W[:, BI[b]] = .9 * p.a ** 1.2; p.W[:, BI['head']] = 1 - p.W[:, BI[b]]
    cap.W[:] = 0; cap.W[:, BI['head']] = 1
    if long:  # o que ficaria por cima da máscara só aparece sem ela
        for p in out[1:]:
            a = np.degrees(np.arctan2(np.abs(p.v[:, 0]), p.v[:, 2] - C[2]))
            if ((a < 95) | (p.v[:, 1] > C[1] + .07 * h)).sum() > 2: p.tag = 'franja'
    return out


def boots(B, s, skin, top_t=.42, mat='bota', cuff=True, wide=1.0, worn=False, plates=False, k=1.0, soletop=.0):
    """Cano em volta da canela e pé de couro com sola, no sentido do pé."""
    out = []; kn, an, to = B.J['lowerleg' + s], B.J['foot' + s], B.J['toes' + s]; f = unit((to - an) * [1, 0, 1]); side = np.cross((0, 1, 0), f); up = np.array([0, 1., 0])
    legs = Skin.of(body_part(B, 'body', 'pele')); rings = []; n = 14
    for i, t in enumerate(np.linspace(top_t, 1.02, 7)):
        c = kn + (an - kn) * t; pth, _ = ring_on(skin, c, an - kn, n, gap=0, far=.25); r = np.linalg.norm(pth - pth.mean(0), axis=1).mean() + (.017 - .004 * i / 6) * k + .003 * math.sin(i * 2.6)
        m = pth.mean(0); rings.append(ellipse(m, side, f, r * wide * .97, r * wide * 1.06, n))
    rings.append(ellipse(rings[-1].mean(0) + f * .012 - up * .03, side, f, .040 * k * wide, .056 * k, n)); shaft = loft(rings, mat, caps=(True, False)); rings.pop(); out.append(shaft)
    # Pé: seções do calcanhar à ponta.
    y0 = .0; L = (np.linalg.norm((to - an) * [1, 0, 1]) + .115 * k); heel = an - f * .072 * k; heel[1] = 0; secs = []
    for z, w, h, lift in ((0, .026, .050, .012), (.03, .037, .092, 0), (.075, .041, .118, 0), (.115, .042, .108, 0), (.155, .045, .086, 0), (.195, .049, .072, 0), (.232, .047, .062, 0), (.262, .037, .052, .003), (.279, .020, .036, .008)):
        z, w, h = z * k * L / (.279 * k) , w * k * wide, h * k; c = heel + f * z + up * (.018 + lift); t = np.linspace(0, np.pi, 8); prof = np.stack([np.cos(t) * w * (1 - .12 * np.sin(t)), np.sin(t) ** .8 * h], 1); secs.append(np.concatenate([c + np.outer(prof[:, 0], side) + np.outer(prof[:, 1], up)]))
    foot = loft(secs, mat); foot.a[:] = 0; foot.b[:] = 0; out.append(foot)
    pts = [(-.024, .004), (-.040, .05), (-.041, .10), (-.040, .14), (-.050, .20), (-.046, .245), (-.030, .280), (0, .292), (.030, .280), (.046, .245), (.050, .20), (.040, .14), (.041, .10), (.040, .05), (.024, .004), (0, -.006)]
    sole = extrude([(x * 1.06 * k * wide, z * L / .279) for x, z in pts], .030 * k, .004, 'sola', uv=.6); R = np.stack([side, f, up], 1); sole.v = sole.v @ R.T + heel + up * .015 * k; sole = fix(sole); out.append(sole)
    if cuff:
        c = rings[0].mean(0); r = np.linalg.norm(rings[0] - c, axis=1).mean(); ax = unit(an - kn); lay = [ellipse(c + ax * d, side, f, r + g, (r + g) * 1.05, n) for d, g in ((.004, -.004), (-.010, .004), (-.004, .011), (.030, .012), (.034, .002))]; out.append(loft(lay, 'couro_escuro' if mat == 'bota' else mat, caps=(False, False), uv=.8))
        for t in ((.52,) if worn else (.58, .93)):
            i = kn + (an - kn) * t; cc = np.array([0, 0, 0]); r2 = np.interp(t, np.linspace(top_t, 1.02, 7), [np.linalg.norm(q - q.mean(0), axis=1).mean() for q in rings]); m = np.array([np.interp(t, np.linspace(top_t, 1.02, 7), [q.mean(0)[j] for q in rings]) for j in range(3)])
            el = ellipse(m, side, f, r2 + .001, r2 * 1.07 + .001, 14); out.append(strap(el, el - m, .020, .006, 'couro', closed=True, uv=.8, line=.4)); out.append(buckle(m + side * (1 if s == '.l' else -1) * (r2 + .008), side * (1 if s == '.l' else -1), up, .026, .024))
    S = Skin.of(body_part(B, 'body', 'pele'))
    for p in out: p.W = leg_weights(B, p.v, s)
    return out


def leg_weights(B, v, s):
    kn, an, to = B.J['lowerleg' + s], B.J['foot' + s], B.J['toes' + s]; W = np.zeros((len(v), len(BONES))); f = unit((to - an) * [1, 0, 1]); z = (v - an) @ f
    foot = smooth(an[1] + .075, an[1] + .01, v[:, 1]) if False else 1 - smooth(an[1] + .005, an[1] + .075, v[:, 1]); d = np.linalg.norm((to - an) * [1, 0, 1]); toe = smooth(d - .03, d + .035, z) * foot
    W[:, BI['lowerleg' + s]] = 1 - foot; W[:, BI['foot' + s]] = foot - toe; W[:, BI['toes' + s]] = toe; return W


def buckle(c, out, up, w, h, mat='latao', t=.004):
    out = unit(out); up = unit(np.asarray(up, float) - out * (np.asarray(up, float) @ out)); s = np.cross(up, out); R = np.stack([s, unit(up), unit(out)], 1); q = []
    for a, b, x, y in ((w, t, 0, h / 2), (w, t, 0, -h / 2), (t, h, w / 2, 0), (t, h, -w / 2, 0), (w * .55, t * .8, -w * .1, 0)): q.append(box(np.asarray(c) + s * x + unit(up) * y, R.T, (a + (t if a > t else 0), b, t * 1.5), mat, bevel=0, flat=True, line=.3, uv=.8))
    return merge(q, line=.3)


def belt(skin, c, normal, n, width, thick, mat, gap=.002, **kw):
    p, o = ring_on(skin, c, normal, n, gap=gap); up = unit(normal); o2 = unit(o - np.outer(o @ up, up)); q = strap(p, o2, width, thick, mat, closed=True, **kw); return q, p, o2


def cloth_weights(B, hip_y, stiff=.35):
    """Abas: presas no quadril em cima e acompanhando a coxa do lado delas embaixo."""
    zc = B.J['hips'][2]
    def W(p, u, v):
        w = np.zeros(len(BONES)); k = smooth(.05, .75, v) * (1 - stiff) * (1.0 if p[2] > zc else .85); l = smooth(-.13, .13, p[0]); w[BI['hips']] = 1 - k; w[BI['upperleg.l']] = k * l; w[BI['upperleg.r']] = k * (1 - l)
        # O balanço cresce para a barra e se reparte entre as duas abas vizinhas.
        s = .8 * smooth(.08, .8, v); low = smooth(.45, 1, v); w *= 1 - s; g = math.degrees(math.atan2(p[0], p[2] - zc)); d = np.maximum(0, 1 - np.abs((np.array(base.SETORES) - g + 180) % 360 - 180) / 60)
        for i, x in enumerate(d / d.sum()): w[BI[f'aba{i}a']] += s * x * (1 - low); w[BI[f'aba{i}b']] += s * x * low
        return w
    return W


def ragged(rng, n, amp):
    k = rng.uniform(-1, 1, n) * amp; k[::2] += amp * .7; return lambda u: np.interp(u * (n - 1), range(n), k)


def tail(B, skin, c, normal, a0, a1, length, rng, mat='pano_aba', flare=.32, nu=16, nv=7, folds=4.5, depth=.014, rag=.03, gap=.006, stiff=.35, thick=.007, legs=None, clear=.022, **kw):
    """Aba de casaco do cinto para baixo, entre dois ângulos (0 = esquerda da pessoa, 90 = frente)."""
    t = np.radians(np.linspace(a0, a1, 40)); s, u, d = frame(normal, (0, 0, 1)); pts = []
    base_p, base_o = ring_on(skin, c, normal, 48, gap=gap); ang = np.unwrap(np.array([math.atan2(q @ np.array([0, 0, 1.]), q @ np.array([1., 0, 0])) for q in base_o])); order = np.argsort(ang % (2 * np.pi)); A = (ang % (2 * np.pi))[order]; PB, OB = base_p[order], base_o[order]
    def top(x): return np.array([np.interp(x, A, PB[:, k], period=2 * np.pi) for k in range(3)])
    rr = ragged(rng, max(9, nu), rag); ph = rng.uniform(0, 6); Lf = length if callable(length) else (lambda u: length)
    def pos(uu, v):
        x = np.radians(a0 + (a1 - a0) * uu); p = top(x); o = np.array([math.cos(x), 0, math.sin(x)]); L = Lf(uu) + (rr(uu) if v > .99 else 0) * 1.0; w = v ** 1.1
        fold = math.sin(uu * folds * 2 * np.pi + ph) * depth * (.25 + w); q = p + np.array([0, -1, 0]) * L * v + o * (flare * L * w * (.55 + .45 * v) + fold); 
        if legs is not None and v > 0:
            n_, nn, _, dist = legs.near(q); m = clear
            if (q - n_) @ nn < m and dist < .1: q = n_ + unit(nn * [1, .1, 1]) * m
        return q
    W = cloth_weights(B, c[1], stiff); return sheet(pos, nu, nv, thick, mat, W, lambda uu: np.array([math.cos(np.radians(a0 + (a1 - a0) * uu)), 0, math.sin(np.radians(a0 + (a1 - a0) * uu))]), **kw)


def limb_folds(B, s, bones, spots, amp):
    """Dobras em anel nas juntas."""
    a, b = B.J[bones[0] + s], B.J[bones[1] + s]; d = unit(b - a); L = np.linalg.norm(b - a); x, y, _ = frame(d, (0, 0, 1))
    def f(p):
        t = (p - a) @ d / L; q = p - a; th = math.atan2(q @ y, q @ x)
        return sum(amp * k * math.exp(-((t - c) / w) ** 2) * math.sin(t * L * 105 + math.sin(th + c * 9) * 1.5 + c * 30) for c, w, k in spots)
    return f


def build(outfit, rng):
    B = base.Body(TARGETS, 1.80); scale_head(B, 1.05); esp = outfit == 'espadachim'; rags = outfit == 'descartado'; nu = outfit == 'treino'; fist = None
    if not esp: aberta = B.v; B.grip('.L', .0168); fist = B.v; B.v = aberta  # a mesma mão, fechada em um cabo
    B.relax('.L'); B.grip('.R', .0168)
    B.make_joints(); J = B.J
    F = dict(iris=.0084, irisc='#d08a24' if esp else '#5f7fb8', look=0, irisy=-.0004, b0=.0095, b1=.052, brow_up=.0190, arch=.0050, tilt=.0105, browt=.0056, browc=pintura.hx('#15111a'), hollow=.62, ember=esp); face_landmarks(B, F)
    if True: pintura.FACE['mark'] = [(J['hand.l'] + np.array([0.02, .035, .02]), .013)]
    P = []; X = np.array; full = Skin.of(body_part(B, 'body', 'pele')); neck = J['head']; w_y = J['spine'][1] + .005
    elbow = {s: J['lowerarm' + s] for s in ('.l', '.r')}; upd = {s: unit(J['lowerarm' + s] - J['upperarm' + s]) for s in elbow}; lod = {s: unit(J['wrist' + s] - J['lowerarm' + s]) for s in elbow}; ll = np.linalg.norm(J['wrist.l'] - J['lowerarm.l']); ul = np.linalg.norm(J['lowerarm.l'] - J['upperarm.l'])
    arm_w = lambda W, s: sum(W[BI[b]] for b in ARM(s))
    # --- Pele: cabeça, colo e antebraços ---
    vneck = lambda p: .052 * smooth(1.30, 1.47, p[1]) + .004
    head = skin_part(B, lambda c, W: W[BI['head']] > .35 or (c[1] > 1.27 and abs(c[0]) < .10 and c[2] > .02) or (c[1] > neck[1] - .13 and abs(c[0]) < .10), 2650)
    fim = lambda c: fist is None or c[0] < 0 or (c - elbow['.l']) @ lod['.l'] < ll - .026  # o resto da mão esquerda vem à parte
    hands = skin_part(B, lambda c, W: fim(c) and (max((c - elbow[s]) @ lod[s] / ll if W[BI['lowerarm' + s]] + W[BI['hand' + s]] + W[BI['wrist' + s]] > .5 else 0 for s in elbow) > (.12 if rags else .22 if esp else .55) or (rags and c[0] < 0 and W[BI['upperarm.r']] + W[BI['lowerarm.r']] > .5 and (c - J['upperarm.r']) @ upd['.r'] > -ul * .08) or (rags and np.linalg.norm(c - J['upperarm.r']) < .15)), 1050 if rags else 800); hands.line = .5 * np.ones(len(hands.v))
    if nu: F['torso'] = pintura.FACE['torso'] = True; head = skin_part(B, lambda c, W: W[BI['head']] > .35 or ossuario.bare_keep(B, w_y, fim)(c, W), 4300); hands = None
    if fist is not None:  # a mão esquerda tem duas formas; o grilhão cobre a emenda
        at = lambda c: (c - elbow['.l']) @ lod['.l'] - ll + .032; own = lambda c, W: W[BI['lowerarm.l']] + W[BI['hand.l']] + W[BI['wrist.l']] > .5
        solta = B.v
        for g, v in (('mao', solta), ('punho', fist)): B.v = v; q = skin_part(B, lambda c, W: own(c, W) and at(c) > -.010, 440); q.line = .5 * np.ones(len(q.v)); P += group(g, q)
        B.v = solta
    head.tag = outfit; P += [head] + ([] if nu else [hands]) + eyes(B)
    # --- Camisa de linho ---
    def vopen(p): return 1.0 if p[2] < neck[2] - .02 or p[1] < 1.29 else abs(p[0]) - (.048 * smooth(1.29, 1.48, p[1]) + .001)
    shirt = shell(B, lambda c, W: W[BI['head']] < .25 and (W[BI['chest']] + W[BI['spine']] + W[BI['hips']] > .5 and c[1] > w_y - .06 or arm_w(W, '.l') + arm_w(W, '.r') > .4), .010 if esp else .015, 'linho' if esp else 'linho_velho' if rags else 'camisa', relaxes=7, drop=vopen, target=950 if esp else 1500,
                  cuts=[(ARM('.l'), elbow['.l'] + lod['.l'] * ll * (.26 if esp or rags else .66), lod['.l']), (ARM('.r'), elbow['.r'] + lod['.r'] * ll * (.26 if esp else -.35 if rags else .66), lod['.r'] + (X([.35, 0, .3]) if rags else 0)), ((), X([0, neck[1] - .055, 0]), X([0, 1, -.35])), ((), X([0, w_y - .05, 0]), X([0, -1, 0]))],
                  disp=lambda p: sum(limb_folds(B, s, ('upperarm', 'lowerarm'), [(.9, .22, 1), (.45, .2, .5)], .0035 if esp else .0055)(p) for s in elbow if (p[0] > .2) == (s == '.l') and abs(p[0]) > .2) + (0 if esp else .0045 * math.sin(p[0] * 58 + math.sin(p[1] * 13) * 1.6 + (3 if p[2] < 0 else 0)) * (1 - smooth(1.16, 1.34, p[1])) * (abs(p[0]) < .2)))
    if nu: shirt = ossuario.chest_wrap(B, sys.modules[__name__])
    P.append(shirt); inner = Skin.of(shirt)
    for s in elbow:  # punho enrolado
        if nu or (s == '.r' and rags): continue
        c = elbow[s] + lod[s] * ll * (.20 if esp or rags else .62); pth, o = ring_on(inner, c, lod[s], 14, far=.14); r = np.linalg.norm(pth - pth.mean(0), axis=1).mean(); a, b, d = frame(lod[s]); m = pth.mean(0)
        rr = [ellipse(m + d * z, a, b, r + g, r + g, 14) for z, g in ((-.022, -.002), (-.026, .008), (-.010, .013), (.004, .009), (.016, .014), (.032, .012), (.036, .001), (.028, -.006))]; q = loft(rr, shirt.mat, caps=(False, False)); q.e[:] = .2; q.W = full.weights(q.v); P.append(q)
    # --- Calça ---
    boot_t = .40; folds = {s: limb_folds(B, s, ('upperleg', 'lowerleg'), [(.05, .10, .7), (1.0, .16, 1.1), (1.28, .10, 1.3)], .0065) for s in elbow}
    pants = shell(B, lambda c, W: c[1] < w_y + .05 and sum(W[BI[b]] for s in elbow for b in ('upperleg' + s, 'lowerleg' + s)) + W[BI['hips']] + W[BI['spine']] > .5, lambda p: .012 + .012 * smooth(J['lowerleg.l'][1] + .12, J['lowerleg.l'][1] - .12, p[1]) if False else .013 + .010 * smooth(.36, .42, p[1]) * (1 - smooth(J['lowerleg.l'][1] - .06, J['lowerleg.l'][1] + .14, p[1])) - .006 * (1 - smooth(.33, .38, p[1])), 'calca_trapo' if rags else 'calca', relaxes=8, target=950,
                  cuts=[((), X([0, w_y + .015, 0]), X([0, 1, 0]))] + [(LEG(s), J['lowerleg' + s] + (J['foot' + s] - J['lowerleg' + s]) * (boot_t + .03), X([0, -1, 0])) for s in elbow], disp=lambda p: folds['.l' if p[0] > 0 else '.r'](p))
    if nu: pants = ossuario.loose_pants(B, dict(w_y=w_y), LEG, sys.modules[__name__])
    P.append(pants)
    legs = Skin.of(pants, body_part(B, 'body', 'pele')); torso = Skin.of(shirt, pants)
    if not esp: return plain(B, outfit, rng, P, dict(shirt=shirt, pants=pants, legs=legs, torso=torso, full=full, neck=neck, w_y=w_y, elbow=elbow, upd=upd, lod=lod, ll=ll, ul=ul), solta, fist)
    for s in elbow: P += boots(B, s, full, top_t=boot_t)
    # --- Casaco ---
    open_w = lambda y: .040 + .038 * smooth(1.10, 1.42, y) + .02 * (1 - smooth(1.02, 1.14, y))
    jy = w_y - .01
    def jdrop(p): return 1.0 if p[2] < .0 or abs(p[0]) > .2 else abs(p[0]) - open_w(p[1])
    sl = {'.l': .90, '.r': .90}
    jac = shell(B, lambda c, W: W[BI['head']] < .3 and (W[BI['chest']] + W[BI['spine']] + W[BI['hips']] > .5 and c[1] > jy - .05 or W[BI['upperarm.l']] + W[BI['upperarm.r']] > .35), .021, 'pano', relaxes=9, drop=jdrop, target=1050, thick=.010, under=inner, min_gap=.011, tag=outfit,
                cuts=[(ARM(s), J['upperarm' + s] + upd[s] * ul * sl[s], upd[s] + (X([0, 0, .25]) if s == '.l' else 0)) for s in elbow] + [((), X([0, neck[1] - .045, 0]), X([0, 1, -.35])), ((), X([0, jy, 0]), X([0, -1, 0]))],
                disp=lambda p: .0035 * math.sin(p[1] * 70 + p[0] * 22) * (1 - smooth(1.12, 1.3, p[1])))
    # O que o casaco cobre não precisa existir.
    shirt_all = Skin.of(shirt); hid = lambda c: c[1] > jy + .04 and (c[2] < -.02 or abs(c[0]) > open_w(c[1]) + .035) and all((c - J['upperarm' + s]) @ upd[s] < ul * sl[s] - .05 for s in elbow if (c[0] > 0) == (s == '.l'))
    shirt.f = [f for f in shirt.f if not hid(shirt.v[f].mean(0))]; clean(shirt); P.append(jac); outer = Skin.of(jac, shirt, pants)
    # Gola
    nc = X([0, neck[1] - .05, neck[2] - .012]); a_s = np.radians(np.linspace(118, 422, 19)); H = .060; rings = []
    for gi, (h, r0) in enumerate(((-.050, 1.42), (.004, 1.04), (.5, 1.10), (1.0, 1.34), (1.0, 1.28), (.5, 1.03), (-.02, .96))):
        z = []
        for x in a_s:
            fr = smooth(.25, 1, math.sin(x)); hh = h * H * (1 - .42 * fr) if h > .1 else h; rx, rz = .078 * r0, .083 * r0; z.append(nc + X([math.cos(x) * rx, hh - .020 * math.sin(x) * (1 if True else 0) - (.026 * fr if h < .1 else .018 * fr), math.sin(x) * rz]))
        rings.append(np.array(z))
    js = Skin.of(jac)
    for r in rings[:1]:
        for i, q in enumerate(r): h, nn, _, _ = js.near(q); r[i] = h + nn * .003 - X([0, .004, 0])
    col = loft(rings, 'pano', caps=(False, False), closed=False, uv=1); col.W = full.weights(col.v); col.W[:, :] = 0; col.W[:, BI['chest']] = 1; col.e[:] = np.where((col.a > .45) & (col.a < .72), .013, .2); col.tag = 'gola'; P.append(col)
    c0 = X([0, w_y - .010, J['spine'][2] + .012])
    # Duas camadas de aba, compridas do lado esquerdo.
    P.append(tail(B, outer, c0, (0, 1, 0), 128, 268, lambda u: .44 + .22 * smooth(.2, .95, u), rng, legs=legs, nu=14, nv=8, folds=3.2, gap=.004, rag=.05, flare=.40, uv=.9, tag=outfit))
    P.append(tail(B, outer, c0, (0, 1, 0), 272, 415, lambda u: .70 - .12 * smooth(.2, .95, u), rng, legs=legs, nu=14, nv=8, folds=3.2, gap=.005, rag=.05, flare=.40, uv=.9, tag=outfit))
    P.append(tail(B, outer, c0, (0, 1, 0), 140, 400, lambda u: .17 + .09 * abs(math.sin(u * 9.4)), rng, legs=legs, nu=20, nv=4, folds=5, gap=.013, rag=.018, flare=.50, uv=.9, tag=outfit))
    P[-1].W = P[-1].W
    waist = Skin.of(jac, shirt, pants, P[-1], P[-2], P[-3]); b1, bp, bo = belt(waist, c0 + [0, .012, 0], (0, 1, 0), 24, .044, .008, 'couro', gap=.004); b1.W = full.weights(b1.v); P.append(b1); fr = bp[np.argmax(bp[:, 2])]; bk = buckle(fr + [0, 0, .010], (0, 0, 1), (0, 1, 0), .046, .050); P.append(bk.rigid('spine')); b1.W[:] = 0; b1.W[:, BI['spine']] = .5; b1.W[:, BI['hips']] = .5; bk.W = np.tile(b1.W[:1], (len(bk.v), 1))
    nrm = unit([.30, 1, .10]); w2 = Skin.of(*[q for q in P if q.mat in ('pano_aba', 'calca', 'pano')]); b2, bp2, bo2 = belt(w2, c0 + [0, -.060, 0], nrm, 22, .034, .007, 'couro_escuro', gap=.004, ); b2.rigid('hips'); P.append(b2)
    k = int(np.argmin(np.linalg.norm(bp2 - (c0 + X([.05, -.05, .2])), axis=1))); P.append(buckle(bp2[k] + bo2[k] * .010, bo2[k], nrm, .036, .038).rigid('hips'))
    # Ponta do cinto e bolsas.
    for ang, sz in ((200, (.066, .070, .034)), (232, (.052, .058, .030))):
        x = X([math.cos(math.radians(ang)), 0, -abs(math.sin(math.radians(ang)))]); h = w2.ray(c0 + x * .5 + [0, -.075, 0], -x); s_ = np.cross((0, 1, 0), x); R = np.stack([s_, X([0, 1., 0]), x], 1); P.append(box(h + x * sz[2] * .45, R, sz, 'couro', bevel=.008, uv=.9).rigid('hips')); P.append(box(h + x * sz[2] * .55 + [0, sz[1] * .27, 0], R, (sz[0] * 1.08, sz[1] * .52, sz[2] * 1.08), 'couro_escuro', bevel=.007, uv=.9).rigid('hips')); P.append(dome(h + x * sz[2] * 1.08 + [0, sz[1] * .10, 0], x, .006, .005, 'latao').rigid('hips'))
    # Bainha: do quadril esquerdo para trás.
    h = w2.ray(c0 + X([.5, -.08, -.03]), X([-1, 0, 0])) + X([.030, 0, 0]); d = unit([.10, -.80, -.42]); s_, u_, _ = frame(d, (1, 0, 0)); rg = [ellipse(h + d * z, s_, u_, w, t, 8, 2.6) for z, w, t in ((-.050, .027, .015), (-.046, .031, .018), (.0, .031, .018), (.004, .027, .014), (.30, .025, .012), (.56, .020, .010))]
    sc = loft(rg, 'couro_escuro', uv=.8); sc.a[:] = 0; sc.b[:] = 0; tip = loft([ellipse(h + d * z, s_, u_, w, t, 8, 2.4) for z, w, t in ((.50, .026, .015), (.505, .028, .017), (.585, .022, .013), (.615, .006, .005))], 'latao', uv=.8); mouth = loft([ellipse(h + d * z, s_, u_, w, t, 8, 2.4) for z, w, t in ((-.056, .030, .018), (-.054, .034, .021), (-.018, .034, .021), (-.014, .030, .018))], 'latao', uv=.8); band_ = loft([ellipse(h + d * z, s_, u_, w, t, 8, 2.4) for z, w, t in ((.10, .029, .017), (.102, .031, .019), (.128, .031, .019), (.13, .029, .017))], 'latao', uv=.6)
    for q in (sc, tip, mouth, band_): P.append(q.rigid('hips'))
    # Tira na coxa direita.
    t0 = J['upperleg.r'] + (J['lowerleg.r'] - J['upperleg.r']) * .42; tb, tp, to_ = belt(Skin(pants.v, [f for f in pants.f if pants.v[f][:, 0].mean() < -.01]), t0, J['upperleg.r'] - J['lowerleg.r'], 14, .026, .006, 'couro', gap=.001); P += [tb.rigid('upperleg.r'), buckle(tp[int(np.argmax(tp[:, 2] - tp[:, 0]))] + unit(X([-.7, 0, .7])) * .009, (-.7, 0, .7), (0, 1, 0), .030, .032).rigid('upperleg.r')]
    # Correia no peito e ombreira do lado da espada.
    ch = Skin.of(jac, shirt); fwd = [(-.105, 1.56, -.01), (-.115, 1.47, .10), (-.07, 1.37, .14), (-.02, 1.29, .15), (.04, 1.20, .15), (.095, 1.12, .13), (.13, 1.075, .09)]; bck = [(-.105, 1.56, -.01), (-.115, 1.47, -.09), (-.08, 1.37, -.14), (-.03, 1.28, -.15), (.03, 1.19, -.14), (.09, 1.11, -.11), (.135, 1.07, -.03)]
    for path in (fwd, bck):
        q = np.array(path); L = np.linspace(0, len(q) - 1, 15); q = np.stack([np.interp(L, range(len(q)), q[:, k]) for k in range(3)], 1); pp, oo = project(ch, q, .004); pp[1:-1] = (pp[:-2] + pp[1:-1] * 2 + pp[2:]) / 4; oo = unit(np.array([oo[max(0, i - 2):i + 3].mean(0) for i in range(len(oo))])); st = strap(pp, oo, .032, .007, 'couro'); st.W = full.weights(st.v); aw = st.W[:, [BI['upperarm.r'], BI['upperarm.l']]].sum(1); st.W[:, BI['chest']] += aw; st.W[:, [BI['upperarm.r'], BI['upperarm.l']]] = 0; P.append(st)
        if path is fwd: P.append(buckle(pp[7] + oo[7] * .009, oo[7], unit(pp[6] - pp[8]), .036, .036).rigid('chest'))
    P += pauldron(B, '.r', 4, .118, 'aco', 'latao', wide=1.15); P += pauldron(B, '.l', 2, .096, 'aco', 'latao'); P += armor(B, full, elbow, lod, ll)
    sh = J['upperarm.r']; o = unit(X([-.62, .78, .12])); P += [set_weights(q, {'upperarm.r': .55, 'chest': .45}) for q in gem(sh + o * .130, o, (0, 0, 1), .026)]
    P += scarf(B, nc, rng)
    return ending(B, P, rng, full, lod)


def ending(B, P, rng, full, lod, loose=False):
    J = B.J; X = np.array
    # --- Grilhão aberto no pulso esquerdo e cabelo ---
    cw = J['wrist.l'] - lod['.l'] * .032; pth, o = ring_on(full, cw, lod['.l'], 12, far=.10); r = np.linalg.norm(pth - pth.mean(0), axis=1).mean() + .009; a, b, d = frame(lod['.l']); m = pth.mean(0)
    P.append(loft([ellipse(m + d * z, a, b, r + g, r + g, 14) for z, g in ((-.017, -.004), (-.017, .004), (-.012, .007), (.012, .007), (.017, .004), (.017, -.004))], 'ferro', caps=(False, False), uv=1.1, flat=True).rigid('lowerarm.l'))
    low = min((m + a * r * math.cos(x) + b * r * math.sin(x) for x in np.linspace(0, 6.28, 24)), key=lambda q: q[1] - q[2] * .2); P.append(chain([low, low + [.004, -.055, .004], low + [.010, -.115, .0]], 'ferro', R=.0125, r=.0048, long=.007).rigid('pingol')); J['pingol'] = low
    locks = hair(B, rng); P += locks; B.blink(P)
    if loose:  # capuz e elmo escondem as mechas; gola alta, só as da nuca
        group('cabelo', *locks[1:-8]); group('topete', *locks[-8:]); F = pintura.FACE; group('nuca', *[p for p in locks[1:-8] if p.v[:, 1].min() < F['eye'][1] - .085 * F['h'] / .235 and p.v[:, 2].mean() < F['eye'][2] - .07])
    return B, P


def group(name, *parts):
    """Peças que o jogo mostra ou esconde juntas."""
    for p in parts: p.grupo = name
    return list(parts)


def cord(path, out, r, mat='corda', closed=False, sides=5, **kw):
    """Corda: seção redonda ao longo do caminho."""
    p = np.asarray(path, float); o = np.asarray(out, float); n = len(p); d = unit(np.roll(p, -1, 0) - np.roll(p, 1, 0)) if closed else unit(np.gradient(p, axis=0)); rings = []
    for i in range(n): s = unit(np.cross(d[i], o[i])); rings.append(ellipse(p[i], s, unit(np.cross(s, d[i])), r, r, sides))
    return fix(loft(rings + rings[:1] if closed else rings, mat, caps=(not closed, not closed), **kw))


def foot_wraps(B, s, full):
    """Pés enfaixados: o volume do pé, sem salto nem cano, e voltas de pano na canela."""
    out = [p for p in boots(B, s, full, top_t=.50, mat='atadura', cuff=False, wide=.90, k=.93)]
    kn, an, to = B.J['lowerleg' + s], B.J['foot' + s], B.J['toes' + s]; f = unit((to - an) * [1, 0, 1]); side = np.cross((0, 1, 0), f)
    for i, t in enumerate((.54, .67, .80, .93)):
        c = kn + (an - kn) * t; nrm = unit(an - kn + side * (.10 if i % 2 else -.12)); pth, _ = ring_on(Skin.of(out[0]), c, nrm, 14, gap=.001, far=.2)
        q = strap(pth, unit(pth - pth.mean(0)), .046 - .004 * i, .006, 'atadura', closed=True, uv=.7, line=.5); q.W = leg_weights(B, q.v, s); out.append(q)
    return out


def plain(B, outfit, rng, P, k, solta, fist):
    """Trapos da Cerimônia e Couro de Guarda: roupa simples, com lugar para as peças da classe."""
    J = B.J; X = np.array; rags = outfit == 'descartado'; shirt, pants, legs, torso, full, neck, w_y, elbow, upd, lod, ll, ul = (k[n] for n in ('shirt', 'pants', 'legs', 'torso', 'full', 'neck', 'w_y', 'elbow', 'upd', 'lod', 'll', 'ul'))
    c0 = X([0, w_y - .010, J['spine'][2] + .012]); sleeves = []; H = sys.modules[__name__]
    if outfit == 'treino': q, over, sleeves = ossuario.training(B, rng, P, dict(k, c0=c0), H); P += q
    elif rags:
        for s in elbow: P += foot_wraps(B, s, full)
        # Barra da camisa solta sobre a calça.
        P.append(tail(B, torso, c0 + X([0, .012, 0]), (0, 1, 0), 92, 268, lambda u: .150 + .03 * math.sin(u * 5), rng, mat='linho_velho', legs=legs, nu=14, nv=4, folds=3.6, depth=.010, gap=.004, rag=.030, flare=.30)); P.append(tail(B, torso, c0 + X([0, .012, 0]), (0, 1, 0), 272, 448, lambda u: .165 - .03 * math.sin(u * 4), rng, mat='linho_velho', legs=legs, nu=14, nv=4, folds=3.6, depth=.010, gap=.004, rag=.034, flare=.30))
        body = Skin.of(shirt, pants, P[-1], P[-2])
        for i, (dy, tilt) in enumerate(((.006, .05), (-.012, -.04))):
            pth, o = ring_on(body, c0 + X([0, dy, 0]), unit([tilt, 1, .04]), 20, gap=.006); q = cord(pth, o, .0085, closed=True, uv=.8); q.rigid('hips'); q.W[:] = 0; q.W[:, BI['hips']] = .5; q.W[:, BI['spine']] = .5; P += group('cinto', q)
        i = int(np.argmin(np.linalg.norm(pth - (c0 + X([.05, 0, .14])), axis=1))); K = pth[i] + o[i] * .012; P += group('cinto', dome(K, o[i], .021, .017, 'corda', seg=8).rigid('hips'))
        for dx, L in ((-.012, .17), (.016, .12)): t = np.linspace(0, 1, 6); path = K + np.outer(t, [dx * 2.0, -L, .012]) + np.outer(np.sin(t * 5), [.006, 0, 0]); q = cord(path, np.tile(o[i], (6, 1)), .0068, uv=.7); q.W = np.zeros((len(q.v), len(BONES))); w = smooth(.1, 1, (K[1] - q.v[:, 1]) / L) * .8; q.W[:, BI['hips']] = 1 - w; q.W[:, BI['aba0a']] = w; P += group('cinto', q)
        over = Skin.of(shirt, pants, *[p for p in P if p.mat == 'linho_velho'])
    else:
        for s in elbow: P += boots(B, s, full, top_t=.40)
        inner = Skin.of(shirt); jy = w_y - .01
        vest = shell(B, lambda c, W: W[BI['head']] < .3 and (c[1] > jy - .05 and sum(W[BI[b]] for b in ('chest', 'spine', 'hips', 'upperarm.l', 'upperarm.r')) > .5), .024, 'colete', relaxes=10, drop=lambda p: 1.0 if p[2] < 0 or p[1] < 1.30 else abs(p[0]) - .062 * smooth(1.30, 1.46, p[1]), target=1000, thick=.012, under=inner, min_gap=.011,
                     cuts=[(ARM(s), J['upperarm' + s] + upd[s] * ul * .10, upd[s] + X([0, .35, 0])) for s in elbow] + [((), X([0, neck[1] - .050, 0]), X([0, 1, -.35])), ((), X([0, jy, 0]), X([0, -1, 0]))]); P.append(vest)
        body = Skin.of(vest, shirt, pants)
        for a0, a1, L in ((98, 176, .17), (184, 266, .20), (274, 356, .20), (4, 82, .17)): P.append(tail(B, body, c0, (0, 1, 0), a0, a1, L, rng, mat='colete', legs=legs, nu=7, nv=4, folds=.5, depth=.004, gap=.004, rag=.004, flare=.34, thick=.010))
        w1 = Skin.of(vest, shirt, pants, *P[-4:]); b1, bp, bo = belt(w1, c0 + X([0, .010, 0]), (0, 1, 0), 24, .046, .009, 'couro_escuro', gap=.004); b1.W = np.zeros((len(b1.v), len(BONES))); b1.W[:, BI['spine']] = .5; b1.W[:, BI['hips']] = .5; fr = bp[np.argmax(bp[:, 2])]; bk = buckle(fr + [0, 0, .011], (0, 0, 1), (0, 1, 0), .046, .052, mat='ferro'); bk.W = np.tile(b1.W[:1], (len(bk.v), 1)); P += group('cinto', b1, bk)
        # Tiras cruzadas no peito e nas costas, com fivela de ferro.
        n0 = len(P)
        for sg in (1, -1):
            fwd = [(-.105, 1.56, -.01), (-.112, 1.47, .10), (-.075, 1.37, .15), (-.02, 1.28, .16), (.04, 1.19, .16), (.10, 1.09, .13)]; bck = [(-.105, 1.56, -.01), (-.112, 1.47, -.10), (-.07, 1.36, -.15), (0, 1.25, -.16), (.06, 1.16, -.15), (.11, 1.09, -.11)]
            for path in ((fwd, bck) if sg > 0 else (bck,)):
                q = np.array(path) * [sg, 1, 1]; L = np.linspace(0, 5, 13); q = np.stack([np.interp(L, range(6), q[:, j]) for j in range(3)], 1); pp, oo = project(Skin.of(vest), q, .004 if sg > 0 else .009); pp[1:-1] = (pp[:-2] + pp[1:-1] * 2 + pp[2:]) / 4; oo = unit(np.array([oo[max(0, i - 2):i + 3].mean(0) for i in range(len(oo))])); st = strap(pp, oo, .034, .007, 'couro'); st.W = full.weights(st.v); aw = st.W[:, [BI['upperarm.r'], BI['upperarm.l']]].sum(1); st.W[:, BI['chest']] += aw; st.W[:, [BI['upperarm.r'], BI['upperarm.l']]] = 0; P.append(st)
                if path is fwd: P.append(buckle(pp[6] + oo[6] * .010, oo[6], unit(pp[5] - pp[7]), .038, .038, mat='ferro').rigid('chest'))
        if outfit in segundo.CLASSES or outfit in ossuario.OUTFITS: del P[n0:]  # no estágio II, o peito é da classe
        # Braçais de couro e bolsa no quadril direito.
        for s in elbow: P.append(bracer(B, full, s, elbow, lod, ll, 'couro', .013, .30, .86))
        x = unit(X([-.8, 0, -.6])); h = w1.ray(c0 + x * .5 + [0, -.070, 0], -x); R = np.stack([np.cross((0, 1, 0), x), X([0, 1., 0]), x], 1); P += [box(h + x * .018, R, (.074, .076, .038), 'couro', bevel=.009, uv=.9).rigid('hips'), box(h + x * .022 + [0, .020, 0], R, (.080, .040, .041), 'couro_escuro', bevel=.007, uv=.9).rigid('hips')]
        over = Skin.of(vest, shirt, pants, *[p for p in P if p.mat == 'colete'])
        if outfit == 'costelas':
            q = ossuario.ribs(B, P, k, vest, H); P += q; over = Skin.of(vest, shirt, pants, *[p for p in P if p.mat == 'colete'], *q)
            for p in P: p.mat = 'colete_osso' if p.mat == 'colete' else p.mat
        if outfit == 'cinzas':
            P[:] = [p for p in P if p.mat != 'colete' and getattr(p, 'grupo', '') != 'cinto' and not (p.mat.startswith('couro') and p.W is not None and p.W[0, BI['hips']] == 1)]; q, over, sleeves = ossuario.ashes(B, rng, P, dict(k, over=over, c0=c0), H); P += q
    if outfit in segundo.CLASSES: P += segundo.dress(B, outfit, rng, P, dict(k, over=over, c0=c0, solta=solta, fist=fist)); return ending(B, P, rng, full, lod, True)
    P += swordsman(B, rng, over, legs, c0, full, elbow, lod, ll) + mage(B, rng, over, full, c0, upd, ul) + assassin(B, rng, over, full, c0) + guardian(B, over) + arcane(B, [full, Skin.of(shirt)] + sleeves + [Skin.of(p) for p in P if p.mat == 'couro' and p.W is not None and p.W[0, BI['lowerarm.r']] == 1], elbow, upd, lod, ll, ul) + reaper(B, over, solta, fist, elbow, lod, ll)
    # Os trapos param no estágio I: as peças do II pedem ao menos o Couro de Guarda, e sem elas o arquivo baixa mais depressa.
    if rags: P = [p for p in P if getattr(p, 'grupo', '') not in ('bainha2', 'aura', 'vento')]
    return ending(B, P, rng, full, lod)


def bracer(B, skin, s, elbow, lod, ll, mat, g, t0, t1):
    a, b, _ = frame(lod[s]); rr = []
    for t, k in ((t0, -.006), (t0, g + .004), (t0 + .03, g), ((t0 + t1) / 2, g), (t1 - .03, g), (t1, g + .003), (t1, -.004)):
        pth, _ = ring_on(skin, elbow[s] + lod[s] * ll * t, lod[s], 14, far=.12); m = pth.mean(0); r = np.linalg.norm(pth - m, axis=1).mean() + k; rr.append(ellipse(m, a, b, r * 1.04, r * 1.04, 14))
    return loft(rr, mat, caps=(False, False), uv=1.0).rigid('lowerarm' + s)


def sheath(top, d, wood):
    """Bainha: madeira amarrada com corda no começo; couro com filete dourado depois."""
    s_, u_, _ = frame(d, (1, 0, 0)); at = lambda z, w, t: ellipse(top + d * z, s_, u_, w, t, 8, 2.5); ring = lambda z0, z1, w, t, mat: loft([at(z0, w - .003, t - .003), at(z0 + .003, w, t), at(z1 - .003, w, t), at(z1, w - .003, t - .003)], mat, uv=.8)
    if wood:
        out = [loft([at(z, w, t) for z, w, t in ((-.052, .027, .016), (-.046, .031, .020), (.30, .028, .017), (.60, .024, .014), (.615, .018, .010))], 'bainha', uv=.9)]
        for z0, n in ((-.02, 4), (.27, 3), (.50, 2)):
            for i in range(n): p = at(z0 + i * .0125, .0305 - z0 * .008, .0205 - z0 * .007); out.append(cord(p, unit(p - p.mean(0)), .0058, closed=True, sides=4, uv=.6, line=.5))
        return out
    out = [loft([at(z, w, t) for z, w, t in ((-.050, .027, .015), (-.046, .031, .018), (.004, .031, .018), (.30, .027, .014), (.56, .022, .012))], 'couro_escuro', uv=.8), ring(-.056, -.012, .034, .021, 'latao'), ring(.10, .128, .032, .020, 'latao'), ring(.30, .322, .030, .018, 'latao'), loft([at(z, w, t) for z, w, t in ((.49, .025, .015), (.495, .029, .018), (.585, .023, .014), (.620, .005, .004))], 'latao', uv=.8)]
    # Filete por fora, da boca à ponteira.
    for sg in (1, -1): q = np.array([top + d * z + u_ * sg * (.0185 - z * .009) for z in np.linspace(-.01, .50, 6)]); out.append(strap(q, np.tile(u_ * sg, (6, 1)), .008, .004, 'latao', uv=.6, line=.3))
    return out


def swordsman(B, rng, over, legs, c0, full, elbow, lod, ll):
    """Espadachim por cima da roupa: faixa e bainha no estágio I; meia capa e ombreira, ou cachecol e braçadeiras, no II."""
    J = B.J; X = np.array; out = []; n0 = unit([-.08, 1, .04]); neck = J['head']
    b, bp, bo = belt(over, c0 + X([0, -.004, 0]), n0, 28, .074, .014, 'faixa', gap=.005); b.W = np.zeros((len(b.v), len(BONES))); b.W[:, BI['hips']] = .55; b.W[:, BI['spine']] = .45; b.e[:] = np.where(np.abs(b.b) > .95, .01, .2)
    i = int(np.argmin(np.linalg.norm(bp - (c0 + X([-.09, 0, .13])), axis=1))); kn = box(bp[i] + bo[i] * .018, np.stack(frame(bo[i]), 1), (.050, .046, .034), 'faixa', bevel=.012); kn.e[:] = .2; out += group('faixa', b, kn.rigid('hips'))
    for a0, a1, L in ((108, 125, .30), (121, 136, .21)): out += group('faixa', tail(B, over, c0 + X([0, -.03, 0]), (0, 1, 0), a0, a1, L, rng, mat='faixa', legs=legs, nu=4, nv=6, folds=.8, depth=.006, gap=.024, rag=.018, flare=.16))
    waist = Skin(np.concatenate([over.v, b.v]), [list(t) for t in over.t] + [[int(x) + len(over.v) for x in t] for t in fan(b.f)])
    top = waist.ray(c0 + X([.5, -.05, -.03]), X([-1, 0, 0])) + X([.030, 0, 0]); d = unit([.12, -.74, -.52])
    out += group('bainha1', *[q.rigid('hips') for q in sheath(top, d, True)]); out += group('bainha2', *[q.rigid('hips') for q in sheath(top, d, False)])
    # Lâmina de Aura: meia capa no ombro esquerdo, ombreira fina no braço da espada.
    cut = ragged(rng, 9, .035); z0 = J['chest'][2]
    def pos(u, v):
        # Passa por cima do ombro, da frente para as costas, e abre em leque até a coxa.
        x0 = .205 - .135 * u; t = v / .28
        if v <= .28:
            a = -.9 + 1.9 * t; q = over.ray(X([x0, J['upperarm.l'][1] - .02, z0 + .005]) + X([0, math.cos(a), -math.sin(a)]) * .5, X([0, -math.cos(a), math.sin(a)]), 1.0); q = q if q is not None else X([x0, 1.47, z0]); return q + X([.006 * (1 - u), math.cos(a), -math.sin(a)]) * (.016 + .004 * math.sin(u * 14))
        t = (v - .28) / .72; b = pos(u, .28); L = .74 - .20 * u + (cut(u) if v > .99 else 0)
        p = b + X([(.075 - .245 * u) * smooth(0, .8, t), -L * t, -.045 * smooth(0, .3, t) - .10 * t - .018 * math.sin(u * 16 + 1) * smooth(0, .5, t)]); q, n, _, dist = over.near(p); m = .024
        return q + unit(n * [1, .1, 1]) * m if v > 0 and (p - q) @ n < m and dist < .12 else p
    def W(p, u, v):
        w = np.zeros(len(BONES)); k = smooth(.45, .80, v); low = smooth(.65, 1, v); w[BI['chest']] = (1 - k); l = smooth(-.10, .16, p[0]); w[BI['aba2a']] = k * l * (1 - low); w[BI['aba2b']] = k * l * low; w[BI['aba3a']] = k * (1 - l) * (1 - low); w[BI['aba3b']] = k * (1 - l) * low; return w
    cape = sheet(pos, 12, 15, .008, 'capa', W, lambda u: X([0, .5, -1.]), uv=.85); out += group('aura', cape)
    q = np.array([(.150, 1.475, -.08), (.135, 1.50, .01), (.105, 1.44, .10), (.04, 1.38, .15), (-.05, 1.40, .14), (-.115, 1.47, .08), (-.115, 1.50, -.01), (-.10, 1.46, -.10)]); L = np.linspace(0, 7, 18); q = np.stack([np.interp(L, range(8), q[:, j]) for j in range(3)], 1); pp, oo = project(over, q, .010); pp[1:-1] = (pp[:-2] + pp[1:-1] * 2 + pp[2:]) / 4; st = strap(pp, oo, .024, .007, 'couro_escuro').rigid('chest'); out += group('aura', st, *[g.rigid('chest') for g in gem(pp[7] + oo[7] * .014, oo[7], (0, 1, 0), .020)]); out += group('aura', *pauldron(B, '.r', 3, .112, 'aco', 'latao', wide=1.1))
    # Duelista do Vento: cachecol comprido e braçadeiras leves.
    out += group('vento', *scarf(B, X([0, neck[1] - .05, neck[2] - .012]), rng)); out += group('vento', *[bracer(B, full, s, elbow, lod, ll, 'couro_escuro', .018, .27 if s == '.l' else .22, .74 if s == '.l' else .88) for s in elbow])
    return out


def across(over, path, gap, width, mat, n=18, buckle_at=None):
    """Correia que atravessa o tronco, deitada sobre a roupa. O caminho passa pelos pontos dados."""
    q = np.array(path); L = np.linspace(0, len(q) - 1, n); q = np.stack([np.interp(L, range(len(q)), q[:, j]) for j in range(3)], 1); pp, oo = project(over, q, gap); pp[1:-1] = (pp[:-2] + pp[1:-1] * 2 + pp[2:]) / 4; oo = unit(np.array([oo[max(0, i - 2):i + 3].mean(0) for i in range(n)]))
    out = [strap(pp, oo, width, .007, mat).rigid('chest')]
    if buckle_at is not None: i = buckle_at; out.append(buckle(pp[i] + oo[i] * .010, oo[i], unit(pp[i - 1] - pp[i + 1]), .036, .038, mat='ferro').rigid('chest'))
    return out


def mage(B, rng, over, full, c0, upd, ul):
    """Mago, estágio I: capuz de pano caído nas costas, sobre os ombros, e uma bolsa com rolos de papel."""
    J = B.J; X = np.array; out = []; neck = J['head']; nc = X([0, neck[1] - .05, neck[2] - .012]); zc = J['chest'][2]
    def bar(p): a = math.atan2(p[0], p[2] - zc); return 1.315 - .055 * smooth(.2, -.6, math.cos(a)) + .016 * math.sin(a * 9 + 1)
    folga = .012  # com o braço erguido, o ombro de baixo não pode furar o pano
    mantle = shell(B, lambda c, W: W[BI['head']] < .3 and c[1] > 1.18 and W[BI['chest']] + W[BI['spine']] + W[BI['upperarm.l']] + W[BI['upperarm.r']] > .5, .046 + folga, 'capuz', relaxes=16, target=440, thick=.010, under=over, min_gap=.026 + folga, drop=lambda p: p[1] - bar(p),
                   cuts=[(ARM(s), J['upperarm' + s] + upd[s] * ul * .36, upd[s]) for s in upd] + [((), X([0, neck[1] - .050, 0]), X([0, 1, -.35]))], uv=.8)
    out.append(mantle); body = Skin.of(mantle)
    # Gola larga do capuz e as dobras que ele faz ao cair.
    rings = []; n = 22
    for k in range(8):
        t = k / 8 * 2 * np.pi; z = []
        for i in range(n):
            x = i / n * 2 * np.pi; fr = smooth(.0, 1, math.sin(x)); fold = 1 + .30 * math.sin(x * 6 + t * 2) * abs(math.sin(t)); r, h = .022 * math.cos(t) * fold - .012 * math.sin(t), .040 * math.sin(t) * (1 + .20 * math.sin(x * 3)); z.append(nc + X([math.cos(x) * (.112 + r), .012 + h - .066 * fr, math.sin(x) * (.112 + .016 * fr + r)]))
        rings.append(X(z))
    out.append(loft(rings + rings[:1], 'capuz', caps=(False, False), uv=.8).rigid('chest'))
    rr = []; d = unit(X([0, -1, -.10])); top = nc + X([0, .030, -.10])
    for t in (0, .10, .28, .50, .70, .86, .96, 1):
        c = top + d * .30 * t; h = body.ray(c + X([0, 0, -.5]), X([0, 0, 1.])); w = np.interp(t, [0, .15, .45, .75, .92, 1], [.105, .128, .122, .080, .036, .008]); dp = np.interp(t, [0, .3, .6, .85, 1], [.034, .052, .056, .034, .006]); c[2] = min(c[2], (h[2] if h is not None else c[2]) - dp * .72)
        a = np.linspace(0, 2 * np.pi, 18, endpoint=False); k = 1 + .10 * np.sin(a * 5 + t * 5) * smooth(0, .3, t); rr.append(c + np.outer(np.cos(a) * w * k, [1, 0, 0]) + np.outer(np.sin(a) * dp * k, [0, .25, 1.]))
    bag_ = loft(rr, 'capuz', uv=.85).rigid('chest'); out.append(bag_); back = Skin(np.concatenate([body.v, bag_.v]), [list(t) for t in body.t] + [[int(x) + len(body.v) for x in t] for t in fan(bag_.f)])
    for drop_, wd, r in ((.055, .118, .019), (.125, .108, .015)):
        a = np.linspace(-1, 1, 9); q = np.stack([a * wd, nc[1] + .035 - drop_ * (1 - a ** 2) - .012 * a ** 2, np.full(9, nc[2] - .3)], 1); hit = [back.ray(p, X([0, 0, 1.])) for p in q]; q = X([h if h is not None else p + X([0, 0, .2]) for h, p in zip(hit, q)]); q[1:-1] = (q[:-2] + q[1:-1] * 2 + q[2:]) / 4; c_ = cord(q + X([0, 0, -.004]), np.tile(X([0, .3, -1.]), (9, 1)), r, mat='capuz', uv=.8); c_.e[:] = .2; out.append(c_.rigid('chest'))
    # Botão de madeira que fecha a gola.
    f = body.ray(nc + X([0, -.105, .5]), X([0, 0, -1.])); out.append(dome((f if f is not None else nc + X([0, -.1, .14])) + X([0, 0, .002]), X([0, .25, 1]), .020, .014, 'bainha', seg=8).rigid('chest'))
    # Bolsa de papéis no quadril esquerdo, com a alça atravessada.
    out += across(over, [(-.105, 1.56, -.01), (-.112, 1.47, .10), (-.075, 1.37, .15), (-.01, 1.28, .16), (.06, 1.18, .16), (.125, 1.08, .11), (.16, 1.00, .03)], .005, .028, 'couro_escuro'); out += across(over, [(-.105, 1.56, -.01), (-.112, 1.47, -.10), (-.07, 1.36, -.15), (0, 1.25, -.16), (.07, 1.15, -.15), (.13, 1.06, -.11), (.16, 1.00, -.04)], .005, .028, 'couro_escuro')
    h = over.ray(c0 + X([.5, -.105, -.035]), X([-1, 0, 0])); o = unit(X([1, .05, -.18])); R = np.stack([unit(np.cross((0, 1, 0), o)), X([0, 1., 0]), o], 1); at = lambda x, y, z: h + R @ X([x, y, z])
    out += [box(at(0, 0, .036), R.T, (.170, .160, .056), 'couro', bevel=.012, uv=.9), box(at(0, .036, .042), R.T, (.180, .096, .062), 'couro_escuro', bevel=.009, uv=.9), buckle(at(0, -.010, .076), o, (0, 1, 0), .030, .034, mat='ferro')]
    for x, y, r, tilt, L in ((-.050, .070, .015, -.22, .150), (-.012, .080, .017, .06, .170), (.030, .066, .013, .20, .140)):
        dd = unit(R @ X([tilt, 1, .10])); s_, u_, _ = frame(dd, o); p0 = at(x, y - .04, .036); out.append(loft([ellipse(p0 + dd * z, s_, u_, r * k, r * k, 9) for z, k in ((0, 1), (L, 1), (L + .001, .72), (L - .012, .5))], 'papel', uv=.8)); out.append(cord(ellipse(p0 + dd * L * .62, s_, u_, r + .001, r + .001, 8), unit(ellipse(p0 * 0, s_, u_, 1, 1, 8)), .0032, closed=True, sides=4, uv=.5, line=.4))
    for q in out:
        if q.W is None: q.rigid('hips')
    return group('capuz', *out)


def face_cloth(B, mat, top=None, low=None, loose=1.0):
    """Pano em volta do rosto, do nariz ao queixo. `top` e `low` dão a altura das bordas por ângulo, em graus."""
    J = B.J; X = np.array; F = pintura.FACE; h = F['h'] / .235; neck = J['head']; nc = X([0, neck[1] - .05, neck[2] - .012]); ey, ez = F['eye'][1], F['eye'][2]
    top = top or ([0, 14, 40, 75, 105, 180], [F['nose'] + .024 * h, F['nose'] + .016 * h, ey - .022 * h, ey - .036 * h, ey - .052 * h, ey - .075 * h]); low = low or ([0, 45, 100, 180], [F['chin'] - .034, F['chin'] - .016, nc[1] + .02, nc[1] + .035])
    head = Skin.of(body_part(B, 'body', 'pele')); C = X([0, 0, ez - .070 * h]); n, m = 30, 11; A = np.linspace(0, 2 * np.pi, n, endpoint=False); rad = np.zeros((m, n)); hy = np.zeros((m, n))
    for i, a in enumerate(A):
        g = abs(math.degrees(math.atan2(math.sin(a), math.cos(a)))); y1 = np.interp(g, *top); y0 = np.interp(g, *low)
        for j in range(m): y = y1 + (y0 - y1) * j / (m - 1); o = X([math.sin(a), 0, math.cos(a)]); q = head.ray(C * [0, 0, 1] + X([0, y, 0]) + o * .35, -o, .4); hy[j, i] = y; rad[j, i] = np.linalg.norm((q - C)[[0, 2]]) if q is not None else .06
    for j in range(1, m): rad[j] = np.maximum(rad[j], rad[j - 1] - (.002 + .0016 * j))  # o pano cai do nariz e do queixo, sem entrar na boca
    for _ in range(2): p_ = np.pad(rad, ((0, 0), (1, 1)), mode='wrap'); rad = np.maximum(rad, (p_[:, :-2] + p_[:, 1:-1] + p_[:, 2:]) / 3)
    fold = lambda i, j: .0030 * loose * math.sin(A[i] * 5 + j * 1.5) * smooth(1, 4, j); rr = [X([C + X([math.sin(a) * (rad[j, i] + .008 + fold(i, j)), hy[j, i], math.cos(a) * (rad[j, i] + .008 + fold(i, j))]) for i, a in enumerate(A)]) for j in range(m)]
    lip = [r + unit((r - C) * [1, 0, 1]) * -.005 for r in rr[:1]]; veil = loft(lip + rr, mat, caps=(False, False), uv=1.0); veil.e = np.abs(veil.v[:, 1] - np.tile(hy[0], m + 1)) + .004; return veil.rigid('head')


def assassin(B, rng, over, full, c0):
    """Assassino, estágio I: lenço que cobre a boca, com nó na nuca, e duas bainhas de pano em V na cintura, atrás."""
    J = B.J; X = np.array; F = pintura.FACE; h = F['h'] / .235; neck = J['head']; nc = X([0, neck[1] - .05, neck[2] - .012]); ey, ez = F['eye'][1], F['eye'][2]
    veil = face_cloth(B, 'lenco')
    out = group('lenco', veil, *scarf(B, nc, rng, 'lenco', ((-.002, .104, .14, -.10, .7),), ((.0, .40, .026, .046, 0.4), (-.035, .28, .024, .040, 2.4)), .050))
    # Bainhas: pano enrolado, bocas para fora e pontas que se encontram.
    for sg in (1, -1):
        d = unit(X([-sg * .60, -.80, -.10])); top = c0 + X([sg * .150, .010, 0]); hit = [over.ray(top + d * z + X([0, 0, -.5]), X([0, 0, 1.])) for z in (0, .10, .20, .30)]; zz = min(q[2] for q in hit if q is not None) - .022 - (.026 if sg < 0 else 0); s_, u_, _ = frame(d, (0, 0, 1)); at = lambda z, w, t: ellipse(X([top[0], top[1], zz]) + d * z, s_, u_, w, t, 8, 2.4)
        out += group('bainhas', *[q.rigid('hips') for q in [loft([at(z, w, t) for z, w, t in ((-.030, .026, .013), (-.024, .031, .017), (.10, .031, .017), (.24, .025, .014), (.33, .008, .006))], 'lenco', uv=.9), loft([at(z, w, t) for z, w, t in ((-.036, .029, .016), (-.034, .034, .020), (.004, .034, .020), (.007, .030, .016))], 'couro_escuro', uv=.7)] + [cord(at(z, w, t), unit(at(z, w, t) - at(z, w, t).mean(0)), .0055, closed=True, sides=4, uv=.6, line=.5) for z, w, t in ((.060, .0325, .0185), (.073, .0325, .0185), (.170, .030, .0170), (.183, .0295, .0165))]])
    return out


def guardian(B, over):
    """Guardião, estágio I: uma ombreira de couro em três lâminas no braço do machado, presa por uma correia. O escudo é da arma."""
    out = pauldron(B, '.r', 3, .122, 'couro_ombro', 'ferro', wide=1.25)
    out += across(over, [(-.150, 1.475, .06), (-.115, 1.44, .11), (-.04, 1.38, .15), (.05, 1.33, .15), (.13, 1.27, .11), (.175, 1.22, .03)], .012, .034, 'couro', buckle_at=9) + across(over, [(-.150, 1.475, -.06), (-.105, 1.44, -.11), (-.04, 1.38, -.15), (.05, 1.32, -.15), (.13, 1.26, -.11), (.175, 1.22, -.02)], .012, .034, 'couro')
    return group('ombreira', *out)


def arcane(B, skins, elbow, upd, lod, ll, ul):
    """Lâmina Arcana, estágio I: braçadeira de runas no braço da espada, com um aro na altura da manga rasgada."""
    s = '.r'; J = B.J; X = np.array; out = []; o = unit(X([-1.0, .25, -.95]))
    def cuff(p0, d, L, rows, mat, arc=None, bone='lowerarm'):
        """Anéis em volta do braço: cada linha é (posição, folga). `arc` abre a peça e deixa só o lado de fora."""
        a = unit(o - d * (o @ d)); b = np.cross(d, a); rr = []; n = 16 if arc is None else 11
        for t, g in rows:
            c = p0 + d * L * t; r = 0
            for k in skins: hit = [h for h in (k.ray(c + v * .13, -v, .13) for v in (a * math.cos(x) + b * math.sin(x) for x in np.linspace(0, 6.28, 14, endpoint=False))) if h is not None]; r = max(r, np.linalg.norm(np.array(hit) - np.mean(hit, 0), axis=1).mean() if len(hit) > 10 else 0)
            m = ring_on(skins[0], c, d, 14, far=.13)[0].mean(0); x = np.linspace(0, 2 * np.pi, n, endpoint=False) if arc is None else np.linspace(-arc / 2, arc / 2, n); rr.append(m + (np.outer(np.cos(x), a) + np.outer(np.sin(x), b)) * (r + g))
        q = loft(rr, mat, caps=(False, False), closed=arc is None, uv=1.2 if mat == 'prata_runa' else .9)
        if arc is not None:
            t_ = fan(q.f); nn = np.cross(q.v[t_[:, 1]] - q.v[t_[:, 0]], q.v[t_[:, 2]] - q.v[t_[:, 0]])
            if (nn @ a).sum() < 0: q.flip()
        q.runa = (p0, d, a, b); q.rigid(bone + s); return q, rr
    e, d = elbow[s], lod[s]
    out.append(cuff(e, d, ll, [(.13, -.004), (.13, .008), (.20, .007), (.50, .006), (.80, .006), (.88, .010), (.88, -.003)], 'couro_runa')[0])
    # Duas chapas de prata gasta, uma sobre a outra, do lado de fora.
    for t0, t1, g, arc in ((.42, .85, .011, 3.5), (.10, .50, .017, 3.9)):
        q, rr = cuff(e, d, ll, [(t0, g - .006), (t0, g + .003), (t0 + .03, g + .004), (t1 - .03, g + .003), (t1, g + .005), (t1, g - .005)], 'prata_runa', arc); out.append(q)
    for t in (.30, .66):
        q, rr = cuff(e, d, ll, [(t - .026, .010), (t - .024, .023), (t + .024, .023), (t + .026, .010)], 'couro_escuro'); out.append(q)
    u0 = J['upperarm' + s]
    out.append(cuff(u0, upd[s], ul, [(.50, -.004), (.50, .012), (.66, .010), (.66, -.004)], 'couro_runa', bone='upperarm')[0]); out.append(cuff(u0, upd[s], ul, [(.525, .008), (.53, .018), (.63, .017), (.635, .007)], 'prata_runa', 4.2, bone='upperarm')[0])
    return group('runas', *out)


def spindle(c, d, L, r, thread):
    """Fuso gasto: haste de madeira, disco e o fio enrolado no meio."""
    s, u, _ = frame(d, (0, 0, 1)); at = lambda rows, mat, n=7: fix(loft([ellipse(c + d * L * z, s, u, r * k, r * k, n) for z, k in rows], mat, uv=.8))
    return [at([(-.5, .15), (-.44, .34), (-.30, .30)], 'cabo_claro', 5), at([(.28, .30), (.44, .26), (.56, .04)], 'cabo_claro', 5), at([(-.30, .40), (-.24, .95), (-.03, 1.12), (.16, .90), (.30, .30)], thread, 7), at([(-.36, 1.0), (-.31, 1.0)], 'bainha', 7)]


def glove(B, s, S, v, solta, lod, mat='luva', rim='couro_escuro', full=False, puff=.0050):
    """Luva sem dedos, a partir da mão. Com `full`, cobre os dedos também."""
    J = B.J; B.v = v; k = B.head_of('finger3-1' + S); wr = J['wrist' + s]; f = unit(k - wr); own = lambda c, w: w[BI['hand' + s]] + w[BI['wrist' + s]] + w[BI['lowerarm' + s]] > .5 and (c - wr) @ f > -.055
    tipv = np.zeros(len(v))
    for i in range(1, 6) if not full else ():  # a barra fica no meio do primeiro nó, e na ponta do polegar
        for b, acc, ix in B.finger(S, i)[2 if i == 1 else 1:]: tipv[ix] = 1
    q = body_part(B, 'body', 'pele'); ids = B.vert_ids('body'); cs = np.array([q.v[f_].mean(0) for f_ in q.f]); ws = np.array([q.W[f_].mean(0) for f_ in q.f]); tp = np.array([tipv[ids[f_]].mean() for f_ in q.f]); fs = [f_ for f_, c, w, t in zip(q.f, cs, ws, tp) if own(c, w) and t < .5]
    u = np.unique([i for f_ in fs for i in f_]); m = {i: j for j, i in enumerate(u)}; vv = q.v[u]; WW = q.W[u]; fs = [[m[i] for i in f_] for f_ in fs]; src = Skin(vv, fs, WW); v2, f2 = decimate(vv, fs, 420); g = Part(v2, f2, mat, src.weights(v2), uv=1.0, line=.6); g.v = g.v + normals(g.v, g.f) * puff; B.v = solta
    c = wr - f * .030; a, b, d_ = frame(lod[s]); pth, _ = ring_on(Skin.of(g), c, lod[s], 14, far=.10); mm = pth.mean(0); r = np.linalg.norm(pth - mm, axis=1).mean()
    return [g, loft([ellipse(mm + d_ * z, a, b, r + h, r + h, 14) for z, h in ((-.014, -.003), (-.014, .004), (.010, .004), (.010, -.003))], rim, caps=(False, False), uv=.7).rigid('lowerarm' + s)]


def reaper(B, over, solta, fist, elbow, lod, ll):
    """Ceifador de Fios, estágio I: colar de fusos gastos, fios soltos na nuca e luvas sem dedos."""
    J = B.J; X = np.array; out = []; neck = J['head']; nc = X([0, neck[1] - .05, neck[2] - .012]); n = 30; x = np.linspace(0, 2 * np.pi, n, endpoint=False)
    ring = np.stack([np.cos(x) * .125, .030 - .105 * smooth(-.1, 1, np.sin(x)) - .010 * smooth(.2, 1, -np.sin(x)), np.sin(x) * .125], 1) + nc; pp, oo = project(over, ring, .011)
    for _ in range(3): pp = (np.roll(pp, 1, 0) + pp * 2 + np.roll(pp, -1, 0)) / 4
    out.append(cord(pp, oo, .0075, closed=True, uv=.8).rigid('chest'))
    # Os fusos caem sobre o peito e as costas, um de cada tamanho, com fios de cores diferentes.
    for k, (g, L) in enumerate(((90, .150), (62, .125), (118, .130), (35, .110), (146, .115), (238, .120), (270, .150), (302, .115))):
        i = int(round(g / 360 * n)) % n; p, o = pp[i], unit(oo[i] * [1, .4, 1]); side = X([math.cos(math.radians(g)), 0, 0]) * .25; d = unit(X([0, -1, 0]) + side + o * (o[1] * 1.0)); c = p + d * (L * .5 + .016); q, nn, _, _ = over.near(c); h = (c - q) @ nn; c = c + nn * max(0, .024 - h); q, nn, _, _ = over.near(c + d * L * .5); tip = c + d * L * .5; tip = tip + nn * max(0, .014 - (tip - q) @ nn); d = unit(tip - c)
        out += [q.rigid('chest') for q in spindle(c, d, L, .0215, ('fio', 'fio_claro', 'fio', 'fio_escuro')[k % 4])]; top = c - d * L * .46; out.append(cord(np.linspace(p, top, 2), np.tile(o, (2, 1)), .0042, sides=4, uv=.5, line=.4).rigid('chest'))
    # Fios soltos na nuca: balançam com os mesmos ossos do cachecol.
    def W(v, y0):
        w = np.zeros((len(v), len(BONES))); t = np.clip((y0 - v[:, 1]) / .20, 0, 9); c_ = 1 - smooth(.0, .35, t); k = np.stack([np.maximum(0, 1 - np.abs(t - .3 - i)) for i in range(3)], 1); k[:, 2] = np.maximum(k[:, 2], smooth(1.3, 2.3, t)); k = k / np.maximum(1e-6, k.sum(1, keepdims=True)) * (1 - c_)[:, None]; w[:, BI['chest']] = c_
        for i in range(3): w[:, BI[f'lenco{i}']] = k[:, i]
        return w
    knot = pp[int(n * .75)] + X([0, .004, -.012]); out.append(dome(knot, (0, .3, -1), .024, .018, 'fio', seg=8).rigid('chest'))
    for i, (sx, L, m) in enumerate(((-.10, .46, 'fio'), (-.055, .62, 'fio_claro'), (-.02, .54, 'fio'), (.02, .70, 'fio_escuro'), (.06, .50, 'fio'), (.10, .60, 'fio_claro'), (.0, .40, 'fio'))):
        t = np.linspace(0, 1, 8); q = knot + np.stack([sx * t ** .7 + .010 * np.sin(t * 9 + i), -L * t, -.045 * t - .012 * np.sin(t * 6 + i * 2)], 1)
        for j in range(1, 8):
            h, nn, _, dist = over.near(q[j]); k = (q[j] - h) @ nn
            if k < .030 and dist < .12: q[j] = h + unit(nn * [1, .1, 1]) * .030
        q[1:-1] = (q[:-2] + q[1:-1] * 2 + q[2:]) / 4; c = cord(q, np.tile(X([0, .2, -1.]), (8, 1)), .0062, mat=m, sides=3, uv=.5, line=.5); c.W = W(c.v, knot[1]); out.append(c)
        if i in (1, 3, 5):
            for z in spindle(q[-1] + X([0, -.035, 0]), X([0, -1., 0]), .085, .015, 'fio'): z.W = W(z.v, knot[1]); out.append(z)
    # Luvas: a palma e o dorso cobertos, os dedos de fora.
    return group('fusos', *out, *glove(B, '.r', '.R', solta, solta, lod)) + group('luvamao', *glove(B, '.l', '.L', solta, solta, lod)) + group('luvapunho', *glove(B, '.l', '.L', fist, solta, lod))


def set_weights(q, W):
    q.W = np.zeros((len(q.v), len(BONES)))
    for b, w in W.items(): q.W[:, BI[b]] = w
    return q


def armor(B, skin, elbow, lod, ll):
    """Braçais, joelheiras e caneleiras: chapa escura, filete dourado e uma pedra de luz."""
    out = []; X = np.array
    for s in elbow:
        sg = 1 if s == '.l' else -1; a, b, d = frame(lod[s]); rr = []; end = .74 if s == '.l' else .84
        for t, g in ((.24, .004), (.235, .017), (.40, .015), (.62, .012), (end, .014), (end + .005, .003)):
            pth, _ = ring_on(skin, elbow[s] + lod[s] * ll * t, lod[s], 14, far=.12); m = pth.mean(0); r = np.linalg.norm(pth - m, axis=1).mean() + g; rr.append(ellipse(m, a, b, r * 1.04, r * 1.04, 14))
        out.append(loft(rr, 'couro_escuro', caps=(False, False), uv=1.1).rigid('lowerarm' + s))
        o = unit(np.cross(np.cross(lod[s], X([sg * 1.0, .45, -.55])), lod[s])); c = rr[2].mean(0); R0 = np.linalg.norm(rr[2] - c, axis=1).mean(); side = np.cross(lod[s], o)
        pl = curved([(-.034, -.078), (-.043, -.02), (-.040, .060), (0, .108), (.040, .060), (.043, -.02), (.034, -.078), (0, -.096)], .011, .30, 'aco'); pl.v = pl.v @ np.stack([side, -lod[s], o], 1).T + c + o * (R0 + .004) + lod[s] * .035; out.append(fix(pl).rigid('lowerarm' + s))
        out += [q.rigid('lowerarm' + s) for q in gem(c + o * (R0 + .021) + lod[s] * .030, o, lod[s], .013)]
        for i in (1, 4): m = rr[i].mean(0); out.append(strap(rr[i], unit(rr[i] - m), .010, .004, 'latao', closed=True, uv=.6, line=.3).rigid('lowerarm' + s))
        kn, an, to = B.J['lowerleg' + s], B.J['foot' + s], B.J['toes' + s]; f = unit((to - an) * [1, 0, 1]); sd = np.cross((0, 1, 0), f); ax = unit(an - kn); M = np.stack([sd, -ax, unit(f + ax * -(f @ ax))], 1)
        k = curved([(-.050, -.045), (-.056, .015), (-.036, .055), (0, .092), (.036, .055), (.056, .015), (.050, -.045), (0, -.080)], .013, .17, 'aco'); k.v = k.v @ M.T + kn + f * .074; out.append(fix(k).rigid('lowerleg' + s)); out += [q.rigid('lowerleg' + s) for q in gem(kn + f * .092 + X([0, .006, 0]), f, (0, 1, 0), .013)]
        g = curved([(-.036, -.115), (-.046, -.02), (-.050, .085), (0, .125), (.050, .085), (.046, -.02), (.036, -.115), (0, -.145)], .011, .22, 'aco'); g.v = g.v @ M.T + kn + ax * .235 + f * .076; out.append(fix(g).rigid('lowerleg' + s))
    return out


def curved(*a, **k):
    from cravo import curved_plate
    return curved_plate(*a, uv=1.2, **k)


def scarf(B, nc, rng, mat='cachecol', loops=((-.004, .126, .16, -.10, 0.0), (.034, .106, -.10, .12, 2.1)), tails=((.0, .70, .040, .085, 0.0), (-.045, .50, .034, .066, 2.0)), kn=.062):
    """Cachecol: volta grossa no pescoço e duas pontas compridas que o vento leva."""
    X = np.array; n = 26; out = []
    # Duas voltas achatadas que se cruzam, com dobras no sentido do pano.
    for y0, r0, tx, tz, ph in loops:
        rings = []
        for k in range(8):
            t = k / 8 * 2 * np.pi; z = []
            for i in range(n):
                x = i / n * 2 * np.pi; fr = smooth(.1, 1, math.sin(x)) + .55 * smooth(.80, 1, math.sin(x)) * (ph == 0); fold = 1 + .45 * math.sin(x * 7 + t * 2 + ph) * abs(math.sin(t)) + .22 * math.sin(x * 13 - t + ph); r, h = .016 * math.cos(t) * fold - .010 * math.sin(t), .036 * math.sin(t) * (1 + .22 * math.sin(x * 3 + ph))
                z.append(nc + X([math.cos(x) * (r0 + r), y0 + h - .050 * fr + tx * .1 * math.sin(x) + tz * .14 * math.cos(x), math.sin(x) * (r0 + .008 * fr + r)]))
            rings.append(X(z))
        q = loft(rings + rings[:1], mat, caps=(False, False), uv=1.1); q.e[:] = .2; out.append(q.rigid('chest'))
    p0 = nc + X([.088, .012, -.100]); d = unit(X([.24, -.86, -.45])); B.J['lenco0'] = p0
    for i in (1, 2): B.J[f'lenco{i}'] = p0 + d * .22 * i
    c = p0 + X([0, 0, -.004]); knot = box(c, np.eye(3), (kn, kn * .9, kn * .68), mat, bevel=.014 * kn / .062); knot.e[:] = .2; out.append(knot.rigid('chest'))
    for sx, L, w0, w1, ph in tails:
        cut = ragged(rng, 9, .03)
        def pos(u, v, sx=sx, L=L, w0=w0, w1=w1, ph=ph):
            w = w0 + (w1 - w0) * v; s = (u - .5) * 2; return p0 + X([sx * (.4 + v), 0, -.010 if sx else .0]) + d * (L * v + (cut(u) if v > .99 else 0)) + X([s * w, 0, .012 * math.sin(u * 7 + v * 5 + ph) - .03 * math.sin(v * 5 + ph) * v])
        def W(p, u, v, L=L):
            w = np.zeros(len(BONES)); t = v * L / .22; k = np.array([max(0, 1 - abs(t - .3 - i)) for i in range(3)]); k[2] = max(k[2], smooth(1.3, 2.3, t)); c_ = 1 - smooth(.0, .30, t); k = k / max(1e-6, k.sum()) * (1 - c_); w[BI['chest']] = c_
            for i in range(3): w[BI[f'lenco{i}']] = k[i]
            return w
        out.append(sheet(pos, 7, 10, .007, mat, W, lambda u: X([0, .4, -1.0]), uv=.9))
    return out


def pauldron(B, s, n, R, mat, trim, wide=1.0, bone=None, lift=.0, sweep=2.5, inset=.0):
    """Ombreira em lâminas: calotas elípticas sobrepostas, com aro."""
    out = []; sh = B.J['upperarm' + s]; sg = 1 if s == '.l' else -1; ax = unit(B.J['lowerarm' + s] - sh); up = unit([sg * .55, 1, -.05]); up = unit(up - ax * (up @ ax) * .55); side = unit(np.cross(ax, up)); 
    for i in range(n):
        c = sh + ax * (-.022 - inset + .042 * i) + up * (.012 - .004 * i + lift); r = R * (1 - .075 * i); rings = []; m = 13; half = sweep / 2 * (1 - .06 * i)
        for t, k in ((0, .52 if i == 0 else .90), (.35, .82 if i == 0 else .96), (.7, .97 if i == 0 else 1.0), (1.0, 1.04), (1.0, .985), (.6, .93 if i else .90)):
            an = np.linspace(-half, half, m); z = (-.055 if i == 0 else -.012) * (1 - t) + .036 * t; rings.append(np.array([c + ax * (z * wide + .010 * math.cos(x * 1.2) * t) + (up * math.cos(x) + side * math.sin(x)) * r * k for x in an]))
        q = loft(rings, mat, caps=(False, False), closed=False, uv=1.2); d = q.v - (c - up * .03)
        t_ = fan(q.f)[:60]; nn = np.cross(q.v[t_[:, 1]] - q.v[t_[:, 0]], q.v[t_[:, 2]] - q.v[t_[:, 0]]); 
        if (nn * (q.v[t_].mean(1) - (c - up * .05))).sum() < 0: q.flip()
        out.append(q); edge = rings[3]; o = unit(edge - (c + ax * .036)); out.append(strap(edge + o * -.001, o, .009, .004, trim, uv=.6, line=.3))
        for x in (2, 6, 10): out.append(dome(rings[2][x] + unit(rings[2][x] - c) * .001, unit(rings[2][x] - c), .0065, .005, trim))
    for q in out: q.W = np.zeros((len(q.v), len(BONES))); q.W[:, BI['upperarm' + s]] = .55; q.W[:, BI['chest']] = .45
    return out
