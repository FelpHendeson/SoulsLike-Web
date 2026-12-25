import { describe, expect, it } from 'vitest';
import { LOOT } from '../../src/data/placements';
import type { ClassId } from '../../src/data/types';
import { dress, LINEUPS, WARDROBE } from '../../src/data/wardrobe';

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
  it('cada classe tem a sua peça no primeiro estágio, sobre as duas armaduras', () => {
    const of = (classId: ClassId, armor: string, stage = 1) => dress({ classId, armor, stage });
    for (const armor of ['arm_trapos', 'arm_guarda']) expect(new Set((['espadachim', 'mago', 'assassino', 'guardiao'] as const).map((c) => String(of(c, armor)!.pieces))).size).toBe(4);
    expect(of('mago', 'arm_guarda', 2)).toEqual(of('mago', 'arm_guarda')); expect(of('espadachim', 'arm_trapos', 2)).toEqual(of('espadachim', 'arm_trapos'));
  });
  it('as classes únicas seguem no visual anterior', () => { for (const classId of ['lamina', 'ceifador'] as const) expect(dress({ classId, armor: 'arm_guarda' })).toBeNull(); });
  it('a fila de classes do estúdio mostra as quatro', () => { expect(LINEUPS.classes.map((i) => WARDROBE[i]!.worn.classId)).toEqual(['espadachim', 'mago', 'assassino', 'guardiao']); });
  it('as roupas do estúdio são todas diferentes e o Couro de Guarda está em P8', () => {
    expect(new Set(WARDROBE.map((w) => JSON.stringify(dress(w.worn)))).size).toBe(WARDROBE.length);
    expect(LOOT.poco!.find((l) => l.gives.some((g) => g.type === 'armor'))?.room).toBe('P8');
  });
});
