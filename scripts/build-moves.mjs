// Recorta os clipes CC0 do Mesh2Motion e grava public/assets/moves.glb, com só os ossos que o jogo usa.
// Uso: npm run moves  (só é preciso ao mudar os recortes de src/data/moves.ts; o resultado fica no repositório)
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { MOVES } from '../src/data/moves.ts';

const REPO = 'https://github.com/Mesh2Motion/mesh2motion-app', COMMIT = '342da14956893dab0d2a4687588c2ce09f423e01';
const dir = resolve('.cache/mesh2motion');
if (!existsSync(dir)) {
  mkdirSync(dir, { recursive: true });
  const git = (...a) => execFileSync('git', ['-C', dir, ...a], { stdio: 'inherit', env: { ...process.env, GIT_LFS_SKIP_SMUDGE: '1' } });
  git('init', '--quiet'); git('fetch', '--quiet', '--depth', '1', REPO, COMMIT); git('checkout', '--quiet', 'FETCH_HEAD');
}
copyFileSync(join(dir, 'LICENSE-CC0.MD'), resolve('public/assets/licenses/Mesh2Motion.txt'));
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const BONES = /^(root|pelvis|spine_0[123]|neck_01|head|(clavicle|upperarm|lowerarm|hand|thigh|calf|foot|ball)_[lr])$/;
const cache = new Map();
const open = async (n) => { if (!cache.has(n)) cache.set(n, await io.read(join(dir, 'static/assets/human/animations', `${n}.glb`))); return cache.get(n); };

const out = new Document(), buffer = out.createBuffer(), scene = out.createScene('scene'), nodes = new Map();
{
  // O esqueleto vem do repouso; os nós entre dois ossos que ficam são só de passagem.
  const src = await io.read(join(dir, 'static/assets/human/skeleton.glb'));
  const walk = (node, parent) => {
    const keep = BONES.test(node.getName()) || node.getName() === 'Armature';
    if (keep) { const n = out.createNode(node.getName()).setTranslation(node.getTranslation()).setRotation(node.getRotation()).setScale(node.getScale()); (parent ?? scene).addChild(n); nodes.set(node.getName(), n); parent = n; }
    node.listChildren().forEach((c) => walk(c, parent));
  };
  src.getRoot().listScenes()[0].listChildren().forEach((n) => walk(n, null));
}
/** Valor de um canal em um instante, com interpolação linear. */
function sample(channel, t) {
  const s = channel.getSampler(), at = s.getInput(), v = s.getOutput(), n = at.getCount(), size = v.getElementSize(), a = [], b = [];
  let i = 0; while (i < n - 1 && at.getScalar(i + 1) < t) i++;
  v.getElement(i, a);
  if (i >= n - 1 || t <= at.getScalar(0)) return a;
  v.getElement(i + 1, b);
  const t0 = at.getScalar(i), k = (t - t0) / (at.getScalar(i + 1) - t0), sign = size === 4 && a.reduce((x, y, j) => x + y * b[j], 0) < 0 ? -1 : 1, r = a.map((x, j) => x + (b[j] * sign - x) * k);
  if (size === 4) { const l = Math.hypot(...r); return r.map((x) => x / l); }
  return r;
}
// Todos os movimentos vão em fila numa animação só; o começo e a duração de cada um ficam no nó Armature.
const frames = [], times = [], where = {};
let clock = 0;
for (const [name, move] of Object.entries(MOVES)) {
  // Só os golpes precisam de 30 quadros por segundo; o resto é lento e o jogo interpola.
  const fps = move.hit ? 30 : 15; let count = 0;
  for (const [file, from = 0, to] of move.cut) {
    const anim = (await open(file)).getRoot().listAnimations()[0], ch = anim.listChannels().filter((c) => BONES.test(c.getTargetNode()?.getName() ?? '') && (c.getTargetPath() === 'rotation' || (c.getTargetPath() === 'translation' && c.getTargetNode().getName() === 'pelvis')));
    const end = Math.min(to ?? Infinity, Math.max(...ch.map((c) => { const i = c.getSampler().getInput(); return i.getScalar(i.getCount() - 1); }))), n = Math.max(1, Math.round((end - from) * fps));
    for (let f = 0; f <= n; f++) { frames.push(new Map(ch.map((c) => [`${c.getTargetNode().getName()}.${c.getTargetPath()}`, sample(c, from + ((end - from) * f) / n)]))); times.push(clock + count++ / fps); }
  }
  where[name] = [+clock.toFixed(4), +((count - 1) / fps).toFixed(4)]; clock += count / fps + 0.1;
}
nodes.get('Armature').setExtras({ moves: where });
const time = out.createAccessor().setType('SCALAR').setArray(Float32Array.from(times)).setBuffer(buffer), anim = out.createAnimation('movimentos');
for (const key of new Set(frames.flatMap((f) => [...f.keys()]))) {
  const [bone, path] = key.split('.'), rest = path === 'rotation' ? nodes.get(bone).getRotation() : nodes.get(bone).getTranslation(); let last = null;
  const values = frames.flatMap((f) => { let v = f.get(key) ?? rest; if (path === 'rotation' && last && v.reduce((a, x, i) => a + x * last[i], 0) < 0) v = v.map((x) => -x); return (last = v); });
  const data = out.createAccessor().setBuffer(buffer).setType(path === 'rotation' ? 'VEC4' : 'VEC3').setArray(Float32Array.from(values)), s = out.createAnimationSampler().setInput(time).setOutput(data);
  anim.addSampler(s).addChannel(out.createAnimationChannel().setTargetNode(nodes.get(bone)).setTargetPath(path).setSampler(s));
}
// Rotações em inteiros de 16 bits: metade do peso, sem diferença visível.
for (const a of out.getRoot().listAnimations()) for (const c of a.listChannels()) {
  const o = c.getSampler().getOutput();
  if (c.getTargetPath() === 'rotation' && o.getArray() instanceof Float32Array) o.setArray(Int16Array.from(o.getArray(), (v) => Math.round(v * 32767))).setNormalized(true);
}
for (const a of out.getRoot().listAccessors()) if (a.listParents().every((p) => p.propertyType === 'Root')) a.dispose();
await out.transform(dedup(), unpartition());
out.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(resolve('public/assets/moves.glb'), out);
console.log('moves.glb', Object.keys(MOVES).length, 'movimentos,', `${(statSync('public/assets/moves.glb').size / 1024).toFixed(0)} KB`);
