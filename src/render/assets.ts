import {
  type AnimationClip, Bone, BufferAttribute, BufferGeometry, Color, DataTexture, Group, LinearFilter, Matrix3, Matrix4, Mesh, NearestFilter,
  RedFormat, SRGBColorSpace, Skeleton, SkinnedMesh, type Texture, TextureLoader, Uint16BufferAttribute, Vector3, type Object3D, type MeshStandardMaterial,
} from 'three';
import { signal } from '@preact/signals';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { settings } from '../platform/settings';
import { characterMaterial, inkMaterial, outlineMaterial, sculptedMaterial, type CharacterMaterial } from './materials';
import { type Carry, type Load, readSkeleton, retarget, type Skeletal } from './retarget';

declare global { interface Window { __ASSETS?: Record<string, string> } }

export type Model = 'knight' | 'barbarian' | 'mage' | 'rogue' | 'rogue_hooded' | 'skeleton_minion' | 'skeleton_rogue' | Sculpted;
/** Personagens modelados para o jogo (pasta art/), de proporção adulta. */
export type Sculpted = 'descartado' | 'guarda' | 'espadachim' | 'mago2' | 'assassino2' | 'guardiao2' | 'lamina2' | 'ceifador2' | 'mago3' | 'assassino3' | 'guardiao3' | 'lamina3' | 'ceifador3' | 'cinzas' | 'costelas' | 'treino' | 'cravo' | 'esquecido' | 'bento' | 'zita' | 'tome' | 'colono' | 'besteiro' | 'ossario' | 'lanceiro' | 'acolita' | 'portaosso' | 'catraca' | 'marga' | 'crianca' | 'aurel' | 'othon';
const SCULPTED: Sculpted[] = ['descartado', 'guarda', 'espadachim', 'mago2', 'assassino2', 'guardiao2', 'lamina2', 'ceifador2', 'mago3', 'assassino3', 'guardiao3', 'lamina3', 'ceifador3', 'cinzas', 'costelas', 'treino', 'cravo', 'esquecido', 'bento', 'zita', 'tome', 'colono', 'besteiro', 'ossario', 'lanceiro', 'acolita', 'portaosso', 'catraca', 'marga', 'crianca', 'aurel', 'othon'];
export const isSculpted = (m: Model): m is Sculpted => (SCULPTED as Model[]).includes(m);
const MODELS: Model[] = ['knight', 'barbarian', 'mage', 'rogue', 'rogue_hooded', 'skeleton_minion', 'skeleton_rogue'];
export interface Palette { skin?: string; hair?: string; cloth?: string }

const templates = new Map<Model, { root: Group; map: Texture }>();
export const clips = new Map<string, AnimationClip>();
/** Peças do cenário e a textura delas. `fresh` é o jogo de peças feito em art/cenario.py; o outro é o da KayKit, do visual antigo. */
export interface Kit { pieces: Map<string, BufferGeometry>; map: Texture; fresh: boolean; town?: boolean }
let newKit: Kit, oldKit: Kit | null = null, oldComing: Promise<void> | null = null, townKit: Kit | null = null, townComing: Promise<void> | null = null;
export const sceneryKit = (old: boolean, level = ''): Kit => (old ? oldKit : level === 'patamar' ? townKit : null) || newKit;
function readKit(g: GLTF, fresh: boolean): Kit {
  const pieces = new Map<string, BufferGeometry>();
  for (const node of g.scene.children) pieces.set(node.name, bake(node));
  // O entulho vem deslocado do pivô; sem centrar, a pedra aparece longe de onde bloqueia.
  const rubble = pieces.get('rubble_half');
  if (rubble) { rubble.computeBoundingBox(); const b = rubble.boundingBox!; rubble.translate(-(b.min.x + b.max.x) / 2, 0, -(b.min.z + b.max.z) / 2); }
  const map = crisp(firstMap(g.scene));
  if (fresh) map.anisotropy = 4;
  return { pieces, map, fresh };
}
/** O cenário antigo só é baixado por quem escolhe o visual antigo. Diz se acabou de chegar. */
export async function loadOldKit(): Promise<boolean> {
  if (oldKit) return false;
  await (oldComing ??= insist('dungeon.glb').then((g) => { oldKit = readKit(g, false); }).catch(() => { oldComing = null; }));
  return !!oldKit;
}
/** As peças do Patamar chegam em segundo plano; até lá ele usa as do Poço. Diz se acabaram de chegar. */
export async function loadTownKit(): Promise<boolean> {
  if (townKit) return false;
  await (townComing ??= insist('patamar.glb').then((g) => { townKit = { ...readKit(g, true), town: true }; }).catch(() => { townComing = null; }));
  return !!townKit;
}
/** Crânios, fichas, velas e móveis do Ossuário: vêm numa malha só, lado a lado, nesta ordem (art/ossario_cena.py). */
const BONES = ['cranio', 'femur', 'ficha', 'vela', 'chama', 'nicho', 'placa', 'lustre', 'balcao', 'prego', 'caveira', 'mural'], BONE_STEP = 20;
export type BonePiece = 'cranio' | 'femur' | 'ficha' | 'vela' | 'chama' | 'nicho' | 'placa' | 'lustre' | 'balcao' | 'prego' | 'caveira' | 'mural';
let boneKit: Kit | null = null, bonesComing: Promise<void> | null = null;
export const ossuaryKit = () => boneKit;
/** Diz se as peças acabaram de chegar. */
export async function loadBoneKit(): Promise<boolean> {
  if (boneKit) return false;
  await (bonesComing ??= insist('ossos.glb').then((g) => {
    const all = bake(g.scene), pos = all.getAttribute('position'), uv = all.getAttribute('uv'), nor = all.getAttribute('normal'), ix = all.index!, pieces = new Map<string, BufferGeometry>();
    const cuts: number[][] = BONES.map(() => []);
    for (let i = 0; i < ix.count; i += 3) { const at = Math.round((pos.getX(ix.getX(i)) + pos.getX(ix.getX(i + 1)) + pos.getX(ix.getX(i + 2))) / 3 / BONE_STEP); cuts[at]?.push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)); }
    cuts.forEach((list, k) => {
      const seen = new Map<number, number>(), p: number[] = [], n: number[] = [], t: number[] = [], index = list.map((v) => {
        let at = seen.get(v);
        if (at === undefined) { seen.set(v, (at = seen.size)); p.push(pos.getX(v) - k * BONE_STEP, pos.getY(v), pos.getZ(v)); n.push(nor.getX(v), nor.getY(v), nor.getZ(v)); t.push(uv.getX(v), uv.getY(v)); }
        return at;
      });
      const piece = new BufferGeometry().setIndex(index);
      piece.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); piece.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); piece.setAttribute('uv', new BufferAttribute(new Float32Array(t), 2));
      piece.setAttribute('aAO', new BufferAttribute(new Float32Array(seen.size).fill(1), 1));
      pieces.set(BONES[k]!, piece);
    });
    boneKit = { pieces, map: crisp(firstMap(g.scene)), fresh: true };
  }).catch(() => { bonesComing = null; }));
  return !!boneKit;
}
export const weapons = new Map<string, { geo: BufferGeometry; map: Texture; art?: boolean }>();

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
// Na versão de um arquivo só, a página pode proibir fetch até de blob:. Carregar pela tag de imagem funciona nos dois casos.
loader.register((parser) => { parser.textureLoader = new TextureLoader(parser.options.manager); return { name: 'texturas-por-imagem' }; });
async function load(name: string): Promise<GLTF> {
  const embedded = window.__ASSETS?.[name];
  if (embedded) return loader.parseAsync(Uint8Array.from(atob(embedded), (c) => c.charCodeAt(0)).buffer, '');
  return loader.loadAsync(`${import.meta.env.BASE_URL}assets/${name}`);
}

/** Para o que vem em segundo plano: se a rede falhar, tenta mais três vezes, cada vez com mais folga. */
async function insist(name: string): Promise<GLTF> {
  for (const wait of [2, 5, 15]) {
    try { return await load(name); } catch { await new Promise((r) => setTimeout(r, wait * 1000)); }
  }
  return load(name);
}

/** Os bonecos da KayKit só são baixados por quem escolhe o visual antigo ou compara no Estúdio. */
let oldBodies: Promise<void> | null = null;
export function loadOldBodies(): Promise<void> {
  return (oldBodies ??= Promise.all(MODELS.map((m) => insist(`${m}.glb`))).then((list) => list.forEach((g, i) => templates.set(MODELS[i]!, { root: g.scene, map: crisp(firstMap(g.scene)) }))).catch(() => { oldBodies = null; }));
}
export const hasOldBodies = () => templates.size === MODELS.length;
/** O visual antigo só vale depois que os bonecos dele chegam. */
export const oldLook = () => settings.value.visual === 'antigo' && hasOldBodies();

export async function loadAssets(onProgress: (done: number, total: number) => void) {
  const early = SCULPTED.filter((m) => !LATE.includes(m)), files = early.map((m) => `${m}.glb`).concat('anims.glb', 'cenario.glb', 'weapons.glb', 'armas.glb');
  let done = 0;
  const [scenery, arms, newArms, anims, ...models] = await Promise.all([...files.slice(-3), 'anims.glb', ...files.slice(0, -4)].map(async (f) => {
    const g = await load(f);
    onProgress(++done, files.length);
    return g;
  }));
  for (const c of anims!.animations) clips.set(c.name, c);
  models.forEach((g, i) => sculpted.set(early[i]!, sculpt(g!.scene)));
  source = readSkeleton(anims!.scene, sculpted.get('cravo')!.names);
  newKit = readKit(scenery!, true);
  if (settings.value.visual === 'antigo') await Promise.all([loadOldKit(), loadOldBodies()]);
  for (const node of arms!.scene.children) weapons.set(node.name, { geo: smoothNormals(bake(node)), map: crisp(firstMap(node)) });
  readArms(newArms!.scene);
}
function readArms(from: Group) {
  for (const node of from.children) {
    const m = node as Mesh, geo = m.geometry;
    geo.setAttribute('aSmooth', geo.getAttribute('_traco'));
    weapons.set(node.name, { geo, map: crisp(firstMap(node)), art: true });
  }
}
let boneArms: Promise<void> | null = null;
/** As armas do Ossuário também ficam fora do primeiro download; até lá, a família usa a arma comum. */
export function loadBoneArms(): Promise<void> {
  return (boneArms ??= insist('armas2.glb').then((g) => { readArms(g.scene); arrived.value++; }).catch(() => { boneArms = null; }));
}
/** Fora do primeiro download: roupas e pessoas chegam em segundo plano. Até lá vale a roupa anterior ou o modelo antigo. */
const LATE: Sculpted[] = ['guarda', 'espadachim', 'mago2', 'assassino2', 'guardiao2', 'lamina2', 'ceifador2', 'mago3', 'assassino3', 'guardiao3', 'lamina3', 'ceifador3', 'cinzas', 'costelas', 'treino', 'esquecido', 'bento', 'zita', 'tome', 'colono', 'besteiro', 'ossario', 'lanceiro', 'acolita', 'portaosso', 'catraca', 'marga', 'crianca', 'aurel', 'othon'];
export const isLoaded = (m: Model) => !isSculpted(m) || sculpted.has(m);
const coming = new Map<Model, Promise<void>>();
/** Sobe a cada roupa que chega, para as telas abertas se redesenharem. */
export const arrived = signal(0);
export function loadLate(m: Model): Promise<void> {
  if (isLoaded(m)) return Promise.resolve();
  let p = coming.get(m);
  // Se nem insistindo chegar, o próximo pedido começa de novo.
  if (!p) coming.set(m, (p = insist(`${m}.glb`).then((g) => { sculpted.set(m as Sculpted, sculpt(g.scene)); arrived.value++; }).catch(() => { coming.delete(m); })));
  return p;
}
function crisp(t: Texture) { t.colorSpace = SRGBColorSpace; t.magFilter = LinearFilter; t.anisotropy = 2; return t; }
function firstMap(o: Object3D): Texture {
  let map: Texture | null = null;
  o.traverse((x) => { map ??= ((x as Mesh).material as MeshStandardMaterial | undefined)?.map ?? null; });
  return map!;
}

/** Só os atributos que os materiais usam, em ponto flutuante, para poder juntar malhas. */
function plain(geo: BufferGeometry, matrix: Matrix4): BufferGeometry {
  const g = geo.clone();
  const n = g.getAttribute('position').count;
  const float = (name: string, size: number) => {
    const a = g.getAttribute(name), out = new Float32Array(n * size);
    if (a) for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) out[i * size + k] = a.getComponent(i, k);
    return new BufferAttribute(out, size);
  };
  const pos = float('position', 3), normal = float('normal', 3), uv = float('uv', 2), ao = g.getAttribute('_ao') ? float('_ao', 1) : null;
  for (const k of Object.keys(g.attributes)) if (k !== 'skinIndex' && k !== 'skinWeight') g.deleteAttribute(k);
  g.setAttribute('position', pos.applyMatrix4(matrix));
  g.setAttribute('normal', normal.applyNormalMatrix(new Matrix3().getNormalMatrix(matrix)));
  g.setAttribute('uv', uv);
  if (ao) g.setAttribute('aAO', ao);
  if (!g.index) g.setIndex([...Array(n).keys()]);
  return g;
}
function bake(node: Object3D): BufferGeometry {
  node.updateMatrixWorld(true);
  const list: BufferGeometry[] = [];
  node.traverse((o) => { if ((o as Mesh).isMesh) list.push(plain((o as Mesh).geometry, o.matrixWorld)); });
  return list.length === 1 ? list[0]! : mergeGeometries(list)!;
}
/** Normais médias por posição: o contorno por casco invertido não abre frestas nas quinas. */
export function smoothNormals(g: BufferGeometry): BufferGeometry {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), sums = new Map<string, Vector3>();
  const key = (i: number) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), s = sums.get(k) ?? new Vector3(); s.x += n.getX(i); s.y += n.getY(i); s.z += n.getZ(i); sums.set(k, s); }
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const s = sums.get(key(i))!.clone().normalize(); s.toArray(out, i * 3); }
  g.setAttribute('aSmooth', new BufferAttribute(out, 3));
  return g;
}

export interface Rig {
  root: Group; mesh: SkinnedMesh; outline: SkinnedMesh; bones: Record<string, Bone>; mat: CharacterMaterial;
  /** Só nos modelos novos: malha inteira ou leve, e quais peças aparecem. */
  shape?: (light: boolean, pieces: string[]) => void;
}
const cache = new Map<string, { geo: BufferGeometry; inverses: Matrix4[]; names: string[] }>();

/**
 * Monta um personagem em duas malhas (corpo e contorno). Chapéu, capa e elmo são rígidos:
 * entram na mesma malha com peso 1 no osso em que estão presos.
 */
export function makeRig(model: Model, palette: Palette = {}, hide: RegExp = /$^/): Rig {
  if (isSculpted(model)) return makeSculpted(model, palette);
  const tpl = templates.get(model)!;
  const key = `${model}|${JSON.stringify(palette)}|${hide.source}`;
  const src = tpl.root.clone(true);
  src.updateMatrixWorld(true);
  const bones: Bone[] = [], byName: Record<string, Bone> = {};
  src.traverse((o) => { if ((o as Bone).isBone) { bones.push(o as Bone); byName[o.name] = o as Bone; } });
  let built = cache.get(key);
  if (!built) {
    const parts: BufferGeometry[] = [];
    let names: string[] = [], inverses: Matrix4[] = [];
    tpl.root.updateMatrixWorld(true);
    tpl.root.traverse((o) => { const s = o as SkinnedMesh; if (s.isSkinnedMesh && !names.length) { names = s.skeleton.bones.map((b) => b.name); inverses = s.skeleton.boneInverses.map((m) => m.clone()); } });
    tpl.root.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh || hide.test(m.name)) return;
      const skinned = (m as SkinnedMesh).isSkinnedMesh;
      const g = plain(m.geometry, skinned ? new Matrix4() : m.matrixWorld);
      const n = g.getAttribute('position').count, cape = /Cape/.test(m.name);
      if (cape) slimCape(g);
      g.setAttribute('aCape', new BufferAttribute(new Float32Array(n).fill(cape ? 1 : 0), 1));
      const idx = new Uint16Array(n * 4), wgt = new Float32Array(n * 4);
      if (skinned) {
        const a = g.getAttribute('skinIndex'), b = g.getAttribute('skinWeight');
        const own = (m as SkinnedMesh).skeleton.bones.map((x) => names.indexOf(x.name));
        for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { idx[i * 4 + k] = own[a.getComponent(i, k)] ?? 0; wgt[i * 4 + k] = b.getComponent(i, k); }
      } else {
        let bone: Object3D | null = m.parent;
        while (bone && !(bone as Bone).isBone) bone = bone.parent;
        const at = Math.max(0, names.indexOf(bone?.name ?? ''));
        for (let i = 0; i < n; i++) { idx[i * 4] = at; wgt[i * 4] = 1; }
      }
      g.setAttribute('skinIndex', new Uint16BufferAttribute(idx, 4));
      g.setAttribute('skinWeight', new BufferAttribute(wgt, 4));
      g.setAttribute('aGlow', new BufferAttribute(new Float32Array(n).fill(/Eyes/.test(m.name) ? 1 : 0), 1));
      parts.push(g);
    });
    const geo = smoothNormals(mergeGeometries(parts)!);
    paint(geo, tpl.map, palette);
    built = { geo, inverses, names };
    cache.set(key, built);
  }
  const doomed: Object3D[] = [];
  src.traverse((o) => { if ((o as Mesh).isMesh) doomed.push(o); });
  doomed.forEach((o) => o.removeFromParent());
  const skeleton = new Skeleton(built.names.map((n) => byName[n]!), built.inverses);
  const mat = characterMaterial(tpl.map);
  const mesh = new SkinnedMesh(built.geo, mat), outline = new SkinnedMesh(built.geo, outlineMaterial);
  const identity = new Matrix4();
  for (const m of [mesh, outline]) { m.bind(skeleton, identity); m.frustumCulled = false; }
  mesh.castShadow = true; mesh.receiveShadow = true;
  const root = new Group();
  root.add(src);
  src.add(mesh, outline);
  return { root, mesh, outline, bones: byName, mat };
}

/** A capa original é um balão mais largo que o corpo: estreita para baixo e cola nas costas. */
function slimCape(g: BufferGeometry) {
  const p = g.getAttribute('position');
  let lo = Infinity, hi = -Infinity, front = -Infinity;
  for (let i = 0; i < p.count; i++) { lo = Math.min(lo, p.getY(i)); hi = Math.max(hi, p.getY(i)); front = Math.max(front, p.getZ(i)); }
  for (let i = 0; i < p.count; i++) { const t = (p.getY(i) - lo) / (hi - lo); p.setXYZ(i, p.getX(i) * (0.62 + 0.2 * t), p.getY(i), front + (p.getZ(i) - front) * 0.72); }
}

/** Troca de cor por célula da paleta: o atlas da KayKit é uma grade de 8 colunas com os mesmos lugares para pele, cabelo e tecido. */
const CELLS: Record<keyof Palette, { x: number[]; y: number[]; base: string }> = {
  skin: { x: [0], y: [0, 1], base: '#f5bc94' }, hair: { x: [1], y: [0, 1], base: '#8c6a58' }, cloth: { x: [0, 1], y: [2, 3], base: '#4f6a70' },
};
function paint(geo: BufferGeometry, map: Texture, palette: Palette) {
  const uv = geo.getAttribute('uv'), cape = geo.getAttribute('aCape'), n = uv.count, colors = new Float32Array(n * 3).fill(1);
  const pixels = readPixels(map);
  const c = new Color();
  for (const [part, hex] of Object.entries(palette) as [keyof Palette, string][]) {
    const cell = CELLS[part], target = new Color(hex);
    const hit: number[] = [];
    let lum = 0;
    for (let i = 0; i < n; i++) {
      const cx = Math.floor(uv.getX(i) * 8), cy = Math.floor(uv.getY(i) * 8);
      if (cape.getX(i) ? part !== 'cloth' : !cell.x.includes(cx) || !cell.y.includes(cy)) continue;
      hit.push(i); lum += luma(sample(pixels, uv.getX(i), uv.getY(i), c));
    }
    lum /= Math.max(1, hit.length);
    for (const i of hit) {
      // Mantém o degradê original e troca só a cor.
      const o = sample(pixels, uv.getX(i), uv.getY(i), c), k = Math.pow(luma(o) / lum, 0.8);
      colors[i * 3] = (target.r * k) / Math.max(0.004, o.r); colors[i * 3 + 1] = (target.g * k) / Math.max(0.004, o.g); colors[i * 3 + 2] = (target.b * k) / Math.max(0.004, o.b);
    }
  }
  geo.setAttribute('color', new BufferAttribute(colors, 3));
}
const luma = (c: Color) => c.r * 0.3 + c.g * 0.6 + c.b * 0.1 + 0.001;
const pixelCache = new Map<Texture, ImageData>();
function readPixels(map: Texture): ImageData {
  let d = pixelCache.get(map);
  if (d) return d;
  const img = map.image as HTMLImageElement, cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height;
  const cx = cv.getContext('2d', { willReadFrequently: true })!;
  cx.drawImage(img, 0, 0);
  d = cx.getImageData(0, 0, cv.width, cv.height);
  pixelCache.set(map, d);
  return d;
}
function sample(d: ImageData, u: number, v: number, out: Color): Color {
  const x = Math.min(d.width - 1, Math.floor(u * d.width)), y = Math.min(d.height - 1, Math.floor(v * d.height)), o = (y * d.width + x) * 4;
  return out.setRGB(d.data[o]! / 255, d.data[o + 1]! / 255, d.data[o + 2]! / 255, SRGBColorSpace);
}

// --- Modelos novos ---
interface Sculpt { root: Object3D; map: Texture; names: string[]; inverses: Matrix4[]; base: BufferGeometry; index: Record<string, BufferAttribute>; skeleton: Skeletal; clips: Map<string, AnimationClip> }
const sculpted = new Map<Sculpted, Sculpt>();
let source: Skeletal;

function sculpt(scene: Group): Sculpt {
  const meshes: SkinnedMesh[] = [];
  scene.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) meshes.push(o as SkinnedMesh); });
  const first = meshes.find((m) => m.name === 'corpo')!, base = first.geometry, map = crisp((first.material as unknown as MeshStandardMaterial).map!);
  map.anisotropy = 4;
  const names = first.skeleton.bones.map((b) => b.name), inverses = first.skeleton.boneInverses.map((m) => m.clone());
  const index = Object.fromEntries(meshes.map((m) => [m.name, m.geometry.index as BufferAttribute]));
  meshes.forEach((m) => m.removeFromParent());
  base.setAttribute('aSmooth', base.getAttribute('_traco')); base.deleteAttribute('_traco');
  const root = new Group(); root.add(...scene.children);
  return { root, map, names, inverses, base, index, skeleton: readSkeleton(root, names), clips: new Map() };
}
/** Junta as listas de triângulos; os vértices são os mesmos. */
function joinIndex(...list: (BufferAttribute | undefined)[]) {
  const all = list.filter((x) => !!x), out = new Uint16Array(all.reduce((n, a) => n + a.count, 0));
  let k = 0;
  for (const a of all) { out.set(a.array as Uint16Array, k); k += a.count; }
  return new BufferAttribute(out, 1);
}
function variant(model: Sculpted, light: boolean, pieces: string[]): BufferAttribute {
  const s = sculpted.get(model)!, key = `=${light}|${pieces}`, end = light ? '_leve' : '';
  return (s.index[key] ??= joinIndex(...['corpo', ...pieces].map((p) => s.index[p + end])));
}
function makeSculpted(model: Sculpted, palette: Palette): Rig {
  const s = sculpted.get(model)!, src = s.root.clone(true), byName: Record<string, Bone> = {};
  src.traverse((o) => { byName[o.name] = o as Bone; });
  const key = `${model}|${JSON.stringify(palette)}`;
  let built = cache.get(key);
  if (!built) {
    const geo = s.base.clone(), zone = geo.getAttribute('_mascara'), n = zone.count, colors = new Uint8Array(n * 3).fill(255), c = new Color();
    ([palette.skin, palette.hair, palette.cloth]).forEach((hex, k) => {
      if (!hex) return;
      c.set(hex);
      for (let i = 0; i < n; i++) if (zone.getComponent(i, k) > 0.5) { colors[i * 3] = c.r * 255; colors[i * 3 + 1] = c.g * 255; colors[i * 3 + 2] = c.b * 255; }
    });
    geo.setAttribute('color', new BufferAttribute(colors, 3, true));
    geo.setAttribute('aGlow', new BufferAttribute(new Uint8Array(n), 1, true));
    geo.deleteAttribute('_mascara');
    built = { geo, inverses: s.inverses, names: s.names };
    cache.set(key, built);
  }
  const skeleton = new Skeleton(s.names.map((n) => byName[n]!), s.inverses), mat = sculptedMaterial(s.map);
  const share = () => { const g = new BufferGeometry(); for (const [k, a] of Object.entries(built!.geo.attributes)) g.setAttribute(k, a); return g; };
  const geo = share(), mesh = new SkinnedMesh(geo, mat), outline = new SkinnedMesh(geo, inkMaterial);
  for (const m of [mesh, outline]) { m.bind(skeleton, new Matrix4()); m.frustumCulled = false; }
  mesh.castShadow = true; mesh.receiveShadow = true;
  const root = new Group(), shape = (light: boolean, pieces: string[]) => { geo.setIndex(variant(model, light, pieces)); };
  shape(false, []);
  root.add(src); src.add(mesh, outline);
  return { root, mesh, outline, bones: byName, mat, shape };
}
/** A máscara solta, na pose da cabeça em repouso, para cair no chão. */
export function looseMask(model: Sculpted): { geo: BufferGeometry; map: Texture; head: Matrix4 } | null {
  const s = sculpted.get(model)!;
  if (!s.index.mascara) return null;
  const geo = new BufferGeometry(), n = s.base.getAttribute('position').count;
  for (const k of ['position', 'normal', 'uv', 'aSmooth']) geo.setAttribute(k, s.base.getAttribute(k));
  geo.setAttribute('color', new BufferAttribute(new Uint8Array(n * 3).fill(255), 3, true));
  geo.setAttribute('aGlow', new BufferAttribute(new Uint8Array(n), 1, true));
  geo.setIndex(s.index.mascara);
  return { geo, map: s.map, head: s.inverses[s.names.indexOf('head')]! };
}
/** Andando, Cravo leva o machado nas duas mãos e o herói mantém a espada firme ao lado do corpo. */
function carryFor(model: Model, name: string): Carry | undefined {
  // O besteiro anda e espera com a besta no ombro.
  if (model === 'besteiro') { const clip = /^(Idle|Walking|Running)/.test(name) && clips.get('2H_Ranged_Aiming'); return clip ? { clip, l: 1, r: 1 } : undefined; }
  if (!/^(Walking|Running)/.test(name)) return undefined;
  // Marreta e lança também vão nas duas mãos.
  const boss = model === 'cravo' || model === 'portaosso' || model === 'lanceiro', clip = clips.get(boss ? '2H_Melee_Idle' : 'Idle');
  return clip && { clip, l: boss ? 0.92 : 0, r: boss ? 0.92 : 0.6 };
}
export const SWORD_GUARD = 'Guarda';
/** Clipe para o corpo do modelo: o original na KayKit, adaptado uma vez nos novos. */
export function clipFor(model: Model, name: string, load?: Load): AnimationClip | undefined {
  // Sem escudo, o herói apara com a espada nas duas mãos: a base de duas mãos com pegada curta.
  const swordGuard = name === SWORD_GUARD, clip = clips.get(swordGuard ? '2H_Melee_Idle' : name);
  if (!clip || !isSculpted(model)) return clip;
  const s = sculpted.get(model)!;
  // Só os clipes fora do golpe mudam com a carga; os outros servem a todas as armas.
  const own = load && (load === 'besta' ? /^(Idle|Walking|Running|2H_Ranged)/ : /^(Idle|Walking|Running|Interact|Use_Item)/).test(name) ? load : undefined, key = own ? `${name}|${own}` : name;
  let made = s.clips.get(key);
  if (!made) s.clips.set(key, (made = retarget(clip, source, s.skeleton, carryFor(model, name), swordGuard ? -0.095 : undefined, own)));
  return made;
}

/** Três tons do sombreamento de manhwa. */
export const toonRamp = (() => {
  const t = new DataTexture(new Uint8Array([70, 70, 165, 165, 165, 255, 255, 255]), 8, 1, RedFormat);
  t.minFilter = t.magFilter = NearestFilter; t.needsUpdate = true;
  return t;
})();
/** Faixas do acabamento de manhwa e transição do acabamento suave, para os modelos novos. */
const ramp = (values: number[], smooth: boolean) => {
  const t = new DataTexture(new Uint8Array(values), values.length, 1, RedFormat);
  t.minFilter = t.magFilter = smooth ? LinearFilter : NearestFilter; t.needsUpdate = true;
  return t;
};
export const inkRamp = ramp([88, 88, 88, 88, 88, 100, 178, 190, 190, 190, 250, 255, 255, 255, 255, 255], true);
export const softRamp = ramp([72, 76, 84, 96, 110, 124, 148, 172, 194, 212, 226, 238, 246, 252, 255, 255], true);
