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
BI = {b: i for i, b in enumerate(BONES)}
PARENT = {b: KAY[b]['parent'] for b in BONES}


class Body:
    def __init__(self, targets, height, curl_r=1.0, curl_l=0.55):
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
        self.curl('.R', curl_r); self.curl('.L', curl_l)
        self.make_joints()

    def vert_ids(self, group):
        return np.unique([i for f, g in zip(self.all_faces, self.groups) if g == group for i in f])

    def head_of(self, bone): return self.v[self.mhj[self.mhb[bone]['head']]].mean(0)
    def tail_of(self, bone): return self.v[self.mhj[self.mhb[bone]['tail']]].mean(0)

    def curl(self, S, k):
        """Fecha os dedos em volta do cabo. Os ossos do jogo não têm dedos, então a pegada é da malha."""
        kids = {}
        for b, d in self.mhb.items(): kids.setdefault(d['parent'], []).append(b)
        def below(b): return [b] + [x for c in kids.get(b, []) for x in below(c)]
        wrist, mid = self.head_of('wrist' + S), self.head_of('finger3-1' + S)
        across = self.head_of('finger2-1' + S) - self.head_of('finger5-1' + S)
        fwd = mid - wrist
        for f in range(1, 6):
            for j, ang in enumerate([62, 82, 50] if f > 1 else [18, 30, 40], 1):
                b = f'finger{f}-{j}{S}'
                pivot = self.head_of(b)
                ax = across
                # O sentido certo é o que leva a ponta para a palma (para baixo e para dentro do corpo).
                palm = np.cross(across, fwd) * (-1 if S == '.L' else 1)
                if f == 1: palm = palm * .6 - across * 1.0
                d = self.tail_of(b) - pivot
                R = axis_angle(ax, np.radians(ang * k))
                if (R @ d - d) @ palm < 0: R = R.T
                if f == 1: R = axis_angle(np.cross(d, palm), np.radians(ang * k))
                acc = np.zeros(len(self.v))
                for c in below(b):
                    if c in self.mhw: i, w = self.mhw[c]; acc[i] += w
                    for e in ('head', 'tail'): acc[self.mhj[self.mhb[c][e]]] = 1
                acc[self.mhj[self.mhb[b]['head']]] = 0
                self.v = self.v + acc[:, None].clip(0, 1) * ((self.v - pivot) @ R.T + pivot - self.v)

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
            J['handslot' + s] = np.mean(tips, 0)
            J['upperleg' + s] = self.head_of('upperleg01' + S); J['lowerleg' + s] = self.head_of('lowerleg01' + S)
            J['foot' + s] = self.head_of('foot' + S); J['toes' + s] = self.head_of('toe2-1' + S)
        self.J = J
        # Matriz de amarração: rotação de repouso do pacote, girada até a direção do membro nesta malha.
        R = {b: quat_matrix(KAY[b]['world']) for b in BONES}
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
        self.R = R

    def nodes(self):
        out = []
        for b in BONES:
            p = PARENT[b]
            if p not in BI: out.append((b, None, self.J[b], self.R[b])); continue
            out.append((b, p, self.R[p].T @ (self.J[b] - self.J[p]), self.R[p].T @ self.R[b]))
        return out
