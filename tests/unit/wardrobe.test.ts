import { describe, expect, it } from 'vitest';
import { LOOT } from '../../src/data/placements';
import type { ClassId } from '../../src/data/types';
import { bareHead, dress, LINEUPS, WARDROBE } from '../../src/data/wardrobe';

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
    for (const armor of ['arm_trapos', 'arm_guarda']) expect(new Set((['espadachim', 'mago', 'assassino', 'guardiao', 'lamina', 'ceifador'] as const).map((c) => String(of(c, armor).pieces))).size).toBe(6);
  });
  it('evoluir em trapos também muda a roupa', () => {
    for (const classId of ['espadachim', 'mago', 'assassino', 'guardiao', 'lamina', 'ceifador'] as const) for (const stage of [2, 3]) { const rags = dress({ classId, armor: 'arm_trapos', stage }); expect(rags.model).not.toBe('descartado'); expect(rags).toEqual(dress({ classId, armor: 'arm_guarda', stage })); }
  });
  it('as armaduras do Ossuário trocam o corpo, e as peças das classes são as mesmas do Couro de Guarda', () => {
    const classes = [null, 'espadachim', 'mago', 'assassino', 'guardiao', 'lamina', 'ceifador'] as const;
    for (const [armor, model] of [['arm_cinzas', 'cinzas'], ['arm_costelas', 'costelas'], ['arm_treino', 'treino']] as const) for (const classId of classes) expect(dress({ classId, armor })).toEqual({ model, pieces: dress({ classId, armor: 'arm_guarda' }).pieces });
    expect(LINEUPS.armaduras.map((i) => dress(WARDROBE[i]!.worn).model)).toEqual(['descartado', 'guarda', 'cinzas', 'costelas', 'treino']);
  });
  it('no estágio II cada caminho tem o seu traje, e caminho desconhecido usa o primeiro', () => {
    const of = (classId: ClassId, branch?: string, stage = 2) => dress({ classId, armor: 'arm_guarda', stage, branch });
    const paths = [['mago', 'piromante'], ['mago', 'criomante'], ['assassino', 'sombra'], ['assassino', 'venefico'], ['guardiao', 'bastiao'], ['guardiao', 'paladino'], ['lamina', 'runico'], ['ceifador', 'colhedor']] as const;
    expect(new Set(paths.map(([c, b]) => of(c, b).pieces.join())).size).toBe(8);
    expect(of('mago', 'hemomante')).toEqual(of('mago', 'piromante')); expect(of('mago', 'toString')).toEqual(of('mago'))
  });
  it('no estágio III o caminho do II continua, com traje próprio, e o IV usa o do III', () => {
    const of = (classId: ClassId, branch: string, stage: number, armor = 'arm_guarda') => dress({ classId, armor, stage, branch });
    const paths = [['mago', 'piromante'], ['mago', 'criomante'], ['assassino', 'sombra'], ['assassino', 'venefico'], ['guardiao', 'bastiao'], ['guardiao', 'paladino'], ['lamina', 'runico'], ['ceifador', 'colhedor']] as const;
    expect(new Set(paths.map(([c, b]) => of(c, b, 3).pieces.join())).size).toBe(8);
    for (const [c, b] of paths) { expect(of(c, b, 3).model).toBe(`${c}3`); expect(of(c, b, 4)).toEqual(of(c, b, 3)); expect(of(c, b, 3, 'arm_trapos')).toEqual(of(c, b, 3)); }
    expect(paths.filter(([c, b]) => of(c, b, 3).shield)).toEqual([['guardiao', 'bastiao']]);
    for (const [c, b] of [['mago', 'piromante'], ['guardiao', 'paladino'], ['ceifador', 'colhedor']] as const) expect(bareHead(of(c, b, 3).pieces)).toEqual(expect.arrayContaining(['cabelo', 'topete', 'nuca']));
  });
  it('sem capuz, elmo e máscara, o rosto aparece e o cabelo volta', () => {
    const bare = (classId: ClassId, branch: string) => bareHead(dress({ classId, armor: 'arm_guarda', stage: 2, branch }).pieces);
    for (const [c, b] of [['assassino', 'sombra'], ['assassino', 'venefico'], ['guardiao', 'bastiao']] as const) { const p = bare(c, b); expect(p).toEqual(expect.arrayContaining(['cabelo', 'topete'])); expect(p.filter((x) => /touca|filtro|elmo/.test(x))).toEqual([]); expect(new Set(p).size).toBe(p.length); }
    expect(bareHead(dress({ classId: 'assassino', armor: 'arm_trapos' }).pieces)).toEqual(['cinto', 'bainhas']);
  });
  it('a fila de classes do estúdio mostra todas', () => { expect(LINEUPS.classes.map((i) => WARDROBE[i]!.worn.classId)).toEqual(['espadachim', 'mago', 'assassino', 'guardiao', 'lamina', 'ceifador']); for (const [row, stage] of [[LINEUPS.segundo, 2], [LINEUPS.terceiro, 3]] as const) expect(row.map((i) => WARDROBE[i]!.worn.stage)).toEqual(Array(8).fill(stage)); });
  it('as roupas do estúdio são todas diferentes e o Couro de Guarda está em P8', () => {
    expect(new Set(WARDROBE.map((w) => JSON.stringify(dress(w.worn)))).size).toBe(WARDROBE.length);
    expect(LOOT.poco!.find((l) => l.gives.some((g) => g.type === 'armor'))?.room).toBe('P8');
  });
});
