import {
  AdditiveBlending, BoxGeometry, type BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshToonMaterial, type Object3D, OctahedronGeometry,
  Shape, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, TorusGeometry, type Texture, Quaternion, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { smoothNormals, toonRamp } from './assets';
import { glowTexture, INK, outlineMaterial } from './materials';
import { RANK_COLORS, RANKS } from '../data/wheel';

// Tudo o que o pacote de modelos não tem, feito em código.
export const toon = (color: string, emissive = '#000000', intensity = 1) => new MeshToonMaterial({ color, gradientMap: toonRamp, emissive, emissiveIntensity: intensity });
export function inked(geo: BufferGeometry, mat: MeshToonMaterial): Mesh {
  if (!geo.getAttribute('aSmooth')) smoothNormals(geo);
  const m = new Mesh(geo, mat);
  m.castShadow = true;
  m.add(new Mesh(geo, outlineMaterial));
  return m;
}
export function glow(color: string, size: number, opacity = 1): Sprite {
  const s = new Sprite(new SpriteMaterial({ map: glowTexture, color, blending: AdditiveBlending, depthWrite: false, transparent: true, opacity }));
  s.scale.setScalar(size);
  return s;
}

let scythe: { geo: BufferGeometry; map: Texture } | null = null;
export function makeScythe() {
  if (scythe) return scythe;
  const cv = document.createElement('canvas');
  cv.width = 4; cv.height = 1;
  const c = cv.getContext('2d')!;
  ['#3a2c3a', '#d9dfee', '#D66BFF', '#8a7a68'].forEach((x, i) => { c.fillStyle = x; c.fillRect(i, 0, 1, 1); });
  const map = new CanvasTexture(cv);
  map.colorSpace = SRGBColorSpace;
  const cell = (g: BufferGeometry, i: number) => { const uv = g.getAttribute('uv'); for (let k = 0; k < uv.count; k++) uv.setXY(k, (i + 0.5) / 4, 0.5); return g; };
  const pole = cell(new CylinderGeometry(0.035, 0.04, 2.1, 7).toNonIndexed(), 0).translate(0, 0.35, 0);
  const s = new Shape();
  s.moveTo(0, 0); s.quadraticCurveTo(0.65, 0.12, 1.05, -0.5); s.quadraticCurveTo(0.6, -0.12, 0, -0.2); s.closePath();
  const blade = cell(new ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: false, curveSegments: 8 }), 1).rotateY(-Math.PI / 2).translate(0.018, 1.38, 0);
  const knot = cell(new TorusGeometry(0.07, 0.03, 6, 10).toNonIndexed(), 2).rotateX(Math.PI / 2).translate(0, 1.25, 0);
  const geo = smoothNormals(mergeGeometries([pole, blade, knot])!);
  return (scythe = { geo, map });
}

/** Roca: roda de fiar sobre um pedestal, com o fio aceso. */
export function makeRoca(big = false, parts?: [base: Mesh, wheel: Mesh]) {
  const g = new Group(), k = big ? 1.35 : 1;
  const wheel = new Group(); wheel.position.set(0, 1.45, 0.16);
  if (parts) { g.add(parts[0]); wheel.add(parts[1]); } else {
  const base = inked(new CylinderGeometry(0.75, 0.95, 0.3, 8), toon('#4a4658')); base.position.y = 0.15;
  const post = inked(new BoxGeometry(0.16, 1.2, 0.2), toon('#6b4a35')); post.position.y = 0.85;
  g.add(base, post);
  wheel.add(inked(new TorusGeometry(0.62, 0.055, 7, 24), toon('#8a6242')));
  for (let i = 0; i < 8; i++) { const s = inked(new BoxGeometry(0.035, 1.2, 0.035), toon('#8a6242')); s.rotation.z = (i * Math.PI) / 8; if (i < 4) wheel.add(s); }
  }
  const thread = new Mesh(new TorusGeometry(0.7, 0.03, 5, 30), new MeshBasicMaterial({ color: new Color('#F7E3A1').multiplyScalar(1.6) }));
  wheel.add(thread);
  const light = glow('#ffd98a', 3.4, 0.55); light.position.set(0, 1.45, 0.2);
  g.add(wheel, light);
  g.scale.setScalar(k);
  return { group: g, wheel, light, thread };
}
/** A Roda do sorteio: setores coloridos por ranque, na proporção das cores e não das chances. */
export function makeWheel(radius = 2, gold = false, parts?: [base: Mesh, wheel: Mesh]) {
  const g = new Group(), spin = new Group();
  if (parts) {
    // A Roda gasta do Patamar: falta um pedaço, e os fios da Nona Zita seguram as pontas do aro.
    const at = (sector: number, r: number) => new Vector3(Math.cos((sector / 15) * Math.PI * 2) * r, Math.sin((sector / 15) * Math.PI * 2) * r, 0.05);
    const line = (a: Vector3, b: Vector3) => new CylinderGeometry(0.011, 0.011, a.distanceTo(b), 5).applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    const ends: [number, number, number, number][] = [[3, 1.66, 6, 1.66], [3, 1.4, 6, 1.66], [3, 1.66, 6, 1.3], [3, 1.05, 6, 1.05]];
    const thread = new Mesh(mergeGeometries(ends.map(([a, r, b, q]) => line(at(a, r), at(b, q))))!, new MeshBasicMaterial({ color: new Color('#F7E3A1').multiplyScalar(1.5) }));
    spin.add(parts[1], thread); g.add(parts[0], spin); g.scale.setScalar(radius / 1.7);
    return { group: g, spin };
  }
  const wood = gold ? '#d9a441' : '#7b5a44';
  spin.add(inked(new TorusGeometry(radius, radius * 0.07, 8, 40), toon(wood)));
  spin.add(inked(new TorusGeometry(radius * 0.34, radius * 0.05, 8, 24), toon(wood)));
  const n = 15;
  for (let i = 0; i < n; i++) {
    const rank = RANKS[[0, 1, 0, 2, 0, 1, 3, 0, 1, 0, 2, 0, 1, 4, 0][i]!]!;
    const s = new Shape(), a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    s.absarc(0, 0, radius * 0.94, a0, a1, false); s.absarc(0, 0, radius * 0.36, a1, a0, true);
    const m = new Mesh(new ExtrudeGeometry(s, { depth: radius * 0.03, bevelEnabled: false, curveSegments: 6 }), toon(gold ? (i % 2 ? '#f3d98f' : '#c98f35') : RANK_COLORS[rank], RANK_COLORS[rank], gold ? 0.05 : 0.25));
    m.position.z = -radius * 0.015;
    spin.add(m);
    const spoke = inked(new BoxGeometry(radius * 0.035, radius * 0.62, radius * 0.06), toon(wood));
    spoke.position.set(Math.cos(a0) * radius * 0.65, Math.sin(a0) * radius * 0.65, 0); spoke.rotation.z = a0 - Math.PI / 2;
    spin.add(spoke);
  }
  spin.add(inked(new SphereGeometry(radius * 0.13, 12, 8), toon('#F7E3A1', '#F7E3A1', 0.5)));
  const pointer = inked(new ConeGeometry(radius * 0.09, radius * 0.28, 4), toon('#F3EBDD')); pointer.rotation.z = Math.PI; pointer.position.y = radius * 1.12;
  g.add(spin, pointer);
  for (const x of [-1, 1]) { const leg = inked(new BoxGeometry(radius * 0.1, radius * 2.1, radius * 0.12), toon(wood)); leg.position.set(x * radius * 0.5, -radius * 0.55, -radius * 0.2); leg.rotation.z = x * 0.35; g.add(leg); }
  return { group: g, spin };
}
export function makeElevator() {
  const g = new Group();
  const iron = toon('#50586a'), rust = toon('#8a5a3c');
  const floor = inked(new BoxGeometry(2.6, 0.12, 2.6), iron); floor.position.y = 0.06;
  g.add(floor);
  for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) { const p = inked(new BoxGeometry(0.12, 3, 0.12), iron); p.position.set(x, 1.5, z); g.add(p); }
  const roof = inked(new BoxGeometry(2.7, 0.16, 2.7), rust); roof.position.y = 3.05; g.add(roof);
  for (let i = 0; i < 7; i++) { const b = inked(new BoxGeometry(0.05, 2.9, 0.05), iron); b.position.set(-0.9 + i * 0.3, 1.5, -1.2); g.add(b); }
  const cable = new Mesh(new CylinderGeometry(0.04, 0.04, 14, 6), new MeshBasicMaterial({ color: INK })); cable.position.y = 10; g.add(cable);
  const lamp = glow('#ffcf7a', 2.6, 0.7); lamp.position.y = 2.6; g.add(lamp);
  return g;
}
export function makeGate() {
  const g = new Group(), iron = toon('#59627a');
  const bars: BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) bars.push(new BoxGeometry(0.1, 3.9, 0.1).translate(-1.8 + i * 0.45, 1.95, 0));
  for (const y of [0.5, 2, 3.5]) bars.push(new BoxGeometry(4, 0.14, 0.14).translate(0, y, 0));
  g.add(inked(mergeGeometries(bars)!, iron));
  return g;
}
export function makeItem(color = '#F7E3A1') {
  const g = new Group();
  const core = glow(color, 0.9), halo = glow(color, 2, 0.35);
  core.position.y = halo.position.y = 0.45;
  g.add(core, halo);
  return g;
}
export function makeMeada() {
  const g = new Group(), mat = new MeshBasicMaterial({ color: new Color('#F7E3A1').multiplyScalar(1.5) });
  for (let i = 0; i < 5; i++) { const t = new Mesh(new TorusGeometry(0.24, 0.05, 5, 18), mat); t.rotation.set(i * 0.7, i * 1.1, 0); g.add(t); }
  const h = glow('#F7E3A1', 2.4, 0.7); g.add(h);
  g.position.y = 0.6;
  const o = new Group(); o.add(g);
  return { group: o, ball: g };
}
/** Máscara de carcereiro: cai na segunda fase. */
export function makeMask() {
  const g = new Group(), iron = toon('#6d7383');
  const face = inked(new CylinderGeometry(0.42, 0.36, 0.62, 10, 1, true, -1.25, 2.5), iron);
  (face.material as MeshToonMaterial).side = DoubleSide;
  g.add(face);
  for (const y of [-0.18, -0.06]) { const s = new Mesh(new BoxGeometry(0.42, 0.045, 0.05), new MeshBasicMaterial({ color: INK })); s.position.set(0, y, 0.39); g.add(s); }
  for (const x of [-0.14, 0.14]) { const e = new Mesh(new BoxGeometry(0.15, 0.05, 0.05), new MeshBasicMaterial({ color: '#ff5a3c' })); e.position.set(x, 0.1, 0.39); g.add(e); }
  return g;
}
/** Lobo do Dom: corpo de tinta escura com contorno, crina e cauda de fumaça e olhos acesos. As patas têm duas juntas. */
export function makeWolf() {
  const g = new Group(), body = new Group(), fur = toon('#403a5c'), dark = toon('#282440'), smoke = new MeshBasicMaterial({ color: '#8f7ad6', transparent: true, opacity: 0.45, depthWrite: false });
  const ink = (geo: BufferGeometry, mat: MeshToonMaterial, to: Object3D, x = 0, y = 0, z = 0) => { const m = inked(geo, mat); m.position.set(x, y, z); to.add(m); return m; };
  const ball = (r: number, x: number, y: number, z: number, detail = 1) => new IcosahedronGeometry(r, detail).scale(x, y, z);
  g.add(body);
  ink(ball(0.3, 0.86, 1.08, 1.15), fur, body, 0, 0.82, 0.26); // peito
  ink(ball(0.23, 0.82, 0.92, 1.75), fur, body, 0, 0.84, -0.14); // barriga
  ink(ball(0.24, 0.84, 1, 1.1), fur, body, 0, 0.83, -0.46); // garupa
  ink(new CylinderGeometry(0.15, 0.23, 0.46, 7).rotateX(0.85), fur, body, 0, 1.03, 0.52);
  const head = new Group(); head.position.set(0, 1.2, 0.72); body.add(head);
  ink(ball(0.18, 0.92, 0.88, 1.05), fur, head);
  ink(new CylinderGeometry(0.055, 0.115, 0.3, 6).rotateX(Math.PI / 2), dark, head, 0, -0.035, 0.25);
  ink(new CylinderGeometry(0.035, 0.075, 0.24, 5).rotateX(Math.PI / 2 + 0.2), dark, head, 0, -0.125, 0.2);
  for (const x of [-1, 1]) {
    const ear = ink(new ConeGeometry(0.07, 0.24, 4), dark, head, x * 0.1, 0.2, -0.04); ear.rotation.set(-0.25, 0, -x * 0.22);
    const eye = new Mesh(new OctahedronGeometry(0.034).scale(1.4, 0.55, 0.8), new MeshBasicMaterial({ color: '#efe4ff' })); eye.position.set(x * 0.092, 0.045, 0.155); eye.rotation.z = x * 0.35; head.add(eye);
    const shine = glow('#b79bff', 0.24, 0.9); shine.position.copy(eye.position); shine.position.z += 0.03; head.add(shine);
  }
  // Tufos da crina, do mais fechado ao mais solto, e a cauda em gomos.
  const wisps: Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const k = i / 8, solid = i % 3 !== 2, geo = new ConeGeometry(0.11 - k * 0.02, 0.44 - k * 0.08, 5).translate(0, 0.17, 0), side = ((i * 2) % 3 - 1) * 0.09;
    const m = solid ? ink(geo, dark, body, side, 1.24 - k * 0.24, 0.56 - k * 0.5) : new Mesh(geo, smoke);
    if (!solid) { m.position.set(side, 1.26 - k * 0.24, 0.54 - k * 0.6); m.scale.setScalar(1.35); body.add(m); }
    m.rotation.set(-1.5 - k * 0.22, 0, -side * 3); wisps.push(m);
  }
  const tail: Group[] = []; let at: Object3D = body;
  for (let i = 0; i < 4; i++) {
    const t = new Group(); t.position.set(0, i ? 0 : 0.9, i ? -0.21 : -0.66); at.add(t); at = t; tail.push(t);
    const geo = ball([0.09, 0.13, 0.12, 0.09][i]!, 0.9, 0.9, 1.5).translate(0, 0, -0.1);
    if (i < 3) ink(geo, i ? dark : fur, t); else t.add(new Mesh(geo.scale(1.3, 1.3, 1.3), smoke));
  }
  const legs = [[-0.15, 0.36], [0.15, 0.36], [-0.14, -0.5], [0.14, -0.5]].map(([x, z], i) => {
    const hip = new Group(), knee = new Group(), back = i > 1; hip.position.set(x!, 0.74, z!); body.add(hip);
    ink(new CylinderGeometry(back ? 0.105 : 0.085, 0.055, 0.4, 6).translate(0, -0.18, 0), fur, hip);
    knee.position.y = -0.37; hip.add(knee);
    ink(new CylinderGeometry(0.052, 0.036, 0.36, 6).translate(0, -0.16, 0), dark, knee);
    ink(ball(0.062, 0.95, 0.62, 1.4, 0), dark, knee, 0, -0.335, 0.035);
    return { hip, knee, back };
  });
  g.userData.wolf = { body, head, tail, legs, wisps };
  runWolf(g, 0, 0);
  return g;
}
/** Galope: as patas de trás empurram, as da frente recebem, e a espinha acompanha. Parado, só respira. */
export function runWolf(g: Group, time: number, pace: number) {
  const { body, head, tail, legs, wisps } = g.userData.wolf as { body: Group; head: Group; tail: Group[]; legs: { hip: Group; knee: Group; back: boolean }[]; wisps: Mesh[] };
  const t = time * 13, calm = Math.sin(time * 2.4) * (1 - pace);
  body.position.y = Math.max(0, Math.sin(t)) * 0.13 * pace + calm * 0.012; body.rotation.x = Math.cos(t) * 0.13 * pace;
  head.rotation.x = 0.12 - Math.cos(t - 0.6) * 0.16 * pace + calm * 0.04;
  legs.forEach(({ hip, knee, back }, i) => {
    const a = t + (back ? Math.PI : 0) + (i % 2) * 0.45;
    hip.rotation.x = (back ? -0.22 : 0.08) + Math.sin(a) * 0.85 * pace; knee.rotation.x = (back ? 0.42 : -0.1) + Math.max(0, Math.cos(a)) * 1.1 * pace * (back ? 1 : 1.15);
  });
  tail.forEach((s, i) => { s.rotation.set((i ? 0.1 : -0.35 + pace * 0.3) + Math.sin(t - i * 0.7) * 0.12 * pace, Math.sin(time * 3 - i * 0.6) * 0.16, 0); });
  wisps.forEach((w, i) => { w.scale.y = 1 + Math.sin(time * 5 + i * 1.7) * 0.14; });
}
