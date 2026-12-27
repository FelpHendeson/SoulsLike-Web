import { beforeAll, describe, expect, it } from 'vitest';
import { CLASSES } from '../../src/data/classes';
import { ENEMIES } from '../../src/data/enemies';
import { STEPS } from '../../src/data/evolution';
import type { ClassId, Family } from '../../src/data/types';
import { FAMILIES } from '../../src/data/weapons';
import { SKILLS } from '../../src/data/skills';
import { levelCost } from '../../src/sim/rules';
import { initPhysics } from '../../src/sim/physics';
import type { Save } from '../../src/sim/save';
import { STEP, World } from '../../src/sim/world';
import { arena, Bot, intent, levels, run, saveWith, teleport } from './helpers';

beforeAll(initPhysics);

/** Coloca um inimigo consciente à frente do jogador e devolve os dois. */
function duel(kind: string, gap = 1.6, cls: ClassId = 'espadachim', gift = 'mao_leve') {
  const w = arena(saveWith(cls, gift));
  const p = w.player;
  p.yaw = 0;
  const e = w.addEnemy(kind, { x: p.pos.x, y: p.pos.y, z: p.pos.z + gap }, Math.PI, w.level.rooms.P1!);
  e.aware = true; e.state = 'chase'; e.cooldown = 1e9;
  run(w, STEP);
  return { w, p, e };
}
function force(e: ReturnType<typeof duel>['e'], id: string) {
  const move = e.def.moves.find((m) => m.id === id)!;
  e.run = { move, steps: move.steps, step: 0, t: 0, hit: false, fired: false };
  e.state = 'attack';
}

describe('tempos', () => {
  it.each(Object.keys(FAMILIES) as Family[])('golpe leve da família %s bate com a spec (±1 passo)', (family) => {
    const { w, p } = duel('boneco', 30);
    w.stats = { ...w.stats, family, fam: FAMILIES[family] };
    w.step(intent({ press: ['light'] }));
    let fired = 0, end = 0;
    for (let t = STEP; t < 3000 && !end; t += STEP) {
      w.step(intent());
      if (!fired && w.events.some((x) => x.t === 'swing')) fired = t;
      if (!p.act) end = t;
      w.events.length = 0;
    }
    const f = FAMILIES[family];
    expect(Math.abs(fired - f.windup)).toBeLessThanOrEqual(STEP * 1.01);
    expect(Math.abs(end - (f.windup + f.active + f.recovery))).toBeLessThanOrEqual(STEP * 1.01);
  });
  it('esquiva dura 620 ms e anda 4,2 m; parada recua 2,8 m', () => {
    for (const [z, dist] of [[1, 4.2], [0, -2.8]] as const) {
      const { w, p } = duel('boneco', 30);
      teleport(w, 'P5', 0.3, 0.5);
      p.yaw = 0;
      const z0 = p.pos.z;
      w.enemies[0]!.aware = true; w.enemies[0]!.pos = { ...p.pos, z: p.pos.z + 9 };
      w.step(intent({ z, press: ['dodge'] }));
      let t = 0;
      while (p.act && t < 2000) { w.step(intent()); t += STEP; }
      expect(Math.abs(t - 620)).toBeLessThanOrEqual(STEP * 1.01);
      expect(p.pos.z - z0).toBeCloseTo(dist, 0);
      expect(Math.abs(p.pos.z - z0 - dist)).toBeLessThan(0.25);
    }
  });
});

describe('defesa', () => {
  it('invulnerável no meio da esquiva, vulnerável no fim, e a esquiva perfeita recompensa', () => {
    const { w, p, e } = duel('colono');
    const atk = e.def.moves[0]!.steps[0]!;
    p.energy = 0;
    w.step(intent({ z: -1, press: ['dodge'] }));
    run(w, 100);
    expect(w.strikePlayer(e, atk, e.pos)).toBe('miss');
    expect(p.energy).toBe(20);
    expect(w.slowMs).toBe(250);
    run(w, 330);
    expect(w.strikePlayer(e, atk, e.pos)).toBe('hit');
  });
  it('aparo nos primeiros 160 ms; depois disso é bloqueio', () => {
    const { w, p, e } = duel('colono');
    const atk = e.def.moves[0]!.steps[0]!;
    run(w, 100, intent({ hold: ['guard'] }));
    expect(w.strikePlayer(e, atk, e.pos)).toBe('parry');
    expect(e.state).toBe('broken'); // 40 de postura contra 30 do colono
    run(w, 600, intent({ hold: ['guard'] }));
    const hp = p.hp;
    expect(w.strikePlayer(e, atk, e.pos)).toBe('block');
    expect(hp - p.hp).toBe(Math.round((90 * 100) / 111.5 * 0.4));
  });
  it('golpe indefensável ignora guarda e aparo', () => {
    const { w, e } = duel('cravo', 2);
    run(w, 60, intent({ hold: ['guard'] }));
    expect(w.strikePlayer(e, e.def.moves.find((m) => m.id === 'corrente')!.steps[0]!, e.pos)).toBe('hit');
  });
  it('escudo bloqueia tudo e zerar o Fôlego quebra a guarda', () => {
    const { w, p, e } = duel('cravo', 2, 'guardiao');
    run(w, 400, intent({ hold: ['guard'] }));
    const hp = p.hp;
    for (let i = 0; i < 12 && p.act?.type !== 'guardbreak'; i++) w.strikePlayer(e, e.def.moves[0]!.steps[0]!, e.pos);
    expect(p.hp).toBe(hp);
    expect(p.act?.type).toBe('guardbreak');
  });
});

describe('ataque', () => {
  it('golpe crítico por trás em quem não viu', () => {
    const w = arena(saveWith());
    const p = w.player;
    p.yaw = 0;
    const e = w.addEnemy('guarda', { x: p.pos.x, y: p.pos.y, z: p.pos.z + 1.5 }, 0, w.level.rooms.P1!);
    const ev = [...run(w, STEP, intent({ press: ['light'] })), ...run(w, 700)];
    const hit = ev.find((x) => x.t === 'hit');
    expect(hit?.t === 'hit' && hit.crit).toBe(true);
    expect(e.hp).toBeLessThan(e.def.hp * 0.2);
  });
  it('segurar o pesado carrega; a memória de comando encadeia', () => {
    const { w, e } = duel('boneco');
    run(w, 1200, intent({ press: ['heavy'], hold: ['heavy'] }));
    const ev = run(w, 400);
    const hit = ev.find((x) => x.t === 'hit');
    expect(hit?.t === 'hit' && hit.amount).toBe(Math.round(w.stats.attack * 2.6 * w.stats.dmgBonus * 1));
    expect(e.posture).toBeGreaterThan(0);
  });
  it('todas as técnicas e Dons ativos terminam sem erro e gastam Energia', () => {
    for (const id of Object.keys(SKILLS)) {
      const { w, p, e } = duel('guarda', 2.2);
      p.energy = 100;
      w.save.hero.skills = [id, null, null, null];
      w.lastEnemyAttack = { atk: e.def.moves[0]!.steps[0]!, id: e.id };
      const hp = p.hp;
      const ev = [...run(w, STEP, intent({ press: ['skill1'] })), ...run(w, 2500)];
      expect(ev.some((x) => x.t === 'skill'), id).toBe(true);
      if (SKILLS[id]!.motion > 0) expect(ev.some((x) => x.t === 'hit' && x.to === e.id), id).toBe(true);
      if (id === 'divida') expect(p.hp).toBeLessThan(hp);
      expect(p.act, id).toBeNull();
    }
  });
  it('a corrente de Cravo prende no pilar', () => {
    const w = new World(levels.poco, saveWith(), 1);
    const boss = w.enemies.find((e) => e.def.boss)!, pillar = w.props.find((x) => x.piece === 'pillar_decorated')!;
    boss.pos = { x: pillar.pos.x, y: pillar.pos.y, z: pillar.pos.z + 3 };
    boss.yaw = Math.PI; boss.aware = true; w.bossActive = boss;
    w.player.pos = { x: pillar.pos.x, y: pillar.pos.y, z: pillar.pos.z - 2 };
    force(boss, 'corrente');
    run(w, 1100);
    expect(boss.state).toBe('stuck');
    expect(w.props).not.toContain(pillar);
    expect(w.player.hp).toBe(w.stats.maxHp);
  });
});

describe('paredes', () => {
  /** Parede fechada no meio da sala, entre o jogador e um inimigo. */
  function wall(cls: ClassId, gap: number, gift = 'mao_leve') {
    const d = duel('boneco', gap, cls, gift);
    d.w.physics.box(d.p.pos.x, d.p.pos.y + 2, d.p.pos.z + gap / 2, 8, 2, 0.2);
    run(d.w, STEP);
    return d;
  }
  const hits = (w: World, i: Parameters<typeof intent>[0], ms = 1500) => [...run(w, STEP, intent(i)), ...run(w, ms)].filter((e) => e.t === 'hit').length;
  it('golpe corpo a corpo não atravessa parede, do jogador nem do inimigo', () => {
    expect(hits(duel('boneco', 1.8, 'guardiao').w, { press: ['heavy'] })).toBeGreaterThan(0);
    const { w, p, e } = wall('guardiao', 1.8);
    expect(hits(w, { press: ['heavy'] })).toBe(0);
    const c = w.addEnemy('colono', { ...e.pos }, Math.PI, w.level.rooms.P1!);
    c.aware = true; e.hp = 0; force(c, c.def.moves[0]!.id);
    run(w, 2000);
    expect(p.hp).toBe(w.stats.maxHp);
  });
  it('projétil disparado colado na parede não pega quem está do outro lado', () => {
    const { w } = wall('mago', 1.4);
    expect(hits(w, { press: ['light'] })).toBe(0);
  });
  it('Passo Sombrio exige ver o alvo, mesmo com a mira presa nele', () => {
    const use = (d: ReturnType<typeof duel>) => { d.p.energy = 100; d.p.lock = d.e.id; run(d.w, STEP, intent({ press: ['skill1'] })); run(d.w, 600); return d.p.pos.z; };
    const open = duel('boneco', 4, 'assassino');
    expect(use(open)).toBeGreaterThan(open.e.pos.z);
    const shut = wall('assassino', 4);
    const z = shut.p.pos.z;
    expect(use(shut)).toBeCloseTo(z, 1);
    expect(shut.p.energy).toBe(100);
  });
});

describe('Dons aprimorados', () => {
  it('Faísca +3 causa 45% a mais', () => {
    const damage = (plus: number) => {
      const { w, p } = duel('boneco', 4, 'guardiao', 'faisca');
      w.save.gifts.faisca = plus; p.energy = 100;
      const slot = w.save.hero.skills.indexOf('dom_faisca') + 1;
      const ev = [...run(w, STEP, intent({ press: [`skill${slot}` as 'skill1'] })), ...run(w, 1200)];
      const hit = ev.find((x) => x.t === 'hit');
      return hit?.t === 'hit' ? hit.amount : 0;
    };
    expect(damage(0)).toBeGreaterThan(0);
    expect(damage(3) / damage(0)).toBeCloseTo(1.45, 1);
  });
});

describe('mundo', () => {
  it('dá para ir a pé do começo até a arena, passando pela rampa', () => {
    const w = new World(levels.poco, saveWith(), 1);
    w.enemies.length = 0;
    const p = w.player;
    const stops = [[20, 6], [30, 6], [46, 6], [54, 8], [54, 14], [70, 14], [74, 14], [74, 26], [74, 34], [74, 40]];
    for (const [x, z] of stops) {
      for (let i = 0; i < 900 && Math.hypot(x! - p.pos.x, z! - p.pos.z) > 0.5; i++) {
        const d = Math.hypot(x! - p.pos.x, z! - p.pos.z);
        w.step(intent({ x: (x! - p.pos.x) / d, z: (z! - p.pos.z) / d }));
      }
      expect(Math.hypot(x! - p.pos.x, z! - p.pos.z), `parou em ${JSON.stringify(p.pos)} indo para ${x},${z}`).toBeLessThan(0.6);
    }
    expect(w.room.id).toBe('P12');
    expect(p.pos.y).toBeCloseTo(4, 0);
  });
  it('morrer derruba os Fios fora da arena e o descanso devolve inimigos', () => {
    const w = new World(levels.poco, saveWith(), 1);
    w.save.hero.threads = 500;
    teleport(w, 'P11'); run(w, 50);
    teleport(w, 'P12', 0.5, 0.3); run(w, 50);
    expect(w.bossActive?.def.id).toBe('cravo');
    w.hurtPlayer(9999);
    const b = w.save.world.bloodstain!;
    expect(b.threads).toBe(500);
    expect(b.pos[2]).toBeLessThanOrEqual(36);
    expect(w.save.hero.threads).toBe(0);
    w.enemies[0]!.hp = 0;
    w.spawnEnemies();
    expect(w.enemies).toHaveLength(13);
  });
  it('o atalho só abre pelo lado de P10', () => {
    const w = new World(levels.poco, saveWith(), 1);
    w.enemies.length = 0;
    const door = w.level.doors.find((d) => d.type === 'atalho')!;
    w.player.pos = { x: door.x, y: 0.02, z: door.z - 1.5 }; run(w, 60);
    run(w, STEP, intent({ press: ['interact'] }));
    expect(w.isOpen(door)).toBe(false);
    run(w, 500);
    w.player.pos = { x: door.x, y: 0.02, z: door.z + 1.5 }; run(w, 60);
    run(w, STEP, intent({ press: ['interact'] }));
    expect(w.isOpen(door)).toBe(true);
  });
});

/** Vários combates com o jogador mediano; devolve a fração de vida tirada de cada chefe por classe. */
function fights(boss: string, ready: (cls: ClassId, s: Save) => void) {
  const report: string[] = [], rates: Partial<Record<ClassId, { taken: number; wins: number }>> = {};
  const N = Number(process.env.FIGHTS ?? 20), level = Object.values(levels).find((l) => l.boss && l.rooms[l.boss]!.enemies[0] === `CHEFE ${boss}`)!, full = ENEMIES[boss]!.hp;
  for (const cls of Object.keys(CLASSES) as ClassId[]) {
    let wins = 0, time = 0, seen = 0;
    for (let i = 0; i < N; i++) {
      const s = saveWith(cls, 'mao_leve', 7);
      ready(cls, s);
      const w = new World(level, s, i + 1), bot = new Bot(w, i + 100);
      const foe = w.enemies.find((e) => e.def.boss)!;
      w.enemies = [foe];
      teleport(w, level.boss!, 0.5, 0.2);
      for (let t = 0; t < 300000 && w.player.hp > 0 && foe.hp > 0; t += STEP) { w.step(bot.think()); w.events.length = 0; time += STEP; }
      if (w.player.hp > 0) wins++;
      seen += 1 - Math.max(0, foe.hp) / full;
      w.free();
    }
    report.push(`${cls}: vitórias ${wins}/${N}, vida tirada ${Math.round((seen / N) * 100)}%, tempo ${(time / N / 1000).toFixed(0)} s`);
    rates[cls] = { taken: seen / N, wins };
  }
  console.log(`${boss}\n${report.join('\n')}`);
  return rates as Record<ClassId, { taken: number; wins: number }>;
}
const MAIN: Record<ClassId, 'arcano' | 'forca' | 'destreza'> = { espadachim: 'destreza', mago: 'arcano', assassino: 'destreza', guardiao: 'forca', lamina: 'arcano', ceifador: 'destreza' };
describe('equilíbrio', () => {
  it('limpar tudo uma vez, com a arma em +3, dá o nível da evolução antes da Catraca', () => {
    const fios = ['poco', 'ossuario'].flatMap((z) => Object.values(levels[z as 'poco' | 'ossuario'].rooms).flatMap((r) => r.enemies)).map((e) => e.split(' ').pop()!).filter((id) => id !== 'catraca').reduce((a, id) => a + ENEMIES[id]!.threads, 0);
    let need = [1, 2, 3].reduce((a, to) => a + Math.round(80 * to ** 1.4), 0);
    for (let l = 1; l < STEPS[2].level; l++) need += levelCost(l);
    expect(fios).toBeGreaterThanOrEqual(need);
  });
  it('Cravo: jogador mediano vence com qualquer classe', () => {
    const r = fights('cravo', (cls, s) => { s.hero.level = 5; s.hero.attrs.vigor += 2; s.hero.attrs[MAIN[cls]] += 2; s.items.flaskMax = 4; });
    for (const c in r) { expect(r[c as ClassId].wins, `${c} nunca vence`).toBeGreaterThan(0); expect(r[c as ClassId].taken, c).toBeGreaterThan(0.5); }
  });
  it('Catraca: jogador mediano vence com qualquer classe, no estágio I e com a arma em +3', () => {
    const r = fights('catraca', (cls, s) => { s.hero.level = 14; s.hero.attrs.vigor += 6; s.hero.attrs.folego += 2; s.hero.attrs[MAIN[cls]] += 5; s.items.flaskMax = 6; s.items.armors.push('arm_guarda'); s.equipped.armor = 'arm_guarda'; s.items.weapons[0]!.plus = 3; });
    for (const c in r) { expect(r[c as ClassId].wins, `${c} nunca vence`).toBeGreaterThan(0); expect(r[c as ClassId].taken, c).toBeGreaterThan(0.5); }
  });
});
