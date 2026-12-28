import { BufferAttribute, type BufferGeometry, Color, ConeGeometry, DoubleSide, Euler, Group, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, ShaderMaterial, type Scene, Sprite, SpriteMaterial, AdditiveBlending, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { World } from '../sim/world';
import { floorAt, type Level, type Room, TILE, WALL_HEIGHT, roomAt } from '../sim/level';
import { hash, Rng } from '../sim/math';
import { type BonePiece, ossuaryKit, sceneryKit } from './assets';
import { dungeonMaterial, flameTexture, fogWallMaterial, glowTexture, sceneryMaterial, type SceneryMaterial } from './materials';
import { glow, makeElevator, makeGate, makeItem, makeMeada, makeRoca, makeWheel } from './procedural';

export interface Theme { fog: string; density: number; tint: string; sky: string; ground: string; skyPower: number; sun: string; sunPower: number; torch: string }
/** O jogo de peças novo já tem cor própria: a luz é mais neutra, para o quente das tochas e o frio da sombra aparecerem. */
export const FRESH: Record<string, Partial<Theme>> = {
  laboratorio: { density: 0.009, tint: '#d7d6d2', sky: '#b1bdd2', ground: '#52505a', skyPower: 1.65, sun: '#e5dfd0', sunPower: 3.1 },
  poco: { fog: '#171d30', density: 0.026, tint: '#d3dbe4', sky: '#8fa6cf', ground: '#33254a', skyPower: 1.4, sun: '#cfe0f6', sunPower: 2.9 },
  ossuario: { fog: '#1f332c', density: 0.027, tint: '#eef3d8', sky: '#8fc7a6', ground: '#3d2f48', skyPower: 1.75, sun: '#e6f2cc', sunPower: 3.1, torch: '#ffbe73' },
  patamar: { fog: '#2a2036', tint: '#efe6e4', sky: '#b3a2d2', ground: '#4c3656', skyPower: 1.35, sun: '#ffdfba', sunPower: 3.5, torch: '#ffb273' },
};
export const themeOf = (level: string, old: boolean): Theme => ({ ...THEMES[level]!, ...(old ? {} : FRESH[level]) });
export const THEMES: Record<string, Theme> = {
  laboratorio: { fog: '#242630', density: 0.012, tint: '#bdbab5', sky: '#abb6c9', ground: '#504651', skyPower: 1.5, sun: '#e9dfcd', sunPower: 1.7, torch: '#ffb967' },
  poco: { fog: '#142a30', density: 0.028, tint: '#9fc4c4', sky: '#7fb6c0', ground: '#2c2342', skyPower: 1.15, sun: '#bfe6ea', sunPower: 1.25, torch: '#ffab4d' },
  ossuario: { fog: '#1c2624', density: 0.026, tint: '#c9c4a4', sky: '#8fb8a2', ground: '#302540', skyPower: 1.2, sun: '#e6ecc8', sunPower: 1.3, torch: '#ffb45e' },
  patamar: { fog: '#2a2036', density: 0.02, tint: '#d8c3b4', sky: '#c4a4c8', ground: '#3a2844', skyPower: 1.25, sun: '#ffdcae', sunPower: 1.5, torch: '#ffb866' },
};

/** Onde ficam, na pintura das peças novas, a brasa e o vidro das lanternas: x, y, largura e altura em pixels. */
const EMBER = [1024, 1984, 128, 64] as const, GLASS = [1152, 1856, 128, 128] as const;
/** Paredes especiais do Patamar, da mais perto do morador para a mais longe. */
const TOWN_WALLS: Record<string, string[]> = { H1: ['wall_quilt', 'wall_machine', 'wall_quilt', 'wall_shelf'], H2: ['wall_forge', 'wall_tools', 'wall_tools'], H3: ['wall_quilt', 'wall_shelf'], H4: ['wall_machine', 'wall_machine'], H5: ['wall_shelf', 'wall_shelf', 'wall_quilt'] };
/** Só imagem: o que é alto fica acima da cabeça, e o que é baixo é rente ao piso. Sala, peça, x, y, z e giro. */
const TOWN_DECOR: [string, string, number, number, number, number][] = [
  ['H1', 'floor_medal', 12, 0.015, 12, 0], ['H1', 'tent', 5, 6.1, 5.2, 0.25], ['H1', 'tent', 19, 6.4, 18.6, 0.2], ['H1', 'tent', 5.2, 6.3, 19, -0.3], ['H1', 'tent', 18.8, 6, 5, -0.2],
  ...[4, 12, 20].flatMap((x) => [['H1', 'lanterns', x, 5.3, 8.2, 0], ['H1', 'lanterns', x, 5.3, 16.4, 0]] as [string, string, number, number, number, number][]),
  ['H2', 'lanterns', 30, 5, 7, 0], ['H3', 'tent', -4.6, 5.6, 12.6, 0], ['H3', 'floor_rug', -5.6, 0.02, 10.6, Math.PI / 2], ['H3', 'lanterns', -6, 5, 7.4, 0],
  ['H5', 'tent', 8, 5.6, 28.4, 0], ['H5', 'tent', 15.6, 5.8, 28.2, 0.1], ['H5', 'floor_rug', 8.2, 0.02, 28.4, 0], ['H5', 'lanterns', 12, 4.9, 26.4, 0],
];

/** Salas frias e sem dono: uma tocha só, azul. */
const COLD = ['P13', 'O13'];
/** Quantas prateleiras de crânios cada sala do Ossuário recebe. Nas outras paredes livres, frisos. */
const SHELVES: Record<string, number> = { O1: 1, O2: 3, O3: 4, O5: 4, O7: 5, O9: 3, O10: 2, O11: 6, O13: 2, O14: 2 };

/** `near`: enfeite miúdo, que só aparece da própria sala ou da vizinha. */
interface Chunk { mesh: Mesh; rooms: string[]; near?: boolean }
interface Torch { x: number; y: number; z: number; rooms: string[]; flame: Sprite }

/** Placa das armadilhas: ferro furado, com a moldura clara para se ler de longe. */
const plateMaterial = new ShaderMaterial({
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 vUv; void main(){
    vec2 e = min(vUv, 1.0 - vUv), c = abs(fract(vUv * 6.0) - 0.5); float edge = min(e.x, e.y), hole = smoothstep(0.24, 0.20, length(c));
    vec3 k = mix(vec3(0.045, 0.045, 0.042), vec3(0.004, 0.004, 0.005), hole); k = mix(vec3(0.42, 0.36, 0.24), k, smoothstep(0.028, 0.036, edge)); gl_FragColor = vec4(k, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});

/** Desenha a planta: cada sala vira uma malha só, com a luz das tochas assada nos vértices. */
export class LevelView {
  readonly group = new Group();
  readonly torches: Torch[] = [];
  /** Fornalhas sob as grades da arena: iluminam por baixo e soltam brasa. */
  readonly pits: { x: number; y: number; z: number }[] = [];
  private pitGlow: Mesh | null = null;
  private chunks: Chunk[] = [];
  private props = new Map<string, Mesh>();
  private gates = new Map<string, { obj: Group | Mesh; rooms: string[]; open: number }>();
  private loot = new Map<string, { obj: Group; room: string; chest: boolean }>();
  private rocas: { id: string; view: ReturnType<typeof makeRoca>; room: string; point: World['level']['points'][number] }[] = [];
  private meada = makeMeada();
  private fogWalls: ShaderMaterial[] = [];
  wheel: ReturnType<typeof makeWheel> | null = null;
  private spikes: { mesh: Mesh; room: string; at: number }[] = [];
  private elevators: { obj: Group | Mesh; after?: string; room: string }[] = [];
  private vis = '';

  private readonly mainMaterial: SceneryMaterial;
  private readonly kit: ReturnType<typeof sceneryKit>;
  constructor(scene: Scene, readonly level: Level, private world: World, old = false) {
    this.kit = sceneryKit(old, level.id);
    const { pieces, fresh } = this.kit, theme = themeOf(level.id, !fresh);
    const mat = fresh ? sceneryMaterial(this.kit.map, theme.tint) : dungeonMaterial(this.kit.map, theme.tint);
    this.mainMaterial = mat;
    this.placeTorches();
    if (this.kit.town) this.furnish();
    if (level.id === 'ossuario' && this.kit.fresh) this.shelve();
    const parts = new Map<string, BufferGeometry[]>();
    const add = (rooms: string[], piece: string, x: number, y: number, z: number, yaw = 0, sx = 1, sy = 1, tilt?: Euler) => {
      const key = [...rooms].sort().join('+');
      const g = pieces.get(piece);
      if (!g) throw new Error(`Peça ausente: ${piece}`);
      const c = g.clone();
      const q = new Quaternion().setFromEuler(tilt ?? new Euler(0, yaw, 0));
      c.applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), q, new Vector3(sx, sy, 1)));
      let list = parts.get(key);
      if (!list) parts.set(key, (list = []));
      list.push(c);
    };
    for (const id in level.rooms) this.floor(level.rooms[id]!, add);
    this.walls(add);
    if (fresh) this.masonry(add);
    if (this.pits.length) {
      const g = mergeGeometries(this.pits.map((p) => new PlaneGeometry(3.3, 3.3).rotateX(-Math.PI / 2).translate(p.x, p.y + 0.07, p.z)))!;
      this.pitGlow = new Mesh(g, new MeshBasicMaterial({ map: glowTexture, color: '#ff6a24', transparent: true, depthWrite: false, blending: AdditiveBlending }));
      this.group.add(this.pitGlow);
    }
    for (const [key, list] of parts) {
      const g = mergeGeometries(list)!;
      const rooms = key.split('+');
      this.bakeLight(g, theme, rooms);
      const mesh = new Mesh(g, mat);
      mesh.receiveShadow = true;
      this.chunks.push({ mesh, rooms });
      this.group.add(mesh);
    }
    this.bones(theme);
    for (const p of world.props) {
      if (!pieces.has(p.piece)) continue;
      const g = pieces.get(p.piece)!.clone().applyMatrix4(new Matrix4().compose(new Vector3(p.pos.x, p.pos.y, p.pos.z), new Quaternion().setFromEuler(new Euler(0, p.yaw, 0)), new Vector3(1, 1, 1)));
      this.bakeLight(g, theme, [p.room]);
      const m = new Mesh(g, mat);
      m.receiveShadow = true;
      m.userData.room = p.room;
      this.props.set(p.id, m); this.group.add(m);
    }
    this.doors(mat, theme);
    this.points(mat, theme);
    for (const l of level.loot) {
      if (world.save.world.looted.includes(l.id)) { if (l.chest) this.chest(l.id, l.pos, l.yaw ?? 0, l.room, theme, mat, true); continue; }
      if (l.chest) this.chest(l.id, l.pos, l.yaw ?? 0, l.room, theme, mat, false);
      else { const o = makeItem(l.gives[0]!.type === 'memory' ? '#9FE8FF' : '#F7E3A1'); o.position.set(l.pos.x, l.pos.y, l.pos.z); this.group.add(o); this.loot.set(l.id, { obj: o, room: l.room, chest: false }); }
    }
    this.group.add(this.meada.group);
    if (level.id === 'poco') this.shaft();
    scene.add(this.group);
    this.refresh();
  }
  private floor(r: Room, add: (rooms: string[], piece: string, x: number, y: number, z: number, yaw?: number, sx?: number, sy?: number, tilt?: Euler) => void) {
    const rng = new Rng(hash(`piso/${r.id}`));
    if (r.ramp) {
      const run = r.ramp.axis === 'x' ? r.x1 - r.x0 : r.z1 - r.z0, rise = r.ramp.to - r.ramp.from, a = Math.atan2(rise, run), n = run / TILE;
      const k = Math.hypot(run, rise) / run;
      for (let i = 0; i < n; i++) {
        const x = r.ramp.axis === 'x' ? r.x0 + TILE * (i + 0.5) : (r.x0 + r.x1) / 2, z = r.ramp.axis === 'x' ? (r.z0 + r.z1) / 2 : r.z0 + TILE * (i + 0.5);
        const y = floorAt(r, x, z);
        if (r.ramp.axis === 'x') add([r.id], 'floor_wood_large_dark', x, y, z, 0, k, 1, new Euler(0, 0, a));
        else add([r.id], 'floor_wood_large_dark', x, y, z, 0, 1, 1, new Euler(-a, 0, 0));
        // Travessas: dão leitura de subida sem mudar a colisão.
        for (let s = 0; s < 4; s++) { const o = -1.5 + s; const px = r.ramp.axis === 'x' ? x + o : x, pz = r.ramp.axis === 'x' ? z : z + o; add([r.id], 'barrier_half', px, floorAt(r, px, pz) - 0.98, pz - 1, Math.PI / 2 * (r.ramp.axis === 'x' ? -1 : 0), 1, 1); }
      }
      return;
    }
    if (this.kit.town) {
      const kind = r.id === 'H2' || r.id === 'H4' ? 'floor_plate' : r.id === 'H1' ? '' : 'floor_plank';
      for (let x = r.x0; x < r.x1; x += TILE) for (let z = r.z0; z < r.z1; z += TILE) add([r.id], kind || ((hash(`laje/${x}/${z}`) >>> 0) % 2 ? 'floor_tile_large' : 'floor_tile_b'), x + 2, r.y, z + 2);
      return;
    }
    const dirt = r.id === 'P1' || r.id === 'P13';
    for (let x = r.x0; x < r.x1; x += TILE) for (let z = r.z0; z < r.z1; z += TILE) {
      const v = rng.next();
      const piece = dirt ? (v < 0.3 ? 'floor_dirt_large_rocky' : 'floor_dirt_large') : v < 0.1 ? 'floor_tile_big_grate' : v < 0.2 && r.id !== this.level.boss ? 'floor_dirt_large' : 'floor_tile_large';
      if (this.level.id === 'poco' && r.id === 'P12' && piece === 'floor_tile_big_grate') this.pits.push({ x: x + 2, y: r.y, z: z + 2 });
      const turn = Math.floor(rng.next() * 4) * (Math.PI / 2);
      if (!this.kit.fresh) { add([r.id], piece, x + 2, r.y, z + 2, turn); continue; }
      // As lajes novas emendam entre si, sem girar; quem varia é o desenho.
      const slab = ['floor_tile_large', 'floor_tile_b', 'floor_tile_c'][(hash(`laje/${x}/${z}`) >>> 0) % 3]!;
      add([r.id], dirt || piece === 'floor_tile_big_grate' ? piece : r.id === 'P12' && (hash(`golpe/${x}/${z}`) >>> 0) % 4 === 0 ? 'floor_scar' : slab, x + 2, r.y, z + 2);
    }
  }
  private walls(add: (rooms: string[], piece: string, x: number, y: number, z: number, yaw?: number, sx?: number, sy?: number) => void) {
    const rng = new Rng(hash(`parede/${this.level.id}`));
    for (const w of this.level.walls) {
      const yaw = w.along === 'x' ? 0 : Math.PI / 2;
      for (let y = w.y0, row = 0; y < w.y1; y += WALL_HEIGHT, row++) {
        if (w.len === 2) { const s = w.along === 'x' ? [w.x - 1, w.z] : [w.x, w.z + 1]; add(w.rooms, 'wall_half', s[0]!, y, s[1]!, yaw); continue; }
        const v = rng.next();
        // Nada de nicho ou tábua atrás de tocha.
        const lamp = this.kit.fresh && this.torches.some((t) => Math.hypot(t.x - w.x, t.z - w.z) < 2);
        const rib = this.kit.fresh && !lamp && (hash(`contraforte/${w.x}/${w.z}`) >>> 0) % (w.rooms.includes(this.level.boss ?? '') ? 3 : 6) === 0;
        const piece = rib ? (row > 0 ? 'wall_rib' : 'wall_pillar') : row > 0 || lamp ? 'wall' : v < 0.1 ? 'wall_archedwindow_gated' : v < 0.2 ? 'wall_pillar' : v < 0.28 ? 'wall_scaffold' : v < 0.34 ? 'wall_arched' : 'wall';
        const own = row === 0 ? this.built.get(w) : undefined;
        if (own) { add(w.rooms, own.piece, w.x, y, w.z, own.yaw); continue; }
        if (this.kit.town) { const k = hash(`face/${w.x}/${w.z}/${y}`) >>> 0; add(w.rooms, row > 0 ? (k % 5 === 0 ? 'wall_cogs' : ['wall_up', 'wall_up_b'][k % 2]!) : ['wall', 'wall_b', 'wall_c'][k % 3]!, w.x, y, w.z, yaw + (k & 8 ? Math.PI : 0)); continue; }
        const side = yaw + (rng.next() < 0.5 ? Math.PI : 0), pick = hash(`face/${w.x}/${w.z}/${y}`) >>> 0;
        add(w.rooms, !this.kit.fresh || piece !== 'wall' ? piece : row > 0 ? ['wall_up', 'wall_up_b'][pick % 2]! : ['wall', 'wall_b', 'wall_c'][pick % 3]!, w.x, y, w.z, side);
      }
    }
    // Estandartes e correntes: marcam o caminho principal e a arena.
    for (const t of this.torches) add(t.rooms, 'torch_mounted', t.x, t.y, t.z, (t.flame.userData.yaw as number));
  }
  /** Pilares nas quinas e molduras nas passagens. É só imagem: ficam dentro da espessura das paredes. */
  private masonry(add: (rooms: string[], piece: string, x: number, y: number, z: number, yaw?: number) => void) {
    const corners = new Map<string, { x: number; z: number; y0: number; y1: number; rooms: string[] }>();
    for (const w of this.level.walls) for (const s of [-1, 1]) {
      const x = w.along === 'x' ? w.x + (s * w.len) / 2 : w.x, z = w.along === 'x' ? w.z : w.z + (s * w.len) / 2;
      const rooms = Object.values(this.level.rooms).filter((r) => (x === r.x0 || x === r.x1) && (z === r.z0 || z === r.z1)).map((r) => r.id);
      if (!rooms.length || this.level.doors.some((d) => Math.hypot(d.x - x, d.z - z) < 2.2)) continue;
      const c = corners.get(`${x}/${z}`);
      if (c) { c.y0 = Math.min(c.y0, w.y0); c.y1 = Math.max(c.y1, w.y1); } else corners.set(`${x}/${z}`, { x, z, y0: w.y0, y1: w.y1, rooms });
    }
    for (const c of corners.values()) for (let y = c.y0; y < c.y1; y += WALL_HEIGHT) add(c.rooms, y === c.y0 ? 'pier' : 'pier_up', c.x, y, c.z);
    // A parede falsa não ganha moldura, para não entregar o segredo.
    for (const d of this.level.doors) if (d.type !== 'segredo') add([d.a, d.b], 'door_arch', d.x, d.y, d.z, d.axis === 'x' ? Math.PI / 2 : 0);
    if (this.kit.town) for (const [room, piece, x, y, z, yaw] of TOWN_DECOR) add([room], piece, x, y, z, yaw);
    // Correntes e estandartes ficam acima da cabeça de todos: dão altura sem tapar a luta.
    const arena = this.level.boss ? this.level.rooms[this.level.boss] : undefined;
    if (arena) {
      const cx = (arena.x0 + arena.x1) / 2, cz = (arena.z0 + arena.z1) / 2;
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.3, far = i % 2 ? 0.36 : 0.44; add([arena.id], 'chains', cx + Math.sin(a) * (arena.x1 - arena.x0) * far, arena.y + 7.6 + (i % 3) * 0.9, cz + Math.cos(a) * (arena.z1 - arena.z0) * far, a); }
      if (this.level.id === 'poco') for (const s of [-1, 1]) for (const k of [-1, 1]) { add([arena.id], 'banner', cx + s * 5, arena.y + 7.5, k < 0 ? arena.z0 + 0.5 : arena.z1 - 0.5, k < 0 ? 0 : Math.PI); add([arena.id], 'banner', s < 0 ? arena.x0 + 0.5 : arena.x1 - 0.5, arena.y + 7.5, cz + k * 4, (-s * Math.PI) / 2); }
    }
    if (this.level.id === 'ossuario') return;
    for (const [id, fx, fz] of [['P1', 0.2, 0.28], ['P1', 0.42, 0.75], ['P5', 0.25, 0.3], ['P5', 0.08, 0.4], ['P5', 0.08, 0.59], ['P5', 0.08, 0.78], ['P7', 0.7, 0.4], ['P10', 0.6, 0.4], ['P13', 0.35, 0.4]] as const) { const r = this.level.rooms[id]; if (r) add([id], 'chains', r.x0 + (r.x1 - r.x0) * fx, r.y + 7.4, r.z0 + (r.z1 - r.z0) * fz, fx * 7); }
  }
  /** Paredes do Patamar com móvel embutido, viradas para a sala. */
  private built = new Map<Level['walls'][number], { piece: string; yaw: number }>();
  private hearths: { x: number; y: number; z: number; room: string; glow: Sprite }[] = [];
  private furnish() {
    for (const [id, list] of Object.entries(TOWN_WALLS)) {
      const r = this.level.rooms[id]!, npc = this.level.points.find((p) => p.room === id && p.kind === 'npc')?.pos ?? { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
      const free = this.level.walls.filter((w) => w.rooms.length === 1 && w.rooms[0] === id && w.len === 4 && w.y0 === r.y).sort((a, b) => Math.hypot(a.x - npc.x, a.z - npc.z) - Math.hypot(b.x - npc.x, b.z - npc.z));
      for (const piece of list) {
        const lit = (w: Level['walls'][number]) => this.torches.filter((t) => Math.hypot(t.x - w.x, t.z - w.z) < 2);
        const i = free.findIndex((w) => piece === 'wall_forge' ? w.x === r.x1 : !lit(w).length), w = free.splice(i, 1)[0];
        if (i < 0 || !w) continue;
        const yaw = w.along === 'x' ? (r.z0 + r.z1 > w.z * 2 ? 0 : Math.PI) : r.x0 + r.x1 > w.x * 2 ? Math.PI / 2 : -Math.PI / 2;
        this.built.set(w, { piece, yaw });
        if (piece !== 'wall_forge') continue;
        // A forja já ilumina: a tocha que ficaria na frente dela sai.
        for (const t of lit(w)) { t.flame.removeFromParent(); this.torches.splice(this.torches.indexOf(t), 1); }
        const s = glow('#ff7a2e', 3.4, 0.6); s.position.set(w.x + Math.sin(yaw) * 0.75, w.y0 + 1.1, w.z + Math.cos(yaw) * 0.75);
        this.group.add(s); this.hearths.push({ x: s.position.x, y: w.y0 + 0.4, z: s.position.z, room: id, glow: s });
      }
    }
  }
  private placeTorches() {
    const theme = themeOf(this.level.id, !this.kit.fresh);
    for (const id in this.level.rooms) {
      const r = this.level.rooms[id]!, cold = COLD.includes(id);
      const spots: [number, number, number, number][] = [];
      const doors = this.level.doors.filter((d) => d.a === id || d.b === id);
      const free = (x: number, z: number) => doors.every((d) => Math.hypot(d.x - x, d.z - z) > 2.4);
      const w = r.x1 - r.x0, d = r.z1 - r.z0, gap = 8;
      const nx = Math.max(1, Math.round(w / gap)), nz = Math.max(1, Math.round(d / gap));
      for (let i = 0; i < nx; i++) { const x = r.x0 + (w * (i + 0.5)) / nx; spots.push([x, r.z0 + 0.5, 0, 0], [x, r.z1 - 0.5, Math.PI, 0]); }
      if (d > 8) for (let i = 0; i < nz; i++) { const z = r.z0 + (d * (i + 0.5)) / nz; spots.push([r.x0 + 0.5, z, Math.PI / 2, 0], [r.x1 - 0.5, z, -Math.PI / 2, 0]); }
      const rng = new Rng(hash(`tocha/${id}`));
      for (const [x, z, yaw] of spots) {
        if (!free(x, z) || (this.level.id !== 'laboratorio' && spots.length > 4 && rng.next() < 0.35 && !(this.kit.fresh && id === this.level.boss)) || (cold && this.torches.some((t) => t.rooms[0] === id))) continue;
        const y = floorAt(r, x, z) + 2.35;
        const flame = new Sprite(new SpriteMaterial({ map: flameTexture, color: cold ? '#8fd0ff' : theme.torch, blending: AdditiveBlending, depthWrite: false, transparent: true }));
        flame.scale.set(0.55, 0.85, 1);
        flame.position.set(x + Math.sin(yaw) * 0.42, y + (this.kit.fresh ? 0.66 : 0.85), z + Math.cos(yaw) * 0.42);
        flame.userData = { yaw, cold };
        this.group.add(flame);
        this.torches.push({ x, y, z, rooms: [id], flame });
      }
    }
  }
  /** Luz quente das tochas e escuridão nos cantos, por vértice. Só conta tocha da própria sala. */
  private bakeLight(g: BufferGeometry, theme: Theme, rooms: string[], bone = false) {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), out = new Float32Array(p.count * 3);
    const fire = new Color('#ff5a1e'), pits = this.pits.length && rooms.includes('P12') ? this.pits : this.hearths.filter((h) => rooms.includes(h.room));
    const warm = new Color(theme.torch), cold = new Color('#5f9bd6');
    const lights = this.torches.filter((t) => t.rooms.some((r) => rooms.includes(r) || this.level.doors.some((d) => (d.a === r && rooms.includes(d.b)) || (d.b === r && rooms.includes(d.a)))));
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      let r = 0, gg = 0, b = 0;
      for (const t of lights) {
        const f = t.flame.position, dx = f.x - x, dy = f.y - y, dz = f.z - z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > 90) continue;
        const d = Math.sqrt(d2), ndl = Math.max(0.12, (n.getX(i) * dx + n.getY(i) * dy + n.getZ(i) * dz) / d);
        const k = (ndl * 3.4) / (1 + d2 * 0.32) * (1 - d2 / 90);
        const c = t.flame.userData.cold ? cold : warm;
        r += c.r * k; gg += c.g * k; b += c.b * k;
      }
      // As lanternas do varal iluminam de cima, com alcance maior e mais fraco.
      if (this.kit.town) for (const [room, piece, lx, ly, lz] of TOWN_DECOR) {
        if (piece !== 'lanterns' || !rooms.includes(room)) continue;
        const dx = lx + Math.max(-3, Math.min(3, x - lx)) - x, dy = ly - 1.3 - y, dz = lz - z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > 80) continue;
        const k = (Math.max(0.1, (n.getX(i) * dx + n.getY(i) * dy + n.getZ(i) * dz) / Math.sqrt(d2 + 0.01)) * 1.15) / (1 + d2 * 0.09) * (1 - d2 / 80);
        r += k; gg += k * 0.8; b += k * 0.52;
      }
      // A pintura nova já é clara: perto da tocha a luz satura devagar, sem estourar.
      if (this.kit.fresh) { const m = 1.05 / (1 + Math.max(r, gg, b) * 0.4); r *= m; gg *= m; b *= m; }
      for (const t of pits) { const d2 = (t.x - x) ** 2 + (t.z - z) ** 2 + (t.y + 0.7 - y) ** 2; if (d2 > 42) continue; const k = (Math.max(0.35, n.getY(i)) * 1.5) / (0.6 + d2 * 0.42) * (1 - d2 / 42); r += fire.r * k; gg += fire.g * k; b += fire.b * k; }
      out[i * 3] = r; out[i * 3 + 1] = gg; out[i * 3 + 2] = b;
    }
    g.setAttribute('aBaked', new BufferAttribute(out, 3));
    if (bone) this.shadeCorners(g, rooms); else if (this.kit.fresh) { this.shadeCorners(g, rooms); this.kindle(g); }
  }
  /** Brasa e vidro de lanterna têm luz própria: quem usa essas partes da pintura fica claro em qualquer lugar. */
  private kindle(g: BufferGeometry) {
    const uv = g.getAttribute('uv'), lit = g.getAttribute('aBaked'), ao = g.getAttribute('aAO'), spots = this.kit.town ? [EMBER, GLASS] : [EMBER];
    for (let i = 0; i < uv.count; i++) for (const [x, y, w, h] of spots) { const u = uv.getX(i) * 2048, v = uv.getY(i) * 2048; if (u > x && u < x + w && v > y && v < y + h) { lit.setXYZ(i, 2.3, 1.8, 1.2); ao.setX(i, 1); } }
  }
  /** Escurece o encontro de piso e parede e o alto das paredes, e varia o tom em manchas largas, para o desenho não se repetir. */
  private shadeCorners(g: BufferGeometry, rooms: string[]) {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), ao = g.getAttribute('aAO'), rs = rooms.map((r) => this.level.rooms[r]!);
    const ease = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = rs.find((q) => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1) ?? rs[0]!, up = y - floorAt(r, Math.min(r.x1, Math.max(r.x0, x)), Math.min(r.z1, Math.max(r.z0, z)));
      let k = ao.getX(i);
      if (up < 0.12 && n.getY(i) > 0.6) k *= 0.5 + 0.5 * ease(0.2, 1.7, Math.min(x - r.x0, r.x1 - x, z - r.z0, r.z1 - z));
      else if (Math.abs(n.getY(i)) < 0.6) k *= (0.72 + 0.28 * ease(0, 1.3, up)) * (1 - 0.62 * ease(3.6, 8.5, up));
      k *= 0.9 + 0.13 * Math.sin(x * 0.61 + Math.sin(z * 0.43) * 1.7) * Math.sin(z * 0.53 + Math.sin(x * 0.37) * 1.9 + y * 0.4);
      ao.setX(i, Math.min(1, k));
    }
  }
  private doors(mat: SceneryMaterial, theme: Theme) {
    for (const d of this.level.doors) {
      const yaw = d.axis === 'x' ? Math.PI / 2 : 0, rooms = [d.a, d.b];
      if (d.type === 'atalho' || d.type === 'chave') {
        const g = this.kit.fresh ? this.stand('grade', d, yaw, d.a, theme, mat) : makeGate(); g.position.set(d.x, d.y, d.z); g.rotation.y = yaw;
        this.group.add(g); this.gates.set(d.id, { obj: g, rooms, open: 0 });
      } else if (d.type === 'segredo') {
        const g = this.kit.pieces.get('wall_cracked')!.clone().applyMatrix4(new Matrix4().makeRotationY(yaw).setPosition(d.x, d.y, d.z));
        this.bakeLight(g, theme, rooms);
        const m = new Group(), r = this.level.rooms[d.a]!, cold = glow('#5f9bd6', 2.2, 0.4);
        // Luz fria escapando pelo pé da parede, do lado de quem ainda não sabe.
        cold.position.set(d.x + (d.axis === 'x' ? Math.sign((r.x0 + r.x1) / 2 - d.x) * 0.7 : 0), d.y + 0.35, d.z + (d.axis === 'z' ? Math.sign((r.z0 + r.z1) / 2 - d.z) * 0.7 : 0));
        m.add(new Mesh(g, mat), cold);
        this.group.add(m); this.gates.set(d.id, { obj: m, rooms, open: 0 });
      } else if (d.type === 'chefe') {
        const fm = fogWallMaterial(), m = new Mesh(new PlaneGeometry(4, 4.2), fm);
        m.position.set(d.x, d.y + 2.1, d.z); m.rotation.y = yaw;
        this.fogWalls.push(fm);
        this.group.add(m); this.gates.set(d.id, { obj: m, rooms, open: 0 });
      }
    }
  }
  private chest(id: string, pos: { x: number; y: number; z: number }, yaw: number, room: string, theme: Theme, mat: SceneryMaterial, looted: boolean) {
    const g = this.kit.pieces.get(looted ? 'chest' : 'chest_gold')!.clone().applyMatrix4(new Matrix4().makeRotationY((yaw * Math.PI) / 180).setPosition(pos.x, pos.y, pos.z));
    this.bakeLight(g, theme, [room]);
    const o = new Group();
    o.add(new Mesh(g, mat));
    if (!looted) { const s = glow('#FFC24A', 2.6, 0.45); s.position.set(pos.x, pos.y + 1, pos.z); o.add(s); }
    this.group.add(o);
    this.loot.set(id, { obj: o, room, chest: true });
  }
  /** Peça solta que se mexe ou aparece depois: a luz é assada no lugar dela, e a malha fica na origem. */
  private stand(piece: string, at: { x: number; y: number; z: number }, yaw: number, room: string, theme: Theme, mat: SceneryMaterial, scale = 1): Mesh {
    const place = new Matrix4().compose(new Vector3(at.x, at.y, at.z), new Quaternion().setFromEuler(new Euler(0, yaw, 0)), new Vector3(scale, scale, scale)), g = this.kit.pieces.get(piece)!.clone().applyMatrix4(place);
    this.bakeLight(g, theme, [room]);
    const m = new Mesh(g.applyMatrix4(place.invert()), mat);
    m.receiveShadow = true; m.castShadow = true;
    return m;
  }
  private points(mat: SceneryMaterial, theme: Theme) {
    for (const p of this.level.points) {
      const yaw = ((p.yaw ?? 0) * Math.PI) / 180;
      if (p.kind === 'roca') {
        const big = this.level.id === 'patamar', v = makeRoca(big, this.kit.fresh ? [this.stand('roca_base', p.pos, yaw, p.room, theme, mat, big ? 1.35 : 1), this.stand('roca_roda', { ...p.pos, y: p.pos.y + 1.45 }, yaw, p.room, theme, mat, big ? 1.35 : 1)] : undefined);
        v.group.position.set(p.pos.x, p.pos.y, p.pos.z); v.group.rotation.y = yaw;
        this.group.add(v.group); this.rocas.push({ id: p.id, view: v, room: p.room, point: p });
      } else if (p.kind === 'wheel') {
        const hub = { ...p.pos, y: p.pos.y + 2.2 };
        this.wheel = makeWheel(1.7, false, this.kit.town ? [this.stand('roda_base', hub, yaw, p.room, theme, mat), this.stand('roda_aro', hub, yaw, p.room, theme, mat)] : undefined);
        this.wheel.group.position.set(p.pos.x, p.pos.y + 2.2, p.pos.z); this.wheel.group.rotation.y = yaw;
        this.group.add(this.wheel.group);
      } else if (p.kind === 'elevator') {
        const e = this.kit.fresh ? this.stand('elevador', p.pos, yaw, p.room, theme, mat) : makeElevator(); e.position.set(p.pos.x, p.pos.y, p.pos.z); e.rotation.y = yaw;
        this.group.add(e); this.elevators.push({ obj: e, after: p.afterBoss, room: p.room });
      }
    }
  }
  private get bossDown() { const boss = this.level.boss && this.level.rooms[this.level.boss]!.enemies[0]!.replace('CHEFE ', ''); return !!boss && this.world.save.world.bossesDown.includes(boss); }
  /** O Ossuário por cima do jogo de peças comum: prateleiras de crânios, paredes de fichas, velas, lustres e o balcão. */
  private bones(theme: Theme) {
    const kit = this.level.id === 'ossuario' ? ossuaryKit() : null;
    if (!kit || !this.kit.fresh) { if (this.level.traps.length) this.plainSpikes(); return; }
    const mat = sceneryMaterial(kit.map, '#fff6e0', true), lists = new Map<string, BufferGeometry[]>(), rng = new Rng(hash('ossos'));
    const put = (room: string, piece: BonePiece, x: number, y: number, z: number, turn: Euler | number = 0, scale = 1) => {
      const g = kit.pieces.get(piece)!.clone().applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(typeof turn === 'number' ? new Euler(0, turn, 0) : turn), new Vector3(scale, scale, scale)));
      const list = lists.get(room); if (list) list.push(g); else lists.set(room, [g]);
    };
    const candles = (room: string, x: number, y: number, z: number, n: number, spread: number) => { for (let i = 0; i < n; i++) { const a = rng.next() * 6.3, d = Math.sqrt(rng.next()) * spread, s = 0.8 + rng.next() * 0.9, cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d; put(room, 'vela', cx, y, cz, a, s); put(room, 'chama', cx, y, cz, a, s); } };
    for (const w of this.level.walls) {
      const room = w.rooms[0]!, r = this.level.rooms[room]!;
      if (w.rooms.length > 1 || w.y0 > r.y + 0.1 || w.len !== 4) continue;
      const yaw = w.along === 'x' ? (r.z0 + r.z1 > w.z * 2 ? 0 : Math.PI) : r.x0 + r.x1 > w.x * 2 ? Math.PI / 2 : -Math.PI / 2;
      const at = (side: number, out: number): [number, number] => [w.x + Math.cos(yaw) * side + Math.sin(yaw) * out, w.z - Math.sin(yaw) * side + Math.cos(yaw) * out];
      if (room === 'O12') {
        // Paredes de fichas: cada osso contado deixou a sua.
        for (let k = 0; k < 10; k++) for (let row = 0; row < 5; row++) { if (rng.next() < 0.1) continue; const [x, z] = at(-1.8 + k * 0.4 + (row % 2) * 0.2, 0.55 + rng.next() * 0.03); put(room, 'ficha', x, w.y0 + 0.8 + row * 0.5 + rng.next() * 0.08, z, new Euler(0, yaw + (rng.next() - 0.5) * 0.3, (rng.next() - 0.5) * 0.35), 1.2 + rng.next() * 0.35); }
        continue;
      }
      const what = this.shelved.get(w);
      if (!what) continue;
      if (what === 'friso') { const [x, z] = at(0, 0.4); put(room, 'mural', x, w.y0 + 0.75 + (r.id === this.level.boss ? 0.5 : 0), z, yaw); continue; }
      const [x, z] = at(0, 0.42); put(room, 'nicho', x, w.y0, z, yaw);
      for (const y of [0.655, 1.315, 1.975]) for (let k = 0; k < 8; k++) {
        const dice = rng.next(), [sx, sz] = at(-1.5 + k * 0.43 + (rng.next() - 0.5) * 0.08, 0.6);
        if (dice < 0.72) put(room, 'caveira', sx, w.y0 + y, sz, yaw + (rng.next() - 0.5) * 0.7, 1.15 + rng.next() * 0.3);
        else if (dice < 0.84) candles(room, sx, w.y0 + y, sz, 1, 0.05);
      }
    }
    for (const r of Object.values(this.level.rooms)) {
      if (r.ramp || r.id === 'O12') continue;
      const w = r.x1 - r.x0, d = r.z1 - r.z0, arena = r.id === this.level.boss, big = !arena && w * d > 100;
      // Velas e ossos nos cantos: longe do caminho e sem colisão que surpreenda.
      for (const [sx, sz] of [[0, 0], [0, 1], [1, 0], [1, 1]] as const) {
        const x = sx ? r.x1 - 0.95 : r.x0 + 0.95, z = sz ? r.z1 - 0.95 : r.z0 + 0.95;
        if (this.level.doors.some((q) => Math.hypot(q.x - x, q.z - z) < 2.6)) continue;
        candles(r.id, x, r.y + 0.02, z, 4, 0.34);
        for (let i = 0; i < 3; i++) put(r.id, 'caveira', x + (rng.next() - 0.5) * 0.7, r.y + (i === 2 ? 0.16 : 0.01), z + (rng.next() - 0.5) * 0.7, rng.next() * 6.3, 1.2);
        for (let i = 0; i < 2; i++) put(r.id, 'femur', x + (rng.next() - 0.5) * 0.9, r.y + 0.05 + i * 0.02, z + (rng.next() - 0.5) * 0.9, new Euler(Math.PI / 2, 0, rng.next() * 6.3), 0.95);
      }
      const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
      if (big) { put(r.id, 'lustre', cx, r.y + 4.7, cz, rng.next()); if (w > 18) for (const s of [-1, 1]) put(r.id, 'lustre', cx + s * w * 0.28, r.y + 5.2, cz + s * d * 0.12, rng.next(), 0.8); }
      // Varais de fichas, acima da cabeça: um nome para cada osso.
      if (!arena && w * d > 60) for (const f of w * d > 200 ? [0.3, 0.7] : [0.5]) {
        const long = w >= d, len = (long ? w : d) - 2, n = Math.floor(len / 0.75);
        for (let i = 0; i <= n; i++) { const t = i / n, sag = 4.15 - 0.95 * 4 * t * (1 - t), side = (long ? r.z0 + d * f : r.x0 + w * f) + (rng.next() - 0.5) * 0.1, along = (long ? r.x0 : r.z0) + 1 + len * t; put(r.id, 'ficha', long ? along : side, r.y + sag, long ? side : along, new Euler(0, (long ? 0 : Math.PI / 2) + (rng.next() - 0.5) * 0.9, (rng.next() - 0.5) * 0.3), 1.5); }
      }
      if (!arena) continue;
      put(r.id, 'lustre', cx, r.y + 7.2, cz, 0, 3.1);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.5; put(r.id, 'lustre', cx + Math.cos(a) * 8.6, r.y + 5.8 + (i % 2) * 0.8, cz + Math.sin(a) * 8.6, a, 0.9); }
      // O piso é um rosário: contas de fichas e um fêmur por dezena, rentes ao chão.
      for (let i = 0; i < 60; i++) { const a = (i / 60) * 6.283; if (i % 6) put(r.id, 'ficha', cx + Math.cos(a) * 9.2, r.y + 0.05, cz + Math.sin(a) * 9.2, new Euler(-Math.PI / 2, 0, -a), 1.5); else for (const s of [0, 0.42]) put(r.id, 'femur', cx + Math.cos(a) * (9.0 + s), r.y + 0.035, cz + Math.sin(a) * (9.0 + s), new Euler(Math.PI / 2, 0, a), 1.3); }
    }
    const desk = this.level.props.find((p) => p.piece === 'balcao');
    if (desk) { const { x, y, z } = desk.pos; put('O1', 'balcao', x, y, z); put('O1', 'placa', x, y + 2.95, z - 0.24); candles('O1', x + 1.35, y + 1.13, z + 0.05, 2, 0.12); put('O1', 'cranio', x + 0.35, y + 1.13, z + 0.05, 0.3, 1.2); }
    for (const [room, list] of lists) {
      const g = mergeGeometries(list)!; this.bakeLight(g, theme, [room], true);
      const m = new Mesh(g, mat); m.receiveShadow = true; this.chunks.push({ mesh: m, rooms: [room], near: true }); this.group.add(m);
    }
    // Armadilhas: a placa escura fica sempre à vista; os espinhos sobem com a regra.
    this.level.traps.forEach((t, at) => {
      const list: BufferGeometry[] = [], n = 6;
      for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) list.push(kit.pieces.get('prego')!.clone().applyMatrix4(new Matrix4().makeTranslation(t.pos.x + ((i + 0.5) / n - 0.5) * t.half * 1.9, t.pos.y, t.pos.z + ((k + 0.5) / n - 0.5) * t.half * 1.9)));
      const g = mergeGeometries(list)!; this.bakeLight(g, theme, [t.room], true);
      this.trap(new Mesh(g, mat), t, at);
    });
  }
  /** Paredes livres do Ossuário: umas viram prateleira, outras ganham friso. Sorteadas antes, para a parede atrás ser lisa. */
  private shelved = new Map<Level['walls'][number], 'nicho' | 'friso'>();
  private shelve() {
    const rng = new Rng(hash('prateleiras')), left: Record<string, number> = { ...SHELVES };
    for (const w of this.level.walls) {
      const room = w.rooms[0]!, r = this.level.rooms[room]!;
      if (w.rooms.length > 1 || w.y0 > r.y + 0.1 || w.len !== 4 || r.ramp || room === 'O12' || (room === 'O1' && w.along === 'x' && w.z === r.z0)) continue;
      if (this.torches.some((t) => Math.hypot(t.x - w.x, t.z - w.z) < 1.6) || this.level.props.some((p) => p.h > 1.2 && Math.hypot(p.pos.x - w.x, p.pos.z - w.z) < 2.2)) continue;
      const shelf = (left[room] ?? 0) > 0 && rng.next() < 0.55;
      if (shelf) left[room]!--;
      this.shelved.set(w, shelf ? 'nicho' : 'friso');
      this.built.set(w, { piece: ['wall', 'wall_b', 'wall_c'][Math.floor(rng.next() * 3)]!, yaw: w.along === 'x' ? (r.z0 + r.z1 > w.z * 2 ? 0 : Math.PI) : r.x0 + r.x1 > w.x * 2 ? Math.PI / 2 : -Math.PI / 2 });
    }
  }
  private plainSpikes() {
    this.level.traps.forEach((t, at) => { const list: BufferGeometry[] = []; for (let i = 0; i < 36; i++) list.push(new ConeGeometry(0.06, 0.62, 5).translate(t.pos.x + (((i % 6) + 0.5) / 6 - 0.5) * t.half * 1.9, t.pos.y + 0.31, t.pos.z + ((Math.floor(i / 6) + 0.5) / 6 - 0.5) * t.half * 1.9)); this.trap(new Mesh(mergeGeometries(list)!, new MeshBasicMaterial({ color: '#cfc6ab' })), t, at); });
  }
  private trap(spikes: Mesh, t: Level['traps'][number], at: number) {
    const plate = new Mesh(new PlaneGeometry(t.half * 2, t.half * 2).rotateX(-Math.PI / 2).translate(t.pos.x, t.pos.y + 0.045, t.pos.z), plateMaterial);
    this.chunks.push({ mesh: plate, rooms: [t.room] });
    spikes.position.y = -0.6; this.spikes.push({ mesh: spikes, room: t.room, at });
    this.group.add(plate, spikes);
  }
  /** Luz do alçapão, bem longe lá em cima. */
  private shaft() {
    const r = this.level.rooms.P1!;
    const m = new Mesh(new ConeGeometry(3.4, 22, 24, 1, true), new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
      vertexShader: 'varying float h; varying vec3 n; varying vec3 v; void main(){ h = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.0); n = normalize(normalMatrix * normal); v = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying float h; varying vec3 n; varying vec3 v; void main(){ float e = pow(abs(dot(n, v)), 1.6); gl_FragColor = vec4(vec3(0.75, 0.93, 0.95), e * 0.2 * smoothstep(0.0, 0.15, h) * smoothstep(1.0, 0.5, h)); }',
    }));
    m.position.set(r.x0 + 5, 11, (r.z0 + r.z1) / 2);
    m.userData.room = 'P1';
    this.group.add(m);
  }

  breakProp(id: string) { const m = this.props.get(id); if (m) { m.removeFromParent(); m.geometry.dispose(); this.props.delete(id); } }
  private sight = new Map<string, Set<string>>();
  /** Salas com alguma linha livre até a sala dada, na planta. Portas contam como vão; parede falsa, só depois de aberta. */
  private seenFrom(id: string): Set<string> {
    const cached = this.sight.get(id);
    if (cached) return cached;
    const spots = (r: Room) => { const out: [number, number][] = []; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) out.push([r.x0 + 0.6 + ((r.x1 - r.x0 - 1.2) * i) / 4, r.z0 + 0.6 + ((r.z1 - r.z0 - 1.2) * j) / 4]); return out; };
    const shut = this.level.doors.filter((d) => d.type === 'segredo' && !this.world.isOpen(d));
    const lines = [...this.level.walls.filter((w) => w.len === 2 || !this.level.doors.some((d) => d.x === w.x && d.z === w.z)).map((w) => ({ x: w.x, z: w.z, along: w.along, half: w.len / 2 })), ...shut.map((d) => ({ x: d.x, z: d.z, along: d.axis === 'x' ? 'z' as const : 'x' as const, half: 2 }))];
    const clear = (ax: number, az: number, bx: number, bz: number) => {
      for (const l of lines) {
        const [p0, p1, q0, q1, line, mid] = l.along === 'x' ? [az, bz, ax, bx, l.z, l.x] : [ax, bx, az, bz, l.x, l.z];
        if ((p0 - line) * (p1 - line) >= 0) continue;
        const q = q0 + ((q1 - q0) * (line - p0)) / (p1 - p0);
        if (Math.abs(q - mid) < l.half) return false;
      }
      return true;
    };
    const from = this.level.rooms[id]!, mine = spots(from), out = new Set([id]);
    for (const d of this.level.doors) if (d.a === id || d.b === id) out.add(d.a === id ? d.b : d.a);
    for (const other in this.level.rooms) {
      if (out.has(other)) continue;
      const theirs = spots(this.level.rooms[other]!);
      if (mine.some(([ax, az]) => theirs.some(([bx, bz]) => Math.hypot(ax - bx, az - bz) < 46 && clear(ax, az, bx, bz)))) out.add(other);
    }
    this.sight.set(id, out);
    return out;
  }
  /** Mostra só o que dá para ver da sala do jogador e da sala em que está a câmera. */
  setRoom(room: string, camera?: string) {
    const near = new Set([...this.seenFrom(room), ...(camera && camera !== room ? this.seenFrom(camera) : [])]);
    const key = `${room}/${camera}:${[...near].join()}`;
    if (key === this.vis) return;
    this.vis = key;
    const show = (r: string[]) => r.some((x) => near.has(x));
    const close = new Set([room, camera ?? room]); for (const d of this.level.doors) { if (d.a === room || d.a === camera) close.add(d.b); if (d.b === room || d.b === camera) close.add(d.a); }
    for (const c of this.chunks) c.mesh.visible = c.near ? near.has(c.rooms[0]!) && close.has(c.rooms[0]!) : show(c.rooms);
    for (const m of this.props.values()) m.visible = near.has(m.userData.room as string);
    for (const t of this.torches) t.flame.visible = show(t.rooms);
    for (const g of this.gates.values()) g.obj.visible = show(g.rooms) && g.open < 1;
    this.visible = near;
  }
  visible = new Set<string>();
  refresh() { this.vis = ''; this.sight.clear(); this.setRoom(this.world.room.id); }

  update(dt: number, time: number, eye: { x: number; z: number }) {
    if (this.pitGlow) { this.pitGlow.visible = this.visible.has('P12'); (this.pitGlow.material as MeshBasicMaterial).opacity = 0.62 + 0.14 * Math.sin(time * 1.9) + 0.06 * Math.sin(time * 7.3); }
    const w = this.world, s = w.save.world;
    this.setRoom(w.room.id, roomAt(this.level, eye.x, eye.z)?.id);
    for (const t of this.torches) if (t.flame.visible) { const f = 1 + Math.sin(time * 11 + t.x * 3) * 0.07 + Math.sin(time * 17 + t.z) * 0.06; t.flame.scale.set(0.55 * (2 - f), 0.85 * f, 1); }
    for (const l of this.level.loot) {
      const v = this.loot.get(l.id);
      if (!v) continue;
      const got = s.looted.includes(l.id);
      v.obj.visible = this.visible.has(l.room) && (v.chest || !got);
      if (v.chest && got && v.obj.children.length > 1) v.obj.children[1]!.visible = false;
      if (!v.chest) v.obj.children[1]!.scale.setScalar(1.8 + Math.sin(time * 3 + l.pos.x) * 0.35);
    }
    for (const d of this.level.doors) {
      const g = this.gates.get(d.id);
      if (!g) continue;
      const boss = d.type === 'chefe';
      const open = boss ? this.bossDown && !w.bossActive : w.isOpen(d);
      if (open && g.open < 1) {
        g.open = Math.min(1, g.open + dt / (d.type === 'segredo' ? 0.05 : 1.1));
        if (d.type === 'atalho' || d.type === 'chave') g.obj.position.y = d.y + g.open * 3.8;
        if (g.open >= 1) { g.obj.visible = false; if (d.type === 'segredo') this.refresh(); }
      }
    }
    for (const x of this.spikes) {
      x.mesh.visible = this.visible.has(x.room);
      const rise = w.trapRise(w.traps[x.at]!), want = rise * 0.62 - 0.6;
      x.mesh.position.y += (want - x.mesh.position.y) * Math.min(1, dt * (rise > 0.9 ? 40 : 9));
    }
    for (const f of this.fogWalls) f.uniforms.time!.value = time;
    for (const r of this.rocas) {
      const on = !r.point.afterBoss || s.bossesDown.includes(r.point.afterBoss), lit = s.lit.includes(r.id);
      r.view.group.visible = on && this.visible.has(r.room);
      r.view.thread.visible = r.view.light.visible = lit;
      if (lit) { r.view.wheel.rotation.z -= dt * 0.9; r.view.light.scale.setScalar((3.2 + Math.sin(time * 2) * 0.3)); }
    }
    for (const e of this.elevators) e.obj.visible = (!e.after || s.bossesDown.includes(e.after)) && this.visible.has(e.room);
    if (this.wheel) { this.wheel.group.visible = this.visible.has('H3'); if (this.kit.town) this.wheel.spin.rotation.z = Math.sin(time * 0.7) * 0.035 + Math.sin(time * 1.9) * 0.012; else this.wheel.spin.rotation.z -= dt * 0.12; }
    for (const h of this.hearths) { h.glow.visible = this.visible.has(h.room); h.glow.scale.setScalar(3.3 + Math.sin(time * 2.3) * 0.25 + Math.sin(time * 9.1) * 0.12); }
    const b = s.bloodstain;
    this.meada.group.visible = !!b && b.level === this.level.id;
    if (b) { this.meada.group.position.set(...b.pos); this.meada.ball.rotation.y += dt * 1.4; this.meada.ball.position.y = 0.7 + Math.sin(time * 2) * 0.08; }
  }
  dispose() {
    this.group.removeFromParent();
    this.mainMaterial.dispose();
    for (const t of this.torches) t.flame.material.dispose();
    this.group.traverse((o) => { const m = o as Mesh; if (m.isMesh && m.geometry && !m.userData.shared) m.geometry.dispose(); });
  }
}
