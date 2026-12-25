import type { Grant } from '../data/placements';
import type { Attack, Effect, EnemyDef, EnemyMove, ProjectileLook, StatusId } from '../data/types';
import type { V3 } from './math';
import type { Collider } from './physics';
import type { Room } from './level';

export type Action =
  | 'light' | 'heavy' | 'guard' | 'dodge' | 'lock' | 'lockNext' | 'lockPrev'
  | 'skill1' | 'skill2' | 'skill3' | 'skill4' | 'flask' | 'interact' | 'item' | 'menu' | 'pause';

/** O que quem joga quer fazer neste passo. A simulação não sabe de qual aparelho veio. */
export interface Intent {
  /** Direção no mundo, módulo de 0 a 1. */
  move: { x: number; z: number };
  camYaw: number;
  pressed: Set<Action>;
  held: Set<Action>;
  sprint: boolean;
  /** Ajuda de mira do toque. */
  assist: boolean;
}

export type Id = number;
export interface Status { value: number; limit: number; activeMs: number; idle: number }
export interface ActorBase {
  id: Id;
  pos: V3; prev: V3;
  yaw: number; prevYaw: number;
  hp: number;
  freeze: number;
  radius: number; height: number;
  body: Collider;
  /** Empurrão restante, em metros por segundo que decaem. */
  push: { x: number; z: number };
  grounded: boolean;
}

export type PlayerAct =
  | { type: 'attack'; atk: Attack; t: number; combo: number; heavy: boolean; charging: number; charged: boolean; skill: string | null; hitIds: Map<Id, number>; fired: boolean; yaw: number; crit: boolean }
  | { type: 'dodge'; t: number; dx: number; dz: number; dist: number; dir: 'f' | 'b' | 'l' | 'r' }
  | { type: 'flask'; t: number; used: boolean }
  | { type: 'item'; t: number; used: boolean }
  | { type: 'hit'; t: number; dur: number; heavy: boolean }
  | { type: 'guardbreak'; t: number }
  | { type: 'interact'; t: number; dur: number }
  | { type: 'crit'; t: number; target: Id; dealt: boolean }
  | { type: 'rest'; t: number }
  | { type: 'dead'; t: number };

export interface Player extends ActorBase {
  kind: 'player';
  stamina: number; energy: number;
  sinceSpend: number; sinceHurt: number; sinceAct: number;
  act: PlayerAct | null;
  guarding: boolean; guardT: number; sinceParryTry: number; parryOpen: boolean;
  buffer: { action: Action; ttl: number } | null;
  sprinting: boolean; dodgeHeld: number;
  invulnerable: number;
  comboNext: number; comboTtl: number;
  flasks: number;
  streak: number; spellHits: number;
  coldBlood: boolean; spellReady: boolean;
  cooldowns: Record<string, number>;
  buffs: Record<string, number>;
  counter: { ms: number; stored: number; cap: number; reply?: { motion: number; posture: number } } | null;
  /** Sombras que repetem os golpes. */
  clones: { ms: number; count: number; share: number } | null;
  /** Vida que volta aos poucos. */
  mending: { left: number; perMs: number } | null;
  /** Armadura de runas: o que ainda absorve e como explode. */
  shell: { hp: number; ms: number; motion: number; posture: number; radius: number } | null;
  /** Dano bloqueado que o próximo pesado devolve, de 0 a 0,6. */
  stored: number;
  /** O próximo golpe sai mais forte por ter esperado. */
  ambush: boolean;
  /** Quanto do dano passa entre alvos costurados. */
  link: number;
  rune: V3 | null;
  secondChance: boolean;
  speed: number;
  safe: V3;
  lock: Id | null; lockBlind: number;
}

export type EnemyState = 'asleep' | 'idle' | 'notice' | 'chase' | 'attack' | 'stagger' | 'broken' | 'stuck' | 'return' | 'phase' | 'bones' | 'dead';
export interface Enemy extends ActorBase {
  kind: 'enemy';
  def: EnemyDef;
  spawnRoom: Room;
  home: V3; homeYaw: number;
  state: EnemyState; t: number;
  posture: number; sincePosture: number;
  run: { move: EnemyMove; steps: Attack[]; step: number; t: number; hit: boolean; fired: boolean } | null;
  cooldown: number; strafe: number; strafeT: number;
  flinches: number; flinchT: number;
  status: Partial<Record<StatusId, Status>>;
  slow: { ms: number; amount: number };
  lift: number;
  aware: boolean; phase: number;
  /** Erguido pela chefe: não dá Fios e cai com ela. */
  raised: boolean;
  /** Já se remontou uma vez. */
  mended: boolean;
  blessed: { ms: number; amount: number };
  /** Milissegundos de costura com outros alvos. */
  linked: number;
  wheels: number;
  /** Distância em que acorda, para quem dorme. */
  wake: number;
  speed: number; blind: number;
  lastMove: string | null;
}

export interface Projectile {
  id: Id; owner: 'player' | 'enemy'; from: Id; look: ProjectileLook;
  pos: V3; prev: V3; vel: V3; radius: number; left: number;
  atk: Attack; pierce: boolean; spell: boolean; hitIds: Set<Id>; homing: number;
}
export type ZoneSpec = Extract<Effect, { type: 'zone' }>;
export interface Zone { id: Id; spec: ZoneSpec; skill: string; pos: V3; prev: V3; yaw: number; ms: number; next: number }
export interface Trap { id: string; room: string; pos: V3; half: number; offset: number; hit: boolean }
export interface Wolf { id: Id; pos: V3; prev: V3; yaw: number; ms: number; bite: number; every: number; motion: number }

export type SimEvent =
  | { t: 'swing'; id: Id; atk: Attack; charged: boolean }
  | { t: 'hit'; from: Id; to: Id; amount: number; crit: boolean; heavy: boolean; pos: V3; yaw: number; blocked?: boolean }
  | { t: 'parry' | 'perfectDodge' | 'postureBreak' | 'death' | 'guardBreak' | 'wake' | 'secondChance'; id: Id; pos: V3 }
  | { t: 'telegraph'; id: Id; kind: Attack['kind']; ms: number; shape: Attack['shape'] }
  | { t: 'shoot'; id: Id; look: ProjectileLook; pos: V3 }
  | { t: 'skill'; name: string; id: string }
  | { t: 'effect'; id: string; pos: V3; radius: number }
  | { t: 'status'; id: Id; status: StatusId; pos: V3 }
  | { t: 'dodge' | 'step' | 'flask' | 'noEnergy' | 'nothing' | 'charged'; pos: V3 }
  | { t: 'loot'; gives: Grant[]; chest: boolean; pos: V3 }
  | { t: 'threads'; amount: number }
  | { t: 'break'; prop: string; pos: V3; piece: string }
  | { t: 'opened'; door: string }
  | { t: 'message'; text: string }
  | { t: 'hint'; room: string }
  | { t: 'rest'; id: string; first: boolean }
  | { t: 'talk'; npc: string }
  | { t: 'wheel' }
  | { t: 'elevator'; id: string }
  | { t: 'boss'; id: string; phase: 'intro' | 'two' | 'three' | 'down' }
  | { t: 'wheelLost' | 'rise' | 'bones' | 'bless' | 'elite'; id: Id; pos: V3 }
  | { t: 'zoneHit'; look: ZoneSpec['look']; pos: V3; radius: number; last: boolean }
  | { t: 'trap'; id: string; pos: V3 }
  | { t: 'playerDead'; boss: string | null }
  | { t: 'save'; reason: string };
