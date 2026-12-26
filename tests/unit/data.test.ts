import { describe, expect, it } from 'vitest';
import { CLASSES } from '../../src/data/classes';
import { ENEMIES } from '../../src/data/enemies';
import { ARMORS, CONSUMABLES, KEYS, MEMORIES, RINGS } from '../../src/data/items';
import { BOSS_LOOT, LOOT, SPAWNS } from '../../src/data/placements';
import { SKILLS } from '../../src/data/skills';
import { WEAPONS } from '../../src/data/weapons';
import { CLASS_ODDS, GIFTS, RANK_ODDS } from '../../src/data/wheel';
import { doorPath, roomAt } from '../../src/sim/level';
import { levels } from './helpers';

describe('dados', () => {
  it('todo ID citado existe', () => {
    for (const c of Object.values(CLASSES)) { expect(WEAPONS[c.weapon]).toBeDefined(); c.skills.forEach((s) => expect(SKILLS[s], s).toBeDefined()); }
    for (const g of Object.values(GIFTS)) { expect(!!g.skill).toBe(g.type === 'ativo'); if (g.skill) expect(SKILLS[g.skill], g.skill).toBeDefined(); }
    const gives = [...Object.values(LOOT).flat().flatMap((l) => l.gives), ...Object.values(BOSS_LOOT).flat()];
    const tables = { weapon: WEAPONS, armor: ARMORS, ring: RINGS, key: KEYS, memory: MEMORIES, consumable: CONSUMABLES } as Record<string, Record<string, unknown>>;
    for (const g of gives) if ('id' in g) expect(tables[g.type]![g.id], g.id).toBeDefined();
  });
  it('as chances somam 100', () => {
    expect(Object.values(CLASS_ODDS).reduce((a, b) => a + b)).toBeCloseTo(100);
    expect(Object.values(RANK_ODDS).reduce((a, b) => a + b)).toBeCloseTo(100);
    expect(Object.keys(GIFTS)).toHaveLength(19);
  });
  it('o Poço entrega 5 Fichas, 2 Lembranças e 1 Gota', () => {
    const all = [...LOOT.poco!.flatMap((l) => l.gives), ...BOSS_LOOT.cravo!];
    expect(all.reduce((a, g) => a + (g.type === 'ticket' ? g.n : 0), 0)).toBe(5);
    expect(all.filter((g) => g.type === 'memory')).toHaveLength(2);
    expect(all.filter((g) => g.type === 'flask')).toHaveLength(1);
  });
  it('avisos respeitam o mínimo: 400 ms no leve e 700 no pesado', () => {
    for (const e of Object.values(ENEMIES)) for (const m of e.moves) for (const a of [...m.steps, ...(m.phase2 ?? [])]) expect(a.windup, `${e.id}/${a.id}`).toBeGreaterThanOrEqual(a.kind === 'light' ? 400 : 700);
  });
  it.each(Object.values(levels))('planta de $id: salas sem sobreposição, alcançáveis e com inimigos posicionados', (level) => {
    const rooms = Object.values(level.rooms);
    for (const a of rooms) for (const b of rooms) if (a.id < b.id) expect(a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1, `${a.id}/${b.id}`).toBe(false);
    for (const r of rooms) {
      expect(doorPath(level, level.spawn, r.id, () => true), r.id).not.toBeNull();
      expect(SPAWNS[r.id]?.length ?? 0, r.id).toBe(r.enemies.length);
      r.enemies.forEach((e) => expect(ENEMIES[e.split(' ').pop()!]).toBeDefined());
    }
    for (const p of level.props) expect(roomAt(level, p.pos.x, p.pos.z, p.pos.y)?.id).toBe(p.room);
  });
});
