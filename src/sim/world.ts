import { ENEMIES } from '../data/enemies';
import { BOSS_LOOT, SPAWNS, type Grant } from '../data/placements';
import { CONSUMABLES, FLASK } from '../data/items';
import type { Attack, HitShape, StatusId } from '../data/types';
import { angleDiff, clamp, DEG, dist2d, hash, Rng, v3, yawTo, type V3 } from './math';
import { type Door, inRoom, type Level, type PlacedLoot, type PlacedPoint, type Prop, type Room, roomAt } from './level';
import { type Collider, Physics } from './physics';
import { computeStats, finalDamage, mitigated, refreshSkills, type Stats } from './rules';
import type { Save } from './save';
import type { ActorBase, Enemy, Id, Intent, Player, Projectile, SimEvent, Wolf } from './types';
import { updatePlayer } from './player';
import { updateEnemy } from './ai';

export const STEP = 1000 / 60;
const GRAVITY = 18;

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
  private propBody = new Map<string, Collider>();
  private doorBody = new Map<string, Collider>();

  constructor(readonly level: Level, readonly save: Save, seed = hash(save.id) ^ save.stats.deaths) {
    this.rng = new Rng(seed);
    this.physics = new Physics(level);
    this.stats = computeStats(save);
    refreshSkills(save);
    this.props = level.props.slice();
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
      cooldowns: {}, buffs: {}, counter: null, rune: null, secondChance: true, speed: 0, safe: { ...start.pos }, lock: null, lockBlind: 0,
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

  // --- Inimigos ---
  spawnEnemies() {
    for (const e of this.enemies) this.physics.remove(e.body);
    this.enemies = [];
    this.projectiles = [];
    this.wolves = [];
    this.bossActive = null;
    for (const id in this.level.rooms) {
      const room = this.level.rooms[id]!;
      room.enemies.forEach((raw, i) => {
        const kind = raw.split(' ').pop()!;
        if (this.save.world.bossesDown.includes(kind)) return;
        const sp = SPAWNS[id]?.[i] ?? { at: [0.5, 0.5] as [number, number], yaw: 0 };
        this.addEnemy(kind, inRoom(room, sp.at, 1.4), sp.yaw * DEG, room, 'pose' in sp && sp.pose === 'asleep');
      });
    }
    for (const d of this.level.doors) if (d.type === 'chefe') this.openDoor(d);
  }
  addEnemy(kind: string, pos: V3, yaw: number, room: Room, asleep = false): Enemy {
    const def = ENEMIES[kind];
    if (!def) throw new Error(`Inimigo desconhecido: ${kind}`);
    const e: Enemy = {
      kind: 'enemy', id: this.newId(), def, ...this.base(pos, yaw, def.radius, 1.8 * def.scale), hp: def.hp,
      spawnRoom: room, home: { ...pos }, homeYaw: yaw, state: asleep ? 'asleep' : 'idle', t: 0, posture: 0, sincePosture: 9999,
      run: null, cooldown: 400, strafe: 1, strafeT: 0, flinches: 0, flinchT: 0, status: {}, slow: { ms: 0, amount: 0 }, lift: 0,
      aware: false, phase: 1, speed: 0, blind: 0, lastMove: null,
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
    this.updateRoom();
    this.updateNearest();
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
    const all: ActorBase[] = [this.player, ...this.enemies.filter((e) => e.state !== 'dead')];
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
    for (let i = 0; i < n; i++) {
      const a = yaw + (n > 1 ? ((i / (n - 1)) - 0.5) * (s.spread ?? 0) * DEG : 0);
      const pos = v3(from.pos.x + Math.sin(a) * 0.7, from.pos.y + 1.15, from.pos.z + Math.cos(a) * 0.7);
      let vy = 0;
      if (target) vy = clamp(((target.y + 1.1 - pos.y) / Math.max(1, dist2d(pos, target))) * s.speed, -s.speed * 0.5, s.speed * 0.5);
      this.projectiles.push({ id: this.newId(), owner, from: from.id, look: s.look, pos, prev: { ...pos }, vel: v3(Math.sin(a) * s.speed, vy, Math.cos(a) * s.speed), radius: s.radius, left: s.range, atk, pierce: !!s.pierce, spell, hitIds: new Set() });
    }
    this.emit({ t: 'shoot', id: from.id, look: s.look, pos: { ...from.pos } });
  }
  private updateProjectiles(dt: number) {
    const s = dt / 1000;
    for (const pr of this.projectiles) {
      pr.prev = { ...pr.pos };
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

  // --- Dano ---
  strikeEnemy(e: Enemy, atk: Attack, o: { spell?: boolean; yaw?: number; crit?: boolean; projectile?: boolean; quiet?: boolean; charged?: boolean; echo?: boolean }): void {
    if (e.hp <= 0) return;
    const p = this.player, s = this.stats, cls = this.save.hero.classId;
    const yaw = o.yaw ?? yawTo(p.pos, e.pos);
    const behind = Math.abs(angleDiff(e.yaw, yawTo(e.pos, p.pos))) > 110 * DEG;
    const unaware = !e.aware && behind && !o.projectile && e.def.id !== 'boneco';
    const crit = !!o.crit || unaware;
    const heavy = atk.kind !== 'light';
    const front = Math.abs(angleDiff(e.yaw, yawTo(e.pos, p.pos))) < 70 * DEG;
    const guarded = !!e.def.guard && e.aware && front && !crit && (e.state === 'chase' || e.state === 'notice');

    let bonus = s.dmgBonus;
    if (cls === 'espadachim') bonus *= 1 + Math.min(0.15, p.streak * 0.03);
    if (cls === 'mago' && o.spell && p.spellReady) { bonus *= 1.2; p.spellReady = false; p.cooldowns.circulo = 1500; }
    if (cls === 'assassino' && behind && !crit) bonus *= 1.25;
    if (cls === 'lamina' && !o.spell && p.spellHits > 0) { bonus *= 1.2; p.spellHits--; }
    if (this.save.equipped.weapon === 'esp_vidro' && p.hp >= s.maxHp) bonus *= 1.25;
    if (p.coldBlood && !o.quiet) { bonus *= 1 + 0.5 * this.giftPower(); p.coldBlood = false; }
    bonus = Math.min(2.5, bonus);
    if (e.status.corte && e.status.corte.activeMs > 0) {
      e.status.corte.activeMs = 0;
      this.hurtEnemy(e, Math.round(e.def.hp * (e.def.boss ? 0.025 : 0.08)), false, false, yaw);
      if (e.hp <= 0) return;
    }
    let dmg = finalDamage(s.attack, crit && unaware ? s.critMul : atk.motion, e.def.def, bonus);
    if (guarded && !heavy) dmg = Math.max(1, Math.round(dmg * 0.2));
    else if (guarded) dmg = Math.max(1, Math.round(dmg * 0.6));

    this.hurtEnemy(e, dmg, crit, heavy, yaw, guarded && !heavy);
    p.streak = Math.min(5, p.streak + 1);
    if (!o.quiet && !o.echo) {
      const freeze = crit ? 160 : heavy ? 90 : 50;
      e.freeze = Math.max(e.freeze, freeze);
      if (!o.projectile) p.freeze = Math.max(p.freeze, freeze);
      if (!o.spell) this.gainEnergy(s.energyKind === 'aura' ? (heavy ? 12 : 6) : heavy ? 6 : 3);
    }
    if (e.hp <= 0) return;
    this.alert(e);
    if (cls === 'ceifador' && !o.quiet) this.addStatus(e, 'corte', 20);
    for (const fx of atk.effects ?? []) {
      if (fx.type === 'status') this.addStatus(e, fx.id, fx.amount);
      if (fx.type === 'knockback' && !e.def.boss) this.shove(e, yaw, fx.distance);
      if (fx.type === 'lift' && !e.def.boss) { e.lift = 900; this.interrupt(e, 900); }
      if (fx.type === 'pull') {
        if (e.def.boss || e.def.guard) this.shove(p, yaw, Math.max(0, dist2d(p.pos, e.pos) - 1.8));
        else { this.shove(e, yaw + Math.PI, Math.max(0, dist2d(p.pos, e.pos) - 1.5)); this.interrupt(e, 500); }
      }
    }
    this.addPosture(e, atk.posture);
    if (e.state === 'broken' || e.def.boss) return;
    // Reação: leves interrompem só quem não está no meio do golpe; três seguidas dão um respiro ao inimigo.
    const committed = e.state === 'attack' && e.run && e.run.t > e.run.steps[e.run.step]!.windup * 0.5;
    if (guarded && !heavy) { this.shove(e, yaw, 0.15); return; }
    if (heavy || (!committed && e.flinches < 3)) { this.interrupt(e, heavy ? 480 : 280); this.shove(e, yaw, heavy ? 0.7 : 0.25); e.flinches++; e.flinchT = 1500; }
    if (this.save.hero.gift === 'eco_golpe' && !o.echo && !o.quiet && this.rng.next() < 0.2) this.strikeEnemy(e, { ...atk, motion: atk.motion * 0.6 * this.giftPower(), effects: [] }, { ...o, echo: true });
  }
  giftPower() { return 1 + 0.15 * (this.save.gifts[this.save.hero.gift ?? ''] ?? 0); }
  hurtEnemy(e: Enemy, amount: number, crit: boolean, heavy: boolean, yaw: number, blocked = false) {
    e.hp = e.def.id === 'boneco' ? e.def.hp : e.hp - amount;
    this.emit({ t: 'hit', from: 0, to: e.id, amount, crit, heavy, yaw, blocked, pos: v3(e.pos.x, e.pos.y + e.height * 0.6, e.pos.z) });
    if (e.hp <= 0) this.killEnemy(e);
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
  }
  addStatus(e: Enemy, id: StatusId, amount: number) {
    const st = (e.status[id] ??= { value: 0, limit: 100, activeMs: 0, idle: 0 });
    if (st.activeMs > 0) return;
    st.idle = 0;
    st.value += amount;
    if (st.value < st.limit) return;
    st.value = 0;
    st.activeMs = id === 'queimadura' ? 5000 : 15000;
    if (e.def.boss) st.limit += 50;
    this.emit({ t: 'status', id: e.id, status: id, pos: { ...e.pos } });
  }
  interrupt(e: Enemy, ms: number) {
    if (e.def.boss || e.hp <= 0 || e.state === 'broken') return;
    e.run = null; e.state = 'stagger'; e.t = -ms;
  }
  alert(e: Enemy, chain = true) {
    if (e.aware || e.hp <= 0 || e.def.id === 'boneco') return;
    e.aware = true; e.blind = 0;
    if (e.state === 'asleep') { e.state = 'notice'; e.t = -1100; this.emit({ t: 'wake', id: e.id, pos: { ...e.pos } }); }
    else if (e.state === 'idle' || e.state === 'return') { e.state = 'notice'; e.t = -350; }
    if (chain) for (const o of this.enemies) if (o !== e && o.state !== 'asleep' && dist2d(o.pos, e.pos) < 6 && this.sees(o, e)) this.alert(o, false);
  }
  private killEnemy(e: Enemy) {
    e.hp = 0; e.state = 'dead'; e.t = 0; e.run = null; e.aware = false;
    this.save.stats.kills++;
    this.emit({ t: 'death', id: e.id, pos: { ...e.pos } });
    this.gainThreads(e.def.threads);
    if (this.player.lock === e.id) {
      const next = this.enemies.filter((o) => o.hp > 0 && o.aware && dist2d(o.pos, this.player.pos) < 12 && this.sees(this.player, o)).sort((a, b) => dist2d(a.pos, this.player.pos) - dist2d(b.pos, this.player.pos))[0];
      this.player.lock = next?.id ?? null;
    }
    if (!e.def.boss) return;
    this.bossActive = null;
    this.projectiles = [];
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
    const raw = e ? (atk.kind === 'light' ? e.def.light : e.def.heavy) * atk.motion : 90;
    if (p.act?.type === 'dodge') {
      const t = p.act.t;
      if (t >= 40 && t <= s.dodgeInvulnEnd) {
        if (t - 40 <= 140 && !p.buffs.perfect) {
          p.buffs.perfect = 400;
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
      if (e && atk.shape.type !== 'projectile') { e.freeze = 120; this.addPosture(e, s.parryPosture); }
      this.emit({ t: 'parry', id: 0, pos: v3((p.pos.x + origin.x) / 2, p.pos.y + 1.3, (p.pos.z + origin.z) / 2) });
      return 'parry';
    }
    let dmg = mitigated(raw, s.def) * s.dmgTaken * (p.buffs.brado ? 0.75 : 1);
    const dashGuard = p.act?.type === 'attack' && p.act.atk.effects?.some((f) => f.type === 'dash' && f.guard);
    if (parryable && (p.guarding || dashGuard)) {
      const cost = Math.min(45, dmg * 0.4) * s.blockStamina;
      dmg *= s.fam.shield ? 0 : 0.4;
      if (!dashGuard) this.spend(cost);
      this.shove(p, yawTo(origin, p.pos), atk.kind === 'heavy' ? 0.8 : 0.3);
      this.emit({ t: 'hit', from: e?.id ?? -1, to: 0, amount: Math.round(dmg), crit: false, heavy: false, blocked: true, pos, yaw: p.yaw });
      if (dmg >= 1) this.hurtPlayer(Math.round(dmg));
      if (p.stamina <= 0 && !dashGuard && p.hp > 0) { p.act = { type: 'guardbreak', t: 0 }; p.guarding = false; this.emit({ t: 'guardBreak', id: 0, pos }); }
      return 'block';
    }
    if (this.save.hero.gift === 'segunda_pele' && p.sinceHurt > 20000) {
      p.sinceHurt = 0; p.invulnerable = 400;
      this.emit({ t: 'effect', id: 'pele', pos: { ...p.pos }, radius: 1 });
      return 'block';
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
    p.hp = 0; p.act = { type: 'dead', t: 0 }; p.guarding = false; p.counter = null; p.lock = null;
    const boss = this.bossActive?.def.id ?? null;
    let kept = 0;
    if (this.save.hero.gift === 'sem_registro') kept = Math.floor(this.save.hero.threads * 0.5);
    const lost = this.save.hero.threads - kept;
    w.bloodstain = lost > 0 ? { level: this.level.id, pos: [p.safe.x, p.safe.y, p.safe.z], threads: lost } : null;
    this.save.hero.threads = kept;
    this.save.stats.deaths++;
    if (boss) w.flags[`deaths_${boss}`] = Number(w.flags[`deaths_${boss}`] ?? 0) + 1;
    this.emit({ t: 'playerDead', boss });
    this.emit({ t: 'save', reason: 'morte' });
  }

  // --- Recursos ---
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
    p.secondChance = true; p.lock = null; p.buffs = {}; p.cooldowns = {};
    p.act = { type: 'rest', t: 0 };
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
    if (!this.save.world.flags[`hint_${r.id}`] && this.level.id === 'poco') { this.save.world.flags[`hint_${r.id}`] = true; this.emit({ t: 'hint', room: r.id }); }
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
      const verb = pt.kind === 'roca' ? (this.save.world.lit.includes(pt.id) ? 'Descansar na Roca' : 'Acender a Roca') : pt.kind === 'npc' ? `Falar com ${pt.label}` : pt.kind === 'wheel' ? 'Girar a Roda' : 'Usar o elevador';
      consider({ type: 'point', point: pt, pos: pt.pos, label: verb }, pt.kind === 'elevator' || pt.kind === 'wheel' ? 3 : 2.3);
    }
    for (const d of this.level.doors) if (d.type === 'atalho' && !this.isOpen(d)) consider({ type: 'door', door: d, pos: { x: d.x, y: d.y, z: d.z }, label: 'Abrir a grade' });
    const b = this.save.world.bloodstain;
    if (b && b.level === this.level.id) consider({ type: 'meada', pos: v3(...b.pos), label: 'Recolher a Meada' });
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
      this.emit({ t: 'message', text: 'Meada recolhida' });
      this.emit({ t: 'save', reason: 'meada' });
      return 420;
    }
    if (n.type === 'door') {
      // O atalho abre só pelo lado da primeira sala.
      if (this.room.id !== n.door.a) { this.emit({ t: 'message', text: 'Não abre deste lado' }); return 300; }
      this.unlock(n.door);
      return 900;
    }
    const pt = n.point;
    if (pt.kind === 'roca') {
      if (this.inCombat()) { this.emit({ t: 'message', text: 'Há inimigos por perto' }); return 0; }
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
