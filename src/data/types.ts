// Tipos dos dados de jogo. Tempos em milissegundos, distâncias em metros, ângulos em graus.

export type Attr = 'vigor' | 'folego' | 'forca' | 'destreza' | 'arcano' | 'espirito';
export type ClassId = 'espadachim' | 'mago' | 'assassino' | 'guardiao' | 'lamina' | 'ceifador';
export type Family = 'espada' | 'espadao' | 'machado' | 'adagas' | 'cajado' | 'foice';
export type Rank = 'C' | 'B' | 'A' | 'S' | 'SSS';
export type StatusId = 'queimadura' | 'corte';
export type EnergyKind = 'mana' | 'aura';

export type HitShape =
  | { type: 'arc'; range: number; angle: number }
  | { type: 'line'; length: number; width: number }
  | { type: 'circle'; radius: number }
  | { type: 'projectile'; look: ProjectileLook; speed: number; radius: number; range: number; count?: number; spread?: number; pierce?: boolean; aim?: number }
  | { type: 'none' };
export type ProjectileLook = 'bolt' | 'arcane' | 'crescent' | 'lance' | 'blade' | 'spark' | 'knife';

/** Blocos combináveis. Uma técnica nova deve sair daqui, sem código próprio. */
export type Effect =
  | { type: 'status'; id: StatusId; amount: number }
  | { type: 'knockback'; distance: number }
  | { type: 'dash'; distance: number; invulnerable?: number; guard?: boolean }
  | { type: 'teleportBehind'; range: number }
  | { type: 'mark'; range: number }
  | { type: 'pull'; range: number }
  | { type: 'taunt'; range: number }
  | { type: 'buff'; id: 'brado'; ms: number }
  | { type: 'pay'; hpFraction: number; energy: number }
  | { type: 'summon'; ms: number; every: number }
  | { type: 'slow'; range: number; ms: number; amount: number; bossAmount: number }
  | { type: 'counter'; ms: number; cap: number }
  | { type: 'copy'; range: number }
  | { type: 'lift' };

export interface Attack {
  id: string;
  clip: string;
  windup: number;
  active: number;
  recovery: number;
  /** Multiplicador sobre o Ataque de quem golpeia. */
  motion: number;
  posture: number;
  kind: 'light' | 'heavy' | 'unblockable';
  shape: HitShape;
  stamina?: number;
  /** Avanço em metros entre o fim do aviso e o fim da fase ativa. */
  lunge?: number;
  /** Quantos acertos cabem na fase ativa. */
  hits?: number;
  effects?: Effect[];
}

export interface Skill extends Attack {
  name: string;
  energy: number;
  cooldown?: number;
  text: string;
}

export interface WeaponDef { id: string; name: string; family: Family; base: number; text: string; bonus?: { chargedPush?: number; blockStamina?: number } }
export interface FamilyDef {
  name: string;
  scale: number;
  attr: Attr[];
  windup: number; active: number; recovery: number;
  range: number;
  staminaLight: number; staminaHeavy: number;
  light: [number, number, number];
  heavy: number; charged: number;
  postureMul: number;
  shield?: boolean;
  clips: [string, string, string];
  heavyClip: string;
  idle: string;
}

export interface ClassDef {
  /** Só as classes ligadas entram no sorteio; as chances se refazem pelo peso. */
  enabled: boolean; weight: number;
  id: ClassId; name: string; energy: EnergyKind; rank: 'comum' | 'único';
  tagline: string; passive: { name: string; text: string };
  weapon: string; favored: Family[]; start: Partial<Record<Attr, number>>;
  skills: string[]; color: string;
}

export interface GiftDef { id: string; name: string; rank: Rank; type: 'passivo' | 'ativo'; text: string; value: number; skill?: string }

export interface EnemyMove {
  id: string;
  name: string;
  /** Distância em que o golpe pode começar. */
  min: number; max: number;
  weight: number;
  ranged?: boolean;
  steps: Attack[];
  /** Golpes acrescentados na fase 2 do chefe. */
  phase2?: Attack[];
}
export interface EnemyDef {
  id: string; name: string; title?: string;
  hp: number; def: number; posture: number;
  light: number; heavy: number;
  speed: number; threads: number;
  radius: number; scale: number;
  guard?: boolean; keepAway?: number; boss?: boolean;
  moves: EnemyMove[];
  idle: string; walk: string; death: string;
}
