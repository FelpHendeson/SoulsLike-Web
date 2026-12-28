import { dress } from '../data/wardrobe';
import {
  Frustum, Matrix4, Sphere, ACESFilmicToneMapping, Color, DirectionalLight, FogExp2, Group, HemisphereLight, Mesh, MeshBasicMaterial, PerspectiveCamera, PointLight, RingGeometry, Scene, SpriteMaterial, Vector2, Vector3, WebGLRenderer, PCFShadowMap,
  CylinderGeometry, SphereGeometry, BoxGeometry, type Object3D, NormalBlending,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { CLASSES } from '../data/classes';
import { angleDiff, clamp, dist2d, lerp, type V3, yawTo } from '../sim/math';
import { roomAt } from '../sim/level';
import type { ActorBase, Enemy, SimEvent } from '../sim/types';
import type { World } from '../sim/world';
import { DODGE_MS } from '../sim/player';
import { settings } from '../platform/settings';
import { Character, fillWeapon, makeHero, OWN_LOOK, wornBy } from './character';
import { isLoaded, loadBoneArms, loadBoneKit, loadLate, looseMask, loadOldBodies, loadOldKit, oldLook, loadTownKit, sceneryKit, weapons } from './assets';
import { type Folk, isFolk, loadFolk, makeFolk, outdated, CRYPT, PIT, TOWN } from './people';
import { Shell, TALLY, Wheels, Zones } from './powers';
import { Effects } from './effects';
import { inkMaterial, outlineMaterial, setFinish, sculptedMaterial } from './materials';
import { LevelView, themeOf } from './levelview';
import { glow, inked, makeMask, makeWolf, runWolf, toon } from './procedural';

const STATUS_COLOR = { queimadura: '#FF7A2F', corte: '#D66BFF', gelo: '#9FE0FF', veneno: '#A8FF5A' } as const;
/** Cor do anel de cada poder que não segue a cor da classe. */
const POWER: Record<string, string> = { pulso_repulsor: '#58B7FF', sombra: '#8a5cff', runa: '#7FE0FF', armadura_runas: '#7FE0FF', brado: '#FF9A4A', eco: '#FF9A4A', divida: '#D66BFF', relogio: '#d9c48f', devolucao: '#ffffff', devolve: '#ffe2a8', passo_relampago: '#FFC24A', desperta: '#FFC24A', contrafluxo: '#dff3ff', postura_vento: '#dff3ff', vento: '#dff3ff', trono_branco: '#bfeaff', estilhaco: '#bfeaff', terra_firme: '#d9b27a', montanha: '#d9b27a', luz_roubada: '#ffd98a', parede: '#d9e6c8', dom_gravidade: '#8a7bff', pele: '#F3EBDD' };

/** Cores dos cacos: brasa de Cravo e pedra da arena. */
const EMBER = ['#ff7a2f', '#ffc45a', '#e0362a'], STONE = ['#6f7a86', '#97a2ab', '#4d5661'], BONE = ['#efe6cc', '#cbbf9c', TALLY];
interface EnemyView { c: Character | null; dummy: Group | null; e: Enemy; mark: Group; dead: number; mask: Group | null; seed: number; wheels: Wheels | null; bones: boolean; tone: string }
export type Quality = 0 | 1 | 2;

export class GameView {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(60, 1, 0.1, 120);
  effects: Effects;
  private zones: Zones; private shell: Shell;
  /** Sombras do Assassino: cópias que repetem o gesto de quem luta. */
  private ghosts: Character[] = [];
  level: LevelView | null = null;
  world: World | null = null;
  hero: Character | null = null;
  private npcs = new Map<string, { c: Character; yaw: number; room: string }>();
  private enemies = new Map<number, EnemyView>();
  private wolves = new Map<number, Group>();
  private hemi = new HemisphereLight();
  private sun = new DirectionalLight();
  private lamps: PointLight[] = [];
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  quality: Quality = 2;
  private lockMark: Mesh;
  private runeMark: Mesh;
  private time = 0;
  /** Direção para onde a câmera olha. */
  yaw = Math.PI / 2; pitch = 0.22;
  private dist = 5.2; private lift = 0; private away = 0;
  private shake = 0;
  private fallen: { g: Group; floor: number; vel: Vector3; spin: number } | null = null;
  private focus = new Vector3();
  private lastFrames: number[] = [];
  private frustum = new Frustum(); private ball = new Sphere(); private frustumMatrix = new Matrix4();
  drawCalls = 0; triangles = 0; frameMs = 16;
  /** Direção de visão durante apresentações de chefe. */
  cinematic: { until: number; id: number } | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.info.autoReset = false;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera;
    sc.left = sc.bottom = -11; sc.right = sc.top = 11; sc.near = 1; sc.far = 40;
    this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.03;
    for (let i = 0; i < 4; i++) { const l = new PointLight('#ffab4d', 0, 11, 1.6); this.lamps.push(l); this.scene.add(l); }
    this.effects = new Effects(this.scene); this.zones = new Zones(this.scene, this.effects); this.shell = new Shell(this.scene);
    this.lockMark = new Mesh(new RingGeometry(0.06, 0.1, 4), new MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true, fog: false }));
    this.lockMark.renderOrder = 10; this.lockMark.visible = false;
    this.runeMark = new Mesh(new RingGeometry(0.5, 0.6, 6).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#7FE0FF', transparent: true, blending: NormalBlending }));
    this.runeMark.visible = false;
    this.scene.add(this.lockMark, this.runeMark);
  }

  // --- Qualidade ---
  setQuality(q: Quality) {
    this.quality = q;
    this.sun.castShadow = q > 0;
    this.renderer.shadowMap.enabled = q > 0;
    const size = q === 2 ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== size) { this.sun.shadow.mapSize.set(size, size); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    this.effects.particles.budget = this.effects.chips.budget = [0.4, 0.75, 1][q]!;
    this.scene.traverse((o: Object3D) => { const m = (o as Mesh).material; if (m && !Array.isArray(m)) m.needsUpdate = true; });
    if (q === 2 && !this.composer) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.renderTarget1.samples = this.composer.renderTarget2.samples = 4;
      this.bloom = new UnrealBloomPass(new Vector2(256, 256), 0.46, 0.6, 0.86);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
    }
    this.hero?.detail(q === 0);
    for (const v of this.enemies.values()) v.c?.detail(q === 0);
    for (const n of this.npcs.values()) n.c.detail(q === 0);
    this.resize();
  }
  /** Troca de visual nas opções: refaz só quem muda de modelo, sem tocar na partida. */
  setVisual(v: 'manhwa' | 'suave' | 'antigo') {
    setFinish(v === 'suave');
    if (v === 'antigo' && !oldLook()) { void loadOldBodies().then(() => { if (oldLook()) this.setVisual('antigo'); }); return; }
    if (!this.world) return;
    if (oldLook() !== this.agedLevel) this.dressLevel();
    this.rebuildHero();
    for (const [id, x] of this.enemies) if (x.e.def.boss || isFolk(x.e.def.id)) { this.dropView(id, x); }
    this.fallen?.g.removeFromParent(); this.fallen = null;
    for (const [id, n] of this.npcs) { const o = n.c.root; n.c.dispose(); n.c = this.settle(id as Folk, o.position, o.rotation.y); }
    this.syncEnemies(); this.bringFolk();
  }
  resize() {
    const w = innerWidth, h = innerHeight, cap = [1, 1.5, 2][this.quality]!;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, cap));
    this.renderer.setSize(w, h, false);
    this.composer?.setPixelRatio(Math.min(devicePixelRatio || 1, cap));
    this.composer?.setSize(w, h);
    this.camera.aspect = w / h;
    // Em telas muito largas e baixas, abrir um pouco o campo ajuda a ver os lados.
    this.camera.fov = 60;
    this.camera.updateProjectionMatrix();
  }
  /** Mediana de 120 quadros: acima de 20 ms, desce um nível. Só sobe fora de combate. */
  private adapt(ms: number) {
    if (settings.value.quality !== 'auto' || document.hidden) return;
    this.lastFrames.push(ms);
    if (this.lastFrames.length < 120) return;
    const median = this.lastFrames.sort((a, b) => a - b)[60]!;
    this.lastFrames.length = 0;
    this.frameMs = median;
    if (median > 20 && this.quality > 0) this.setQuality((this.quality - 1) as Quality);
  }

  // --- Montagem ---
  setWorld(world: World) {
    this.clearWorld();
    this.world = world;
    this.dressLevel();
    this.rebuildHero();
    for (const p of world.level.points) {
      if (p.kind !== 'npc') continue;
      const yaw = ((p.yaw ?? 0) * Math.PI) / 180, c = this.settle(p.id as Folk, p.pos, yaw);
      this.npcs.set(p.id, { c, yaw, room: p.room });
    }
    this.syncEnemies();
    this.bringFolk();
    this.yaw = world.player.yaw; this.pitch = 0.22; this.dist = 5.2; this.lift = this.away = this.shake = 0; this.flare.t = 0; this.runeMark.visible = false;
    this.focus.set(world.player.pos.x, world.player.pos.y + 1.7, world.player.pos.z);
  }
  /** Monta a zona com as peças do visual escolhido e acerta luz e neblina. */
  private dressLevel() {
    const world = this.world!, old = oldLook(), theme = themeOf(world.level.id, old && !sceneryKit(true).fresh);
    this.agedLevel = old;
    this.level?.dispose();
    this.scene.fog = new FogExp2(theme.fog, theme.density);
    this.scene.background = new Color(theme.fog).multiplyScalar(0.55);
    this.hemi.color.set(theme.sky); this.hemi.groundColor.set(theme.ground); this.hemi.intensity = theme.skyPower;
    this.sun.color.set(theme.sun); this.sun.intensity = theme.sunPower;
    this.level = new LevelView(this.scene, world.level, world, old);
    if (old) void loadOldKit().then((came) => { if (came && this.world === world && oldLook()) this.dressLevel(); });
    else if (world.level.id === 'ossuario') void loadBoneKit().then((came) => { if (came && this.world === world && !oldLook()) this.dressLevel(); });
    else if (world.level.id === 'patamar') void loadTownKit().then((came) => { if (came && this.world === world && !oldLook()) this.dressLevel(); });
  }
  private agedLevel = false;
  private settle(who: Folk, at: { x: number; y: number; z: number }, yaw: number) {
    const c = makeFolk(who);
    c.root.position.set(at.x, at.y, at.z); c.root.rotation.y = yaw; c.setRim('#ffc890', 0.5); c.detail(this.quality === 0);
    this.scene.add(c.root);
    return c;
  }
  /** Baixa quem falta. Quem é desta zona vem primeiro; os moradores vêm em seguida, antes de o jogador subir ao Patamar. */
  private bringFolk() {
    if (oldLook()) return;
    const w = this.world;
    if (w?.level.id === 'laboratorio') {
      const cast = [...new Set(w.enemies.map((e) => e.def.id).filter(isFolk))];
      if (cast.includes('catraca') && !cast.includes('ossario')) cast.push('ossario');
      const fresh = () => { if (this.world === w) this.refreshFolk(); };
      void Promise.all([...cast.map((f) => loadFolk([f]).then(fresh)), loadBoneArms().then(fresh)]);
      return;
    }
    const here = this.npcs.size ? TOWN : w?.level.id === 'ossuario' ? CRYPT : PIT, next = here === PIT ? TOWN : here === TOWN ? CRYPT : [];
    const fresh = () => { if (this.world === w) this.refreshFolk(); };
    void Promise.all([...here.map((f) => loadFolk([f]).then(fresh)), here === TOWN ? loadBoneArms().then(fresh) : null]).then(() => { return Promise.all([loadFolk(next), here === PIT ? Promise.all([loadTownKit(), loadBoneArms()]) : here === TOWN ? loadBoneKit() : null]); });
  }
  /** O modelo novo chegou depois da zona montada: troca quem ainda está com o antigo. */
  private refreshFolk() {
    for (const [id, n] of this.npcs) if (outdated(id as Folk, n.c)) { const o = n.c.root; n.c.dispose(); n.c = this.settle(id as Folk, o.position, o.rotation.y); }
    for (const [id, v] of [...this.enemies]) if (v.dead === 0 && (isFolk(v.e.def.id) ? v.c && outdated(v.e.def.id, v.c) : v.dummy && !v.dummy.userData.art && weapons.has('arma_boneco'))) { this.dropView(id, v); this.enemies.set(id, this.makeEnemy(v.e)); }
  }
  rebuildHero() {
    const w = this.world!, { model: want, glow } = dress(wornBy(w.save));
    if (!isLoaded(want)) void loadLate(want).then(() => { if (this.world === w && isLoaded(want)) this.rebuildHero(); });
    const own = OWN_LOOK[w.save.equipped.weapon];
    if (own && !weapons.has(own)) void loadBoneArms().then(() => { if (this.world === w && weapons.has(own)) this.rebuildHero(); });
    this.hero?.dispose(); this.clearGhosts();
    this.hero = makeHero(wornBy(w.save), w.save.hero.classId ? w.stats.family : null, w.save.hero.look);
    const color = w.save.hero.classId ? CLASSES[w.save.hero.classId].color : '#bcd6ff';
    this.hero.setRim(color, 0.95); if (this.hero.life) this.hero.setGlow(glow ?? color);
    this.hero.detail(this.quality === 0);
    this.scene.add(this.hero.root);
  }
  private clearWorld() {
    this.level?.dispose(); this.level = null;
    for (const [id, v] of this.enemies) this.dropView(id, v);
    this.clearGhosts(); this.zones.clear();
    for (const n of this.npcs.values()) n.c.dispose();
    this.npcs.clear();
    for (const g of this.wolves.values()) g.removeFromParent();
    this.wolves.clear();
    this.fallen?.g.removeFromParent(); this.fallen = null;
    this.effects.clear();
    this.lockMark.visible = false;
  }
  /** Compila os materiais antes de soltar o jogador, para não engasgar no primeiro golpe. */
  warmup() { this.renderer.compile(this.scene, this.camera); }

  private syncEnemies() {
    const w = this.world!, ids = new Set(w.enemies.map((e) => e.id));
    for (const [id, v] of this.enemies) if (!ids.has(id) || !w.enemies.includes(v.e)) this.dropView(id, v);
    for (const e of w.enemies) if (!this.enemies.has(e.id)) this.enemies.set(e.id, this.makeEnemy(e));
  }
  private dropView(id: number, v: EnemyView) {
    v.c?.dispose();
    if (v.dummy) {
      v.dummy.traverse((o) => {
        const m = o as Mesh;
        if (!m.isMesh) return;
        if (!v.dummy!.userData.art) m.geometry.dispose();
        for (const mat of Array.isArray(m.material) ? m.material : [m.material]) if (mat !== inkMaterial && mat !== outlineMaterial) mat.dispose();
      });
      v.dummy.removeFromParent();
    }
    v.mark.removeFromParent(); v.wheels?.g.removeFromParent(); this.enemies.delete(id);
  }
  private clearGhosts() { for (const c of this.ghosts) c.dispose(); this.ghosts.length = 0; }
  private makeEnemy(e: Enemy): EnemyView {
    let c: Character | null = null, dummy: Group | null = null, mask: Group | null = null;
    const s = e.def.scale;
    if (isFolk(e.def.id)) { c = makeFolk(e.def.id, s); c.detail(this.quality === 0); }
    else if (e.def.id === 'cravo') {
      if (oldLook()) {
        c = new Character('barbarian', s, { cloth: '#4a2d35', skin: '#b9b3a6', hair: '#2b2630' }, /Hat/);
        c.hold('r', 'axe_2handed', 1.2);
        c.materials[0]!.u.tint.value.set('#d6cfd8');
        mask = makeMask(); mask.position.set(0, 0.42, 0.13); mask.scale.setScalar(1.15);
        c.bone('head').add(mask);
        if (e.phase === 2) mask.visible = false;
      } else {
        c = new Character('cravo', s, { skin: '#c99a7c', hair: '#2f2b38' });
        c.hold('r', 'arma_cravo');
        c.detail(this.quality === 0, e.phase !== 2);
        if (e.phase === 2) { c.heat = 1.45; c.setGlow('#ff4a1c'); }
      }
    } else {
      dummy = new Group();
      const straw = oldLook() ? undefined : weapons.get('arma_boneco');
      if (straw) {
        if (!straw.geo.getAttribute('aGlow')) fillWeapon(straw.geo);
        const mesh = new Mesh(straw.geo, sculptedMaterial(straw.map)), line = new Mesh(straw.geo, inkMaterial);
        mesh.castShadow = true; mesh.add(line); dummy.add(mesh); dummy.userData.art = true;
      } else {
      const post = inked(new CylinderGeometry(0.12, 0.16, 1.5, 8), toon('#6b4a35')); post.position.y = 0.75;
      const body = inked(new CylinderGeometry(0.38, 0.3, 0.8, 10), toon('#b99b6b')); body.position.y = 1.15;
      const head = inked(new SphereGeometry(0.27, 10, 8), toon('#d1b688')); head.position.y = 1.85;
      const arm = inked(new BoxGeometry(1.5, 0.12, 0.12), toon('#6b4a35')); arm.position.y = 1.35;
      dummy.add(post, body, head, arm);
      }
      this.scene.add(dummy);
    }
    if (c) this.scene.add(c.root);
    const mark = new Group();
    this.scene.add(mark);
    const wheels = e.def.wheels ? new Wheels(e) : null;
    if (wheels) this.scene.add(wheels.g);
    if (e.def.id === 'catraca' && e.phase > 1 && c) c.heat = 1.4;
    return { c, dummy, e, mark, dead: 0, mask, seed: (e.id * 0.37) % 1, wheels, bones: false, tone: '' };
  }

  /** Leva a câmera direto para trás do jogador, sem suavizar. */
  snap() { const p = this.world!.player.pos; this.focus.set(p.x, p.y + 1.75, p.z); this.dist = 5.2; }

  // --- Eventos da simulação ---
  handle(ev: SimEvent) {
    const w = this.world!, fx = this.effects, p = w.player;
    const calm = settings.value.reduceFlash;
    switch (ev.t) {
      case 'swing': {
        const a = ev.id === 0 ? p : w.enemies.find((e) => e.id === ev.id);
        if (!a) break;
        const mine = ev.id === 0, cls = w.save.hero.classId;
        const color = mine ? (ev.atk.id.startsWith('dom_') ? '#b9a4ff' : cls ? CLASSES[cls].color : '#ffffff') : ev.atk.kind === 'unblockable' ? '#FF3B4E' : ev.atk.kind === 'heavy' ? '#ff9a5a' : '#e8ecff';
        const strong = ev.atk.kind !== 'light' || ev.charged;
        const flip = /leve2|volta|contracorte/.test(ev.atk.id);
        const tilt = /leve3|racha|machadada|queda|pesado/.test(ev.atk.id) ? 0.9 : 0.28;
        fx.slash(a.pos, a.yaw, ev.atk.shape, color, { flip, tilt: ev.atk.shape.type === 'arc' ? tilt : 0, strong, height: mine ? 1.05 : 0.6 * a.height });
        if (ev.atk.id === 'corrente') fx.chain(a.pos, a.yaw, 6);
        if (ev.atk.id === 'racha') { this.crack(a.pos, a.yaw, 5.4); this.addShake(0.55, a.pos); }
        else if (!mine && ev.atk.kind === 'heavy') this.addShake(0.2, a.pos);
        if (!mine && ev.atk.id !== 'racha' && ev.atk.kind !== 'light' && a.height > 2.2 && ev.atk.shape.type === 'arc') { const at = { x: a.pos.x + Math.sin(a.yaw) * 2, y: a.pos.y, z: a.pos.z + Math.cos(a.yaw) * 2 }; fx.shatter({ ...at, y: at.y + 0.2 }, a.yaw, STONE, 14, 1.1, at.y, 5); if (tilt > 0.5) { fx.scorch(at, 3.4); this.glint({ ...at, y: at.y + 0.8 }, '#ff7a2f'); } }
        break;
      }
      case 'hit': {
        const target = ev.to === 0 ? this.hero : this.enemies.get(ev.to)?.c;
        if (target && !calm) target.flash = ev.blocked ? 0.35 : 1;
        const cls = w.save.hero.classId;
        if (ev.to === 0) {
          fx.sparks(ev.pos, ev.yaw + (ev.blocked ? 0 : Math.PI), ev.blocked ? '#ffe2a8' : '#FF3B4E', ev.blocked ? 10 : 16);
          if (!calm) fx.impact(ev.pos, ev.blocked ? '#ffe2a8' : '#FF3B4E', ev.heavy ? 1.7 : 1.2);
          this.glint(ev.pos, ev.blocked ? '#ffd28a' : '#ff4a3c');
          if (!ev.blocked) this.addShake(ev.heavy ? 0.6 : 0.35);
        } else {
          fx.sparks(ev.pos, ev.yaw, ev.blocked ? '#cfd6e6' : ev.crit ? '#ffffff' : cls ? CLASSES[cls].color : '#fff', ev.crit ? 34 : ev.heavy ? 22 : 12, ev.crit ? 1.5 : 1);
          const c = cls ? CLASSES[cls].color : '#ffffff', boss = w.enemies.find((e) => e.id === ev.to)?.def.id ?? '';
          if (!calm) fx.impact(ev.pos, c, ev.crit ? 2.4 : ev.heavy ? 1.7 : 1.15);
          fx.shatter(ev.pos, ev.yaw, boss === 'cravo' ? EMBER : (CRYPT as string[]).includes(boss) ? [...BONE, c] : [c, '#ffffff', '#c9c4d4'], ev.crit ? 26 : ev.heavy ? 16 : 8, ev.crit ? 1.4 : 1, p.pos.y);
          this.glint(ev.pos, c);
          this.addShake(ev.crit ? 0.4 : ev.heavy ? 0.18 : 0.06);
          if (ev.crit) fx.pop(ev.pos, '#ffffff', 4, 0.2);
        }
        break;
      }
      case 'parry': if (!calm) fx.impact(ev.pos, '#FFC24A', 2.3, 0.2); fx.shatter(ev.pos, p.yaw, ['#FFC24A', '#ffffff'], 22, 1.3, p.pos.y); this.glint(ev.pos, '#ffd98a'); fx.sparks(ev.pos, p.yaw, '#ffffff', 30, 1.4); fx.pop(ev.pos, '#FFC24A', 4.5, 0.22); this.addShake(0.3); break;
      case 'perfectDodge': fx.ringBurst(ev.pos, 2.2, '#9FE8FF', 0.45); break;
      case 'postureBreak': { const v = w.enemies.find((e) => e.id === ev.id); fx.pop({ x: ev.pos.x, y: ev.pos.y + (v?.height ?? 1.8) * 0.7, z: ev.pos.z }, '#FFC24A', 5, 0.35); fx.ringBurst(ev.pos, 2.4, '#FFC24A', 0.5); this.addShake(0.35); break; }
      case 'guardBreak': fx.sparks(ev.pos, p.yaw, '#FF3B4E', 24); this.addShake(0.5); break;
      case 'death': { const e = w.enemies.find((x) => x.id === ev.id); fx.rise(ev.pos, '#F7E3A1', e?.def.boss ? 80 : 18, e?.def.boss ? 1.4 : 0.6); fx.threads(ev.pos, () => p.pos, e?.def.boss ? 9 : 5); break; }
      case 'secondChance': fx.ringBurst(ev.pos, 4, '#FFC24A', 0.8); break;
      case 'telegraph': {
        const e = w.enemies.find((x) => x.id === ev.id), v = this.enemies.get(ev.id);
        if (!e || !v) break;
        this.mark(v, ev.kind, ev.ms);
        if (ev.shape.type === 'line' || ev.shape.type === 'circle') { const run = e.run, step = run?.step; fx.danger(e.pos, e.yaw, ev.shape, ev.ms, ev.kind === 'unblockable' ? '#FF3B4E' : '#ff9a5a', () => ({ x: e.pos.x, y: e.pos.y, z: e.pos.z, yaw: e.yaw, alive: e.run === run && e.run?.step === step })); }
        break;
      }
      case 'effect': {
        const c = POWER[ev.id] ?? (w.save.hero.classId ? CLASSES[w.save.hero.classId].color : '#ffffff');
        if (ev.id === 'passo_relampago') fx.rise(ev.pos, c, 14); else fx.ringBurst(ev.pos, ev.radius, c, 0.5);
        if (/^(sombra|divida|desperta|montanha|vento|luz_roubada|devolve)$/.test(ev.id)) fx.rise(ev.pos, c, 24);
        if (/^(terra_firme|trono_branco|estilhaco|armadura_runas|contrafluxo|parede)$/.test(ev.id)) { fx.shatter({ ...ev.pos, y: ev.pos.y + 0.3 }, 0, ev.id === 'terra_firme' ? STONE : ev.id === 'parede' ? BONE : [c, '#ffffff'], 22, 1.1, ev.pos.y, 6.3); this.glint(ev.pos, c); this.addShake(ev.id === 'terra_firme' || ev.id === 'trono_branco' ? 0.45 : 0.2, ev.pos); }
        break;
      }
      case 'status': fx.rise({ ...ev.pos, y: ev.pos.y + 0.6 }, STATUS_COLOR[ev.status], 26); fx.ringBurst(ev.pos, 1.6, STATUS_COLOR[ev.status]); break;
      case 'skill': fx.rise(p.pos, CLASSES[w.save.hero.classId!].color, 16); break;
      case 'charged': fx.pop({ x: ev.pos.x, y: ev.pos.y + 1.3, z: ev.pos.z }, '#ffffff', 2.6, 0.2); fx.rise(ev.pos, CLASSES[w.save.hero.classId!].color, 18); break;
      case 'flask': fx.rise(ev.pos, '#8BE0A8', 26); break;
      case 'loot': fx.rise(ev.pos, '#F7E3A1', ev.chest ? 40 : 14); break;
      case 'break': this.level?.breakProp(ev.prop); fx.debris(ev.pos, ev.piece.startsWith('pillar') ? '#a8b4c0' : '#b08a62'); if (ev.piece.startsWith('pillar')) this.addShake(0.4); break;
      case 'opened': { const d = w.level.doors.find((x) => x.id === ev.door)!; if (d.type === 'segredo') { fx.debris({ x: d.x, y: d.y + 1, z: d.z }, '#a8b4c0'); fx.debris({ x: d.x, y: d.y + 2, z: d.z }, '#a8b4c0'); this.addShake(0.3); } break; }
      case 'rest': fx.ringBurst(p.pos, 4, '#ffd98a', 0.9); fx.rise(p.pos, '#ffd98a', 40, 1.6); this.syncEnemies(); break;
      case 'boss':
        if (ev.id === 'catraca' && (ev.phase === 'two' || ev.phase === 'three')) {
          // Segunda conta: ela acelera e as rodas acendem. Última: as que sobraram se partem.
          const v = [...this.enemies.values()].find((x) => x.e.def.boss), last = ev.phase === 'three';
          if (v) { if (v.c) v.c.heat = last ? 1.9 : 1.4; const at = { x: v.e.pos.x, y: v.e.pos.y + 1.7, z: v.e.pos.z }; fx.ringBurst(v.e.pos, last ? 8 : 6, TALLY, 0.9); fx.shatter(at, 0, BONE, last ? 60 : 30, 1.5, v.e.pos.y, 6.3); fx.rise(v.e.pos, TALLY, 50, 1.6); this.glint(at, TALLY); this.addShake(0.7); }
        } else if (ev.phase === 'two') {
          const v = [...this.enemies.values()].find((x) => x.e.def.boss);
          if (v?.c?.rig.shape) this.dropMask(v);
          else if (v?.mask) { const at = new Vector3(); v.mask.getWorldPosition(at); v.mask.visible = false; fx.sparks(at, v.e.yaw, '#dfe6f5', 40, 1.4); }
          if (v?.c?.life) { v.c.heat = 1.45; v.c.setGlow('#ff4a1c'); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; fx.blaze({ x: v.e.pos.x + Math.cos(a) * 2.1, y: v.e.pos.y, z: v.e.pos.z + Math.sin(a) * 2.1 }, 1.5 + (i % 2) * 0.5, (i % 3) * 0.07); } fx.shatter({ x: v.e.pos.x, y: v.e.pos.y + 1.4, z: v.e.pos.z }, 0, EMBER, 40, 1.4, v.e.pos.y, 6.3); fx.scorch(v.e.pos, 7, 2.2); }
          if (v) { fx.ringBurst(v.e.pos, 6, '#FF3B4E', 0.9); this.addShake(0.8); v.c?.setRim('#ff4a3c', 1.2); }
        }
        if (ev.phase === 'intro') { const e = w.enemies.find((x) => x.def.boss); if (e) this.cinematic = { until: this.time + 3.4, id: e.id }; }
        if (ev.phase === 'down') { this.addShake(1); if (ev.id === 'catraca') { const e = w.enemies.find((x) => x.def.boss); if (e) for (let i = 0; i < 5; i++) fx.shatter({ x: e.pos.x, y: e.pos.y + 0.6 + i * 0.4, z: e.pos.z }, i, BONE, 18, 1.2, e.pos.y, 6.3); } }
        break;
      case 'elite': fx.ringBurst(ev.pos, 5, '#FFC24A', 0.8); this.addShake(0.6); break;
      case 'bones': fx.shatter({ ...ev.pos, y: ev.pos.y + 0.8 }, 0, BONE, 16, 0.8, ev.pos.y, 6.3); break;
      case 'rise': fx.ringBurst(ev.pos, 1.4, TALLY, 0.5); fx.rise(ev.pos, TALLY, 22, 0.7); this.syncEnemies(); break;
      case 'bless': fx.rise(ev.pos, '#ffd98a', 14); break;
      case 'wheelLost': { const at = { ...ev.pos, y: ev.pos.y + 1.9 }; fx.shatter(at, 0, BONE, 30, 1.5, ev.pos.y, 6.3); fx.pop(at, TALLY, 4, 0.3); this.glint(at, TALLY); this.addShake(0.5); break; }
      case 'trap': fx.shatter({ ...ev.pos, y: ev.pos.y + 0.3 }, 0, STONE, 8, 0.7, ev.pos.y, 6.3); this.addShake(0.18, ev.pos); break;
      case 'zoneHit': {
        if (ev.look === 'espadas') { fx.blade(ev.pos, '#bfeaff'); fx.ringBurst(ev.pos, 1.2, '#bfeaff', 0.35); break; }
        if (ev.look === 'jardim' || ev.look === 'nevoa') { fx.ringBurst(ev.pos, ev.radius, ev.look === 'jardim' ? '#9fe0ff' : '#8fe04a', 0.6, false); break; }
        fx.ringBurst(ev.pos, ev.radius, '#ff9a3a', 0.5);
        if (!ev.last) break;
        for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; fx.blaze({ x: ev.pos.x + Math.cos(a) * ev.radius * 0.6, y: ev.pos.y, z: ev.pos.z + Math.sin(a) * ev.radius * 0.6 }, 1.8, (i % 3) * 0.05); }
        fx.shatter({ ...ev.pos, y: ev.pos.y + 0.4 }, 0, EMBER, 36, 1.5, ev.pos.y, 6.3); fx.scorch(ev.pos, ev.radius * 2); this.glint(ev.pos, '#ff8a3a'); this.addShake(0.55, ev.pos);
        break;
      }
      default: break;
    }
  }
  /** Cravo arranca a máscara: ela sai da cabeça, cai girando e fica no chão até o fim da luta. */
  private dropMask(v: EnemyView) {
    const c = v.c!, made = looseMask('cravo');
    if (!made) return;
    c.detail(this.quality === 0, false);
    const mesh = new Mesh(made.geo, sculptedMaterial(made.map)), line = new Mesh(made.geo, inkMaterial), g = new Group(), pivot = new Vector3();
    // O giro é em volta do centro da máscara, não dos pés.
    made.geo.computeBoundingBox();
    const box = made.geo.boundingBox!.makeEmpty(), p = made.geo.getAttribute('position'), ix = made.geo.index!, q = new Vector3();
    for (let i = 0; i < ix.count; i++) box.expandByPoint(q.fromBufferAttribute(p, ix.getX(i)));
    box.getCenter(pivot);
    mesh.add(line); mesh.position.copy(pivot).negate(); mesh.castShadow = true; mesh.frustumCulled = line.frustumCulled = false; g.add(mesh);
    c.root.updateMatrixWorld(true);
    new Matrix4().multiplyMatrices(c.bone('head').matrixWorld, made.head).multiply(new Matrix4().makeTranslation(pivot)).decompose(g.position, g.quaternion, g.scale);
    this.effects.sparks(g.position, v.e.yaw, '#dfe6f5', 40, 1.4);
    this.scene.add(g);
    this.fallen = { g, floor: v.e.pos.y + 0.11 * g.scale.y, vel: new Vector3(Math.sin(v.e.yaw + 0.7) * 1.6, 3.4, Math.cos(v.e.yaw + 0.7) * 1.6), spin: 7 };
  }
  private updateMask(dt: number) {
    const f = this.fallen;
    if (!f || f.spin <= 0) return;
    f.vel.y -= 13 * dt; f.g.position.addScaledVector(f.vel, dt); f.g.rotateX(-f.spin * dt); f.g.rotateZ(f.spin * 0.4 * dt);
    if (f.g.position.y > f.floor) return;
    f.g.position.y = f.floor; f.vel.y *= -0.32; f.vel.x *= 0.55; f.vel.z *= 0.55; f.spin *= 0.5;
    if (Math.abs(f.vel.y) > 0.5) return;
    // Repouso: deitada, com a fenda para cima.
    f.spin = 0; f.g.rotation.set(-Math.PI / 2 + 0.12, 0, f.g.rotation.y);
  }
  private crack(pos: V3, yaw: number, len: number) {
    for (let i = 1; i <= 6; i++) { const d = (i / 6) * len; const at = { x: pos.x + Math.sin(yaw) * d, y: pos.y, z: pos.z + Math.cos(yaw) * d }; this.effects.debris(at, '#c4b8a8'); this.effects.scorch(at, 2.1); this.effects.blaze(at, 1.1 + (i % 2) * 0.5 + i * 0.1, i * 0.035); this.effects.shatter({ ...at, y: at.y + 0.2 }, yaw, i % 2 ? STONE : EMBER, 6, 1.1, at.y, 6.3); }
    this.glint({ x: pos.x + Math.sin(yaw) * len * 0.5, y: pos.y + 1, z: pos.z + Math.cos(yaw) * len * 0.5 }, '#ff7a2f');
  }
  /** Brilho branco nos golpes que se defendem; losango vermelho nos que só a esquiva resolve. */
  private mark(v: EnemyView, kind: string, ms: number) {
    v.mark.clear();
    const bad = kind === 'unblockable';
    const g = new Mesh(new RingGeometry(bad ? 0.2 : 0, bad ? 0.34 : 0.17, 4), new MeshBasicMaterial({ color: bad ? '#FF3B4E' : '#ffffff', transparent: true, depthTest: false, fog: false }));
    g.renderOrder = 9;
    v.mark.add(g);
    const s = glow(bad ? '#FF3B4E' : kind === 'heavy' ? '#ffb27a' : '#ffffff', bad ? 2 : 0.9, bad ? 1 : 0.6);
    (s.material as SpriteMaterial).depthTest = false;
    v.mark.add(s);
    v.mark.userData = { t: 0, ms: bad ? ms : 260 };
  }
  addShake(n: number, at?: V3) {
    const p = this.world?.player.pos;
    const k = at && p ? clamp(1 - dist2d(at, p) / 14, 0, 1) : 1;
    this.shake = Math.min(1, Math.max(this.shake, n * k));
  }

  // --- Quadro ---
  render(dt: number, alpha: number, look: { x: number; y: number }, simDt = dt) {
    const w = this.world;
    if (!w || !this.hero) return;
    this.time += dt;
    this.syncEnemies();
    this.frustum.setFromProjectionMatrix(this.frustumMatrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
    this.updateHero(simDt, alpha); this.updateGhosts(simDt, alpha);
    this.zones.update(w.zones, alpha, this.time); this.shell.update(w.player, this.hero.root.position, this.time);
    for (const v of this.enemies.values()) this.updateEnemy(v, simDt, alpha);
    for (const [id, n] of this.npcs) {
      const near = dist2d(n.c.root.position, w.player.pos) < 5;
      const want = near ? yawTo(n.c.root.position, w.player.pos) : n.yaw;
      n.c.root.rotation.y += angleDiff(n.c.root.rotation.y, want) * Math.min(1, dt * 4);
      if (n.c.life) n.c.life.look = near ? this.gaze(this.hero, this.prey) : null;
      n.c.play(id === 'npc_bento' && !near ? 'Interact' : 'Idle', 0.3, 0.8);
      n.c.root.visible = !!this.level?.visible.has(n.room);
      if (n.c.root.visible) n.c.update(dt);
    }
    this.updateWolves(alpha);
    this.updateMask(simDt);
    this.effects.projectiles(w.projectiles, alpha);
    this.effects.update(simDt);
    this.level!.update(dt, this.time, this.camera.position);
    this.updateCamera(dt, look);
    this.delta = dt; this.effects.chips.eye.copy(this.camera.position); this.ambience(simDt);
    this.updateLights();
    this.updateMarks(dt);
    this.renderer.info.reset();
    if (this.composer && this.quality === 2) this.composer.render(dt); else this.renderer.render(this.scene, this.camera);
    this.drawCalls = this.renderer.info.render.calls; this.triangles = this.renderer.info.render.triangles;
    this.adapt(dt * 1000);
  }
  private locate(a: ActorBase, o: Object3D, alpha: number) {
    o.position.set(lerp(a.prev.x, a.pos.x, alpha), lerp(a.prev.y, a.pos.y, alpha), lerp(a.prev.z, a.pos.z, alpha));
    o.rotation.y = a.prevYaw + angleDiff(a.prevYaw, a.yaw) * alpha;
  }
  private eyes = new Vector3(); private prey = new Vector3();
  /** O rosto de outra personagem, para o olhar acompanhar. */
  private gaze(c: Character | null | undefined, out: Vector3) { return c ? c.bone('head').getWorldPosition(out) : null; }
  /** O gesto de quem joga, no corpo dele ou no de uma sombra. */
  private gesture(c: Character, dt: number, real: boolean) {
    const w = this.world!, p = w.player, act = p.act, idle = c.load === 'foice' && p.lock === null ? 'Idle' : w.stats.fam.idle;
    if (act?.type === 'attack') {
      const a = act.atk, t = act.charging > 0 ? c.ready(a.windup, a.active) * 0.99 : act.t;
      c.attack(a.clip, t, a.windup, a.active, a.recovery, `${a.id}:${act.combo}`, a.id);
      if (real && act.charging > 0 && Math.random() < 0.5) this.effects.rise(p.pos, CLASSES[w.save.hero.classId!].color, 1);
    } else if (act?.type === 'dodge') c.pose({ f: 'Dodge_Forward', b: 'Dodge_Backward', l: 'Dodge_Left', r: 'Dodge_Right' }[act.dir], act.t / DODGE_MS, 'dodge', 0.04);
    else if (act?.type === 'flask') c.pose('Use_Item', act.t / 1100, 'flask');
    else if (act?.type === 'item') c.attack('Throw', act.t, 220, 60, 240, 'item');
    else if (act?.type === 'hit') c.pose(act.heavy ? 'Hit_B' : 'Hit_A', act.t / act.dur, 'hit', 0.04);
    else if (act?.type === 'guardbreak') c.pose('Hit_B', act.t / 1200, 'gb', 0.05);
    else if (act?.type === 'interact') c.pose('Interact', act.t / act.dur, 'interact');
    else if (act?.type === 'crit') c.attack(w.stats.fam.heavyClip, act.t, 420, 100, 530, 'crit', 'critico');
    else if (act?.type === 'rest') { c.pose('Sit_Floor_Down', Math.min(1, act.t / 900), 'rest', 0.2); if (real) act.t += dt * 1000; }
    else if (act?.type === 'dead') c.pose('Death_A', Math.min(1, act.t / (c.life ? 1250 : 900)), 'dead', 0.08);
    else {
      c.clearPose();
      const dx = p.pos.x - p.prev.x, dz = p.pos.z - p.prev.z, still = p.speed < 0.2 || Math.hypot(dx, dz) < 0.004;
      if (still) c.play(p.guarding ? 'Blocking' : idle, p.guarding ? 0.08 : 0.18);
      else c.travel(p.speed, angleDiff(p.yaw, Math.atan2(dx, dz)), p.guarding);
    }
  }
  private updateGhosts(dt: number, alpha: number) {
    const w = this.world!, p = w.player, n = p.clones?.count ?? 0;
    if (this.ghosts.length > n) for (const c of this.ghosts.splice(n)) { this.effects.rise(c.root.position, '#8a5cff', 18); c.dispose(); }
    while (this.ghosts.length < n) {
      const c = makeHero(wornBy(w.save), w.stats.family, w.save.hero.look);
      c.setRim('#8a5cff', 2.6); c.setGlow('#a77bff'); c.detail(true); c.fade = 0.24; for (const m of c.materials) m.u.tint.value.set('#4a3a78'); c.rig.mesh.castShadow = false;
      this.scene.add(c.root); this.ghosts.push(c);
    }
    this.ghosts.forEach((c, i) => {
      // Uma de cada lado, meio passo atrás; a terceira cobre as costas.
      const [side, back] = ([[-1.05, 0.45], [1.05, 0.45], [0, 1.25]] as const)[i % 3]!;
      this.locate(p, c.root, alpha);
      const a = c.root.rotation.y; c.root.position.x += Math.cos(a) * side - Math.sin(a) * back; c.root.position.z += -Math.sin(a) * side - Math.cos(a) * back;
      this.gesture(c, dt, false); c.update(p.freeze > 0 ? 0.0001 : dt);
      c.root.visible = this.dist > 0.95;
      if (Math.random() < 0.12) this.effects.rise(c.root.position, '#8a5cff', 1, 0.3);
    });
  }
  private updateHero(dt: number, alpha: number) {
    const w = this.world!, p = w.player, c = this.hero!, act = p.act;
    this.locate(p, c.root, alpha);
    const frozen = p.freeze > 0;
    this.gesture(c, dt, true);
    if (c.life) c.life.look = this.gaze(p.lock !== null && w.alive(p.lock) ? this.enemies.get(p.lock)?.c : null, this.eyes);
    c.update(frozen ? 0.0001 : dt);
    const inv = act?.type === 'dodge' && act.t > 40 && act.t < w.stats.dodgeInvulnEnd;
    for (const m of c.materials) m.u.rimPower.value = inv ? 2.4 : p.counter ? 3 : p.buffs.desperta || p.buffs.montanha || p.ambush ? 2 : 0.95;
    if (p.mending && Math.random() < 0.4) this.effects.rise(p.pos, '#ffe9a8', 1, 0.5);
    if ((p.buffs.brado || p.buffs.desperta || p.buffs.montanha || p.buffs.vento || p.stored > 0.05 || p.counter || p.coldBlood) && Math.random() < 0.3) this.effects.rise(p.pos, CLASSES[w.save.hero.classId!].color, 1);
    if (p.energy >= w.stats.maxEn * 0.99 && w.save.hero.classId && Math.random() < 0.12) this.effects.rise(p.pos, w.stats.energyKind === 'aura' ? '#FFC24A' : '#58B7FF', 1);
    this.runeMark.visible = !!p.rune;
    if (p.rune) { this.runeMark.position.set(p.rune.x, p.rune.y + 0.1, p.rune.z); this.runeMark.rotation.y = this.time; }
  }
  private updateEnemy(v: EnemyView, dt: number, alpha: number) {
    const { e, c } = v, w = this.world!;
    const o = c?.root ?? v.dummy!;
    this.locate(e, o, alpha);
    const far = dist2d(e.pos, w.player.pos);
    this.ball.center.set(e.pos.x, e.pos.y + e.height / 2, e.pos.z); this.ball.radius = e.height * 0.9 + 0.6;
    o.visible = (far < 9 || !!this.level?.visible.has((roomAt(w.level, e.pos.x, e.pos.z) ?? e.spawnRoom).id)) && this.frustum.intersectsSphere(this.ball);
    if (o.visible && far > 34 && !e.def.boss) o.visible = false;
    if (c?.life && !e.def.boss) c.detail(this.quality === 0 || far > 15);
    if (c) { c.rig.mesh.castShadow = far < 13; c.rig.outline.visible = far < (this.quality ? 18 : 11) && v.dead === 0; }
    if (e.lift > 0) o.position.y += Math.sin((e.lift / 900) * Math.PI) * 2.2;
    if (e.freeze > 0) { o.position.x += (Math.random() - 0.5) * 0.07; o.position.z += (Math.random() - 0.5) * 0.07; }
    if (!c) { if (v.dummy) v.dummy.rotation.z = Math.sin(this.time * 18) * 0.12 * clamp(e.freeze / 50, 0, 1); return; }
    v.wheels?.update(o.position, this.time, o.visible && v.dead < 1.2);
    if (!o.visible) return;
    this.tone(v);
    const d = e.def;
    switch (e.state) {
      case 'asleep': c.pose('Skeletons_Awaken_Floor', 0, 'sleep', 0); break;
      case 'notice':
        if (e.t < -360 && !d.boss && !d.elite && (e.raised || e.def.walk === 'Walking_D_Skeletons')) c.pose(c.life && e.raised ? 'brota' : 'Skeletons_Awaken_Floor', 1 + e.t / 1100, 'wake', 0.05);
        else { c.clearPose(); c.play(d.boss ? 'Taunt' : d.idle, 0.2); }
        break;
      case 'attack': { const r = e.run!, a = r.steps[r.step]!; c.attack(a.clip, r.t, a.windup, a.active, r.step + 1 < r.steps.length ? a.recovery * 6 : a.recovery, `${r.move.id}:${r.step}`, a.id); break; }
      case 'stagger': c.pose('Hit_A', clamp(1 + e.t / 400, 0, 1), 'stagger', 0.04); break;
      case 'broken': if (c.life) { c.clearPose(); c.play('ajoelhado', 0.12); } else c.pose('Lie_Down', 0.1 + 0.08 * Math.sin(this.time * 5), 'broken', 0.12); break;
      case 'stuck': c.pose(c.life ? 'salto' : '2H_Melee_Attack_Stab', (c.life ? 0.5 : 0.42) + 0.03 * Math.sin(this.time * 16), 'stuck', 0.12); break;
      case 'phase': c.pose('Taunt', Math.min(1, e.t / (d.phases?.[e.phase - 2]?.pause ?? 1500)), 'phase', 0.1); break;
      case 'bones': {
        // Desaba em pedaços, fica no chão e, perto do fim, começa a se juntar.
        const left = d.revive!.ms - e.t; v.bones = true;
        if (left > 900) c.pose(d.death, Math.min(1, e.t / 700), 'bones', 0.08); else { c.pose('Skeletons_Awaken_Floor', 0.12 * (1 - left / 900), 'mend', 0.35); o.position.x += Math.sin(this.time * 60) * 0.02; }
        if (Math.random() < 0.25 + 0.5 * clamp(1 - left / 1500, 0, 1)) this.effects.rise(e.pos, TALLY, 1, 0.5);
        break;
      }
      case 'dead': {
        c.pose(d.death, v.bones ? 1 : Math.min(1, e.t / 1100), 'dead', 0.08);
        v.dead += dt;
        c.fade = clamp((v.dead - (d.boss ? 2.4 : 1.3)) / 1.1, 0, 1);
        if (v.dead > (d.boss ? 3.6 : 2.5)) { c.root.visible = false; return; }
        break;
      }
      default:
        v.bones = false; c.clearPose();
        if (e.speed > 0.2) { const dx = e.pos.x - e.prev.x, dz = e.pos.z - e.prev.z; c.travel(e.speed, Math.hypot(dx, dz) > 0.002 ? angleDiff(e.yaw, Math.atan2(dx, dz)) : 0, false, d.walk); } else c.play(d.idle, 0.25, 0.9 + v.seed * 0.2);
    }
    if (c.life) c.life.look = e.state === 'dead' || e.state === 'asleep' || e.state === 'bones' ? null : this.gaze(this.hero, this.prey);
    const iced = !!e.status.gelo && e.status.gelo.activeMs > 0;
    c.update(e.freeze > 0 || (iced && e.state === 'stagger') ? 0.0001 : dt * (e.slow.ms > 0 ? 1 - e.slow.amount : 1));
    if (e.status.queimadura && e.status.queimadura.activeMs > 0 && Math.random() < 0.4) this.effects.rise(e.pos, '#FF7A2F', 1, e.radius);
    if (iced && Math.random() < 0.3) this.effects.drift(e.pos, '#cdeeff', e.radius + 0.2, 0.06);
    if (e.status.veneno && e.status.veneno.activeMs > 0 && Math.random() < 0.4) this.effects.rise(e.pos, '#A8FF5A', 1, e.radius);
    if (e.linked > 0 && e.hp > 0) this.thread(e);
    if (e.state === 'broken' && Math.random() < 0.3) this.effects.rise({ x: e.pos.x, y: e.pos.y + e.height * 0.7, z: e.pos.z }, '#FFC24A', 1, 0.3);
  }
  /** O contorno conta o estado: gelo, bênção, erguido, chefe. Só mexe no material quando muda. */
  private tone(v: EnemyView) {
    const e = v.e, d = e.def, ice = !!e.status.gelo && e.status.gelo.activeMs > 0;
    const tone = ice ? 'gelo' : e.blessed.ms > 0 ? 'bencao' : e.raised ? 'erguido' : d.id === 'catraca' ? `catraca${e.phase}` : d.id === 'cravo' && e.phase > 1 ? 'cravo2' : d.boss || d.elite ? 'chefe' : 'comum';
    if (tone === v.tone) return;
    v.tone = tone;
    const [color, power] = ({ gelo: ['#aee8ff', 2.6], bencao: ['#ffd98a', 1.3], erguido: [TALLY, 1], catraca1: ['#b7ffd0', 0.7], catraca2: [TALLY, 1.1], catraca3: ['#ffd98a', 1.3], cravo2: ['#ff4a3c', 1.2], chefe: ['#ff8f6b', 0.8], comum: ['#9fc7ff', 0.42] } as Record<string, [string, number]>)[tone]!;
    v.c!.setRim(color, power);
  }
  /** Costura: fagulhas correndo entre quem está ligado. */
  private thread(e: Enemy) {
    if (Math.random() > 0.5) return;
    const other = this.world!.enemies.find((o) => o.id > e.id && o.linked > 0 && o.hp > 0) ?? this.world!.enemies.find((o) => o.id !== e.id && o.linked > 0 && o.hp > 0);
    if (!other) return;
    const k = Math.random(); this.effects.rise({ x: lerp(e.pos.x, other.pos.x, k), y: lerp(e.pos.y, other.pos.y, k) + 0.3, z: lerp(e.pos.z, other.pos.z, k) }, '#D66BFF', 1, 0.1);
  }
  private updateWolves(alpha: number) {
    const w = this.world!;
    for (const [id, g] of this.wolves) if (!w.wolves.some((x) => x.id === id)) { this.effects.rise(g.position, '#8a7bff', 20); g.removeFromParent(); this.wolves.delete(id); }
    for (const x of w.wolves) {
      let g = this.wolves.get(x.id);
      if (!g) { g = makeWolf(); this.wolves.set(x.id, g); this.scene.add(g); }
      g.position.set(lerp(x.prev.x, x.pos.x, alpha), x.pos.y, lerp(x.prev.z, x.pos.z, alpha)); g.rotation.y = x.yaw;
      const pace = Math.min(1, Math.hypot(x.pos.x - x.prev.x, x.pos.z - x.prev.z) * 12); runWolf(g, this.time, pace);
      if (Math.random() < 0.3) this.effects.rise(x.pos, '#6b5aa8', 1, 0.4);
    }
  }
  private updateMarks(dt: number) {
    for (const v of this.enemies.values()) {
      if (!v.mark.children.length) continue;
      const u = v.mark.userData as { t: number; ms: number };
      u.t += dt * 1000;
      const k = u.t / u.ms;
      if (k >= 1 || v.e.hp <= 0) { v.mark.clear(); continue; }
      const o = v.c?.root ?? v.dummy!;
      v.mark.position.set(o.position.x, o.position.y + v.e.height * 1.12 + 0.15, o.position.z);
      v.mark.quaternion.copy(this.camera.quaternion);
      const s = u.ms > 300 ? 1.25 - Math.min(0.25, k * 2) + Math.sin(k * 30) * 0.05 : Math.sin(Math.PI * k) * 1.5;
      v.mark.scale.setScalar(s);
    }
    const w = this.world!, t = w.alive(w.player.lock);
    this.lockMark.visible = !!t && !this.cinematic;
    if (t) { const o = this.enemies.get(t.id); const at = (o?.c?.root ?? o?.dummy)?.position; if (at) this.lockMark.position.set(at.x, at.y + t.height * 0.58, at.z); this.lockMark.quaternion.copy(this.camera.quaternion); this.lockMark.scale.setScalar(clamp(this.camera.position.distanceTo(this.lockMark.position) / 6, 0.7, 2.2)); }
  }
  private updateCamera(dt: number, look: { x: number; y: number }) {
    const w = this.world!, p = w.player, target = w.alive(p.lock), h = this.hero!.root.position;
    if (this.cinematic) {
      const e = w.enemies.find((x) => x.id === this.cinematic!.id);
      if (!e || this.time > this.cinematic.until) this.cinematic = null;
      else {
        const k = 1 - (this.cinematic.until - this.time) / 3.4, a = e.yaw + 0.5 - k * 0.5;
        this.camera.position.set(e.pos.x + Math.sin(a) * (4.6 - k), e.pos.y + 1.1 + k * 0.9, e.pos.z + Math.cos(a) * (4.6 - k));
        this.camera.lookAt(e.pos.x, e.pos.y + 1.9, e.pos.z);
        this.yaw = yawTo(p.pos, e.pos);
        return;
      }
    }
    this.yaw -= look.x; this.pitch = clamp(this.pitch + look.y, -0.45, 1.15);
    const boss = !!target?.def.boss;
    if (target) {
      const want = yawTo(h, target.pos), k = 1 - Math.exp(-dt * 7);
      this.yaw += angleDiff(this.yaw, want) * k;
      this.pitch += ((boss ? 0.3 : 0.38) - this.pitch) * k * 0.6;
    }
    const soft = 1 - Math.exp(-dt * 4);
    this.lift += ((boss ? 0.6 : target ? 0.25 : 0) - this.lift) * soft; this.away += ((boss ? 1.2 : target ? 0.4 : 0) - this.away) * soft;
    const f = 1 - Math.exp(-dt * 16);
    this.focus.x += (h.x - this.focus.x) * f; this.focus.z += (h.z - this.focus.z) * f; this.focus.y += (h.y + 1.75 + this.lift - this.focus.y) * f;
    const cp = Math.cos(this.pitch), dir = { x: -Math.sin(this.yaw) * cp, y: Math.sin(this.pitch), z: -Math.cos(this.yaw) * cp };
    // Aproximação imediata contra parede; o retorno leva cerca de 300 ms.
    const free = Math.max(0.6, w.physics.cameraDistance({ x: this.focus.x, y: this.focus.y, z: this.focus.z }, dir, 5.2 + this.away));
    this.dist = free < this.dist ? free : this.dist + (free - this.dist) * (1 - Math.exp(-dt * 9));
    this.camera.position.set(this.focus.x + dir.x * this.dist, this.focus.y + dir.y * this.dist, this.focus.z + dir.z * this.dist);
    this.camera.lookAt(this.focus);
    this.hero!.root.visible = this.dist > 0.95;
    this.shake = Math.max(0, this.shake - dt * 2.6);
    const s = this.shake * this.shake * 0.35 * settings.value.shake;
    if (s > 0.0005) { this.camera.position.x += (Math.random() - 0.5) * s; this.camera.position.y += (Math.random() - 0.5) * s; this.camera.position.z += (Math.random() - 0.5) * s; }
  }
  /** Clarão rápido que ilumina quem está perto do golpe. */
  private glint(pos: V3, color: string) { this.flare.pos.set(pos.x, pos.y + 0.3, pos.z); this.flare.color.set(color); this.flare.t = settings.value.reduceFlash ? 0 : 1; }
  private flare = { pos: new Vector3(), color: new Color(), t: 0 };
  /** A arena de Cravo: brasa subindo das grades e em volta dele. */
  private ambience(dt: number) {
    const w = this.world!, lv = this.level!, fx = this.effects, k = fx.particles.budget * dt * 60;
    if (lv.pits.length && lv.visible.has('P12')) for (const g of lv.pits) if (Math.random() < 0.05 * k && dist2d(g, w.player.pos) < 16) {
      if (Math.random() < 0.25) fx.drift(g, '#ff7a2f', 1, 0.05); else fx.rise(g, Math.random() < 0.5 ? '#ff7a2f' : '#ffc45a', 1, 1.2);
    }
    for (const v of this.enemies.values()) if (v.e.def.id === 'cravo' && v.c?.life && v.e.hp > 0 && v.c.root.visible) {
      const hot = v.c.heat;
      if (Math.random() < 0.10 * k * hot) fx.drift(v.e.pos, EMBER[Math.floor(Math.random() * 3)]!, 1.0, 0.08 * hot);
      if (Math.random() < 0.22 * k * hot) fx.rise({ x: v.e.pos.x, y: v.e.pos.y + 1.2, z: v.e.pos.z }, '#ff8a3a', 1, 0.8);
    } else if (v.e.def.id === 'catraca' && v.e.hp > 0 && v.e.phase > 1 && v.c?.root.visible) {
      if (Math.random() < 0.08 * k * v.e.phase) fx.drift(v.e.pos, BONE[Math.floor(Math.random() * 3)]!, 1.1, 0.07);
      if (Math.random() < 0.12 * k * v.e.phase) fx.rise(v.e.pos, TALLY, 1, 1);
    }
  }
  private updateLights() {
    const warm: Record<string, [string, string]> = { cravo: ['#ff7a35', '#ff5426'], catraca: ['#8fe8b0', '#8fe8b0'] };
    const p = this.world!.player.pos;
    this.sun.position.set(p.x + 5, p.y + 17, p.z - 6); this.sun.target.position.set(p.x, p.y, p.z);
    const n = [1, 2, 4][this.quality]!;
    const near = this.level!.torches.filter((t) => t.flame.visible).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    this.lamps.forEach((l, i) => {
      const t = near[i];
      if (!t || i >= n) { l.intensity = 0; return; }
      l.position.copy(t.flame.position); l.color.set(t.flame.userData.cold ? '#8fd0ff' : '#ffb566');
      l.intensity = 14 * clamp(1.4 - Math.hypot(t.x - p.x, t.z - p.z) / 11, 0, 1);
    });
    // As últimas lâmpadas são emprestadas: o calor de Cravo no chão e o clarão do golpe. Não somam luz nova à cena.
    const boss = [...this.enemies.values()].find((v) => v.e.def.id in warm && v.c?.life && v.c.root.visible && v.dead < 1.5);
    let last = n - 1;
    if (boss && dist2d(boss.e.pos, p) < 18) { const l = this.lamps[last]!, a = yawTo(boss.e.pos, this.camera.position); l.position.set(boss.e.pos.x + Math.sin(a) * 1.5, boss.e.pos.y + 1.25, boss.e.pos.z + Math.cos(a) * 1.5); l.color.set(warm[boss.e.def.id]![boss.c!.heat > 1.2 ? 1 : 0]!); l.intensity = (boss.e.def.id === 'cravo' ? 8 : 5) * boss.c!.heated * clamp((Math.hypot(l.position.x - p.x, l.position.z - p.z) - 0.4) / 2, 0.12, 1); if (last > 0) last--; }
    if (this.flare.t > 0) { const l = this.lamps[last]!; l.position.copy(this.flare.pos).lerp(this.camera.position, 0.12); l.position.y += 0.9; l.color.copy(this.flare.color); l.intensity = 15 * this.flare.t ** 2; this.flare.t -= this.delta / 0.16; }
  }
  private delta = 0;
  /** Posição na tela, para a interface; null se estiver atrás da câmera. */
  project(pos: V3, up = 0): { x: number; y: number } | null {
    const v = new Vector3(pos.x, pos.y + up, pos.z).project(this.camera);
    return v.z > 1 ? null : { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight };
  }
}
