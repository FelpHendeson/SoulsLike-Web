import { AnimationAction, AnimationMixer, Color, Group, LoopOnce, LoopRepeat, Mesh, type Object3D, Quaternion, Vector3 } from 'three';
import { bareHead, dress, type Worn } from '../data/wardrobe';
import { CLOTHS, HAIRS, SKINS } from '../data/look';
import { hasOldBodies, oldLook, clipFor, isLoaded, isSculpted, SWORD_GUARD, makeRig, type Model, type Palette, type Rig, weapons } from './assets';
import { characterMaterial, type CharacterMaterial, inkMaterial, outlineMaterial, sculptedMaterial } from './materials';
import type { Save } from '../sim/save';
import { Life } from './life';
import { Trail } from './trail';
import { type Load, STRIDE } from './retarget';
import { settings } from '../platform/settings';
import { makeScythe } from './procedural';

/** Momento do impacto em cada clipe, como fração da duração. Medido pela velocidade da mão. */
export const IMPACT: Record<string, [number, number]> = {
  '1H_Melee_Attack_Slice_Diagonal': [0.35, 0.46], '1H_Melee_Attack_Slice_Horizontal': [0.2, 0.33], '1H_Melee_Attack_Chop': [0.49, 0.57], '1H_Melee_Attack_Stab': [0.2, 0.28],
  '2H_Melee_Attack_Slice': [0.3, 0.41], '2H_Melee_Attack_Chop': [0.41, 0.54], '2H_Melee_Attack_Spin': [0.25, 0.54], '2H_Melee_Attack_Stab': [0.19, 0.28],
  Dualwield_Melee_Attack_Slice: [0.45, 0.69], Dualwield_Melee_Attack_Chop: [0.33, 0.47], Dualwield_Melee_Attack_Stab: [0.2, 0.28],
  Spellcast_Shoot: [0.2, 0.34], Spellcast_Raise: [0.14, 0.3], Spellcast_Long: [0.54, 0.62], '2H_Ranged_Shoot': [0.08, 0.2], Throw: [0.48, 0.57],
  Block_Attack: [0.36, 0.46], Unarmed_Melee_Attack_Punch_A: [0.24, 0.34], Dodge_Forward: [0.05, 0.3], Cheer: [0.3, 0.5], Use_Item: [0.4, 0.55], Blocking: [0.1, 0.9],
};

/** Fio de cada arma nova, da base à ponta, no espaço da mão, e a cor do rastro. Cajado e escudo não cortam. */
const EDGE: Record<string, [number, number, number, number, string]> = {
  arma_cravo: [0.1, 0.62, 0.36, 0.98, '#ff7a2f'], arma_simples: [0, 0.3, 0, 1.06, '#FFC24A'], arma_recruta: [0, 0.3, 0, 1.06, '#FFC24A'],
  arma_adaga: [0, 0.1, -0.05, 0.4, '#B06BFF'], arma_machado: [0.05, 0.42, 0.2, 0.6, '#FF9A4A'],
  arma_vidro: [0, 0.3, 0, 1.06, '#7FE0FF'], arma_foice: [0.12, 1.0, 0.7, 0.66, '#D66BFF'], arma_guarda: [0, 0.3, 0, 0.9, '#B9C8E6'],
  arma_badalo: [0, 0.5, 0, 1.4, '#ffd27a'],
  arma_osso: [0, 0.2, 0, 0.9, '#9dffc0'], arma_lanca: [0, 0.7, 0, 1.3, '#9dffc0'], arma_femur: [0, 0.6, 0, 1.05, '#ffcf9a'], arma_conta: [0, 0.7, 0, 1.15, '#9dffc0'], arma_costela: [0.12, 1.0, 0.7, 0.66, '#D66BFF'],
};
/** Armas de um gume só, modeladas com ele em -X. Nos golpes a mão avança para +X, então elas entram viradas. */
const ONE_EDGE = /^arma_(cravo|machado|foice|costela)$/;

export class Character {
  readonly root = new Group();
  readonly rig: Rig;
  private mixer: AnimationMixer;
  private actions = new Map<string, AnimationAction>();
  private current: AnimationAction | null = null;
  private currentName = '';
  readonly held: { name: string; mesh: Mesh; mat: CharacterMaterial }[] = [];
  readonly materials: CharacterMaterial[];
  flash = 0; private lastFlash = 0;

  /** Quanto a passada é maior que a do pacote original: a velocidade do clipe divide por isso. */
  readonly stride: number;
  /** Só nos modelos novos: respiração, olhar, pano e sobra de movimento. */
  readonly life: Life | null = null;
  /** Rastro da arma nos golpes, e o quanto a brasa ou as runas estão acesas. */
  private trails: Partial<Record<'l' | 'r', Trail>> = {};
  /** Mão esquerda fechada, para adaga, escudo e cabo de duas mãos. */
  private fist = false;
  private burn = 0; private pulse = 0;
  /** Calor de base: 1 é o normal; a fase 2 de Cravo passa disso. */
  heat = 1;
  private shield = false;
  private light = false; private masked = true;

  constructor(readonly model: Model, readonly scale = 1, palette: Palette = {}, hide?: RegExp, slim = true, readonly pieces: string[] = []) {
    this.rig = makeRig(model, palette, hide);
    this.root.add(this.rig.root);
    this.rig.root.scale.setScalar(scale);
    this.materials = [this.rig.mat];
    this.mixer = new AnimationMixer(this.rig.root);
    // Os modelos novos já nascem adultos; só os da KayKit passam pelo ajuste.
    this.stride = isSculpted(model) ? STRIDE / 1.28 : 1;
    if (slim && !isSculpted(model)) this.proportion();
    // Cravo luta no escuro: roupa e machado ganham luz própria para a silhueta não sumir na arena.
    if (model === 'cravo') this.rig.mat.u.tint.value.setScalar(1.12);
    if (isSculpted(model)) this.life = new Life(this.root, this.rig.root, this.rig.bones, idlePose(model), scale, model === 'cravo');
    this.reshape();
    this.play('Idle', 0);
  }
  /** Cabeça menor e pernas mais longas, para sair do infantil. As animações não mexem em escala. */
  private proportion() {
    const b = this.rig.bones;
    b.head?.scale.setScalar(0.64);
    for (const s of ['l', 'r']) { b[`upperleg${s}`]?.scale.set(0.94, 1.32, 0.94); b[`lowerleg${s}`]?.scale.set(1, 1.24, 1); b[`foot${s}`]?.scale.set(0.95, 0.62, 0.95); }
    b.chest?.scale.set(1.04, 1.04, 1.04);
    // O quadril sobe pelo tanto que as pernas cresceram.
    this.rig.root.children[0]!.position.y = 0.2;
  }
  /** Vulto: o corpo quase preto, só com o recorte de luz. */
  shade() { this.rig.mat.u.tint.value.set('#0d0a14'); }
  /** Malha leve para a qualidade baixa, e a máscara de quem tem. */
  detail(light: boolean, masked = this.masked) { if (light === this.light && masked === this.masked) return; this.light = light; this.masked = masked; this.reshape(); }
  private reshape() { this.rig.shape?.(this.light, this.model === 'cravo' ? [this.masked ? 'mascara' : 'franja'] : [...this.pieces, this.fist ? 'punho' : 'mao', ...(this.pieces.includes('fusos') ? [this.fist ? 'luvapunho' : 'luvamao'] : [])]); }
  hold(side: 'l' | 'r', name: string | null, scale = 1, tint?: string): Mesh | null {
    const slot: Object3D = this.rig.bones[`handslot${side}`]!;
    for (const c of slot.children.slice()) slot.remove(c);
    if (side === 'l') this.shield = !!name && /shield|escudo|torre/.test(name);
    this.trails[side]?.dispose(); delete this.trails[side];
    if (!name) return null;
    const made = name === 'foice' ? makeScythe() : null, w = made ? null : weapons.get(name)!;
    const geo = made ? made.geo : w!.geo;
    if (!geo.getAttribute('aGlow')) fillWeapon(geo);
    const art = !!w?.art, mat = art ? sculptedMaterial(w!.map) : characterMaterial(made ? made.map : w!.map);
    if (isSculpted(this.model) && !art) scale *= 0.82;
    if (tint) mat.u.tint.value.set(tint); else if (this.model === 'cravo') mat.u.tint.value.setScalar(1.15);
    const mesh = new Mesh(geo, mat), line = new Mesh(geo, art ? inkMaterial : outlineMaterial);
    mesh.castShadow = true;
    mesh.add(line);
    mesh.scale.setScalar(scale);
    if (ONE_EDGE.test(name)) mesh.rotation.y = Math.PI;
    // As duas bestas foram feitas apontando para +Z, e a mão que mira aponta para +X.
    if (/crossbow|besta/i.test(name)) mesh.rotation.y = Math.PI / 2;
    if (/shield/.test(name)) mesh.position.set(0, 0.02, 0.16);
    slot.add(mesh);
    this.held.push({ name, mesh, mat }); this.materials.push(mat);
    const edge = art ? EDGE[name] : undefined;
    if (edge) this.trails[side] = new Trail(slot, new Vector3(edge[0], edge[1], 0), new Vector3(edge[2], edge[3], 0), edge[4]);
    return mesh;
  }
  /** Mão esquerda fechada ou solta, e a pose de braço que a arma pede. */
  load?: Load;
  carry(fist: boolean, load?: Load) {
    if (fist !== this.fist) { this.fist = fist; this.reshape(); }
    if (load === this.load) return;
    this.load = load; this.mixer.stopAllAction(); this.actions.clear(); this.current = null; this.currentName = '';
    this.play('Idle', 0);
  }
  private action(name: string): AnimationAction {
    if (name === 'Blocking' && !this.shield && this.model !== 'cravo' && isSculpted(this.model)) name = this.load === 'foice' ? '2H_Melee_Idle' : SWORD_GUARD;
    let a = this.actions.get(name);
    if (!a) {
      const clip = clipFor(this.model, name, this.load);
      if (!clip) throw new Error(`Animação ausente: ${name}`);
      a = this.mixer.clipAction(clip);
      this.actions.set(name, a);
    }
    return a;
  }
  /** Troca de clipe com transição curta. */
  play(name: string, fade = 0.15, speed = 1, loop = true, restart = false) {
    // Corpo adulto troca de gesto mais devagar; os golpes entram com o tempo que a regra pede.
    if (this.life && loop) fade *= 1.6;
    // A foice vai em uma mão só fora da luta; no golpe e na guarda, a esquerda fecha na haste.
    if (this.load === 'foice') { const fist = !/^(Idle|Walking|Running|Interact|Use_Item|Sit)/.test(name); if (fist !== this.fist) { this.fist = fist; this.reshape(); } }
    const a = this.action(name);
    a.timeScale = speed;
    if (this.currentName === name && !restart) return;
    a.reset().setLoop(loop ? LoopRepeat : LoopOnce, Infinity);
    a.clampWhenFinished = !loop;
    a.enabled = true;
    a.play();
    if (this.current && this.current !== a) { if (fade > 0) { this.current.fadeOut(fade); a.fadeIn(fade); } else this.current.stop(); }
    this.current = a; this.currentName = name;
  }
  /** A regra manda no tempo: o clipe é posicionado pela fase do golpe. */
  pose(name: string, fraction: number, key = name, fade = 0.07, strain = 0) {
    if (this.life) this.life.strain = strain;
    if (this.poseKey !== key || this.currentName !== name) { this.play(name, fade, 0, false, true); this.poseKey = key; if (/^(Dodge|Hit)/.test(name)) this.life?.punch(name[0] === 'D' ? 0.055 : -0.075); if (/^Death/.test(name)) this.life?.punch(-0.05); }
    this.current!.time = Math.min(0.999, Math.max(0, fraction)) * this.current!.getClip().duration;
  }
  private poseKey = '';
  clearPose() { this.poseKey = ''; if (this.life) { this.life.strain = 0; this.life.dead = false; } }
  attack(name: string, t: number, windup: number, active: number, recovery: number, key: string) {
    const [a, b] = IMPACT[name] ?? [0.35, 0.5];
    // Antecipação: chega depressa à pose armada, segura e solta.
    const k = Math.min(1, t / windup), wind = k < 0.55 ? (k / 0.55) ** 0.7 * 0.8 : 0.8 + ((k - 0.55) / 0.45) ** 3 * 0.2;
    const f = t < windup ? a * wind : t < windup + active ? a + (b - a) * ((t - windup) / active) : b + (0.97 - b) * (1 - (1 - Math.min(1, (t - windup - active) / recovery)) ** 1.6);
    let strain = 0;
    if (this.life) {
      const old = this.life.strain; strain = t < windup ? -Math.min(1, k * 1.8) : t < windup + active ? 1 : Math.max(0, 1 - (t - windup - active) / (recovery * 0.6));
      if (old <= 0 && strain > 0.9) this.life.punch(0.07);
    }
    this.pose(name, f, key, 0.07, strain);
  }
  update(dt: number) {
    this.life?.restore();
    this.mixer.update(dt);
    // Em pé, a lâmina da foice fica para trás e para fora; ao armar o golpe, a haste gira na mão.
    if (this.load === 'foice') { const m = this.held[0]?.mesh; if (m) m.rotation.y += ((this.fist ? Math.PI : 0) - m.rotation.y) * (1 - Math.exp(-dt * 14)); }
    if (this.life) { this.life.dead = /^Death/.test(this.currentName); if (this.flash === 1 && this.lastFlash < 1) this.life.punch(-0.05); this.life.update(dt, /^(Running|Walking)/.test(this.currentName)); }
    if (this.life) {
      for (const t of Object.values(this.trails)) { if (!t.mesh.parent) this.root.parent?.add(t.mesh); t.update(dt, this.life.strain > 0.55); }
      // A brasa respira parada, acende ao armar o golpe e apaga na morte.
      this.pulse += dt; const want = this.life.dead ? 0.25 : this.heat * (0.95 + 0.13 * Math.sin(this.pulse * 2.6) + 0.6 * Math.abs(this.life.strain));
      this.burn += (want - this.burn) * (this.burn ? 1 - Math.exp(-dt * 10) : 1);
      for (const m of this.materials) m.u.heat.value = this.burn;
    }
    this.lastFlash = this.flash;
    this.flash = Math.max(0, this.flash - dt / 0.09);
    for (const m of this.materials) m.u.flash.value = this.flash > 0.35 ? (this.life ? 0.55 : 0.85) : this.flash * 0.8;
  }
  /** Cor do que brilha: brasa, runas, emblema e rastro. */
  setGlow(color: string) { for (const m of this.materials) m.u.glow.value.set(color); for (const t of Object.values(this.trails)) t.color.value.set(color); }
  get heated() { return this.burn; }
  setRim(color: string | Color, power: number) { for (const m of this.materials) { m.u.rim.value.set(color); m.u.rimPower.value = power; } }
  set fade(v: number) { for (const m of this.materials) m.u.fade.value = v; this.rig.outline.visible = v <= 0; for (const h of this.held) h.mesh.children[0]!.visible = v <= 0; }
  bone(name: string) { return this.rig.bones[name]!; }
  dispose() { this.mixer.stopAllAction(); Object.values(this.trails).forEach((t) => t.dispose()); this.materials.forEach((m) => m.dispose()); this.root.removeFromParent(); }
}
/** Rotação dos ossos do tronco no primeiro quadro parado: a referência do exagero. */
const idles = new Map<Model, Record<string, Quaternion>>();
function idlePose(model: Model): Record<string, Quaternion> {
  let p = idles.get(model);
  if (!p) {
    p = {};
    for (const t of clipFor(model, model === 'cravo' ? '2H_Melee_Idle' : 'Idle')?.tracks ?? []) { const [bone, prop] = t.name.split('.'); if (prop === 'quaternion') p[bone!] = new Quaternion().fromArray(t.values, 0); }
    idles.set(model, p);
  }
  return p;
}
import { BufferAttribute, type BufferGeometry } from 'three';
export function fillWeapon(geo: BufferGeometry) {
  const n = geo.getAttribute('position').count;
  geo.setAttribute('aGlow', new BufferAttribute(new Float32Array(n), 1));
  geo.setAttribute('color', new BufferAttribute(new Float32Array(n * 3).fill(1), 3));
}

/** O que o save manda vestir. */
export const wornBy = (s: Save): Worn => ({ classId: s.hero.classId, armor: s.equipped.armor, weapon: s.equipped.weapon, plus: s.items.weapons.find((w) => w.id === s.equipped.weapon)?.plus, ...(s.hero.classId ? s.hero.stages[s.hero.classId] : null) });
const BODY: Record<string, { model: Model; hide?: RegExp; right?: string; left?: string }> = {
  none: { model: 'rogue' },
  espadachim: { model: 'rogue' }, mago: { model: 'mage' }, assassino: { model: 'rogue_hooded' },
  guardiao: { model: 'knight' }, lamina: { model: 'mage', hide: /Hat/ }, ceifador: { model: 'barbarian', hide: /Hat/ },
};
export const HANDS: Record<string, { r: string; l?: string; scale?: number }> = {
  espada: { r: 'sword_1handed', scale: 1.15 }, espadao: { r: 'sword_2handed', scale: 1.15 }, machado: { r: 'axe_1handed', l: 'shield_round', scale: 1.1 },
  adagas: { r: 'dagger', l: 'dagger', scale: 1.15 }, cajado: { r: 'staff' }, foice: { r: 'foice' },
};
/** Armas modeladas para as mãos adultas. As famílias que faltam usam as da KayKit. */
const ART_HANDS: Record<string, { r: string; l?: string; load?: Load }> = {
  espadao: { r: 'arma_badalo' },
  cajado: { r: 'arma_cajado', load: 'cajado' }, adagas: { r: 'arma_adaga', l: 'arma_adaga', load: 'adagas' }, machado: { r: 'arma_machado', l: 'arma_escudo', load: 'escudo' }, foice: { r: 'arma_foice', load: 'foice' },
};
/** Armas com desenho próprio, que chega em segundo plano. Até lá, vale a da família. */
export const OWN_LOOK: Record<string, string> = { caj_rosario: 'arma_rosario', foi_osso: 'arma_costela' };
export function makeHero(worn: Worn, family: string | null, look: { skin: number; hair: number; cloth: number }, aged = oldLook()): Character {
  const old = aged && hasOldBodies(), { classId } = worn, b = BODY[classId ?? 'none']!, look3d = old ? null : [worn, { ...worn, stage: Math.min(2, worn.stage ?? 1) }, { ...worn, stage: 1 }, { ...worn, armor: 'arm_trapos', stage: 1 }].map(dress).find((d) => isLoaded(d.model))!, model = look3d?.model ?? b.model;
  const c = new Character(model, 1, { skin: SKINS[look.skin]!, hair: HAIRS[look.hair]!, cloth: CLOTHS[look.cloth]! }, b.hide, true, settings.value.coverFace ? look3d?.pieces : bareHead(look3d?.pieces ?? []));
  const base = isSculpted(model) && family ? ART_HANDS[family] : undefined, own = OWN_LOOK[worn.weapon ?? ''], art = base && own && weapons.has(own) ? { ...base, r: own } : base;
  if (art) { c.hold('r', art.r); c.hold('l', (art.l && look3d?.shield) ?? art.l ?? null); }
  else if (family === 'espada' && isSculpted(model)) c.hold('r', worn.weapon === 'esp_vidro' ? 'arma_vidro' : (worn.plus ?? 0) >= 4 ? 'arma_recruta' : 'arma_simples');
  else if (family) { const h = HANDS[family]!; c.hold('r', h.r, h.scale ?? 1, classId === 'lamina' ? '#bfeaff' : undefined); c.hold('l', h.l ?? null, h.scale ?? 1); }
  if (c.life) c.carry(!!family && family !== 'espada' && family !== 'cajado' && family !== 'foice', art?.load);
  return c;
}
