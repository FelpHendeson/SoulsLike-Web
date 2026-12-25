"""Base humana adulta: malha e alvos CC0 do MakeHuman, no esqueleto de animação da KayKit.

Convenção: metros, Y para cima, Z para a frente, como no jogo. O Blender só vê esses números crus.
"""
import json
import os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
MH = os.environ.get('MAKEHUMAN') or os.path.join(HERE, '..', '.cache', 'makehuman')
DATA = os.path.join(MH, 'makehuman', 'data')

# Rotação de repouso (mundo) e posição de cada osso no pacote KayKit, lidas de public/assets/rogue.glb.
with open(os.path.join(HERE, 'esqueleto-kaykit.json')) as f:
    KAY = json.load(f)


def quat_matrix(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def axis_angle(axis, a):
    x, y, z = np.asarray(axis, float) / np.linalg.norm(axis)
    c, s, t = np.cos(a), np.sin(a), 1 - np.cos(a)
    return np.array([[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]])


def between(a, b):
    """Menor rotação que leva a direção a até b."""
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    ax = np.cross(a, b)
    n = np.linalg.norm(ax)
    return np.eye(3) if n < 1e-8 else axis_angle(ax, np.arctan2(n, a @ b))


# Peso dos ossos do MakeHuman repartido nos ossos do jogo.
def weight_map(name):
    side = '.l' if name.endswith('.L') else '.r' if name.endswith('.R') else ''
    n = name[:-2] if side else name
    if n in ('root', 'pelvis', 'spine05'): return {'hips': 1}
    if n == 'spine04': return {'hips': .35, 'spine': .65}
    if n == 'spine03': return {'spine': .8, 'chest': .2}
    if n in ('spine02', 'spine01', 'clavicle', 'breast'): return {'chest': 1}
    if n == 'shoulder01': return {'chest': .6, 'upperarm' + side: .4}
    if n == 'neck01': return {'chest': .75, 'head': .25}
    if n == 'neck02': return {'chest': .4, 'head': .6}
    if n.startswith('upperarm'): return {'upperarm' + side: 1}
    if n.startswith('lowerarm'): return {'lowerarm' + side: 1}
    if n.startswith(('wrist', 'metacarpal', 'finger')): return {'hand' + side: 1}
    if n.startswith('upperleg'): return {'upperleg' + side: 1}
    if n.startswith('lowerleg'): return {'lowerleg' + side: 1}
    if n == 'foot': return {'foot' + side: 1}
    if n.startswith('toe'): return {'toes' + side: 1}
    return {'head': 1}


BONES = ['root', 'hips', 'spine', 'chest', 'head'] + [b + s for s in ('.l', '.r') for b in ('upperarm', 'lowerarm', 'wrist', 'hand', 'handslot', 'upperleg', 'lowerleg', 'foot', 'toes')]
# Ângulo de cada aba em volta da cintura: 0 é a frente, positivo é a esquerda da pessoa.
SETORES = [30, 90, 150, -150, -90, -30]
EXTRA = {'palpebral': 'head', 'palpebrar': 'head', 'mechaf': 'head', 'mechat': 'head', 'mechal': 'head', 'mechar': 'head', 'chaves': 'hips', 'pingol': 'lowerarm.l', 'pingor': 'lowerarm.r', 'lenco0': 'chest', 'lenco1': 'lenco0', 'lenco2': 'lenco1',
         **{f'aba{i}a': 'hips' for i in range(6)}, **{f'aba{i}b': f'aba{i}a' for i in range(6)}}
CORE = BONES
BONES = CORE + list(EXTRA)
BI = {b: i for i, b in enumerate(BONES)}
PARENT = {**{b: KAY[b]['parent'] for b in CORE}, **EXTRA}


class Body:
    def __init__(self, targets, height):
        v, faces, groups, cur = [], [], [], ''
        with open(os.path.join(DATA, '3dobjs', 'base.obj')) as f:
            for line in f:
                if line.startswith('v '): v.append([float(x) for x in line.split()[1:4]])
                elif line.startswith('g '): cur = line[2:].strip()
                elif line.startswith('f '): faces.append([int(p.split('/')[0]) - 1 for p in line.split()[1:]]); groups.append(cur)
        v = np.array(v)
        for name, w in targets.items():
            names = [name.replace('{s}', s) for s in 'lr'] if '{s}' in name else [name]
            for t in names:
                with open(os.path.join(DATA, 'targets', t + '.target')) as f:
                    for line in f:
                        if line[0] == '#' or not line.strip(): continue
                        i, x, y, z = line.split()
                        v[int(i)] += w * np.array([float(x), float(y), float(z)])
        self.all_faces, self.groups = faces, np.array(groups)
        body = self.vert_ids('body')
        lo, hi = v[body, 1].min(), v[body, 1].max()
        v[:, 1] -= lo
        v *= height / (hi - lo)
        self.v = v
        with open(os.path.join(DATA, 'rigs', 'default.mhskel')) as f: sk = json.load(f)
        self.mhj = {k: np.array(ix) for k, ix in sk['joints'].items()}
        self.mhb = sk['bones']
        with open(os.path.join(DATA, 'rigs', 'default_weights.mhw')) as f: wj = json.load(f)['weights']
        self.mhw = {b: (np.array([x[0] for x in l], int), np.array([x[1] for x in l])) for b, l in wj.items() if l}
        W = np.zeros((len(v), len(BONES)))
        for b, (i, w) in self.mhw.items():
            for t, k in weight_map(b).items(): W[i, BI[t]] += w * k
        # Auxiliares (olhos, cílios) não têm peso no arquivo: são da cabeça.
        W[W.sum(1) < 1e-6, BI['head']] = 1
        self.W = W / W.sum(1, keepdims=True)
        self.lid = np.zeros(len(v))
        for S in ('.L', '.R'): i, w = self.mhw['orbicularis03' + S]; self.lid[i] = w
        self.grips = {}
        self.make_joints()

    def vert_ids(self, group):
        return np.unique([i for f, g in zip(self.all_faces, self.groups) if g == group for i in f])

    def head_of(self, bone): return self.v[self.mhj[self.mhb[bone]['head']]].mean(0)
    def tail_of(self, bone): return self.v[self.mhj[self.mhb[bone]['tail']]].mean(0)

    def finger(self, S, f):
        """Ossos do dedo, com os vértices de cada falange e os que vêm depois dela."""
        out = []
        for j in (1, 2, 3):
            b = f'finger{f}-{j}{S}'; acc = np.zeros(len(self.v))
            for m in range(j, 4):
                c = f'finger{f}-{m}{S}'; ix, w = self.mhw[c]; acc[ix] += w
                for e in ('head', 'tail'): acc[self.mhj[self.mhb[c][e]]] = 1
            acc[self.mhj[self.mhb[b]['head']]] = 0; ix, w = self.mhw[b]; out.append((b, acc.clip(0, 1), ix[w > .55]))
        return out

    def turn(self, b, acc, R): p = self.head_of(b); self.v = self.v + acc[:, None] * ((self.v - p) @ R.T + p - self.v)

    def hand(self, S):
        """Eixos da mão aberta: para os dedos, do mindinho ao indicador, e para fora da palma."""
        w, k = self.head_of('wrist' + S), self.head_of('finger3-1' + S); f = (k - w) / np.linalg.norm(k - w)
        a = self.head_of('finger2-1' + S) - self.head_of('finger5-1' + S); a = a - f * (a @ f); a /= np.linalg.norm(a)
        return f, a, np.cross(a, f) * (-1 if S == '.L' else 1), k

    def relax(self, S, k=1.0):
        """Mão solta: os dedos fecham um pouco mais a cada um, do indicador ao mindinho."""
        f, a, n, _ = self.hand(S); ax = np.cross(f, n)
        for i, more in ((2, .75), (3, .95), (4, 1.12), (5, 1.3)):
            for (b, acc, _v), ang in zip(self.finger(S, i), (24, 34, 20)): self.turn(b, acc, axis_angle(ax, np.radians(ang * k * more)))
        for (b, acc, _v), ang in zip(self.finger(S, 1), (10, 12, 14)): d = self.tail_of(b) - self.head_of(b); self.turn(b, acc, axis_angle(np.cross(d, n - a * .5), np.radians(ang * k)))

    def grip(self, S, r):
        """Fecha a mão em volta de um cabo de raio r. O jogo não tem ossos de dedo, então a pegada fica na malha.

        O cabo encosta na palma, cada falange gira até tocar nele e o polegar fecha por cima dos dedos.
        """
        from scipy.optimize import minimize
        from scipy.spatial import cKDTree
        f, a, n, k = self.hand(S); ax = np.cross(f, n)
        far = lambda p, c: np.linalg.norm((p - c) - np.outer((p - c) @ a, a), axis=-1)
        palm = np.unique(np.concatenate([ix[w > .5] for b, (ix, w) in self.mhw.items() if b.endswith(S) and b.startswith(('metacarpal', 'wrist'))])); P = self.v[palm]
        across = (P - k) @ a; P = P[np.abs(across + .02) < .05]
        c = k - f * (r * .55 + .004) - n * .02 - a * .022
        while far(P, c).min() < r or ((P - c) @ n).max() > 0 and far(P, c).min() < r + .0002 or (np.sum((P - c) @ n > r * .5) > 0 and np.median((P[np.abs((P - c) @ f) < r] - c) @ n) > -r): c = c + n * .0006
        prev = None
        for i in (2, 3, 4, 5):
            # Os dedos se juntam antes de fechar.
            b, acc, _o = self.finger(S, i)[0]; d = self.tail_of(b) - self.head_of(b); d /= np.linalg.norm(d); self.turn(b, acc, axis_angle(n, (np.arctan2(d @ a, d @ f) - (.05, .02, -.02, -.05)[i - 2]) * (-1 if np.cross(f, a) @ n > 0 else 1)))
            F = self.finger(S, i); save = self.v
            def close(x):
                self.v = save
                for (b, acc, _o), u in zip(F, x): self.turn(b, acc, axis_angle(ax, u))
            def miss(x):
                close(x); e = 0
                for j, (b, _a, own) in enumerate(F):
                    h, t = self.head_of(b), self.tail_of(b); L = np.linalg.norm(t - h); q = self.v[own]; m = (q - h) @ (t - h) / L
                    e += (abs(np.percentile(far(q[m > (.45 if j == 0 else .2) * L], c), 5) - r + .0008) * 100) ** 2
                e += (6 * max(0, .5 - (self.tail_of(F[2][0]) - c) @ n / r)) ** 2  # a ponta passa por fora do cabo
                return e + 2 * np.clip(np.array([.2, .35, .25]) - x, 0, None).sum() + 4 * np.clip(x - np.array([1.65, 1.95, 1.35]), 0, None).sum() + (0 if prev is None else .6 * ((x - prev) ** 2).sum())
            best = min((minimize(miss, x0, method='Nelder-Mead', options=dict(maxiter=160)) for x0 in ([.75, .6, 1.1], [.5, .9, .9], [.9, .3, .9])), key=lambda z: z.fun); close(best.x); prev = best.x
            if os.environ.get('DEDOS'): print('  dedo', i, np.degrees(best.x).round(), round(best.fun, 3))
        # Polegar: a ponta procura o lado de fora do cabo, por cima do indicador e do médio.
        T = self.finger(S, 1); fingers = np.concatenate([self.v[ix] for i in (2, 3) for _b, _a, ix in self.finger(S, i)]); tree = cKDTree(fingers); save = self.v; goal = c + a * .026 + (n * .86 - f * .5) * (r + .0125)
        tip = T[2][2]
        def pose(x):
            self.v = save
            for (b, acc, _o), (u, v) in zip(T, ((x[0], x[1]), (x[2], 0), (x[3], 0))):
                d = self.tail_of(b) - self.head_of(b); d /= np.linalg.norm(d); e = np.cross(d, a); e /= np.linalg.norm(e); self.turn(b, acc, axis_angle(e, u) @ axis_angle(np.cross(e, d), v))
        def cost(x):
            pose(x); own = np.concatenate([o for _b, _a, o in T[1:]]); q = self.v[own]; dist, near = tree.query(q); pen = np.clip(r - far(q, c), 0, None).sum() * 40 + np.clip(.0035 - dist, 0, None).sum() * 40
            return np.linalg.norm(self.v[tip].mean(0) - goal) * 30 + pen + .12 * (x ** 2).sum() + 2 * np.clip(np.abs(x) - np.array([.9, .9, .9, 1.2]), 0, None).sum()
        best = min((minimize(cost, x0, method='Nelder-Mead', options=dict(maxiter=260)) for x0 in ([0, 0, 0, 0], [.4, .4, .3, .4], [-.4, .4, -.3, -.4], [.4, -.4, .3, .4], [-.4, -.4, -.3, -.4])), key=lambda z: z.fun); pose(best.x)
        self.grips[S] = c; print('pegada', S, 'custo', round(best.fun, 3), 'polegar a', round(float(np.linalg.norm(self.v[tip].mean(0) - goal)) * 1000, 1), 'mm')

    def make_joints(self):
        J = {'root': np.zeros(3)}
        hip = (self.head_of('upperleg01.L') + self.head_of('upperleg01.R')) / 2
        z0 = hip[2]
        J['hips'] = np.array([0, hip[1] - .02, z0])
        J['spine'] = np.array([0, hip[1] + .13, self.head_of('spine04')[2]])
        J['chest'] = np.array([0, self.head_of('spine02')[1], self.head_of('spine02')[2]])
        J['head'] = self.head_of('neck03') * [0, 1, 1]
        for S, s in (('.L', '.l'), ('.R', '.r')):
            J['upperarm' + s] = self.head_of('upperarm01' + S); J['lowerarm' + s] = self.head_of('lowerarm01' + S)
            w = self.head_of('wrist' + S); J['wrist' + s] = w
            k = self.head_of('finger3-1' + S); J['hand' + s] = w + (k - w) * .15
            tips = [self.tail_of(f'finger{f}-3{S}') for f in (2, 3, 4)] + [self.head_of(f'finger{f}-1{S}') for f in (2, 3, 4)] + [self.head_of(f'finger{f}-3{S}') for f in (2, 3, 4)]
            J['handslot' + s] = self.grips.get(S, np.mean(tips, 0))
            J['upperleg' + s] = self.head_of('upperleg01' + S); J['lowerleg' + s] = self.head_of('lowerleg01' + S)
            J['foot' + s] = self.head_of('foot' + S); J['toes' + s] = self.head_of('toe2-1' + S)
        self.J = J
        # Matriz de amarração: rotação de repouso do pacote, girada até a direção do membro nesta malha.
        R = {b: quat_matrix(KAY[b]['world']) for b in CORE}
        for s in ('.l', '.r'):
            for b, c in (('upperarm', 'lowerarm'), ('lowerarm', 'wrist'), ('hand', None), ('upperleg', 'lowerleg'), ('lowerleg', 'foot')):
                kb = np.array(KAY[b + s]['pos'])
                kc = np.array(KAY[(c or 'handslot') + s]['pos']) if c else kb + np.array([1 if s == '.l' else -1, 0, 0])
                S = '.L' if s == '.l' else '.R'
                to = J[c + s] - J[b + s] if c else self.head_of('finger3-1' + S) - J['wrist' + s]
                M = between(kc - kb, to)
                R[b + s] = M @ R[b + s]
                if b == 'hand':
                    R['wrist' + s] = M @ R['wrist' + s]; R['handslot' + s] = M @ R['handslot' + s]
        for S, s in (('.L', '.l'), ('.R', '.r')):
            # O cabo atravessa a palma na linha dos nós dos dedos.
            f, a, _n, _k = self.hand(S); y = R['handslot' + s][:, 1]; y = y - f * (y @ f); T = axis_angle(f, -np.arctan2(np.cross(a, y) @ f, a @ y))
            for b in ('wrist', 'hand', 'handslot'): R[b + s] = T @ R[b + s]
        # Ossos de balanço: não têm animação, o jogo move por física.
        e = self.v[self.vert_ids('helper-l-eye')]; e = (e.min(0) + e.max(0)) / 2; hy, hz = e[1] + .05, e[2] - .075
        J['palpebral'] = e; J['palpebrar'] = e * [-1, 1, 1]
        J['mechaf'] = np.array([0, hy + .03, hz + .07]); J['mechat'] = np.array([0, hy, hz - .08]); J['mechal'] = np.array([.075, hy, hz]); J['mechar'] = np.array([-.075, hy, hz])
        for i, g in enumerate(SETORES):
            x = np.radians(g); J[f'aba{i}a'] = np.array([np.sin(x) * .13, hip[1] + .10, z0 + np.cos(x) * .11]); J[f'aba{i}b'] = J[f'aba{i}a'] + np.array([np.sin(x) * .06, -.26, np.cos(x) * .06])
        J['chaves'] = J['hips'].copy(); J['pingol'] = J['wrist.l'].copy(); J['pingor'] = J['wrist.r'].copy()
        for i in range(3): J[f'lenco{i}'] = J['chest'] + np.array([0, -.2 * i, -.08 * i])
        for b in EXTRA: R[b] = np.eye(3)
        self.R = R

    def nodes(self):
        out = []
        for b in BONES:
            p = PARENT[b]
            if p not in BI: out.append((b, None, self.J[b], self.R[b])); continue
            out.append((b, p, self.R[p].T @ (self.J[b] - self.J[p]), self.R[p].T @ self.R[b]))
        return out

    def blink(self, parts):
        """Passa a pálpebra de cima e os cílios para o osso que pisca."""
        from scipy.spatial import cKDTree
        ids = self.vert_ids('body'); ids = ids[self.W[ids, BI['head']] > .5]; tree = cKDTree(self.v[ids]); lid = self.lid[ids]
        for p in parts:
            if p.mat not in ('pele', 'cilio'): continue
            d, k = tree.query(p.v, k=3); w = 1 / (d + 1e-5); w = (lid[k] * w).sum(1) / w.sum(1)
            if p.mat == 'cilio': w = np.ones(len(p.v))
            else: w = np.where(d[:, 0] < .01, w, 0) * (p.W[:, BI['head']] > .5)
            for b, side in (('palpebral', p.v[:, 0] > 0), ('palpebrar', p.v[:, 0] <= 0)): p.W[:, BI[b]] = w * side
            p.W[:, BI['head']] = np.maximum(0, p.W[:, BI['head']] - w)
