import { CLASSES } from './classes';
import type { ClassId, GiftDef, Rank } from './types';

// Única fonte das chances. A tela da Roda lê daqui.
const drawable = Object.values(CLASSES).filter((c) => c.enabled);
const totalWeight = drawable.reduce((a, c) => a + c.weight, 0);
/** Em por cento, só entre as classes ligadas. */
export const CLASS_ODDS = Object.fromEntries(drawable.map((c) => [c.id, (c.weight * 100) / totalWeight])) as Partial<Record<ClassId, number>>;
export const RANK_ODDS: Record<Rank, number> = { C: 50, B: 30, A: 14, S: 5, SSS: 1 };
export const RANKS: Rank[] = ['C', 'B', 'A', 'S', 'SSS'];
export const RANK_NAMES: Record<Rank, string> = { C: 'Comum', B: 'Raro', A: 'Épico', S: 'Lendário', SSS: 'Único' };
export const RANK_COLORS: Record<Rank, string> = { C: '#9A98A3', B: '#4C8DFF', A: '#A45CFF', S: '#FFC24A', SSS: '#FFFFFF' };
export const PITY = { a: 10, s: 40 };
export const DUPLICATE_THREADS = 500;

const list: GiftDef[] = [
  { id: 'casca', name: 'Casca Grossa', rank: 'C', type: 'passivo', text: 'Você recebe 8% menos dano.', value: 0.08 },
  { id: 'folego_fundo', name: 'Fôlego Fundo', rank: 'C', type: 'passivo', text: '+15 de Fôlego, e ele volta 10% mais rápido.', value: 15 },
  { id: 'mao_leve', name: 'Mão Leve', rank: 'C', type: 'passivo', text: 'Inimigos dão 15% mais Fios.', value: 0.15 },
  { id: 'sede', name: 'Sede', rank: 'C', type: 'passivo', text: 'O Cantil cura 15% a mais.', value: 0.15 },
  { id: 'faisca', name: 'Faísca', rank: 'C', type: 'ativo', text: 'Dispara uma faísca que ajuda a pôr fogo no inimigo.', value: 1.2, skill: 'dom_faisca' },
  { id: 'passo_gato', name: 'Passo de Gato', rank: 'B', type: 'passivo', text: 'Esquivar custa 20% menos Fôlego e leva você mais longe.', value: 0.2 },
  { id: 'segunda_pele', name: 'Segunda Pele', rank: 'B', type: 'passivo', text: 'Depois de 20 s sem levar dano, o próximo golpe que acertar você é anulado.', value: 1 },
  { id: 'elo', name: 'Elo', rank: 'B', type: 'passivo', text: 'Seus aparos desequilibram o inimigo 50% mais.', value: 0.5 },
  { id: 'lobo', name: 'Lobo de Fumaça', rank: 'B', type: 'ativo', text: 'Chama um lobo que luta por você durante 15 s.', value: 0.5, skill: 'dom_lobo' },
  { id: 'relogio', name: 'Relógio de Bolso', rank: 'B', type: 'ativo', text: 'Deixa os inimigos próximos mais lentos por 4 s.', value: 0.4, skill: 'dom_relogio' },
  { id: 'sangue_frio', name: 'Sangue-Frio', rank: 'A', type: 'passivo', text: 'Esquive no último instante e o seu próximo golpe causa 50% mais dano.', value: 0.5 },
  { id: 'eco_golpe', name: 'Eco do Golpe', rank: 'A', type: 'passivo', text: 'Seus golpes têm 20% de chance de acertar de novo, com 60% do dano.', value: 0.6 },
  { id: 'punho', name: 'Punho do Gigante', rank: 'A', type: 'ativo', text: 'Um punho gigante esmaga o que estiver à sua frente.', value: 3, skill: 'dom_punho' },
  { id: 'boticario', name: 'Boticário', rank: 'A', type: 'passivo', text: 'O Cantil ganha 1 carga e também devolve 30 de Aura ou Mana.', value: 30 },
  { id: 'segunda_chance', name: 'Segunda Chance', rank: 'S', type: 'passivo', text: 'Um golpe que mataria deixa você com 1 de vida. Funciona uma vez a cada descanso.', value: 1500 },
  { id: 'copista', name: 'Copista', rank: 'S', type: 'ativo', text: 'Repete o último golpe usado por um inimigo próximo.', value: 2.5, skill: 'dom_copista' },
  { id: 'gravidade', name: 'Queda Livre', rank: 'S', type: 'ativo', text: 'Ergue os inimigos ao redor e joga todos no chão.', value: 3, skill: 'dom_gravidade' },
  { id: 'sem_registro', name: 'Sem Registro', rank: 'SSS', type: 'passivo', text: 'Ao morrer, você fica com metade dos Fios. Seu dano é 6% maior, e cada chefe vencido dá mais 3%, até 15%.', value: 0.03 },
  { id: 'devolucao', name: 'Devolução', rank: 'SSS', type: 'ativo', text: 'Por um instante você não sofre dano, e depois devolve o dobro.', value: 8, skill: 'dom_devolucao' },
];
export const GIFTS: Record<string, GiftDef> = Object.fromEntries(list.map((g) => [g.id, g]));
