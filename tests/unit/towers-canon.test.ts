import { describe, expect, it } from 'vitest';
import { TOWER_CANON } from '../../src/data/towers/canon';

describe('cânone das Torres — direção de 28/12/2026', () => {
  it('preserva as regras centrais e distingue o limite alcançado do total de andares', () => {
    expect(TOWER_CANON.invocationAge).toBe(18);
    expect(TOWER_CANON.floorCount).toBe(100);
    expect(TOWER_CANON.highestReachedFloor).toBe(27);
    expect(TOWER_CANON.awakening).toEqual({ class: true, mainAbility: true });
  });
  it('possui exatamente os cinco impérios, na ordem definida, com identificadores únicos', () => {
    expect(TOWER_CANON.empires.map(e => e.order)).toEqual([1, 2, 3, 4, 5]);
    expect(new Set(TOWER_CANON.empires.map(e => e.id)).size).toBe(5);
    expect(TOWER_CANON.empires.map(e => e.ruler)).toEqual(['Robert James Vanaheim', 'Ravena Jameson', 'Belatrix DarkWood', 'Loki', 'Casius Rocha']);
  });
});
