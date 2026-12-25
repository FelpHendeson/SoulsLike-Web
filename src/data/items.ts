// Armaduras, carretéis, consumíveis, itens-chave e Lembranças que existem até o primeiro chefe.
export const ARMORS: Record<string, { name: string; defense: number; text: string }> = {
  arm_trapos: { name: 'Trapos da Cerimônia', defense: 10, text: '5% mais Fios.' },
  arm_guarda: { name: 'Couro de Guarda', defense: 14, text: 'Colete e botas de quem vigiava o Poço. A primeira roupa que parece roupa.' },
};
export const RINGS: Record<string, { name: string; text: string; color: string }> = {
  car_vermelho: { name: 'Carretel Vermelho', text: 'Vida máxima +8%.', color: '#E0484F' },
};
export const CONSUMABLES: Record<string, { name: string; text: string; max: number; usable: boolean }> = {
  faca: { name: 'Faca de Arremesso', text: 'Causa 0,6× do Ataque a até 14 m.', max: 20, usable: true },
  limalha_fosca: { name: 'Limalha Fosca', text: 'Metal que o Poço cuspiu. Bento sabe o que fazer com isso.', max: 99, usable: false },
};
export const KEYS: Record<string, { name: string; text: string }> = {
  polia: { name: 'Polia', text: 'Peça do Elevador Velho. Pesada, e ainda gira.' },
};
export const MEMORIES: Record<string, { name: string; text: string; reply: string }> = {
  cracha: { name: 'Crachá rachado', text: 'A foto é ruim. O nome, você já não lê. Alguém riu dessa foto com você.', reply: 'Isso não é deste mundo. Guarda. Eu não anoto nada.' },
  chave_fenda: { name: 'Chave de fenda', text: 'Cabo de fita isolante. Você sabia o peso dela no escuro.', reply: 'As suas mãos lembram antes de você. Acontece.' },
};
export const FLASK = { heal: 0.4, total: 1100, at: 700, start: 3, max: 8 };
