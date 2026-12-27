import type { ClassId, PathDef } from './types';

/** O que cada degrau pede. Os Fusos não se gastam e servem para todas as classes. */
export const STEPS: Record<2 | 3, { level: number; key: string }> = { 2: { level: 15, key: 'fuso_rachado' }, 3: { level: 25, key: 'fuso_incandescente' } };
/** Refazer a escolha do caminho, na Roca do Patamar. */
export const REDO_COST = 2000;

/** Caminhos de cada classe (spec 04). As únicas têm um só. */
export const PATHS: Record<ClassId, PathDef[]> = {
  espadachim: [
    { id: 'aura',
      second: { name: 'Lâmina de Aura', text: 'A sua aura cobre a lâmina e corta além dela.', skill: 'espada_desperta', passive: { name: 'Fio Longo', text: 'Golpes pesados soltam uma onda curta à frente, com 50% de dano.' } },
      third: { name: 'Santo da Espada', text: 'Ninguém mais vê o seu braço. Só o corte.', skill: 'mil_luas', passive: { name: 'Fio Sem Fim', text: 'O bônus do Fio Contínuo agora chega a 30%.' } } },
    { id: 'vento',
      second: { name: 'Duelista do Vento', text: 'Você deixa o inimigo atacar primeiro. É o erro dele.', skill: 'contrafluxo', passive: { name: 'Corrente de Ar', text: 'Aparar, ou esquivar no último instante, deixa seus ataques 20% mais rápidos por 5 s.' } },
      third: { name: 'Espada Vazia', text: 'Um corte só. Você não precisa de mais.', skill: 'corte_nao_houve', passive: { name: 'Mão Leve de Aço', text: 'Cada golpe crítico devolve 40 de Aura.' } } },
  ],
  mago: [
    { id: 'piromante',
      second: { name: 'Piromante', text: 'O fogo obedece a você. Quase sempre.', skill: 'meteoro_menor', passive: { name: 'Combustão', text: 'A cada 4 feitiços no mesmo inimigo, ele pega fogo.' } },
      third: { name: 'Arquimago do Sol Morto', text: 'Um sol apagado gira às suas costas, e ainda queima.', skill: 'sol_morto', passive: { name: 'Sobra de Sol', text: 'Inimigos em chamas levam 15% mais dano dos seus feitiços.' } } },
    { id: 'criomante',
      second: { name: 'Criomante', text: 'Primeiro o frio deixa o inimigo lento. Depois, parado.', skill: 'jardim_gelo', passive: { name: 'Orvalho Duro', text: 'A cada 4 feitiços no mesmo inimigo, ele fica lento com Gelo.' } },
      third: { name: 'Soberano do Inverno', text: 'Onde você pisa, é inverno.', skill: 'trono_branco', passive: { name: 'Estilhaço', text: 'Desequilibrar um inimigo com Gelo faz o gelo explodir em volta dele. Dano: 150%.' } } },
  ],
  assassino: [
    { id: 'sombra',
      second: { name: 'Sombra', text: 'A sua sombra aprendeu a lutar.', skill: 'replica', passive: { name: 'Espera', text: 'Fique 2 s sem atacar e o próximo golpe causa 40% mais dano.' } },
      third: { name: 'Senhor da Penumbra', text: 'Quatro sombras em volta do inimigo. Uma delas é você.', skill: 'noite_inteira', passive: { name: 'Sem Pegada', text: 'Derrotar um inimigo deixa o Passo Sombrio pronto de novo.' } } },
    { id: 'venefico',
      second: { name: 'Venéfico', text: 'Tanto veneno passou pelas suas mãos que ele já não faz efeito em você.', skill: 'nevoa_verde', passive: { name: 'Fio Sujo', text: 'Seus golpes envenenam aos poucos: em cerca de 9 acertos, o Veneno começa.' } },
      third: { name: 'Rei das Mil Toxinas', text: 'O seu veneno vence qualquer armadura.', skill: 'colheita_amarga', passive: { name: 'Carne Mole', text: 'Inimigos envenenados perdem 20% da defesa.' } } },
  ],
  guardiao: [
    { id: 'bastiao',
      second: { name: 'Bastião', text: 'Quem quiser passar vai ter que mover você primeiro.', skill: 'terra_firme', passive: { name: 'Muro que Devolve', text: 'Defender golpes fortalece o seu próximo golpe pesado, em até 60%.' } },
      third: { name: 'Muralha Viva', text: 'Você não segura a porta. Você é a porta.', skill: 'montanha', passive: { name: 'Pedra sobre Pedra', text: 'Se o Fôlego acabar, a sua defesa continua de pé gastando Aura.' } } },
    { id: 'paladino',
      second: { name: 'Paladino Quebrado', text: 'O seu juramento se partiu. A metade que sobrou ainda dá luz.', skill: 'luz_roubada', passive: { name: 'Luz de Resto', text: 'Cada aparo cura 4% da sua vida.' } },
      third: { name: 'Juiz sem Deus', text: 'Não sobrou deus para julgar. Sobrou você.', skill: 'sentenca', passive: { name: 'Últimas Palavras', text: 'Com menos de 35% da vida, você causa 25% mais dano.' } } },
  ],
  lamina: [
    { id: 'runico',
      second: { name: 'Cavaleiro Rúnico', text: 'As runas da sua pele viraram armadura.', skill: 'armadura_runas', passive: { name: 'Corrente Dupla', text: 'Golpes com a arma recuperam o dobro de Mana.' } },
      third: { name: 'Lâmina do Firmamento', text: 'Oito espadas de mana flutuam à espera da sua ordem.', skill: 'chuva_espadas', passive: { name: 'Céu Aberto', text: 'Depois de um feitiço, o bônus do Fio Duplo vale para todos os golpes por 6 s.' } } },
  ],
  ceifador: [
    { id: 'colhedor',
      second: { name: 'Colhedor', text: 'Todo inimigo tem um fio solto. Você puxa.', skill: 'costura', passive: { name: 'Bainha Feita', text: 'Derrotar um inimigo cura 4% da sua vida.' } },
      third: { name: 'Fim da Linha', text: 'A Roda fia as almas. Você corta o fio.', skill: 'ultima_volta', passive: { name: 'Ponta Curta', text: 'O Corte de Fio causa o dobro do dano em inimigos com menos de 30% da vida.' } } },
  ],
};
export const pathOf = (classId: ClassId, branch?: string): PathDef => PATHS[classId].find((p) => p.id === branch) ?? PATHS[classId][0]!;
/** Nome da classe no estágio atual. */
export function titleOf(classId: ClassId, base: string, at?: { stage: number; branch?: string }) { if (!at || at.stage < 2) return base; const p = pathOf(classId, at.branch); return at.stage === 2 ? p.second.name : p.third.name; }
