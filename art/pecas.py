"""Peças de modelagem: roupa a partir do corpo, painéis de tecido, couro, metal, corrente e cabelo."""
import math
import bpy  # vem primeiro: ele registra bmesh e mathutils
import bmesh
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from base import BI, BONES


def unit(a): a = np.asarray(a, float); return a / np.maximum(1e-9, np.linalg.norm(a, axis=-1, keepdims=True))
def smooth(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def frame(d, up=(0, 1, 0)):
    d = unit(d); s = np.cross(up, d)
    if np.linalg.norm(s) < 1e-3: s = np.cross((1, 0, 0), d)
    s = unit(s); return s, np.cross(d, s), d


def fan(faces):
    return np.array([(f[0], f[i], f[i + 1]) for f in faces for i in range(1, len(f) - 1)], int).reshape(-1, 3)


def normals(v, faces):
    t = fan(faces); n = np.zeros_like(v)
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for k in range(3): np.add.at(n, t[:, k], fn)
    return unit(n)


def neighbours(n, faces):
    nb = [set() for _ in range(n)]
    for f in faces:
        for a, b in zip(f, list(f[1:]) + [f[0]]): nb[a].add(b); nb[b].add(a)
    return nb


def boundary(faces):
    c = {}
    for f in faces:
        for a, b in zip(f, list(f[1:]) + [f[0]]): c[(a, b)] = 1
    return [(a, b) for a, b in c if (b, a) not in c]


class Part:
    """Malha com pesos, material de pintura e três coordenadas livres para o pintor: a (ao longo), b (través), e (distância da borda)."""
    def __init__(self, v, faces, mat, W=None, a=None, b=None, e=None, uv=1.0, line=1.0, flat=False, tag=''):
        self.v = np.asarray(v, float); self.f = [list(map(int, x)) for x in faces]; self.mat = mat; n = len(self.v)
        self.W = W; self.uv, self.line, self.flat, self.tag = uv, line, flat, tag
        self.a = np.zeros(n) if a is None else np.asarray(a, float)
        self.b = np.zeros(n) if b is None else np.asarray(b, float)
        self.e = np.ones(n) if e is None else np.asarray(e, float)

    def rigid(self, bone): self.W = np.zeros((len(self.v), len(BONES))); self.W[:, BI[bone]] = 1; return self
    def move(self, R=None, t=(0, 0, 0), s=1.0): self.v = (self.v * s) @ (np.eye(3) if R is None else np.asarray(R)).T + np.asarray(t); return self
    def tris(self): return len(fan(self.f))
    def flip(self): self.f = [f[::-1] for f in self.f]; return self


def merge(parts, **kw):
    v, f, k = [], [], 0
    for p in parts: v.append(p.v); f += [[i + k for i in x] for x in p.f]; k += len(p.v)
    q = parts[0]
    W = np.concatenate([p.W for p in parts]) if all(p.W is not None for p in parts) else None
    return Part(np.concatenate(v), f, kw.get('mat', q.mat), W, *(np.concatenate([getattr(p, x) for p in parts]) for x in 'abe'), uv=kw.get('uv', q.uv), line=kw.get('line', q.line), flat=q.flat, tag=q.tag)


class Skin:
    """Superfície consultável: ponto mais próximo, pesos interpolados e raio."""
    def __init__(self, v, faces, W=None):
        self.v, self.t = np.asarray(v, float), fan(faces); self.W = W
        self.tree = BVHTree.FromPolygons([tuple(p) for p in self.v], [tuple(map(int, t)) for t in self.t])
    @classmethod
    def of(cls, *parts):
        p = merge(list(parts)); return cls(p.v, p.f, p.W)
    def near(self, p):
        q, n, i, d = self.tree.find_nearest(Vector(p)); return np.array(q), np.array(n), i, d
    def ray(self, o, d, far=5.0):
        q, n, i, dist = self.tree.ray_cast(Vector(o), Vector(d), far); return None if q is None else np.array(q)
    def weights(self, pts):
        out = np.zeros((len(pts), len(BONES)))
        for k, p in enumerate(pts):
            q, _, i, _ = self.near(p); a, b, c = self.v[self.t[i]]
            v0, v1, v2 = b - a, c - a, q - a
            d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1
            den = d00 * d11 - d01 * d01 or 1e-12
            y, z = (d11 * d20 - d01 * d21) / den, (d00 * d21 - d01 * d20) / den
            w = np.clip([1 - y - z, y, z], 0, 1); out[k] = (w / w.sum()) @ self.W[self.t[i]]
        return out
    def push(self, v, gap):
        """Afasta os pontos que ficaram a menos de `gap` da superfície."""
        v = v.copy(); gap = np.broadcast_to(gap, len(v))
        for k, p in enumerate(v):
            q, n, _, d = self.near(p); s = (p - q) @ n
            if d < gap[k] or (s < 0 and d < .08): v[k] = q + n * gap[k]
        return v


def to_bmesh(v, faces):
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in v]
    for f in faces:
        try: bm.faces.new([vs[i] for i in f])
        except ValueError: pass
    bm.verts.index_update(); return bm


def from_bmesh(bm):
    bm.verts.index_update(); v = np.array([x.co[:] for x in bm.verts]); f = [[x.index for x in p.verts] for p in bm.faces]; bm.free(); return v, f


def edge_distance(v, faces):
    b = np.unique(np.array(boundary(faces), int).ravel()) if boundary(faces) else np.array([], int)
    if not len(b): return np.ones(len(v))
    return np.min(np.linalg.norm(v[:, None] - v[b][None], axis=2), axis=1)


def hem(v, faces, thick, inner=.02):
    """Dá espessura às bordas soltas: dobra a barra para dentro."""
    n = normals(v, faces); bd = boundary(faces)
    if not bd: return v, faces, np.arange(len(v))
    ids = sorted({i for e in bd for i in e}); into = {i: np.zeros(3) for i in ids}
    nb = neighbours(len(v), faces); s = set(ids)
    for i in ids:
        inn = [j for j in nb[i] if j not in s] or list(nb[i]); into[i] = unit(np.mean(v[inn], 0) - v[i])
    k = len(v); m = {i: k + j for j, i in enumerate(ids)}; m2 = {i: k + len(ids) + j for j, i in enumerate(ids)}
    nv = np.concatenate([v, [v[i] - n[i] * thick for i in ids], [v[i] - n[i] * thick * 1.1 + into[i] * inner for i in ids]])
    f = [list(x) for x in faces] + [[b, a, m[a], m[b]] for a, b in bd] + [[m[b], m[a], m2[a], m2[b]] for a, b in bd]
    return nv, f, np.array(list(range(k)) + ids + ids)


def relax(v, faces, it, keep_edge=True, k=.5):
    nb = neighbours(len(v), faces); bd = {i for e in boundary(faces) for i in e}
    idx = np.array([(i, j) for i in range(len(v)) for j in nb[i]], int)
    free = np.array([not (keep_edge and i in bd) for i in range(len(v))])
    deg = np.maximum(1, np.bincount(idx[:, 0], minlength=len(v)))[:, None]
    for _ in range(it):
        s = np.zeros_like(v); np.add.at(s, idx[:, 0], v[idx[:, 1]]); v = np.where(free[:, None], v + (s / deg - v) * k, v)
    return v


def shell(B, keep, off, mat, relaxes=4, cuts=(), thick=.012, disp=None, drop=None, target=None, under=None, min_gap=None, cut_smooth=6, **kw):
    """Roupa: copia as faces do corpo escolhidas, apara em planos, amacia, afasta e dobra a barra.
    keep(centro, pesos) escolhe faces; cuts = [(ossos, ponto, normal)] tira o lado da normal; drop(pos) apara por função (< 0 sai)."""
    fs = [f for f, g in zip(B.all_faces, B.groups) if g == 'body']
    fs = [f for f in fs if keep(B.v[f].mean(0), B.W[f].mean(0))]
    ids = np.unique([i for f in fs for i in f]); m = {i: k for k, i in enumerate(ids)}
    v, W = B.v[ids], B.W[ids]; fs = [[m[i] for i in f] for f in fs]; src = Skin(v, fs, W)
    bm = to_bmesh(v, fs)
    for bones, p, n in cuts:
        bix = [BI[b] for b in bones]
        def inside(face):
            c = face.calc_center_median(); return True if not bones else W_at(src, c)[bix].sum() > .5
        faces = [x for x in bm.faces if inside(x)]
        geom = faces + list({e for x in faces for e in x.edges}) + list({q for x in faces for q in x.verts})
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=Vector(p), plane_no=Vector(n), clear_outer=False)
        gone = [x for x in bm.faces if inside(x) and (np.array(x.calc_center_median()) - p) @ np.asarray(n, float) > 0]
        bmesh.ops.delete(bm, geom=gone, context='FACES')
    if drop:
        for _ in range(1):
            # Apara por uma função: leva os vértices do limite até o valor zero.
            gone = [x for x in bm.faces if all(drop(np.array(q.co)) < 0 for q in x.verts)]
            bmesh.ops.delete(bm, geom=gone, context='FACES')
            for q in bm.verts:
                c = np.array(q.co); d = drop(c)
                if d < 0:
                    for e in q.link_edges:
                        o = np.array(e.other_vert(q).co); do = drop(o)
                        if do > 0: q.co = Vector(c + (o - c) * (d / (d - do))); break
    bmesh.ops.delete(bm, geom=[q for q in bm.verts if not q.link_faces], context='VERTS')
    v, fs = from_bmesh(bm)
    for _ in range(cut_smooth):  # alisa o corte
        bd = boundary(fs); s_, k_ = np.zeros_like(v), np.zeros(len(v))
        for a, b in bd: s_[a] += v[b]; s_[b] += v[a]; k_[a] += 1; k_[b] += 1
        i = k_ == 2; v[i] = v[i] * .5 + s_[i] / 4
    if target and len(fan(fs)) > target: v, fs = decimate(v, fs, target)
    v = relax(v, fs, relaxes)
    n = normals(v, fs); o = np.array([off(p) for p in v]) if callable(off) else np.full(len(v), off)
    v = v + n * o[:, None]
    if disp: v = v + n * np.array([disp(p) for p in v])[:, None]
    v = (under or src).push(v, o * .75 if min_gap is None else min_gap)
    e = edge_distance(v, fs); v, fs, back = hem(v, fs, thick)
    return Part(v, fs, mat, src.weights(v), e=e[back] * (np.arange(len(v)) < len(e)), **kw)


def W_at(skin, p): return skin.weights([np.array(p)])[0]


def decimate(v, faces, target):
    me = bpy.data.meshes.new('d'); me.from_pydata([tuple(p) for p in v], [], [tuple(f) for f in faces]); o = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(o)
    md = o.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, target / max(1, len(fan(faces)))); md.use_collapse_triangulate = True
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = ev.to_mesh()
    nv = np.array([x.co[:] for x in m.vertices]); nf = [list(p.vertices) for p in m.polygons]; ev.to_mesh_clear(); bpy.data.objects.remove(o); return nv, nf


def loft(rings, mat, caps=(True, True), closed=True, attr=None, **kw):
    """Une anéis de pontos (todos com a mesma contagem)."""
    m = len(rings[0]); v = np.concatenate(rings); f = []; r = m if closed else m - 1
    for i in range(len(rings) - 1):
        for j in range(r): a, b = i * m + j, i * m + (j + 1) % m; f.append([a, b, b + m, a + m])
    if caps[0]: f.append(list(range(m))[::-1])
    if caps[1]: f.append([(len(rings) - 1) * m + j for j in range(m)])
    a = np.repeat(np.linspace(0, 1, len(rings)), m); b = np.tile(np.linspace(0, 1, m, endpoint=not closed), len(rings))
    p = Part(v, f, mat, a=a, b=b, **kw)
    return fix(p)


def fix(p):
    """Normais para fora, pelo volume."""
    t = fan(p.f); c = p.v.mean(0); vol = np.einsum('ij,ij->i', p.v[t[:, 0]] - c, np.cross(p.v[t[:, 1]] - c, p.v[t[:, 2]] - c)).sum()
    return p.flip() if vol < 0 else p


def ellipse(c, s, u, rx, ry, n, power=2.0, start=0.0):
    t = np.linspace(0, 2 * np.pi, n, endpoint=False) + start; x, y = np.cos(t), np.sin(t)
    k = (np.abs(x) ** power + np.abs(y) ** power) ** (-1 / power)
    return np.asarray(c) + np.outer(x * k * rx, s) + np.outer(y * k * ry, u)


def strap(path, out, width, thick, mat, closed=False, side=None, **kw):
    """Tira de couro: seção chanfrada ao longo do caminho; `out` é a direção para fora em cada ponto."""
    p = np.asarray(path, float); n = len(p); nxt = np.roll(p, -1, 0) if closed else np.concatenate([p[1:], p[-1:]]); prv = np.roll(p, 1, 0) if closed else np.concatenate([p[:1], p[:-1]])
    d = unit(nxt - prv); o = unit(np.asarray(out, float)); s = unit(np.cross(d, o)); o = unit(np.cross(s, d))
    w = np.broadcast_to(width, n)[:, None] / 2; ch = min(thick * .7, .004)
    prof = [(-1, 0), (-1, thick - ch), (-1 + .001, thick), (1 - .001, thick), (1, thick - ch), (1, 0)]
    prof = [(-1, 0, 0), (-1, thick - ch, 0), (-1, thick, ch), (1, thick, -ch), (1, thick - ch, 0), (1, 0, 0)]
    rings = [np.array([p[i] + s[i] * (x * w[i, 0] + q) + o[i] * h for x, h, q in prof]) for i in range(n)]
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(p[1:] - p[:-1], axis=1))]); v = np.concatenate(rings); m = len(prof); f = []
    for i in range(n if closed else n - 1):
        for j in range(m - 1): a, b = i * m + j, i * m + j + 1; c, e = ((i + 1) % n) * m + j + 1, ((i + 1) % n) * m + j; f.append([a, b, c, e])
    if not closed: f += [list(range(m))[::-1], [(n - 1) * m + j for j in range(m)]]
    q = Part(v, f, mat, a=np.repeat(L, m), b=np.tile([-1, -1, -.92, .92, 1, 1], n), **kw)
    t = fan(q.f); fn = np.cross(q.v[t[:, 1]] - q.v[t[:, 0]], q.v[t[:, 2]] - q.v[t[:, 0]]); c = q.v[t].mean(1); own = np.repeat(np.arange(n), m)[t[:, 0]]
    if (fn * o[own]).sum() < 0: q.flip()
    q.path, q.o, q.d, q.s = p, o, d, s
    return q


def ring_on(skin, centre, normal, n, start=0.0, sweep=2 * np.pi, far=.7, gap=0.0, smooth_it=2):
    """Caminho em volta de uma superfície, no plano dado: raios de fora para o centro, com o contorno suavizado."""
    s, u, d = frame(normal, (0, 0, 1)); closed = abs(sweep - 2 * np.pi) < 1e-6
    t = start + np.linspace(0, sweep, n, endpoint=not closed); r = []
    for x in t:
        o = np.cos(x) * s + np.sin(x) * u; h = skin.ray(np.asarray(centre) + o * far, -o, far); r.append(np.linalg.norm(h - centre) if h is not None else np.nan)
    r = np.array(r); ok = ~np.isnan(r); r = np.interp(np.arange(n), np.arange(n)[ok], r[ok])
    for _ in range(smooth_it):
        q = np.pad(r, 1, mode='wrap' if closed else 'edge'); r = np.maximum(r, (q[:-2] + q[1:-1] + q[2:]) / 3)
    o = np.cos(t)[:, None] * s + np.sin(t)[:, None] * u
    return np.asarray(centre) + o * (r + gap)[:, None], o


def project(skin, pts, gap):
    """Deita um caminho sobre a superfície; devolve pontos e direções para fora."""
    v, o = [], []
    for p in pts: q, n, _, _ = skin.near(p); v.append(q + n * gap); o.append(n)
    return np.array(v), np.array(o)


def sheet(pos, nu, nv, thick, mat, W, out, **kw):
    """Painel de tecido com espessura. pos(u, v) -> ponto; W(p, u, v) -> pesos; out(u) -> para fora."""
    U, V = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv)); g = np.array([[pos(u, v) for u in np.linspace(0, 1, nu)] for v in np.linspace(0, 1, nv)])
    du, dv = np.gradient(g, axis=1), np.gradient(g, axis=0); n = unit(np.cross(du, dv)); o = np.array([out(u) for u in np.linspace(0, 1, nu)])
    if (n * o[None]).sum() < 0: n = -n
    a, b = g.reshape(-1, 3), (g - n * thick).reshape(-1, 3); k = nu * nv; f = []
    for j in range(nv - 1):
        for i in range(nu - 1): q = [j * nu + i, j * nu + i + 1, (j + 1) * nu + i + 1, (j + 1) * nu + i]; f += [q, [x + k for x in q[::-1]]]
    rim = [i for i in range(nu)] + [j * nu + nu - 1 for j in range(1, nv)] + [(nv - 1) * nu + i for i in range(nu - 2, -1, -1)] + [j * nu for j in range(nv - 2, 0, -1)]
    for x, y in zip(rim, rim[1:] + rim[:1]): f.append([y, x, x + k, y + k])
    # Distância até a barra e as laterais, em metros.
    seg = np.linalg.norm(np.diff(g, axis=0), axis=2); down = np.concatenate([np.zeros((1, nu)), np.cumsum(seg, 0)]); wid = np.concatenate([np.zeros((nv, 1)), np.cumsum(np.linalg.norm(np.diff(g, axis=1), axis=2), 1)], 1)
    e = np.minimum(down[-1] - down, np.minimum(wid, wid[:, -1:] - wid)).ravel()
    p = Part(np.concatenate([a, b]), f, mat, a=np.tile(wid.ravel(), 2), b=np.tile(down.ravel(), 2), e=np.concatenate([e, np.full(k, 1.0)]), **kw)
    t = fan(p.f)[:2]; 
    if np.cross(p.v[t[0, 1]] - p.v[t[0, 0]], p.v[t[0, 2]] - p.v[t[0, 0]]) @ n[0, 0] < 0: p.flip()
    p.W = np.tile(np.array([W(q, u, v) for q, u, v in zip(a, U.ravel(), V.ravel())]), (2, 1))
    return p


def link(R, r, long, mat, seg=8, sec=4):
    """Elo alongado de corrente, no plano XY."""
    t = np.linspace(0, 2 * np.pi, seg, endpoint=False); c = np.stack([np.cos(t) * R, np.sin(t) * R + np.sign(np.sin(t) + 1e-9) * long, 0 * t], 1); rings = []
    for i in range(seg):
        d = unit(c[(i + 1) % seg] - c[i - 1]); o = np.cross(d, (0, 0, 1)); rings.append(np.array([c[i] + (np.cos(x) * o + np.sin(x) * np.array([0, 0, 1])) * r for x in np.linspace(0, 2 * np.pi, sec, endpoint=False) + .785]))
    v = np.concatenate(rings); f = [[i * sec + j, i * sec + (j + 1) % sec, ((i + 1) % seg) * sec + (j + 1) % sec, ((i + 1) % seg) * sec + j] for i in range(seg) for j in range(sec)]
    return fix(Part(v, f, mat, line=.5))


def chain(path, mat, R=.016, r=.0055, long=.010, seg=8, up=(0, 0, 1), sec=4):
    """Corrente por um caminho: elos alternados em 90 graus."""
    p = np.asarray(path, float); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); step = 2 * (R + long) - 2.2 * r; out = []
    n = max(1, int(round(L[-1] / step)))
    for i in range(n + 1):
        x = np.array([np.interp(i * L[-1] / n, L, p[:, k]) for k in range(3)]); y = np.array([np.interp(min(L[-1], i * L[-1] / n + .005), L, p[:, k]) for k in range(3)]) - np.array([np.interp(max(0, i * L[-1] / n - .005), L, p[:, k]) for k in range(3)])
        s, u, d = frame(y, up); a, b = (s, u) if i % 2 else (u, -s)
        q = link(R, r, long, mat, seg, sec); q.v = q.v @ np.stack([a, d, -b]) + x; out.append(q)
    return fix(merge(out)) if False else merge(out, line=.12)


def dome(c, n, r, h, mat, seg=6):
    s, u, d = frame(n, (0, 1, .01)); t = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    ring = lambda k, z: np.asarray(c) + r * k * (np.outer(np.cos(t), s) + np.outer(np.sin(t), u)) + d * z
    p = fix(loft([ring(1, -.002), ring(.75, h * .75)], mat, caps=(False, True), line=.0)); p.a[:] = 1; return p


def box(c, axes, size, mat, bevel=.003, **kw):
    """Caixa chanfrada."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for q in bm.verts: q.co = Vector((q.co.x * size[0], q.co.y * size[1], q.co.z * size[2]))
    if bevel: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1, affect='EDGES', profile=.5)
    v, f = from_bmesh(bm); return fix(Part(v @ np.asarray(axes) + np.asarray(c), f, mat, **kw))


def square(c, s, u, r, k=.72):
    """Seção quadrada com os cantos chanfrados."""
    p = [(1, k), (k, 1), (-k, 1), (-1, k), (-1, -k), (-k, -1), (k, -1), (1, -k)]; return np.array([np.asarray(c) + (np.asarray(s) * x + np.asarray(u) * y) * r for x, y in p])


def nail(p, d, L, r=.018, up=(0, 0, 1), tip=False):
    """Cravo de ferro batido, de seção quadrada. Entra em brasa na carne; com `tip`, a ponta é que sai, e é ela que brilha."""
    d = unit(d); s, u, _ = frame(d, up); p = np.asarray(p, float)
    prof = [(-.10, 1.05, 1), (.0, 1.05, 1), (.35, .85, .8), (.72, .50, .35), (.94, .16, .0), (1.0, .03, .0)] if tip else [(-.12, .60, 1), (.0, .66, 1), (.25, .74, .55), (.70, .92, .0), (.80, 1.0, .0), (.81, 2.15, .0), (.90, 2.35, .0), (1.0, 1.15, .0), (1.04, .25, .0)]
    q = loft([square(p + d * L * t, s, u, r * k) for t, k, _ in prof], 'prego', flat=True, uv=1.3, line=.8); q.a = np.repeat([g if not tip else max(0.0, t) ** 1.6 for t, _k, g in prof], 8); return q


def gem(c, out, up, w, rim='latao'):
    """Pedra lapidada em losango, com aro."""
    out = unit(out); up = unit(np.asarray(up, float) - out * (np.asarray(up, float) @ out)); s = np.cross(up, out); c = np.asarray(c, float); R = np.stack([s, up, out], 1)
    lay = lambda k, z: np.array([c + s * x * w * k * .78 + up * y * w * k + out * z * w for x, y in ((1, 0), (0, 1), (-1, 0), (0, -1))])
    a = loft([lay(1.5, -.25), lay(1.5, .22), lay(1.18, .42), lay(1.0, .30)], rim, caps=(True, False), flat=True, uv=1.2, line=.6); b = loft([lay(1.02, .25), lay(.62, .72), lay(.05, .80)], 'gema', flat=True, uv=1.6, line=0); return [a, b]


def extrude(poly, thick, bevel, mat, **kw):
    """Chapa a partir de um contorno 2D (XY), com chanfro nas duas faces."""
    p = np.asarray(poly, float)
    if 0.5 * np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]) < 0: p = p[::-1]
    n = len(p); d = unit(np.roll(p, -1, 0) - p); nr = np.stack([d[:, 1], -d[:, 0]], 1); m = unit(nr + np.roll(nr, 1, 0)); k = np.clip(np.sum(m * nr, 1), .45, 1)
    q = p - m * (np.broadcast_to(bevel, n) / k)[:, None]; z = thick / 2
    lay = lambda a, h: np.concatenate([a, np.full((n, 1), h)], 1)
    v = np.concatenate([lay(q, -z), lay(p, -z * .35), lay(p, z * .35), lay(q, z)]); f = []
    for i in range(3):
        for j in range(n): a, b = i * n + j, i * n + (j + 1) % n; f.append([a, b, b + n, a + n])
    from mathutils.geometry import tessellate_polygon
    t = tessellate_polygon([[Vector((x, y, 0)) for x, y in q]])
    for x in t:
        x = list(x); a, b, c = q[x]; cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if cr < 0: x = x[::-1]
        f += [[i + 3 * n for i in x], x[::-1]]
    return Part(v, f, mat, flat=True, **kw)


def lock(skin, p, d, length, width, mat, gap=.006, drop=.6, flick=0.0, thick=.42, seg=6, bend=None, uv=1.0):
    """Mecha de cabelo: segue o crânio, cai e termina em ponta."""
    p, d = np.asarray(p, float), unit(d); pts, outs = [], []; st = length / seg
    q, n, _, _ = skin.near(p); p = q + n * gap
    for i in range(seg + 1):
        t = i / seg; q, n, _, dist = skin.near(p); o = unit(p - q) if (p - q) @ n > 0 else n
        pts.append(p); outs.append(o)
        want = gap + flick * t ** 2 * length
        d = unit(d - o * (d @ o) * (1 - .8 * t) + np.array([0, -1, 0]) * drop * st * 8 * (.3 + t) + (bend if bend is not None else 0) * st * 6)
        p = p + d * st; q, n, _, dist = skin.near(p)
        s = (p - q) @ n
        if s < want: p = q + n * want
        elif t < .5 and dist > want * 1.6: p = q + unit(p - q) * (want * 1.3)
    pts, outs = np.array(pts), np.array(outs); dd = unit(np.gradient(pts, axis=0)); side = unit(np.cross(dd, outs)); up = np.cross(side, dd); rings = []
    for i in range(seg):
        t = i / seg; w = width * (.55 + .45 * math.sin(min(1, t * 2.2) * math.pi / 2)) * (1 - max(0, t - .35) / .65 * .82)
        rings.append(np.array([pts[i] + side[i] * w / 2, pts[i] + up[i] * w * thick, pts[i] - side[i] * w / 2, pts[i] - up[i] * w * thick * .35]))
    m = 4; v = np.concatenate(rings + [pts[-1:]]); f = []
    for i in range(seg - 1):
        for j in range(m): a, b = i * m + j, i * m + (j + 1) % m; f.append([a, b, b + m, a + m])
    tip = len(v) - 1; f += [[(seg - 1) * m + j, (seg - 1) * m + (j + 1) % m, tip] for j in range(m)] + [[3, 2, 1, 0]]
    q = fix(Part(v, f, mat, a=np.concatenate([np.repeat(np.arange(seg) / seg, m), [1]]), b=np.concatenate([np.tile([0, 1, 0, .2], seg), [.5]]), line=.7, uv=uv))
    q.fita = np.stack([np.concatenate([np.tile([0, .5, 1, .5], seg), [.5]]), q.a], 1); return q
