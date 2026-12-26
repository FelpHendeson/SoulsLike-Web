import { beforeAll, describe, expect, it } from 'vitest';
import { BOSS_LOOT, LOOT } from '../../src/data/placements';
import type { ClassId } from '../../src/data/types';
import { initPhysics } from '../../src/sim/physics';
import { parseSave } from '../../src/sim/save';
import type { Enemy } from '../../src/sim/types';
import { STEP, World } from '../../src/sim/world';
import { intent, levels, run, saveWith, teleport } from './helpers';

beforeAll(initPhysics);

const zone = (cls: ClassId = 'espadachim') => new World(levels.ossuario, saveWith(cls, 'mao_leve', 14), 1);
/** Só um inimigo na sala, consciente e parado à frente do jogador. */
function face(w: World, kind: string, room: string, gap = 1.6): Enemy {
  w.enemies.length = 0;
  teleport(w, room, 0.5, 0.4);
  const p = w.player; p.yaw = 0;
  const e = w.addEnemy(kind, { x: p.pos.x, y: p.pos.y, z: p.pos.z + gap }, Math.PI, w.level.rooms[room]!);
  e.aware = true; e.state = 'chase'; e.cooldown = 1e9;
  run(w, STEP);
  return e;
}
function force(e: Enemy, id: string) { const move = e.def.moves.find((m) => m.id === id)!; e.run = { move, steps: move.steps, step: 0, t: 0, hit: false, fired: false }; e.state = 'attack'; }
const light = { id: 'x', clip: '', windup: 0, active: 0, recovery: 0, motion: 99, posture: 0, kind: 'light', shape: { type: 'none' } } as const;

describe('Ossuário', () => {
  it('entrega 6 Fichas, o Fuso, o Contrapeso, 2 Gotas, 2 Lembranças e as duas armaduras', () => {
    const all = [...LOOT.ossuario!.flatMap((l) => l.gives), ...BOSS_LOOT.catraca!, ...BOSS_LOOT['porta-osso']!], ids = all.flatMap((g) => ('id' in g ? [g.id] : []));
    expect(all.reduce((a, g) => a + (g.type === 'ticket' ? g.n : 0), 0)).toBe(6);
    expect(all.filter((g) => g.type === 'flask')).toHaveLength(2);
    expect(all.filter((g) => g.type === 'memory')).toHaveLength(2);
    expect(ids).toEqual(expect.arrayContaining(['fuso_rachado', 'contrapeso', 'chave_arquivo', 'arm_cinzas', 'arm_costelas', 'car_ferro', 'car_gume', 'foi_osso', 'caj_rosario']));
  });
  it('osso derrubado por golpe leve se remonta uma vez com 40%; por pesado, não', () => {
    const w = zone(), e = face(w, 'ossario', 'O2');
    const fios = w.save.hero.threads;
    w.strikeEnemy(e, light, {});
    expect(e.state).toBe('bones');
    expect(w.save.hero.threads).toBe(fios);
    run(w, 4200);
    expect(e.hp).toBe(60);
    w.strikeEnemy(e, light, {});
    expect(e.state).toBe('dead');
    expect(w.save.hero.threads).toBeGreaterThan(fios);
    const o = face(w, 'ossario', 'O2');
    w.strikeEnemy(o, { ...light, kind: 'heavy' }, {});
    expect(o.state).toBe('dead');
    const n = face(w, 'ossario', 'O2');
    w.strikeEnemy(n, light, { spell: true });
    expect(n.state).toBe('dead');
  });
  it('um pesado sobre os ossos no chão termina o serviço', () => {
    const w = zone(), e = face(w, 'ossario', 'O2', 1.4);
    w.strikeEnemy(e, light, {});
    run(w, STEP, intent({ press: ['heavy'] })); run(w, 1200);
    expect(e.state).toBe('dead');
  });
  it('a acólita abençoa um aliado, e qualquer golpe interrompe', () => {
    const w = zone(), a = face(w, 'acolita', 'O3', 3), o = w.addEnemy('lanceiro', { ...a.pos, x: a.pos.x + 3 }, 0, a.spawnRoom);
    o.aware = true; o.state = 'chase'; o.cooldown = 1e9;
    force(a, 'bencao'); run(w, 1700);
    expect(o.blessed.ms).toBeGreaterThan(7000);
    o.blessed.ms = 0; force(a, 'bencao'); run(w, 1400);
    w.strikeEnemy(a, { ...light, motion: 0.1 }, {});
    run(w, 600);
    expect(o.blessed.ms).toBe(0);
  });
  it('os três ossos saem um de cada vez', () => {
    const w = zone(), a = face(w, 'acolita', 'O3', 8);
    force(a, 'tresossos');
    const shots = run(w, 1500).filter((e) => e.t === 'shoot');
    expect(shots).toHaveLength(3);
  });
  it('a investida do Porta-Osso prende na parede por 2 s e o prêmio vem uma vez só', () => {
    const w = zone();
    w.enemies = w.enemies.filter((x) => x.def.elite);
    const e = w.enemies[0]!, r = e.spawnRoom;
    e.aware = true; e.pos = { x: r.x1 - 4, y: 0.02, z: (r.z0 + r.z1) / 2 }; e.yaw = Math.PI / 2; force(e, 'investida'); e.run!.t = 600;
    teleport(w, 'O10');
    run(w, 1000);
    expect(e.state).toBe('stuck');
    const at = w.time; while (e.state === 'stuck') run(w, STEP);
    expect(w.time - at).toBeGreaterThan(1300); expect(w.time - at).toBeLessThan(2100);
    w.strikeEnemy(e, { ...light, motion: 999 }, {});
    expect(w.save.items.keys).toContain('fuso_rachado');
    w.rest('ossuario:O1');
    expect(w.enemies.some((x) => x.def.elite)).toBe(false);
  });
  it('a porta do arquivo só abre com a chave', () => {
    const w = zone(); w.enemies.length = 0;
    const d = w.level.doors.find((x) => x.type === 'chave')!, p = w.player, press = () => { p.pos = { x: d.x, y: 0.02, z: d.z - 1.5 }; run(w, 60); run(w, STEP, intent({ press: ['interact'] })); run(w, 1000); };
    press(); expect(w.isOpen(d)).toBe(false);
    w.save.items.keys.push('chave_arquivo');
    press(); expect(w.isOpen(d)).toBe(true);
  });
  it('a placa de espinhos tira 30% da vida por ciclo e a esquiva passa', () => {
    const w = zone(); w.enemies.length = 0;
    const t = w.traps[0]!, p = w.player;
    p.pos = { ...t.pos, y: t.pos.y + 0.02 };
    run(w, 2000);
    expect(w.stats.maxHp - p.hp).toBe(Math.round(w.stats.maxHp * 0.3));
  });
  it('a arena fecha, a Catraca chama no máximo 3, perde rodas na fase 2 e leva os contados junto', () => {
    const w = zone();
    teleport(w, 'O12'); run(w, 60);
    teleport(w, 'O11', 0.75, 0.5); run(w, 60);
    const b = w.bossActive!;
    expect(b.def.id).toBe('catraca');
    w.player.invulnerable = 1e9;
    b.state = 'chase'; force(b, 'chamar'); run(w, 1700);
    expect(w.enemies.filter((e) => e.raised)).toHaveLength(3);
    expect(w.enemies.filter((e) => e.raised).every((e) => e.def.hp === 50 && e.def.threads === 0 && !e.def.revive)).toBe(true);
    b.run = null; b.state = 'chase'; b.hp = b.def.hp * 0.55; run(w, 1600);
    expect(b.phase).toBe(2);
    w.addPosture(b, 999); expect(b.wheels).toBe(2);
    b.state = 'chase'; b.hp = b.def.hp * 0.2; b.run = null; run(w, 50);
    expect(b.phase).toBe(3); expect(b.wheels).toBe(0);
    w.strikeEnemy(b, { ...light, motion: 9999 }, {});
    expect(w.enemies.some((e) => e.raised && e.hp > 0)).toBe(false);
    expect(w.save.world.bossesDown).toEqual(['catraca']);
    expect(w.save.items.keys).toContain('contrapeso');
    expect(parseSave(JSON.parse(JSON.stringify(w.save)))).not.toBeNull();
  });
});
