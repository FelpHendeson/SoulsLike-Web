// Baixa os três pacotes CC0 da KayKit em commits fixos e grava versões enxutas em public/assets.
// Uso: npm run assets  (só é preciso ao mudar a lista de peças; o resultado fica no repositório)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, copyFileSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, flatten, join as joinMeshes, mergeDocuments, prune, quantize, reorder, resample, textureCompress, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const PACKS = {
  adventurers: ['KayKit-Character-Pack-Adventures-1.0', '672074b73ba276876a19e8816ecdc5241817ab47', 'addons/kaykit_character_pack_adventures'],
  skeletons: ['KayKit-Character-Pack-Skeletons-1.0', '15b62b9bad122f72926c10fb14d622c73819fa54', 'addons/kaykit_character_pack_skeletons'],
  dungeon: ['KayKit-Dungeon-Remastered-1.0', 'b0ca9bd96a8072ab36a3a5464f00ed1e06a16d07', 'addons/kaykit_dungeon_remastered'],
};
const cache = resolve('.cache/kaykit');
const out = resolve('public/assets');
mkdirSync(cache, { recursive: true });
mkdirSync(join(out, 'licenses'), { recursive: true });

const root = {};
for (const [key, [repo, commit, sub]] of Object.entries(PACKS)) {
  const dir = join(cache, repo);
  if (!existsSync(dir)) execFileSync('git', ['clone', '--quiet', `https://github.com/KayKit-Game-Assets/${repo}`, dir], { stdio: 'inherit' });
  execFileSync('git', ['-C', dir, 'checkout', '--quiet', commit], { stdio: 'inherit' });
  copyFileSync(join(dir, 'LICENSE.txt'), join(out, 'licenses', `${repo}.txt`));
  root[key] = join(dir, sub);
}

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

async function write(doc, name) {
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const file = join(out, name);
  await io.write(file, doc);
  console.log(name, `${(statSync(file).size / 1024).toFixed(0)} KB`);
}

// Descartar uma animação não descarta os dados dela; esta limpeza remove o que ninguém mais usa.
function dropOrphans(doc) {
  for (const a of doc.getRoot().listAccessors()) {
    if (a.listParents().every((p) => p.propertyType === 'Root')) a.dispose();
  }
}
function disposeAnimation(a) {
  a.listChannels().forEach((c) => c.dispose());
  a.listSamplers().forEach((x) => x.dispose());
  a.dispose();
}

// --- Personagens: sem animações e sem as armas embutidas (as armas vêm de weapons.glb) ---
const CHARACTERS = {
  adventurers: ['Knight', 'Barbarian', 'Mage', 'Rogue', 'Rogue_Hooded'],
  skeletons: ['Skeleton_Minion', 'Skeleton_Rogue'],
};
for (const [pack, names] of Object.entries(CHARACTERS)) {
  for (const name of names) {
    const doc = await io.read(join(root[pack], 'Characters/gltf', `${name}.glb`));
    doc.getRoot().listAnimations().forEach(disposeAnimation);
    for (const node of doc.getRoot().listNodes()) {
      if (/^handslot/.test(node.getName())) node.listChildren().forEach((c) => c.dispose());
    }
    dropOrphans(doc);
    await doc.transform(prune(), dedup(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 88 }), reorder({ encoder: MeshoptEncoder }), unpartition());
    await write(doc, `${name.toLowerCase()}.glb`);
  }
}

// --- Animações compartilhadas: o esqueleto é o mesmo nos dois pacotes ---
const CLIPS = new Set(`Idle 2H_Melee_Idle Walking_A Walking_Backwards Walking_D_Skeletons Running_A Running_B Running_Strafe_Left Running_Strafe_Right
Dodge_Forward Dodge_Backward Dodge_Left Dodge_Right
1H_Melee_Attack_Slice_Diagonal 1H_Melee_Attack_Slice_Horizontal 1H_Melee_Attack_Chop 1H_Melee_Attack_Stab
2H_Melee_Attack_Slice 2H_Melee_Attack_Chop 2H_Melee_Attack_Spin 2H_Melee_Attack_Stab
Dualwield_Melee_Attack_Slice Dualwield_Melee_Attack_Chop Dualwield_Melee_Attack_Stab
Spellcast_Shoot Spellcast_Raise Spellcast_Long 2H_Ranged_Aiming 2H_Ranged_Shoot Throw
Blocking Block_Hit Block_Attack Hit_A Hit_B Lie_Down Lie_Idle Lie_StandUp Death_A Death_B Death_C_Skeletons
Use_Item Interact Sit_Floor_Down Sit_Floor_Idle Sit_Floor_StandUp Skeletons_Awaken_Floor Taunt Cheer
Unarmed_Melee_Attack_Punch_A`.split(/\s+/));
{
  const doc = await io.read(join(root.skeletons, 'Characters/gltf/Skeleton_Minion.glb'));
  const found = new Set();
  for (const a of doc.getRoot().listAnimations()) {
    if (!CLIPS.has(a.getName())) { disposeAnimation(a); continue; }
    found.add(a.getName());
    // O encaixe das mãos e os controladores de IK não deformam nada: fora.
    for (const c of a.listChannels()) {
      const n = c.getTargetNode()?.getName() ?? '';
      if (/IK|control|roll|heel|knee|elbow/i.test(n) || c.getTargetPath() === 'scale') { c.getSampler()?.dispose(); c.dispose(); }
    }
  }
  const missing = [...CLIPS].filter((c) => !found.has(c));
  if (missing.length) throw new Error(`Clipes ausentes: ${missing}`);
  doc.getRoot().listMeshes().forEach((m) => m.dispose());
  doc.getRoot().listSkins().forEach((s) => s.dispose());
  doc.getRoot().listMaterials().forEach((m) => m.dispose());
  doc.getRoot().listTextures().forEach((t) => t.dispose());
  dropOrphans(doc);
  await doc.transform(resample(), prune({ keepLeaves: true }));
  // Rotações em inteiros de 16 bits: metade do peso, sem diferença visível.
  for (const a of doc.getRoot().listAnimations()) for (const c of a.listChannels()) {
    if (c.getTargetPath() !== 'rotation') continue;
    const o = c.getSampler().getOutput();
    if (o.getArray() instanceof Float32Array) o.setArray(Int16Array.from(o.getArray(), (v) => Math.round(v * 32767))).setNormalized(true);
  }
  dropOrphans(doc);
  await doc.transform(dedup(), unpartition());
  await write(doc, 'anims.glb');
}

// --- Coleções: cada peça vira um nó de nível superior com o nome dela ---
async function collect(files, name, size) {
  const target = new Document();
  target.createBuffer();
  const scene = target.createScene('scene');
  for (const file of files) {
    const doc = await io.read(file);
    const piece = basename(file).replace(/(\.gltf)?\.(glb|gltf)$/, '');
    await doc.transform(flatten(), joinMeshes({ keepNamed: false }), prune());
    const wrapper = doc.createNode(piece);
    const src = doc.getRoot().listScenes()[0];
    for (const child of src.listChildren()) { child.setName(`${piece}_mesh`); wrapper.addChild(child); }
    src.addChild(wrapper);
    mergeDocuments(target, doc);
    for (const s of target.getRoot().listScenes()) {
      if (s === scene) continue;
      s.listChildren().forEach((n) => scene.addChild(n));
      s.dispose();
    }
  }
  target.getRoot().setDefaultScene(scene);
  await target.transform(unpartition(), dedup(), prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size], quality: 90 }), reorder({ encoder: MeshoptEncoder }), quantize(), unpartition());
  await write(target, name);
}

const DUNGEON = `wall wall_half wall_cracked wall_broken wall_gated wall_arched wall_pillar wall_archedwindow_gated wall_scaffold wall_shelves
floor_tile_large floor_tile_large_rocks floor_dirt_large floor_dirt_large_rocky floor_tile_big_grate floor_wood_large_dark
pillar pillar_decorated column barrel_large barrel_small barrel_small_stack box_large box_small box_stacked crates_stacked
chest chest_gold torch_mounted candle_lit candle_triple candle_melted rubble_half rubble_large barrier barrier_half
keg keyring_hanging banner_patternA_brown banner_thin_brown banner_brown table_long_broken table_medium table_long stool chair bed_floor
trunk_large_A coin_stack_small sword_shield_broken shelf_small_candles key`.split(/\s+/);
const dg = join(root.dungeon, 'Assets/gltf');
await collect(DUNGEON.map((n) => [`${n}.gltf.glb`, `${n}.glb`].map((f) => join(dg, f)).find(existsSync) ?? (() => { throw new Error(n); })()), 'dungeon.glb', 1024);

const adv = join(root.adventurers, 'Assets/gltf');
const skl = join(root.skeletons, 'Assets/gltf');
await collect([
  ...['sword_1handed', 'sword_2handed', 'axe_1handed', 'axe_2handed', 'shield_round', 'shield_square', 'dagger', 'staff', 'arrow'].map((n) => join(adv, `${n}.gltf`)),
  join(skl, 'Skeleton_Crossbow.gltf'),
], 'weapons.glb', 256);
