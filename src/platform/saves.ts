import { openDB, type IDBPDatabase } from 'idb';
import { parseSave, type Save } from '../sim/save';

export const SLOTS = [0, 1, 2] as const;
export type Slot = (typeof SLOTS)[number];
export interface SlotInfo { slot: Slot; save: Save | null; broken: boolean; backup: Save | null; raw: unknown }

let db: Promise<IDBPDatabase> | null = null;
const memory = new Map<string, unknown>();
export let persistent = true;
/** Sem IndexedDB (navegação restrita), o jogo roda com o save só na memória e avisa na tela de título. */
async function open(): Promise<IDBPDatabase | null> {
  if (!persistent) return null;
  try { return await (db ??= openDB('soulslike-torres-lab', 1, { upgrade: (d) => { d.createObjectStore('saves'); } })); } catch { persistent = false; return null; }
}
async function get(key: string): Promise<unknown> { const d = await open(); return d ? d.get('saves', key) : memory.get(key); }
async function put(key: string, v: unknown) { const d = await open(); if (d) await d.put('saves', v, key); else memory.set(key, v); }

export async function listSlots(): Promise<SlotInfo[]> {
  return Promise.all(SLOTS.map(async (slot) => {
    const raw = await get(`s${slot}`), save = raw ? parseSave(raw) : null, prev = await get(`b${slot}`);
    return { slot, save, broken: !!raw && !save, backup: prev ? parseSave(prev) : null, raw };
  }));
}
let queue: Promise<void> = Promise.resolve();
/** Grava em fila. A cópia anterior de um save que ainda abre vira a cópia de segurança. */
export function writeSave(slot: Slot, save: Save): Promise<void> {
  const copy = structuredClone({ ...save, updatedAt: new Date().toISOString() });
  queue = queue.then(async () => {
    const old = await get(`s${slot}`);
    if (old && parseSave(old)) await put(`b${slot}`, old);
    await put(`s${slot}`, copy);
  }).catch((e) => console.error('Falha ao gravar', e));
  return queue;
}
export async function eraseSlot(slot: Slot) {
  const d = await open();
  for (const k of [`s${slot}`, `b${slot}`]) if (d) await d.delete('saves', k); else memory.delete(k);
}
