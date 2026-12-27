// O que fica em cada sala. `at` é a fração do espaço da sala, de 0 a 1 em x e z.
export type Grant =
  | { type: 'ticket'; n: number } | { type: 'consumable'; id: string; n: number } | { type: 'weapon'; id: string }
  | { type: 'armor'; id: string } | { type: 'ring'; id: string } | { type: 'key'; id: string } | { type: 'memory'; id: string } | { type: 'flask' };
export interface Loot { id: string; room: string; at: [number, number]; chest?: boolean; yaw?: number; gives: Grant[] }

export const LOOT: Record<string, Loot[]> = {
  poco: [
    { id: 'p1_facas', room: 'P1', at: [0.75, 0.25], gives: [{ type: 'consumable', id: 'faca', n: 2 }] },
    { id: 'p3_limalha', room: 'P3', at: [0.85, 0.15], gives: [{ type: 'consumable', id: 'limalha_fosca', n: 1 }] },
    { id: 'p5_carretel', room: 'P5', at: [0.2, 0.92], gives: [{ type: 'ring', id: 'car_vermelho' }] },
    { id: 'p7_bau', room: 'P7', at: [0.5, 0.08], chest: true, gives: [{ type: 'ticket', n: 1 }] },
    { id: 'p7_limalha', room: 'P7', at: [0.88, 0.5], gives: [{ type: 'consumable', id: 'limalha_fosca', n: 1 }] },
    { id: 'p8_limalha', room: 'P8', at: [0.88, 0.2], gives: [{ type: 'consumable', id: 'limalha_fosca', n: 1 }] },
    { id: 'p8_couro', room: 'P8', at: [0.5, 0.2], gives: [{ type: 'armor', id: 'arm_guarda' }] },
    { id: 'p9_gota', room: 'P9', at: [0.5, 0.3], gives: [{ type: 'flask' }] },
    { id: 'p9_memoria', room: 'P9', at: [0.14, 0.7], gives: [{ type: 'memory', id: 'chave_fenda' }] },
    { id: 'p13_bau', room: 'P13', at: [0.5, 0.82], chest: true, yaw: 180, gives: [{ type: 'ticket', n: 1 }, { type: 'weapon', id: 'edo_sino' }] },
    { id: 'p13_limalha', room: 'P13', at: [0.15, 0.5], gives: [{ type: 'consumable', id: 'limalha_fosca', n: 1 }] },
    { id: 'p13_memoria', room: 'P13', at: [0.86, 0.6], gives: [{ type: 'memory', id: 'cracha' }] },
  ],
  patamar: [],
  ossuario: [
    { id: 'o2_limalha', room: 'O2', at: [0.86, 0.86], gives: [{ type: 'consumable', id: 'limalha_fosca', n: 1 }] },
    { id: 'o3_ferro', room: 'O3', at: [0.12, 0.12], gives: [{ type: 'ring', id: 'car_ferro' }] },
    { id: 'o5_gota', room: 'O5', at: [0.9, 0.12], gives: [{ type: 'flask' }] },
    { id: 'o6_chave', room: 'O6', at: [0.86, 0.9], gives: [{ type: 'key', id: 'chave_arquivo' }] },
    { id: 'o7_bau', room: 'O7', at: [0.92, 0.86], chest: true, yaw: -90, gives: [{ type: 'ticket', n: 1 }] },
    { id: 'o7_manto', room: 'O7', at: [0.5, 0.08], gives: [{ type: 'armor', id: 'arm_cinzas' }] },
    { id: 'o8_limalha', room: 'O8', at: [0.5, 0.2], gives: [{ type: 'consumable', id: 'limalha_fosca', n: 1 }] },
    { id: 'o13_gume', room: 'O13', at: [0.84, 0.5], gives: [{ type: 'ring', id: 'car_gume' }] },
    { id: 'o13_agulhas', room: 'O13', at: [0.3, 0.9], gives: [{ type: 'weapon', id: 'ada_agulhas' }] },
    { id: 'o13_limalha', room: 'O13', at: [0.5, 0.12], gives: [{ type: 'consumable', id: 'limalha_fosca', n: 2 }] },
    { id: 'o13_memoria', room: 'O13', at: [0.84, 0.86], gives: [{ type: 'memory', id: 'bilhete' }] },
    { id: 'o14_bau', room: 'O14', at: [0.5, 0.85], chest: true, yaw: 180, gives: [{ type: 'ticket', n: 1 }, { type: 'flask' }] },
    { id: 'o14_rosario', room: 'O14', at: [0.86, 0.32], gives: [{ type: 'weapon', id: 'caj_rosario' }] },
    { id: 'o14_memoria', room: 'O14', at: [0.12, 0.8], gives: [{ type: 'memory', id: 'fone' }] },
  ],
};
/** Porta trancada e a chave que serve nela. */
export const KEY_DOORS: Record<string, string> = { 'ossuario:O2-O14': 'chave_arquivo' };
/** Placas de espinhos: lugar na sala, meio lado em metros e atraso no ciclo de 2 s. */
export const TRAPS: Record<string, { room: string; at: [number, number]; half: number; offset: number }[]> = {
  ossuario: [{ room: 'O6', at: [0.28, 0.24], half: 1.5, offset: 0 }, { room: 'O6', at: [0.72, 0.5], half: 1.5, offset: 700 }, { room: 'O6', at: [0.28, 0.76], half: 1.5, offset: 1400 }],
};
export const BOSS_LOOT: Record<string, Grant[]> = {
  'porta-osso': [{ type: 'key', id: 'fuso_rachado' }, { type: 'weapon', id: 'foi_osso' }, { type: 'armor', id: 'arm_costelas' }, { type: 'ticket', n: 1 }],
  catraca: [{ type: 'ticket', n: 3 }, { type: 'key', id: 'contrapeso' }],
  cravo: [{ type: 'ticket', n: 3 }, { type: 'key', id: 'polia' }, { type: 'weapon', id: 'mac_carcereiro' }],
};

export interface SpawnPoint { at: [number, number]; yaw: number; pose?: 'asleep'; /** Distância em que acorda. */ wake?: number }
/** Na mesma ordem de `enemies` na planta. yaw em graus: 0 olha para +z, 90 para +x. */
export const SPAWNS: Record<string, SpawnPoint[]> = {
  P3: [{ at: [0.62, 0.45], yaw: 90 }],
  P5: [{ at: [0.6, 0.3], yaw: 0 }, { at: [0.35, 0.62], yaw: 180 }, { at: [0.8, 0.9], yaw: 180 }],
  P7: [{ at: [0.72, 0.16], yaw: 0 }, { at: [0.6, 0.55], yaw: -90 }, { at: [0.75, 0.95], yaw: 180 }],
  P8: [{ at: [0.5, 0.9], yaw: 90 }, { at: [0.97, 0.48], yaw: 90 }],
  P9: [{ at: [0.62, 0.4], yaw: 90, pose: 'asleep' }, { at: [0.3, 0.6], yaw: 90, pose: 'asleep' }],
  P12: [{ at: [0.5, 0.62], yaw: 180 }],
  P13: [{ at: [0.9, 0.9], yaw: 90 }],
  H5: [{ at: [0.66, 0.72], yaw: 180 }],
  O2: [{ at: [0.5, 0.5], yaw: -90 }, { at: [0.74, 0.22], yaw: -90, pose: 'asleep', wake: 5.5 }, { at: [0.74, 0.78], yaw: -90, pose: 'asleep', wake: 5.5 }],
  O3: [{ at: [0.5, 0.75], yaw: 0 }, { at: [0.55, 0.32], yaw: -90 }, { at: [0.86, 0.62], yaw: 180 }],
  O5: [{ at: [0.42, 0.2], yaw: -90 }, { at: [0.45, 0.72], yaw: -90 }, { at: [0.9, 0.6], yaw: -90 }, { at: [0.78, 0.35], yaw: -90 }],
  O6: [{ at: [0.75, 0.32], yaw: 0 }, { at: [0.85, 0.72], yaw: 180 }],
  O7: [{ at: [0.85, 0.5], yaw: 180 }, { at: [0.35, 0.5], yaw: 45 }, { at: [0.12, 0.7], yaw: 90 }, { at: [0.6, 0.85], yaw: 180 }],
  O9: [{ at: [0.4, 0.5], yaw: 90 }],
  O11: [{ at: [0.35, 0.5], yaw: 90 }],
  O13: [{ at: [0.6, 0.3], yaw: -90 }, { at: [0.85, 0.7], yaw: -90 }],
  O14: [{ at: [0.25, 0.62], yaw: 180, pose: 'asleep', wake: 4 }, { at: [0.75, 0.62], yaw: 180, pose: 'asleep', wake: 4 }],
};

export type PointKind = 'roca' | 'npc' | 'wheel' | 'elevator' | 'lever';
export interface Point { id: string; kind: PointKind; room: string; at: [number, number]; yaw?: number; label: string; afterBoss?: string }
export const POINTS: Record<string, Point[]> = {
  poco: [
    { id: 'poco:P4', kind: 'roca', room: 'P4', at: [0.75, 0.5], yaw: -90, label: 'Roca das Grades' },
    { id: 'poco:P12', kind: 'roca', room: 'P12', at: [0.5, 0.5], label: 'Roca do Carcereiro', afterBoss: 'cravo' },
    { id: 'elev_p12', kind: 'elevator', room: 'P12', at: [0.5, 0.9], yaw: 180, label: 'Elevador', afterBoss: 'cravo' },
  ],
  ossuario: [
    { id: 'ossuario:O1', kind: 'roca', room: 'O1', at: [0.5, 0.5], label: 'Roca do Balcão' },
    { id: 'elev_o1', kind: 'elevator', room: 'O1', at: [0.12, 0.5], yaw: 90, label: 'Elevador' },
    { id: 'ossuario:O11', kind: 'roca', room: 'O11', at: [0.5, 0.5], label: 'Roca da Última Conta', afterBoss: 'catraca' },
  ],
  patamar: [
    { id: 'patamar:H1', kind: 'roca', room: 'H1', at: [0.5, 0.5], label: 'Roca do Patamar' },
    { id: 'npc_bento', kind: 'npc', room: 'H2', at: [0.6, 0.45], yaw: -90, label: 'Bento' },
    { id: 'npc_zita', kind: 'npc', room: 'H3', at: [0.62, 0.8], yaw: 120, label: 'Nona Zita' },
    { id: 'roda', kind: 'wheel', room: 'H3', at: [0.28, 0.5], yaw: 90, label: 'Roda da Nona Zita' },
    { id: 'elev_h4', kind: 'elevator', room: 'H4', at: [0.5, 0.4], label: 'Elevador Velho' },
    { id: 'npc_tome', kind: 'npc', room: 'H5', at: [0.34, 0.72], yaw: 150, label: 'Tomé' },
  ],
};

export interface PropRule { piece: string; r: number; h: number; breakable?: boolean }
const P = {
  barrel: { piece: 'barrel_large', r: 0.85, h: 2, breakable: true }, small: { piece: 'barrel_small', r: 0.5, h: 1, breakable: true },
  stack: { piece: 'barrel_small_stack', r: 0.8, h: 1.8 }, box: { piece: 'box_large', r: 0.8, h: 1.5, breakable: true }, sbox: { piece: 'box_small', r: 0.5, h: 1, breakable: true },
  boxes: { piece: 'box_stacked', r: 1.6, h: 3.3 }, crates: { piece: 'crates_stacked', r: 1.1, h: 2.1 }, keg: { piece: 'keg', r: 1, h: 2.1 },
  rubble: { piece: 'rubble_half', r: 1.4, h: 1.4 }, bed: { piece: 'bed_floor', r: 0.8, h: 0.6 }, trunk: { piece: 'trunk_large_A', r: 0.7, h: 1 },
  table: { piece: 'table_medium', r: 1, h: 1 }, stool: { piece: 'stool', r: 0.4, h: 0.5, breakable: true }, broken: { piece: 'table_long_broken', r: 1.3, h: 1 },
  candles: { piece: 'candle_triple', r: 0.3, h: 0.9 }, coins: { piece: 'coin_stack_small', r: 0.4, h: 0.5 },
} satisfies Record<string, PropRule>;
/** Adereços sorteados com semente fixa e encostados nas paredes. */
export const SCATTER: Record<string, PropRule[]> = {
  P1: [P.barrel, P.sbox, P.small, P.stool], P2: [],
  P3: [P.sbox, P.stool], P4: [P.trunk, P.candles, P.sbox], P5: [P.sbox],
  P7: [P.box, P.sbox], P8: [P.barrel], P10: [P.crates, P.barrel, P.keg], P11: [], P13: [P.bed, P.candles, P.stool],
  P12: [P.rubble, P.rubble, P.barrel, P.small], H1: [P.crates, P.barrel, P.trunk, P.candles, P.keg, P.boxes], H2: [P.keg, P.box, P.trunk], H3: [P.candles, P.candles, P.coins], H5: [],
  O1: [P.candles], O2: [P.candles, P.trunk, P.rubble, P.candles], O3: [P.candles, P.trunk, P.box, P.rubble], O5: [P.candles, P.rubble], O6: [], O7: [P.candles, P.candles, P.rubble], O9: [P.candles, P.candles, P.rubble], O10: [P.trunk, P.candles],
  O11: [P.candles, P.candles, P.candles, P.candles, P.candles, P.candles], O12: [], O13: [P.trunk], O14: [P.candles],
};
/** Adereços com lugar certo: ensino, cobertura, pilares da arena e a cena que conta para que servia cada sala. `after` só aparece depois do chefe. */
export const FIXED: Record<string, (PropRule & { at: [number, number]; after?: string })[]> = {
  // O monte de coisas jogadas fora, à vista de quem acorda.
  P1: [{ ...P.boxes, at: [0.09, 0.14] }, { ...P.broken, at: [0.32, 0.2] }, { ...P.bed, at: [0.47, 0.12] }],
  P2: [{ ...P.small, at: [0.55, 0.3] }],
  // Triagem: os baús do que tiraram de quem caiu.
  P3: [{ ...P.trunk, at: [0.46, 0.04] }, { ...P.trunk, at: [0.58, 0.04] }, { ...P.trunk, at: [0.7, 0.04] }],
  // Galeria dos Grilhões: onde os presos dormiam.
  P5: [{ piece: 'pillar', r: 0.8, h: 4, at: [0.5, 0.45] }, { ...P.bed, at: [0.04, 0.5] }, { ...P.bed, at: [0.04, 0.68] }, { ...P.bed, at: [0.2, 0.05] }],
  P7: [{ piece: 'pillar', r: 0.8, h: 4, at: [0.35, 0.3] }, { piece: 'pillar', r: 0.8, h: 4, at: [0.42, 0.72] }],
  // A mesa da guarda, com um banco afastado.
  P8: [{ ...P.table, at: [0.94, 0.9] }, { ...P.stool, at: [0.79, 0.93] }, { ...P.stool, at: [0.95, 0.66] }],
  P12: ([[0.25, 0.28], [0.75, 0.28], [0.25, 0.72], [0.75, 0.72]] as [number, number][]).map((at) => ({ piece: 'pillar_decorated', r: 0.9, h: 4, at })),
  // O balcão da entrada: um móvel só, com três apoios de colisão. Em frente, os bancos da espera.
  O1: [{ piece: 'balcao', r: 0.6, h: 2.5, at: [0.5, 0.02] }, { piece: 'balcao_lado', r: 0.55, h: 2.5, at: [0.4, 0.02] }, { piece: 'balcao_lado', r: 0.55, h: 2.5, at: [0.6, 0.02] }, { ...P.stool, at: [0.3, 0.97] }, { ...P.stool, at: [0.42, 0.97] }, { ...P.stool, at: [0.54, 0.97] }],
  // Capela: o altar na parede do fundo.
  O5: [{ piece: 'pillar', r: 0.8, h: 4, at: [0.28, 0.42] }, { piece: 'pillar', r: 0.8, h: 4, at: [0.6, 0.62] }, { ...P.table, at: [0.5, 0.04] }, { ...P.candles, at: [0.42, 0.01] }, { ...P.candles, at: [0.58, 0.01] }],
  // Sala da Contagem: as mesas de quem conta.
  O7: [{ piece: 'pillar', r: 0.8, h: 4, at: [0.5, 0.42] }, { ...P.table, at: [0.16, 0.96] }, { ...P.table, at: [0.3, 0.96] }, { ...P.stool, at: [0.23, 0.86] }],
  // A carga que o Porta-Osso trouxe do Poço.
  O9: [{ ...P.box, at: [0.95, 0.1] }, { ...P.box, at: [0.95, 0.24] }],
  // O esconderijo de quem escreveu o bilhete.
  O13: [{ ...P.bed, at: [0.61, 0.82] }, { ...P.candles, at: [0.47, 0.98] }],
  // Arquivo: mesa de consulta.
  O14: [{ ...P.table, at: [0.95, 0.1] }, { ...P.stool, at: [0.8, 0.1] }, { ...P.trunk, at: [0.03, 0.08] }],
  // Um banco para cada morador. O quarto é o seu.
  H1: [{ ...P.table, at: [0.12, 0.88] }, { ...P.stool, at: [0.19, 0.88] }, { ...P.stool, at: [0.12, 0.8] }, { ...P.stool, at: [0.05, 0.88] }, { ...P.stool, at: [0.12, 0.96], after: 'cravo' }],
  // Zita estranha o silêncio e acende velas.
  H3: [{ ...P.candles, at: [0.95, 0.95], after: 'catraca' }, { ...P.candles, at: [0.86, 0.97], after: 'catraca' }],
  // As ferramentas do Bento foram para o elevador.
  H4: [{ ...P.trunk, at: [0.96, 0.95], after: 'cravo' }, { ...P.small, at: [0.02, 0.97], after: 'catraca' }],
  H5: [{ ...P.table, at: [0.06, 0.55] }, { ...P.coins, at: [0.17, 0.97] }, { ...P.crates, at: [0.06, 0.1], after: 'cravo' }],
};
