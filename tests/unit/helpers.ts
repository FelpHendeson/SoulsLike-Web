import ossuario from '../../src/data/levels/ossuario.json';
import patamar from '../../src/data/levels/patamar.json';
import poco from '../../src/data/levels/poco.json';
import type { ClassId } from '../../src/data/types';
import { angleDiff, dist2d, Rng, yawTo } from '../../src/sim/math';
import { buildLevel } from '../../src/sim/level';
import { newSave, type Save } from '../../src/sim/save';
import type { Action, Enemy, Intent, SimEvent } from '../../src/sim/types';
import { chooseCard } from '../../src/sim/wheel';
import { STEP, World } from '../../src/sim/world';

export const levels = { poco: buildLevel(poco), ossuario: buildLevel(ossuario), patamar: buildLevel(patamar) };
export function saveWith(classId: ClassId = 'espadachim', gift = 'mao_leve', level = 1): Save {
  const s = newSave('teste', 'Teste', { skin: 0, hair: 0, cloth: 0 }, 7, '2026-01-01T00:00:00Z');
  s.wheel.hand = [{ classId, gift }];
  chooseCard(s, 0);
  s.hero.level = level;
  return s;
}
export function intent(o: Partial<{ x: number; z: number; press: Action[]; hold: Action[]; cam: number }> = {}): Intent {
  return { move: { x: o.x ?? 0, z: o.z ?? 0 }, camYaw: o.cam ?? 0, pressed: new Set(o.press), held: new Set([...(o.hold ?? []), ...(o.press ?? [])]), sprint: false, assist: false };
}
/** Avança o tempo e devolve os eventos que aconteceram. */
export function run(w: World, ms: number, i: Intent = intent()): SimEvent[] {
  const out: SimEvent[] = [];
  for (let t = 0; t < ms; t += STEP) { w.step(i); out.push(...w.events); w.events.length = 0; }
  return out;
}
export function arena(save: Save) {
  const w = new World(levels.poco, save, 1);
  w.enemies.length = 0;
  return w;
}
export function teleport(w: World, room: string, fx = 0.5, fz = 0.5) {
  const r = w.level.rooms[room]!;
  w.player.pos = { x: r.x0 + (r.x1 - r.x0) * fx, y: (r.ramp ? 4 : r.y) + 0.02, z: r.z0 + (r.z1 - r.z0) * fz };
  w.player.prev = { ...w.player.pos };
}

/** Jogador mediano: esquiva a tempo na maior parte das vezes, bate nas aberturas e bebe quando está mal. */
export class Bot {
  private rng: Rng;
  private plans = new Map<number, { key: string; dodge: boolean; early: number }>();
  private shots = new Map<number, boolean>();
  constructor(private w: World, seed: number, private skill = 0.8) { this.rng = new Rng(seed); }
  think(): Intent {
    const { w } = this, p = w.player;
    const e = w.enemies.filter((x) => x.hp > 0 && x.aware).sort((a, b) => dist2d(a.pos, p.pos) - dist2d(b.pos, p.pos))[0];
    if (!e) return intent();
    const press: Action[] = [];
    if (p.lock === null) press.push('lock');
    const yaw = yawTo(p.pos, e.pos), d = dist2d(p.pos, e.pos) - e.radius - p.radius;
    const danger = w.enemies.some((x) => x.hp > 0 && dist2d(x.pos, p.pos) < 7 && this.danger(x)) || this.shot();
    let mx = 0, mz = 0;
    if (danger && !p.act) {
      const side = yaw + 0.9; // para dentro e para o lado: termina perto, nas costas
      press.push('dodge'); mx = Math.sin(side); mz = Math.cos(side);
      return intent({ x: mx, z: mz, press, cam: yaw });
    }
    // Projétil a caminho: anda para o lado em vez de atacar, como qualquer pessoa.
    if (!p.act && w.projectiles.some((q) => q.owner === 'enemy' && dist2d(q.pos, p.pos) < 11 && Math.abs(angleDiff(Math.atan2(q.vel.x, q.vel.z), yawTo(q.pos, p.pos))) < 0.8)) return intent({ x: Math.cos(yaw), z: -Math.sin(yaw), press, cam: yaw });
    // Só ataca se o golpe couber no tempo que resta ao inimigo.
    const need = w.stats.fam.windup + w.stats.fam.recovery * 0.5;
    const step = e.run?.steps[e.run.step];
    const left = step && e.run!.step === e.run!.steps.length - 1 ? step.windup + step.active + step.recovery - e.run!.t : 0;
    const open = e.state === 'broken' || e.state === 'stuck' || e.state === 'phase' || (w.stats.family === 'cajado' && !!e.run?.move.ranged && e.run.t < step!.windup - 420) || (!!step && e.run!.t > step.windup + 150 && left > need);
    const range = w.stats.fam.range * (w.stats.family === 'cajado' ? 0.55 : 0.8);
    if (p.hp < w.stats.maxHp * 0.42 && p.flasks > 0 && !p.act && (open || d > 4)) press.push('flask');
    else if (d > range) { mx = Math.sin(yaw); mz = Math.cos(yaw); }
    else if ((open || (e.state === 'chase' && e.cooldown > need)) && p.stamina > 30 && Math.abs(angleDiff(p.yaw, yaw)) < 0.6) {
      const slot = w.save.hero.skills.findIndex((s, i) => i < 2 && s && ['corte_crescente', 'lanca_arcana', 'leque_laminas', 'investida_escudo', 'fio_mana', 'puxao'].includes(s));
      press.push(open && p.energy > 45 && slot >= 0 ? (`skill${slot + 1}` as Action) : 'light');
    } else if (d < range * 0.5 && w.stats.family === 'cajado') { mx = -Math.sin(yaw); mz = -Math.cos(yaw); }
    return intent({ x: mx, z: mz, press, cam: yaw });
  }
  private danger(e: Enemy) {
    if (!e.run) return false;
    const a = e.run.steps[e.run.step]!, key = `${e.id}:${e.run.move.id}:${e.run.step}`;
    if (a.shape.type === 'none' || a.shape.type === 'projectile') return false;
    let plan = this.plans.get(e.id);
    if (plan?.key !== key) this.plans.set(e.id, (plan = { key, dodge: this.rng.next() < this.skill, early: this.rng.range(60, a.shape.type === 'circle' ? 190 : 260) }));
    const left = a.windup - e.run.t;
    if (e.run.t > a.windup) { this.plans.delete(e.id); return false; }
    return plan.dodge && left <= plan.early && left > 0;
  }
  /** Projétil a menos de um quarto de segundo do corpo. */
  private shot() {
    const { w } = this, p = w.player;
    return w.projectiles.some((q) => {
      if (q.owner !== 'enemy') return false;
      const d = dist2d(q.pos, p.pos), v = Math.hypot(q.vel.x, q.vel.z);
      if (d / v > 0.22 || Math.abs(angleDiff(Math.atan2(q.vel.x, q.vel.z), yawTo(q.pos, p.pos))) > 0.6) return false;
      if (!this.shots.has(q.id)) this.shots.set(q.id, this.rng.next() < this.skill);
      return this.shots.get(q.id)!;
    });
  }
}
