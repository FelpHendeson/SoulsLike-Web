import { CLASSES } from '../data/classes';
import type { ClassId, Rank } from '../data/types';
import { CLASS_ODDS, DUPLICATE_THREADS, GIFTS, PITY, RANK_ODDS, RANKS } from '../data/wheel';
import { Rng } from './math';
import { refreshSkills } from './rules';
import type { Save } from './save';

function weighted<T extends string>(rng: Rng, odds: Partial<Record<T, number>>): T {
  const entries = Object.entries(odds) as [T, number][];
  let roll = rng.next() * entries.reduce((a, [, w]) => a + w, 0);
  for (const [k, w] of entries) { roll -= w; if (roll < 0) return k; }
  return entries[entries.length - 1]![0];
}
export const rollRank = (rng: Rng, from: Rank = 'C'): Rank => {
  const odds: Partial<Record<Rank, number>> = {};
  for (const r of RANKS.slice(RANKS.indexOf(from))) odds[r] = RANK_ODDS[r];
  return weighted(rng, odds);
};
export const giftOfRank = (rng: Rng, rank: Rank) => rng.pick(Object.values(GIFTS).filter((g) => g.rank === rank)).id;

/** Três cartas com classes diferentes: sorteia, retira a classe e recalcula as proporções. */
function drawHand(rng: Rng) {
  const odds: Partial<Record<ClassId, number>> = { ...CLASS_ODDS };
  return Array.from({ length: 3 }, () => {
    const classId = weighted(rng, odds);
    delete odds[classId];
    return { classId, gift: giftOfRank(rng, rollRank(rng)) };
  });
}
function withRng<T>(save: Save, fn: (rng: Rng) => T): T {
  const rng = new Rng(save.wheel.rng);
  const out = fn(rng);
  save.wheel.rng = rng.state;
  return out;
}

/** A mão já sorteada fica no save: recarregar a página mostra as mesmas cartas. */
export function firstHand(save: Save) {
  return (save.wheel.hand ??= withRng(save, drawHand));
}
export function rerollHand(save: Save): boolean {
  if (save.wheel.rerolled || save.hero.classId) return false;
  save.wheel.rerolled = true;
  save.wheel.hand = withRng(save, drawHand);
  return true;
}
export function chooseCard(save: Save, index: number): boolean {
  const card = save.wheel.hand?.[index];
  if (!card || save.hero.classId) return false;
  const cls = CLASSES[card.classId];
  save.hero.classId = card.classId;
  save.hero.stages[card.classId] = { stage: 1 };
  for (const [k, v] of Object.entries(cls.start)) save.hero.attrs[k as keyof typeof save.hero.attrs] += v;
  save.classesFound = [card.classId];
  save.items.weapons = [{ id: cls.weapon, plus: 0 }];
  save.equipped.weapon = cls.weapon;
  save.gifts[card.gift] = 0;
  save.hero.gift = card.gift;
  save.wheel.hand = null;
  refreshSkills(save);
  return true;
}

export interface SpinResult { gift: string; rank: Rank; level: number; duplicate: boolean; threads: number }
/** Giro de Dom: valida a Ficha, sorteia com garantia e aplica. Quem chama grava antes de animar. */
export function spinGift(save: Save): SpinResult | null {
  if (save.tickets < 1) return null;
  save.tickets--;
  return withRng(save, (rng) => {
    const w = save.wheel;
    const floor: Rank = w.sinceS + 1 >= PITY.s ? 'S' : w.sinceA + 1 >= PITY.a ? 'A' : 'C';
    const rank = rollRank(rng, floor);
    const gift = giftOfRank(rng, rank);
    w.sinceA = rank === 'C' || rank === 'B' ? w.sinceA + 1 : 0;
    w.sinceS = rank === 'S' || rank === 'SSS' ? 0 : w.sinceS + 1;
    const had = save.gifts[gift];
    let threads = 0;
    if (had === undefined) save.gifts[gift] = 0;
    else if (had < 3) save.gifts[gift] = had + 1;
    else { threads = DUPLICATE_THREADS; save.hero.threads += threads; }
    return { gift, rank, level: save.gifts[gift]!, duplicate: had !== undefined, threads };
  });
}
