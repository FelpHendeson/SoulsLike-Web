import { Object3D, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Life } from '../../src/render/life';

/** Esqueleto mínimo com os nomes que a camada de vida usa. */
function body() {
  const root = new Object3D(), rig = new Object3D(), bones: Record<string, Object3D> = {};
  root.add(rig);
  const add = (name: string, parent: Object3D, x: number, y: number, z: number) => { const o = (bones[name] = new Object3D()); o.name = name; o.position.set(x, y, z); parent.add(o); return o; };
  const hips = add('hips', rig, 0, 1, 0), spine = add('spine', hips, 0, 0.15, 0), chest = add('chest', spine, 0, 0.2, 0), head = add('head', chest, 0, 0.3, 0);
  for (const [s, k] of [['l', 1], ['r', -1]] as const) {
    add(`upperleg${s}`, hips, 0.1 * k, 0, 0);
    add(`wrist${s}`, add(`lowerarm${s}`, add(`upperarm${s}`, chest, 0.2 * k, 0.2, 0), 0, -0.3, 0), 0, -0.25, 0);
    add(`palpebra${s}`, head, 0.03 * k, 0.1, 0.1);
  }
  add('mechaf', head, 0, 0.2, 0.1);
  for (let i = 0; i < 6; i++) { const g = ([30, 90, 150, -150, -90, -30][i]! * Math.PI) / 180; add(`aba${i}b`, add(`aba${i}a`, hips, Math.sin(g) * 0.15, 0, Math.cos(g) * 0.15), Math.sin(g) * 0.05, -0.27, Math.cos(g) * 0.05); }
  const idle = Object.fromEntries(['spine', 'chest', 'head'].map((n) => [n, new Quaternion()]));
  return { root, rig, bones, life: new Life(root, rig, bones, idle, 1, false) };
}
const angles = (b: Record<string, Object3D>) => Object.values(b).map((o) => 2 * Math.acos(Math.min(1, Math.abs(o.quaternion.w))));

describe('camada de vida', () => {
  for (const fps of [15, 60, 240]) it(`fica estável a ${fps} quadros por segundo, com golpes, corrida e teleporte`, () => {
    const { root, rig, bones, life } = body(), dt = 1 / fps;
    for (let i = 0; i < fps * 6; i++) {
      const t = i * dt;
      if (t > 1 && t < 3) { root.position.x += 4.6 * dt; root.rotation.y = 3 * t; }
      if (i === Math.round(fps * 3.5)) root.position.z = 40;
      if (i % fps === 0) life.punch(i % (2 * fps) ? 0.07 : -0.075);
      life.strain = Math.sin(t * 5);
      life.restore(); life.update(dt, t > 1 && t < 3);
      expect(rig.scale.y).toBeGreaterThan(0.85); expect(rig.scale.y).toBeLessThan(1.15);
      for (const a of angles(bones)) expect(a).toBeLessThan(2.6); // falso também para NaN
    }
  });
  it('não acumula sobre o clipe: parada, a pose fica perto do que o clipe deixou', () => {
    const { bones, life } = body();
    for (let i = 0; i < 1200; i++) { life.restore(); life.update(1 / 60, false); }
    for (const n of ['spine', 'chest', 'upperarml', 'wristr']) expect(2 * Math.acos(Math.min(1, Math.abs(bones[n]!.quaternion.w)))).toBeLessThan(0.12);
  });
  it('na pausa do impacto o corpo não anda', () => {
    const { bones, life } = body();
    for (let i = 0; i < 90; i++) { life.restore(); life.update(1 / 60, false); }
    const before = bones.aba0a!.quaternion.clone();
    for (let i = 0; i < 6; i++) { life.restore(); life.update(0.0001, false); }
    expect(before.angleTo(bones.aba0a!.quaternion)).toBeLessThan(0.02);
  });
  it('a cabeça vira para quem ela olha', () => {
    const { root, bones, life } = body(); life.look = new Vector3(3, 1.6, 1.5);
    for (let i = 0; i < 180; i++) { life.restore(); life.update(1 / 60, false); }
    const face = new Vector3(0, 0, 1).applyQuaternion(bones.head!.getWorldQuaternion(new Quaternion()));
    expect(face.x).toBeGreaterThan(0.6); expect(root.rotation.y).toBe(0);
  });
});
