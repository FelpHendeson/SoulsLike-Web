import { describe, expect, it } from 'vitest';
import { RANK_ODDS, RANKS } from '../../src/data/wheel';
import type { Rank } from '../../src/data/types';
import { Rng } from '../../src/sim/math';
import { computeStats, finalDamage, levelCost } from '../../src/sim/rules';
import { newSave, parseSave } from '../../src/sim/save';
import { chooseCard, firstHand, rerollHand, rollRank, spinGift } from '../../src/sim/wheel';
import { saveWith } from './helpers';

const fresh = (seed = 1) => newSave('a', 'Alma', { skin: 0, hair: 0, cloth: 0 }, seed);

describe('fórmulas', () => {
  it('custo de nível segue a tabela da spec', () => {
    expect([1, 5, 10, 20, 30, 40].map(levelCost)).toEqual([80, 205, 460, 1300, 2580, 4300]);
  });
  it('dano e atributos', () => {
    expect(finalDamage(62, 1, 5, 1)).toBe(59);
    expect(finalDamage(1, 0.1, 900, 1)).toBe(1);
    const s = saveWith('guardiao');
    expect(computeStats(s).maxHp).toBe(300 + 22 * 12);
    s.hero.attrs.vigor = 25;
    expect(computeStats(s).maxHp).toBe(300 + 440 + 60);
  });
});

describe('sorteio', () => {
  it('três classes diferentes, um novo sorteio e a mesma mão depois de recarregar', () => {
    for (let i = 0; i < 300; i++) {
      const s = fresh(i);
      const hand = firstHand(s);
      expect(new Set(hand.map((c) => c.classId)).size).toBe(3);
      const reloaded = parseSave(JSON.parse(JSON.stringify(s)))!;
      expect(firstHand(reloaded)).toEqual(hand);
      expect(rerollHand(s)).toBe(true);
      expect(rerollHand(s)).toBe(false);
    }
  });
  it('escolher a carta dá classe, arma, Dom e técnicas uma única vez', () => {
    const s = fresh(3);
    const card = firstHand(s)[1]!;
    expect(chooseCard(s, 1)).toBe(true);
    expect(s.hero.classId).toBe(card.classId);
    expect(s.hero.gift).toBe(card.gift);
    expect(s.hero.skills.filter(Boolean).length).toBeGreaterThanOrEqual(2);
    expect(chooseCard(s, 0)).toBe(false);
    expect(parseSave(s)).not.toBeNull();
  });
  it('1 milhão de sorteios fica a até 0,2 ponto do publicado', () => {
    const rng = new Rng(42), n = 1e6;
    const seen = { C: 0, B: 0, A: 0, S: 0, SSS: 0 } as Record<Rank, number>;
    for (let i = 0; i < n; i++) seen[rollRank(rng)]++;
    for (const r of RANKS) expect(Math.abs((seen[r] / n) * 100 - RANK_ODDS[r]), r).toBeLessThan(0.2);
  });
  it('garantia: A em 10 giros, S em 40', () => {
    const s = saveWith();
    s.tickets = 5000;
    let sinceA = 0, sinceS = 0;
    for (let i = 0; i < 5000; i++) {
      const r = spinGift(s)!;
      sinceA = 'CB'.includes(r.rank) ? sinceA + 1 : 0;
      sinceS = r.rank.startsWith('S') ? 0 : sinceS + 1;
      expect(sinceA).toBeLessThan(10);
      expect(sinceS).toBeLessThan(40);
    }
    expect(spinGift(s)).toBeNull();
  });
});

describe('save', () => {
  it('recusa identificador que não existe no jogo', () => {
    const base = () => JSON.parse(JSON.stringify(saveWith())) as ReturnType<typeof saveWith>;
    expect(parseSave(base())).not.toBeNull();
    const broken: [string, (s: ReturnType<typeof saveWith>) => void][] = [
      ['armadura equipada', (s) => { s.equipped.armor = 'nada'; }], ['armadura guardada', (s) => { s.items.armors.push('nada'); }],
      ['nome herdado de objeto', (s) => { s.equipped.armor = 'constructor'; }],
      ['arma', (s) => { s.equipped.weapon = 'nada'; }], ['carretel', (s) => { s.equipped.rings[0] = 'nada'; }],
      ['Dom', (s) => { s.hero.gift = 'nada'; }], ['Dom guardado', (s) => { s.gifts.nada = 1; }],
      ['carta', (s) => { s.wheel.hand = [{ classId: 'mago', gift: 'nada' }]; }],
      ['consumível', (s) => { s.items.consumables.nada = 1; }], ['Lembrança', (s) => { s.world.memories.push('nada'); }],
      ['Roca', (s) => { s.world.checkpoint = 'nada'; }], ['zona', (s) => { s.world.level = 'nada'; }],
      ['aparência', (s) => { s.hero.look.skin = 99; }],
    ];
    for (const [name, spoil] of broken) { const s = base(); spoil(s); expect(parseSave(s), name).toBeNull(); }
  });
  it('recusa dados inválidos sem quebrar', () => {
    for (const bad of [null, 3, {}, { version: 9 }, { ...fresh(), tickets: -1 }]) expect(parseSave(bad)).toBeNull();
    expect(parseSave(fresh())).not.toBeNull();
  });
});
