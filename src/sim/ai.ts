import { BOSS_PHASE, CHAIN_STUCK_MS } from '../data/enemies';
import type { EnemyMove } from '../data/types';
import { angleDiff, clamp, DEG, dist2d, turnToward, yawTo, type V3 } from './math';
import { doorPath, roomAt } from './level';
import type { Enemy } from './types';
import type { World } from './world';

const SIGHT = 12, CONE = 55 * DEG, HEAR_RUN = 5, HEAR_FIGHT = 8, LEASH = 12;
const TURN = 180 * DEG;
export const BROKEN_MS = 2500;

export function updateEnemy(w: World, e: Enemy, worldDt: number) {
  if (e.freeze > 0) { e.freeze -= worldDt; return; }
  let dt = worldDt;
  if (e.slow.ms > 0) { e.slow.ms -= worldDt; dt *= 1 - e.slow.amount; }
  const p = w.player;
  e.t += dt;
  e.speed = 0;
  if (e.state === 'dead') return;
  tickStatus(w, e, worldDt);
  if (e.hp <= 0) return;
  e.sincePosture += dt;
  if (e.sincePosture > 3000 && e.state !== 'broken') e.posture = Math.max(0, e.posture - (8 * dt) / 1000);
  e.cooldown -= dt; e.lift = Math.max(0, e.lift - dt); e.flinchT -= dt;
  if (e.flinchT <= 0) e.flinches = 0;
  if (e.def.id === 'boneco') { if (e.state === 'broken' && e.t > BROKEN_MS) e.state = 'idle'; w.moveActor(e, 0, 0, dt); return; }

  const d = dist2d(e.pos, p.pos), alive = p.act?.type !== 'dead';
  if (!e.aware && alive && !e.def.boss) sense(w, e, d);

  switch (e.state) {
    case 'asleep': return;
    case 'idle': w.moveActor(e, 0, 0, dt); return;
    case 'notice':
      e.yaw = turnToward(e.yaw, yawTo(e.pos, p.pos), (TURN * dt) / 1000);
      w.moveActor(e, 0, 0, dt);
      if (e.t >= 0) { e.state = 'chase'; e.t = 0; }
      return;
    case 'stagger': w.moveActor(e, 0, 0, dt); if (e.t >= 0) { e.state = 'chase'; e.t = 0; e.cooldown = Math.max(e.cooldown, 150); } return;
    case 'broken': w.moveActor(e, 0, 0, dt); if (e.t >= BROKEN_MS) { e.state = 'chase'; e.t = 0; e.cooldown = 300; } return;
    case 'stuck': if (e.t >= CHAIN_STUCK_MS) { e.state = 'chase'; e.t = 0; e.cooldown = 200; } return;
    case 'phase': if (e.t >= BOSS_PHASE.pause) { e.state = 'chase'; e.t = 0; e.cooldown = 0; } return;
    case 'return': goHome(w, e, dt); return;
    case 'attack': runMove(w, e, dt); return;
    case 'chase': break;
  }

  if (!alive) { w.moveActor(e, 0, 0, dt); return; }
  if (e.def.boss && e.phase === 1 && e.hp <= e.def.hp * BOSS_PHASE.at) {
    e.phase = 2; e.state = 'phase'; e.t = 0;
    w.emit({ t: 'boss', id: e.def.id, phase: 'two' });
    return;
  }
  const seen = w.sees(e, p);
  e.blind = seen ? 0 : e.blind + dt;
  if (!e.def.boss && (leashed(e) || e.blind > 6000)) { e.state = 'return'; e.aware = false; e.run = null; return; }

  const face = yawTo(e.pos, p.pos);
  e.yaw = turnToward(e.yaw, seen ? face : e.yaw, (TURN * 1.5 * dt) / 1000);

  if (seen && e.cooldown <= 0) {
    const move = chooseMove(w, e, d);
    if (move && tokenFree(w, e, move) && Math.abs(angleDiff(e.yaw, face)) < 35 * DEG) { startMove(w, e, move); return; }
  }
  maneuver(w, e, d, seen, dt);
}

function sense(w: World, e: Enemy, d: number) {
  const p = w.player;
  if (e.state === 'asleep') { if (d < 3.2) w.alert(e, false); return; }
  if (d > SIGHT || Math.abs(e.pos.y - p.pos.y) > 3) return;
  const inCone = Math.abs(angleDiff(e.yaw, yawTo(e.pos, p.pos))) < CONE;
  const hears = (p.sprinting && d < HEAR_RUN) || (w.enemies.some((o) => o !== e && o.state === 'attack' && dist2d(o.pos, e.pos) < HEAR_FIGHT) && d < HEAR_FIGHT);
  if ((inCone || hears) && w.sees(e, p)) w.alert(e);
}

/** Até 12 m da sala de origem; depois disso volta e recupera a vida. */
function leashed(e: Enemy) {
  const r = e.spawnRoom;
  const dx = Math.max(r.x0 - e.pos.x, 0, e.pos.x - r.x1), dz = Math.max(r.z0 - e.pos.z, 0, e.pos.z - r.z1);
  return Math.hypot(dx, dz) > LEASH;
}

function chooseMove(w: World, e: Enemy, d: number): EnemyMove | null {
  const gap = d - w.player.radius;
  const fits = e.def.moves.filter((m) => gap >= m.min && gap <= m.max);
  if (!fits.length) return null;
  const weights = fits.map((m) => m.weight * (m.id === e.lastMove ? 0.35 : 1));
  let roll = w.rng.next() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < fits.length; i++) { roll -= weights[i]!; if (roll <= 0) return fits[i]!; }
  return fits[0]!;
}
/** No máximo dois corpo a corpo e um à distância atacam ao mesmo tempo. */
function tokenFree(w: World, e: Enemy, move: EnemyMove) {
  const busy = w.enemies.filter((o) => o !== e && o.state === 'attack' && !!o.run?.move.ranged === !!move.ranged).length;
  return busy < (move.ranged ? 1 : 2);
}

function startMove(w: World, e: Enemy, move: EnemyMove) {
  const steps = e.phase === 2 && move.phase2 ? [...move.steps, ...move.phase2] : move.steps;
  e.run = { move, steps, step: 0, t: 0, hit: false, fired: false };
  e.state = 'attack'; e.t = 0; e.lastMove = move.id;
  telegraph(w, e);
}
function telegraph(w: World, e: Enemy) {
  const a = e.run!.steps[e.run!.step]!;
  w.emit({ t: 'telegraph', id: e.id, kind: a.kind, ms: a.windup, shape: a.shape });
}

function runMove(w: World, e: Enemy, dt: number) {
  const run = e.run!, a = run.steps[run.step]!, p = w.player;
  run.t += dt;
  // Só segue o jogador na primeira metade do aviso.
  if (run.t < a.windup / 2) e.yaw = turnToward(e.yaw, yawTo(e.pos, p.pos), (TURN * dt) / 1000);
  let vx = 0, vz = 0;
  const from = a.windup * 0.7, to = a.windup + a.active;
  if (a.lunge && run.t > from && run.t < to && dist2d(e.pos, p.pos) > e.radius + p.radius + 0.15) {
    const v = (a.lunge * 1000) / (to - from);
    vx = Math.sin(e.yaw) * v; vz = Math.cos(e.yaw) * v;
  }
  w.moveActor(e, vx, vz, dt);
  if (run.t >= a.windup && !run.fired) {
    run.fired = true;
    w.lastEnemyAttack = { atk: a, id: e.id };
    w.emit({ t: 'swing', id: e.id, atk: a, charged: false });
    if (a.shape.type === 'projectile') { w.shoot('enemy', e, a, e.yaw, false, p.pos); run.hit = true; }
    else if (a.shape.type === 'line') {
      const pillar = w.breakInside(a.shape, e.pos, e.yaw, true);
      if (pillar && a.id === 'corrente') { e.run = null; e.state = 'stuck'; e.t = 0; w.emit({ t: 'message', text: 'A corrente prendeu no pilar' }); return; }
    } else w.breakInside(a.shape, e.pos, e.yaw, e.def.boss);
  }
  if (run.t >= a.windup && run.t < to && !run.hit && w.overlaps(a.shape, e.pos, e.yaw, p) && w.reaches(e.pos, p)) {
    // A esquiva conta como golpe evitado, mas a fase ativa ainda pode pegar quem ficar no lugar.
    if (w.strikePlayer(e, a, e.pos) !== 'miss') run.hit = true;
    if (!e.run) return;
  }
  if (run.t < to + a.recovery) return;
  if (run.step + 1 < run.steps.length) { run.step++; run.t = 0; run.hit = false; run.fired = false; telegraph(w, e); return; }
  e.run = null; e.state = 'chase'; e.t = 0;
  e.cooldown = e.def.boss ? w.rng.range(150, 550) : w.rng.range(500, 1300);
}

function maneuver(w: World, e: Enemy, d: number, seen: boolean, dt: number) {
  const p = w.player, def = e.def;
  const speed = def.speed * (e.phase === 2 ? BOSS_PHASE.speed : 1);
  const reach = Math.max(...def.moves.map((m) => m.max)), close = Math.min(...def.moves.map((m) => m.max));
  if (!seen) { walkTo(w, e, p.pos, speed, dt); return; }
  if (def.keepAway) {
    if (d < def.keepAway) return stepBy(w, e, yawTo(p.pos, e.pos), speed, dt);
    if (d > reach) return walkTo(w, e, p.pos, speed, dt);
    return strafe(w, e, speed * 0.35, dt);
  }
  // Sem vez para atacar: cerca a 3 a 5 m. Com vez: fecha a distância.
  const others = w.enemies.filter((o) => o !== e && o.hp > 0 && o.aware && !o.def.keepAway && (o.state === 'attack' || dist2d(o.pos, p.pos) < d)).length;
  if (others >= 2 && d < 4.5) return d < 3 ? stepBy(w, e, yawTo(p.pos, e.pos), speed * 0.7, dt) : strafe(w, e, speed * 0.5, dt);
  if (d - p.radius > close * 0.85) return walkTo(w, e, p.pos, d > 6 && def.boss ? speed * 1.35 : speed, dt);
  strafe(w, e, speed * 0.45, dt);
}
function strafe(w: World, e: Enemy, speed: number, dt: number) {
  e.strafeT -= dt;
  if (e.strafeT <= 0) { e.strafe = w.rng.next() < 0.5 ? -1 : 1; e.strafeT = w.rng.range(900, 2200); }
  stepBy(w, e, e.yaw + (Math.PI / 2) * e.strafe, speed, dt);
}
function stepBy(w: World, e: Enemy, yaw: number, speed: number, dt: number) {
  e.speed = speed;
  w.moveActor(e, Math.sin(yaw) * speed, Math.cos(yaw) * speed, dt);
}

/** Anda pelo grafo de portas e desvia dos adereços testando ângulos ao redor da direção desejada. */
export function walkTo(w: World, e: Enemy, goal: V3, speed: number, dt: number) {
  const here = roomAt(w.level, e.pos.x, e.pos.z, e.pos.y), there = roomAt(w.level, goal.x, goal.z, goal.y);
  let aim: { x: number; z: number } = goal;
  if (here && there && here !== there) {
    const path = doorPath(w.level, here.id, there.id, (door) => w.isOpen(door));
    const door = path?.[0];
    if (door) {
      // Mira um pouco além do vão, para não parar na soleira.
      const next = w.level.rooms[door.a === here.id ? door.b : door.a]!;
      const s = door.axis === 'x' ? Math.sign((next.x0 + next.x1) / 2 - door.x) : Math.sign((next.z0 + next.z1) / 2 - door.z);
      aim = door.axis === 'x' ? { x: door.x + s, z: door.z } : { x: door.x, z: door.z + s };
    }
  }
  const want = yawTo(e.pos, aim), ahead = Math.min(1.6 + e.radius, dist2d(e.pos, aim));
  let yaw = want;
  for (const off of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
    const a = want + off * (e.strafe || 1);
    const blocked = w.props.some((pr) => {
      const dx = pr.pos.x - e.pos.x, dz = pr.pos.z - e.pos.z, along = clamp(dx * Math.sin(a) + dz * Math.cos(a), 0, ahead);
      return Math.abs(pr.pos.y - e.pos.y) < 2 && Math.hypot(dx - Math.sin(a) * along, dz - Math.cos(a) * along) < pr.r * 0.85 + e.radius + 0.05;
    });
    if (!blocked) { yaw = a; break; }
  }
  e.yaw = turnToward(e.yaw, yaw, (TURN * 1.5 * dt) / 1000);
  stepBy(w, e, yaw, speed, dt);
}
function goHome(w: World, e: Enemy, dt: number) {
  if (dist2d(e.pos, e.home) < 0.5) { e.state = 'idle'; e.hp = e.def.hp; e.posture = 0; e.yaw = e.homeYaw; return; }
  if (e.t > 25000) { e.pos = { ...e.home }; return; }
  walkTo(w, e, e.home, e.def.speed, dt);
}

function tickStatus(w: World, e: Enemy, dt: number) {
  for (const id of ['queimadura', 'corte'] as const) {
    const s = e.status[id];
    if (!s) continue;
    if (s.activeMs > 0) {
      const before = Math.ceil(s.activeMs / 1000);
      s.activeMs -= dt;
      if (id === 'queimadura' && Math.ceil(Math.max(0, s.activeMs) / 1000) < before) w.hurtEnemy(e, Math.max(1, Math.round(e.def.hp * (e.def.boss ? 0.004 : 0.02))), false, false, e.yaw);
    } else if ((s.idle += dt) > 3000) s.value = Math.max(0, s.value - (10 * dt) / 1000);
  }
}
