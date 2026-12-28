import { beforeAll, describe, expect, it } from 'vitest';
import { CLASSES } from '../../src/data/classes';
import { ENEMIES } from '../../src/data/enemies';
import { GIFTS } from '../../src/data/wheel';
import { createLabWorld, DEFAULT_LAB_CONFIG as defaults, LAB_LEVEL, normalizeLabConfig } from '../../src/game/lab';
import { initPhysics } from '../../src/sim/physics';
import { parseSave } from '../../src/sim/save';
import { intent, run } from './helpers';

beforeAll(initPhysics);

describe('laboratório isolado', () => {
  it('uma sala quadrada de 32 m, sem portas, obstáculos, loot ou história', () => {
    expect(Object.keys(LAB_LEVEL.rooms)).toEqual(['LAB']);
    expect(LAB_LEVEL.rooms.LAB).toMatchObject({ x0: 0, z0: 0, x1: 32, z1: 32 });
    expect(LAB_LEVEL.doors).toHaveLength(0);
    expect(LAB_LEVEL.props).toHaveLength(0);
    expect(LAB_LEVEL.points).toHaveLength(0);
    expect(LAB_LEVEL.loot).toHaveLength(0);
    expect(LAB_LEVEL.walls.length).toBeGreaterThan(0);
    const w = createLabWorld(defaults);
    expect(parseSave(w.save)).toBeNull();
    expect(w.enemies[0]?.def.id).toBe('boneco');
    expect(run(w, 100).some((e) => e.t === 'hint')).toBe(false);
    w.free();
  });

  it('limita contagem, rejeita identificadores desconhecidos e aceita zero alvos', () => {
    expect(normalizeLabConfig({ ...defaults, enemyId: 'cravo', enemyCount: 6 }).enemyCount).toBe(1);
    expect(normalizeLabConfig({ ...defaults, enemyCount: 999, weapon: 'invalid', seed: NaN })).toMatchObject({ enemyCount: 6, weapon: null, seed: defaults.seed });
    const w = createLabWorld({ ...defaults, enemyCount: 0 });
    expect(w.enemies).toHaveLength(0);
    w.free();
  });

  it('caminha, colide com o perímetro e pode atacar um boneco permanente', () => {
    const w = createLabWorld(defaults);
    const x = w.player.pos.x;
    run(w, 1000, intent({ x: 1, cam: Math.PI / 2 }));
    expect(w.player.pos.x).toBeGreaterThan(x);
    const e = w.enemies[0]!;
    w.player.pos = { x: e.pos.x - 1.3, y: 0, z: e.pos.z };
    w.player.yaw = Math.PI / 2;
    run(w, 100, intent());
    w.step(intent({ press: ['light'], cam: Math.PI / 2 }));
    const hits = run(w, 1000).filter((ev) => ev.t === 'hit' && ev.to === e.id);
    expect(hits.length).toBeGreaterThan(0);
    expect(e.hp).toBe(e.def.hp);
    run(w, 12000, intent({ z: 1, cam: 0 }));
    expect(w.player.pos.z).toBeLessThan(32);
    expect(w.player.pos.z).toBeGreaterThan(28);
    w.free();
  });

  it('seleciona todas as classes evoluídas, com técnicas e Dom sem gacha', () => {
    for (const c of Object.values(CLASSES)) {
      const w = createLabWorld({ ...defaults, classId: c.id, stage: 3, gift: 'segunda_chance' });
      expect(w.save.hero.classId).toBe(c.id);
      expect(w.save.hero.stages[c.id]?.stage).toBe(3);
      expect(w.save.hero.skills.every(Boolean)).toBe(true);
      expect(w.save.gifts).toHaveProperty('segunda_chance');
      expect(Object.keys(w.save.gifts)).toHaveLength(Object.keys(GIFTS).length);
      w.free();
    }
  });

  it('recursos ilimitados não tornam o jogador invulnerável; reposição explícita cura', () => {
    const w = createLabWorld({ ...defaults, infiniteResources: true });
    const p = w.player;
    p.hp = 10; p.energy = 0; p.stamina = 0; p.flasks = 0;
    w.step(intent());
    expect(p.hp).toBe(10);
    expect([p.energy, p.stamina, p.flasks]).toEqual([w.stats.maxEn, w.stats.maxSt, w.stats.flaskMax]);
    w.restoreLabResources();
    expect(p.hp).toBe(w.stats.maxHp);
    w.free();
  });

  it('derrotar cada chefe/elite não concede progressão da campanha', () => {
    for (const d of Object.values(ENEMIES).filter((e) => e.boss || e.elite)) {
      const w = createLabWorld({ ...defaults, enemyId: d.id });
      const e = w.enemies[0]!;
      if (d.boss) expect(w.bossActive).toBe(e);
      w.hurtEnemy(e, e.hp + 1, false, true, 0);
      expect(w.save.world.bossesDown).toEqual([]);
      expect(w.save.world.flags).toEqual({});
      expect(w.save.hero.threads).toBe(0);
      expect(w.save.items.keys).toEqual([]);
      expect(w.bossActive).toBeNull();
      w.free();
    }
  });

  it('repete posicionamento e aleatoriedade com a mesma semente', () => {
    const config = { ...defaults, enemyId: 'colono', enemyCount: 6, seed: 77 };
    const a = createLabWorld(config), b = createLabWorld(config);
    expect(a.enemies.map((e) => e.pos)).toEqual(b.enemies.map((e) => e.pos));
    expect(a.rng.next()).toBe(b.rng.next());
    a.free(); b.free();
  });
});
