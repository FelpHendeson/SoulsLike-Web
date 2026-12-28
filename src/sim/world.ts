import { ENEMIES } from '../data/enemies';
import { BOSS_LOOT, KEY_DOORS, SPAWNS, type Grant, type SpawnPoint } from '../data/placements';
import { CONSUMABLES, FLASK, KEYS } from '../data/items';
import type { Attack, EnemyDef, HitShape, StatusId } from '../data/types';
import { WEAPONS } from '../data/weapons';
import { angleDiff, clamp, DEG, dist2d, hash, Rng, v3, yawTo, type V3 } from './math';
import { type Door, floorAt, inRoom, type Level, type PlacedLoot, type PlacedPoint, type Prop, type Room, roomAt } from './level';
import { type Collider, Physics } from './physics';
import { computeStats, finalDamage, mitigated, refreshSkills, type Stats } from './rules';
import type { Save } from './save';
import type { ActorBase, Enemy, Id, Intent, Player, Projectile, SimEvent, Trap, Wolf, Zone, ZoneSpec } from './types';
import { updatePlayer } from './player';
import { updateEnemy } from './ai';

export const STEP = 1000 / 60;
const GRAVITY = 18;
/** Quanto dura cada estado ativo. */
const STATUS_MS: Record<StatusId, number> = { queimadura: 5000, gelo: 6000, veneno: 12000, corte: 15000 };
/** Placas de espinhos: um ciclo de 2 s, com um tranco antes de subir. */
export const TRAP = { cycle: 2000, warn: 1050, up: 1500, damage: 0.3 };
/** Chefe e elite não voam, não congelam e não são puxados. */
export const big = (e: Enemy) => !!(e.def.boss || e.def.elite);
interface Strike { spell?: boolean; yaw?: number; crit?: boolean; projectile?: boolean; quiet?: boolean; charged?: boolean; echo?: boolean }

export type Interactable =
  | { type: 'loot'; loot: PlacedLoot; pos: V3; label: string }
  | { type: 'point'; point: PlacedPoint; pos: V3; label: string }
  | { type: 'door'; door: Door; pos: V3; label: string }
  | { type: 'meada'; pos: V3; label: string };

/** Estado inteiro de uma zona. Não conhece tela, som nem navegador. */
export class World {
  readonly physics: Physics;
  readonly player: Player;
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  wolves: Wolf[] = [];
  zones: Zone[] = [];
  traps: Trap[];
  props: Prop[];
  events: SimEvent[] = [];
  stats: Stats;
  time = 0;
  /** Mundo a 35% depois de uma esquiva perfeita. */
  slowMs = 0;
  rng: Rng;
  bossActive: Enemy | null = null;
  lastEnemyAttack: { atk: Attack; id: Id } | null = null;
  room: Room;
  nearest: Interactable | null = null;
  private nextId = 1;
  private queue: { ms: number; run: () => void }[] = [];
  private propBody = new Map<string, Collider>();
  private doorBody = new Map<string, Collider>();

  constructor(readonly level: Level, readonly save: Save, seed = hash(save.id) ^ save.stats.deaths, readonly labRules?: { infiniteResources: boolean }) {
    this.rng = new Rng(seed);
    this.physics = new Physics(level);
    this.stats = computeStats(save);
    refreshSkills(save);
    this.props = level.props.filter((p) => !p.after || save.world.bossesDown.includes(p.after));
    this.traps = level.traps.map((t) => ({ ...t, hit: false }));
    for (const p of this.props) this.propBody.set(p.id, this.physics.prop(p));
    for (const d of level.doors) if (d.type !== 'livre' && d.type !== 'chefe' && !this.isOpen(d)) this.closeDoor(d);
    const start = this.startPoint();
    this.room = roomAt(level, start.pos.x, start.pos.z) ?? level.rooms[level.spawn]!;
    const s = this.stats;
    this.player = {
      kind: 'player', id: 0, ...this.base(start.pos, start.yaw, 0.4, 1.8), hp: s.maxHp,
      stamina: s.maxSt, energy: s.maxEn, sinceSpend: 9999, sinceHurt: 9999, sinceAct: 0, act: null,
      guarding: false, guardT: 0, sinceParryTry: 9999, parryOpen: false, buffer: null, sprinting: false, dodgeHeld: 0, invulnerable: 0,
      comboNext: 0, comboTtl: 0, flasks: s.flaskMax, streak: 0, spellHits: 0, coldBlood: false, spellReady: true,
      cooldowns: {}, buffs: {}, counter: null, clones: null, mending: null, shell: null, stored: 0, ambush: false, link: 0, rune: null, secondChance: true, speed: 0, safe: { ...start.pos }, lock: null, lockBlind: 0,
    };
    if (s.energyKind === 'aura') this.player.energy = s.maxEn / 2;
    this.spawnEnemies();
    this.physics.refresh();
  }

  private base(pos: V3, yaw: number, radius: number, height: number): Omit<ActorBase, 'id' | 'hp'> {
    return { pos: { ...pos }, prev: { ...pos }, yaw, prevYaw: yaw, freeze: 0, radius, height, body: this.physics.capsule(pos, radius, height), push: { x: 0, z: 0 }, grounded: true };
  }
  private startPoint(): { pos: V3; yaw: number } {
    const cp = this.level.points.find((p) => p.id === this.save.world.checkpoint);
    if (cp) {
      const r = this.level.rooms[cp.room]!, c = { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
      const a = dist2d(cp.pos, c) < 0.5 ? 0 : yawTo(cp.pos, c);
      return { pos: { x: cp.pos.x + Math.sin(a) * 1.7, y: cp.pos.y, z: cp.pos.z + Math.cos(a) * 1.7 }, yaw: a + Math.PI };
    }
    return { pos: inRoom(this.level.rooms[this.level.spawn]!, [0.3, 0.5]), yaw: 90 * DEG };
  }
  emit(e: SimEvent) { this.events.push(e); }
  newId() { return this.nextId++; }
  /** Algo que acontece daqui a pouco, no tempo da simulação. */
  later(ms: number, run: () => void) { this.queue.push({ ms, run }); }

  // --- Inimigos ---
  spawnEnemies() {
    for (const e of this.enemies) this.physics.remove(e.body);
    this.enemies = [];
    this.projectiles = [];
    this.wolves = [];
    this.zones = [];
    this.queue = [];
    this.bossActive = null;
    for (const id in this.level.rooms) {
      const room = this.level.rooms[id]!;
      room.enemies.forEach((raw, i) => {
        const kind = raw.split(' ').pop()!;
        if (this.save.world.bossesDown.includes(kind) || this.save.world.flags[`elite_${kind}`]) return;
        const sp: SpawnPoint = SPAWNS[id]?.[i] ?? { at: [0.5, 0.5], yaw: 0 };
        const e = this.addEnemy(kind, inRoom(room, sp.at, 1.4), sp.yaw * DEG, room, sp.pose === 'asleep');
        if (sp.wake) e.wake = sp.wake;
      });
    }
    for (const d of this.level.doors) if (d.type === 'chefe') this.openDoor(d);
  }
  addEnemy(kind: string, pos: V3, yaw: number, room: Room, asleep = false, change: Partial<EnemyDef> = {}): Enemy {
    const base = ENEMIES[kind];
    if (!base) throw new Error(`Inimigo desconhecido: ${kind}`);
    const def = { ...base, ...change };
    const e: Enemy = {
      kind: 'enemy', id: this.newId(), def, ...this.base(pos, yaw, def.radius, 1.8 * def.scale), hp: def.hp,
      spawnRoom: room, home: { ...pos }, homeYaw: yaw, state: asleep ? 'asleep' : 'idle', t: 0, posture: 0, sincePosture: 9999,
      run: null, cooldown: 400, strafe: 1, strafeT: 0, flinches: 0, flinchT: 0, status: {}, slow: { ms: 0, amount: 0 }, lift: 0,
      aware: false, phase: 1, speed: 0, blind: 0, lastMove: null, raised: false, mended: false, blessed: { ms: 0, amount: 0 }, linked: 0, wheels: def.wheels ?? 0, wake: 3.2,
    };
    this.enemies.push(e);
    return e;
  }
  alive(id: Id | null): Enemy | null { return id === null ? null : this.enemies.find((e) => e.id === id && e.hp > 0) ?? null; }
  inCombat() { return this.enemies.some((e) => e.aware && e.hp > 0 && dist2d(e.pos, this.player.pos) < 16); }
  sees(a: ActorBase, b: ActorBase) {
    return !this.physics.blocked({ x: a.pos.x, y: a.pos.y + 1.5, z: a.pos.z }, { x: b.pos.x, y: b.pos.y + 1.2, z: b.pos.z });
  }

  /** Verdadeiro se um golpe que sai de `from` alcança o corpo do alvo sem atravessar o cenário. Basta um lado do corpo à vista. */
  reaches(from: V3, t: { pos: V3; radius: number }) {
    const yaw = yawTo(from, t.pos), side = t.radius * 0.7, a = { x: from.x, y: from.y + 1.2, z: from.z };
    return [0, side, -side].some((s) => !this.physics.blocked(a, { x: t.pos.x + Math.cos(yaw) * s, y: t.pos.y + 1.2, z: t.pos.z - Math.sin(yaw) * s }));
  }

  // --- Portas ---
  isOpen(d: Door): boolean { return d.type === 'livre' || d.type === 'chefe' ? !this.doorBody.has(d.id) : this.save.world.opened.includes(`${this.level.id}:${d.id}`); }
  private closeDoor(d: Door) {
    if (this.doorBody.has(d.id)) return;
    const [hx, hz] = d.axis === 'x' ? [0.35, 2] : [2, 0.35];
    this.doorBody.set(d.id, this.physics.box(d.x, d.y + 2, d.z, hx, 2, hz));
  }
  private openDoor(d: Door) {
    const b = this.doorBody.get(d.id);
    if (b) { this.physics.remove(b); this.doorBody.delete(d.id); }
  }
  unlock(d: Door) {
    this.openDoor(d);
    const key = `${this.level.id}:${d.id}`;
    if (!this.save.world.opened.includes(key)) this.save.world.opened.push(key);
    this.emit({ t: 'opened', door: d.id });
    this.emit({ t: 'save', reason: 'atalho' });
  }

  // --- Passo ---
  step(intent: Intent) {
    const p = this.player;
    this.time += STEP;
    this.save.playtimeMs += STEP;
    this.physics.refresh();
    for (const a of [p, ...this.enemies]) { a.prev.x = a.pos.x; a.prev.y = a.pos.y; a.prev.z = a.pos.z; a.prevYaw = a.yaw; }
    this.slowMs = Math.max(0, this.slowMs - STEP);
    const worldDt = STEP * (this.slowMs > 0 ? 0.35 : 1);

    updatePlayer(this, intent, STEP);
    for (const e of this.enemies) updateEnemy(this, e, worldDt);
    this.separate();
    this.updateProjectiles(worldDt);
    this.updateWolves(STEP);
    this.updateZones(STEP);
    this.updateTraps();
    for (const q of this.queue.splice(0)) if ((q.ms -= STEP) <= 0) q.run(); else this.queue.push(q);
    this.updateRoom();
    this.updateNearest();
    if (this.labRules?.infiniteResources && p.hp > 0) this.restoreLabResources(false);
  }

  moveActor(a: ActorBase, vx: number, vz: number, dt: number) {
    const s = dt / 1000;
    const px = a.push.x, pz = a.push.z;
    const decay = Math.exp(-9 * s);
    a.push.x *= decay; a.push.z *= decay;
    if (Math.abs(a.push.x) + Math.abs(a.push.z) < 0.05) a.push.x = a.push.z = 0;
    const dx = (vx + px) * s, dz = (vz + pz) * s;
    if (a.grounded && Math.abs(dx) + Math.abs(dz) < 1e-5) return;
    a.grounded = this.physics.slide(a.body, a.height, a.pos, dx, a.grounded ? -0.04 : -GRAVITY * 0.4 * s, dz);
    // Rede de segurança: o jogo não tem abismo nestas zonas.
    if (a.pos.y < -20) { const safe = a === this.player ? this.player.safe : (a as Enemy).home; a.pos = { ...safe }; }
  }
  /** Empurra por uma distância total aproximada, com decaimento exponencial. */
  shove(a: ActorBase, yaw: number, meters: number) { a.push.x += Math.sin(yaw) * meters * 9; a.push.z += Math.cos(yaw) * meters * 9; }

  private separate() {
    const all: ActorBase[] = [this.player, ...this.enemies.filter((e) => e.state !== 'dead' && e.state !== 'bones')];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i]!, b = all[j]!;
      const min = a.radius + b.radius, d = dist2d(a.pos, b.pos);
      if (d >= min || Math.abs(a.pos.y - b.pos.y) > 1.8) continue;
      if (a === this.player && this.player.act?.type === 'dodge') continue;
      const yaw = d < 0.01 ? this.rng.next() * 6 : yawTo(a.pos, b.pos), over = min - d;
      const wa = b.radius > a.radius * 1.4 ? 1 : 0.5;
      this.physics.slide(a.body, a.height, a.pos, -Math.sin(yaw) * over * wa, 0, -Math.cos(yaw) * over * wa);
      this.physics.slide(b.body, b.height, b.pos, Math.sin(yaw) * over * (1 - wa), 0, Math.cos(yaw) * over * (1 - wa));
    }
  }

  // --- Formas de golpe ---
  overlaps(shape: HitShape, from: V3, yaw: number, target: { pos: V3; radius: number }): boolean {
    if (Math.abs(target.pos.y - from.y) > 2.2) return false;
    const d = dist2d(from, target.pos), r = target.radius;
    if (shape.type === 'circle') return d <= shape.radius + r;
    if (shape.type === 'arc') {
      if (d > shape.range + r) return false;
      if (d < r + 0.35) return true;
      return Math.abs(angleDiff(yaw, yawTo(from, target.pos))) <= (shape.angle / 2) * DEG + Math.atan2(r, d);
    }
    if (shape.type === 'line') {
      const dx = target.pos.x - from.x, dz = target.pos.z - from.z;
      const along = dx * Math.sin(yaw) + dz * Math.cos(yaw), side = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw));
      return along >= -r && along <= shape.length + r && side <= shape.width / 2 + r;
    }
    return false;
  }

  shoot(owner: 'player' | 'enemy', from: ActorBase, atk: Attack, yaw: number, spell: boolean, target?: V3) {
    const s = atk.shape;
    if (s.type !== 'projectile') return;
    const n = s.count ?? 1;
    if (s.every && n > 1) {
      // Um de cada vez: cada projétil mira de novo, e para se quem atira cair.
      for (let i = 0; i < n; i++) this.later(i * s.every, () => {
        if (from.hp <= 0) return;
        const aim = owner === 'enemy' ? this.player.pos : target, off = ((i / (n - 1)) - 0.5) * (s.spread ?? 0) * DEG;
        this.shoot(owner, from, { ...atk, shape: { ...s, count: 1 } }, (aim ? yawTo(from.pos, aim) : yaw) + off, spell, aim);
      });
      return;
    }
    if (owner === 'enemy' && this.zones.some((z) => z.spec.haze && dist2d(z.pos, from.pos) < z.spec.radius)) yaw += this.rng.range(-16, 16) * DEG;
    for (let i = 0; i < n; i++) {
      const a = yaw + (n > 1 ? ((i / (n - 1)) - 0.5) * (s.spread ?? 0) * DEG : 0);
      const pos = v3(from.pos.x + Math.sin(a) * 0.7, from.pos.y + 1.15, from.pos.z + Math.cos(a) * 0.7);
      let vy = 0;
      if (target) vy = clamp(((target.y + 1.1 - pos.y) / Math.max(1, dist2d(pos, target))) * s.speed, -s.speed * 0.5, s.speed * 0.5);
      this.projectiles.push({ id: this.newId(), owner, from: from.id, look: s.look, pos, prev: { ...pos }, vel: v3(Math.sin(a) * s.speed, vy, Math.cos(a) * s.speed), radius: s.radius, left: s.range, atk, pierce: !!s.pierce, spell, hitIds: new Set(), homing: (s.homing ?? 0) * DEG });
    }
    this.emit({ t: 'shoot', id: from.id, look: s.look, pos: { ...from.pos } });
  }
  private updateProjectiles(dt: number) {
    const s = dt / 1000;
    for (const pr of this.projectiles) {
      pr.prev = { ...pr.pos };
      if (pr.homing) {
        const goal = pr.owner === 'enemy' ? this.player : this.alive(this.player.lock), flat = Math.hypot(pr.vel.x, pr.vel.z), now = Math.atan2(pr.vel.x, pr.vel.z);
        const off = goal ? angleDiff(now, yawTo(pr.pos, goal.pos)) : 0, turn = clamp(off, -pr.homing * s, pr.homing * s);
        // Quem já passou do alvo segue reto, senão o osso daria meia volta.
        if (Math.abs(off) < 1.6) { pr.vel.x = Math.sin(now + turn) * flat; pr.vel.z = Math.cos(now + turn) * flat; }
      }
      const step = Math.hypot(pr.vel.x, pr.vel.y, pr.vel.z) * s;
      const next = v3(pr.pos.x + pr.vel.x * s, pr.pos.y + pr.vel.y * s, pr.pos.z + pr.vel.z * s);
      const targets: ActorBase[] = pr.owner === 'player' ? this.enemies.filter((e) => e.hp > 0) : [this.player];
      for (const t of targets) {
        if (pr.left <= 0 || pr.hitIds.has(t.id) || pr.pos.y < t.pos.y - 0.4 || pr.pos.y > t.pos.y + t.height + 0.4) continue;
        const vx = next.x - pr.pos.x, vz = next.z - pr.pos.z, l2 = vx * vx + vz * vz;
        const k = l2 ? clamp(((t.pos.x - pr.pos.x) * vx + (t.pos.z - pr.pos.z) * vz) / l2, 0, 1) : 0;
        if (Math.hypot(pr.pos.x + vx * k - t.pos.x, pr.pos.z + vz * k - t.pos.z) > pr.radius + t.radius) continue;
        if (!this.reaches({ x: pr.pos.x, y: pr.pos.y - 1.2, z: pr.pos.z }, t)) continue;
        pr.hitIds.add(t.id);
        if (pr.owner === 'player') { this.strikeEnemy(t as Enemy, pr.atk, { spell: pr.spell, yaw: Math.atan2(pr.vel.x, pr.vel.z), projectile: true }); if (!pr.pierce) pr.left = 0; }
        else if (this.strikePlayer(this.enemies.find((e) => e.id === pr.from) ?? null, pr.atk, pr.pos) !== 'miss') pr.left = 0;
      }
      if (this.physics.blocked(pr.pos, next)) { pr.left = 0; if (pr.owner === 'player') this.breakAt(next, 0.6); }
      pr.pos = next;
      pr.left -= step;
    }
    this.projectiles = this.projectiles.filter((p) => p.left > 0);
  }
  private updateWolves(dt: number) {
    for (const w of this.wolves) {
      w.prev = { ...w.pos };
      w.ms -= dt; w.bite -= dt;
      const foe = this.enemies.filter((e) => e.hp > 0 && e.aware && dist2d(e.pos, w.pos) < 12 && this.reaches(w.pos, e)).sort((a, b) => dist2d(a.pos, w.pos) - dist2d(b.pos, w.pos))[0];
      const goal = foe ?? this.player, reach = goal.radius + (foe ? 0.7 : 1.6), d = dist2d(w.pos, goal.pos);
      w.yaw = yawTo(w.pos, goal.pos);
      if (d > reach) { const m = Math.min(d - reach, (6.5 * dt) / 1000); w.pos.x += Math.sin(w.yaw) * m; w.pos.z += Math.cos(w.yaw) * m; }
      w.pos.y = goal.pos.y;
      if (foe && d <= reach + 0.3 && w.bite <= 0) {
        w.bite = w.every;
        this.strikeEnemy(foe, { id: 'mordida', clip: '', windup: 0, active: 0, recovery: 0, motion: w.motion, posture: 3, kind: 'light', shape: { type: 'none' } }, { yaw: w.yaw, projectile: true, quiet: true });
      }
    }
    this.wolves = this.wolves.filter((w) => w.ms > 0);
  }

  // --- Áreas no chão ---
  addZone(spec: ZoneSpec, skill: string, at: V3, yaw: number) { this.zones.push({ id: this.newId(), spec, skill, pos: { ...at }, prev: { ...at }, yaw, ms: spec.ms, next: spec.every }); }
  private updateZones(dt: number) {
    for (const z of this.zones) {
      const s = z.spec;
      z.prev = { ...z.pos };
      if (s.speed) {
        const m = (s.speed * dt) / 1000, to = v3(z.pos.x + Math.sin(z.yaw) * m, z.pos.y, z.pos.z + Math.cos(z.yaw) * m), r = roomAt(this.level, to.x, to.z);
        if (r && !this.physics.blocked({ x: z.pos.x, y: z.pos.y + 1.2, z: z.pos.z }, { x: to.x + Math.sin(z.yaw) * 0.5, y: to.y + 1.2, z: to.z + Math.cos(z.yaw) * 0.5 })) z.pos = { ...to, y: floorAt(r, to.x, to.z) };
      }
      z.ms -= dt; z.next -= dt;
      const hit = (motion: number, posture: number, last: boolean) => {
        const atk: Attack = { id: z.skill, clip: '', windup: 0, active: 0, recovery: 0, motion, posture, kind: last || s.single ? 'heavy' : 'light', shape: { type: 'none' }, effects: s.status && !last ? [{ type: 'status', ...s.status }] : [] };
        let foes = this.enemies.filter((e) => e.hp > 0 && dist2d(e.pos, z.pos) <= s.radius + e.radius && Math.abs(e.pos.y - z.pos.y) < 2.5 && this.reaches(z.pos, e));
        if (s.single) { const one = foes[Math.floor(this.rng.next() * foes.length)]; foes = one ? [one] : []; }
        const a = this.rng.next() * 6.283, at = s.single ? foes[0]?.pos ?? v3(z.pos.x + Math.cos(a) * s.radius * 0.6, z.pos.y, z.pos.z + Math.sin(a) * s.radius * 0.6) : z.pos;
        this.emit({ t: 'zoneHit', look: s.look, pos: { ...at }, radius: s.single ? 1 : s.radius, last });
        for (const e of foes) {
          if (motion > 0) this.strikeEnemy(e, atk, { spell: true, projectile: true, quiet: !last, yaw: yawTo(z.pos, e.pos) });
          else { this.alert(e); if (s.status) this.addStatus(e, s.status.id, s.status.amount); }
        }
        if (motion > 0) this.breakInside({ type: 'circle', radius: s.single ? 0.8 : s.radius }, at, 0);
      };
      if (z.next <= 1e-6 && z.ms > -dt) { z.next += s.every; hit(s.motion, s.posture, false); }
      if (z.ms <= 0 && s.burst) hit(s.burst.motion, s.burst.posture, true);
    }
    this.zones = this.zones.filter((z) => z.ms > 0);
  }
  /** De 0 (rente ao chão) a 1 (espinhos fora). */
  trapRise(t: Trap) { const k = (this.time + t.offset) % TRAP.cycle; return k < TRAP.warn ? 0 : k < TRAP.up ? 0.12 : 1; }
  private updateTraps() {
    for (const t of this.traps) {
      if (this.trapRise(t) < 1) { t.hit = false; continue; }
      const on = (a: ActorBase) => Math.abs(a.pos.x - t.pos.x) < t.half + 0.1 && Math.abs(a.pos.z - t.pos.z) < t.half + 0.1 && Math.abs(a.pos.y - t.pos.y) < 1.2;
      if (!t.hit) {
        t.hit = true; this.emit({ t: 'trap', id: t.id, pos: { ...t.pos } });
        // Os espinhos não escolhem lado.
        for (const e of this.enemies) if (e.hp > 0 && !big(e) && on(e)) { this.hurtEnemy(e, Math.round(e.def.hp * TRAP.damage), false, true, e.yaw); this.interrupt(e, 700); }
      }
      const p = this.player;
      if (p.hp <= 0 || !on(p) || p.invulnerable > 0 || (p.act?.type === 'dodge' && p.act.t >= 40 && p.act.t <= this.stats.dodgeInvulnEnd) || p.act?.type === 'crit') continue;
      const dmg = Math.round(this.stats.maxHp * TRAP.damage);
      this.emit({ t: 'hit', from: -1, to: 0, amount: dmg, crit: false, heavy: true, pos: v3(p.pos.x, p.pos.y + 0.8, p.pos.z), yaw: p.yaw + Math.PI });
      p.sinceHurt = 0; p.streak = 0; p.invulnerable = 1100; p.guarding = false;
      this.hurtPlayer(dmg);
      if (p.hp > 0) p.act = { type: 'hit', t: 0, dur: 520, heavy: true };
    }
  }

  // --- Dano ---
  strikeEnemy(e: Enemy, atk: Attack, o: Strike): void {
    if (e.hp <= 0) return;
    const p = this.player, s = this.stats, cls = this.save.hero.classId;
    const yaw = o.yaw ?? yawTo(p.pos, e.pos);
    const behind = Math.abs(angleDiff(e.yaw, yawTo(e.pos, p.pos))) > 110 * DEG;
    const unaware = !e.aware && behind && !o.projectile && e.def.id !== 'boneco';
    const crit = !!o.crit || unaware;
    const heavy = atk.kind !== 'light';
    const front = Math.abs(angleDiff(e.yaw, yawTo(e.pos, p.pos))) < 70 * DEG;
    const guarded = !!e.def.guard && e.aware && front && !crit && (e.state === 'chase' || e.state === 'notice');

    const has = (t: string) => s.traits.has(t), on = (id: StatusId) => (e.status[id]?.activeMs ?? 0) > 0;
    let bonus = s.dmgBonus, motion = atk.motion;
    if (cls === 'espadachim') bonus *= 1 + p.streak * 0.03;
    if (p.buffs.desperta) bonus *= 1.25;
    if (o.spell && has('piromante3') && on('queimadura')) bonus *= 1.15;
    if (has('paladino3') && p.hp < s.maxHp * 0.35) bonus *= 1.25;
    if (heavy && !o.spell) bonus *= s.heavyMul;
    if (heavy && on('gelo') && !o.quiet) { bonus *= 1.25; e.status.gelo!.activeMs = 0; }
    for (const fx of atk.effects ?? []) {
      if (fx.type === 'harvest' && on('veneno')) { motion += (fx.perSecond * e.status.veneno!.activeMs) / 1000; e.status.veneno!.activeMs = 0; }
      if (fx.type === 'freeze' && !big(e)) motion = fx.motion;
    }
    if (cls === 'mago' && o.spell && p.spellReady) { bonus *= 1.2; p.spellReady = false; p.cooldowns.circulo = 1500; }
    if (cls === 'assassino' && behind && !crit) bonus *= 1.25;
    if (p.buffs.firmamento) bonus *= 1.2;
    else if (cls === 'lamina' && !o.spell && p.spellHits > 0) { bonus *= 1.2; p.spellHits--; }
    if (this.save.equipped.weapon === 'esp_vidro' && p.hp >= s.maxHp) bonus *= 1.25;
    if (p.coldBlood && !o.quiet) { bonus *= 1 + 0.5 * this.giftPower(); p.coldBlood = false; }
    bonus = Math.min(2.5, bonus);
    if (e.status.corte && e.status.corte.activeMs > 0) {
      e.status.corte.activeMs = 0;
      this.hurtEnemy(e, Math.round(e.def.hp * (e.def.boss ? 0.025 : 0.08) * (has('colhedor3') && e.hp < e.def.hp * 0.3 ? 2 : 1)), false, false, yaw);
      if (e.hp <= 0) return;
    }
    let dmg = finalDamage(s.attack, crit && unaware ? s.critMul : motion, e.def.def * (has('venefico3') && on('veneno') ? 0.8 : 1), bonus);
    if (guarded && !heavy) dmg = Math.max(1, Math.round(dmg * 0.2));
    else if (guarded) dmg = Math.max(1, Math.round(dmg * 0.6));

    // Osso desmontado por golpe leve se levanta de novo; pesado, técnica e crítico acabam com ele.
    this.hurtEnemy(e, dmg, crit, heavy, yaw, guarded && !heavy, crit || heavy || !!o.spell);
    p.streak = Math.min(has('aura3') ? 10 : 5, p.streak + 1);
    for (const fx of atk.effects ?? []) if (fx.type === 'drain') this.heal(Math.min(dmg * fx.share, s.maxHp * fx.cap));
    if (crit) { this.heal(s.maxHp * (WEAPONS[this.save.equipped.weapon]?.bonus?.critHeal ?? 0)); if (has('vento3')) this.gainEnergy(40); }
    if (!o.quiet && !o.echo) {
      const freeze = crit ? 160 : heavy ? 90 : 50;
      e.freeze = Math.max(e.freeze, freeze);
      if (!o.projectile) p.freeze = Math.max(p.freeze, freeze);
      if (!o.spell) this.gainEnergy(s.energyKind === 'aura' ? (heavy ? 12 : 6) : (heavy ? 6 : 3) * (has('runico') ? 2 : 1));
      if (p.clones) for (let i = 0; i < p.clones.count; i++) { const echo = { ...atk, motion: motion * p.clones.share, posture: atk.posture * p.clones.share, effects: [] }; this.later(130 * (i + 1), () => { if (e.hp > 0) this.strikeEnemy(e, echo, { ...o, yaw, crit: false, quiet: true, echo: true, projectile: true }); }); }
    }
    if (e.hp <= 0) return;
    this.alert(e);
    const cut = (cls === 'ceifador' ? 20 : 0) + (WEAPONS[this.save.equipped.weapon]?.bonus?.cut ?? 0);
    if (cut && !o.quiet) this.addStatus(e, 'corte', cut);
    if (has('venefico') && !o.quiet) this.addStatus(e, 'veneno', 12);
    if (o.spell && !o.quiet && (has('piromante') || has('criomante'))) this.addStatus(e, has('piromante') ? 'queimadura' : 'gelo', 25);
    for (const fx of atk.effects ?? []) {
      if (fx.type === 'status') this.addStatus(e, fx.id, fx.amount);
      if (fx.type === 'freeze' && !big(e)) { const g = (e.status.gelo ??= { value: 0, limit: 100, activeMs: 0, idle: 0 }); g.activeMs = fx.ms; g.value = 0; this.interrupt(e, fx.ms); this.emit({ t: 'status', id: e.id, status: 'gelo', pos: { ...e.pos } }); }
      if (fx.type === 'knockback' && !big(e)) this.shove(e, yaw, fx.distance);
      if (fx.type === 'lift' && !big(e)) { e.lift = 900; this.interrupt(e, 900); }
      if (fx.type === 'pull') {
        if (big(e) || e.def.guard) this.shove(p, yaw, Math.max(0, dist2d(p.pos, e.pos) - 1.8));
        else { this.shove(e, yaw + Math.PI, Math.max(0, dist2d(p.pos, e.pos) - 1.5)); this.interrupt(e, 500); }
      }
    }
    if (atk.effects?.some((f) => f.type === 'freeze') && !big(e)) return; // gelo inteiro não cambaleia
    this.addPosture(e, atk.posture * s.postureMul * (p.buffs.montanha ? 2 : 1));
    if (e.state === 'broken' || e.def.boss || e.hp <= 0) return;
    // Reação: leves interrompem só quem não está no meio do golpe; três seguidas dão um respiro ao inimigo.
    const now = e.run?.steps[e.run.step], committed = e.def.elite || (e.state === 'attack' && !!now && !now.fragile && e.run!.t > now.windup * 0.5);
    if (e.def.elite && !(heavy && e.state === 'chase')) return;
    if (guarded && !heavy) { this.shove(e, yaw, 0.15); return; }
    if (heavy || (!committed && e.flinches < 3)) { this.interrupt(e, heavy ? 480 : 280); this.shove(e, yaw, heavy ? 0.7 : 0.25); e.flinches++; e.flinchT = 1500; }
    if (this.save.hero.gift === 'eco_golpe' && !o.echo && !o.quiet && this.rng.next() < 0.2) this.strikeEnemy(e, { ...atk, motion: atk.motion * 0.6 * this.giftPower(), effects: [] }, { ...o, echo: true });
  }
  giftPower() { return 1 + 0.15 * (this.save.gifts[this.save.hero.gift ?? ''] ?? 0); }
  /** `clean` é o golpe que não deixa os ossos se remontarem. */
  hurtEnemy(e: Enemy, amount: number, crit: boolean, heavy: boolean, yaw: number, blocked = false, clean = true, shared = false) {
    e.hp = e.def.id === 'boneco' ? e.def.hp : e.hp - amount;
    this.emit({ t: 'hit', from: 0, to: e.id, amount, crit, heavy, yaw, blocked, pos: v3(e.pos.x, e.pos.y + e.height * 0.6, e.pos.z) });
    if (e.linked > 0 && !shared && this.player.link) for (const x of this.enemies) if (x !== e && x.linked > 0 && x.hp > 0) this.hurtEnemy(x, Math.max(1, Math.round(amount * this.player.link)), false, false, yaw, false, clean, true);
    if (e.hp <= 0) this.killEnemy(e, clean);
  }
  addPosture(e: Enemy, amount: number) {
    if (e.state === 'broken' || e.state === 'dead') return;
    e.posture += amount;
    e.sincePosture = 0;
    if (e.posture < e.def.posture) return;
    e.posture = 0;
    e.run = null;
    e.state = 'broken'; e.t = 0;
    this.emit({ t: 'postureBreak', id: e.id, pos: { ...e.pos } });
    // Na segunda fase, cada quebra arranca uma roda da Catraca.
    if (e.phase === 2 && e.wheels > 0) { e.wheels--; this.emit({ t: 'wheelLost', id: e.id, pos: { ...e.pos } }); }
    if (this.stats.traits.has('criomante3') && (e.status.gelo?.activeMs ?? 0) > 0) {
      e.status.gelo!.activeMs = 0;
      this.emit({ t: 'effect', id: 'estilhaco', pos: { ...e.pos }, radius: 4 });
      for (const x of this.enemies) if (x.hp > 0 && dist2d(x.pos, e.pos) < 4 + x.radius) this.strikeEnemy(x, { id: 'estilhaco', clip: '', windup: 0, active: 0, recovery: 0, motion: 1.5, posture: 0, kind: 'heavy', shape: { type: 'none' } }, { spell: true, quiet: true, projectile: true, yaw: yawTo(e.pos, x.pos) });
    }
  }
  addStatus(e: Enemy, id: StatusId, amount: number) {
    const st = (e.status[id] ??= { value: 0, limit: 100, activeMs: 0, idle: 0 });
    if (st.activeMs > 0) return;
    st.idle = 0;
    st.value += amount;
    if (st.value < st.limit) return;
    st.value = 0;
    st.activeMs = STATUS_MS[id];
    if (e.def.boss) st.limit += 50;
    this.emit({ t: 'status', id: e.id, status: id, pos: { ...e.pos } });
  }
  interrupt(e: Enemy, ms: number) {
    if (e.def.boss || e.hp <= 0 || e.state === 'broken') return;
    // Um tranco curto não acorda quem está congelado.
    e.run = null; e.t = e.state === 'stagger' ? Math.min(e.t, -ms) : -ms; e.state = 'stagger';
  }
  alert(e: Enemy, chain = true) {
    if (e.aware || e.hp <= 0 || e.def.id === 'boneco') return;
    e.aware = true; e.blind = 0;
    if (e.state === 'asleep') { e.state = 'notice'; e.t = -1100; this.emit({ t: 'wake', id: e.id, pos: { ...e.pos } }); }
    else if (e.state === 'idle' || e.state === 'return') { e.state = 'notice'; e.t = -350; }
    if (chain) for (const o of this.enemies) if (o !== e && o.state !== 'asleep' && o.hp > 0 && dist2d(o.pos, e.pos) < 6 && this.sees(o, e)) this.alert(o, false);
  }
  heal(n: number) { const p = this.player; if (n > 0 && p.hp > 0) p.hp = Math.min(this.stats.maxHp, p.hp + Math.round(n)); }
  /** Um pesado ou uma técnica sobre os ossos no chão termina o serviço. */
  scatterBones(shape: HitShape, from: V3, yaw: number) { for (const e of this.enemies) if (e.state === 'bones' && this.overlaps(shape, from, yaw, e)) this.killEnemy(e, true); }
  private killEnemy(e: Enemy, clean: boolean) {
    const bones = !!e.def.revive && !e.mended && !clean;
    e.hp = 0; e.state = bones ? 'bones' : 'dead'; e.t = 0; e.run = null; e.aware = false; e.linked = 0;
    if (bones) this.emit({ t: 'bones', id: e.id, pos: { ...e.pos } });
    else {
      this.save.stats.kills++;
      this.emit({ t: 'death', id: e.id, pos: { ...e.pos } });
      if (!this.labRules) this.gainThreads(e.def.threads);
      if (this.stats.traits.has('colhedor')) this.heal(this.stats.maxHp * 0.04);
      if (this.stats.traits.has('sombra3')) delete this.player.cooldowns.passo_sombrio;
    }
    if (this.player.lock === e.id) {
      const next = this.enemies.filter((o) => o.hp > 0 && o.aware && dist2d(o.pos, this.player.pos) < 12 && this.sees(this.player, o)).sort((a, b) => dist2d(a.pos, this.player.pos) - dist2d(b.pos, this.player.pos))[0];
      this.player.lock = next?.id ?? null;
    }
    if (e.def.elite) {
      if (this.labRules) { this.emit({ t: 'elite', id: e.id, pos: { ...e.pos } }); return; }
      this.save.world.flags[`elite_${e.def.id}`] = true;
      this.grant(BOSS_LOOT[e.def.id] ?? [], false, e.pos);
      this.emit({ t: 'elite', id: e.id, pos: { ...e.pos } });
      this.emit({ t: 'save', reason: 'elite' });
    }
    if (!e.def.boss) return;
    this.bossActive = null;
    this.projectiles = []; this.queue = [];
    for (const x of this.enemies) if (x.raised && x.state !== 'dead') { x.hp = 0; x.state = 'dead'; x.t = 0; x.run = null; this.emit({ t: 'death', id: x.id, pos: { ...x.pos } }); }
    if (this.labRules) { this.emit({ t: 'boss', id: e.def.id, phase: 'down' }); return; }
    this.save.world.bossesDown.push(e.def.id);
    for (const d of this.level.doors) if (d.type === 'chefe') this.openDoor(d);
    this.stats = computeStats(this.save);
    this.grant(BOSS_LOOT[e.def.id] ?? [], false, e.pos);
    this.emit({ t: 'boss', id: e.def.id, phase: 'down' });
    this.emit({ t: 'save', reason: 'chefe' });
  }

  /** Ordem fixa: invulnerável, aparo, bloqueio, escudos, dano. */
  strikePlayer(e: Enemy | null, atk: Attack, origin: V3): 'miss' | 'parry' | 'block' | 'hit' {
    const p = this.player, s = this.stats;
    if (p.act?.type === 'dead') return 'miss';
    const raw = e ? (atk.kind === 'light' ? e.def.light : e.def.heavy) * atk.motion * (e.blessed.ms > 0 ? 1 + e.blessed.amount : 1) : 90;
    if (p.act?.type === 'dodge') {
      const t = p.act.t;
      if (t >= 40 && t <= s.dodgeInvulnEnd) {
        if (t - 40 <= 140 && !p.buffs.perfect) {
          p.buffs.perfect = 400;
          if (s.traits.has('vento')) p.buffs.vento = 5000;
          this.slowMs = 250;
          this.gainEnergy(s.energyKind === 'aura' ? 20 : 15);
          if (this.save.hero.gift === 'sangue_frio') p.coldBlood = true;
          this.emit({ t: 'perfectDodge', id: 0, pos: { ...p.pos } });
        }
        return 'miss';
      }
    }
    if (p.invulnerable > 0 || p.act?.type === 'crit') return 'miss';
    const front = Math.abs(angleDiff(p.yaw, yawTo(p.pos, origin))) <= 70 * DEG;
    const parryable = atk.kind !== 'unblockable' && front;
    const pos = v3(p.pos.x, p.pos.y + 1.2, p.pos.z);
    if (p.counter?.reply) {
      const r = p.counter.reply;
      p.counter = null; p.act = null; p.invulnerable = 350;
      this.emit({ t: 'effect', id: 'contrafluxo', pos: { ...p.pos }, radius: 2.6 });
      // De longe o golpe só se desfaz; de perto, volta.
      if (e && dist2d(e.pos, p.pos) < 5 + e.radius) { p.yaw = yawTo(p.pos, e.pos); this.strikeEnemy(e, { id: 'contrafluxo', clip: '', windup: 0, active: 0, recovery: 0, motion: r.motion, posture: r.posture, kind: 'heavy', shape: { type: 'none' } }, { spell: true }); }
      return 'block';
    }
    if (p.counter) {
      p.counter.stored += mitigated(raw, s.def);
      this.emit({ t: 'hit', from: e?.id ?? -1, to: 0, amount: 0, crit: false, heavy: false, pos, yaw: p.yaw, blocked: true });
      return 'block';
    }
    if (parryable && p.guarding && p.parryOpen && p.guardT <= s.parryWindow) {
      this.save.stats.parries++;
      p.freeze = 120;
      this.gainEnergy(s.energyKind === 'aura' ? 20 : 15);
      p.guardT = 0; // aparos em sequência continuam possíveis no mesmo ritmo
      p.sinceParryTry = 9999;
      if (s.traits.has('vento')) p.buffs.vento = 5000;
      if (s.traits.has('paladino')) this.heal(s.maxHp * 0.04);
      if (e && atk.shape.type !== 'projectile') { e.freeze = 120; this.addPosture(e, s.parryPosture); }
      this.emit({ t: 'parry', id: 0, pos: v3((p.pos.x + origin.x) / 2, p.pos.y + 1.3, (p.pos.z + origin.z) / 2) });
      return 'parry';
    }
    let dmg = mitigated(raw, s.def) * s.dmgTaken * (p.buffs.brado ? 0.75 : 1) * (p.buffs.montanha ? 0.4 : 1) * (atk.shape.type === 'projectile' ? s.shotTaken : 1);
    const dashGuard = p.act?.type === 'attack' && p.act.atk.effects?.some((f) => f.type === 'dash' && f.guard);
    if (parryable && (p.guarding || dashGuard)) {
      const cost = Math.min(45, dmg * 0.4) * s.blockStamina;
      if (s.traits.has('bastiao')) p.stored = Math.min(0.6, p.stored + (dmg / s.maxHp) * 1.2);
      dmg *= s.fam.shield ? 0 : 0.4;
      const short = s.traits.has('bastiao3') ? Math.max(0, cost - p.stamina) : 0, held = short > 0 && p.energy > 0;
      if (!dashGuard) this.spend(cost);
      if (held) this.gainEnergy(-short);
      this.shove(p, yawTo(origin, p.pos), atk.kind === 'heavy' ? 0.8 : 0.3);
      this.emit({ t: 'hit', from: e?.id ?? -1, to: 0, amount: Math.round(dmg), crit: false, heavy: false, blocked: true, pos, yaw: p.yaw });
      if (dmg >= 1) this.hurtPlayer(Math.round(dmg));
      if (p.stamina <= 0 && !dashGuard && !held && p.hp > 0) { p.act = { type: 'guardbreak', t: 0 }; p.guarding = false; this.emit({ t: 'guardBreak', id: 0, pos }); }
      return 'block';
    }
    if (this.save.hero.gift === 'segunda_pele' && p.sinceHurt > 20000) {
      p.sinceHurt = 0; p.invulnerable = 400;
      this.emit({ t: 'effect', id: 'pele', pos: { ...p.pos }, radius: 1 });
      return 'block';
    }
    if (p.shell) {
      const take = Math.min(p.shell.hp, dmg);
      p.shell.hp -= take; dmg -= take;
      if (p.shell.hp <= 0) this.burstShell();
      if (dmg < 1) { this.emit({ t: 'hit', from: e?.id ?? -1, to: 0, amount: 0, crit: false, heavy: false, blocked: true, pos, yaw: p.yaw }); p.invulnerable = 250; return 'block'; }
    }
    const heavy = atk.kind !== 'light';
    this.emit({ t: 'hit', from: e?.id ?? -1, to: 0, amount: Math.round(dmg), crit: false, heavy, pos, yaw: yawTo(origin, p.pos) });
    p.sinceHurt = 0; p.streak = 0; p.spellReady = false;
    if (e) e.freeze = heavy ? 90 : 50;
    p.freeze = heavy ? 90 : 50;
    this.hurtPlayer(Math.max(1, Math.round(dmg)));
    if (p.hp <= 0) return 'hit';
    const firm = this.save.hero.classId === 'guardiao' && !heavy && p.act?.type === 'attack' && p.act.heavy;
    if (!firm) {
      const away = yawTo(origin, p.pos);
      const shove = atk.effects?.find((f) => f.type === 'knockback');
      this.shove(p, away, shove?.type === 'knockback' ? shove.distance : heavy ? 1.4 : 0.5);
      p.act = { type: 'hit', t: 0, dur: heavy ? 640 : 380, heavy };
      p.guarding = false;
      p.invulnerable = heavy ? 900 : 420;
    }
    return 'hit';
  }
  /** A armadura de runas acabou, por golpe ou por tempo. */
  burstShell() {
    const p = this.player, sh = p.shell;
    if (!sh) return;
    p.shell = null;
    this.emit({ t: 'effect', id: 'armadura_runas', pos: { ...p.pos }, radius: sh.radius });
    for (const e of this.enemies) if (e.hp > 0 && dist2d(e.pos, p.pos) < sh.radius + e.radius && this.reaches(p.pos, e)) this.strikeEnemy(e, { id: 'armadura_runas', clip: '', windup: 0, active: 0, recovery: 0, motion: sh.motion, posture: sh.posture, kind: 'heavy', shape: { type: 'none' } }, { spell: true, quiet: true, projectile: true });
  }
  hurtPlayer(amount: number) {
    const p = this.player;
    p.hp -= amount;
    if (p.hp > 0) return;
    if (this.save.hero.gift === 'segunda_chance' && p.secondChance) {
      p.secondChance = false; p.hp = 1; p.invulnerable = 1500 * this.giftPower();
      this.emit({ t: 'secondChance', id: 0, pos: { ...p.pos } });
      return;
    }
    this.killPlayer();
  }
  killPlayer() {
    const p = this.player, w = this.save.world;
    p.hp = 0; p.act = { type: 'dead', t: 0 }; p.guarding = false; p.counter = null; p.clones = null; p.mending = null; p.shell = null; p.lock = null;
    const boss = this.bossActive?.def.id ?? null;
    if (this.labRules) { this.save.stats.deaths++; this.emit({ t: 'playerDead', boss }); return; }
    let kept = 0;
    if (this.save.hero.gift === 'sem_registro') kept = Math.floor(this.save.hero.threads * 0.5);
    const lost = this.save.hero.threads - kept;
    w.bloodstain = lost > 0 ? { level: this.level.id, pos: [p.safe.x, p.safe.y, p.safe.z], threads: lost } : null;
    this.save.hero.threads = kept;
    this.save.stats.deaths++;
    if (this.room) w.flags[`hint_${this.room.id}`] = false; // a dica volta na próxima visita
    if (boss) w.flags[`deaths_${boss}`] = Number(w.flags[`deaths_${boss}`] ?? 0) + 1;
    this.emit({ t: 'playerDead', boss });
    this.emit({ t: 'save', reason: 'morte' });
  }

  // --- Recursos ---
  /** Reposição opcional do laboratório; vida só é restaurada por ação explícita. */
  restoreLabResources(heal = true) {
    const p = this.player;
    if (!this.labRules || p.hp <= 0) return;
    if (heal) { p.hp = this.stats.maxHp; p.secondChance = true; }
    p.stamina = this.stats.maxSt; p.energy = this.stats.maxEn; p.flasks = this.stats.flaskMax;
    for (const [id, def] of Object.entries(CONSUMABLES)) this.save.items.consumables[id] = def.max;
    // Cooldowns internos de passivas continuam funcionando no modo ilimitado.
    if (heal) p.cooldowns = {};
  }
  spend(n: number) { this.player.stamina = Math.max(0, this.player.stamina - n); this.player.sinceSpend = 0; }
  gainEnergy(n: number) { this.player.energy = clamp(this.player.energy + n, 0, this.stats.maxEn); }
  gainThreads(n: number) {
    if (n <= 0) return;
    const got = Math.round(n * this.stats.threadGain);
    this.save.hero.threads += got;
    this.emit({ t: 'threads', amount: got });
  }
  grant(gives: Grant[], chest: boolean, pos: V3) {
    const s = this.save;
    for (const g of gives) {
      if (g.type === 'ticket') s.tickets += g.n;
      else if (g.type === 'consumable') s.items.consumables[g.id] = Math.min(CONSUMABLES[g.id]!.max, (s.items.consumables[g.id] ?? 0) + g.n);
      else if (g.type === 'weapon') { if (!s.items.weapons.some((w) => w.id === g.id)) s.items.weapons.push({ id: g.id, plus: 0 }); }
      else if (g.type === 'ring') { if (!s.items.rings.includes(g.id)) s.items.rings.push(g.id); }
      else if (g.type === 'armor') { if (!s.items.armors.includes(g.id)) s.items.armors.push(g.id); }
      else if (g.type === 'key') s.items.keys.push(g.id);
      else if (g.type === 'memory') s.world.memories.push(g.id);
      else { s.items.flaskMax = Math.min(FLASK.max, s.items.flaskMax + 1); this.player.flasks++; }
    }
    this.applyLoadout();
    this.emit({ t: 'loot', gives, chest, pos: { ...pos } });
  }
  /** Recalcula os atributos depois de trocar equipamento, Dom ou nível. */
  applyLoadout() {
    const p = this.player, frac = p.hp / this.stats.maxHp;
    refreshSkills(this.save);
    this.stats = computeStats(this.save);
    p.hp = p.hp <= 0 ? 0 : Math.max(1, Math.round(this.stats.maxHp * frac));
    p.stamina = Math.min(p.stamina, this.stats.maxSt);
    p.energy = Math.min(p.energy, this.stats.maxEn);
    p.flasks = Math.min(p.flasks, this.stats.flaskMax);
  }
  rest(id: string) {
    const p = this.player, first = !this.save.world.lit.includes(id);
    if (first) this.save.world.lit.push(id);
    this.save.world.checkpoint = id;
    this.save.world.level = this.level.id;
    this.stats = computeStats(this.save);
    p.hp = this.stats.maxHp; p.stamina = this.stats.maxSt; p.flasks = this.stats.flaskMax;
    p.energy = this.stats.energyKind === 'mana' ? this.stats.maxEn : Math.max(p.energy, this.stats.maxEn / 2);
    p.secondChance = true; p.lock = null; p.buffs = {}; p.cooldowns = {}; p.clones = null; p.mending = null; p.shell = null; p.stored = 0;
    p.act = { type: 'rest', t: 0 };
    for (const [c, d] of Object.entries(CONSUMABLES)) { const have = this.save.items.consumables; if (d.refill && c in have) have[c] = Math.max(have[c]!, d.refill); }
    this.spawnEnemies();
    this.emit({ t: 'rest', id, first });
    this.emit({ t: 'save', reason: 'descanso' });
  }

  // --- Sala e interação ---
  private updateRoom() {
    const p = this.player;
    const r = roomAt(this.level, p.pos.x, p.pos.z, p.pos.y);
    if (!r) return;
    if (r !== this.room) this.room = r;
    if (!this.labRules && p.hp > 0 && !this.save.world.flags[`hint_${r.id}`] && this.level.id !== 'patamar') { this.save.world.flags[`hint_${r.id}`] = true; this.emit({ t: 'hint', room: r.id }); }
    const bossRoom = this.level.boss === r.id && this.enemies.find((e) => e.def.boss && e.hp > 0);
    if (!bossRoom) { if (p.grounded && p.hp > 0) p.safe = { ...p.pos }; return; }
    if (this.bossActive) return;
    const door = this.level.doors.find((d) => d.type === 'chefe')!;
    if (dist2d(p.pos, door) < 2.2) return;
    this.closeDoor(door);
    this.bossActive = bossRoom;
    bossRoom.aware = true; bossRoom.state = 'notice'; bossRoom.t = -900;
    const flag = `met_${bossRoom.def.id}`;
    if (!this.save.world.flags[flag]) { this.save.world.flags[flag] = true; p.flasks = this.stats.flaskMax; }
    this.emit({ t: 'boss', id: bossRoom.def.id, phase: 'intro' });
  }
  private updateNearest() {
    const p = this.player;
    this.nearest = null;
    if (p.act && p.act.type !== 'attack') return;
    let best = 2.3;
    const consider = (i: Interactable, reach = 2.3) => { const d = dist2d(i.pos, p.pos); if (d < Math.min(best, reach) && Math.abs(i.pos.y - p.pos.y) < 1.5) { best = d; this.nearest = i; } };
    for (const l of this.level.loot) if (!this.save.world.looted.includes(l.id)) consider({ type: 'loot', loot: l, pos: l.pos, label: l.chest ? 'Abrir baú' : 'Pegar' });
    for (const pt of this.level.points) {
      if (pt.afterBoss && !this.save.world.bossesDown.includes(pt.afterBoss)) continue;
      const verb = pt.kind === 'roca' ? (this.save.world.lit.includes(pt.id) ? 'Descansar na Roca' : 'Acender a Roca') : pt.kind === 'npc' ? `Falar com ${pt.label}` : pt.kind === 'wheel' ? 'Usar a Roda' : 'Usar o elevador';
      consider({ type: 'point', point: pt, pos: pt.pos, label: verb }, pt.kind === 'elevator' || pt.kind === 'wheel' ? 3 : 2.3);
    }
    for (const d of this.level.doors) if ((d.type === 'atalho' || d.type === 'chave') && !this.isOpen(d)) consider({ type: 'door', door: d, pos: { x: d.x, y: d.y, z: d.z }, label: this.doorLabel(d) });
    const b = this.save.world.bloodstain;
    if (b && b.level === this.level.id) consider({ type: 'meada', pos: v3(...b.pos), label: 'Recuperar seus Fios' });
  }
  private doorLabel(d: Door) {
    if (d.type === 'chave') return this.save.items.keys.includes(KEY_DOORS[`${this.level.id}:${d.id}`]!) ? 'Abrir o arquivo' : 'Arquivo trancado';
    return this.room.id === d.a ? 'Abrir a grade' : 'Grade: abre pelo outro lado';
  }
  interact(): number {
    const n = this.nearest, p = this.player;
    if (!n) return 0;
    p.yaw = yawTo(p.pos, n.pos);
    if (n.type === 'loot') {
      this.save.world.looted.push(n.loot.id);
      this.grant(n.loot.gives, !!n.loot.chest, n.pos);
      this.emit({ t: 'save', reason: 'item' });
      return n.loot.chest ? 900 : 420;
    }
    if (n.type === 'meada') {
      const b = this.save.world.bloodstain!;
      this.save.hero.threads += b.threads;
      this.save.world.bloodstain = null;
      this.emit({ t: 'threads', amount: b.threads });
      this.emit({ t: 'message', text: 'Fios recuperados' });
      this.emit({ t: 'save', reason: 'meada' });
      return 420;
    }
    if (n.type === 'door') {
      if (n.door.type === 'chave') {
        const key = KEY_DOORS[`${this.level.id}:${n.door.id}`]!;
        if (!this.save.items.keys.includes(key)) { this.emit({ t: 'message', text: `Trancado. Você precisa da ${KEYS[key]!.name}` }); return 300; }
        this.unlock(n.door);
        return 900;
      }
      // O atalho abre só pelo lado da primeira sala.
      if (this.room.id !== n.door.a) { this.emit({ t: 'message', text: 'Só abre pelo outro lado' }); return 300; }
      this.unlock(n.door);
      return 900;
    }
    const pt = n.point;
    if (pt.kind === 'roca') {
      if (this.inCombat()) { this.emit({ t: 'message', text: 'Não dá para descansar com inimigos por perto' }); return 0; }
      this.rest(pt.id);
    } else if (pt.kind === 'npc') this.emit({ t: 'talk', npc: pt.id });
    else if (pt.kind === 'wheel') this.emit({ t: 'wheel' });
    else this.emit({ t: 'elevator', id: pt.id });
    return 0;
  }

  /** Quebra adereços e paredes falsas dentro da forma do golpe. */
  breakInside(shape: HitShape, from: V3, yaw: number, pillars = false): Prop | null {
    let pillar: Prop | null = null;
    for (const pr of this.props.slice()) {
      const isPillar = pr.piece === 'pillar_decorated';
      if (!(pr.breakable || (pillars && isPillar)) || !this.overlaps(shape, from, yaw, { pos: pr.pos, radius: pr.r })) continue;
      if (isPillar) pillar = pr;
      this.breakProp(pr);
    }
    if (!pillars) for (const d of this.level.doors) {
      if (d.type === 'segredo' && !this.isOpen(d) && this.overlaps(shape, from, yaw, { pos: { x: d.x, y: d.y, z: d.z }, radius: 1.2 })) this.unlock(d);
    }
    return pillar;
  }
  private breakAt(p: V3, r: number) { this.breakInside({ type: 'circle', radius: r }, { x: p.x, y: p.y - 1, z: p.z }, 0); }
  breakProp(pr: Prop) {
    this.props = this.props.filter((x) => x !== pr);
    const b = this.propBody.get(pr.id);
    if (b) { this.physics.remove(b); this.propBody.delete(pr.id); }
    this.emit({ t: 'break', prop: pr.id, piece: pr.piece, pos: { ...pr.pos } });
  }
  free() { this.physics.free(); }
}
