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
};
export const BOSS_LOOT: Record<string, Grant[]> = {
  cravo: [{ type: 'ticket', n: 3 }, { type: 'key', id: 'polia' }, { type: 'weapon', id: 'mac_carcereiro' }],
};

export interface SpawnPoint { at: [number, number]; yaw: number; pose?: 'asleep' }
/** Na mesma ordem de `enemies` na planta. yaw em graus: 0 olha para +z, 90 para +x. */
export const SPAWNS: Record<string, SpawnPoint[]> = {
  P3: [{ at: [0.62, 0.45], yaw: 90 }],
  P5: [{ at: [0.6, 0.3], yaw: 0 }, { at: [0.35, 0.62], yaw: 180 }, { at: [0.62, 0.86], yaw: 180 }],
  P7: [{ at: [0.72, 0.16], yaw: 0 }, { at: [0.6, 0.55], yaw: -90 }, { at: [0.75, 0.86], yaw: 180 }],
  P8: [{ at: [0.5, 0.62], yaw: 180 }, { at: [0.8, 0.5], yaw: 180 }],
  P9: [{ at: [0.62, 0.4], yaw: 90, pose: 'asleep' }, { at: [0.3, 0.6], yaw: 90, pose: 'asleep' }],
  P12: [{ at: [0.5, 0.62], yaw: 180 }],
  P13: [{ at: [0.6, 0.62], yaw: 180 }],
  H5: [{ at: [0.8, 0.5], yaw: -90 }],
};

export type PointKind = 'roca' | 'npc' | 'wheel' | 'elevator' | 'lever';
export interface Point { id: string; kind: PointKind; room: string; at: [number, number]; yaw?: number; label: string; afterBoss?: string }
export const POINTS: Record<string, Point[]> = {
  poco: [
    { id: 'poco:P4', kind: 'roca', room: 'P4', at: [0.75, 0.5], yaw: -90, label: 'Roca das Grades' },
    { id: 'poco:P12', kind: 'roca', room: 'P12', at: [0.5, 0.5], label: 'Roca do Carcereiro', afterBoss: 'cravo' },
    { id: 'elev_p12', kind: 'elevator', room: 'P12', at: [0.5, 0.9], yaw: 180, label: 'Elevador', afterBoss: 'cravo' },
  ],
  patamar: [
    { id: 'patamar:H1', kind: 'roca', room: 'H1', at: [0.5, 0.5], label: 'Roca do Patamar' },
    { id: 'npc_bento', kind: 'npc', room: 'H2', at: [0.6, 0.45], yaw: -90, label: 'Bento' },
    { id: 'npc_zita', kind: 'npc', room: 'H3', at: [0.62, 0.8], yaw: 120, label: 'Nona Zita' },
    { id: 'roda', kind: 'wheel', room: 'H3', at: [0.28, 0.5], yaw: 90, label: 'A Roda quebrada' },
    { id: 'elev_h4', kind: 'elevator', room: 'H4', at: [0.5, 0.4], label: 'Elevador Velho' },
    { id: 'npc_tome', kind: 'npc', room: 'H5', at: [0.25, 0.6], yaw: 150, label: 'Tomé' },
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
  P1: [P.rubble, P.boxes, P.broken, P.barrel, P.sbox, P.small, P.bed, P.stool], P2: [],
  P3: [P.barrel, P.small, P.crates, P.box, P.stool], P4: [P.trunk, P.candles, P.sbox], P5: [P.barrel, P.stack, P.crates, P.small, P.sbox, P.keg],
  P7: [P.box, P.barrel, P.sbox, P.stack], P8: [P.table, P.stool, P.barrel, P.trunk], P10: [P.crates, P.barrel, P.keg], P11: [P.candles, P.candles], P13: [P.bed, P.candles, P.stool],
  P12: [P.rubble, P.rubble, P.barrel, P.small], H1: [P.crates, P.barrel, P.table, P.stool, P.trunk, P.candles, P.keg, P.boxes], H2: [P.keg, P.box, P.trunk], H3: [P.candles, P.candles, P.coins], H5: [P.table, P.crates, P.barrel, P.coins],
};
/** Adereços com lugar certo: ensino, cobertura e pilares da arena. */
export const FIXED: Record<string, (PropRule & { at: [number, number] })[]> = {
  P2: [{ ...P.small, at: [0.55, 0.3] }],
  P5: [{ piece: 'pillar', r: 0.8, h: 4, at: [0.5, 0.45] }],
  P7: [{ piece: 'pillar', r: 0.8, h: 4, at: [0.35, 0.3] }, { piece: 'pillar', r: 0.8, h: 4, at: [0.42, 0.72] }],
  P12: ([[0.25, 0.28], [0.75, 0.28], [0.25, 0.72], [0.75, 0.72]] as [number, number][]).map((at) => ({ piece: 'pillar_decorated', r: 0.9, h: 4, at })),
};
