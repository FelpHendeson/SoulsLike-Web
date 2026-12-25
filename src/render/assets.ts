import {
  type AnimationClip, Bone, BufferAttribute, type BufferGeometry, Color, DataTexture, Group, LinearFilter, Matrix3, Matrix4, Mesh, NearestFilter,
  RedFormat, SRGBColorSpace, Skeleton, SkinnedMesh, type Texture, TextureLoader, Uint16BufferAttribute, Vector3, type Object3D, type MeshStandardMaterial,
} from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { characterMaterial, outlineMaterial, type CharacterMaterial } from './materials';

declare global { interface Window { __ASSETS?: Record<string, string> } }

export type Model = 'knight' | 'barbarian' | 'mage' | 'rogue' | 'rogue_hooded' | 'skeleton_minion' | 'skeleton_rogue';
const MODELS: Model[] = ['knight', 'barbarian', 'mage', 'rogue', 'rogue_hooded', 'skeleton_minion', 'skeleton_rogue'];
export interface Palette { skin?: string; hair?: string; cloth?: string }

const templates = new Map<Model, { root: Group; map: Texture }>();
export const clips = new Map<string, AnimationClip>();
export const pieces = new Map<string, BufferGeometry>();
export let dungeonMap: Texture;
export const weapons = new Map<string, { geo: BufferGeometry; map: Texture }>();

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
// Na versão de um arquivo só, a página pode proibir fetch até de blob:. Carregar pela tag de imagem funciona nos dois casos.
loader.register((parser) => { parser.textureLoader = new TextureLoader(parser.options.manager); return { name: 'texturas-por-imagem' }; });
async function load(name: string): Promise<GLTF> {
  const embedded = window.__ASSETS?.[name];
  if (embedded) return loader.parseAsync(Uint8Array.from(atob(embedded), (c) => c.charCodeAt(0)).buffer, '');
  return loader.loadAsync(`${import.meta.env.BASE_URL}assets/${name}`);
}

export async function loadAssets(onProgress: (done: number, total: number) => void) {
  const files = [...MODELS.map((m) => `${m}.glb`), 'anims.glb', 'dungeon.glb', 'weapons.glb'];
  let done = 0;
  const [dungeon, arms, anims, ...models] = await Promise.all([...files.slice(-2), 'anims.glb', ...files.slice(0, MODELS.length)].map(async (f) => {
    const g = await load(f);
    onProgress(++done, files.length);
    return g;
  }));
  for (const c of anims!.animations) clips.set(c.name, c);
  models.forEach((g, i) => {
    let map: Texture | null = null;
    g!.scene.traverse((o) => { map ??= ((o as Mesh).material as MeshStandardMaterial | undefined)?.map ?? null; });
    templates.set(MODELS[i]!, { root: g!.scene, map: crisp(map!) });
  });
  for (const node of dungeon!.scene.children) pieces.set(node.name, bake(node));
  dungeonMap = crisp(firstMap(dungeon!.scene));
  for (const node of arms!.scene.children) weapons.set(node.name, { geo: smoothNormals(bake(node)), map: crisp(firstMap(node)) });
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
  const pos = float('position', 3), normal = float('normal', 3), uv = float('uv', 2);
  for (const k of Object.keys(g.attributes)) if (k !== 'skinIndex' && k !== 'skinWeight') g.deleteAttribute(k);
  g.setAttribute('position', pos.applyMatrix4(matrix));
  g.setAttribute('normal', normal.applyNormalMatrix(new Matrix3().getNormalMatrix(matrix)));
  g.setAttribute('uv', uv);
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

export interface Rig { root: Group; mesh: SkinnedMesh; outline: SkinnedMesh; bones: Record<string, Bone>; mat: CharacterMaterial }
const cache = new Map<string, { geo: BufferGeometry; inverses: Matrix4[]; names: string[] }>();

/**
 * Monta um personagem em duas malhas (corpo e contorno). Chapéu, capa e elmo são rígidos:
 * entram na mesma malha com peso 1 no osso em que estão presos.
 */
export function makeRig(model: Model, palette: Palette = {}, hide: RegExp = /$^/): Rig {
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

/** Três tons do sombreamento de manhwa. */
export const toonRamp = (() => {
  const t = new DataTexture(new Uint8Array([70, 70, 165, 165, 165, 255, 255, 255]), 8, 1, RedFormat);
  t.minFilter = t.magFilter = NearestFilter; t.needsUpdate = true;
  return t;
})();
