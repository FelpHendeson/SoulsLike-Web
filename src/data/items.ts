// Armaduras, carretéis, consumíveis, itens-chave e Lembranças que existem até a segunda chefe.
export const ARMORS: Record<string, { name: string; defense: number; text: string; /** Mana ou Aura máxima a mais. */ energy?: number; /** Fração a menos do dano de projéteis. */ shots?: number }> = {
  arm_trapos: { name: 'Trapos da Cerimônia', defense: 10, text: 'A roupa do dia em que a Roda recusou você. Inimigos dão 10% mais Fios.' },
  arm_guarda: { name: 'Couro de Guarda', defense: 20, text: 'Colete e botas de quem vigiava o Poço. Defende bem mais que trapos.' },
  arm_cinzas: { name: 'Manto de Cinzas', defense: 9, energy: 20, text: '+20 de Aura ou Mana máxima. Protege pouco.' },
  arm_costelas: { name: 'Colete de Costelas', defense: 16, shots: 0.25, text: 'Tiros e projéteis causam 25% menos dano em você.' },
};
export const RINGS: Record<string, { name: string; text: string; color: string }> = {
  car_vermelho: { name: 'Carretel Vermelho', text: '+8% de vida máxima.', color: '#E0484F' },
  car_ferro: { name: 'Carretel de Ferro', text: 'Seus golpes desequilibram os inimigos 25% mais.', color: '#9fb0c4' },
  car_gume: { name: 'Carretel do Gume', text: 'Seus golpes pesados causam 10% mais dano.', color: '#ff9a5a' },
};
export const CONSUMABLES: Record<string, { name: string; text: string; max: number; usable: boolean; /** Quantas voltam ao descansar, depois de achar a primeira. */ refill?: number }> = {
  faca: { name: 'Faca de Arremesso', text: 'Atinge de longe, até 14 m. Dano: 60%. Descansar repõe até 5.', max: 20, usable: true, refill: 5 },
  limalha_fosca: { name: 'Limalha Fosca', text: 'Leve ao Bento, no Patamar, para melhorar suas armas.', max: 99, usable: false },
};
export const KEYS: Record<string, { name: string; text: string }> = {
  polia: { name: 'Polia', text: 'Peça do Elevador Velho. Leve ao Bento, no Patamar.' },
  chave_arquivo: { name: 'Chave do Arquivo', text: 'Abre a porta trancada perto da entrada do Ossuário.' },
  fuso_rachado: { name: 'Fuso Rachado', text: 'No nível 13, permite evoluir a sua classe em uma Roca. Não se gasta.' },
  fuso_incandescente: { name: 'Fuso Incandescente', text: 'No nível 25, permite a segunda evolução da sua classe em uma Roca. Não se gasta.' },
  contrapeso: { name: 'Contrapeso', text: 'Outra peça do Elevador Velho, ainda quente. Leve ao Bento, no Patamar.' },
};
export const MEMORIES: Record<string, { name: string; text: string }> = {
  cracha: { name: 'Crachá rachado', text: 'Da firma de elevadores onde você trabalhava. O nome apagou. Alguém riu dessa foto com você.' },
  chave_fenda: { name: 'Chave de fenda', text: 'A sua, da primeira vida, com fita isolante no cabo. A mão reconhece o peso.' },
  bilhete: { name: 'Bilhete de geladeira', text: '"Tem comida. Esquenta. Não some." Alguém deixou para você, numa noite de turno.' },
  fone: { name: 'Fone com um lado só', text: 'Vocês dividiam a música, um lado para cada. O outro ficou com alguém.' },
};
export const FLASK = { heal: 0.4, total: 1100, at: 700, start: 3, max: 8 };
