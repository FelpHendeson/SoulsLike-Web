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
    radius: 0.75, scale: 1.45, idle: '2H_Melee_Idle', walk: 'Walking_A', death: 'Death_B', phases: [{ at: 0.5, pause: 1500, speed: 1.2 }],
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
  // --- Ossuário (spec 07) ---
  {
    id: 'ossario', name: 'Ossário', hp: 150, def: 15, posture: 35, light: 130, heavy: 175, speed: 3, threads: 90,
    radius: 0.4, scale: 1, idle: 'Idle_Combat', walk: 'Walking_D_Skeletons', death: 'Death_C_Skeletons', revive: { hp: 0.4, ms: 4000 },
    moves: [
      { id: 'trescortes', name: 'Três cortes', min: 0, max: 2, weight: 3, steps: [
        melee('corte1', 500, 120, 110, 2.1, 110, { lunge: 0.5 }),
        melee('corte2', 400, 120, 110, 2.1, 110, { clip: '1H_Melee_Attack_Slice_Horizontal', lunge: 0.4 }),
        melee('corte3', 600, 120, 900, 2.1, 100, { clip: '1H_Melee_Attack_Chop', lunge: 0.7 }),
      ] },
      { id: 'bote', name: 'Bote', min: 1.8, max: 3.4, weight: 1.6, steps: [melee('bote', 700, 160, 1000, 2, 80, { clip: '1H_Melee_Attack_Stab', kind: 'heavy', lunge: 1.9 })] },
    ],
  },
  {
    id: 'lanceiro', name: 'Lanceiro das Costelas', hp: 210, def: 25, posture: 50, light: 145, heavy: 195, speed: 2.8, threads: 130,
    radius: 0.45, scale: 1.08, idle: '2H_Melee_Idle', walk: 'Walking_A', death: 'Death_A',
    moves: [
      { id: 'estocada', name: 'Estocada longa', min: 1.4, max: 3.9, weight: 3, steps: [melee('estocada', 650, 120, 800, 0, 0, { clip: '2H_Melee_Attack_Stab', shape: { type: 'line', length: 4, width: 0.9 }, lunge: 0.4 })] },
      { id: 'varrida', name: 'Varrida', min: 0, max: 3, weight: 1.8, steps: [melee('varrida', 850, 200, 1100, 3.4, 180, { clip: '2H_Melee_Attack_Spin', kind: 'heavy' })] },
    ],
  },
  {
    id: 'acolita', name: 'Acólita da Contagem', hp: 130, def: 15, posture: 25, light: 135, heavy: 180, speed: 2.4, threads: 140,
    radius: 0.4, scale: 1, keepAway: 5, idle: 'Idle', walk: 'Walking_A', death: 'Death_A',
    moves: [
      { id: 'tresossos', name: 'Três ossos', min: 2, max: 14, weight: 2, ranged: true, steps: [melee('tresossos', 800, 60, 1200, 0, 0, { motion: 0.6, clip: 'Spellcast_Shoot', shape: { type: 'projectile', look: 'bone', speed: 11, radius: 0.25, range: 16, count: 3, spread: 0, every: 250, homing: 14 } })] },
      { id: 'bencao', name: 'Bênção', min: 0, max: 14, weight: 3, needs: 'ally', steps: [melee('bencao', 1600, 60, 1000, 0, 0, { clip: 'Spellcast_Raise', kind: 'heavy', shape: { type: 'none' }, fragile: true, effects: [{ type: 'bless', range: 8, ms: 8000, amount: 0.2 }] })] },
      { id: 'empurra', name: 'Empurra com o livro', min: 0, max: 1.8, weight: 1.4, steps: [melee('empurra', 650, 120, 900, 1.9, 100, { clip: '1H_Melee_Attack_Chop' })] },
    ],
  },
  {
    id: 'porta-osso', name: 'Porta-Osso', title: 'carrega o que sobrou do arquivo', elite: true, hp: 900, def: 25, posture: 110, light: 170, heavy: 260, speed: 2.5, threads: 600,
    radius: 0.65, scale: 1.3, idle: '2H_Melee_Idle', walk: 'Walking_A', death: 'Death_B',
    moves: [
      { id: 'marretada', name: 'Marretada', min: 0, max: 2.6, weight: 3, steps: [melee('marretada', 750, 150, 950, 2.8, 110, { clip: '2H_Melee_Attack_Chop', lunge: 0.6 })] },
      { id: 'girada', name: 'Girada', min: 0, max: 2.6, weight: 2, steps: [melee('ida', 700, 170, 150, 2.8, 170, { clip: '2H_Melee_Attack_Slice' }), melee('esmaga', 800, 160, 1200, 2.8, 100, { clip: '2H_Melee_Attack_Chop', kind: 'heavy', lunge: 0.8, effects: [{ type: 'knockback', distance: 2 }] })] },
      { id: 'investida', name: 'Investida', min: 3, max: 9, weight: 3.4, steps: [melee('investida', 1000, 700, 1100, 1.3, 120, { clip: 'Block_Attack', kind: 'heavy', effects: [{ type: 'dash', distance: 8 }, { type: 'knockback', distance: 3 }] })] },
    ],
  },
  {
    id: 'catraca', name: 'Sóror Catraca', title: 'a que Conta', boss: true, hp: 4300, def: 25, posture: 150, light: 180, heavy: 290, speed: 2.6, threads: 3000,
    radius: 0.6, scale: 1.35, idle: 'Idle', walk: 'Walking_A', death: 'Death_B', wheels: 3, phases: [{ at: 0.6, pause: 1500, speed: 1.1 }, { at: 0.25, pause: 1300, speed: 1.45 }],
    moves: [
      { id: 'conta', name: 'Conta', min: 3, max: 18, weight: 3, ranged: true, phases: [1, 2], steps: [melee('conta', 800, 80, 1000, 0, 0, { motion: 0.55, clip: 'Spellcast_Shoot', shape: { type: 'projectile', look: 'bone', speed: 12, radius: 0.32, range: 24, count: 3, spread: 0, every: 280, homing: 16 } })] },
      { id: 'roda', name: 'Roda rasteira', min: 2.5, max: 14, weight: 2.4, phases: [1, 2], ranged: true, steps: [melee('roda', 750, 80, 900, 0, 0, { clip: 'Throw', shape: { type: 'projectile', look: 'wheel', speed: 10, radius: 0.7, range: 18, pierce: true } })] },
      { id: 'cajado', name: 'Cajado', min: 0, max: 2.8, weight: 3, steps: [melee('cajado1', 550, 130, 110, 3, 130, { clip: '2H_Melee_Attack_Slice', lunge: 0.6 }), melee('cajado2', 600, 140, 900, 3, 130, { clip: '1H_Melee_Attack_Slice_Horizontal', lunge: 0.6 })] },
      { id: 'pressa', name: 'Conta atrasada', min: 0, max: 5, weight: 3, phases: [3], steps: [melee('pressa1', 520, 130, 90, 3, 130, { clip: '2H_Melee_Attack_Slice', lunge: 1.6 }), melee('pressa2', 420, 130, 90, 3, 130, { clip: '1H_Melee_Attack_Slice_Horizontal', lunge: 1.2 }), melee('pressa3', 800, 150, 1200, 3.1, 100, { clip: '2H_Melee_Attack_Chop', kind: 'heavy', lunge: 1.4 })] },
      { id: 'total', name: 'Total', min: 0, max: 5, weight: 1.6, steps: [melee('total', 1300, 90, 1600, 0, 0, { clip: 'Spellcast_Raise', kind: 'heavy', shape: { type: 'circle', radius: 5 } })] },
      { id: 'chamar', name: 'Chamar os contados', min: 3, max: 18, weight: 1.4, phases: [1, 2], needs: 'room', steps: [melee('chamar', 1500, 80, 1500, 0, 0, { clip: 'Spellcast_Raise', kind: 'heavy', shape: { type: 'none' }, effects: [{ type: 'raise', kind: 'ossario', count: 3, max: 3, hp: 50 }] })] },
    ],
  },
  {
    id: 'boneco', name: 'Boneco de treino', hp: 99999, def: 0, posture: 60, light: 0, heavy: 0, speed: 0, threads: 0,
    radius: 0.45, scale: 1, idle: 'Idle', walk: 'Idle', death: 'Idle', moves: [],
  },
];
export const ENEMIES: Record<string, EnemyDef> = Object.fromEntries(list.map((e) => [e.id, e]));

export const CHAIN_STUCK_MS = 2500;
