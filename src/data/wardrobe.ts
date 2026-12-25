import type { ClassId } from './types';

/** O que vestir: o modelo da roupa e quais grupos de peças dele aparecem (nomes em art/acabamento.py). */
export interface Dress { model: 'descartado' | 'guarda' | 'espadachim' | 'mago2' | 'assassino2' | 'guardiao2' | 'lamina2' | 'ceifador2'; pieces: string[]; /** Cor do que brilha na roupa e na arma, quando não é a da classe. */ glow?: string }
export interface Worn { classId: ClassId | null; armor: string; stage?: number; branch?: string; weapon?: string; /** Melhoria da arma: a partir de +4 a lâmina ganha gravação acesa. */ plus?: number }

/** A armadura veste o corpo inteiro. Sem modelo próprio, vale a roupa do começo. */
const ARMOR_MODEL: Record<string, Dress['model']> = { arm_trapos: 'descartado', arm_guarda: 'guarda' };
/** Peças do Espadachim por estágio e caminho. A faixa ocupa a cintura, então o cinto da armadura sai. */
const SWORDSMAN: Record<string, string[]> = { '1': ['faixa', 'bainha1'], '2:aura': ['faixa', 'bainha2', 'aura'], '2:vento': ['faixa', 'bainha2', 'vento'] };

/** Primeiro estágio das outras classes. */
const FIRST: Record<Exclude<ClassId, 'espadachim'>, string[]> = { mago: ['cinto', 'capuz'], assassino: ['cinto', 'bainhas', 'lenco'], guardiao: ['cinto', 'ombreira'], lamina: ['cinto', 'runas'], ceifador: ['cinto', 'fusos'] };

/** Estágio II das outras classes: um modelo por classe, com o Couro de Guarda por baixo, e um conjunto de peças por caminho. O primeiro caminho vale para o que a tabela não conhece. */
const HAIR = ['cabelo', 'topete', 'nuca'], SHORT = ['cabelo', 'topete'];
const SECOND: Record<Exclude<ClassId, 'espadachim'>, { model: Dress['model']; paths: Record<string, string[]> }> = {
  mago: { model: 'mago2', paths: { piromante: [...SHORT, 'colete', 'cinto', 'cano', 'piro'], criomante: [...SHORT, 'crio'] } },
  assassino: { model: 'assassino2', paths: { sombra: ['colete', 'cinto', 'bainhas', 'sombra', 'touca'], venefico: [...HAIR, 'colete', 'cinto', 'bainhas', 'veneno', 'filtro'] } },
  guardiao: { model: 'guardiao2', paths: { bastiao: ['colete', 'bastiao', 'elmo'], paladino: [...HAIR, 'colete', 'bracal', 'paladino'] } },
  lamina: { model: 'lamina2', paths: { runico: [...SHORT, 'runas', 'runico'] } },
  ceifador: { model: 'ceifador2', paths: { colhedor: [...HAIR, 'colete', 'bracal', 'fusos', 'colhedor'] } },
};
/** Brasa, veneno e ouro têm cor própria; os outros caminhos brilham na cor da classe. */
const GLOW: Record<string, string> = { piromante: '#ff7a2f', venefico: '#7dff5a', paladino: '#ffc24a' };
/** O que esconde o rosto ou o cabelo. O jogador pode tirar nas Opções, e as mechas voltam. */
const COVERS = ['lenco', 'touca', 'filtro', 'elmo'];
export const bareHead = (pieces: string[]): string[] => [...pieces.filter((p) => !COVERS.includes(p)), ...(pieces.some((p) => p === 'touca' || p === 'elmo') ? HAIR : [])];

/** A aparência sai só do que o save já guarda: armadura, classe, estágio e caminho. */
export function dress({ classId, armor, stage = 1, branch = '' }: Worn): Dress {
  const model = ARMOR_MODEL[armor] ?? 'descartado';
  if (!classId) return { model, pieces: ['cinto'] };
  if (classId !== 'espadachim') {
    // Do II em diante; o III ainda não tem traje. Sobre os trapos continuam as peças do começo.
    if (stage < 2 || model === 'descartado') return { model, pieces: FIRST[classId] };
    const { model: own, paths } = SECOND[classId];
    const path = Object.hasOwn(paths, branch) ? branch : Object.keys(paths)[0]!;
    return { model: own, pieces: paths[path]!, ...(GLOW[path] && { glow: GLOW[path] }) };
  }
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
const SECOND_CLASSES: [ClassId, string, string][] = [['mago', 'piromante', 'II, Piromante'], ['mago', 'criomante', 'II, Criomante'], ['assassino', 'sombra', 'II, Sombra'], ['assassino', 'venefico', 'II, Venéfico'], ['guardiao', 'bastiao', 'II, Bastião'], ['guardiao', 'paladino', 'II, Paladino Quebrado'], ['lamina', 'runico', 'II, Cavaleiro Rúnico'], ['ceifador', 'colhedor', 'II, Colhedor']];
export const WARDROBE: { name: string; worn: Worn }[] = [...PATH, ...FIRST_CLASSES.flatMap(([classId, name]) => [{ name, worn: { classId, armor: 'arm_trapos' } }, { name: `${name}, Couro`, worn: { classId, armor: 'arm_guarda' } }]), ...SECOND_CLASSES.map(([classId, branch, name]) => ({ name, worn: { classId, armor: 'arm_guarda', stage: 2, branch, plus: 4 } }))];
/** Quem aparece em fila no estúdio: a evolução do Espadachim e todas as classes no primeiro estágio. */
export const LINEUPS = { evolucao: PATH.map((_, i) => i), segundo: SECOND_CLASSES.map(([, , n]) => WARDROBE.findIndex((w) => w.name === n)), classes: ['Espadachim I', ...FIRST_CLASSES.map(([, n]) => n)].map((n) => WARDROBE.findIndex((w) => w.name === n)) };
