import { CLASSES } from '../data/classes';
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
  if (has('sem_registro')) dmgBonus *= 1 + Math.min(0.15 * giftScale(save.gifts.sem_registro ?? 0), gv * save.world.bossesDown.length);
  return {
    maxHp: Math.round(maxHp),
    maxSt: 100 + 3 * (attrs.folego - 10) + (has('folego_fundo') ? Math.round(gv) : 0),
    maxEn: 100 + 3 * (attrs.espirito - 10),
    stRegen: 45 * (has('folego_fundo') ? 1.1 : 1),
    energyKind: cls?.energy ?? 'aura',
    enRegen: cls?.energy === 'mana' ? 3 : 0,
    attack: weapon.base * (1 + 0.02 * fam.scale * (attr - 10)) * (1 + 0.08 * (owned?.plus ?? 0)),
    def: armor.defense + 1.5 * level,
    dmgBonus,
    dmgTaken: (has('casca') ? 1 - gv : 1) * (journey ? 0.7 : 1),
    threadGain: 1 + (save.equipped.armor === 'arm_trapos' ? 0.05 : 0) + (has('mao_leve') ? gv : 0),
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
  };
}

/** Técnicas que cabem nos quatro espaços: as da classe e o Dom ativo equipado. */
export function availableSkills(save: Save): string[] {
  const own = save.hero.classId ? CLASSES[save.hero.classId].skills : [];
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
