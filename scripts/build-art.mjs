// Junta os modelos feitos em art/ (Blender) em versões enxutas para o jogo.
// Uso: python3 art/construir.py && npm run art
import { mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions';
import { mergeDocuments, prune, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const from = resolve(process.env.ARTE_SAIDA ?? '.cache/arte'), out = resolve('public/assets');
mkdirSync(out, { recursive: true });
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

async function texture(doc, size) {
  doc.createExtension(EXTTextureWebP).setRequired(true);
  for (const t of doc.getRoot().listTextures()) {
    // `exact` guarda a cor também onde o alfa é baixo: aqui o alfa não é transparência.
    t.setImage(await sharp(t.getImage()).resize(size, size).webp({ quality: 86, alphaQuality: 90, exact: true, effort: 6 }).toBuffer()).setMimeType('image/webp');
  }
}
function pack(prim) {
  const small = (name, Type, max) => { const a = prim.getAttribute(name); if (a) a.setArray(Type.from(a.getArray(), (v) => Math.round(v * max))).setNormalized(true); };
  small('NORMAL', Int16Array, 32767); small('_TRACO', Int16Array, 32767); small('_MASCARA', Uint8Array, 255); small('WEIGHTS_0', Uint8Array, 255); small('TEXCOORD_0', Uint16Array, 65535);
  const w = prim.getAttribute('WEIGHTS_0')?.getArray();
  // Os pesos arredondados precisam somar 1.
  if (w) for (let i = 0; i < w.length; i += 4) w[i] += 255 - (w[i] + w[i + 1] + w[i + 2] + w[i + 3]);
}
async function write(doc, name) {
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await doc.transform(unpartition());
  await io.write(join(out, name), doc);
  console.log(name, `${(statSync(join(out, name)).size / 1024).toFixed(0)} KB`);
}

// Teto de triângulos por personagem, da página 09A.
const LIMIT = { descartado: 16000, espadachim: 16000, cravo: 22000 };
for (const name of ['descartado', 'espadachim', 'cravo']) {
  const doc = await io.read(join(from, `${name}.glb`)), root = doc.getRoot(), mesh = root.listMeshes()[0], prim = mesh.listPrimitives()[0], node = root.listNodes().find((n) => n.getMesh());
  const pos = new Float32Array(prim.getAttribute('POSITION').getArray()), all = prim.getIndices().getArray(), tag = prim.getAttribute('_MASCARA');
  const zone = (i) => Math.round(tag.getElement(i, [])[3] * 2), groups = { corpo: [], franja: [], mascara: [] };
  for (let i = 0; i < all.length; i += 3) groups[['corpo', 'franja', 'mascara'][zone(all[i])]].push(all[i], all[i + 1], all[i + 2]);
  pack(prim);
  const add = (id, index) => {
    const p = prim.clone().setIndices(doc.createAccessor(id).setType('SCALAR').setArray(new Uint16Array(index)).setBuffer(root.listBuffers()[0]));
    node.getParentNode()?.addChild(doc.createNode(id));
    const n = doc.createNode(id).setMesh(doc.createMesh(id).addPrimitive(p)).setSkin(node.getSkin());
    root.listScenes()[0].addChild(n);
    console.log(' ', name, id, index.length / 3);
  };
  for (const [id, index] of Object.entries(groups)) {
    if (!index.length) continue;
    const limit = LIMIT[name] * (index.length / all.length) * 3;
    const main = index.length <= limit ? index : MeshoptSimplifier.simplify(new Uint32Array(index), pos, 3, Math.floor(limit / 3) * 3, 0.004)[0];
    add(id, main);
    // Versão leve para a qualidade baixa: menos triângulos sobre os mesmos vértices.
    const [low] = MeshoptSimplifier.simplify(new Uint32Array(index), pos, 3, Math.floor((index.length * 0.42) / 3) * 3, 0.02, ['Prune']);
    add(`${id}_leve`, low);
  }
  node.dispose(); mesh.dispose(); prim.dispose();
  await doc.transform(prune({ keepAttributes: true, keepExtras: true }));
  await texture(doc, 1024);
  await write(doc, `${name}.glb`);
}
{
  const doc = await io.read(join(from, 'arma_recruta.glb')), other = await io.read(join(from, 'arma_cravo.glb'));
  mergeDocuments(doc, other);
  const [scene, extra] = doc.getRoot().listScenes();
  extra.listChildren().forEach((n) => scene.addChild(n)); extra.dispose();
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) pack(p);
  await texture(doc, 512);
  await write(doc, 'armas.glb');
}
