import { AdditiveBlending, CircleGeometry, Color, ConeGeometry, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, NormalBlending, OctahedronGeometry, RingGeometry, type Scene, type Sprite } from 'three';
import type { Enemy, Player, Zone } from '../sim/types';
import { lerp } from '../sim/math';
import { weapons } from './assets';
import type { Effects } from './effects';
import { dangerMaterial } from './materials';
import { glow } from './procedural';

/** Verde da contagem: fichas acesas, rodas e tudo o que a Sóror manda levantar. */
export const TALLY = '#9dffc0';
const disc = new CircleGeometry(1, 40).rotateX(-Math.PI / 2), rim = new RingGeometry(0.95, 1, 56).rotateX(-Math.PI / 2);
const COLOR: Record<Zone['spec']['look'], string> = { meteoro: '#ff8a3a', jardim: '#9fe0ff', nevoa: '#8fe04a', sol: '#ffb347', espadas: '#bfeaff' };

interface ZoneView { g: Group; tick: (z: Zone, left: number, time: number) => void; free: () => void }
/** Áreas que ficam no chão por um tempo: meteoro, jardim de gelo, névoa, sol e chuva de espadas. */
export class Zones {
  private views = new Map<number, ZoneView>();
  constructor(private scene: Scene, private fx: Effects) {}
  update(list: Zone[], alpha: number, time: number) {
    const seen = new Set<number>();
    for (const z of list) {
      seen.add(z.id);
      let v = this.views.get(z.id);
      if (!v) { v = this.make(z); this.views.set(z.id, v); this.scene.add(v.g); }
      v.g.position.set(lerp(z.prev.x, z.pos.x, alpha), z.pos.y, lerp(z.prev.z, z.pos.z, alpha));
      v.tick(z, z.ms / z.spec.ms, time);
    }
    for (const [id, v] of this.views) if (!seen.has(id)) { v.g.removeFromParent(); v.free(); this.views.delete(id); }
  }
  clear() { for (const v of this.views.values()) { v.g.removeFromParent(); v.free(); } this.views.clear(); }
  private make(z: Zone): ZoneView {
    const g = new Group(), color = COLOR[z.spec.look], r = z.spec.radius, mats: { dispose(): void }[] = [], sprites: Sprite[] = [];
    const flat = (geo: typeof disc | typeof rim, opacity: number, y: number, blending: typeof AdditiveBlending | typeof NormalBlending = AdditiveBlending, col = color) => { const m = new MeshBasicMaterial({ color: col, transparent: true, opacity, depthWrite: false, blending }), o = new Mesh(geo, m); o.position.y = y; o.scale.setScalar(r); mats.push(m); g.add(o); return m; };
    const halo = (col: string, size: number, opacity: number) => { const s = glow(col, size, opacity); mats.push(s.material); sprites.push(s); g.add(s); return s; };
    const free = () => mats.forEach((m) => m.dispose());
    if (z.spec.look === 'meteoro') {
      // A mancha no chão enche até a pedra chegar.
      const area = dangerMaterial(); mats.push(area); area.uniforms.round!.value = 1; area.uniforms.color!.value.set(color);
      const mark = new Mesh(FLAT, area); mark.scale.set(r * 2, 1, r * 2); mark.position.y = 0.13; g.add(mark);
      const rock = new Mesh(new IcosahedronGeometry(0.75, 1), new MeshBasicMaterial({ color: '#ffd9a0' })), tail = halo('#ff6a24', 4.6, 0.9); mats.push(rock.geometry, rock.material); g.add(rock);
      return { g, free, tick: (_, left) => { const y = 13 * left; rock.position.set(left * 3, y + 0.4, left * 2); rock.rotation.set(left * 9, left * 7, 0); tail.position.copy(rock.position); area.uniforms.fill!.value = 1 - left; this.fx.rise({ x: g.position.x + rock.position.x, y: g.position.y + y, z: g.position.z + rock.position.z }, '#ff7a2f', 2, 0.5); } };
    }
    if (z.spec.look === 'jardim') {
      const ice = flat(disc, 0.2, 0.1), edge = flat(rim, 0.8, 0.12), blade = new ConeGeometry(0.16, 1, 5), crystal = new MeshBasicMaterial({ color: '#c9f1ff', transparent: true, opacity: 0.85 }), dark = new MeshBasicMaterial({ color: '#5fb4e8', transparent: true, opacity: 0.8 });
      mats.push(blade, crystal, dark);
      const spikes = Array.from({ length: 26 }, (_, i) => { const a = i * 2.4, d = Math.sqrt((i + 0.5) / 26) * (r - 0.3), h = 0.35 + ((i * 37) % 10) / 10 * 0.75, m = new Mesh(blade, i % 3 ? crystal : dark); m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); m.rotation.set(Math.sin(a) * 0.35, a, -Math.cos(a) * 0.35); g.add(m); return { m, h }; });
      return { g, free, tick: (q, left) => { const age = (q.spec.ms - q.ms) / 1000, grow = Math.min(1, age * 3) * Math.min(1, left * 8); spikes.forEach(({ m, h }, i) => { const k = Math.min(1, Math.max(0, grow * 1.6 - (i / 26) * 0.6)); m.scale.set(k, Math.max(0.001, h * k), k); m.position.y = (h * k) / 2; }); ice.opacity = 0.2 * grow; edge.opacity = 0.7 * grow; if (Math.random() < 0.3) this.fx.rise(g.position, '#dff6ff', 1, r * 0.9); } };
    }
    if (z.spec.look === 'nevoa') {
      const floor = flat(disc, 0.16, 0.1, NormalBlending, '#3f7a2a'), edge = flat(rim, 0.5, 0.12);
      const puffs = Array.from({ length: 9 }, (_, i) => { const s = halo(i % 2 ? '#6fbf3a' : '#3f8a3a', 3.4, 0.3); s.material.blending = i % 3 ? AdditiveBlending : NormalBlending; return s; });
      return { g, free, tick: (q, left, time) => { const k = Math.min(1, ((q.spec.ms - q.ms) / 1000) * 2.5) * Math.min(1, left * 6); puffs.forEach((s, i) => { const a = i * 0.7 + time * (i % 2 ? 0.25 : -0.2), d = r * (i ? 0.62 : 0) * k; s.position.set(Math.cos(a) * d, 0.7 + (i % 3) * 0.45 + Math.sin(time * 1.3 + i) * 0.15, Math.sin(a) * d); s.material.opacity = (0.24 + 0.08 * Math.sin(time * 2 + i * 2)) * k; }); floor.opacity = 0.2 * k; edge.opacity = 0.45 * k; if (Math.random() < 0.35) this.fx.rise(g.position, '#a8ff5a', 1, r * 0.9); } };
    }
    if (z.spec.look === 'sol') {
      const core = new Mesh(new IcosahedronGeometry(0.9, 2), new MeshBasicMaterial({ color: '#140a1c' })), crown = halo('#ff9a3a', 5.2, 0.95), far = halo('#ff5a24', 9, 0.3), edge = flat(rim, 0.55, 0.12);
      mats.push(core.geometry, core.material); core.position.y = crown.position.y = far.position.y = 1.5; g.add(core);
      return { g, free, tick: (q, left, time) => { const age = (q.spec.ms - q.ms) / 1000, beat = 1 + 0.12 * Math.sin(time * 10), swell = Math.min(1, age * 4) * (1 + (1 - left) * 0.35); core.scale.setScalar(swell); crown.scale.setScalar(4.9 * swell * beat); far.scale.setScalar(9 * swell); edge.opacity = 0.35 + 0.25 * beat; if (Math.random() < 0.6) this.fx.rise({ x: g.position.x, y: g.position.y + 0.8, z: g.position.z }, '#ffb347', 1, 1.3); } };
    }
    const edge = flat(rim, 0.6, 0.12), inner = flat(disc, 0.1, 0.1);
    return { g, free, tick: (_, left, time) => { edge.opacity = 0.7 * Math.min(1, left * 5); inner.opacity = 0.12 + 0.05 * Math.sin(time * 20); } };
  }
}
const FLAT = new CircleGeometry(0.5, 40).rotateX(-Math.PI / 2);

/** Armadura de runas: casca facetada em volta de quem luta, mais fraca conforme absorve. */
export class Shell {
  private g = new Group(); private skin = new MeshBasicMaterial({ color: '#7FE0FF', transparent: true, opacity: 0.12, depthWrite: false, blending: AdditiveBlending }); private wire = new MeshBasicMaterial({ color: '#c9f6ff', wireframe: true, transparent: true, opacity: 0.3, depthWrite: false, blending: AdditiveBlending });
  private full = 1;
  constructor(scene: Scene) { const geo = new IcosahedronGeometry(1.15, 1).scale(0.85, 1.05, 0.85); this.g.add(new Mesh(geo, this.skin), new Mesh(geo, this.wire)); this.g.visible = false; scene.add(this.g); }
  update(p: Player, at: { x: number; y: number; z: number }, time: number) {
    const sh = p.shell; this.g.visible = !!sh;
    if (!sh) { this.full = 1; return; }
    this.full = Math.max(this.full, sh.hp);
    const k = 0.35 + 0.65 * (sh.hp / this.full);
    this.g.position.set(at.x, at.y + 1.05, at.z); this.g.rotation.y = time * 0.7;
    this.skin.opacity = 0.13 * k; this.wire.opacity = (0.28 + 0.1 * Math.sin(time * 6)) * k;
  }
}

/** As rodas de ossos que giram em volta da Sóror. Cada postura quebrada na segunda fase derruba uma. */
export class Wheels {
  readonly g = new Group();
  constructor(private e: Enemy) {
    const art = weapons.get('arma_roda');
    for (let i = 0; i < (e.def.wheels ?? 0); i++) {
      const arm = new Group(), m = art ? new Mesh(art.geo, new MeshBasicMaterial({ map: art.map, color: new Color('#cfd8c4') })) : new Mesh(new OctahedronGeometry(0.3), new MeshBasicMaterial({ color: '#efe6cc' })), s = glow(TALLY, 1.5, 0.35);
       m.name = 'roda'; arm.add(m, s); arm.userData.i = i; this.g.add(arm);
    }
  }
  update(at: { x: number; y: number; z: number }, time: number, visible: boolean) {
    this.g.visible = visible; if (!visible) return;
    this.g.position.set(at.x, at.y, at.z);
    const n = this.e.def.wheels ?? 1, busy = this.e.state === 'attack' ? 1.5 : 1;
    this.g.children.forEach((arm, i) => { arm.visible = i < this.e.wheels && this.e.hp > 0; const a = time * 0.9 + (i / n) * 6.283; arm.position.set(Math.cos(a) * 1.6 * busy, 2.1 + Math.sin(time * 1.4 + i * 2) * 0.22, Math.sin(a) * 1.6 * busy); arm.rotation.y = -a; arm.children[0]!.rotation.z = time * 3; });
  }
}
