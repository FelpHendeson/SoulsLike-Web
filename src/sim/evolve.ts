import { PATHS, REDO_COST, STEPS } from '../data/evolution';
import { refreshSkills, stageOf } from './rules';
import type { Save } from './save';

export interface NextStep { stage: 2 | 3; level: number; key: string; hasLevel: boolean; hasKey: boolean; ready: boolean }
/** O próximo degrau da classe em uso, ou null no fim do caminho. */
export function nextStep(s: Save): NextStep | null {
  if (!s.hero.classId) return null;
  const { stage } = stageOf(s);
  if (stage >= 3) return null;
  const to = (stage + 1) as 2 | 3, { level, key } = STEPS[to], hasLevel = s.hero.level >= level, hasKey = s.items.keys.includes(key);
  return { stage: to, level, key, hasLevel, hasKey, ready: hasLevel && hasKey };
}
/** Sobe um estágio. No II o caminho é escolhido; no III ele já está decidido. */
export function evolve(s: Save, branch?: string): boolean {
  const next = nextStep(s), id = s.hero.classId;
  if (!next?.ready || !id) return false;
  const path = next.stage === 3 ? stageOf(s).branch : PATHS[id].find((p) => p.id === branch)?.id;
  if (!path) return false;
  s.hero.stages[id] = { stage: next.stage, branch: path };
  refreshSkills(s);
  return true;
}
/** Troca o caminho do estágio II por Fios. No III a escolha já se firmou. */
export function canRedo(s: Save) { const id = s.hero.classId; return !!id && stageOf(s).stage === 2 && PATHS[id].length > 1; }
export function redo(s: Save): boolean {
  const id = s.hero.classId;
  if (!id || !canRedo(s) || s.hero.threads < REDO_COST) return false;
  const now = stageOf(s).branch, other = PATHS[id].find((p) => p.id !== now)!;
  s.hero.threads -= REDO_COST;
  s.hero.stages[id] = { stage: 2, branch: other.id };
  refreshSkills(s);
  return true;
}
/** Põe uma técnica liberada em um espaço. Se ela já estava em outro, os dois trocam. */
export function placeSkill(s: Save, slot: number, id: string) {
  const k = s.hero.skills, at = k.indexOf(id);
  if (at >= 0) k[at] = k[slot]!;
  k[slot] = id;
}
