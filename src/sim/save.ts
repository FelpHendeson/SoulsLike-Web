import { z } from 'zod';
import { CLASSES } from '../data/classes';
import type { ClassId } from '../data/types';

export const SAVE_VERSION = 1;
const classId = z.enum(Object.keys(CLASSES) as [ClassId, ...ClassId[]]);
const count = z.number().int().min(0);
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
    look: z.object({ skin: count, hair: count, cloth: count }),
    level: z.number().int().min(1).max(60),
    threads: count,
    attrs,
    classId: classId.nullable(),
    stages: z.partialRecord(classId, z.object({ stage: z.union([z.literal(1), z.literal(2), z.literal(3)]), branch: z.string().optional() })),
    skills: z.array(z.string().nullable()).length(4),
    gift: z.string().nullable(),
  }),
  gifts: z.record(z.string(), z.number().int().min(0).max(3)),
  classesFound: z.array(classId),
  wheel: z.object({ rng: z.number().int(), sinceA: count, sinceS: count, classSpins: count, hand: z.array(z.object({ classId, gift: z.string() })).nullable(), rerolled: z.boolean() }),
  tickets: count,
  items: z.object({
    weapons: z.array(z.object({ id: z.string(), plus: z.number().int().min(0).max(8) })),
    armors: z.array(z.string()), rings: z.array(z.string()), consumables: z.record(z.string(), count), keys: z.array(z.string()), flaskMax: count,
  }),
  equipped: z.object({ weapon: z.string(), armor: z.string(), rings: z.array(z.string().nullable()).length(2), quick: z.string().nullable() }),
  world: z.object({
    level: z.string(), checkpoint: z.string().nullable(), lit: z.array(z.string()), opened: z.array(z.string()), looted: z.array(z.string()),
    bossesDown: z.array(z.string()), memories: z.array(z.string()),
    bloodstain: z.object({ level: z.string(), pos: z.tuple([z.number(), z.number(), z.number()]), threads: count }).nullable(),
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
