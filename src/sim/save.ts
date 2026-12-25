import { z } from 'zod';
import { CLASSES } from '../data/classes';
import { ARMORS, CONSUMABLES, KEYS, MEMORIES, RINGS } from '../data/items';
import { CLOTHS, HAIRS, SKINS } from '../data/look';
import { POINTS } from '../data/placements';
import type { ClassId } from '../data/types';
import { WEAPONS } from '../data/weapons';
import { GIFTS } from '../data/wheel';

export const SAVE_VERSION = 1;
const classId = z.enum(Object.keys(CLASSES) as [ClassId, ...ClassId[]]);
const count = z.number().int().min(0);
/** Só aceita o que existe no jogo: um identificador desconhecido passaria aqui e quebraria a partida depois. */
const known = (list: Record<string, unknown>) => z.string().refine((id) => Object.hasOwn(list, id), 'Identificador desconhecido');
const weapon = known(WEAPONS), armor = known(ARMORS), ring = known(RINGS), gift = known(GIFTS), level = known(POINTS);
const roca = known(Object.fromEntries(Object.values(POINTS).flat().filter((p) => p.kind === 'roca').map((p) => [p.id, p])));
const pick = (list: unknown[]) => count.max(list.length - 1);
const attrs = z.object({ vigor: count, folego: count, forca: count, destreza: count, arcano: count, espirito: count });

export const SaveSchema = z.object({
  version: z.literal(SAVE_VERSION),
  id: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  playtimeMs: z.number().min(0),
  difficulty: z.enum(['jornada', 'descartado']),
  hero: z.object({
    name: z.string().min(1).max(16),
    look: z.object({ skin: pick(SKINS), hair: pick(HAIRS), cloth: pick(CLOTHS) }),
    level: z.number().int().min(1).max(60),
    threads: count,
    attrs,
    classId: classId.nullable(),
    stages: z.partialRecord(classId, z.object({ stage: z.number().int().min(1).max(4), branch: z.string().optional() })),
    skills: z.array(z.string().nullable()).length(4),
    gift: gift.nullable(),
  }),
  gifts: z.record(gift, z.number().int().min(0).max(3)),
  classesFound: z.array(classId),
  wheel: z.object({ rng: z.number().int(), sinceA: count, sinceS: count, classSpins: count, hand: z.array(z.object({ classId, gift })).nullable(), rerolled: z.boolean() }),
  tickets: count,
  items: z.object({
    weapons: z.array(z.object({ id: weapon, plus: z.number().int().min(0).max(8) })),
    armors: z.array(armor), rings: z.array(ring), consumables: z.record(known(CONSUMABLES), count), keys: z.array(known(KEYS)), flaskMax: count,
  }),
  equipped: z.object({ weapon: z.union([z.literal(''), weapon]), armor, rings: z.array(ring.nullable()).length(2), quick: known(CONSUMABLES).nullable() }),
  world: z.object({
    level, checkpoint: roca.nullable(), lit: z.array(roca), opened: z.array(z.string()), looted: z.array(z.string()),
    bossesDown: z.array(z.string()), memories: z.array(known(MEMORIES)),
    bloodstain: z.object({ level, pos: z.tuple([z.number(), z.number(), z.number()]), threads: count }).nullable(),
    flags: z.record(z.string(), z.union([z.boolean(), z.number()])), lap: count,
  }),
  stats: z.object({ deaths: count, parries: count, kills: count }),
});
export type Save = z.infer<typeof SaveSchema>;

export function newSave(id: string, name: string, look: Save['hero']['look'], seed: number, now = new Date().toISOString()): Save {
  return {
    version: SAVE_VERSION, id, createdAt: now, updatedAt: now, playtimeMs: 0, difficulty: 'descartado',
    hero: { name, look, level: 1, threads: 0, attrs: { vigor: 10, folego: 10, forca: 10, destreza: 10, arcano: 10, espirito: 10 }, classId: null, stages: {}, skills: [null, null, null, null], gift: null },
    gifts: {}, classesFound: [],
    wheel: { rng: seed | 0, sinceA: 0, sinceS: 0, classSpins: 0, hand: null, rerolled: false },
    tickets: 0,
    items: { weapons: [], armors: ['arm_trapos'], rings: [], consumables: {}, keys: [], flaskMax: 3 },
    equipped: { weapon: '', armor: 'arm_trapos', rings: [null, null], quick: 'faca' },
    world: { level: 'poco', checkpoint: null, lit: [], opened: [], looted: [], bossesDown: [], memories: [], bloodstain: null, flags: {}, lap: 0 },
    stats: { deaths: 0, parries: 0, kills: 0 },
  };
}

/** Migrações por versão de origem. Vazio enquanto só existir a versão 1. */
const migrations: Record<number, (old: Record<string, unknown>) => Record<string, unknown>> = {};
export function parseSave(data: unknown): Save | null {
  let cur = data as Record<string, unknown> | null;
  for (let guard = 0; cur && typeof cur === 'object' && cur.version !== SAVE_VERSION && guard < 20; guard++) {
    const step = migrations[Number(cur.version)];
    if (!step) return null;
    cur = step(cur);
  }
  const r = SaveSchema.safeParse(cur);
  return r.success ? r.data : null;
}
