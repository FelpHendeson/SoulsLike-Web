// Movimentos de corpo humano. Cada um é um recorte (ou a emenda de vários) dos clipes CC0 do Mesh2Motion,
// gravado em public/assets/moves.glb por scripts/build-moves.mjs. Mudou um recorte daqui? Rode `npm run moves`.

/** Clipe de origem e o trecho usado, em segundos. */
export type Cut = readonly [file: string, from?: number, to?: number];
export interface Move {
  cut: readonly Cut[];
  /** Começo e fim do trecho em que a arma corta, em segundos do recorte. A regra estica o clipe em volta dele. */
  hit?: readonly [number, number];
  /** Instante em que o corpo espera armado, quando não é o do golpe: no salto, agachado antes de sair do chão. */
  hold?: number;
  /** Metros por segundo em que os pés não escorregam, para um corpo de escala 1. */
  pace?: number;
  /** Passada mais larga que a do original. */
  stride?: number;
  /** As duas mãos no cabo: a esquerda fecha na haste onde o clipe a deixa. */
  two?: boolean;
  /** Endireita o tronco: 0 deixa como no clipe, 1 fica de pé. */
  upright?: number;
}
const m = (cut: Cut | readonly Cut[], o: Omit<Move, 'cut'> = {}): Move => ({ cut: (typeof cut[0] === 'string' ? [cut] : cut) as readonly Cut[], ...o });

export const MOVES = {
  // Parado
  repouso: m(['one-hand-weapon-idle']), solto: m(['idle-subtle']), prontidao: m(['fighting-idle'], { upright: 0.3 }),
  lanca_parada: m(['polearm-idle']), duas_maos: m(['two-handed-horizontal-swing', 1.3, 1.5], { two: true }),
  escudo_erguido: m(['idle-shield']), espada_erguida: m(['sword-block', 0.2, 0.36]), torto: m(['zombie-idle-2']), mira: m(['rifle-idle']), mira_alta: m(['rifle-walk']),
  bracos_cruzados: m(['idle-foldarms']), conversa: m(['idle-talking']), martela: m(['hammering']),
  // Locomoção
  anda: m(['walk-relaxed'], { pace: 1.21, stride: 1.3 }), trota: m(['rifle-run'], { pace: 2.9, upright: 0.25 }), corre: m(['jog'], { pace: 4.85, upright: 0.35 }), dispara: m(['sprint'], { pace: 5.6, upright: 0.2 }),
  corre_baixo: m(['run-anime'], { pace: 5.03, upright: 0.15 }), recua: m(['walk-backwards'], { pace: 1.05, stride: 1.3 }), lado_l: m(['strafe-left'], { pace: 0.8 }), lado_r: m(['strafe-right'], { pace: 0.8 }),
  anda_pesado: m(['walk-large'], { pace: 1.1, stride: 1.4 }), arrasta: m(['zombie-walk'], { pace: 1.16, stride: 1.2 }), avanca_torto: m(['zombie-run'], { pace: 5.16, upright: 0.2 }),
  // Esquiva e reações
  rola: m(['roll', 0.1, 1.45]), salta_tras: m(['dodge-back']), desvia_l: m(['dodge-left']), desvia_r: m(['dodge-right']),
  apanha: m(['idle-shield-break', 0, 0.62]), cambaleia: m(['idle-shield-break']), ajoelhado: m(['tired-hunched']), ajoelha: m(['kneel', 0.35, 2.3]), senta: m(['sit-ground-idle']),
  tomba: m(['death-b']), tomba_girando: m(['death-c']), tomba_costas: m(['death-d']), levanta: m(['laytoidle']), brota: m(['zombie-rise']),
  bebe: m(['consume']), usa: m(['interact', 0.2, 2.1]),
  // Espada: três golpes emendados, cada um começa onde o anterior acaba
  espada1: m([['sword-regular-a'], ['sword-regular-a-rec', 0.03]], { hit: [0.17, 0.31] }),
  espada2: m([['sword-regular-b', 0, 0.44], ['sword-regular-b-rec', 0, 0.88]], { hit: [0.17, 0.31] }),
  espada3: m(['sword-regular-c', 0.03, 1.55], { hit: [0.53, 0.7] }),
  espada_pesada: m(['sword-attack', 0, 1.2], { hit: [0.42, 0.63] }),
  espada_rasante: m(['sword-dash-rm', 0, 1.45], { hit: [0.22, 0.4] }),
  // Uma mão
  uma1: m(['one-hand-slash-combo', 0, 0.85], { hit: [0.29, 0.53] }), uma2: m(['one-hand-slash-combo', 0.62, 1.7], { hit: [0.24, 0.5] }),
  salto: m(['jump-attack', 0.25, 2.2], { hit: [0.76, 1.02], hold: 0.28 }),
  // Duas mãos
  duas1: m(['two-handed-horizontal-swing', 0, 1.5], { hit: [0.38, 0.66], two: true }), duas2: m(['two-handed-overhead-slam', 0, 1.65], { hit: [0.53, 0.78], two: true }),
  picareta: m(['mining', 0.1, 1.02], { hit: [0.33, 0.5], two: true }), estocada: m(['spear-thrust'], { hit: [0.36, 0.56], two: true }),
  arremessa: m(['spear-throw'], { hit: [0.5, 0.66] }), corrente: m(['overhandthrow'], { hit: [0.26, 0.42] }),
  // Adagas
  dupla1: m(['dual-wield-combo', 0, 0.68], { hit: [0.2, 0.45] }), dupla2: m(['dual-wield-combo', 0.4, 1.05], { hit: [0.13, 0.28] }), dupla3: m(['dual-wield-combo', 0.88, 2.0], { hit: [0.2, 0.42] }), cruz: m(['dual-wield-cross-slash'], { hit: [0.34, 0.52] }),
  faca: m(['knife-throw'], { hit: [0.23, 0.36] }),
  // Escudo, magia e corpo
  escudada: m(['fighting-left-jab'], { hit: [0.27, 0.42] }), investe: m(['shield-dash-rm', 0.05, 1.0], { hit: [0.12, 0.5] }),
  conjura: m([['spell-simple-enter'], ['spell-simple-shoot', 0.03], ['spell-simple-exit', 0.03]], { hit: [0.6, 0.72] }), ergue: m(['power-burst', 0.3, 3.0], { hit: [1.28, 1.58] }), brada: m(['angry'], { hit: [0.25, 0.55] }),
  atira: m(['rifle-fire'], { hit: [0.06, 0.2] }),
  garra: m(['zombie-scratch'], { hit: [0.49, 0.7] }), ruge: m(['zombie-yell', 0.2, 2.6]),
} satisfies Record<string, Move>;
export type MoveName = keyof typeof MOVES;
export const moveOf = (n: MoveName): Move => MOVES[n];

/** Os pedidos genéricos do jogo, que ainda usam os nomes da KayKit por causa do visual antigo. */
export const COMMON: Record<string, MoveName> = {
  Idle: 'repouso', '2H_Melee_Idle': 'repouso', '2H_Ranged_Aiming': 'mira', Blocking: 'espada_erguida',
  Walking_A: 'anda', Walking_D_Skeletons: 'arrasta', Walking_Backwards: 'recua', Running_A: 'corre', Running_B: 'dispara', Running_Strafe_Left: 'lado_l', Running_Strafe_Right: 'lado_r',
  Dodge_Forward: 'rola', Dodge_Backward: 'salta_tras', Dodge_Left: 'desvia_l', Dodge_Right: 'desvia_r',
  Hit_A: 'apanha', Hit_B: 'cambaleia', Lie_Down: 'ajoelhado', Death_A: 'tomba', Death_B: 'tomba_costas', Death_C_Skeletons: 'tomba_girando', Skeletons_Awaken_Floor: 'levanta',
  Use_Item: 'bebe', Interact: 'usa', Sit_Floor_Down: 'ajoelha', Sit_Floor_Idle: 'senta', Sit_Floor_StandUp: 'ajoelha', Lie_Idle: 'tomba', Lie_StandUp: 'levanta', Taunt: 'brada', Cheer: 'brada',
  '1H_Melee_Attack_Slice_Diagonal': 'uma1', '1H_Melee_Attack_Slice_Horizontal': 'uma2', '1H_Melee_Attack_Chop': 'espada_pesada', '1H_Melee_Attack_Stab': 'espada_rasante',
  '2H_Melee_Attack_Slice': 'duas1', '2H_Melee_Attack_Chop': 'duas2', '2H_Melee_Attack_Spin': 'espada3', '2H_Melee_Attack_Stab': 'estocada',
  Dualwield_Melee_Attack_Slice: 'dupla1', Dualwield_Melee_Attack_Chop: 'dupla2', Dualwield_Melee_Attack_Stab: 'cruz',
  Spellcast_Shoot: 'conjura', Spellcast_Raise: 'ergue', Spellcast_Long: 'duas2', '2H_Ranged_Shoot': 'atira', Throw: 'faca', Block_Attack: 'escudada', Unarmed_Melee_Attack_Punch_A: 'garra',
};

/** A coreografia: o gesto de cada golpe, por quem luta. A chave do golpe é o `id` dele na simulação. */
export const CHOREO: Record<string, Record<string, MoveName>> = {
  espada: { leve1: 'espada1', leve2: 'espada2', leve3: 'espada3', pesado: 'espada_pesada', critico: 'espada_rasante' },
  machado: { leve1: 'uma1', leve2: 'uma2', leve3: 'espada_pesada', pesado: 'salto', critico: 'salto' },
  adagas: { leve1: 'dupla1', leve2: 'dupla2', leve3: 'dupla3', pesado: 'cruz', critico: 'cruz' },
  cajado: { leve1: 'uma1', leve2: 'uma2', leve3: 'estocada', pesado: 'duas2', critico: 'duas2' },
  foice: { leve1: 'duas1', leve2: 'picareta', leve3: 'espada3', pesado: 'duas2', critico: 'duas2' },
  espadao: { leve1: 'duas1', leve2: 'duas2', leve3: 'espada3', pesado: 'picareta', critico: 'picareta' },
  // Espada na mão de quem conjura: golpes de uma mão, giros e avanço, sem o peso do Espadachim.
  lamina: { leve1: 'uma1', leve2: 'uma2', leve3: 'espada3', pesado: 'espada_rasante', critico: 'cruz' },
  colono: { agarrao: 'garra', queda: 'salto' },
  besteiro: { virote: 'atira' },
  esquecido: { corte: 'uma1', contracorte: 'uma2', empurrao: 'escudada' },
  cravo: { machadada: 'duas2', vai: 'duas1', volta: 'espada3', racha: 'salto', corrente: 'corrente' },
  ossario: { corte1: 'espada1', corte2: 'espada2', corte3: 'espada_pesada', bote: 'espada_rasante' },
  lanceiro: { estocada: 'estocada', varrida: 'duas1' },
  acolita: { tresossos: 'conjura', bencao: 'ergue', empurra: 'uma2' },
  portaosso: { marretada: 'picareta', ida: 'duas1', esmaga: 'duas2', investida: 'investe' },
  catraca: { conta: 'conjura', roda: 'arremessa', cajado1: 'duas1', cajado2: 'uma2', pressa1: 'uma1', pressa2: 'uma2', pressa3: 'salto', total: 'ergue', chamar: 'ergue' },
};
/** Técnicas e Dons têm gesto próprio, seja qual for a arma. */
export const SKILL_MOVES: Record<string, MoveName> = {
  corte_crescente: 'espada2', passo_relampago: 'espada_rasante', mil_luas: 'espada3', corte_nao_houve: 'espada_rasante', espada_desperta: 'ergue',
  lanca_arcana: 'estocada', pulso_repulsor: 'ergue', meteoro_menor: 'duas2', jardim_gelo: 'ergue', sol_morto: 'ergue', trono_branco: 'ergue',
  leque_laminas: 'faca', replica: 'cruz', noite_inteira: 'cruz', nevoa_verde: 'faca', colheita_amarga: 'cruz',
  investida_escudo: 'investe', terra_firme: 'salto', sentenca: 'salto', brado: 'brada', montanha: 'brada', luz_roubada: 'ergue',
  fio_mana: 'espada1', armadura_runas: 'ergue', chuva_espadas: 'ergue', puxao: 'arremessa', costura: 'faca', ultima_volta: 'espada3', divida: 'ergue',
  dom_faisca: 'faca', dom_lobo: 'ergue', dom_relogio: 'bebe', dom_punho: 'espada_pesada', dom_copista: 'duas2', dom_gravidade: 'ergue',
};

/** Quem tem jeito próprio de ficar parado, andar ou trabalhar. */
export const MANNER: Record<string, Record<string, MoveName>> = {
  colono: { Idle: 'torto', anda: 'arrasta', trota: 'avanca_torto', Taunt: 'ruge', Death_C_Skeletons: 'tomba' },
  ossario: { trota: 'avanca_torto' },
  esquecido: { Blocking: 'escudo_erguido' },
  cravo: { anda: 'anda_pesado' }, portaosso: { anda: 'anda_pesado' },
  tome: { Idle: 'bracos_cruzados' }, zita: { Idle: 'conversa' }, bento: { Interact: 'martela', Idle: 'solto' },
  adagas: { corre: 'corre_baixo', Idle: 'solto' }, lamina: { corre: 'corre_baixo' },
};
