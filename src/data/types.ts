// Tipos dos dados de jogo. Tempos em milissegundos, distâncias em metros, ângulos em graus.

export type Attr = 'vigor' | 'folego' | 'forca' | 'destreza' | 'arcano' | 'espirito';
export type ClassId = 'espadachim' | 'mago' | 'assassino' | 'guardiao' | 'lamina' | 'ceifador';
export type Family = 'espada' | 'espadao' | 'machado' | 'adagas' | 'cajado' | 'foice';
export type Rank = 'C' | 'B' | 'A' | 'S' | 'SSS';
export type StatusId = 'queimadura' | 'corte' | 'gelo' | 'veneno';
export type EnergyKind = 'mana' | 'aura';

export type HitShape =
  | { type: 'arc'; range: number; angle: number }
  | { type: 'line'; length: number; width: number }
  | { type: 'circle'; radius: number }
  | { type: 'projectile'; look: ProjectileLook; speed: number; radius: number; range: number; count?: number; spread?: number; pierce?: boolean; aim?: number; /** Milissegundos entre um projétil e o seguinte. */ every?: number; /** Quanto a trajetória vira atrás do alvo, em graus por segundo. */ homing?: number }
  | { type: 'none' };
export type ProjectileLook = 'bolt' | 'arcane' | 'crescent' | 'lance' | 'blade' | 'spark' | 'knife' | 'bone' | 'wheel';

/** Blocos combináveis. Uma técnica nova deve sair daqui, sem código próprio. */
export type Effect =
  | { type: 'status'; id: StatusId; amount: number }
  | { type: 'knockback'; distance: number }
  | { type: 'dash'; distance: number; invulnerable?: number; guard?: boolean }
  | { type: 'teleportBehind'; range: number }
  | { type: 'mark'; range: number }
  | { type: 'pull'; range: number }
  | { type: 'taunt'; range: number }
  | { type: 'buff'; id: BuffId; ms: number }
  | { type: 'pay'; hpFraction: number; energy: number }
  | { type: 'summon'; ms: number; every: number }
  | { type: 'slow'; range: number; ms: number; amount: number; bossAmount: number }
  /** Com `reply`, a postura responde no primeiro golpe recebido, sem esperar o tempo acabar. */
  | { type: 'counter'; ms: number; cap: number; reply?: { motion: number; posture: number } }
  | { type: 'copy'; range: number }
  | { type: 'lift' }
  /** Área que fica no mundo e golpeia de tempos em tempos. */
  | { type: 'zone'; look: ZoneLook; radius: number; ms: number; every: number; motion: number; posture: number; status?: { id: StatusId; amount: number }; /** Onde nasce: em você ou no alvo, até `range`. */ on: 'self' | 'target'; range?: number; /** Metros por segundo para a frente. */ speed?: number; /** Cada batida escolhe um alvo só. */ single?: boolean; /** Golpe maior no fim. */ burst?: { motion: number; posture: number }; /** Inimigos dentro dela erram mais a mira. */ haze?: boolean }
  | { type: 'clones'; count: number; ms: number; share: number }
  | { type: 'heal'; fraction: number; ms: number }
  | { type: 'drain'; share: number; cap: number }
  | { type: 'harvest'; perSecond: number }
  | { type: 'link'; count: number; range: number; ms: number; share: number }
  | { type: 'freeze'; ms: number; motion: number }
  | { type: 'shell'; fraction: number; ms: number; motion: number; posture: number; radius: number }
  | { type: 'raise'; kind: string; count: number; max: number; hp: number }
  | { type: 'bless'; range: number; ms: number; amount: number };
export type BuffId = 'brado' | 'desperta' | 'vento' | 'montanha' | 'firmamento';
export type ZoneLook = 'meteoro' | 'jardim' | 'nevoa' | 'sol' | 'espadas';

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
  /** Qualquer golpe interrompe o aviso, mesmo já adiantado. */
  fragile?: boolean;
}

export interface Skill extends Attack {
  name: string;
  energy: number;
  cooldown?: number;
  text: string;
}

export interface WeaponDef { id: string; name: string; family: Family; base: number; text: string; bonus?: { chargedPush?: number; blockStamina?: number; /** Projéteis do terceiro golpe. */ beads?: number; critHeal?: number; /** Corte de Fio acumulado por golpe. */ cut?: number } }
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

/** Um degrau da evolução. O caminho escolhido no II continua no III com outro nome. */
export interface StageDef { name: string; text: string; passive: { name: string; text: string }; skill: string }
export interface PathDef { id: string; second: StageDef; third: StageDef }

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
  /** Fases em que o golpe existe; sem lista, em todas. */
  phases?: number[];
  /** Só usa se houver um aliado perto para ajudar ou vaga para erguer mais um. */
  needs?: 'ally' | 'room';
}
export interface EnemyDef {
  id: string; name: string; title?: string;
  hp: number; def: number; posture: number;
  light: number; heavy: number;
  speed: number; threads: number;
  radius: number; scale: number;
  guard?: boolean; keepAway?: number; boss?: boolean;
  /** Tem nome, prêmio e barra própria; só aparece uma vez por campanha. */
  elite?: boolean;
  /** Mudança de fase abaixo de cada fração da vida. */
  phases?: { at: number; pause: number; speed: number }[];
  /** Rodas de osso em volta do corpo: cada uma é um projétil a mais. */
  wheels?: number;
  /** Volta uma vez, se o golpe final foi leve. */
  revive?: { hp: number; ms: number };
  moves: EnemyMove[];
  idle: string; walk: string; death: string;
}
