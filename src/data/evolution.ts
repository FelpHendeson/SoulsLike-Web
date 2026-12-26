import type { ClassId, PathDef } from './types';

/** O que cada degrau pede. Os Fusos não se gastam e servem para todas as classes. */
export const STEPS: Record<2 | 3, { level: number; key: string }> = { 2: { level: 15, key: 'fuso_rachado' }, 3: { level: 25, key: 'fuso_incandescente' } };
/** Refazer a escolha do caminho, na Roca do Patamar. */
export const REDO_COST = 2000;

/** Caminhos de cada classe (spec 04). As únicas têm um só. */
export const PATHS: Record<ClassId, PathDef[]> = {
  espadachim: [
    { id: 'aura',
      second: { name: 'Lâmina de Aura', text: 'A aura aprende o formato do fio e passa dele.', skill: 'espada_desperta', passive: { name: 'Fio Longo', text: 'Golpes pesados soltam uma meia onda de 4 m com 0,5×.' } },
      third: { name: 'Santo da Espada', text: 'Já não se vê o braço. Só o corte, e o silêncio depois dele.', skill: 'mil_luas', passive: { name: 'Fio Sem Fim', text: 'O Fio Contínuo sobe até 30%.' } } },
    { id: 'vento',
      second: { name: 'Duelista do Vento', text: 'Um passo antes do golpe. O golpe vem depois, se ainda precisar.', skill: 'contrafluxo', passive: { name: 'Corrente de Ar', text: 'Aparo e esquiva perfeita dão 20% de velocidade de ataque por 5 s.' } },
      third: { name: 'Espada Vazia', text: 'A lâmina ficou leve porque você tirou dela tudo o que não era corte.', skill: 'corte_nao_houve', passive: { name: 'Mão Leve de Aço', text: 'Golpes críticos devolvem 40 de Aura.' } } },
  ],
  mago: [
    { id: 'piromante',
      second: { name: 'Piromante', text: 'O círculo pega fogo pela borda. Você deixa.', skill: 'meteoro_menor', passive: { name: 'Combustão', text: 'Feitiços acumulam 25 de Queimadura.' } },
      third: { name: 'Arquimago do Sol Morto', text: 'Um sol pequeno, que já acabou, gira atrás das suas costas.', skill: 'sol_morto', passive: { name: 'Sobra de Sol', text: 'Alvos em Queimadura levam 15% a mais dos seus feitiços.' } } },
    { id: 'criomante',
      second: { name: 'Criomante', text: 'O ar para primeiro. Depois para o resto.', skill: 'jardim_gelo', passive: { name: 'Orvalho Duro', text: 'Feitiços acumulam 25 de Gelo.' } },
      third: { name: 'Soberano do Inverno', text: 'Ninguém coroou você. O frio fez isso sozinho.', skill: 'trono_branco', passive: { name: 'Estilhaço', text: 'Quebrar a postura de um alvo em Gelo o estilhaça: 1,5× em 4 m.' } } },
  ],
  assassino: [
    { id: 'sombra',
      second: { name: 'Sombra', text: 'A sua sombra começou a chegar antes de você.', skill: 'replica', passive: { name: 'Espera', text: '2 s sem atacar: o próximo golpe causa 40% a mais.' } },
      third: { name: 'Senhor da Penumbra', text: 'São quatro, agora. Uma delas é você.', skill: 'noite_inteira', passive: { name: 'Sem Pegada', text: 'Derrubar um inimigo libera o Passo Sombrio na hora.' } } },
    { id: 'venefico',
      second: { name: 'Venéfico', text: 'O frasco quebrou no seu bolso faz um mês. Você se acostumou.', skill: 'nevoa_verde', passive: { name: 'Fio Sujo', text: 'Cada golpe acumula 12 de Veneno.' } },
      third: { name: 'Rei das Mil Toxinas', text: 'Nada aqui dentro tem vontade de morder você.', skill: 'colheita_amarga', passive: { name: 'Carne Mole', text: 'O Veneno também tira 20% da defesa do alvo.' } } },
  ],
  guardiao: [
    { id: 'bastiao',
      second: { name: 'Bastião', text: 'Você finca o pé, e o chão assume o resto.', skill: 'terra_firme', passive: { name: 'Muro que Devolve', text: 'Dano bloqueado carrega o próximo pesado em até 60%.' } },
      third: { name: 'Muralha Viva', text: 'Pararam de desviar de você. Agora dão a volta.', skill: 'montanha', passive: { name: 'Pedra sobre Pedra', text: 'A guarda não quebra enquanto houver Aura: o que falta de Fôlego sai dela.' } } },
    { id: 'paladino',
      second: { name: 'Paladino Quebrado', text: 'O juramento partiu ao meio. A metade que ficou ainda acende.', skill: 'luz_roubada', passive: { name: 'Luz de Resto', text: 'Cada aparo cura 4% da vida.' } },
      third: { name: 'Juiz sem Deus', text: 'O tribunal está vazio. A sentença sai do mesmo jeito.', skill: 'sentenca', passive: { name: 'Últimas Palavras', text: 'Abaixo de 35% da vida, 25% mais dano.' } } },
  ],
  lamina: [
    { id: 'runico',
      second: { name: 'Cavaleiro Rúnico', text: 'As runas saíram da pele e aprenderam a andar em formação.', skill: 'armadura_runas', passive: { name: 'Corrente Dupla', text: 'Golpes físicos recuperam o dobro de Mana.' } },
      third: { name: 'Lâmina do Firmamento', text: 'Oito espadas sem dono decidiram ficar.', skill: 'chuva_espadas', passive: { name: 'Céu Aberto', text: 'Depois de um feitiço, todos os golpes ganham o bônus do Fio Duplo por 6 s.' } } },
  ],
  ceifador: [
    { id: 'colhedor',
      second: { name: 'Colhedor', text: 'Todo mundo tem uma ponta solta. Você só puxa.', skill: 'costura', passive: { name: 'Bainha Feita', text: 'Derrubar um inimigo cura 4% da vida.' } },
      third: { name: 'Fim da Linha', text: 'A Roda fia. Alguém precisava cortar.', skill: 'ultima_volta', passive: { name: 'Ponta Curta', text: 'O Corte de Fio dói o dobro em quem está abaixo de 30% da vida.' } } },
  ],
};
export const pathOf = (classId: ClassId, branch?: string): PathDef => PATHS[classId].find((p) => p.id === branch) ?? PATHS[classId][0]!;
/** Nome da classe no estágio atual. */
export function titleOf(classId: ClassId, base: string, at?: { stage: number; branch?: string }) { if (!at || at.stage < 2) return base; const p = pathOf(classId, at.branch); return at.stage === 2 ? p.second.name : p.third.name; }
