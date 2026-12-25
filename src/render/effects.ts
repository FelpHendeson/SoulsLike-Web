import { AdditiveBlending, BufferAttribute, BufferGeometry, CircleGeometry, Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, NormalBlending, PlaneGeometry, Points, Quaternion, RingGeometry, type Scene, ShaderMaterial, Sprite, SpriteMaterial, type Vector3Like, TorusGeometry, Vector3, CylinderGeometry, OctahedronGeometry } from 'three';
import type { HitShape, ProjectileLook } from '../data/types';
import { blazeTexture, crackTexture, dangerMaterial, glowTexture, impactTexture, slashMaterial } from './materials';
import { weapons } from './assets';
import { glow } from './procedural';

const MAX = 700;
/** Partículas em um só desenho; as vagas são reaproveitadas em roda. */
class Particles {
  readonly points: Points;
  private pos = new Float32Array(MAX * 3); private vel = new Float32Array(MAX * 3); private col = new Float32Array(MAX * 4);
  private size = new Float32Array(MAX); private life = new Float32Array(MAX); private max = new Float32Array(MAX); private grav = new Float32Array(MAX);
  private at = 0;
  budget = 1;
  constructor() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage));
    g.setAttribute('aColor', new BufferAttribute(this.col, 4).setUsage(DynamicDrawUsage));
    g.setAttribute('aSize', new BufferAttribute(this.size, 1).setUsage(DynamicDrawUsage));
    this.points = new Points(g, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { map: { value: glowTexture }, scale: { value: 600 } },
      vertexShader: 'attribute vec4 aColor; attribute float aSize; varying vec4 vC; uniform float scale; void main(){ vC = aColor; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = min(96.0, aSize * scale / -mv.z); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D map; varying vec4 vC; void main(){ gl_FragColor = vec4(vC.rgb, vC.a * texture2D(map, gl_PointCoord).a); }',
    }));
    this.points.frustumCulled = false;
  }
  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, c: Color, size: number, life: number, grav = 9) {
    const i = this.at; this.at = (this.at + 1) % MAX;
    this.pos.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3); this.col.set([c.r, c.g, c.b, 1], i * 4);
    this.size[i] = size; this.life[i] = this.max[i] = life; this.grav[i] = grav;
  }
  update(dt: number) {
    for (let i = 0; i < MAX; i++) {
      if (this.life[i]! <= 0) { this.col[i * 4 + 3] = 0; continue; }
      this.life[i]! -= dt;
      this.vel[i * 3 + 1]! -= this.grav[i]! * dt;
      for (let k = 0; k < 3; k++) this.pos[i * 3 + k]! += this.vel[i * 3 + k]! * dt;
      this.col[i * 4 + 3] = Math.max(0, this.life[i]! / this.max[i]!);
    }
    for (const a of ['position', 'aColor', 'aSize']) this.points.geometry.getAttribute(a).needsUpdate = true;
  }
}

const CHIPS = 150;
/** Cacos lapidados: losangos de faces claras e escuras que voam, quicam e somem. Um desenho só para todos. */
class Chips {
  readonly mesh: InstancedMesh;
  private s = Array.from({ length: CHIPS }, () => ({ p: new Vector3(), v: new Vector3(), q: new Quaternion(), axis: new Vector3(1, 0, 0), spin: 0, size: 0, t: 0, max: 1, grav: 0, floor: 0 }));
  private at = 0;
  budget = 1;
  /** Onde está a câmera: caco colado nela encolhe, para não tapar a luta. */
  readonly eye = new Vector3(0, 99, 0);
  constructor() {
    const g = new OctahedronGeometry(1).scale(0.55, 1, 0.3), n = g.getAttribute('position').count, tone = new Float32Array(n * 3), shade = [1.25, 0.8, 1, 0.5, 0.65, 0.95, 0.45, 0.75];
    for (let i = 0; i < n; i++) tone.fill(shade[Math.floor(i / 3) % 8]!, i * 3, i * 3 + 3);
    g.setAttribute('color', new BufferAttribute(tone, 3));
    this.mesh = new InstancedMesh(g, new MeshBasicMaterial({ vertexColors: true }), CHIPS);
    for (let i = 0; i < CHIPS; i++) { this.mesh.setMatrixAt(i, m4.makeScale(0, 0, 0)); this.mesh.setColorAt(i, c0); }
    this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: string, size: number, life: number, grav = 14, floor = -99) {
    const i = this.at, s = this.s[i]!; this.at = (i + 1) % CHIPS;
    s.p.set(x, y, z); s.v.set(vx, vy, vz); s.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); s.q.setFromAxisAngle(s.axis, Math.random() * 6); s.spin = grav > 0 ? 6 + Math.random() * 14 : 1.2; if (grav <= 0) { s.q.identity(); s.axis.set(0, 1, 0); }
    s.size = size; s.t = 0; s.max = life; s.grav = grav; s.floor = floor;
    this.mesh.setColorAt(i, c0.set(color).multiplyScalar(1.3)); this.mesh.instanceColor!.needsUpdate = true; this.mesh.visible = true;
  }
  update(dt: number) {
    if (!this.mesh.visible) return;
    let any = false;
    this.s.forEach((s, i) => {
      if (s.size <= 0) return;
      s.t += dt; const k = s.t / s.max;
      if (k >= 1) { s.size = 0; this.mesh.setMatrixAt(i, m4.makeScale(0, 0, 0)); return; }
      any = true;
      s.v.y -= s.grav * dt; s.p.addScaledVector(s.v, dt);
      if (s.p.y < s.floor + s.size * 0.3 && s.v.y < 0) { s.p.y = s.floor + s.size * 0.3; s.v.y *= -0.35; s.v.x *= 0.6; s.v.z *= 0.6; s.spin *= 0.5; }
      s.q.premultiply(dq.setFromAxisAngle(s.axis, s.spin * dt));
      this.mesh.setMatrixAt(i, m4.compose(s.p, s.q, sc.setScalar(s.size * Math.min(1, k * 12) * Math.min(1, (1 - k) * 3) * Math.min(1, Math.max(0, s.p.distanceTo(this.eye) - 0.9)))));
    });
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.visible = any;
  }
}
const m4 = new Matrix4(), dq = new Quaternion(), sc = new Vector3(), c0 = new Color();

interface Live { obj: Mesh | Group; t: number; dur: number; tick: (k: number, o: Mesh | Group) => void; end?: () => void }
const slashGeo = new Map<string, BufferGeometry>();
/** Setor de anel do tamanho exato da área que causa dano. */
function sector(range: number, angle: number): BufferGeometry {
  const key = `${range.toFixed(2)}:${angle}`;
  let g = slashGeo.get(key);
  if (g) return g;
  const n = 26, pos: number[] = [], uv: number[] = [], idx: number[] = [], half = (angle * Math.PI) / 360;
  for (let i = 0; i <= n; i++) {
    const a = -half + (i / n) * half * 2;
    for (const [r, v] of [[range * 0.38, 0], [range, 1]] as const) { pos.push(Math.sin(a) * r, 0, Math.cos(a) * r); uv.push(i / n, v); }
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  slashGeo.set(key, g);
  return g;
}
const plane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5).rotateY(Math.PI); // cresce para +z
const bladeGeo = new OctahedronGeometry(1).scale(0.16, 1.25, 0.05);
const floorPlane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const ring = new RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), disc = new CircleGeometry(1, 32).rotateX(-Math.PI / 2);

export class Effects {
  readonly group = new Group();
  readonly particles = new Particles();
  readonly chips = new Chips();
  private live: Live[] = [];
  private shots = new Map<number, Group>();
  constructor(scene: Scene) { this.group.add(this.particles.points, this.chips.mesh); scene.add(this.group); }

  private push(obj: Mesh | Group, dur: number, tick: Live['tick'], end?: () => void) { this.group.add(obj); this.live.push({ obj, t: 0, dur, tick, end }); tick(0, obj); }
  slash(pos: Vector3Like, yaw: number, shape: HitShape, color: string, o: { flip?: boolean; tilt?: number; height?: number; strong?: boolean } = {}) {
    if (shape.type === 'arc') {
      const mat = slashMaterial(), m = new Mesh(sector(shape.range + 0.35, shape.angle + 20), mat);
      mat.uniforms.color!.value.set(color); mat.uniforms.seed!.value = Math.random() * 9;
      m.position.set(pos.x, pos.y + (o.height ?? 1.05), pos.z);
      m.rotation.set(0, yaw, 0); m.rotateZ((o.tilt ?? 0) * (o.flip ? -1 : 1));
      if (!o.flip) m.scale.x = -1;
      this.push(m, o.strong ? 0.34 : 0.26, (k) => { mat.uniforms.sweep!.value = Math.min(1.75, k * 3.2); mat.uniforms.alpha!.value = 1 - k * k; }, () => mat.dispose());
    } else if (shape.type === 'line') {
      const mat = new MeshBasicMaterial({ color, map: glowTexture, transparent: true, blending: AdditiveBlending, depthWrite: false });
      const m = new Mesh(plane, mat);
      m.position.set(pos.x, pos.y + (o.height ?? 0.9), pos.z); m.rotation.y = yaw;
      this.push(m, 0.3, (k) => { m.scale.set(shape.width * 1.5 * (1 - k * 0.7), 1, shape.length * Math.min(1, 0.5 + k * 3)); mat.opacity = 1 - k; }, () => mat.dispose());
    }
  }
  /** Cacos em leque a partir de um golpe. */
  shatter(pos: Vector3Like, yaw: number, color: string[], n: number, power = 1, floor = pos.y - 1.1, spread = 1.9) {
    n = Math.round(n * this.particles.budget);
    for (let i = 0; i < n; i++) { const a = yaw + (Math.random() - 0.5) * spread, v = (1.6 + Math.random() * 5) * power; this.chips.spawn(pos.x, pos.y, pos.z, Math.sin(a) * v, 1.5 + Math.random() * 4.5 * power, Math.cos(a) * v, color[i % color.length]!, (0.045 + Math.random() * 0.085) * (0.7 + power * 0.4), 0.5 + Math.random() * 0.6, 15, floor); }
  }
  /** Caco solto que sobe devagar em volta de quem tem poder. */
  drift(pos: Vector3Like, color: string, radius: number, size = 0.09) { const a = Math.random() * 6.3, r = radius * (0.7 + Math.random() * 0.5); this.chips.spawn(pos.x + Math.cos(a) * r, pos.y + 0.3 + Math.random() * 1.6, pos.z + Math.sin(a) * r, Math.cos(a + 1.5) * 0.25, 0.45 + Math.random() * 0.4, Math.sin(a + 1.5) * 0.25, color, size * (0.6 + Math.random() * 0.7), 1.6 + Math.random(), 0); }
  /** Estouro de impacto em nanquim, tingido só no clarão de trás. */
  impact(pos: Vector3Like, color: string, size: number, dur = 0.15) {
    const back = glow(color, size * 1.5), mat = new SpriteMaterial({ map: impactTexture, transparent: true, depthWrite: false, depthTest: false, fog: false, rotation: Math.random() * 6.3 }), s = new Sprite(mat), g = new Group();
    s.renderOrder = 8; g.add(back, s); g.position.set(pos.x, pos.y, pos.z);
    this.push(g, dur, (k) => { s.scale.setScalar(size * (0.55 + 0.45 * (1 - (1 - k) ** 3))); mat.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4; back.material.opacity = 0.4 * (1 - k); }, () => { mat.dispose(); back.material.dispose(); });
  }
  /** Labareda que irrompe do chão. */
  blaze(pos: Vector3Like, height: number, delay = 0, tint = '#ffffff') {
    const mat = new SpriteMaterial({ map: blazeTexture, color: tint, transparent: true, depthWrite: false, fog: false }), s = new Sprite(mat), g = new Group(), side = Math.random() < 0.5 ? -1 : 1, dur = 0.46 + Math.random() * 0.12;
    s.center.set(0.5, 0); g.add(s); g.position.set(pos.x, pos.y, pos.z);
    this.push(g, delay + dur, (q) => { const k = Math.max(0, (q * (delay + dur) - delay) / dur); s.visible = q * (delay + dur) >= delay; const up = Math.min(1, k * 4.5), end = Math.max(0, (k - 0.55) / 0.45); s.scale.set(height * 0.72 * side * (0.75 + 0.25 * up) * (1 - end * 0.75), Math.max(0.01, height * (up * 1.08 - 0.08 * Math.sin(k * 20)) * (1 - end * 0.35)), 1); s.position.y = end * height * 0.3; mat.opacity = 1 - end ** 3; }, () => mat.dispose());
  }
  /** Marca acesa no chão, que esfria. */
  scorch(pos: Vector3Like, size: number, dur = 1.4) {
    const mat = new MeshBasicMaterial({ map: crackTexture, transparent: true, depthWrite: false, blending: AdditiveBlending }), m = new Mesh(floorPlane, mat);
    m.position.set(pos.x, pos.y + 0.09, pos.z); m.rotation.y = Math.random() * 6.3;
    this.push(m, dur, (k) => { m.scale.setScalar(size * Math.min(1, 0.4 + k * 9)); mat.color.setRGB(1.5 * (1 - k * 0.6), 1 - k * 0.8, 1 - k); mat.opacity = 1 - k ** 2; }, () => mat.dispose());
  }
  ringBurst(pos: Vector3Like, radius: number, color: string, dur = 0.4, fill = true) {
    const mat = new MeshBasicMaterial({ color, transparent: true, blending: AdditiveBlending, depthWrite: false });
    const g = new Group(), r = new Mesh(ring, mat);
    g.add(r);
    const m2 = mat.clone();
    if (fill) g.add(new Mesh(disc, m2));
    g.position.set(pos.x, pos.y + 0.12, pos.z);
    this.push(g, dur, (k) => { g.scale.setScalar(radius * (1 - (1 - k) ** 3)); mat.opacity = 1 - k; m2.opacity = (1 - k) * 0.3; }, () => { mat.dispose(); m2.dispose(); });
  }
  /** Área de perigo pintada no chão durante o aviso. */
  danger(pos: Vector3Like, yaw: number, shape: HitShape, ms: number, color: string, follow: () => { x: number; y: number; z: number; yaw: number; alive: boolean }) {
    if (shape.type !== 'line' && shape.type !== 'circle') return;
    const round = shape.type === 'circle', mat = dangerMaterial(), m = new Mesh(round ? floorPlane : plane, mat);
    mat.uniforms.color!.value.set(color); mat.uniforms.round!.value = round ? 1 : 0;
    if (round) m.scale.set(shape.radius * 2, 1, shape.radius * 2); else m.scale.set(shape.width, 1, shape.length);
    m.position.set(pos.x, pos.y + 0.13, pos.z); m.rotation.y = yaw;
    this.push(m, ms / 1000, (k) => {
      const f = follow();
      m.visible = f.alive;
      m.position.set(f.x, f.y + 0.13, f.z); m.rotation.y = f.yaw;
      mat.uniforms.fill!.value = k; mat.uniforms.alpha!.value = 0.55 + 0.45 * k;
    }, () => mat.dispose());
  }
  sparks(pos: Vector3Like, yaw: number, color: string, n: number, power = 1) {
    n = Math.round(n * this.particles.budget);
    c0.set(color);
    for (let i = 0; i < n; i++) {
      const a = yaw + (Math.random() - 0.5) * 1.5, v = (3 + Math.random() * 7) * power;
      this.particles.spawn(pos.x, pos.y, pos.z, Math.sin(a) * v, 1 + Math.random() * 5 * power, Math.cos(a) * v, c0, 0.05 + Math.random() * 0.12, 0.2 + Math.random() * 0.35, 14);
    }
    this.pop(pos, color, 1.5 * power, 0.12);
  }
  pop(pos: Vector3Like, color: string, size: number, dur: number) {
    const s = glow(color, size), g = new Group();
    g.add(s); g.position.set(pos.x, pos.y, pos.z);
    this.push(g, dur, (k) => { s.scale.setScalar(size * (0.6 + k * 0.9)); s.material.opacity = 1 - k; }, () => s.material.dispose());
  }
  rise(pos: Vector3Like, color: string, n: number, radius = 0.6) {
    c0.set(color);
    n = Math.round(n * this.particles.budget);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, r = Math.random() * radius; this.particles.spawn(pos.x + Math.cos(a) * r, pos.y + Math.random() * 1.4, pos.z + Math.sin(a) * r, 0, 0.8 + Math.random() * 1.8, 0, c0, 0.06 + Math.random() * 0.1, 0.5 + Math.random() * 0.8, -0.5); }
  }
  /** Fios que saem de quem morreu e correm até o jogador. */
  threads(from: Vector3Like, to: () => Vector3Like, n: number) {
    for (let i = 0; i < Math.min(9, n); i++) {
      const s = glow('#F7E3A1', 0.3), g = new Group();
      g.add(s);
      const a = Math.random() * 6.3, mid = new Vector3(from.x + Math.cos(a) * 1.6, from.y + 1.6 + Math.random(), from.z + Math.sin(a) * 1.6), start = new Vector3(from.x, from.y + 0.9, from.z);
      this.push(g, 0.7 + i * 0.06, (k) => { const t = to(), e = k * k; g.position.set((1 - e) ** 2 * start.x + 2 * (1 - e) * e * mid.x + e * e * t.x, (1 - e) ** 2 * start.y + 2 * (1 - e) * e * mid.y + e * e * (t.y + 1.1), (1 - e) ** 2 * start.z + 2 * (1 - e) * e * mid.z + e * e * t.z); }, () => s.material.dispose());
    }
  }
  /** Lâmina de luz que despenca e fica cravada um instante. */
  blade(at: Vector3Like, color: string) {
    const mat = new MeshBasicMaterial({ color, transparent: true, blending: AdditiveBlending, depthWrite: false }), m = new Mesh(bladeGeo, mat), g = new Group(), tail = glow(color, 1.4, 0.8);
    g.add(m, tail); g.position.set(at.x, at.y, at.z); g.rotation.set((Math.random() - 0.5) * 0.3, Math.random() * 6, (Math.random() - 0.5) * 0.3);
    this.push(g, 0.5, (k) => { const fall = Math.min(1, k * 3.4); m.position.y = 1.1 + (1 - fall) * 7; tail.position.y = m.position.y; mat.opacity = tail.material.opacity = k < 0.5 ? 1 : 1 - (k - 0.5) * 2; }, () => { mat.dispose(); tail.material.dispose(); });
  }
  chain(from: Vector3Like, yaw: number, length: number) {
    const mat = new MeshBasicMaterial({ color: '#c3cbe0' }), g = new Group(), link = new TorusGeometry(0.13, 0.04, 5, 9), n = Math.ceil(length / 0.24);
    for (let i = 0; i < n; i++) { const m = new Mesh(link, mat); m.position.z = i * 0.24; m.rotation.set(Math.PI / 2, i % 2 ? Math.PI / 2 : 0, 0); g.add(m); }
    g.position.set(from.x, from.y + 1, from.z); g.rotation.y = yaw;
    this.push(g, 0.55, (k) => { g.scale.z = k < 0.3 ? k / 0.3 : 1 - Math.max(0, k - 0.6) / 0.42; }, () => { mat.dispose(); link.dispose(); });
  }
  debris(pos: Vector3Like, color = '#b08a62') { c0.set(color); for (let i = 0; i < 22 * this.particles.budget; i++) { const a = Math.random() * 6.3, v = 2 + Math.random() * 4; this.particles.spawn(pos.x, pos.y + 0.5, pos.z, Math.cos(a) * v, 2 + Math.random() * 4, Math.sin(a) * v, c0, 0.14, 0.6, 12); } }

  projectiles(list: { id: number; look: ProjectileLook; pos: Vector3Like; prev: Vector3Like; vel: Vector3Like; radius: number }[], alpha: number) {
    const seen = new Set<number>();
    for (const p of list) {
      seen.add(p.id);
      let g = this.shots.get(p.id);
      if (!g) { g = makeShot(p.look, p.radius); g.rotation.y = Math.atan2(p.vel.x, p.vel.z); this.shots.set(p.id, g); this.group.add(g); }
      g.position.set(p.prev.x + (p.pos.x - p.prev.x) * alpha, p.prev.y + (p.pos.y - p.prev.y) * alpha, p.prev.z + (p.pos.z - p.prev.z) * alpha);
      const spin = g.userData.spin as Group | undefined; if (spin) spin.rotation[g.userData.axis as 'x' | 'z'] -= 0.35;
      if (p.look !== 'bolt' && p.look !== 'knife' && Math.random() < 0.6 * this.particles.budget) { c0.set(SHOT_COLOR[p.look]); this.particles.spawn(g.position.x, g.position.y, g.position.z, (Math.random() - 0.5) * 2, Math.random(), (Math.random() - 0.5) * 2, c0, 0.13, 0.35, 0); }
    }
    for (const [id, g] of this.shots) if (!seen.has(id)) { this.pop(g.position, SHOT_COLOR[(g.userData.look as ProjectileLook)], 1.1, 0.15); g.removeFromParent(); this.shots.delete(id); }
  }
  update(dt: number) {
    this.particles.update(dt); this.chips.update(dt);
    for (const l of this.live) { l.t += dt; l.tick(Math.min(1, l.t / l.dur), l.obj); }
    this.live = this.live.filter((l) => { if (l.t < l.dur) return true; l.obj.removeFromParent(); l.end?.(); return false; });
  }
  clear() { for (const l of this.live) { l.obj.removeFromParent(); l.end?.(); } this.live = []; for (const g of this.shots.values()) g.removeFromParent(); this.shots.clear(); }
}
const SHOT_COLOR: Record<ProjectileLook, string> = { bolt: '#ffd9a0', arcane: '#58B7FF', crescent: '#FFC24A', lance: '#8fd4ff', blade: '#c79bff', spark: '#FF7A2F', knife: '#dfe6f5', bone: '#9dffc0', wheel: '#9dffc0' };
function makeShot(look: ProjectileLook, radius: number): Group {
  const g = new Group(), color = SHOT_COLOR[look];
  g.userData.look = look;
  const add = (geo: BufferGeometry, col: string, additive = false) => { const m = new Mesh(geo, new MeshBasicMaterial({ color: col, blending: additive ? AdditiveBlending : NormalBlending, transparent: additive, depthWrite: !additive })); g.add(m); return m; };
  if (look === 'crescent') {
    const mat = slashMaterial(); mat.uniforms.color!.value.set(color); mat.uniforms.sweep!.value = 1.05;
    const m = new Mesh(sector(radius * 1.5, 170), mat); m.position.z = -radius; g.add(m);
    const m2 = m.clone(); m2.rotation.z = 0.35; g.add(m2);
  } else if (look === 'bolt' || look === 'knife') { add(new CylinderGeometry(0.03, 0.03, 0.8, 5).rotateX(Math.PI / 2), look === 'bolt' ? '#8a6242' : color); const t = glow(color, 0.7, 0.7); t.position.z = 0.4; g.add(t); }
  else if (look === 'bone') {
    // Osso que gira sobre si mesmo, com a luz verde da contagem.
    const spin = new Group(); g.add(spin); g.userData.spin = spin; g.userData.axis = 'x';
    const bone = (geo: BufferGeometry) => spin.add(new Mesh(geo, new MeshBasicMaterial({ color: '#efe6cc' })));
    bone(new CylinderGeometry(0.045, 0.045, 0.5, 6)); for (const y of [-0.27, 0.27]) for (const x of [-0.045, 0.045]) bone(new OctahedronGeometry(0.075, 1).translate(x, y, 0));
  } else if (look === 'wheel') {
    // Roda rasteira: a mesma que orbita a Sóror, em pé e rolando para a frente.
    const spin = new Group(), art = weapons.get('arma_roda'); g.userData.spin = spin; g.userData.axis = 'z'; const stand = new Group(); stand.rotation.y = Math.PI / 2; stand.position.y = radius * 0.2; stand.add(spin); g.add(stand);
    spin.add(art ? new Mesh(art.geo, new MeshBasicMaterial({ map: art.map })) : new Mesh(new TorusGeometry(0.36, 0.06, 6, 16), new MeshBasicMaterial({ color: '#efe6cc' }))); spin.scale.setScalar(radius / 0.44);
  } else if (look === 'blade') add(new OctahedronGeometry(0.2).scale(0.6, 0.25, 2.2), color, true);
  else if (look === 'lance') { add(new OctahedronGeometry(0.3).scale(0.6, 0.6, 4), '#dff3ff', true); add(new OctahedronGeometry(0.42).scale(0.7, 0.7, 4), color, true); }
  else add(new OctahedronGeometry(radius * 0.8, 1), '#ffffff');
  const s: Sprite = glow(color, look === 'bolt' || look === 'knife' ? 0.6 : 1.4 + radius);
  g.add(s);
  return g;
}
