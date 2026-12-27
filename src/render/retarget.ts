import { AnimationClip as Clip, type AnimationClip, type KeyframeTrack, Matrix4, type Object3D, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from 'three';
import { type Move, type MoveName, moveOf, MOVES } from '../data/moves';

/**
 * Leva os movimentos de corpo humano (moves.glb) aos personagens do jogo. As duas figuras têm proporção adulta,
 * então o movimento vale quase como foi feito: cada osso repete a rotação de mundo do original a partir da pose
 * de repouso. Só dependem de medida o quadril, os pés no chão e a mão esquerda no cabo das armas de duas mãos.
 */
const FPS = 30, RAD_UP = new Vector3(0, 1, 0);
const SIDES = ['l', 'r'] as const;

/** Ossos sem animação própria: pálpebras, cabelo, abas, chaves, correntes e cachecol. Quem move é `life.ts`. */
export const SWAY = /^(palpebra|mecha|aba|chaves|pingo|lenco)/;
interface Bone { name: string; parent: number; pos: Vector3; rot: Quaternion }
export interface Skeletal { bones: Bone[]; at: Record<string, number>; rest: Vector3[] }
export function readSkeleton(root: Object3D, names: string[]): Skeletal {
  const at: Record<string, number> = {}, bones: Bone[] = [];
  root.updateMatrixWorld(true);
  const walk = (o: Object3D, parent: number) => {
    let me = parent;
    if (names.includes(o.name) && !SWAY.test(o.name)) { me = at[o.name] = bones.length; bones.push({ name: o.name, parent, pos: o.position.clone(), rot: o.quaternion.clone() }); }
    for (const c of o.children) walk(c, me);
  };
  walk(root, -1);
  return { bones, at, rest: bones.map((b) => root.getObjectByName(b.name)!.getWorldPosition(new Vector3())) };
}

/** Osso do jogo e osso do clipe humano. */
const MAP: Record<string, string> = {
  hips: 'pelvis', spine: 'spine_02', chest: 'spine_03', head: 'head',
  ...Object.fromEntries(SIDES.flatMap((s) => [['upperarm', 'upperarm'], ['lowerarm', 'lowerarm'], ['wrist', 'hand'], ['upperleg', 'thigh'], ['lowerleg', 'calf'], ['foot', 'foot'], ['toes', 'ball']].map(([a, b]) => [a + s, `${b}_${s}`]))),
};
type Curve = { evaluate(t: number): ArrayLike<number> };
/** O esqueleto humano e a fila com todos os movimentos. */
export interface Human { names: string[]; parent: number[]; at: Record<string, number>; pos: Vector3[]; rot: Quaternion[]; restP: Vector3[]; restQ: Quaternion[]; turn: (Curve | null)[]; slide: (Curve | null)[]; where: Record<string, [number, number]> }
export function readHuman(root: Object3D, line: AnimationClip): Human {
  root.updateMatrixWorld(true);
  const h: Human = { names: [], parent: [], at: {}, pos: [], rot: [], restP: [], restQ: [], turn: [], slide: [], where: {} };
  const walk = (o: Object3D, parent: number) => {
    let me = parent;
    if (o.userData.moves) h.where = o.userData.moves as Human['where'];
    if (o.name === 'root' || parent >= 0) {
      me = h.at[o.name] = h.names.length;
      h.names.push(o.name); h.parent.push(parent); h.pos.push(o.position.clone()); h.rot.push(o.quaternion.clone());
      h.restP.push(o.getWorldPosition(new Vector3())); h.restQ.push(o.getWorldQuaternion(new Quaternion())); h.turn.push(null); h.slide.push(null);
    }
    for (const c of o.children) walk(c, me);
  };
  walk(root, -1);
  for (const k of line.tracks as (KeyframeTrack & { createInterpolant(): Curve })[]) {
    const dot = k.name.lastIndexOf('.'), i = h.at[k.name.slice(0, dot)];
    if (i !== undefined) h[k.name.endsWith('quaternion') ? 'turn' : 'slide'][i] = k.createInterpolant();
  }
  return h;
}

/** Referencial com a direção do osso e um lado, para o giro em volta do próprio osso também combinar. */
function frame(dir: Vector3, side: Vector3): Quaternion {
  const x = dir.clone().normalize(), y = side.clone().addScaledVector(x, -side.dot(x)).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y)));
}
interface Fit { from: number[]; base: Quaternion[]; undo: Quaternion[]; k: number }
const fits = new WeakMap<Skeletal, Fit>();
/** Quanto cada osso do repouso do jogo precisa girar para coincidir com o repouso do clipe. */
function fit(src: Human, dst: Skeletal): Fit {
  let f = fits.get(dst);
  if (f) return f;
  const restQ: Quaternion[] = [];
  dst.bones.forEach((b, i) => { restQ[i] = b.parent < 0 ? b.rot.clone() : restQ[b.parent]!.clone().multiply(b.rot); });
  const D = (a: string, b: string) => new Vector3().subVectors(dst.rest[dst.at[b]!]!, dst.rest[dst.at[a]!]!).normalize(), S = (a: string, b: string) => new Vector3().subVectors(src.restP[src.at[b]!]!, src.restP[src.at[a]!]!).normalize();
  const base = dst.bones.map((b, i) => {
    const s = b.name.slice(-1), n = b.name.slice(0, -1), ahead = new Vector3(0, 0, 1), fix = new Quaternion();
    if (/^(upperarm|lowerarm|wrist)$/.test(n)) {
      // Repouso do clipe: braços abertos, palma para baixo e polegar à frente. O eixo da arma sai pelo lado do polegar.
      const thumb = new Vector3(0, 1, 0).applyQuaternion(restQ[dst.at[`handslot${s}`]!]!), fore = D(`lowerarm${s}`, `wrist${s}`);
      if (n === 'upperarm') fix.copy(frame(S(`upperarm_${s}`, `lowerarm_${s}`), ahead)).multiply(frame(D(b.name, `lowerarm${s}`), fore).invert());
      else if (n === 'lowerarm') fix.copy(frame(S(`lowerarm_${s}`, `hand_${s}`), ahead)).multiply(frame(fore, thumb).invert());
      else fix.copy(frame(new Vector3(s === 'l' ? 1 : -1, 0, 0), ahead)).multiply(frame(D(b.name, `hand${s}`), thumb).invert());
    } else if (n === 'upperleg') fix.setFromUnitVectors(D(b.name, `lowerleg${s}`), S(`thigh_${s}`, `calf_${s}`));
    else if (n === 'lowerleg') fix.setFromUnitVectors(D(b.name, `foot${s}`), S(`calf_${s}`, `foot_${s}`));
    return fix.multiply(restQ[i]!);
  });
  const leg = (p: Vector3[], a: number, b: number, c: number) => p[a]!.distanceTo(p[b]!) + p[b]!.distanceTo(p[c]!);
  f = { from: dst.bones.map((b) => src.at[MAP[b.name] ?? ''] ?? -1), base, undo: src.restQ.map((q) => q.clone().invert()), k: leg(dst.rest, dst.at.upperlegl!, dst.at.lowerlegl!, dst.at.footl!) / leg(src.restP, src.at.thigh_l!, src.at.calf_l!, src.at.foot_l!) };
  fits.set(dst, f);
  return f;
}

/** O que as mãos levam fora do golpe, quando não é uma espada: muda só a pose de braço. */
export type Load = 'cajado' | 'adagas' | 'escudo' | 'foice' | 'besta' | 'duas' | 'nada';
/** Braços emprestados de outro movimento: quanto cada um deixa de seguir as pernas. */
export interface Arms { move: MoveName; l: number; r: number }
/** Braços de quem anda armado. Sem arma, os dois balançam soltos. */
export const CARRY: Record<Load | 'espada', Arms | null> = {
  espada: { move: 'repouso', l: 0, r: 0.6 }, cajado: { move: 'lanca_parada', l: 0, r: 0.92 }, foice: { move: 'lanca_parada', l: 0, r: 0.92 }, adagas: { move: 'repouso', l: 0, r: 0.3 },
  escudo: { move: 'escudo_erguido', l: 0.7, r: 0.5 }, besta: { move: 'mira_alta', l: 1, r: 1 }, duas: { move: 'duas_maos', l: 0.96, r: 0.96 }, nada: null,
};
/** A guarda de cada arma, parada e em movimento. */
export const GUARD: Record<Load | 'espada', MoveName> = { espada: 'espada_erguida', cajado: 'duas_maos', foice: 'duas_maos', duas: 'duas_maos', adagas: 'prontidao', escudo: 'escudo_erguido', besta: 'mira_alta', nada: 'prontidao' };

/** Para onde a lâmina vai no golpe, em volta do cabo: o fio gira até ficar na frente. */
export const EDGES = new WeakMap<AnimationClip, Record<'l' | 'r', number>>();

const CHIN = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.2);

export function perform(name: MoveName, src: Human, dst: Skeletal, arms: Arms | null = null): AnimationClip {
  const move: Move = moveOf(name), F = fit(src, dst), [start, duration] = src.where[name]!, n = Math.max(2, Math.round(duration * FPS) + 1), times = new Float32Array(n), count = dst.bones.length;
  const two = move.two || (!!arms && arms.l > 0.5 && !!moveOf(arms.move).two), [armStart, armSpan] = arms ? src.where[arms.move]! : [0, 1];
  const borrowed = src.names.map((b) => (arms && /^(clavicle|upperarm|lowerarm|hand)_/.test(b) ? arms[b.slice(-1) as 'l' | 'r'] : 0));
  const sq = src.names.map(() => new Quaternion()), sp = src.names.map(() => new Vector3()), lq = new Quaternion(), aq = new Quaternion(), lp = new Vector3();
  const wq = dst.bones.map(() => new Quaternion()), wp = dst.bones.map(() => new Vector3()), local = dst.bones.map((b) => b.rot.clone());
  const out = dst.bones.map(() => new Float32Array(n * 4)), hips = new Float32Array(n * 3), th = dst.at.hips!, sh = src.at.pelvis!;
  const place = (i: number) => { const b = dst.bones[i]!; if (b.parent >= 0 && i !== th) wp[i]!.copy(b.pos).applyQuaternion(wq[b.parent]!).add(wp[b.parent]!); };
  /** Refaz a posição e a rotação de mundo de quem está preso a `i`. */
  const settle = (i: number) => { for (let j = i + 1; j < count; j++) { let p = dst.bones[j]!.parent; while (p > i) p = dst.bones[p]!.parent; if (p === i) { wq[j]!.copy(wq[dst.bones[j]!.parent]!).multiply(local[j]!); place(j); } } };
  const setWorld = (i: number, q: Quaternion) => { wq[i]!.copy(q); local[i]!.copy(wq[dst.bones[i]!.parent]!).invert().multiply(q); settle(i); };
  const aim = (i: number, child: number, to: Vector3) => setWorld(i, new Quaternion().setFromUnitVectors(new Vector3().subVectors(wp[child]!, wp[i]!).normalize(), new Vector3().subVectors(to, wp[i]!).normalize()).multiply(wq[i]!));
  /** Dobra dois ossos até a ponta chegar ao alvo, com a junta do lado de `hint`. */
  const bend = (a: number, b: number, c: number, to: Vector3, hint: Vector3) => {
    const l1 = wp[a]!.distanceTo(wp[b]!), l2 = wp[b]!.distanceTo(wp[c]!), dir = new Vector3().subVectors(to, wp[a]!), d = Math.min(Math.max(dir.length(), Math.abs(l1 - l2) + 0.01), (l1 + l2) * 0.9985);
    dir.normalize();
    const side = hint.clone().addScaledVector(dir, -hint.dot(dir));
    if (side.lengthSq() < 1e-8) return;
    side.normalize();
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), A = wp[a]!.clone();
    aim(a, b, A.clone().addScaledVector(dir, x).addScaledVector(side, Math.sqrt(Math.max(0, l1 * l1 - x * x)))); aim(b, c, A.addScaledVector(dir, d));
  };
  const straight = new Quaternion(), half = new Quaternion(), none = new Quaternion(), tips: Record<'l' | 'r', { at: Vector3; q: Quaternion }[]> = { l: [], r: [] };
  for (let f = 0; f < n; f++) {
    const t = (times[f] = Math.min(duration, f / FPS)), at = start + t, armAt = armStart + (t % armSpan);
    src.names.forEach((_, i) => {
      const p = src.parent[i]!, r = src.turn[i]?.evaluate(at);
      if (p < 0) { sq[i]!.copy(src.restQ[i]!); sp[i]!.copy(src.restP[i]!); return; }
      if (r) lq.set(r[0]!, r[1]!, r[2]!, r[3]!).normalize(); else lq.copy(src.rot[i]!);
      if (borrowed[i]) { const a = src.turn[i]!.evaluate(armAt); lq.slerp(aq.set(a[0]!, a[1]!, a[2]!, a[3]!).normalize(), borrowed[i]!); }
      const m = src.slide[i]?.evaluate(at);
      if (m) lp.set(m[0]!, m[1]!, m[2]!); else lp.copy(src.pos[i]!);
      sq[i]!.copy(sq[p]!).multiply(lq); sp[i]!.copy(lp).applyQuaternion(sq[p]!).add(sp[p]!);
    });
    if (move.upright) {
      // Endireita o tronco e leva os braços junto; a cabeça continua olhando para onde olhava.
      const up = new Vector3(0, 1, 0).applyQuaternion(aq.copy(sq[src.at.spine_03!]!).multiply(F.undo[src.at.spine_03!]!));
      straight.slerpQuaternions(none, lq.setFromUnitVectors(up, RAD_UP), move.upright); half.slerpQuaternions(none, straight, 0.5);
    }
    dst.bones.forEach((b, i) => {
      const s = F.from[i]!;
      if (b.parent < 0) { wq[i]!.identity(); wp[i]!.set(0, 0, 0); local[i]!.identity(); return; }
      if (s >= 0) {
        wq[i]!.copy(sq[s]!).multiply(F.undo[s]!).multiply(F.base[i]!);
        if (move.upright && /^(spine|chest|upperarm|lowerarm|wrist)/.test(b.name)) wq[i]!.premultiply(b.name === 'spine' ? half : straight);
        // O manequim de origem olha para o chão perto dos pés; aqui o olhar vai à frente.
        if (b.name === 'head') wq[i]!.multiply(CHIN);
        local[i]!.copy(wq[b.parent]!).invert().multiply(wq[i]!);
      } else { local[i]!.copy(b.rot); wq[i]!.copy(wq[b.parent]!).multiply(local[i]!); }
      if (i === th) wp[i]!.subVectors(sp[sh]!, src.restP[sh]!).multiplyScalar(F.k).add(dst.rest[th]!).setY(wp[i]!.y - (move.stride ? 0.03 : 0)); else place(i);
    });
    // Pés no chão: o tornozelo vai aonde o original foi, na medida desta perna.
    for (const s of SIDES) {
      const a = dst.at[`upperleg${s}`]!, b = dst.at[`lowerleg${s}`]!, c = dst.at[`foot${s}`]!, ss = src.at[`foot_${s}`]!, keep = wq[c]!.clone(), hip = sp[src.at[`thigh_${s}`]!]!;
      const to = new Vector3().subVectors(sp[ss]!, src.restP[ss]!).multiplyScalar(F.k).add(dst.rest[c]!);
      to.x -= dst.rest[c]!.x * 0.2; if (move.stride) to.z = sp[ss]!.z * F.k * move.stride;
      const line = new Vector3().subVectors(sp[ss]!, hip).normalize(), knee = new Vector3().subVectors(sp[src.at[`calf_${s}`]!]!, hip);
      knee.addScaledVector(line, -knee.dot(line)).add(new Vector3(0, 0, 0.02).applyQuaternion(lq.copy(sq[ss]!).multiply(F.undo[ss]!)));
      bend(a, b, c, to, knee); setWorld(c, keep);
    }
    if (two) {
      const tr = dst.at.handslotr!, tl = dst.at.handslotl!, wl = dst.at.wristl!, ul = dst.at.upperarml!, el = dst.at.lowerarml!;
      const axis = new Vector3(0, 1, 0).applyQuaternion(wq[tr]!), rel = new Vector3().subVectors(wp[tl]!, wp[tr]!), along = rel.dot(axis), off = Math.sqrt(Math.max(0, rel.lengthSq() - along * along)), w = 1 - Math.min(1, Math.max(0, (off - 0.22) / 0.25));
      if (w > 0) {
        // A esquerda fica onde o clipe a põe ao longo da haste, sem encostar na direita.
        const spot = Math.abs(along) < 0.13 ? 0.13 * Math.sign(along || 1) : Math.max(-0.6, Math.min(0.6, along)), to = wp[tl]!.clone().lerp(axis.clone().multiplyScalar(spot).add(wp[tr]!), w), y = new Vector3(0, 1, 0).applyQuaternion(wq[tl]!);
        if (y.dot(axis) < 0) axis.negate();
        const hand = new Quaternion().slerp(new Quaternion().setFromUnitVectors(y, axis), w).multiply(wq[wl]!), inv = wq[wl]!.clone().invert(), slot = inv.clone().multiply(wq[tl]!), arm = wp[tl]!.clone().sub(wp[wl]!).applyQuaternion(inv);
        const line = new Vector3().subVectors(wp[wl]!, wp[ul]!).normalize(), elbow = new Vector3().subVectors(wp[el]!, wp[ul]!); elbow.addScaledVector(line, -elbow.dot(line)).add(new Vector3(0.05, -0.12, 0));
        // A palma encosta no cabo e o pulso gira em volta dele até seguir o antebraço.
        for (let pass = 0; ; pass++) {
          bend(ul, el, wl, to.clone().sub(arm.clone().applyQuaternion(hand)), elbow);
          if (pass === 2) break;
          const fore = new Vector3().subVectors(wp[wl]!, wp[el]!).projectOnPlane(axis), ahead = new Vector3(-1, 0, 0).applyQuaternion(slot).applyQuaternion(hand).projectOnPlane(axis);
          hand.premultiply(new Quaternion().setFromAxisAngle(axis, Math.atan2(new Vector3().crossVectors(ahead, fore).dot(axis), ahead.dot(fore)) * 0.7 * w));
        }
        setWorld(wl, hand);
      }
    }
    if (move.hit) for (const s of SIDES) { const i = dst.at[`handslot${s}`]!; tips[s].push({ at: new Vector3(0, 0.8, 0).applyQuaternion(wq[i]!).add(wp[i]!), q: wq[i]!.clone() }); }
    wp[th]!.toArray(hips, f * 3);
    local.forEach((q, i) => {
      const a = out[i]!;
      if (f && q.x * a[f * 4 - 4]! + q.y * a[f * 4 - 3]! + q.z * a[f * 4 - 2]! + q.w * a[f * 4 - 1]! < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      q.toArray(a, f * 4);
    });
  }
  const tracks: KeyframeTrack[] = dst.bones.map((b, i) => new QuaternionKeyframeTrack(`${b.name}.quaternion`, times, out[i]!));
  tracks.push(new VectorKeyframeTrack('hips.position', times, hips));
  const clip = new Clip(name, duration, tracks);
  if (move.hit) {
    const edge = (list: { at: Vector3; q: Quaternion }[]) => {
      const sum = new Vector3();
      for (let f = Math.max(1, Math.round(move.hit![0] * FPS)); f <= Math.min(n - 1, Math.round(move.hit![1] * FPS)); f++) sum.add(new Vector3().subVectors(list[f]!.at, list[f - 1]!.at).applyQuaternion(list[f]!.q.clone().invert()));
      return Math.atan2(sum.z, -sum.x);
    };
    EDGES.set(clip, { l: edge(tips.l), r: edge(tips.r) });
  }
  return clip;
}
export const isMove = (n: string): n is MoveName => n in MOVES;
