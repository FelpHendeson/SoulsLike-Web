import { beforeAll, expect, test } from 'vitest';
import { doorPath, floorAt } from '../../src/sim/level';
import { yawTo } from '../../src/sim/math';
import { initPhysics } from '../../src/sim/physics';
import { World } from '../../src/sim/world';
import { intent, levels, run, saveWith } from './helpers';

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

test('dá para andar do início do Poço até Cravo e por todas as salas', () => {
  const w = new World(levels.poco, saveWith(), 1);
  w.enemies.length = 0;
  let at = 'P1';
  const failed: string[] = [];
  for (const id of [...Object.keys(w.level.rooms).filter((r) => r !== 'P13'), 'P13', 'P12']) {
    // Atalho e parede falsa são abertos do jeito do jogo antes de precisar deles.
    for (const d of w.level.doors) if ((d.type === 'atalho' || (d.type === 'segredo' && id === 'P13')) && !w.isOpen(d)) w.unlock(d);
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
  for (const l of levels.poco.loot) {
    const blocked = levels.poco.props.filter((p) => !p.breakable && Math.hypot(p.pos.x - l.pos.x, p.pos.z - l.pos.z) < p.r + 0.5);
    expect(blocked, l.id).toEqual([]);
  }
});
