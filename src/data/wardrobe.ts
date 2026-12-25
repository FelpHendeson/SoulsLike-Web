import type { ClassId } from './types';

/** O que vestir: o modelo da roupa e quais grupos de peças dele aparecem (nomes em art/acabamento.py). */
export interface Dress { model: 'descartado' | 'guarda' | 'espadachim' | 'mago2' | 'assassino2' | 'guardiao2' | 'lamina2' | 'ceifador2' | 'mago3' | 'assassino3' | 'guardiao3' | 'lamina3' | 'ceifador3' | 'cinzas' | 'costelas' | 'treino'; pieces: string[]; /** Cor do que brilha na roupa e na arma, quando não é a da classe. */ glow?: string; /** Escudo próprio do traje. */ shield?: string }
export interface Worn { classId: ClassId | null; armor: string; stage?: number; branch?: string; weapon?: string; /** Melhoria da arma: a partir de +4 a lâmina ganha gravação acesa. */ plus?: number }

/** A armadura veste o corpo inteiro. Sem modelo próprio, vale a roupa do começo. */
const ARMOR_MODEL: Record<string, Dress['model']> = { arm_trapos: 'descartado', arm_guarda: 'guarda', arm_cinzas: 'cinzas', arm_costelas: 'costelas', arm_treino: 'treino' };
/** Peças do Espadachim por estágio e caminho. A faixa ocupa a cintura, então o cinto da armadura sai. */
const SWORDSMAN: Record<string, string[]> = { '1': ['faixa', 'bainha1'], '2:aura': ['faixa', 'bainha2', 'aura'], '2:vento': ['faixa', 'bainha2', 'vento'] };

/** Primeiro estágio das outras classes. */
const FIRST: Record<Exclude<ClassId, 'espadachim'>, string[]> = { mago: ['cinto', 'capuz'], assassino: ['cinto', 'bainhas', 'lenco'], guardiao: ['cinto', 'ombreira'], lamina: ['cinto', 'runas'], ceifador: ['cinto', 'fusos'] };

/** Estágio II das outras classes: um modelo por classe, com o Couro de Guarda por baixo, e um conjunto de peças por caminho. O primeiro caminho vale para o que a tabela não conhece. */
const HAIR = ['cabelo', 'topete', 'nuca'], SHORT = ['cabelo', 'topete'];
type Wing = { model: Dress['model']; paths: Record<string, string[]> };
const SECOND: Record<Exclude<ClassId, 'espadachim'>, Wing> = {
  mago: { model: 'mago2', paths: { piromante: [...SHORT, 'colete', 'cinto', 'cano', 'piro'], criomante: [...SHORT, 'crio'] } },
  assassino: { model: 'assassino2', paths: { sombra: ['colete', 'cinto', 'bainhas', 'sombra', 'touca'], venefico: [...HAIR, 'colete', 'cinto', 'bainhas', 'veneno', 'filtro'] } },
  guardiao: { model: 'guardiao2', paths: { bastiao: ['colete', 'bastiao', 'elmo'], paladino: [...HAIR, 'colete', 'bracal', 'paladino'] } },
  lamina: { model: 'lamina2', paths: { runico: [...SHORT, 'runas', 'runico'] } },
  ceifador: { model: 'ceifador2', paths: { colhedor: [...HAIR, 'colete', 'bracal', 'fusos', 'colhedor'] } },
};
/** Estágio III: o caminho escolhido no II continua e ganha outro nome. Piromante vira Arquimago do Sol Morto, Criomante vira Soberano do Inverno, e assim por diante. */
const THIRD: typeof SECOND = {
  mago: { model: 'mago3', paths: { piromante: ['cabelo', 'solmorto', 'chapeu'], criomante: [...SHORT, 'inverno'] } },
  assassino: { model: 'assassino3', paths: { sombra: [...SHORT, 'bainhas', 'penumbra', 'meiorosto'], venefico: [...HAIR, 'colete', 'bainhas', 'toxinas'] } },
  guardiao: { model: 'guardiao3', paths: { bastiao: ['colete', 'muralha', 'elmo'], paladino: ['colete', 'juiz', 'semrosto'] } },
  lamina: { model: 'lamina3', paths: { runico: [...SHORT, 'runas', 'firmamento'] } },
  ceifador: { model: 'ceifador3', paths: { colhedor: ['colete', 'bracal', 'fusos', 'fim', 'fundo'] } },
};
/** Brasa, veneno e ouro têm cor própria; os outros caminhos brilham na cor da classe. */
const GLOW: Record<string, string> = { piromante: '#ff7a2f', venefico: '#7dff5a', paladino: '#ffc24a' }, GLOW_THIRD: Record<string, string> = { ...GLOW, bastiao: '#ffb648' };
/** O que esconde o rosto ou o cabelo. O jogador pode tirar nas Opções, e as mechas voltam. */
const HATS = ['touca', 'elmo', 'chapeu', 'semrosto', 'fundo'], COVERS = [...HATS, 'lenco', 'filtro', 'meiorosto'];
export const bareHead = (pieces: string[]): string[] => [...new Set([...pieces.filter((p) => !COVERS.includes(p)), ...(pieces.some((p) => HATS.includes(p)) ? HAIR : [])])];

/** A aparência sai só do que o save já guarda: armadura, classe, estágio e caminho. */
export function dress({ classId, armor, stage = 1, branch = '' }: Worn): Dress {
  const model = ARMOR_MODEL[armor] ?? 'descartado';
  if (!classId) return { model, pieces: ['cinto'] };
  if (classId !== 'espadachim') {
    // Do III em diante vale o traje do III. Sobre os trapos continuam as peças do começo.
    if (stage < 2 || model === 'descartado') return { model, pieces: FIRST[classId] };
    const third = stage >= 3, { model: own, paths } = (third ? THIRD : SECOND)[classId], glow = third ? GLOW_THIRD : GLOW;
    const path = Object.hasOwn(paths, branch) ? branch : Object.keys(paths)[0]!;
    return { model: own, pieces: paths[path]!, ...(glow[path] && { glow: glow[path] }), ...(third && path === 'bastiao' && { shield: 'arma_torre' }) };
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
const THIRD_NAMES = ['Arquimago do Sol Morto', 'Soberano do Inverno', 'Senhor da Penumbra', 'Rei das Mil Toxinas', 'Muralha Viva', 'Juiz sem Deus', 'Lâmina do Firmamento', 'Fim da Linha'];
const THIRD_CLASSES: typeof SECOND_CLASSES = SECOND_CLASSES.map(([c, b], i) => [c, b, `III, ${THIRD_NAMES[i]}`]);
/** Armaduras do Ossuário: sozinhas e com a peça das classes por cima, uma de cada para comparar. */
const BONEYARD: { name: string; worn: Worn }[] = [
  { name: 'Couro sem classe', worn: { classId: null, armor: 'arm_guarda' } },
  { name: 'Manto de Cinzas', worn: { classId: null, armor: 'arm_cinzas' } }, { name: 'Colete de Costelas', worn: { classId: null, armor: 'arm_costelas' } }, { name: 'Faixas de Treino', worn: { classId: null, armor: 'arm_treino' } },
  { name: 'Cinzas, Duelista do Vento', worn: { classId: 'espadachim', armor: 'arm_cinzas', stage: 2, branch: 'vento', plus: 4 } }, { name: 'Cinzas, Mago I', worn: { classId: 'mago', armor: 'arm_cinzas' } },
  { name: 'Costelas, Lâmina de Aura', worn: { classId: 'espadachim', armor: 'arm_costelas', stage: 2, branch: 'aura', plus: 4 } }, { name: 'Costelas, Guardião I', worn: { classId: 'guardiao', armor: 'arm_costelas' } },
  { name: 'Treino, Espadachim I', worn: { classId: 'espadachim', armor: 'arm_treino' } }, { name: 'Treino, Assassino I', worn: { classId: 'assassino', armor: 'arm_treino' } },
];
export const WARDROBE: { name: string; worn: Worn }[] = [...PATH, ...FIRST_CLASSES.flatMap(([classId, name]) => [{ name, worn: { classId, armor: 'arm_trapos' } }, { name: `${name}, Couro`, worn: { classId, armor: 'arm_guarda' } }]), ...SECOND_CLASSES.map(([classId, branch, name]) => ({ name, worn: { classId, armor: 'arm_guarda', stage: 2, branch, plus: 4 } })), ...THIRD_CLASSES.map(([classId, branch, name]) => ({ name, worn: { classId, armor: 'arm_guarda', stage: 3, branch, plus: 7 } })), ...BONEYARD];
/** Quem aparece em fila no estúdio: a evolução do Espadachim, as classes em cada estágio e as armaduras sem classe. */
export const LINEUPS = { evolucao: PATH.map((_, i) => i), armaduras: ['Trapos', 'Couro sem classe', 'Manto de Cinzas', 'Colete de Costelas', 'Faixas de Treino'].map((n) => WARDROBE.findIndex((w) => w.name === n)), segundo: SECOND_CLASSES.map(([, , n]) => WARDROBE.findIndex((w) => w.name === n)), terceiro: THIRD_CLASSES.map(([, , n]) => WARDROBE.findIndex((w) => w.name === n)), classes: ['Espadachim I', ...FIRST_CLASSES.map(([, n]) => n)].map((n) => WARDROBE.findIndex((w) => w.name === n)) };
