import { CLASSES } from '../data/classes';
import { ENEMIES } from '../data/enemies';
import { PATHS, STEPS } from '../data/evolution';
import { ARMORS, CONSUMABLES, RINGS } from '../data/items';
import type { Attr, ClassId } from '../data/types';
import { WEAPONS } from '../data/weapons';
import { GIFTS } from '../data/wheel';
import { buildLevel } from '../sim/level';
import { refreshSkills } from '../sim/rules';
import { newSave } from '../sim/save';
import { World } from '../sim/world';

/** Configuração de um encontro isolado, sem vínculo com slots ou desbloqueios. */
export interface LabConfig {
  classId: ClassId;
  stage: 1 | 2 | 3;
  branch: string;
  weapon: string | null;
  gift: string | null;
  enemyId: string;
  enemyCount: number;
  infiniteResources: boolean;
  seed: number;
}

export const DEFAULT_LAB_CONFIG: LabConfig = {
  classId: 'espadachim', stage: 1, branch: 'aura', weapon: null, gift: null,
  enemyId: 'boneco', enemyCount: 1, infiniteResources: false, seed: 2718,
};
export default DEFAULT_LAB_CONFIG;

export const LAB_LEVEL = buildLevel({
  id: 'laboratorio', name: 'Laboratório de combate',
  spawn: 'LAB', boss: null, rooms: { LAB: { rect: [0, 0, 8, 8], y: 0, enemies: [] } }, doors: [],
});

export function normalizeLabConfig(config: Partial<LabConfig> = {}): LabConfig {
  const classId = config.classId && Object.hasOwn(CLASSES, config.classId) ? config.classId : DEFAULT_LAB_CONFIG.classId;
  const stage = config.stage === 2 || config.stage === 3 ? config.stage : 1;
  const branch = PATHS[classId].find((p) => p.id === config.branch)?.id ?? PATHS[classId][0]!.id;
  const enemyId = config.enemyId && Object.hasOwn(ENEMIES, config.enemyId) ? config.enemyId : DEFAULT_LAB_CONFIG.enemyId;
  const enemyCount = typeof config.enemyCount === 'number' && Number.isFinite(config.enemyCount) ? Math.max(0, Math.min(ENEMIES[enemyId]!.boss ? 1 : 6, Math.trunc(config.enemyCount))) : DEFAULT_LAB_CONFIG.enemyCount;
  return {
    classId, stage, branch, enemyId, enemyCount,
    weapon: config.weapon && Object.hasOwn(WEAPONS, config.weapon) ? config.weapon : null,
    gift: config.gift && Object.hasOwn(GIFTS, config.gift) ? config.gift : null,
    infiniteResources: config.infiniteResources === true,
    seed: typeof config.seed === 'number' && Number.isFinite(config.seed) ? config.seed | 0 : DEFAULT_LAB_CONFIG.seed,
  };
}

export function createLabSave(config: LabConfig) {
  const c = normalizeLabConfig(config), def = CLASSES[c.classId];
  const s = newSave('laboratorio', 'Combatente', { skin: 2, hair: 0, cloth: 0 }, c.seed);
  s.world.level = LAB_LEVEL.id;
  s.hero.classId = c.classId;
  s.hero.level = c.stage === 1 ? 1 : STEPS[c.stage].level;
  s.hero.stages[c.classId] = { stage: c.stage, branch: c.branch };
  for (const [attr, amount] of Object.entries(def.start)) s.hero.attrs[attr as Attr] += amount;
  s.hero.gift = c.gift;
  s.classesFound = Object.keys(CLASSES) as ClassId[];
  s.gifts = Object.fromEntries(Object.keys(GIFTS).map((id) => [id, 0]));
  s.items.weapons = Object.keys(WEAPONS).map((id) => ({ id, plus: 0 }));
  s.items.armors = Object.keys(ARMORS);
  s.items.rings = Object.keys(RINGS);
  s.items.consumables = Object.fromEntries(Object.entries(CONSUMABLES).map(([id, d]) => [id, d.max]));
  s.equipped.weapon = c.weapon ?? def.weapon;
  refreshSkills(s);
  return s;
}

export function createLabWorld(config: LabConfig) {
  const c = normalizeLabConfig(config), w = new World(LAB_LEVEL, createLabSave(c), c.seed, { infiniteResources: c.infiniteResources });
  for (let i = 0; i < c.enemyCount; i++) {
    const z = 16 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 3.4;
    const e = w.addEnemy(c.enemyId, { x: 16 + (i >= 3 ? 4 : 0), y: 0, z }, -Math.PI / 2, LAB_LEVEL.rooms.LAB!);
    if (e.def.boss) w.bossActive = e;
    w.alert(e, false);
  }
  w.physics.refresh();
  w.restoreLabResources();
  return w;
}
