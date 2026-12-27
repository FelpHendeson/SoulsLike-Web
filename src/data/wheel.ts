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
  { id: 'casca', name: 'Casca Grossa', rank: 'C', type: 'passivo', text: '8% menos dano recebido.', value: 0.08 },
  { id: 'folego_fundo', name: 'Fôlego Fundo', rank: 'C', type: 'passivo', text: '+15 de Fôlego e 10% de recuperação.', value: 15 },
  { id: 'mao_leve', name: 'Mão Leve', rank: 'C', type: 'passivo', text: '15% mais Fios.', value: 0.15 },
  { id: 'sede', name: 'Sede', rank: 'C', type: 'passivo', text: 'O Cantil cura 15% a mais.', value: 0.15 },
  { id: 'faisca', name: 'Faísca', rank: 'C', type: 'ativo', text: 'Projétil que acumula Queimadura.', value: 1.2, skill: 'dom_faisca' },
  { id: 'passo_gato', name: 'Passo de Gato', rank: 'B', type: 'passivo', text: 'Esquiva 20% mais barata e 0,6 m mais longa.', value: 0.2 },
  { id: 'segunda_pele', name: 'Segunda Pele', rank: 'B', type: 'passivo', text: 'Anula o primeiro golpe depois de 20 s sem dano.', value: 1 },
  { id: 'elo', name: 'Elo', rank: 'B', type: 'passivo', text: 'Aparos causam 50% mais postura.', value: 0.5 },
  { id: 'lobo', name: 'Lobo de Fumaça', rank: 'B', type: 'ativo', text: 'Um lobo luta por você durante 15 s.', value: 0.5, skill: 'dom_lobo' },
  { id: 'relogio', name: 'Relógio de Bolso', rank: 'B', type: 'ativo', text: 'Deixa os inimigos próximos lentos.', value: 0.4, skill: 'dom_relogio' },
  { id: 'sangue_frio', name: 'Sangue-Frio', rank: 'A', type: 'passivo', text: 'Depois de uma esquiva perfeita, o próximo golpe causa 50% a mais.', value: 0.5 },
  { id: 'eco_golpe', name: 'Eco do Golpe', rank: 'A', type: 'passivo', text: '20% de chance de repetir um golpe com 60% do dano.', value: 0.6 },
  { id: 'punho', name: 'Punho do Gigante', rank: 'A', type: 'ativo', text: 'Um punho espectral esmaga à frente.', value: 3, skill: 'dom_punho' },
  { id: 'boticario', name: 'Boticário', rank: 'A', type: 'passivo', text: 'O Cantil também dá 30 de Energia e tem 1 carga a mais.', value: 30 },
  { id: 'segunda_chance', name: 'Segunda Chance', rank: 'S', type: 'passivo', text: 'Uma vez por descanso, um golpe fatal deixa você com 1 de vida.', value: 1500 },
  { id: 'copista', name: 'Copista', rank: 'S', type: 'ativo', text: 'Repete o último golpe usado por um inimigo.', value: 2.5, skill: 'dom_copista' },
  { id: 'gravidade', name: 'Queda Livre', rank: 'S', type: 'ativo', text: 'Ergue os inimigos e os derruba.', value: 3, skill: 'dom_gravidade' },
  { id: 'sem_registro', name: 'Sem Registro', rank: 'SSS', type: 'passivo', text: 'Metade dos Fios fica com você ao morrer. 6% mais dano, e outros 3% por chefe vencido, até 15%.', value: 0.03 },
  { id: 'devolucao', name: 'Devolução', rank: 'SSS', type: 'ativo', text: 'Anula todo dano por um instante e devolve o dobro.', value: 8, skill: 'dom_devolucao' },
];
export const GIFTS: Record<string, GiftDef> = Object.fromEntries(list.map((g) => [g.id, g]));
