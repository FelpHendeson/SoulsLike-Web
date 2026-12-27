import { FIXED, LOOT, POINTS, SCATTER, TRAPS, type Loot, type Point, type PropRule } from '../data/placements';
import { hash, Rng, type V3 } from './math';

export const TILE = 4;
export interface RawRoom { rect: number[]; y?: number; ramp?: number[]; enemies: string[] }
export interface RawLevel { id: string; name: string; spawn: string; boss: string | null; rooms: Record<string, RawRoom>; doors: string[][] }
export type DoorType = 'livre' | 'atalho' | 'chave' | 'segredo' | 'chefe';
export interface Room { id: string; x0: number; z0: number; x1: number; z1: number; y: number; ramp?: { axis: 'x' | 'z'; from: number; to: number }; enemies: string[] }
/** `axis` é a direção em que se atravessa a porta. */
export interface Door { id: string; a: string; b: string; type: DoorType; x: number; z: number; y: number; axis: 'x' | 'z' }
export interface Wall { x: number; z: number; along: 'x' | 'z'; len: 2 | 4; y0: number; y1: number; rooms: string[] }
export interface Prop { id: string; piece: string; room: string; pos: V3; yaw: number; r: number; h: number; breakable: boolean; after?: string }
export interface PlacedLoot extends Loot { pos: V3 }
export interface PlacedPoint extends Point { pos: V3 }
export interface Level {
  id: string; name: string; spawn: string; boss: string | null;
  rooms: Record<string, Room>; doors: Door[]; walls: Wall[]; props: Prop[]; loot: PlacedLoot[]; points: PlacedPoint[];
  traps: { id: string; room: string; pos: V3; half: number; offset: number }[];
}

export const WALL_HEIGHT = 4;
/** Fiadas de parede visíveis acima do piso mais alto. As arenas têm uma a mais. */
const rowsFor = (arena: boolean) => (arena ? 3 : 2);

export function floorAt(room: Room, x: number, z: number): number {
  if (!room.ramp) return room.y;
  const [p, a, b] = room.ramp.axis === 'x' ? [x, room.x0, room.x1] : [z, room.z0, room.z1];
  const t = Math.min(1, Math.max(0, (p - a) / (b - a)));
  return room.ramp.from + (room.ramp.to - room.ramp.from) * t;
}
export function roomAt(level: Level, x: number, z: number, y?: number): Room | undefined {
  for (const id in level.rooms) {
    const r = level.rooms[id]!;
    if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1 && (y === undefined || Math.abs(floorAt(r, x, z) - y) < 2.5)) return r;
  }
  return undefined;
}
/** Ponto dentro da área útil da sala, descontando a espessura das paredes. */
export function inRoom(room: Room, at: readonly [number, number], margin = 0.9): V3 {
  const x = room.x0 + margin + (room.x1 - room.x0 - 2 * margin) * at[0];
  const z = room.z0 + margin + (room.z1 - room.z0 - 2 * margin) * at[1];
  return { x, y: floorAt(room, x, z), z };
}

function sharedEdge(a: Room, b: Room): { axis: 'x' | 'z'; at: number; lo: number; hi: number } | null {
  for (const [p, q] of [[a, b], [b, a]] as const) {
    if (p.x1 === q.x0) { const lo = Math.max(p.z0, q.z0), hi = Math.min(p.z1, q.z1); if (hi > lo) return { axis: 'x', at: p.x1, lo, hi }; }
    if (p.z1 === q.z0) { const lo = Math.max(p.x0, q.x0), hi = Math.min(p.x1, q.x1); if (hi > lo) return { axis: 'z', at: p.z1, lo, hi }; }
  }
  return null;
}

export function buildLevel(raw: RawLevel): Level {
  const rooms: Record<string, Room> = {};
  for (const [id, r] of Object.entries(raw.rooms)) {
    const [x, z, w, d] = r.rect as [number, number, number, number];
    rooms[id] = { id, x0: x * TILE, z0: z * TILE, x1: (x + w) * TILE, z1: (z + d) * TILE, y: r.y ?? 0, enemies: r.enemies };
  }
  const doors: Door[] = raw.doors.map(([a, b, type]) => {
    const e = sharedEdge(rooms[a!]!, rooms[b!]!);
    if (!e) throw new Error(`Porta entre salas que não se encostam: ${a}-${b}`);
    const mid = (e.lo + e.hi) / 2;
    return { id: `${a}-${b}`, a: a!, b: b!, type: type as DoorType, axis: e.axis, x: e.axis === 'x' ? e.at : mid, z: e.axis === 'x' ? mid : e.at, y: 0 };
  });
  // Rampas: a primeira porta da lista marca o lado da altura inicial.
  for (const [id, r] of Object.entries(raw.rooms)) {
    if (!r.ramp) continue;
    const room = rooms[id]!;
    const first = doors.find((d) => d.a === id || d.b === id)!;
    const low = first.axis === 'x' ? first.x === room.x0 : first.z === room.z0;
    const [h0, h1] = r.ramp as [number, number];
    room.ramp = { axis: first.axis, from: low ? h0 : h1, to: low ? h1 : h0 };
    room.y = Math.min(h0, h1);
  }
  for (const d of doors) d.y = floorAt(rooms[d.a]!, d.x, d.z);

  return { id: raw.id, name: raw.name, spawn: raw.spawn, boss: raw.boss, rooms, doors, walls: buildWalls(raw.boss, rooms, doors), ...place(raw.id, rooms, doors) };
}

function buildWalls(arena: string | null, rooms: Record<string, Room>, doors: Door[]): Wall[] {
  // Cada borda vira trechos de 2 m; trechos repetidos por salas vizinhas se fundem em um só.
  const cells = new Map<string, { along: 'x' | 'z'; line: number; s: number; y0: number; y1: number; rooms: string[] }>();
  const add = (room: Room, along: 'x' | 'z', line: number, lo: number, hi: number) => {
    for (let s = lo; s < hi; s += 2) {
      const key = `${along}:${line}:${s}`;
      const [x, z] = along === 'x' ? [s + 1, line] : [line, s + 1];
      const f = floorAt(room, x, z);
      const y0 = Math.floor(f / WALL_HEIGHT) * WALL_HEIGHT;
      const y1 = Math.ceil(f / WALL_HEIGHT) * WALL_HEIGHT + WALL_HEIGHT * rowsFor(room.id === arena);
      const c = cells.get(key);
      if (c) { c.y0 = Math.min(c.y0, y0); c.y1 = Math.max(c.y1, y1); c.rooms.push(room.id); } else cells.set(key, { along, line, s, y0, y1, rooms: [room.id] });
    }
  };
  for (const id in rooms) {
    const r = rooms[id]!;
    add(r, 'x', r.z0, r.x0, r.x1); add(r, 'x', r.z1, r.x0, r.x1);
    add(r, 'z', r.x0, r.z0, r.z1); add(r, 'z', r.x1, r.z0, r.z1);
  }
  const walls: Wall[] = [];
  for (const d of doors) {
    const along = d.axis === 'x' ? 'z' : 'x';
    const [line, mid] = d.axis === 'x' ? [d.x, d.z] : [d.z, d.x];
    let top = 0; const near: string[] = [];
    for (const s of [mid - 2, mid]) {
      const key = `${along}:${line}:${s}`;
      const c = cells.get(key);
      if (c) { top = Math.max(top, c.y1); near.push(...c.rooms); }
      cells.delete(key);
    }
    // Verga: parede por cima do vão.
    const lintel = Math.ceil(d.y / WALL_HEIGHT) * WALL_HEIGHT + WALL_HEIGHT;
    if (top > lintel) walls.push({ x: d.x, z: d.z, along, len: 4, y0: lintel, y1: top, rooms: [...new Set(near)] });
  }
  const sorted = [...cells.values()].sort((a, b) => (a.along < b.along ? -1 : a.along > b.along ? 1 : a.line - b.line || a.s - b.s));
  for (let i = 0; i < sorted.length; i++) {
    const c = sorted[i]!, n = sorted[i + 1];
    const pair = n && n.along === c.along && n.line === c.line && n.s === c.s + 2 && n.y0 === c.y0 && n.y1 === c.y1;
    const len = pair ? 4 : 2, mid = c.s + len / 2;
    walls.push({ along: c.along, len, x: c.along === 'x' ? mid : c.line, z: c.along === 'x' ? c.line : mid, y0: c.y0, y1: c.y1, rooms: [...new Set([...c.rooms, ...(pair ? n.rooms : [])])] });
    if (pair) i++;
  }
  return walls;
}

function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 ? Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}

function place(levelId: string, rooms: Record<string, Room>, doors: Door[]) {
  const loot: PlacedLoot[] = (LOOT[levelId] ?? []).map((l) => ({ ...l, pos: inRoom(rooms[l.room]!, l.at) }));
  const points: PlacedPoint[] = (POINTS[levelId] ?? []).map((p) => ({ ...p, pos: inRoom(rooms[p.room]!, p.at) }));
  const props: Prop[] = [];
  for (const id in rooms) {
    const room = rooms[id]!;
    const rng = new Rng(hash(`${levelId}/${id}`));
    const put = (rule: PropRule, pos: V3, yaw: number, after?: string) => props.push({ id: `${id}#${props.length}`, piece: rule.piece, room: id, pos, yaw, r: rule.r, h: rule.h, breakable: !!rule.breakable, ...(after && { after }) });
    for (const f of FIXED[id] ?? []) put(f, inRoom(room, f.at), 0, f.after);
    const mine = doors.filter((d) => d.a === id || d.b === id);
    const stops = [...loot, ...points].filter((l) => l.room === id).map((l) => l.pos);
    const cx = (room.x0 + room.x1) / 2, cz = (room.z0 + room.z1) / 2;
    for (const rule of SCATTER[id] ?? []) {
      for (let tries = 0; tries < 24; tries++) {
        const m = 0.6 + rule.r, side = Math.floor(rng.next() * 4), t = rng.next();
        const x = side === 0 ? room.x0 + m : side === 1 ? room.x1 - m : room.x0 + m + (room.x1 - room.x0 - 2 * m) * t;
        const z = side === 2 ? room.z0 + m : side === 3 ? room.z1 - m : room.z0 + m + (room.z1 - room.z0 - 2 * m) * t;
        const clearDoors = mine.every((d) => segDist(x, z, d.x, d.z, cx, cz) > 1.5 + rule.r && Math.hypot(d.x - x, d.z - z) > 2.6 + rule.r);
        const clearStops = stops.every((s) => Math.hypot(s.x - x, s.z - z) > rule.r + 1.5);
        const clearProps = props.every((p) => p.room !== id || Math.hypot(p.pos.x - x, p.pos.z - z) > p.r + rule.r + 0.3);
        if (!clearDoors || !clearStops || !clearProps) continue;
        put(rule, { x, y: floorAt(room, x, z), z }, Math.floor(rng.next() * 4) * (Math.PI / 2));
        break;
      }
    }
  }
  const traps = (TRAPS[levelId] ?? []).map((t, i) => ({ id: `${t.room}!${i}`, room: t.room, half: t.half, offset: t.offset, pos: inRoom(rooms[t.room]!, t.at) }));
  return { loot, points, props, traps };
}

/** Caminho de portas entre duas salas; as salas são convexas, então isso basta para a IA. */
export function doorPath(level: Level, from: string, to: string, open: (d: Door) => boolean): Door[] | null {
  if (from === to) return [];
  const prev = new Map<string, { room: string; door: Door }>();
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const d of level.doors) {
      if ((d.a !== cur && d.b !== cur) || !open(d)) continue;
      const next = d.a === cur ? d.b : d.a;
      if (next === from || prev.has(next)) continue;
      prev.set(next, { room: cur, door: d });
      if (next === to) {
        const path: Door[] = [];
        for (let r = to; r !== from;) { const p = prev.get(r)!; path.unshift(p.door); r = p.room; }
        return path;
      }
      queue.push(next);
    }
  }
  return null;
}
