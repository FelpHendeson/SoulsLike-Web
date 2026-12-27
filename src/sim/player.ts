import { FLASK } from '../data/items';
import { SKILLS } from '../data/skills';
import type { Attack, Skill } from '../data/types';
import { HEAVY, WEAPONS } from '../data/weapons';
import { angleDiff, clamp, DEG, dist2d, turnToward, yawTo } from './math';
import type { Action, Enemy, Intent } from './types';
import type { World } from './world';

const RUN = 4.8, SPRINT = 7, LOCKED = 3.9, GUARD = 2.1;
export const DODGE_MS = 620, BUFFER_MS = 180;
const CRIT = { total: 1050, at: 420, reach: 2.4 };
const BUFFERED: Action[] = ['light', 'heavy', 'dodge', 'flask', 'item', 'skill1', 'skill2', 'skill3', 'skill4', 'interact'];

/** Golpe comum da arma equipada, montado a partir dos dados da família. */
export function weaponAttack(w: World, combo: number, heavy: boolean): Attack {
  const f = w.stats.fam;
  const windup = heavy ? f.windup * HEAVY.windup : f.windup;
  const twin = w.stats.family === 'adagas' && !heavy && combo === 2, reach = w.player.buffs.desperta ? 0.5 : 0;
  const beads = combo === 2 && !heavy ? WEAPONS[w.save.equipped.weapon]?.bonus?.beads : undefined;
  return {
    id: heavy ? 'pesado' : `leve${combo + 1}`,
    clip: heavy ? f.heavyClip : f.clips[combo]!,
    windup, active: f.active, recovery: heavy ? f.recovery * HEAVY.recovery : f.recovery,
    motion: heavy ? f.heavy : beads ? 0.5 : f.light[combo]!,
    posture: (heavy ? 25 : 10) * f.postureMul,
    kind: heavy ? 'heavy' : 'light',
    stamina: heavy ? f.staminaHeavy : f.staminaLight,
    lunge: w.stats.family === 'cajado' ? 0 : heavy ? 1.1 : 0.7,
    hits: twin ? 2 : 1,
    shape: w.stats.family === 'cajado'
      ? { type: 'projectile', look: 'arcane', speed: 18, radius: heavy ? 0.5 : 0.28, range: f.range, aim: 8, ...(beads && { count: beads, spread: 14 }) }
      : { type: 'arc', range: f.range + reach + (heavy ? 0.3 : 0), angle: heavy ? 90 : combo === 2 ? 100 : 130 },
  };
}
/** Um golpe crítico só cabe perto de um inimigo exposto ou de costas e distraído. */
export function critTarget(w: World): Enemy | null {
  const p = w.player;
  for (const e of w.enemies) {
    if (e.hp <= 0 || dist2d(e.pos, p.pos) > CRIT.reach + e.radius || Math.abs(e.pos.y - p.pos.y) > 1.5) continue;
    if (Math.abs(angleDiff(p.yaw, yawTo(p.pos, e.pos))) > 80 * DEG && p.lock !== e.id) continue;
    if (!w.reaches(p.pos, e)) continue;
    if (e.state === 'broken') return e;
    if (!e.aware && !e.def.elite && e.def.id !== 'boneco' && dist2d(e.pos, p.pos) < 1.9 + e.radius && Math.abs(angleDiff(e.yaw, yawTo(e.pos, p.pos))) > 110 * DEG) return e;
  }
  return null;
}

export function updatePlayer(w: World, intent: Intent, dt: number) {
  const p = w.player, s = w.stats;
  for (const a of BUFFERED) if (intent.pressed.has(a)) p.buffer = { action: a, ttl: BUFFER_MS };
  if (intent.pressed.has('lock')) toggleLock(w, intent.camYaw);
  if (intent.pressed.has('lockNext')) cycleLock(w, 1);
  if (intent.pressed.has('lockPrev')) cycleLock(w, -1);
  updateLock(w, dt);
  if (p.freeze > 0) { p.freeze -= dt; return; }

  p.sinceSpend += dt; p.sinceHurt += dt; p.sinceAct += dt; p.sinceParryTry += dt;
  p.invulnerable = Math.max(0, p.invulnerable - dt);
  p.comboTtl -= dt;
  if (p.sinceHurt > 1500 && !p.cooldowns.circulo) p.spellReady = true;
  for (const m of [p.cooldowns, p.buffs]) for (const k in m) { m[k]! -= dt; if (m[k]! <= 0) delete m[k]; }
  if (p.counter) { p.counter.ms -= dt; if (p.counter.ms <= 0) releaseCounter(w); }
  if (p.clones && (p.clones.ms -= dt) <= 0) p.clones = null;
  if (p.mending) { const n = Math.min(p.mending.left, p.mending.perMs * dt); p.hp = Math.min(s.maxHp, p.hp + n); p.mending.left -= n; if (p.mending.left <= 0) { p.mending = null; p.hp = Math.round(p.hp); } }
  if (p.shell && (p.shell.ms -= dt) <= 0) w.burstShell();
  if (s.enRegen) w.gainEnergy((s.enRegen * dt) / 1000);

  // Fôlego: volta 500 ms depois do último gasto e mais devagar com a guarda erguida.
  if (p.sinceSpend > 500 && !p.sprinting && p.act?.type !== 'dead') p.stamina = Math.min(s.maxSt, p.stamina + ((p.guarding ? 15 : s.stRegen) * dt) / 1000);

  const mag = Math.min(1, Math.hypot(intent.move.x, intent.move.z));
  const wantYaw = mag > 0.1 ? Math.atan2(intent.move.x, intent.move.z) : p.yaw;
  const target = w.alive(p.lock);
  const act = p.act;
  let vx = 0, vz = 0;
  p.speed = 0;

  // Segurar a esquiva corre. Fora de combate o toque curto só esquiva ao soltar, para correr não custar uma esquiva.
  if (intent.held.has('dodge')) p.dodgeHeld += dt;
  else {
    if (p.dodgeHeld > 0 && p.dodgeHeld < 200 && !act && !w.inCombat()) p.buffer = { action: 'dodge', ttl: BUFFER_MS };
    p.dodgeHeld = 0;
  }
  if (p.buffer?.action === 'dodge' && intent.pressed.has('dodge') && !w.inCombat() && mag > 0.3 && !act) p.buffer = null;

  if (act) {
    // Corrente de Ar: só os golpes de arma aceleram.
    if (act.type !== 'attack' || act.charging === 0) act.t += dt * (act.type === 'attack' && !act.skill && p.buffs.vento ? 1.2 : 1);
    switch (act.type) {
      case 'dead': w.moveActor(p, 0, 0, dt); return;
      case 'rest': return;
      case 'dodge': {
        // Velocidade que cai ao longo da esquiva; a integral dá a distância pedida.
        const k = act.t / DODGE_MS, v = ((act.dist * 1000) / DODGE_MS) * 1.8 * Math.max(0, 1 - k) ** 0.8;
        vx = act.dx * v; vz = act.dz * v;
        if (act.t >= DODGE_MS) p.act = null;
        break;
      }
      case 'attack': { const m = runAttack(w, act, intent, dt, wantYaw, mag); vx = m.x; vz = m.z; break; }
      case 'flask':
        if (!act.used && act.t >= FLASK.at) {
          act.used = true; p.flasks--;
          p.hp = Math.min(s.maxHp, p.hp + Math.round(s.maxHp * s.flaskHeal));
          if (s.flaskEnergy) w.gainEnergy(s.flaskEnergy);
          w.emit({ t: 'flask', pos: { ...p.pos } });
        }
        if (mag > 0.1) { p.yaw = turnToward(p.yaw, wantYaw, 6 * dt / 1000); vx = Math.sin(wantYaw) * 1.5 * mag; vz = Math.cos(wantYaw) * 1.5 * mag; p.speed = 1.5 * mag; }
        if (act.t >= FLASK.total) p.act = null;
        break;
      case 'item':
        if (!act.used && act.t >= 220) {
          act.used = true;
          const n = (w.save.items.consumables.faca ?? 0) - 1;
          if (n >= 0) {
            w.save.items.consumables.faca = n;
            const aim = target ?? nearestInFront(w, p.yaw, 14, 40);
            if (aim) p.yaw = yawTo(p.pos, aim.pos);
            w.shoot('player', p, { id: 'faca', clip: 'Throw', windup: 0, active: 0, recovery: 0, motion: 0.6, posture: 4, kind: 'light', shape: { type: 'projectile', look: 'knife', speed: 22, radius: 0.25, range: 14 } }, p.yaw, false, aim?.pos);
          }
        }
        if (act.t >= 520) p.act = null;
        break;
      case 'hit': if (act.t >= act.dur) p.act = null; break;
      case 'guardbreak': if (act.t >= 1200) { p.act = null; p.stamina = Math.max(p.stamina, 30); } break;
      case 'interact': if (act.t >= act.dur) p.act = null; break;
      case 'crit': {
        const e = w.enemies.find((x) => x.id === act.target);
        if (e) p.yaw = turnToward(p.yaw, yawTo(p.pos, e.pos), 14 * dt / 1000);
        if (!act.dealt && act.t >= CRIT.at) {
          act.dealt = true;
          if (e && e.hp > 0) {
            w.strikeEnemy(e, { id: 'critico', clip: '', windup: 0, active: 0, recovery: 0, motion: s.critMul, posture: 0, kind: 'heavy', shape: { type: 'none' } }, { crit: true });
            if (e.state === 'broken') { e.t = 2500 - 500; }
          }
        }
        if (act.t >= CRIT.total) p.act = null;
        break;
      }
    }
  }

  // Guarda e aparo
  const free = !p.act;
  const wantGuard = intent.held.has('guard') && free && p.stamina > 0;
  if (wantGuard && !p.guarding) {
    p.guarding = true; p.guardT = 0;
    p.parryOpen = p.sinceParryTry >= 350;
    p.sinceParryTry = 0;
  } else if (wantGuard) p.guardT += dt;
  else p.guarding = false;

  if (p.buffer) {
    if (canStart(w, p.buffer.action)) { const a = p.buffer.action; p.buffer = null; start(w, a, intent, wantYaw, mag); }
    else { p.buffer.ttl -= dt; if (p.buffer.ttl <= 0) p.buffer = null; }
  }

  if (!p.act) {
    const sprint = mag > 0.3 && !p.guarding && p.stamina > 0 && (intent.sprint || (intent.held.has('dodge') && (p.dodgeHeld >= 200 || p.sprinting)));
    if (sprint && !p.sprinting && p.stamina < 8) p.sprinting = false; else p.sprinting = sprint;
    const facing = target && !p.sprinting;
    const max = p.guarding ? GUARD : p.sprinting ? SPRINT : facing ? LOCKED : RUN;
    if (p.sprinting) { p.stamina = Math.max(0, p.stamina - (12 * dt) / 1000); p.sinceSpend = 0; }
    if (mag > 0.1) { vx = Math.sin(wantYaw) * max * mag; vz = Math.cos(wantYaw) * max * mag; p.speed = max * mag; }
    const look = facing ? yawTo(p.pos, target.pos) : p.guarding && mag < 0.1 ? p.yaw : wantYaw;
    if (facing || mag > 0.1) p.yaw = turnToward(p.yaw, look, 13 * dt / 1000);
  } else p.sprinting = false;

  w.moveActor(p, vx, vz, dt);
}

function canStart(w: World, a: Action): boolean {
  const p = w.player, act = p.act;
  if (!act) return true;
  if (act.type !== 'attack' || act.charging > 0) return false;
  const { windup, active, recovery } = act.atk;
  const since = act.t - windup - active;
  if (a === 'dodge') return since >= recovery / 2;
  // O golpe seguinte da sequência encaixa antes do fim da recuperação.
  return (a === 'light' || a === 'heavy') && !act.skill && since >= recovery * 0.55;
}

function start(w: World, a: Action, intent: Intent, wantYaw: number, mag: number) {
  const p = w.player, s = w.stats;
  if (a === 'interact') {
    const ms = w.interact();
    if (ms > 0 && !p.act) p.act = { type: 'interact', t: 0, dur: ms };
    return;
  }
  if (a === 'flask') {
    if (p.flasks <= 0) { w.emit({ t: 'nothing', pos: p.pos }); return; }
    p.guarding = false; p.act = { type: 'flask', t: 0, used: false };
    return;
  }
  if (a === 'item') {
    if ((w.save.items.consumables.faca ?? 0) <= 0) { w.emit({ t: 'nothing', pos: p.pos }); return; }
    p.act = { type: 'item', t: 0, used: false };
    return;
  }
  if (a.startsWith('skill')) { startSkill(w, Number(a.slice(5)) - 1, intent); return; }
  if (p.stamina <= 0) return;
  if (a === 'dodge') {
    w.spend(s.dodgeCost);
    const back = mag <= 0.1;
    const yaw = back ? p.yaw + Math.PI : wantYaw;
    const rel = angleDiff(p.yaw, yaw), locked = w.alive(p.lock) !== null;
    const dir = back ? 'b' : !locked ? 'f' : Math.abs(rel) < 0.8 ? 'f' : Math.abs(rel) > 2.35 ? 'b' : rel > 0 ? 'l' : 'r';
    if (!back && !locked) p.yaw = yaw;
    p.guarding = false; p.comboTtl = 0;
    p.act = { type: 'dodge', t: 0, dx: Math.sin(yaw), dz: Math.cos(yaw), dist: (back ? 2.8 : 4.2) + s.dodgeExtra, dir };
    w.emit({ t: 'dodge', pos: { ...p.pos } });
    return;
  }
  const heavy = a === 'heavy';
  const victim = heavy ? null : critTarget(w);
  p.guarding = false;
  if (victim) { w.spend(8); victim.freeze = Math.max(victim.freeze, 300); p.act = { type: 'crit', t: 0, target: victim.id, dealt: false }; p.yaw = yawTo(p.pos, victim.pos); return; }
  const combo = !heavy && p.comboTtl > 0 ? p.comboNext : 0;
  const atk = weaponAttack(w, combo, heavy);
  if (s.traits.has('sombra') && p.sinceAct >= 2000) p.ambush = true;
  w.spend(atk.stamina!);
  p.act = { type: 'attack', atk, t: 0, combo, heavy, charging: 0, charged: false, skill: null, hitIds: new Map(), fired: false, yaw: aimYaw(w, atk, intent, wantYaw, mag), crit: false };
}

function startSkill(w: World, slot: number, intent: Intent) {
  const p = w.player, id = w.save.hero.skills[slot];
  if (!id) return;
  const sk: Skill = SKILLS[id]!;
  if (p.energy < sk.energy || p.cooldowns[id]) { w.emit({ t: 'noEnergy', pos: p.pos }); return; }
  const target = visibleLock(w) ?? nearestInFront(w, p.yaw, 10, 70);
  let atk: Attack = sk;
  for (const fx of sk.effects ?? []) {
    if (fx.type === 'teleportBehind' && (!target || dist2d(target.pos, p.pos) > fx.range)) { w.emit({ t: 'message', text: 'Nenhum inimigo ao alcance' }); return; }
    if (fx.type === 'copy') {
      const last = w.lastEnemyAttack, src = last && w.enemies.find((e) => e.id === last.id);
      if (!last || !src || dist2d(src.pos, p.pos) > fx.range) { w.emit({ t: 'message', text: 'Nenhum inimigo atacou ainda: não há golpe para copiar' }); return; }
      atk = { ...sk, shape: last.atk.shape };
    }
  }
  p.energy -= sk.energy;
  if (sk.cooldown) p.cooldowns[id] = sk.cooldown;
  p.guarding = false;
  if (w.stats.traits.has('sombra') && p.sinceAct >= 2000 && sk.motion > 0) p.ambush = true;
  p.act = { type: 'attack', atk, t: 0, combo: 0, heavy: sk.kind === 'heavy', charging: 0, charged: false, skill: id, hitIds: new Map(), fired: false, yaw: aimYaw(w, atk, intent, p.yaw, 0), crit: false };
  w.emit({ t: 'skill', name: sk.name, id });
}

/** A mira segura o alvo por um instante depois que ele some; surgir atrás dele exige que esteja à vista. */
function visibleLock(w: World): Enemy | null {
  const e = w.alive(w.player.lock);
  return e && w.reaches(w.player.pos, e) ? e : null;
}
function nearestInFront(w: World, yaw: number, range: number, halfAngle: number): Enemy | null {
  const p = w.player;
  let best: Enemy | null = null, score = Infinity;
  for (const e of w.enemies) {
    if (e.hp <= 0 || e.state === 'asleep') continue;
    const d = dist2d(e.pos, p.pos), a = Math.abs(angleDiff(yaw, yawTo(p.pos, e.pos)));
    if (d > range || a > halfAngle * DEG || Math.abs(e.pos.y - p.pos.y) > 3) continue;
    const v = d + a * 3;
    if (v < score && w.reaches(p.pos, e)) { score = v; best = e; }
  }
  return best;
}
function aimYaw(w: World, atk: Attack, intent: Intent, wantYaw: number, mag: number): number {
  const p = w.player, lock = w.alive(p.lock);
  if (lock) return yawTo(p.pos, lock.pos);
  const base = mag > 0.1 ? wantYaw : p.yaw;
  const reach = atk.shape.type === 'projectile' ? atk.shape.range : 4;
  if (intent.assist) { const e = nearestInFront(w, base, reach, 35); if (e) return yawTo(p.pos, e.pos); }
  return base;
}

type AttackAct = Extract<NonNullable<World['player']['act']>, { type: 'attack' }>;
function runAttack(w: World, act: AttackAct, intent: Intent, dt: number, wantYaw: number, mag: number): { x: number; z: number } {
  const p = w.player, { atk } = act, lock = w.alive(p.lock);
  const aimEnd = atk.windup * 0.7;
  if (act.t < aimEnd || act.charging > 0) {
    if (lock) act.yaw = yawTo(p.pos, lock.pos); else if (mag > 0.3 && !intent.assist) act.yaw = wantYaw;
    p.yaw = turnToward(p.yaw, act.yaw, 16 * dt / 1000);
  }
  // Segurar o pesado no fim do aviso carrega o golpe.
  if (act.heavy && !act.skill && !act.fired && act.t >= atk.windup) {
    if (intent.held.has('heavy') && act.charging < HEAVY.maxHold) {
      const before = act.charging;
      act.charging += dt;
      if (before < HEAVY.charge && act.charging >= HEAVY.charge) { act.charged = true; w.emit({ t: 'charged', pos: { ...p.pos } }); }
      return { x: 0, z: 0 };
    }
    if (act.charged) {
      const push = WEAPONS[w.save.equipped.weapon]?.bonus?.chargedPush;
      act.atk = { ...atk, motion: w.stats.fam.charged, posture: 40 * w.stats.fam.postureMul, ...(push ? { effects: [{ type: 'knockback', distance: push }] } : {}) };
    }
    act.charging = 0;
  }
  let a = act.atk, vx = 0, vz = 0;
  const lungeFrom = a.windup * 0.6, lungeTo = a.windup + a.active;
  if (a.lunge && act.t > lungeFrom && act.t < lungeTo) {
    const gap = lock ? dist2d(lock.pos, p.pos) - lock.radius - p.radius : 9;
    const v = gap < 0.3 ? 0 : (a.lunge * 1000) / (lungeTo - lungeFrom);
    vx = Math.sin(p.yaw) * v; vz = Math.cos(p.yaw) * v;
  }
  const active = act.t >= a.windup && act.t < a.windup + a.active;
  if (act.t >= a.windup && !act.fired) {
    act.fired = true;
    w.emit({ t: 'swing', id: 0, atk: a, charged: act.charged });
    fire(w, act, lock);
    a = act.atk; // o disparo pode ter reforçado o golpe
    if (!act.skill && !act.heavy) { p.comboNext = (act.combo + 1) % 3; }
    if (act.skill && w.save.hero.classId === 'lamina') { p.spellHits = 3; if (w.stats.traits.has('runico3')) p.buffs.firmamento = 6000; }
    p.sinceAct = 0;
  }
  const dash = a.effects?.find((f) => f.type === 'dash');
  if (dash?.type === 'dash' && active) {
    const v = (dash.distance * 1000) / a.active;
    vx = Math.sin(p.yaw) * v; vz = Math.cos(p.yaw) * v;
    if (dash.invulnerable) p.invulnerable = Math.max(p.invulnerable, 20);
  }
  if (active && a.shape.type !== 'none' && a.shape.type !== 'projectile') {
    const hits = a.hits ?? 1, wave = Math.min(hits, 1 + Math.floor(((act.t - a.windup) / a.active) * hits));
    for (const e of w.enemies) {
      if (e.hp <= 0 || (act.hitIds.get(e.id) ?? 0) >= wave || !w.overlaps(a.shape, p.pos, p.yaw, e) || !w.reaches(p.pos, e)) continue;
      act.hitIds.set(e.id, wave);
      w.strikeEnemy(e, a, { spell: !!act.skill, charged: act.charged });
    }
    w.breakInside(a.shape, p.pos, p.yaw);
    if (act.heavy || act.skill) w.scatterBones(a.shape, p.pos, p.yaw);
  }
  if (act.t >= a.windup + a.active) p.comboTtl = 700;
  if (act.t >= a.windup + a.active + a.recovery) { p.act = null; p.sinceAct = 0; }
  return { x: vx, z: vz };
}

/** Efeitos que acontecem uma vez, no começo da fase ativa. */
function fire(w: World, act: AttackAct, lock: Enemy | null) {
  const p = w.player;
  // O aprimoramento do Dom entra antes do disparo, para valer também nos projéteis. O lobo aplica o dele ao surgir.
  if (act.skill?.startsWith('dom_') && act.atk.motion > 0 && act.atk.id !== 'dom_lobo') act.atk = { ...act.atk, motion: act.atk.motion * w.giftPower() };
  if (act.atk.motion > 0) {
    let more = 1;
    if (p.ambush) { more *= 1.4; p.ambush = false; }
    if (act.heavy && !act.skill && p.stored > 0) { more *= 1 + p.stored; p.stored = 0; w.emit({ t: 'effect', id: 'devolve', pos: { ...p.pos }, radius: 1.6 }); }
    if (more > 1) act.atk = { ...act.atk, motion: act.atk.motion * more };
  }
  const a = act.atk;
  if (act.heavy && !act.skill && w.stats.traits.has('aura')) w.shoot('player', p, { id: 'meia_onda', clip: '', windup: 0, active: 0, recovery: 0, motion: 0.5, posture: 8, kind: 'light', shape: { type: 'projectile', look: 'crescent', speed: 14, radius: 0.8, range: 4, pierce: true } }, p.yaw, true, lock?.pos);
  if (a.shape.type === 'projectile') {
    const aim = (a.shape.aim ?? 0) * DEG, near = lock ?? nearestInFront(w, p.yaw, a.shape.range, a.shape.aim ?? 0);
    let yaw = p.yaw;
    if (near) yaw += clamp(angleDiff(yaw, yawTo(p.pos, near.pos)), -aim, aim);
    w.shoot('player', p, act.charged ? { ...a, motion: (a.motion / w.stats.fam.heavy) * w.stats.fam.charged } : a, yaw, !!act.skill, near?.pos);
  }
  if (a.shape.type === 'circle') w.emit({ t: 'effect', id: a.id, pos: { ...p.pos }, radius: a.shape.radius });
  for (const fx of a.effects ?? []) {
    switch (fx.type) {
      case 'teleportBehind': {
        const e = visibleLock(w) ?? nearestInFront(w, p.yaw, fx.range, 80);
        if (!e || dist2d(e.pos, p.pos) > fx.range + 1) break;
        const back = e.yaw + Math.PI, d = e.radius + p.radius + 0.5;
        w.emit({ t: 'effect', id: 'sombra', pos: { ...p.pos }, radius: 1 });
        p.pos.x = e.pos.x; p.pos.y = e.pos.y + 0.05; p.pos.z = e.pos.z;
        w.physics.slide(p.body, p.height, p.pos, Math.sin(back) * d, 0, Math.cos(back) * d);
        p.prev = { ...p.pos }; p.yaw = p.prevYaw = act.yaw = yawTo(p.pos, e.pos);
        p.invulnerable = Math.max(p.invulnerable, 150);
        w.emit({ t: 'effect', id: 'sombra', pos: { ...p.pos }, radius: 1 });
        break;
      }
      case 'mark':
        if (p.rune && dist2d(p.rune, p.pos) <= fx.range && Math.abs(p.rune.y - p.pos.y) < 4) {
          w.emit({ t: 'effect', id: 'runa', pos: { ...p.pos }, radius: 1 });
          p.pos = { ...p.rune }; p.prev = { ...p.pos }; p.rune = null; p.invulnerable = 200;
        } else { p.rune = { ...p.pos }; delete p.cooldowns.salto_runa; }
        w.emit({ t: 'effect', id: 'runa', pos: { ...p.pos }, radius: 1 });
        break;
      case 'taunt':
        for (const e of w.enemies) if (e.hp > 0 && dist2d(e.pos, p.pos) < fx.range && w.sees(e, p)) w.alert(e, false);
        w.emit({ t: 'effect', id: 'brado', pos: { ...p.pos }, radius: fx.range / 2 });
        break;
      case 'buff': p.buffs[fx.id] = fx.ms; w.emit({ t: 'effect', id: fx.id === 'brado' ? 'eco' : fx.id, pos: { ...p.pos }, radius: 1.8 }); break;
      case 'pay': { const cost = Math.floor(p.hp * fx.hpFraction); p.hp = Math.max(1, p.hp - cost); w.gainEnergy(fx.energy); w.emit({ t: 'effect', id: 'divida', pos: { ...p.pos }, radius: 1 }); break; }
      case 'summon': w.wolves = [{ id: w.newId(), pos: { x: p.pos.x + 1, y: p.pos.y, z: p.pos.z }, prev: { ...p.pos }, yaw: p.yaw, ms: fx.ms, bite: 400, every: fx.every, motion: a.motion * w.giftPower() }]; break;
      case 'slow':
        for (const e of w.enemies) if (dist2d(e.pos, p.pos) < fx.range) e.slow = { ms: fx.ms, amount: Math.min(0.8, (e.def.boss ? fx.bossAmount : fx.amount) * w.giftPower()) };
        w.emit({ t: 'effect', id: 'relogio', pos: { ...p.pos }, radius: fx.range });
        break;
      case 'counter': p.counter = { ms: fx.ms, stored: 0, cap: fx.cap * w.giftPower(), ...(fx.reply && { reply: fx.reply }) }; w.emit({ t: 'effect', id: fx.reply ? 'postura_vento' : 'devolucao', pos: { ...p.pos }, radius: 1.4 }); break;
      case 'zone': {
        const e = fx.on === 'target' ? visibleLock(w) ?? nearestInFront(w, p.yaw, fx.range ?? 10, 70) : null, d = e ? dist2d(e.pos, p.pos) : 0;
        // Sem alvo, cai alguns passos à frente, ou aos pés se houver parede.
        const ahead = (m: number) => ({ x: p.pos.x + Math.sin(p.yaw) * m, y: p.pos.y, z: p.pos.z + Math.cos(p.yaw) * m });
        const at = e && d <= (fx.range ?? 10) ? { ...e.pos } : ahead(fx.on === 'self' ? 1 : w.physics.blocked({ ...p.pos, y: p.pos.y + 1 }, { ...ahead(5), y: p.pos.y + 1 }) ? 0 : 4.5);
        w.addZone(fx, a.id, at, p.yaw);
        break;
      }
      case 'clones': p.clones = { ms: fx.ms, count: fx.count, share: fx.share }; w.emit({ t: 'effect', id: 'sombra', pos: { ...p.pos }, radius: 2 }); break;
      case 'heal': p.mending = { left: w.stats.maxHp * fx.fraction, perMs: (w.stats.maxHp * fx.fraction) / fx.ms }; break;
      case 'shell': p.shell = { hp: Math.round(w.stats.maxHp * fx.fraction), ms: fx.ms, motion: fx.motion, posture: fx.posture, radius: fx.radius }; w.emit({ t: 'effect', id: 'runa', pos: { ...p.pos }, radius: 1.6 }); break;
      case 'link': {
        const near = w.enemies.filter((e) => e.hp > 0 && e.state !== 'asleep' && dist2d(e.pos, p.pos) < fx.range && w.reaches(p.pos, e)).sort((x, y) => dist2d(x.pos, p.pos) - dist2d(y.pos, p.pos)).slice(0, fx.count);
        for (const e of w.enemies) e.linked = 0;
        for (const e of near) { e.linked = fx.ms; w.alert(e); }
        p.link = fx.share;
        break;
      }
      default: break;
    }
  }
}
function releaseCounter(w: World) {
  const p = w.player, c = p.counter!;
  p.counter = null;
  w.emit({ t: 'effect', id: 'devolucao', pos: { ...p.pos }, radius: 6 });
  if (c.stored <= 0) return;
  for (const e of w.enemies) {
    if (e.hp <= 0 || dist2d(e.pos, p.pos) > 6 + e.radius || !w.reaches(p.pos, e)) continue;
    w.hurtEnemy(e, Math.max(1, Math.round(Math.min(c.stored * 2, w.stats.attack * c.cap))), false, true, yawTo(p.pos, e.pos));
  }
}

// --- Mira travada ---
const LOCK = { range: 18, drop: 22, blind: 2000 };
function lockable(w: World) { return w.enemies.filter((e) => e.hp > 0 && e.state !== 'asleep' && dist2d(e.pos, w.player.pos) <= LOCK.range && w.sees(w.player, e)); }
function toggleLock(w: World, camYaw: number) {
  const p = w.player;
  if (p.lock !== null) { p.lock = null; return; }
  const list = lockable(w).map((e) => ({ e, a: Math.abs(angleDiff(camYaw, yawTo(p.pos, e.pos))) + dist2d(e.pos, p.pos) * 0.01 })).filter((x) => x.a < 1.3).sort((a, b) => a.a - b.a);
  p.lock = list[0]?.e.id ?? null; p.lockBlind = 0;
}
function cycleLock(w: World, dir: 1 | -1) {
  const p = w.player, cur = w.alive(p.lock);
  if (!cur) return;
  const base = yawTo(p.pos, cur.pos);
  const list = lockable(w).filter((e) => e !== cur).map((e) => ({ e, a: angleDiff(base, yawTo(p.pos, e.pos)) * -dir })).filter((x) => x.a > 0).sort((a, b) => a.a - b.a);
  if (list[0]) p.lock = list[0].e.id;
}
function updateLock(w: World, dt: number) {
  const p = w.player, e = w.alive(p.lock);
  if (p.lock === null) return;
  if (!e || dist2d(e.pos, p.pos) > LOCK.drop) { p.lock = null; return; }
  p.lockBlind = w.sees(p, e) ? 0 : p.lockBlind + dt;
  if (p.lockBlind > LOCK.blind) p.lock = null;
}
