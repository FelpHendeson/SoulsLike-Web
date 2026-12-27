import { CLASSES } from '../data/classes';
import { pathOf } from '../data/evolution';
import { ARMORS } from '../data/items';
import { SKILLS } from '../data/skills';
import type { Attr, EnergyKind, FamilyDef, Family } from '../data/types';
import { FAMILIES, WEAPONS } from '../data/weapons';
import { GIFTS } from '../data/wheel';
import type { Save } from './save';

export const levelCost = (level: number) => Math.floor(60 + 18 * level + 2.2 * level * level);
export const MAX_LEVEL = 60;
export const mitigated = (attack: number, defense: number) => (attack * 100) / (100 + defense);
export const finalDamage = (attack: number, motion: number, defense: number, bonus: number) => Math.max(1, Math.round(mitigated(attack * motion, defense) * bonus));

export interface Stats {
  maxHp: number; maxSt: number; maxEn: number; stRegen: number; energyKind: EnergyKind; enRegen: number;
  attack: number; def: number; dmgBonus: number; dmgTaken: number; threadGain: number;
  family: Family; fam: FamilyDef; flaskMax: number; flaskHeal: number; flaskEnergy: number;
  dodgeCost: number; dodgeExtra: number; parryPosture: number; blockStamina: number; critMul: number;
  parryWindow: number; dodgeInvulnEnd: number;
  /** Passivas da evolução ligadas: o caminho no estágio II e o mesmo nome com 3 no III. */
  traits: Set<string>;
  postureMul: number; heavyMul: number; shotTaken: number;
}
export const giftScale = (level: number) => 1 + 0.15 * level;

export function computeStats(save: Save, attrs: Record<Attr, number> = save.hero.attrs, level = save.hero.level): Stats {
  const cls = save.hero.classId ? CLASSES[save.hero.classId] : null;
  const owned = save.items.weapons.find((w) => w.id === save.equipped.weapon);
  const weapon = WEAPONS[save.equipped.weapon] ?? WEAPONS.esp_recruta!;
  const fam = FAMILIES[weapon.family];
  const gift = save.hero.gift, g = gift ? GIFTS[gift]! : null;
  const gv = g ? g.value * giftScale(save.gifts[gift!] ?? 0) : 0;
  const has = (id: string) => gift === id;
  const scaleAttrs = save.hero.classId === 'lamina' && weapon.family === 'espada' ? [...fam.attr, 'arcano' as const] : fam.attr;
  const attr = Math.max(...scaleAttrs.map((a) => attrs[a]));
  const vig = attrs.vigor;
  let maxHp = 300 + 22 * Math.min(20, vig) + 12 * Math.max(0, vig - 20);
  if (save.equipped.rings.includes('car_vermelho')) maxHp *= 1.08;
  const armor = ARMORS[save.equipped.armor]!;
  const journey = save.difficulty === 'jornada';
  let dmgBonus = cls?.favored.includes(weapon.family) ? 1.1 : 1;
  if (has('sem_registro')) dmgBonus *= 1 + Math.min(0.15 * giftScale(save.gifts.sem_registro ?? 0), gv * (save.world.bossesDown.length + 2));
  return {
    maxHp: Math.round(maxHp),
    maxSt: 100 + 3 * (attrs.folego - 10) + (has('folego_fundo') ? Math.round(gv) : 0),
    maxEn: 100 + 3 * (attrs.espirito - 10) + (armor.energy ?? 0),
    stRegen: 45 * (has('folego_fundo') ? 1.1 : 1),
    energyKind: cls?.energy ?? 'aura',
    enRegen: cls?.energy === 'mana' ? 3 : 0,
    attack: weapon.base * (1 + 0.02 * fam.scale * (attr - 10)) * (1 + 0.08 * (owned?.plus ?? 0)),
    def: armor.defense + 1.5 * level,
    dmgBonus,
    dmgTaken: (has('casca') ? 1 - gv : 1) * (journey ? 0.7 : 1),
    threadGain: 1 + (save.equipped.armor === 'arm_trapos' ? 0.1 : 0) + (has('mao_leve') ? gv : 0),
    family: weapon.family, fam,
    flaskMax: save.items.flaskMax + (has('boticario') ? 1 : 0),
    flaskHeal: 0.4 * (has('sede') ? 1 + gv : 1),
    flaskEnergy: has('boticario') ? gv : 0,
    dodgeCost: 22 * (has('passo_gato') ? 1 - gv : 1),
    dodgeExtra: has('passo_gato') ? 0.6 : 0,
    parryPosture: 40 * (has('elo') ? 1 + gv : 1),
    blockStamina: (weapon.bonus?.blockStamina ?? 1) * (save.hero.classId === 'guardiao' ? 0.75 : 1),
    critMul: save.hero.classId === 'assassino' ? 3.6 : 3,
    parryWindow: journey ? 220 : 160,
    dodgeInvulnEnd: journey ? 400 : 320,
    traits: traitsOf(save),
    postureMul: save.equipped.rings.includes('car_ferro') ? 1.25 : 1,
    heavyMul: save.equipped.rings.includes('car_gume') ? 1.1 : 1,
    shotTaken: 1 - (armor.shots ?? 0),
  };
}

/** Estágio e caminho da classe em uso. */
export function stageOf(save: Save): { stage: number; branch: string } {
  const id = save.hero.classId, at = id ? save.hero.stages[id] : undefined;
  return at && at.stage > 1 ? { stage: at.stage, branch: pathOf(id!, at.branch).id } : { stage: 1, branch: '' };
}
function traitsOf(save: Save) { const { stage, branch } = stageOf(save); return new Set(stage >= 3 ? [branch, `${branch}3`] : stage === 2 ? [branch] : []); }

/** Técnicas liberadas: as do primeiro estágio, as da evolução e o Dom ativo equipado. Podem passar de quatro. */
export function availableSkills(save: Save): string[] {
  const id = save.hero.classId, { stage, branch } = stageOf(save), path = id && stage > 1 ? pathOf(id, branch) : null;
  const own = [...(id ? CLASSES[id].skills : []), ...(path ? [path.second.skill] : []), ...(path && stage > 2 ? [path.third.skill] : [])];
  const gift = save.hero.gift ? GIFTS[save.hero.gift]?.skill : undefined;
  return gift ? [...own, gift] : [...own];
}
/** Tira dos espaços o que não vale mais e encaixa o que ainda não tem lugar. */
export function refreshSkills(save: Save) {
  const ok = availableSkills(save).filter((s) => SKILLS[s]);
  const slots = save.hero.skills.map((s) => (s && ok.includes(s) ? s : null));
  for (const s of ok) if (!slots.includes(s)) { const free = slots.indexOf(null); if (free >= 0) slots[free] = s; }
  save.hero.skills = slots;
}
