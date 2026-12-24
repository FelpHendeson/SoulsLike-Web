import RAPIER from '@dimforge/rapier3d-compat';
import type { Level, Prop } from './level';
import type { V3 } from './math';

// O Rapier cuida só do cenário: cápsulas que deslizam, raios e a esfera da câmera.
const SCENE = 1, ACTOR = 2, CAMERA = 4;
const groups = (member: number, filter: number) => (member << 16) | filter;
const NO_ROT = { x: 0, y: 0, z: 0, w: 1 };
export type Collider = RAPIER.Collider;
let ready: Promise<void> | null = null;
export const initPhysics = () => (ready ??= RAPIER.init());

export class Physics {
  private world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  private ctrl = this.world.createCharacterController(0.02);
  private dirty = true;
  private ball = new RAPIER.Ball(0.25);

  constructor(level: Level) {
    this.ctrl.enableAutostep(0.3, 0.2, false);
    this.ctrl.enableSnapToGround(0.4);
    this.ctrl.setMaxSlopeClimbAngle((38 * Math.PI) / 180);
    for (const id in level.rooms) {
      const r = level.rooms[id]!;
      const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, w = r.x1 - r.x0, d = r.z1 - r.z0;
      if (!r.ramp) { this.box(cx, r.y - 0.5, cz, w / 2, 0.5, d / 2); continue; }
      const run = r.ramp.axis === 'x' ? w : d, rise = r.ramp.to - r.ramp.from;
      const a = Math.atan2(rise, run), len = Math.hypot(run, rise) / 2;
      const y = (r.ramp.from + r.ramp.to) / 2 - 0.5 * Math.cos(a);
      const s = Math.sin(a / 2), c = Math.cos(a / 2);
      if (r.ramp.axis === 'x') this.box(cx + 0.5 * Math.sin(a), y, cz, len, 0.5, d / 2, { x: 0, y: 0, z: s, w: c });
      else this.box(cx, y, cz + 0.5 * Math.sin(a), w / 2, 0.5, len, { x: -s, y: 0, z: 0, w: c });
    }
    for (const w of level.walls) {
      const hy = (w.y1 - w.y0) / 2;
      const [hx, hz] = w.along === 'x' ? [w.len / 2, 0.5] : [0.5, w.len / 2];
      this.box(w.x, w.y0 + hy, w.z, hx, hy, hz);
      // Acima da parede não há nada para ver: a câmera também para ali.
      this.box(w.x, w.y1 + 10, w.z, hx, 10, hz, NO_ROT, CAMERA);
    }
  }
  box(x: number, y: number, z: number, hx: number, hy: number, hz: number, rot = NO_ROT, member = SCENE): Collider {
    this.dirty = true;
    return this.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation(rot).setCollisionGroups(groups(member, 0xffff)));
  }
  prop(p: Prop): Collider {
    this.dirty = true;
    return this.world.createCollider(RAPIER.ColliderDesc.cylinder(p.h / 2, p.r * 0.85).setTranslation(p.pos.x, p.pos.y + p.h / 2, p.pos.z).setCollisionGroups(groups(SCENE, 0xffff)));
  }
  capsule(p: V3, r: number, h: number): Collider {
    this.dirty = true;
    return this.world.createCollider(RAPIER.ColliderDesc.capsule(Math.max(0.05, h / 2 - r), r).setTranslation(p.x, p.y + h / 2 + 0.02, p.z).setCollisionGroups(groups(ACTOR, SCENE)));
  }
  remove(c: Collider) { this.dirty = true; this.world.removeCollider(c, false); }
  /** As consultas só enxergam colisores novos depois de um passo. */
  refresh() { if (this.dirty) { this.world.step(); this.dirty = false; } }

  /** Move a cápsula deslizando no cenário e devolve a nova posição dos pés. */
  slide(c: Collider, h: number, pos: V3, dx: number, dy: number, dz: number): boolean {
    c.setTranslation({ x: pos.x, y: pos.y + h / 2 + 0.02, z: pos.z });
    this.ctrl.computeColliderMovement(c, { x: dx, y: dy, z: dz }, undefined, groups(ACTOR, SCENE));
    const m = this.ctrl.computedMovement();
    pos.x += m.x; pos.y += m.y; pos.z += m.z;
    return this.ctrl.computedGrounded();
  }
  /** Verdadeiro se o cenário corta a linha entre os dois pontos. */
  blocked(a: V3, b: V3): boolean {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len = Math.hypot(dx, dy, dz);
    if (len < 0.01) return false;
    const ray = new RAPIER.Ray(a, { x: dx / len, y: dy / len, z: dz / len });
    return this.world.castRay(ray, len, true, undefined, groups(0xffff, SCENE)) !== null;
  }
  /** Distância livre para a câmera, por varredura de esfera. */
  cameraDistance(from: V3, dir: V3, max: number): number {
    const hit = this.world.castShape(from, NO_ROT, dir, this.ball, 0, max, true, undefined, groups(0xffff, SCENE | CAMERA));
    return hit ? hit.time_of_impact : max;
  }
  free() { this.world.free(); }
}
