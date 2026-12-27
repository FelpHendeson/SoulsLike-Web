// Armaduras, carretéis, consumíveis, itens-chave e Lembranças que existem até a segunda chefe.
export const ARMORS: Record<string, { name: string; defense: number; text: string; /** Mana ou Aura máxima a mais. */ energy?: number; /** Fração a menos do dano de projéteis. */ shots?: number }> = {
  arm_trapos: { name: 'Trapos da Cerimônia', defense: 10, text: '10% mais Fios.' },
  arm_guarda: { name: 'Couro de Guarda', defense: 20, text: 'Colete e botas de quem vigiava o Poço. A primeira roupa que parece roupa.' },
  arm_cinzas: { name: 'Manto de Cinzas', defense: 9, energy: 20, text: '+20 de Mana ou Aura. Leve demais para o tamanho que tem.' },
  arm_costelas: { name: 'Colete de Costelas', defense: 16, shots: 0.25, text: 'Projéteis causam 25% menos dano. Não pergunte de quem.' },
};
export const RINGS: Record<string, { name: string; text: string; color: string }> = {
  car_vermelho: { name: 'Carretel Vermelho', text: 'Vida máxima +8%.', color: '#E0484F' },
  car_ferro: { name: 'Carretel de Ferro', text: 'Golpes tiram 25% mais postura.', color: '#9fb0c4' },
  car_gume: { name: 'Carretel do Gume', text: 'Golpes pesados causam 10% a mais.', color: '#ff9a5a' },
};
export const CONSUMABLES: Record<string, { name: string; text: string; max: number; usable: boolean; /** Quantas voltam ao descansar, depois de achar a primeira. */ refill?: number }> = {
  faca: { name: 'Faca de Arremesso', text: 'Causa 0,6× do Ataque a até 14 m. Descansar repõe até 5.', max: 20, usable: true, refill: 5 },
  limalha_fosca: { name: 'Limalha Fosca', text: 'Metal que o Poço cuspiu. Bento sabe o que fazer com isso.', max: 99, usable: false },
};
export const KEYS: Record<string, { name: string; text: string }> = {
  polia: { name: 'Polia', text: 'Peça do Elevador Velho. Pesada, e ainda gira.' },
  chave_arquivo: { name: 'Chave do Arquivo', text: 'Osso polido, com uma etiqueta: "consultas às quintas".' },
  fuso_rachado: { name: 'Fuso Rachado', text: 'Com ele e o nível 13, a sua classe muda de forma em uma Roca. Não se gasta.' },
  fuso_incandescente: { name: 'Fuso Incandescente', text: 'Com ele e o nível 25, a sua classe chega ao terceiro estágio em uma Roca. Não se gasta.' },
  contrapeso: { name: 'Contrapeso', text: 'A outra metade do Elevador Velho. Está quente do lado de baixo.' },
};
export const MEMORIES: Record<string, { name: string; text: string; reply: string }> = {
  cracha: { name: 'Crachá rachado', text: 'A foto é ruim. O nome, você já não lê. Alguém riu dessa foto com você.', reply: 'Isso não é deste mundo. Guarda. Eu não anoto nada.' },
  chave_fenda: { name: 'Chave de fenda', text: 'Cabo de fita isolante. Você sabia o peso dela no escuro.', reply: 'As suas mãos lembram antes de você. Acontece.' },
  bilhete: { name: 'Bilhete de geladeira', text: '"Tem comida. Esquenta. Não some." A letra é de alguém que esperou acordado.', reply: 'Quem escreve assim ainda está esperando. Come alguma coisa.' },
  fone: { name: 'Fone com um lado só', text: 'O outro lado ficou com alguém.', reply: 'Metade da música é de quem ficou. Guarda a sua.' },
};
export const FLASK = { heal: 0.4, total: 1100, at: 700, start: 3, max: 8 };
