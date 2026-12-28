/** Invariantes narrativas dadas pelo diretor criativo em 28/12/2026.
 * Não controla ainda o laboratório legado. Detalhes de combate/gacha/saída permanecem em aberto.
 */
export const TOWER_CANON = {
  invocationAge: 18,
  floorCount: 100,
  highestReachedFloor: 27,
  awakening: { class: true, mainAbility: true },
  empires: [
    { order: 1, id: 'judgment-sword', name: 'Clã da Espada do Julgamento', ruler: 'Robert James Vanaheim', title: 'Imperador Branco', color: 'white' },
    { order: 2, id: 'dragon-blood', name: 'Dragon Blood', ruler: 'Ravena Jameson', title: 'Imperatriz Vermelha', color: 'red' },
    { order: 3, id: 'black-rose', name: 'Rosa Negra', ruler: 'Belatrix DarkWood', title: 'Imperatriz Roxa', color: 'purple' },
    { order: 4, id: 'sword-magic', name: 'Sindicato da Espada e da Magia', ruler: 'Loki', title: 'Imperador Amarelo', color: 'yellow' },
    { order: 5, id: 'free-union', name: 'União Livre', ruler: 'Casius Rocha', title: 'Imperador Azul', color: 'blue' },
  ],
} as const;

export type EmpireId = typeof TOWER_CANON.empires[number]['id'];
