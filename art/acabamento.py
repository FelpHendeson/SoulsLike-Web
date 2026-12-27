"""Mapa UV, oclusão assada, pintura e exportação GLB."""
import json
import math
import struct
import bpy
import numpy as np
from base import BI, BONES, PARENT
from pecas import Part, fan, merge, neighbours, normals, smooth, unit
from pintura import PAINT, strands


# Grupos que o jogo liga e desliga; a ordem é a mesma de scripts/build-art.mjs.
GRUPOS = ['corpo', 'franja', 'mascara', 'cinto', 'faixa', 'bainha1', 'bainha2', 'aura', 'vento', 'mao', 'punho', 'capuz', 'lenco', 'bainhas', 'ombreira', 'runas', 'fusos', 'luvamao', 'luvapunho',
          'cano', 'nuca', 'cabelo', 'topete', 'colete', 'bracal', 'piro', 'crio', 'sombra', 'touca', 'veneno', 'filtro', 'bastiao', 'elmo', 'paladino', 'runico', 'colhedor',
          'solmorto', 'chapeu', 'inverno', 'penumbra', 'meiorosto', 'toxinas', 'muralha', 'juiz', 'semrosto', 'firmamento', 'fim', 'fundo']
def grupo(p): return getattr(p, 'grupo', None) or (p.tag if p.tag in ('franja', 'mascara') else 'corpo')


def hexrgb(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255


def crease(p, angle):
    """Normais: suaves dentro do ângulo, vivas nas quinas."""
    t = fan(p.f); fn = np.cross(p.v[t[:, 1]] - p.v[t[:, 0]], p.v[t[:, 2]] - p.v[t[:, 0]]); un = unit(fn); by = [[] for _ in p.v]
    for i, x in enumerate(t):
        for k in x: by[k].append(i)
    out = np.zeros((len(t), 3, 3)); c = math.cos(math.radians(angle))
    for i, x in enumerate(t):
        for k in range(3): j = np.array(by[x[k]]); j = j[un[j] @ un[i] >= c]; out[i, k] = fn[j].sum(0)
    return t, unit(out)


def convexity(p):
    n = normals(p.v, p.f); nb = neighbours(len(p.v), p.f); c = np.zeros(len(p.v))
    for i, s in enumerate(nb):
        if s: d = p.v[list(s)] - p.v[i]; c[i] = -np.mean((d @ n[i]) / np.maximum(1e-6, np.linalg.norm(d, axis=1)))
    return c


def finish(parts, name, out, size=1024, samples=24, ao_dist=.16, nodes=None, rigid=None, preview=None):
    """Junta as peças em uma malha e um atlas, assa a oclusão, pinta e grava o GLB."""
    parts = [p for p in parts if len(p.f)]
    P, N, T, own = [], [], [], []
    vert = 0; T2V = []; C = []
    for k, p in enumerate(parts):
        t, n = crease(p, 38 if p.flat else 66); P.append(p.v); T.append(t + vert); N.append(n); own += [k] * len(t); C.append(convexity(p)); vert += len(p.v)
    P, T, N, own, C = np.concatenate(P), np.concatenate(T), np.concatenate(N), np.array(own), np.concatenate(C)
    A, B_, E = (np.concatenate([getattr(p, x) for p in parts]) for x in 'abe')
    # O que o jogo troca sai de cena ao assar: a sombra da máscara ou da faixa não pode ficar no corpo quando ela some.
    far = np.concatenate([np.full(len(p.v), {'corpo': 0, 'cinto': 0, 'mao': 0, 'cabelo': 0, 'topete': 0, 'colete': 0, 'bracal': 0, 'cano': 0, 'nuca': 0, 'mascara': 1, 'franja': 1}.get(grupo(p), GRUPOS.index(grupo(p)))) for p in parts]); PB = P + far[:, None] * np.array([0, 20.0, 0])
    # --- UV ---
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    me = bpy.data.meshes.new(name); me.from_pydata([(x, -z, y) for x, y, z in PB], [], [tuple(map(int, t)) for t in T]); me.validate(clean_customdata=False); assert len(me.polygons) == len(T), (len(me.polygons), len(T))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True)
    # As mechas dividem quatro faixas pintadas à parte; o resto do atlas fica para rosto e roupa.
    lockT = np.array([getattr(p, 'fita', None) is not None for p in parts])[own]; strip = 64 / size if lockT.any() else 0.0
    me.uv_layers.new(name='uv'); me.polygons.foreach_set('select', ~lockT); bpy.context.tool_settings.mesh_select_mode = (False, False, True); bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0, area_weight=.3, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.zeros(len(T) * 6); me.uv_layers['uv'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2)
    # Densidade igual em metros, multiplicada pelo peso da peça (rosto vale mais).
    a3 = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1); d1, d2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; a2 = np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0])
    base = math.sqrt(a3.sum() / max(1e-9, a2.sum())); w = np.array([p.uv for p in parts])[own]
    face_uv = np.array([getattr(p, 'uvf', None) is not None for p in parts])
    if face_uv.any():
        for k in np.where(face_uv)[0]: ix = own == k; w[ix] = parts[k].uvf(P[T[ix]].mean(1))
    # Uma ilha tem um peso só: usa a média dos triângulos ligados por UV igual.
    w[lockT] = 0; key = {}; par = list(range(len(T)))
    def root(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    for i in range(len(T)):
        for j in range(3):
            e = tuple(sorted([(int(T[i, j]), *np.round(uv[i, j], 5)), (int(T[i, (j + 1) % 3]), *np.round(uv[i, (j + 1) % 3], 5))]))
            if e in key: par[root(i)] = root(key[e])
            else: key[e] = i
    isl = np.array([root(i) for i in range(len(T))]); ws = {r: w[isl == r].mean() for r in np.unique(isl)}
    uv *= np.array([ws[r] for r in isl])[:, None, None] * base
    me.uv_layers['uv'].data.foreach_set('uv', uv.ravel()); me.polygons.foreach_set('select', ~lockT); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=2.5 / size, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.zeros(len(T) * 6); me.uv_layers['uv'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2); uv[~lockT, :, 0] *= 1 - strip
    if strip:
        fita = np.concatenate([getattr(p, 'fita', np.zeros((len(p.v), 2))) if getattr(p, 'fita', None) is not None else np.zeros((len(p.v), 2)) for p in parts]); f_ = fita[T]; k_ = (own * 7 % 4)[:, None]
        uv = np.where(lockT[:, None, None], np.stack([1 - strip + strip * (.10 + .80 * f_[:, :, 0]), (k_ + .03 + .94 * f_[:, :, 1]) / 4], 2), uv)
    me.uv_layers['uv'].data.foreach_set('uv', uv.ravel())
    # --- Oclusão ---
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.device = 'CPU'
    if not s.world: s.world = bpy.data.worlds.new('w')
    s.world.light_settings.distance = ao_dist
    img = bpy.data.images.new('ao', size, size, float_buffer=True); mat = bpy.data.materials.new('ao'); mat.use_nodes = True; nd = mat.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = img; mat.node_tree.nodes.active = nd
    me.materials.append(mat); me.polygons.foreach_set('use_smooth', [True] * len(T)); bpy.ops.object.bake(type='AO', margin=4)
    px = np.zeros(size * size * 4, np.float32); img.pixels.foreach_get(px); ao = px.reshape(size, size, 4)[:, :, 0].clip(0, 1)
    # --- Texel -> superfície ---
    tid = -np.ones((size, size), int); bary = np.zeros((size, size, 3))
    q = uv * size - .5
    for grow in (1.2, 0):
        for i in np.where(~lockT)[0]:
            a, b, c = q[i]; lo = np.floor(q[i].min(0) - grow).astype(int).clip(0, size - 1); hi = np.ceil(q[i].max(0) + grow).astype(int).clip(0, size - 1)
            X, Y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if abs(den) < 1e-9: continue
            l0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / den; l1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / den; l2 = 1 - l0 - l1
            tol = grow / max(1e-6, math.sqrt(abs(den))) * 1.5 + 1e-4; ok = (l0 >= -tol) & (l1 >= -tol) & (l2 >= -tol)
            if grow: ok &= tid[Y, X] < 0
            y, x = Y[ok], X[ok]; tid[y, x] = i; L = np.stack([l0[ok], l1[ok], l2[ok]], 1).clip(0, 1); bary[y, x] = L / L.sum(1, keepdims=True)
    ys, xs = np.where(tid >= 0); ti = tid[ys, xs]; bc = bary[ys, xs][:, :, None]
    pick = lambda arr: (arr[T[ti]].reshape(len(ti), 3, -1) * bc).sum(1)
    pos, nor = pick(P), unit((N[ti] * bc).sum(1)); av, bv, ev, cv = (pick(x)[:, 0] for x in (A, B_, E, C)); aov = ao[ys, xs]
    col = np.zeros((len(ti), 4)); ow = own[ti]
    for k, p in enumerate(parts):
        m = ow == k
        if m.any():
            r = PAINT[p.mat](dict(P=pos[m], N=nor[m], a=av[m], b=bv[m], e=ev[m], ao=aov[m], c=cv[m], part=p)); r, tint, glow = (*r, 0.0) if isinstance(r, tuple) and len(r) == 2 else r if isinstance(r, tuple) else (r, 1.0, 0.0)
            # Alfa de .5 a 1: quanto a cor escolhida pelo jogador tinge o ponto. Abaixo de .5: quanto o ponto brilha sozinho.
            # Nunca chega a zero, para o WebP não apagar a cor.
            col[m, :3] = r; glow = np.asarray(glow) * np.ones(m.sum()); col[m, 3] = np.where(glow > .02, .5 - .45 * glow.clip(0, 1), .5 + .5 * np.asarray(tint))
    tex = np.zeros((size, size, 4)); tex[ys, xs] = col.clip(0, 1); have = tid >= 0
    for _ in range(6):
        s_, n_ = np.zeros_like(tex), np.zeros((size, size))
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): r = np.roll(have, (dy, dx), (0, 1)); s_ += np.roll(tex, (dy, dx), (0, 1)) * r[:, :, None]; n_ += r
        new = ~have & (n_ > 0); tex[new] = (s_[new] / n_[new][:, None]); have |= new
    tex[~have] = col.mean(0)
    if strip: n_ = round(strip * size); tex[:, -n_:] = strands(n_, size)
    from PIL import Image
    png = f'{out}/{name}.png'; Image.fromarray((tex[::-1] * 255).round().astype(np.uint8)).save(png)
    # --- Vértices finais: divide só onde UV ou normal mudam ---
    vi = T.reshape(-1); nn = N.reshape(-1, 3); uu = uv.reshape(-1, 2); keyv = np.concatenate([vi[:, None], np.round(nn * 100), np.round(uu * 8192)], 1).astype(np.int64)
    _, first, inv = np.unique(keyv, axis=0, return_index=True, return_inverse=True); src = vi[first]
    W = np.concatenate([p.W if p.W is not None else np.eye(1, len(BONES)).repeat(len(p.v), 0) for p in parts])[src]; order = np.argsort(-W, 1)[:, :4]; ww = np.take_along_axis(W, order, 1); ww[ww < .02] = 0; ww /= ww.sum(1, keepdims=True); order[ww == 0] = 0
    pid = np.concatenate([np.full(len(p.v), k) for k, p in enumerate(parts)])[src]
    zone = {'pele': (1, 0, 0), 'cabelo': (0, 1, 0), 'pano': (0, 0, 1)}
    mask = np.array([zone.get(ZONE.get(p.mat, ''), (0, 0, 0)) for p in parts], float)[pid]
    line = np.concatenate([p.line * np.ones(len(p.v)) for p in parts])[src]; alt = np.array([GRUPOS.index(grupo(p)) / 255 for p in parts])[pid]
    uvf = uu[first].copy(); uvf[:, 1] = 1 - uvf[:, 1]
    # Sem emendas: uma normal por posição para o contorno.
    sm = np.zeros_like(P); np.add.at(sm, vi, nn); sm = unit(sm)[src]
    attrs = dict(POSITION=P[src], NORMAL=nn[first], TEXCOORD_0=uvf, _MASCARA=np.concatenate([mask, alt[:, None]], 1), _TRACO=sm * line[:, None])
    if rigid is None: attrs.update(JOINTS_0=order.astype(np.uint8), WEIGHTS_0=ww)
    write_glb(f'{out}/{name}.glb', name, attrs, inv.reshape(-1), png, nodes)
    cont = {}
    for p in parts: cont[p.mat] = cont.get(p.mat, 0) + p.tris()
    print('  '.join(f'{k} {v}' for k, v in sorted(cont.items(), key=lambda x: -x[1])))
    print(f'{name}: {len(T)} triângulos, {len(first)} vértices')
    return P, T, uv, png


ZONE = {'pele': 'pele', 'cabelo': 'cabelo', 'sobrancelha': 'cabelo', 'pano': 'pano', 'pano_aba': 'pano', 'calca_trapo': 'pano', 'camisa': 'pano', 'capa': 'pano', 'calca_treino': 'pano', 'tunica': 'pano', 'pele_bebe': 'pano'}


def write_glb(path, name, attrs, index, png, nodes):
    buf, views, acc = bytearray(), [], []
    def add(data, target=None):
        while len(buf) % 4: buf.append(0)
        views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(data), **({'target': target} if target else {})}); buf.extend(data); return len(views) - 1
    def accessor(a, ctype, typ, target=None, mm=False):
        a = np.ascontiguousarray(a); acc.append({'bufferView': add(a.tobytes(), target), 'componentType': ctype, 'count': len(a), 'type': typ, **({'min': a.min(0).tolist(), 'max': a.max(0).tolist()} if mm else {})}); return len(acc) - 1
    at = {}
    for k, a in attrs.items(): at[k] = accessor(a.astype(np.uint8), 5121, 'VEC4', 34962) if k == 'JOINTS_0' else accessor(a.astype(np.float32), 5126, f'VEC{a.shape[1]}', 34962, k == 'POSITION')
    ix = accessor(index.astype(np.uint32), 5125, 'SCALAR', 34963)
    with open(png, 'rb') as f: iv = add(f.read())
    g = {'asset': {'version': '2.0', 'generator': 'Roda das Almas, art/'}, 'scene': 0, 'images': [{'bufferView': iv, 'mimeType': 'image/png'}], 'textures': [{'source': 0}],
         'materials': [{'name': name, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0}}], 'meshes': [{'name': name, 'primitives': [{'attributes': at, 'indices': ix, 'material': 0}]}]}
    if nodes:
        ids = {n[0]: i + 1 for i, n in enumerate(nodes)}; ns = [{'name': name, 'mesh': 0, 'skin': 0}]
        for b, p, t, R in nodes:
            kids = [ids[c[0]] for c in nodes if c[1] == b]; ns.append({'name': b, 'translation': list(map(float, t)), 'rotation': quat(R), **({'children': kids} if kids else {})})
        world = {}; ibm = []
        for b, p, t, R in nodes:
            M = np.eye(4); M[:3, :3] = R; M[:3, 3] = t; world[b] = M if p is None else world[p] @ M; ibm.append(np.linalg.inv(world[b]).T.ravel())
        g['skins'] = [{'inverseBindMatrices': accessor(np.array(ibm, np.float32), 5126, 'MAT4'), 'joints': [ids[n[0]] for n in nodes], 'skeleton': 1}]; g['nodes'] = ns; g['scenes'] = [{'nodes': [0, 1]}]
    else: g['nodes'] = [{'name': name, 'mesh': 0}]; g['scenes'] = [{'nodes': [0]}]
    while len(buf) % 4: buf.append(0)
    g['bufferViews'], g['accessors'], g['buffers'] = views, acc, [{'byteLength': len(buf)}]
    js = json.dumps(g).encode(); js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(buf)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(buf), b'BIN\0') + bytes(buf))


def quat(R):
    w = math.sqrt(max(0, 1 + R[0, 0] + R[1, 1] + R[2, 2])) / 2; x = math.copysign(math.sqrt(max(0, 1 + R[0, 0] - R[1, 1] - R[2, 2])) / 2, R[2, 1] - R[1, 2])
    y = math.copysign(math.sqrt(max(0, 1 - R[0, 0] + R[1, 1] - R[2, 2])) / 2, R[0, 2] - R[2, 0]); z = math.copysign(math.sqrt(max(0, 1 - R[0, 0] - R[1, 1] + R[2, 2])) / 2, R[1, 0] - R[0, 1]); q = np.array([x, y, z, w])
    if w < 1e-4:  # meia volta: o sinal não sai da diferença
        i = int(np.argmax([R[0, 0], R[1, 1], R[2, 2]])); q = np.zeros(4); q[i] = math.sqrt(max(0, (1 + R[i, i]) / 2))
        for j in range(3):
            if j != i: q[j] = R[i, j] / (2 * q[i])
    return [float(k) for k in q / np.linalg.norm(q)]
