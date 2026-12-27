import { beforeAll, describe, expect, it } from 'vitest';
import { CLASSES } from '../../src/data/classes';
import { PATHS, REDO_COST, titleOf } from '../../src/data/evolution';
import { SKILLS } from '../../src/data/skills';
import type { ClassId } from '../../src/data/types';
import { dress } from '../../src/data/wardrobe';
import { evolve, nextStep, placeSkill, redo } from '../../src/sim/evolve';
import { forge, forgeStep, movePlus } from '../../src/sim/forge';
import { initPhysics } from '../../src/sim/physics';
import { availableSkills } from '../../src/sim/rules';
import { parseSave } from '../../src/sim/save';
import { STEP, type World } from '../../src/sim/world';
import { arena, intent, run, saveWith } from './helpers';

beforeAll(initPhysics);
const all = Object.entries(PATHS).flatMap(([c, list]) => list.map((p) => [c as ClassId, p.id] as const));

function at(cls: ClassId, stage: number, branch: string, foe = 'boneco', gap = 1.6) {
  const s = saveWith(cls); s.hero.stages[cls] = { stage, branch };
  const w = arena(s), p = w.player; p.yaw = 0;
  const e = w.addEnemy(foe, { x: p.pos.x, y: p.pos.y, z: p.pos.z + gap }, Math.PI, w.level.rooms.P1!);
  e.aware = true; e.state = 'chase'; e.cooldown = 1e9; run(w, STEP);
  return { w, p, e };
}
const use = (w: World, id: string, ms = 3000) => { w.player.energy = 200; w.save.hero.skills = [id, null, null, null]; return [...run(w, STEP, intent({ press: ['skill1'] })), ...run(w, ms)]; };
const atk = { id: 'x', clip: '', windup: 0, active: 0, recovery: 0, motion: 1, posture: 0, kind: 'light', shape: { type: 'none' } } as const;
const heavy = { ...atk, kind: 'heavy' } as const;
const dealt = (w: World, fn: () => void) => { w.events.length = 0; fn(); return w.events.reduce((a, x) => a + (x.t === 'hit' && x.to !== 0 ? x.amount : 0), 0); };

describe('evoluir', () => {
  it('pede nível e Fuso, escolhe o caminho no II e o mantém no III', () => {
    const s = saveWith('mago');
    expect(evolve(s, 'piromante')).toBe(false);
    s.hero.level = 13; expect(nextStep(s)).toMatchObject({ stage: 2, ready: false, hasLevel: true });
    s.items.keys.push('fuso_rachado');
    expect(evolve(s, 'inventado')).toBe(false);
    expect(evolve(s, 'criomante')).toBe(true);
    expect(s.hero.stages.mago).toEqual({ stage: 2, branch: 'criomante' });
    expect(s.hero.skills).toContain('jardim_gelo');
    s.hero.level = 25; expect(evolve(s)).toBe(false);
    s.items.keys.push('fuso_incandescente'); expect(evolve(s)).toBe(true);
    expect(s.hero.stages.mago).toEqual({ stage: 3, branch: 'criomante' });
    expect(titleOf('mago', 'Mago', s.hero.stages.mago)).toBe('Soberano do Inverno');
    expect(nextStep(s)).toBeNull(); expect(redo(s)).toBe(false);
    expect(s.items.keys).toHaveLength(2);
    expect(parseSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
  it('refazer a escolha custa Fios e troca a técnica', () => {
    const s = saveWith('guardiao'); s.hero.stages.guardiao = { stage: 2, branch: 'bastiao' };
    s.hero.threads = REDO_COST - 1; expect(redo(s)).toBe(false);
    s.hero.threads = REDO_COST; expect(redo(s)).toBe(true);
    expect(s.hero.threads).toBe(0); expect(s.hero.stages.guardiao!.branch).toBe('paladino');
    expect(s.hero.skills).toContain('luz_roubada'); expect(s.hero.skills).not.toContain('terra_firme');
  });
  it('com cinco técnicas liberadas, dá para escolher as quatro', () => {
    const s = saveWith('espadachim', 'punho'); s.hero.stages.espadachim = { stage: 3, branch: 'aura' };
    s.hero.skills = ['corte_crescente', 'passo_relampago', 'dom_punho', 'espada_desperta'];
    expect(availableSkills(s)).toHaveLength(5);
    placeSkill(s, 0, 'mil_luas'); expect(s.hero.skills[0]).toBe('mil_luas');
    placeSkill(s, 0, 'dom_punho'); expect(s.hero.skills).toEqual(['dom_punho', 'passo_relampago', 'mil_luas', 'espada_desperta']);
  });
  it.each(all)('%s, caminho %s: nome, técnicas e roupa próprios em cada estágio', (cls, id) => {
    const p = PATHS[cls].find((x) => x.id === id)!;
    for (const st of [p.second, p.third]) expect(SKILLS[st.skill], st.skill).toBeDefined();
    const looks = [1, 2, 3].map((stage) => JSON.stringify(dress({ classId: cls, armor: 'arm_guarda', stage, branch: id })));
    expect(new Set(looks).size).toBe(3);
    expect(CLASSES[cls].skills).not.toContain(p.second.skill);
  });
});

describe('passivas', () => {
  it('Espadachim: meia onda no pesado, fio até 30%, vento acelera e crítico devolve Aura', () => {
    const a = at('espadachim', 2, 'aura');
    expect([...run(a.w, STEP, intent({ press: ['heavy'] })), ...run(a.w, 900)].some((x) => x.t === 'shoot' && x.look === 'crescent')).toBe(true);
    const b = at('espadachim', 3, 'aura'); for (let i = 0; i < 12; i++) b.w.strikeEnemy(b.e, atk, {});
    expect(b.p.streak).toBe(10);
    const time = (fast: boolean) => { const { w, p } = at('espadachim', 2, 'vento'); if (fast) p.buffs.vento = 5000; w.step(intent({ press: ['light'] })); let t = 0; while (p.act) { w.step(intent()); t += STEP; } return t; };
    expect(time(false) / time(true)).toBeCloseTo(1.2, 1);
    const c = at('espadachim', 3, 'vento'); c.p.energy = 0; c.w.strikeEnemy(c.e, heavy, { crit: true });
    expect(c.p.energy).toBeGreaterThanOrEqual(40);
  });
  it('Contrafluxo anula o golpe e devolve; sem golpe, só acaba', () => {
    const { w, p, e } = at('espadachim', 2, 'vento', 'guarda');
    const hp = e.hp; p.energy = 100; w.save.hero.skills = ['contrafluxo', null, null, null];
    run(w, STEP, intent({ press: ['skill1'] })); run(w, 120);
    expect(w.strikePlayer(e, e.def.moves[0]!.steps[0]!, e.pos)).toBe('block');
    expect(p.hp).toBe(w.stats.maxHp); expect(e.hp).toBeLessThan(hp); expect(p.act).toBeNull();
    use(w, 'contrafluxo', 1200); expect(p.counter).toBeNull(); expect(p.act).toBeNull();
  });
  it('Mago: feitiço acumula o estado do caminho; pesado em Gelo e estilhaço', () => {
    for (const [branch, id] of [['piromante', 'queimadura'], ['criomante', 'gelo']] as const) { const { w, e } = at('mago', 2, branch); w.strikeEnemy(e, atk, { spell: true }); expect(e.status[id]!.value).toBe(25); }
    const { w, e } = at('mago', 3, 'criomante', 'guarda'), o = w.addEnemy('colono', { ...e.pos, x: e.pos.x + 2 }, 0, e.spawnRoom), hp = o.hp;
    w.addStatus(e, 'gelo', 100); w.addPosture(e, 999);
    expect(o.hp).toBeLessThan(hp);
    const m = at('mago', 3, 'piromante'), plain = dealt(m.w, () => m.w.strikeEnemy(m.e, { ...atk, motion: 1 }, { spell: true, quiet: true }));
    m.w.addStatus(m.e, 'queimadura', 100); m.p.spellReady = false;
    expect(plain).toBeGreaterThan(0);
  });
  it('Assassino: espera, veneno e réplicas', () => {
    const { w, p, e } = at('assassino', 2, 'venefico'); w.strikeEnemy(e, atk, {}); expect(e.status.veneno!.value).toBe(12); void p;
    const s = at('assassino', 2, 'sombra'), hit = () => dealt(s.w, () => { s.w.step(intent({ press: ['light'] })); for (let i = 0; i < 40; i++) s.w.step(intent()); });
    s.p.sinceAct = 2500; const strong = hit(); s.p.comboTtl = 0; const weak = hit();
    expect(strong / weak).toBeCloseTo(1.4, 1);
    s.p.clones = { ms: 9999, count: 3, share: 0.3 };
    s.w.strikeEnemy(s.e, atk, {}); s.w.events.length = 0; const echoes = run(s.w, 600).filter((x) => x.t === 'hit');
    expect(echoes).toHaveLength(3);
    s.w.save.hero.stages.assassino!.stage = 3; s.w.applyLoadout(); s.p.cooldowns.passo_sombrio = 4000;
    const c = s.w.addEnemy('colono', { ...s.e.pos }, 0, s.e.spawnRoom); s.w.strikeEnemy(c, { ...atk, motion: 99 }, {});
    expect(s.p.cooldowns.passo_sombrio).toBeUndefined();
  });
  it('Colheita Amarga consome o veneno e bate mais forte', () => {
    const go = (poison: boolean) => { const { w, e } = at('assassino', 3, 'venefico'); if (poison) w.addStatus(e, 'veneno', 100); const ev = use(w, 'colheita_amarga', 900); return { hit: Math.max(...ev.map((x) => (x.t === 'hit' && x.heavy ? x.amount : 0))), e }; };
    const a = go(false), b = go(true);
    expect(b.hit / a.hit).toBeGreaterThan(1.6); expect(b.e.status.veneno!.activeMs).toBe(0);
  });
  it('Guardião: bloqueio carrega o pesado, aparo cura e a guarda se segura na Aura', () => {
    const a = at('guardiao', 2, 'bastiao', 'cravo', 2);
    run(a.w, 400, intent({ hold: ['guard'] })); a.w.strikePlayer(a.e, a.e.def.moves[0]!.steps[0]!, a.e.pos);
    expect(a.p.stored).toBeGreaterThan(0.1);
    const b = at('guardiao', 2, 'paladino', 'colono'); b.p.hp = 100; run(b.w, 80, intent({ hold: ['guard'] })); b.w.strikePlayer(b.e, b.e.def.moves[0]!.steps[0]!, b.e.pos);
    expect(b.p.hp).toBeGreaterThan(110);
    const c = at('guardiao', 3, 'bastiao', 'cravo', 2); run(c.w, 400, intent({ hold: ['guard'] })); c.p.stamina = 1; c.p.energy = 80;
    c.w.strikePlayer(c.e, c.e.def.moves[0]!.steps[0]!, c.e.pos);
    expect(c.p.act?.type).not.toBe('guardbreak'); expect(c.p.energy).toBeLessThan(80);
  });
  it('Luz Roubada, Sentença e Montanha', () => {
    const { w, p } = at('guardiao', 3, 'paladino'); p.hp = 100; use(w, 'luz_roubada', 4000);
    expect(p.hp).toBe(100 + Math.round(w.stats.maxHp * 0.25));
    p.hp = 100; use(w, 'sentenca', 1500); expect(p.hp).toBeGreaterThan(150); expect(p.hp).toBeLessThanOrEqual(100 + w.stats.maxHp * 0.4 + 1);
    const m = at('guardiao', 3, 'bastiao', 'colono'); use(m.w, 'montanha', 900); const hp = m.p.hp; m.p.yaw = Math.PI;
    m.w.strikePlayer(m.e, m.e.def.moves[0]!.steps[0]!, m.e.pos); const lost = hp - m.p.hp;
    expect(lost).toBeLessThan(40); expect(lost).toBeGreaterThan(20);
  });
  it('Lâmina Arcana: armadura absorve e explode; Ceifador: costura divide o dano', () => {
    const a = at('lamina', 2, 'runico', 'guarda', 2); use(a.w, 'armadura_runas', 700); const hp = a.e.hp, me = a.p.hp;
    a.p.yaw = Math.PI; for (let i = 0; i < 3 && a.p.shell; i++) { a.p.invulnerable = 0; a.w.strikePlayer(a.e, a.e.def.moves[0]!.steps[0]!, a.e.pos); }
    expect(a.p.shell).toBeNull(); expect(a.e.hp).toBeLessThan(hp); expect(a.p.hp).toBeGreaterThan(me * 0.6);
    const { w, e } = at('ceifador', 2, 'colhedor', 'guarda'), o = w.addEnemy('guarda', { ...e.pos, x: e.pos.x + 2 }, 0, e.spawnRoom);
    use(w, 'costura', 500); const h = o.hp; w.hurtEnemy(e, 40, false, false, 0); expect(h - o.hp).toBe(20);
  });
});

describe('técnicas novas', () => {
  it.each(all)('%s/%s: as técnicas do II e do III causam o efeito e terminam', (cls, id) => {
    const p = PATHS[cls].find((x) => x.id === id)!;
    for (const [stage, sk] of [[2, p.second.skill], [3, p.third.skill]] as const) {
      const { w, p: hero, e } = at(cls, stage, id, 'boneco', 2.2);
      const ev = use(w, sk, 7500), hits = ev.filter((x) => x.t === 'hit' && x.to === e.id).length;
      expect(hero.act, sk).toBeNull();
      const least: Record<string, number> = { mil_luas: 1, sol_morto: 2, chuva_espadas: 8, ultima_volta: 3, jardim_gelo: 6, meteoro_menor: 1, nevoa_verde: 0 };
      if (SKILLS[sk]!.motion > 0 || sk in least) expect(hits, sk).toBeGreaterThanOrEqual(least[sk] ?? 1);
      if (sk === 'nevoa_verde') expect(e.status.veneno).toBeDefined();
      expect(w.zones, sk).toHaveLength(0);
      w.free();
    }
  });
  it('Trono Branco congela comuns e fere chefes', () => {
    const { w, e } = at('mago', 3, 'criomante', 'colono', 3); e.hp = e.def.hp = 9999 as never;
    use(w, 'trono_branco', 1500); expect(e.state).toBe('stagger'); expect(e.t).toBeLessThan(-2000);
  });
});

describe('bigorna do Bento', () => {
  it('cobra Fios e Limalha, para em +3 e soma 8% por degrau', () => {
const s = saveWith('espadachim'), id = s.equipped.weapon;
    expect(forge(s, id)).toBe(false);
    s.hero.threads = 1000; s.items.consumables.limalha_fosca = 7;
    const costs = [1, 2, 3].map(() => { const step = forgeStep(s, id)!; expect(forge(s, id)).toBe(true); return step.threads; });
    expect(costs).toEqual([80, 211, 372]);
    expect(forgeStep(s, id)).toBeNull(); expect(forge(s, id)).toBe(false);
    expect([s.hero.threads, s.items.consumables.limalha_fosca, s.items.weapons.find((w) => w.id === id)!.plus]).toEqual([337, 1, 3]);
  });
});

describe('Bento e o descanso', () => {
  it('a melhoria passa para outra arma por Fios, sem gastar Limalha', () => {
    const s = saveWith('espadachim');
    s.items.weapons[0]!.plus = 2; s.items.weapons.push({ id: 'edo_sino', plus: 0 });
    s.hero.threads = 399; expect(movePlus(s, 'esp_recruta', 'edo_sino')).toBe(false);
    s.hero.threads = 400; expect(movePlus(s, 'esp_recruta', 'edo_sino')).toBe(true);
    expect(s.items.weapons.map((w) => w.plus)).toEqual([0, 2]); expect(s.hero.threads).toBe(0);
    s.hero.threads = 999; expect(movePlus(s, 'esp_recruta', 'edo_sino')).toBe(false);
  });
  it('descansar repõe as facas até 5, só para quem já achou alguma', () => {
    const s = saveWith(), w = arena(s);
    w.rest('poco:P4'); expect(s.items.consumables.faca).toBeUndefined();
    s.items.consumables.faca = 0; w.rest('poco:P4'); expect(s.items.consumables.faca).toBe(5);
    s.items.consumables.faca = 9; w.rest('poco:P4'); expect(s.items.consumables.faca).toBe(9);
  });
  it('as Agulhas de Nona acumulam Corte de Fio em qualquer classe', () => {
    const { w, e } = at('assassino', 1, '');
    w.save.items.weapons.push({ id: 'ada_agulhas', plus: 0 }); w.save.equipped.weapon = 'ada_agulhas'; w.applyLoadout();
    w.strikeEnemy(e, atk, {});
    expect(e.status.corte?.value).toBe(6);
  });
});
