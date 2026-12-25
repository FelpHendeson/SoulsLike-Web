import { describe, expect, it } from 'vitest';
import { LOOT } from '../../src/data/placements';
import { dress, WARDROBE } from '../../src/data/wardrobe';

describe('roupas', () => {
  it('sem classe veste só a armadura, com o cinto dela', () => {
    expect(dress({ classId: null, armor: 'arm_trapos' })).toEqual({ model: 'descartado', pieces: ['cinto'] });
    expect(dress({ classId: null, armor: 'arm_guarda' })).toEqual({ model: 'guarda', pieces: ['cinto'] });
  });
  it('a armadura troca o corpo e a peça da classe fica', () => {
    const a = dress({ classId: 'espadachim', armor: 'arm_trapos', stage: 1 })!, b = dress({ classId: 'espadachim', armor: 'arm_guarda', stage: 1 })!;
    expect(a.model).not.toBe(b.model); expect(a.pieces).toEqual(b.pieces); expect(a.pieces).not.toContain('cinto');
  });
  it('cada estágio muda a aparência e caminho desconhecido não quebra', () => {
    const of = (stage: number, branch?: string) => JSON.stringify(dress({ classId: 'espadachim', armor: 'arm_guarda', stage, branch }));
    expect(new Set([of(1), of(2, 'aura'), of(2, 'vento'), of(3)]).size).toBe(4);
    expect(of(2, 'luto')).toBe(of(2, 'aura')); expect(of(4)).toBe(of(3));
    expect(dress({ classId: 'espadachim', armor: 'sem_modelo' })!.model).toBe('descartado');
  });
  it('outras classes seguem no visual anterior', () => { expect(dress({ classId: 'mago', armor: 'arm_guarda' })).toBeNull(); });
  it('as roupas do estúdio são todas diferentes e o Couro de Guarda está em P8', () => {
    expect(new Set(WARDROBE.map((w) => JSON.stringify(dress(w.worn)))).size).toBe(WARDROBE.length);
    expect(LOOT.poco!.find((l) => l.gives.some((g) => g.type === 'armor'))?.room).toBe('P8');
  });
});
