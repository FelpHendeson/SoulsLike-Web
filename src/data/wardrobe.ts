import type { ClassId } from './types';

/** O que vestir: o modelo da roupa e quais grupos de peças dele aparecem (nomes em art/acabamento.py). */
export interface Dress { model: 'descartado' | 'guarda' | 'espadachim'; pieces: string[] }
export interface Worn { classId: ClassId | null; armor: string; stage?: number; branch?: string; weapon?: string; /** Melhoria da arma: a partir de +4 a lâmina ganha gravação acesa. */ plus?: number }

/** A armadura veste o corpo inteiro. Sem modelo próprio, vale a roupa do começo. */
const ARMOR_MODEL: Record<string, Dress['model']> = { arm_trapos: 'descartado', arm_guarda: 'guarda' };
/** Peças do Espadachim por estágio e caminho. A faixa ocupa a cintura, então o cinto da armadura sai. */
const SWORDSMAN: Record<string, string[]> = { '1': ['faixa', 'bainha1'], '2:aura': ['faixa', 'bainha2', 'aura'], '2:vento': ['faixa', 'bainha2', 'vento'] };

/** Estas classes só têm o estágio I por enquanto; nos seguintes, a mesma peça continua. */
const FIRST: Record<Exclude<ClassId, 'espadachim'>, string[]> = { mago: ['cinto', 'capuz'], assassino: ['cinto', 'bainhas', 'lenco'], guardiao: ['cinto', 'ombreira'], lamina: ['cinto', 'runas'], ceifador: ['cinto', 'fusos'] };

/** A aparência sai só do que o save já guarda: armadura, classe, estágio e caminho. */
export function dress({ classId, armor, stage = 1, branch = 'aura' }: Worn): Dress {
  const model = ARMOR_MODEL[armor] ?? 'descartado';
  if (!classId) return { model, pieces: ['cinto'] };
  if (classId !== 'espadachim') return { model, pieces: FIRST[classId] };
  // Os trapos só têm as peças do primeiro estágio; a do estágio anterior vale enquanto a nova não existe.
  if (stage === 2 && model === 'descartado') stage = 1;
  // No estágio III a classe tem traje próprio, da gola à barra.
  if (stage >= 3) return { model: 'espadachim', pieces: [] };
  return { model, pieces: stage < 2 ? SWORDSMAN['1']! : SWORDSMAN[`2:${branch}`] ?? SWORDSMAN['2:aura']! };
}

/** Do começo ao auge do Espadachim, para o Estúdio de arte. */
const PATH: { name: string; worn: Worn }[] = [
  { name: 'Trapos', worn: { classId: null, armor: 'arm_trapos' } },
  { name: 'Espadachim I', worn: { classId: 'espadachim', armor: 'arm_trapos' } },
  { name: 'Couro de Guarda', worn: { classId: 'espadachim', armor: 'arm_guarda' } },
  { name: 'II, Lâmina de Aura', worn: { classId: 'espadachim', armor: 'arm_guarda', stage: 2, branch: 'aura', plus: 4 } },
  { name: 'II, Duelista do Vento', worn: { classId: 'espadachim', armor: 'arm_guarda', stage: 2, branch: 'vento', plus: 4 } },
  { name: 'III, traje completo', worn: { classId: 'espadachim', armor: 'arm_guarda', stage: 3, plus: 7 } },
];
const FIRST_CLASSES: [ClassId, string][] = [['mago', 'Mago I'], ['assassino', 'Assassino I'], ['guardiao', 'Guardião I'], ['lamina', 'Lâmina Arcana I'], ['ceifador', 'Ceifador I']];
export const WARDROBE = [...PATH, ...FIRST_CLASSES.flatMap(([classId, name]) => [{ name, worn: { classId, armor: 'arm_trapos' } }, { name: `${name}, Couro`, worn: { classId, armor: 'arm_guarda' } }])];
/** Quem aparece em fila no estúdio: a evolução do Espadachim e todas as classes no primeiro estágio. */
export const LINEUPS = { evolucao: PATH.map((_, i) => i), classes: ['Espadachim I', ...FIRST_CLASSES.map(([, n]) => n)].map((n) => WARDROBE.findIndex((w) => w.name === n)) };
