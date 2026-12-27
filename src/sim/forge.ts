import type { Save } from './save';

/** Até onde Bento sabe ir com o metal que existe. */
export const FORGE_MAX = 3;
const SCRAP = 'limalha_fosca', SCRAP_COST = 2;
export interface ForgeStep { id: string; to: number; threads: number; scrap: number; hasThreads: boolean; hasScrap: boolean; ready: boolean }
export const scrapOf = (s: Save) => s.items.consumables[SCRAP] ?? 0;
/** O próximo degrau de uma arma, ou null se ela já chegou ao limite. */
export function forgeStep(s: Save, id: string): ForgeStep | null {
  const w = s.items.weapons.find((x) => x.id === id);
  if (!w || w.plus >= FORGE_MAX) return null;
  const to = w.plus + 1, threads = Math.round(80 * to ** 1.4), hasThreads = s.hero.threads >= threads, hasScrap = scrapOf(s) >= SCRAP_COST;
  return { id, to, threads, scrap: SCRAP_COST, hasThreads, hasScrap, ready: hasThreads && hasScrap };
}
/** Bento passa a melhoria de uma arma para outra: as duas trocam de nível, e a Limalha gasta não se perde. */
export const MOVE_COST = 200;
export function moveCost(s: Save, from: string, to: string): number | null {
  const a = s.items.weapons.find((w) => w.id === from), b = s.items.weapons.find((w) => w.id === to);
  return a && b && a !== b && a.plus > 0 && b.plus < a.plus ? MOVE_COST * a.plus : null;
}
export function movePlus(s: Save, from: string, to: string): boolean {
  const cost = moveCost(s, from, to);
  if (cost === null || s.hero.threads < cost) return false;
  s.hero.threads -= cost;
  const a = s.items.weapons.find((w) => w.id === from)!, b = s.items.weapons.find((w) => w.id === to)!;
  [a.plus, b.plus] = [b.plus, a.plus];
  return true;
}
export function forge(s: Save, id: string): boolean {
  const step = forgeStep(s, id);
  if (!step?.ready) return false;
  s.hero.threads -= step.threads;
  s.items.consumables[SCRAP] = scrapOf(s) - step.scrap;
  s.items.weapons.find((w) => w.id === id)!.plus = step.to;
  return true;
}
