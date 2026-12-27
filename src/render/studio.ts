import { Effects } from './effects';
import { AmbientLight, BufferAttribute, Color, DirectionalLight, Fog, Group, Mesh, PerspectiveCamera, PointLight, Scene, Vector3, type WebGLRenderer } from 'three';
import { CLASSES } from '../data/classes';
import { dress, LINEUPS, WARDROBE } from '../data/wardrobe';
import { FAMILIES, HEAVY, WEAPONS } from '../data/weapons';
import type { Family } from '../data/types';
import { clamp } from '../sim/math';
import { hasOldBodies, loadOldBodies, loadLate, sceneryKit } from './assets';
import { Character, makeHero } from './character';
import { CRYPT, type Folk, loadFolk, makeFolk, PIT, TALE, TOWN } from './people';
import { ENEMIES } from '../data/enemies';
import { sceneryMaterial, type SceneryMaterial, setFinish } from './materials';

/** Golpes com os tempos reais da simulação: [clipe, preparo, ativo, recuperação, nome do golpe]. */
const HITS = {
  machadada: ['2H_Melee_Attack_Chop', 700, 150, 900, 'machadada'], varrida: ['2H_Melee_Attack_Slice', 650, 160, 600, 'vai'], corrente: ['Throw', 1000, 180, 1300, 'corrente'],
} as const;
type Hit = readonly [string, number, number, number, string];
/** O mesmo golpe na arma de cada classe, com o ritmo da família. */
function blow(family: Family, take: string): Hit | undefined {
  const f = FAMILIES[family], i = ['corte', 'volta', 'cutelo'].indexOf(take);
  if (take === 'pesado') return [f.heavyClip, f.windup * HEAVY.windup, f.active, f.recovery * HEAVY.recovery, 'pesado'];
  return i < 0 ? undefined : [f.clips[i]!, f.windup, f.active, f.recovery, `leve${i + 1}`];
}
/** Os golpes dos inimigos comuns saem da ficha de cada um, na ordem em que estão lá. */
const FOES = { colono: ['agarrao', 'queda'], besteiro: ['virote'], guarda: ['corte', 'volta', 'empurrao'], ossario: ['g0', 'g1', 'g2', 'g3'], lanceiro: ['g0', 'g1'], acolita: ['g0', 'g1', 'g2'], 'porta-osso': ['g0', 'g1', 'g2', 'g3'], catraca: ['g0', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8'] } as const;
type Foe = keyof typeof FOES;
const isFoe = (c: string): c is Foe => c in FOES;
function foeBlow(who: Foe, take: string): Hit | undefined {
  const s = ENEMIES[who]!.moves.flatMap((m) => m.steps)[(FOES[who] as readonly string[]).indexOf(take)];
  return s && [s.clip, s.windup, s.active, s.recovery, s.id];
}
export type Take = 'parado' | 'andar' | 'correr' | 'esquiva' | 'aparo' | 'apanhar' | 'morte' | 'provoca' | 'corte' | 'volta' | 'cutelo' | 'pesado' | 'trabalho' | 'empurrao' | 'agarrao' | 'queda' | 'virote' | 'acordar' | `g${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}` | keyof typeof HITS;
type Troupe = 'heroi' | 'cravo' | Foe | 'moradores' | 'prologo';
/** De quem são os movimentos: as filas do herói usam os dele. */
export const troupe = (c: Cast): Troupe => (c === 'cravo' || c === 'moradores' || c === 'prologo' || isFoe(c) ? c : 'heroi');
export const TAKES: Record<Troupe, [Take, string][]> = {
  heroi: [['parado', 'Parado'], ['andar', 'Andar'], ['correr', 'Correr'], ['esquiva', 'Esquiva'], ['aparo', 'Aparo'], ['corte', 'Golpe 1'], ['volta', 'Golpe 2'], ['cutelo', 'Golpe 3'], ['pesado', 'Pesado'], ['apanhar', 'Apanhar'], ['morte', 'Morte']],
  cravo: [['parado', 'Parado'], ['andar', 'Andar'], ['machadada', 'Machadada'], ['varrida', 'Varrida'], ['corrente', 'Corrente'], ['provoca', 'Fase 2'], ['apanhar', 'Apanhar'], ['morte', 'Morte']],
  colono: [['parado', 'Parado'], ['andar', 'Andar'], ['acordar', 'Levantar'], ['agarrao', 'Agarrão'], ['queda', 'Queda de corpo'], ['apanhar', 'Apanhar'], ['morte', 'Morte']],
  besteiro: [['parado', 'Mirar'], ['andar', 'Andar'], ['virote', 'Virote'], ['apanhar', 'Apanhar'], ['morte', 'Morte']],
  guarda: [['parado', 'Em guarda'], ['andar', 'Andar'], ['corte', 'Corte'], ['volta', 'Contracorte'], ['empurrao', 'Empurrão'], ['apanhar', 'Apanhar'], ['morte', 'Morte']],
  ...(Object.fromEntries((['ossario', 'lanceiro', 'acolita', 'porta-osso', 'catraca'] as const).map((id) => [id, [['parado', 'Parado'], ['andar', 'Andar'], ...ENEMIES[id]!.moves.flatMap((m) => m.steps.map((_, i) => (m.steps.length > 1 ? `${m.name} ${i + 1}` : m.name))).map((n, i) => [`g${i}`, n]), ['apanhar', 'Apanhar'], ['morte', 'Morte']]])) as Record<'ossario' | 'lanceiro' | 'acolita' | 'porta-osso' | 'catraca', [Take, string][]>),
  moradores: [['parado', 'Parado'], ['trabalho', 'Trabalhar'], ['andar', 'Andar']],
  prologo: [['parado', 'Parado'], ['andar', 'Andar']],
};
export type Cast = 'heroi' | keyof typeof LINEUPS | 'cravo' | 'duelo' | Foe | 'moradores' | 'prologo';
export interface Setup { cast: Cast; wear: number; take: Take; compare: boolean; soft: boolean; masked: boolean; camera: 'estudio' | 'jogo'; light: boolean; look: { skin: number; hair: number; cloth: number } }
interface Actor { c: Character; folk?: Folk; boss: boolean; family: Family; color: string; x: number; z: number; yaw: number }

/** Estúdio de arte: os modelos novos e os antigos lado a lado, com a mesma câmera, a mesma luz e os mesmos golpes. */
export class Studio {
  private scene = new Scene();
  readonly camera = new PerspectiveCamera(32, 1, 0.1, 80);
  private actors: Actor[] = [];
  private built = '';
  private raf = 0; private last = 0; private t = 0;
  yaw = 0.45; zoom = 1; slow = 1; paused = false; bare = false;
  calls = 0; tris = 0;

  private fx = new Effects(this.scene); private ember = new PointLight('#ff7a35', 0, 11, 1.6); private struck = '';
  constructor(private renderer: WebGLRenderer, public setup: Setup) {
    this.scene.add(this.ember);
    this.scene.background = new Color('#1a1b2b'); this.scene.fog = new Fog('#1a1b2b', 13, 28);
    const key = new DirectionalLight('#d9ecf2', 1.9); key.position.set(4, 9, 5); key.castShadow = true;
    const sc = key.shadow.camera; sc.left = sc.bottom = -7; sc.right = sc.top = 7; sc.far = 30; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.03;
    const torch = new PointLight('#ffab4d', 22, 14, 1.6); torch.position.set(-4.4, 2.6, -1.6);
    const cold = new PointLight('#9a7bff', 16, 12, 1.6); cold.position.set(4.6, 3.2, -2.4);
    this.scene.add(new AmbientLight('#8fa6b8', 1.25), key, torch, cold);
    const stone = sceneryMaterial(sceneryKit(false).map, '#c9cfe0');
    const floor = new Group();
    for (let i = -3; i <= 3; i++) for (let k = -2; k <= 2; k++) floor.add(this.piece('floor_tile_large', stone, i * 4, k * 4));
    for (let i = -3; i <= 3; i++) floor.add(this.piece(i % 2 ? 'wall' : 'wall_arched', stone, i * 4, -5));
    for (const x of [-6, 6]) floor.add(this.piece('pillar', stone, x, -3.4));
    this.scene.add(floor);
    for (const m of ['guarda', 'espadachim', 'mago2', 'assassino2', 'guardiao2', 'lamina2', 'ceifador2', 'mago3', 'assassino3', 'guardiao3', 'lamina3', 'ceifador3', 'cinzas', 'costelas', 'treino'] as const) void loadLate(m).then(() => { this.built = ''; });
    void loadFolk([...PIT, ...CRYPT, ...TOWN, ...TALE]).then(() => { this.built = ''; });
    this.raf = requestAnimationFrame(this.frame);
  }
  private piece(name: string, mat: SceneryMaterial, x: number, z: number) {
    const g = sceneryKit(false).pieces.get(name)!; if (!g.getAttribute('aBaked')) g.setAttribute('aBaked', new BufferAttribute(new Float32Array(g.getAttribute('position').count * 3), 3));
    const m = new Mesh(g, mat); m.position.set(x, 0, z); m.receiveShadow = true; return m;
  }
  private hero(wear: number, old: boolean) { const { worn } = WARDROBE[wear]!; return makeHero({ weapon: CLASSES[worn.classId ?? 'espadachim'].weapon, ...worn }, worn.classId && this.kit(wear).family, this.setup.look, old); }
  /** A arma e a cor com que a classe começa. */
  private kit(wear: number) { const { worn } = WARDROBE[wear]!, def = CLASSES[worn.classId ?? 'espadachim']; return { family: WEAPONS[def.weapon]!.family, color: dress(worn).glow ?? def.color }; }
  private boss(old: boolean, masked: boolean) {
    if (old && hasOldBodies()) { const c = new Character('barbarian', 1.45, { cloth: '#4a2d35', skin: '#b9b3a6', hair: '#2b2630' }, /Hat/); c.hold('r', 'axe_2handed', 1.2); return c; }
    const c = new Character('cravo', 1.45, { skin: '#c99a7c', hair: '#2f2b38' });
    c.hold('r', 'arma_cravo'); c.detail(this.setup.light, masked);
    return c;
  }
  private build() {
    if (this.setup.take !== 'andar' && this.setup.take !== 'correr') for (const a of this.actors) if (a.c.life) a.c.life.drift = 0;
    if (this.setup.compare && !hasOldBodies()) void loadOldBodies().then(() => { if (hasOldBodies()) this.built = ''; });
    const s = this.setup, key = JSON.stringify([s.cast, s.wear, s.compare, s.look]);
    setFinish(s.soft);
    if (key !== this.built) {
      this.built = key;
      this.actors.forEach((a) => a.c.dispose()); this.actors = [];
      const add = (c: Character, boss: boolean, x: number, z = 0, yaw = 0, wear = s.wear) => { const kit = this.kit(wear); c.setRim(boss ? '#ff8f6b' : kit.color, 0.8); if (!boss && c.life) c.setGlow(kit.color); this.scene.add(c.root); this.actors.push({ c, boss, x, z, yaw, ...kit }); };
      const folk = (who: Folk, x: number, z = 0, yaw = 0, old = false) => { const c = makeFolk(who, ENEMIES[who]?.scale ?? 1, old); c.setRim(isFoe(who) ? '#9fc7ff' : '#ffc890', 0.5); this.scene.add(c.root); this.actors.push({ c, folk: who, boss: false, x, z, yaw, ...this.kit(1) }); };
      if (s.cast === 'duelo') {
        add(this.hero(s.wear, false), false, 0, 1.7, Math.PI); add(this.boss(false, s.masked), true, 0, -1.7);
        folk('guarda', 2.6, -1.9, -0.5);
      } else if (isFoe(s.cast)) {
        folk(s.cast, s.compare ? -0.95 : 0); if (s.compare) folk(s.cast, 0.95, 0, 0, true);
      } else if (s.cast === 'moradores' || s.cast === 'prologo') {
        if (s.cast === 'prologo') TALE.forEach((who, i) => folk(who, (i - 1.5) * (s.compare ? 1.9 : 1.2) - (s.compare ? 0.45 : 0))), s.compare && TALE.forEach((who, i) => folk(who, (i - 1.5) * 1.9 + 0.45, 0, 0, true));
        else TOWN.forEach((who, i) => { if (!s.compare) folk(who, (i - 1) * 1.35); else { folk(who, (i - 1) * 1.2 - 1.9); folk(who, (i - 1) * 1.2 + 1.9, 0, 0, true); } });
      } else if (s.cast === 'evolucao' || s.cast === 'armaduras' || s.cast === 'classes' || s.cast === 'segundo' || s.cast === 'terceiro') {
        const row = LINEUPS[s.cast], step = s.cast === 'classes' ? 1.25 : s.cast === 'segundo' ? 1.1 : s.cast === 'terceiro' ? 1.3 : 1.12; row.forEach((wear, i) => add(this.hero(wear, false), false, (i - (row.length - 1) / 2) * step, 0, 0, wear));
      } else {
        const boss = s.cast === 'cravo', gap = boss ? 1.75 : 0.95, make = (old: boolean) => (boss ? this.boss(old, s.masked) : this.hero(s.wear, old));
        add(make(false), boss, s.compare ? -gap : 0); if (s.compare) add(make(true), boss, gap);
      }
    }
    for (const a of this.actors) a.c.detail(s.light, s.masked);
  }
  private act(a: Actor, t: number) {
    const foe = this.setup.cast === 'duelo' ? this.actors.find((o) => o.boss !== a.boss && !o.folk) : null;
    if (a.c.life) a.c.life.look = foe ? foe.c.bone('head').getWorldPosition(foe.c.root.userData.eyes ??= new Vector3()) : null;
    const { c } = a; let take = this.setup.take;
    if (this.setup.cast === 'duelo') { if (a.boss) take = 'machadada'; else if (a.folk) take = 'parado'; else take = 'esquiva'; }
    const kind = a.folk && isFoe(a.folk) ? a.folk : null, sheet = kind && ENEMIES[kind]!, hit = a.boss ? (HITS as Record<string, Hit>)[take] : kind ? foeBlow(kind, take) : a.folk ? undefined : blow(a.family, take), ms = t * 1000, idle = a.boss ? '2H_Melee_Idle' : sheet ? sheet.idle : 'Idle';
    const once = (clip: string, dur: number, hold = 500) => { const k = ms % (dur + hold); if (k < dur) c.pose(clip, k / dur, `${clip}:${Math.floor(ms / (dur + hold))}`); else { c.clearPose(); c.play(idle, 0.2); } };
    if (hit) { const all = hit[1] + hit[2] + hit[3], k = ms % (all + 500); if (k > hit[1] && k < hit[1] + hit[2]) this.strike(a, `${take}:${Math.floor(ms / (all + 500))}`); if (k < all) c.attack(hit[0], k, hit[1], hit[2], hit[3], `${take}:${Math.floor(ms / (all + 500))}`, hit[4]); else { c.clearPose(); c.play(idle, 0.2); } return; }
    if (take === 'esquiva') return once('Dodge_Forward', 550);
    if (take === 'apanhar') return once('Hit_B', 700);
    if (take === 'provoca') return once('Taunt', 1500);
    if (take === 'morte') return once(sheet ? sheet.death : a.boss ? 'Death_B' : 'Death_A', 1100, 1400);
    if (take === 'acordar') return once('Skeletons_Awaken_Floor', 1100, 900);
    c.clearPose();
    if (c.life) c.life.drift = take === 'andar' ? 1.9 : take === 'correr' ? 4.6 : 0;
    if (take === 'trabalho') c.play('Interact', 0.2, 0.8); else if (take === 'aparo') c.play('Blocking', 0.1); else if (take === 'andar') c.travel((kind ? sheet!.speed : 1.5) * 0.999); else if (take === 'correr') c.travel(4.8); else c.play(idle, 0.2);
  }
  /** Os mesmos efeitos do jogo, no instante do impacto. */
  private strike(a: Actor, id: string) {
    if (this.struck === id) return;
    this.struck = id; const p = a.c.root.position, y = a.c.root.rotation.y, d = a.boss ? 2 : 1.3, at = { x: p.x + Math.sin(y) * d, y: 0, z: p.z + Math.cos(y) * d };
    if (!a.boss) { this.fx.shatter({ ...at, y: 1.1 }, y, [a.color, '#ffffff'], 8, 0.9, 0); return; }
    if (!a.c.life || this.setup.take === 'corrente') return;
    this.fx.shatter({ ...at, y: 0.3 }, y, ['#ff7a2f', '#ffc45a', '#6f7a86', '#97a2ab'], 22, 1.1, 0, 5);
    if (this.setup.take === 'machadada' || this.setup.cast === 'duelo') { this.fx.scorch(at, 3.4); for (let i = 1; i < 4; i++) this.fx.blaze({ x: p.x + Math.sin(y) * (1.0 + i * 0.5), y: 0, z: p.z + Math.cos(y) * (1.0 + i * 0.5) }, 0.8 + i * 0.2, i * 0.05); }
  }
  private ambience(dt: number) {
    const b = this.actors.find((a) => a.boss && a.c.life); this.ember.intensity = b ? 5.5 * b.c.heated : 0;
    if (!b) return;
    const p = b.c.root.position, y = b.c.root.rotation.y; this.ember.position.set(p.x + Math.sin(y) * 1.4, 1.3, p.z + Math.cos(y) * 1.4 + 0.3); b.c.heat = this.setup.masked ? 1 : 1.45; b.c.setGlow(this.setup.masked ? '#ff7a2f' : '#ff4a1c');
    if (Math.random() < 6 * dt * b.c.heat) this.fx.drift(p, ['#ff7a2f', '#ffc45a', '#e0362a'][Math.floor(Math.random() * 3)]!, 1, 0.08); if (Math.random() < 14 * dt) this.fx.rise({ x: p.x, y: 1.2, z: p.z }, '#ff8a3a', 1, 0.9);
  }
  turn(a: number) { this.yaw += a; }
  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0); this.last = now;
    if (!this.paused) this.draw(dt * this.slow);
  };
  /** Vai até um instante exato da ação; usado para comparar quadros iguais. */
  seek(t: number) { this.build(); this.t = 0; this.struck = ''; this.fx.clear(); for (let k = 0; k <= t; k += 1 / 30) { this.t = k; for (const a of this.actors) { this.act(a, k); a.c.update(1 / 30); } this.ambience(1 / 30); this.fx.update(1 / 30); } this.draw(0); }
  draw(dt: number) {
    this.build(); this.t += dt;
    const s = this.setup, boss = ['cravo', 'duelo', 'porta-osso', 'catraca'].includes(s.cast), r = this.renderer, w = innerWidth, h = innerHeight;
    for (const a of this.actors) {
      a.c.root.position.set(a.x, 0, a.z); a.c.root.rotation.y = s.cast === 'duelo' ? a.yaw : this.yaw;
      if (dt > 0) { this.act(a, this.t); a.c.update(dt); }
    }
    if (dt > 0) { this.ambience(dt); this.fx.update(dt); }
    const ratio = Math.min(devicePixelRatio || 1, 2);
    if (r.getPixelRatio() !== ratio || r.domElement.width !== Math.floor(w * ratio) || r.domElement.height !== Math.floor(h * ratio)) { r.setPixelRatio(ratio); r.setSize(w, h, false); }
    // O painel ocupa a direita (ou a parte de baixo, em pé): a cena é centrada no espaço livre.
    const wideScreen = w > h, free = this.bare || !wideScreen ? 1 : 1 - Math.min(0.42, 346 / w), freeH = this.bare || wideScreen ? 1 : 0.56; this.camera.aspect = w / h;
    this.camera.setViewOffset(w, h, (w * (1 - free)) / 2, (h * (1 - freeH)) / 2, w, h);
    const look = new Vector3(0, boss ? 1.35 : 0.98, 0);
    if (s.camera === 'jogo') {
      this.camera.fov = 60; const d = (5.2 + (boss ? 1.2 : 0)) / Math.min(1, freeH * 1.5), p = boss ? 0.3 : 0.22, a = s.cast === 'duelo' ? 0.12 : 0;
      look.y = 1.75 + (boss ? 0.6 : 0); look.z = s.cast === 'duelo' ? 1.7 : 0;
      this.camera.position.set(look.x + Math.sin(a) * d * Math.cos(p), look.y + Math.sin(p) * d, look.z + Math.cos(a) * d * Math.cos(p));
    } else {
      this.camera.fov = 32; const wide = s.cast === 'prologo' ? (s.compare ? 4.6 : 2.6) : s.cast === 'moradores' ? (s.compare ? 3.9 : 2.15) : s.cast === 'evolucao' ? 3.35 : s.cast === 'armaduras' ? 2.8 : s.cast === 'classes' ? 3.75 : s.cast === 'segundo' ? 4.35 : s.cast === 'terceiro' ? 5.2 : s.compare || s.cast === 'duelo' ? (boss ? 3.3 : 1.75) : boss ? 1.9 : 0.95, tan = Math.tan((16 * Math.PI) / 180);
      const d = Math.max((boss ? 1.75 : 1.18) / (tan * freeH), wide / (tan * this.camera.aspect * free)) / this.zoom;
      if (this.zoom > 1) look.y += (boss ? 0.95 : 0.62) * clamp((this.zoom - 1) / 1.6, 0, 1);
      const a = s.cast === 'duelo' ? this.yaw : 0; this.camera.position.set(Math.sin(a) * d, look.y + 0.35, Math.cos(a) * d);
    }
    this.camera.updateProjectionMatrix(); this.camera.lookAt(look);
    const shadow = r.shadowMap.enabled; r.shadowMap.enabled = true; r.info.reset(); r.render(this.scene, this.camera); r.shadowMap.enabled = shadow;
    this.calls = r.info.render.calls; this.tris = r.info.render.triangles;
  }
  dispose() { cancelAnimationFrame(this.raf); this.actors.forEach((a) => a.c.dispose()); }
}
