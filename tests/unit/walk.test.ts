import { beforeAll, expect, test } from 'vitest';
import { doorPath, floorAt } from '../../src/sim/level';
import { yawTo } from '../../src/sim/math';
import { initPhysics } from '../../src/sim/physics';
import { World } from '../../src/sim/world';
import { intent, levels, run, saveWith, teleport } from './helpers';

beforeAll(() => initPhysics());

/** Anda de verdade, com colisão, de sala em sala, desviando de adereços quando trava. */
function walk(w: World, goal: { x: number; z: number }) {
  const p = w.player;
  let stuck = 0, side = 0;
  for (let i = 0; i < 1800; i++) {
    if (Math.hypot(goal.x - p.pos.x, goal.z - p.pos.z) < 0.9) return true;
    const x = p.pos.x, z = p.pos.z;
    const a = yawTo(p.pos, goal) + (side > 0 ? 1.2 : side < 0 ? -1.2 : 0);
    run(w, 1, intent({ x: Math.sin(a), z: Math.cos(a) }));
    if (side) side -= Math.sign(side);
    if (Math.hypot(p.pos.x - x, p.pos.z - z) < 0.02) { if (++stuck > 6) { side = side ? -side : i % 2 ? 40 : -40; stuck = 0; } } else stuck = 0;
  }
  return false;
}

test.each([['poco', 'P13', 'P12'], ['ossuario', 'O13', 'O11']] as const)('dá para andar por todas as salas de %s, do começo à arena', (id, secret, arena) => {
  const w = new World(levels[id], saveWith(), 1);
  w.enemies.length = 0;
  let at = w.level.spawn;
  const failed: string[] = [];
  for (const id of [...Object.keys(w.level.rooms).filter((r) => r !== secret), secret, arena]) {
    // Atalho e parede falsa são abertos do jeito do jogo antes de precisar deles.
    for (const d of w.level.doors) if ((d.type === 'atalho' || d.type === 'chave' || (d.type === 'segredo' && id === secret)) && !w.isOpen(d)) w.unlock(d);
    for (const d of doorPath(w.level, at, id, (x) => w.isOpen(x)) ?? []) {
      const r = w.level.rooms[at === d.a ? d.b : d.a]!, away = d.axis === 'x' ? { x: Math.sign((r.x0 + r.x1) / 2 - d.x) * 1.6, z: 0 } : { x: 0, z: Math.sign((r.z0 + r.z1) / 2 - d.z) * 1.6 };
      if (!walk(w, d) || !walk(w, { x: d.x + away.x, z: d.z + away.z })) failed.push(`${at} para ${r.id}`);
      at = r.id;
    }
    expect(Math.abs(w.player.pos.y - floorAt(w.level.rooms[at]!, w.player.pos.x, w.player.pos.z)), at).toBeLessThan(0.35);
  }
  expect(failed).toEqual([]);
});

test('todo item do chão pode ser alcançado', () => {
  for (const level of [levels.poco, levels.ossuario]) for (const l of level.loot) {
    const blocked = level.props.filter((p) => !p.breakable && Math.hypot(p.pos.x - l.pos.x, p.pos.z - l.pos.z) < p.r + 0.5);
    expect(blocked, l.id).toEqual([]);
  }
});
test.each(['poco', 'ossuario'] as const)('em %s, inimigo não nasce colado na porta de entrada, em outro nem dentro de adereço', (id) => {
  const w = new World(levels[id], saveWith(), 1), awake = w.enemies.filter((e) => e.state !== 'asleep');
  for (const e of w.enemies) expect(w.props.filter((p) => Math.hypot(p.pos.x - e.pos.x, p.pos.z - e.pos.z) < p.r + e.radius).map((p) => p.id), `${e.def.id} em ${e.spawnRoom.id}`).toEqual([]);
  for (const e of awake) {
    const door = w.level.doors.find((d) => d.b === e.spawnRoom.id && d.type !== 'atalho')!;
    expect(Math.hypot(door.x - e.pos.x, door.z - e.pos.z), `${e.def.id} em ${e.spawnRoom.id}`).toBeGreaterThan(5.4);
  }
  for (const a of w.enemies) for (const b of w.enemies) if (a.id < b.id) expect(Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z), `${a.def.id} e ${b.def.id} em ${a.spawnRoom.id}`).toBeGreaterThan(2.9);
});
/** Quem percebe um jogador parado neste ponto, sem ninguém em luta. */
function noticed(zone: 'poco' | 'ossuario', room: string, fx: number, fz: number) {
  const w = new World(levels[zone], saveWith(), 1);
  teleport(w, room, fx, fz);
  const r = w.level.rooms[room]!; w.player.pos.y = floorAt(r, w.player.pos.x, w.player.pos.z) + 0.02;
  run(w, 400);
  return w.enemies.filter((e) => e.aware).map((e) => e.spawnRoom.id);
}
test('a luta de uma sala não começa na sala anterior', () => {
  // Pontos onde a revisão de 27/12/2026 viu o grupo da sala seguinte acordar.
  expect(noticed('poco', 'P7', 0.19, 0.66)).not.toContain('P8');
  expect(noticed('ossuario', 'O6', 0.61, 0.6)).not.toContain('O7');
  expect(noticed('ossuario', 'O5', 0.25, 0.73)).not.toContain('O6');
  expect(noticed('ossuario', 'O1', 0.86, 0.5)).toEqual([]);
  expect(noticed('poco', 'P3', 0.91, 0.5).filter((r) => r === 'P5').length).toBeLessThan(2);
});
test('o refúgio muda depois de cada chefe', () => {
  const count = (down: string[]) => { const s = saveWith(); s.world.bossesDown = down; return new World(levels.patamar, s, 1).props.length; };
  expect(count(['cravo'])).toBeGreaterThan(count([]));
  expect(count(['cravo', 'catraca'])).toBeGreaterThan(count(['cravo']));
});
