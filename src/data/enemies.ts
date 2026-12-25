import type { Attack, EnemyDef } from './types';

const melee = (id: string, windup: number, active: number, recovery: number, range: number, angle: number, extra: Partial<Attack> = {}): Attack => ({
  id, clip: '1H_Melee_Attack_Slice_Diagonal', windup, active, recovery, motion: 1, posture: 0, kind: 'light',
  shape: { type: 'arc', range, angle }, ...extra,
});

const list: EnemyDef[] = [
  {
    id: 'colono', name: 'Colono do Poço', hp: 110, def: 5, posture: 30, light: 90, heavy: 130, speed: 2.6, threads: 35,
    radius: 0.4, scale: 1, idle: 'Idle', walk: 'Walking_D_Skeletons', death: 'Death_C_Skeletons',
    moves: [
      { id: 'agarrao', name: 'Agarrão torto', min: 0, max: 1.7, weight: 3, steps: [melee('agarrao', 650, 150, 900, 1.8, 90, { clip: 'Unarmed_Melee_Attack_Punch_A', lunge: 0.5 })] },
      { id: 'queda', name: 'Queda de corpo', min: 1.4, max: 2.8, weight: 1.4, steps: [melee('queda', 900, 250, 1300, 1.6, 100, { clip: '2H_Melee_Attack_Chop', kind: 'heavy', lunge: 1.4 })] },
    ],
  },
  {
    id: 'besteiro', name: 'Besteiro de Vigia', hp: 80, def: 5, posture: 20, light: 85, heavy: 85, speed: 2.8, threads: 45,
    radius: 0.4, scale: 1, keepAway: 4, idle: '2H_Ranged_Aiming', walk: 'Walking_A', death: 'Death_A',
    moves: [
      { id: 'virote', name: 'Virote', min: 2, max: 15, weight: 1, ranged: true, steps: [melee('virote', 900, 60, 1400, 15, 0, { clip: '2H_Ranged_Shoot', shape: { type: 'projectile', look: 'bolt', speed: 16, radius: 0.2, range: 18 } })] },
    ],
  },
  {
    id: 'guarda', name: 'Guarda Esquecido', hp: 190, def: 15, posture: 55, light: 105, heavy: 145, speed: 2.4, threads: 80,
    radius: 0.45, scale: 1.05, guard: true, idle: 'Blocking', walk: 'Walking_A', death: 'Death_B',
    moves: [
      { id: 'contracorte', name: 'Corte e contracorte', min: 0, max: 2.2, weight: 3, steps: [
        melee('corte', 550, 130, 120, 2.3, 110, { lunge: 0.4 }),
        melee('contracorte', 450, 130, 850, 2.3, 110, { clip: '1H_Melee_Attack_Slice_Horizontal', lunge: 0.4 }),
      ] },
      { id: 'empurrao', name: 'Empurrão de escudo', min: 0, max: 1.8, weight: 1.2, steps: [melee('empurrao', 750, 150, 900, 1.8, 100, { clip: 'Block_Attack', kind: 'heavy', lunge: 0.6, effects: [{ type: 'knockback', distance: 2 }] })] },
    ],
  },
  {
    id: 'cravo', name: 'Cravo', title: 'o Carcereiro que Não Subiu', boss: true, hp: 2200, def: 10, posture: 120, light: 150, heavy: 245, speed: 2.7, threads: 900,
    radius: 0.75, scale: 1.45, idle: '2H_Melee_Idle', walk: 'Walking_A', death: 'Death_B',
    moves: [
      { id: 'machadada', name: 'Machadada', min: 0, max: 2.9, weight: 3, steps: [melee('machadada', 700, 150, 900, 3.1, 110, { clip: '2H_Melee_Attack_Chop', lunge: 0.7 })] },
      { id: 'vaievolta', name: 'Vai e volta', min: 0, max: 3, weight: 2.6, steps: [
        melee('vai', 650, 160, 100, 3.1, 150, { clip: '2H_Melee_Attack_Slice', lunge: 0.6 }),
        melee('volta', 550, 160, 1000, 3.1, 150, { clip: '1H_Melee_Attack_Slice_Horizontal', lunge: 0.6 }),
      ], phase2: [melee('racha', 1100, 160, 1400, 0, 0, { clip: '2H_Melee_Attack_Chop', kind: 'heavy', shape: { type: 'line', length: 5.4, width: 2 } })] },
      { id: 'racha', name: 'Racha-chão', min: 1.5, max: 5, weight: 2, steps: [melee('racha', 1100, 160, 1400, 0, 0, { clip: '2H_Melee_Attack_Chop', kind: 'heavy', shape: { type: 'line', length: 5.4, width: 2 } })] },
      { id: 'corrente', name: 'Corrente', min: 3, max: 6.5, weight: 2.4, steps: [melee('corrente', 1000, 180, 1300, 0, 0, { clip: 'Throw', kind: 'unblockable', shape: { type: 'line', length: 6, width: 1.3 } })] },
    ],
  },
  {
    id: 'boneco', name: 'Boneco de treino', hp: 99999, def: 0, posture: 60, light: 0, heavy: 0, speed: 0, threads: 0,
    radius: 0.45, scale: 1, idle: 'Idle', walk: 'Idle', death: 'Idle', moves: [],
  },
];
export const ENEMIES: Record<string, EnemyDef> = Object.fromEntries(list.map((e) => [e.id, e]));

/** Fase 2 de Cravo: metade da vida, pausa de 1,5 s, 20% mais rápido ao andar. */
export const BOSS_PHASE = { at: 0.5, pause: 1500, speed: 1.2 };
export const CHAIN_STUCK_MS = 2500;
