// Junta os modelos feitos em art/ (Blender) em versões enxutas para o jogo.
// Uso: python3 art/construir.py && npm run art
import { mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions';
import { mergeDocuments, prune, quantize, reorder, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const from = resolve(process.env.ARTE_SAIDA ?? '.cache/arte'), out = resolve('public/assets');
mkdirSync(out, { recursive: true });
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

async function texture(doc, size, small = null) {
  doc.createExtension(EXTTextureWebP).setRequired(true);
  for (const t of doc.getRoot().listTextures()) {
    // `exact` guarda a cor também onde o alfa é baixo: aqui o alfa não é transparência.
    t.setImage(await sharp(t.getImage()).resize(small?.test(t.getName()) ? size / 2 : size).webp({ quality: 86, alphaQuality: 90, exact: true, effort: 6 }).toBuffer()).setMimeType('image/webp');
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
const LIMIT = { descartado: 16000, guarda: 16000, espadachim: 16000, mago2: 16000, assassino2: 16000, guardiao2: 16000, lamina2: 16000, ceifador2: 16000, 
  // As peças miúdas do III não chegam ao corte pedido; a folga compensa, e o total fica em 16 mil.
  mago3: 15900, assassino3: 15500, guardiao3: 15500, lamina3: 15800, ceifador3: 15000,
  // Armaduras do Ossuário, com as peças do estágio I de todas as classes e os dois caminhos do Espadachim.
  cinzas: 15800, costelas: 15800, treino: 15800, cravo: 22000,
  // Inimigos comuns ficam em até 8 mil, porque vêm em grupo; morador aparece de perto e sozinho.
  esquecido: 8000, bento: 11000, zita: 11000, tome: 11000, colono: 8000, besteiro: 8000,
  // O Ossuário: comuns em até 8 mil, o Porta-Osso anda sozinho e a Sóror é chefe.
  ossario: 7000, lanceiro: 8000, acolita: 8000, portaosso: 11000, catraca: 16000,
  // Quem só aparece nos quadros do prólogo.
  marga: 11000, crianca: 9000, aurel: 13000, othon: 11000 };
// Grupos que o jogo liga e desliga; a ordem é a de art/acabamento.py. Abaixo, tudo o que pode aparecer junto.
const GROUPS = ['corpo', 'franja', 'mascara', 'cinto', 'faixa', 'bainha1', 'bainha2', 'aura', 'vento', 'mao', 'punho', 'capuz', 'lenco', 'bainhas', 'ombreira', 'runas', 'fusos', 'luvamao', 'luvapunho',
  'cano', 'nuca', 'cabelo', 'topete', 'colete', 'bracal', 'piro', 'crio', 'sombra', 'touca', 'veneno', 'filtro', 'bastiao', 'elmo', 'paladino', 'runico', 'colhedor',
  'solmorto', 'chapeu', 'inverno', 'penumbra', 'meiorosto', 'toxinas', 'muralha', 'juiz', 'semrosto', 'firmamento', 'fim', 'fundo'];
const TOGETHER = [
  ['mascara'], ['franja'], ['mao', 'cinto'], ['mao', 'faixa', 'bainha1'], ['mao', 'faixa', 'bainha2', 'aura'], ['mao', 'faixa', 'bainha2', 'vento'],
  ['mao', 'cinto', 'capuz'], ['punho', 'cinto', 'lenco', 'bainhas'], ['punho', 'cinto', 'ombreira'],
  // Estágio II das outras classes, um conjunto por caminho.
  ['mao', 'cabelo', 'topete', 'colete', 'cinto', 'cano', 'piro'], ['mao', 'cabelo', 'topete', 'crio'], ['punho', 'topete', 'colete', 'cinto', 'bainhas', 'sombra', 'touca'], ['punho', 'nuca', 'cabelo', 'topete', 'colete', 'cinto', 'bainhas', 'veneno', 'filtro'],
  ['punho', 'colete', 'bastiao', 'elmo'], ['punho', 'nuca', 'cabelo', 'topete', 'colete', 'bracal', 'paladino'], ['mao', 'cabelo', 'topete', 'runas', 'runico'], ['punho', 'luvapunho', 'nuca', 'cabelo', 'topete', 'colete', 'bracal', 'fusos', 'colhedor'],
  // Estágio III.
  ['mao', 'cabelo', 'solmorto', 'chapeu'], ['mao', 'cabelo', 'topete', 'inverno'], ['punho', 'cabelo', 'topete', 'bainhas', 'penumbra', 'meiorosto'], ['punho', 'nuca', 'cabelo', 'topete', 'colete', 'bainhas', 'toxinas'],
  ['punho', 'colete', 'muralha', 'elmo'], ['punho', 'colete', 'juiz', 'semrosto'], ['mao', 'cabelo', 'topete', 'runas', 'firmamento'], ['punho', 'luvapunho', 'colete', 'bracal', 'fusos', 'fim', 'fundo'],
  ['mao', 'cinto', 'runas'], ['mao', 'luvamao', 'cinto', 'fusos'], ['punho', 'luvapunho', 'cinto', 'fusos'],
].map((set) => ['corpo', ...set]);
// Sem argumento, refaz tudo; com nomes, só eles: npm run art -- cenario
const only = process.argv.slice(2), wanted = (n) => !only.length || only.includes(n);
for (const name of Object.keys(LIMIT).filter(wanted)) {
  const doc = await io.read(join(from, `${name}.glb`)), root = doc.getRoot(), mesh = root.listMeshes()[0], prim = mesh.listPrimitives()[0], node = root.listNodes().find((n) => n.getMesh());
  const pos = new Float32Array(prim.getAttribute('POSITION').getArray()), all = prim.getIndices().getArray(), tag = prim.getAttribute('_MASCARA');
  const zone = (i) => Math.round(tag.getElement(i, [])[3] * 255), groups = Object.fromEntries(GROUPS.map((g) => [g, []]));
  for (let i = 0; i < all.length; i += 3) groups[GROUPS[zone(all[i])]].push(all[i], all[i + 1], all[i + 2]);
  const most = Math.max(...TOGETHER.map((set) => set.reduce((n, g) => n + groups[g].length / 3, 0)));
  console.log(name, 'maior combinação', most, Object.entries(groups).filter(([, i]) => i.length).map(([g, i]) => `${g} ${i.length / 3}`).join(', '));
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
    const limit = (LIMIT[name] / most) * index.length;
    const main = index.length <= limit ? index : MeshoptSimplifier.simplify(new Uint32Array(index), pos, 3, Math.floor(limit / 3) * 3, 0.004)[0];
    add(id, main);
    // Versão leve para a qualidade baixa: menos triângulos sobre os mesmos vértices.
    const [low] = MeshoptSimplifier.simplify(new Uint32Array(index), pos, 3, Math.floor((index.length * 0.42) / 3) * 3, 0.02, /^bainha|^mao|^punho|^luva|^fusos/.test(id) ? [] : ['Prune']);
    add(`${id}_leve`, low);
  }
  node.dispose(); mesh.dispose(); prim.dispose();
  await doc.transform(prune({ keepAttributes: true, keepExtras: true }));
  await texture(doc, 1024);
  await write(doc, `${name}.glb`);
}
const ARMS = {
  armas: ['arma_recruta', 'arma_simples', 'arma_cravo', 'arma_cajado', 'arma_adaga', 'arma_machado', 'arma_escudo', 'arma_vidro', 'arma_foice', 'arma_guarda', 'arma_torre', 'arma_martelo', 'arma_besta', 'arma_badalo'],
  // As do Ossuário ficam em outro arquivo, fora do primeiro download.
  armas2: ['arma_osso', 'arma_lanca', 'arma_femur', 'arma_conta', 'arma_roda', 'arma_livro', 'arma_rosario', 'arma_costela', 'arma_boneco'],
};
for (const [set, [first, ...others]] of Object.entries(ARMS).filter(([n]) => wanted(n))) {
  const doc = await io.read(join(from, `${first}.glb`));
  for (const f of others.map((n) => `${n}.glb`)) { const next = await io.read(join(from, f)); next.getRoot().listTextures().forEach((t) => t.setName(f)); mergeDocuments(doc, next); }
  const [scene, ...extra] = doc.getRoot().listScenes();
  for (const x of extra) { x.listChildren().forEach((n) => scene.addChild(n)); x.dispose(); }
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) pack(p);
  // Estas armas ocupam pouco da tela: metade do tamanho basta.
  await texture(doc, 512, /cajado|adaga|machado|vidro|foice|guarda|martelo|besta|badalo|osso|lanca|livro|rosario|costela/);
  await write(doc, `${set}.glb`);
}
// Crânios, fichas e velas do Ossuário: um arquivo com as peças lado a lado.
if (wanted('ossos')) {
  const doc = await io.read(join(from, 'ossos.glb'));
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { for (const k of ['_TRACO', '_MASCARA', 'JOINTS_0', 'WEIGHTS_0']) p.setAttribute(k, null); pack(p); }
  await doc.transform(prune({ keepAttributes: true }), quantize({ pattern: /^POSITION$/, quantizePosition: 16 }));
  await texture(doc, 1024);
  await write(doc, 'ossos.glb');
}
for (const set of ['cenario', 'patamar'].filter(wanted)) {
  const doc = await io.read(join(from, `${set}.glb`));
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const a = p.getAttribute('_AO'); a.setArray(Uint8Array.from(a.getArray(), (v) => Math.round(v * 255))).setNormalized(true); }
  await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(POSITION|NORMAL|TEXCOORD_0)$/, quantizeTexcoord: 14 }));
  await texture(doc, 2048);
  await write(doc, `${set}.glb`);
}
