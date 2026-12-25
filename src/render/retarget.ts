import { type AnimationClip, AnimationClip as Clip, type KeyframeTrack, Object3D, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from 'three';

/**
 * Leva os clipes da KayKit, feitos para corpos de perna curta, a um esqueleto adulto com os mesmos ossos.
 * As rotações valem como estão. Muda o que depende de medida: altura do quadril, pés no chão (perna resolvida
 * de novo por dois ossos) e a mão esquerda no cabo das armas de duas mãos.
 */
const FPS = 30, SIDES = ['l', 'r'] as const;
/** Passada horizontal em relação ao clipe original. Perna adulta daria 2,3; assim o passo fica natural na velocidade do jogo. */
export const STRIDE = 1.7;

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

const v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3(), q1 = new Quaternion();
class Pose {
  p: Vector3[]; q: Quaternion[]; lq: Quaternion[]; lp: Vector3[];
  constructor(readonly s: Skeletal) { this.p = s.bones.map(() => new Vector3()); this.q = s.bones.map(() => new Quaternion()); this.lq = s.bones.map((b) => b.rot.clone()); this.lp = s.bones.map((b) => b.pos.clone()); }
  solve(from = 0) {
    this.s.bones.forEach((b, i) => {
      if (i < from) return;
      if (b.parent < 0) { this.p[i]!.copy(this.lp[i]!); this.q[i]!.copy(this.lq[i]!); return; }
      this.q[i]!.copy(this.q[b.parent]!).multiply(this.lq[i]!);
      this.p[i]!.copy(this.lp[i]!).applyQuaternion(this.q[b.parent]!).add(this.p[b.parent]!);
    });
  }
  /** Define a rotação de mundo de um osso; o pai já precisa estar resolvido. */
  setWorld(i: number, q: Quaternion) { this.lq[i]!.copy(this.q[this.s.bones[i]!.parent]!).invert().multiply(q); this.solve(i); }
}

/** Dobra dois ossos (coxa e canela, braço e antebraço) para a ponta chegar ao alvo, com o joelho no mesmo lado do original. */
function bend(t: Pose, a: number, b: number, c: number, target: Vector3, bendDir: Vector3) {
  const A = t.p[a]!, l1 = t.p[b]!.distanceTo(A), l2 = t.p[c]!.distanceTo(t.p[b]!);
  const dir = v1.copy(target).sub(A), d = Math.min(Math.max(dir.length(), Math.abs(l1 - l2) + 0.01), (l1 + l2) * 0.9985);
  dir.normalize();
  const side = v2.copy(bendDir).addScaledVector(dir, -bendDir.dot(dir));
  if (side.lengthSq() < 1e-8) return;
  side.normalize();
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const knee = new Vector3().copy(A).addScaledVector(dir, x).addScaledVector(side, h), end = new Vector3().copy(A).addScaledVector(dir, d);
  aim(t, a, b, knee); aim(t, b, c, end);
}
function aim(t: Pose, i: number, child: number, to: Vector3) {
  v3.copy(t.p[child]!).sub(t.p[i]!).normalize();
  const want = new Vector3().copy(to).sub(t.p[i]!).normalize();
  t.setWorld(i, new Quaternion().setFromUnitVectors(v3, want).multiply(t.q[i]!));
}

/**
 * O pulso adulto não dobra tanto quanto o do boneco: passando do natural, a dobra é amortecida. E o giro da mão
 * é dividido com o antebraço, como num braço de verdade, para a pele não torcer num ponto só.
 */
function wrist(t: Pose, side: string, swing = true) {
  const e = t.s.at[`lowerarm${side}`]!, w = t.s.at[`wrist${side}`]!, axis = t.s.bones[w]!.pos.clone().normalize(), hand = t.lq[w]!, EASY = 0.45;
  const delta = hand.clone().multiply(t.s.bones[w]!.rot.clone().invert());
  if (delta.w < 0) delta.set(-delta.x, -delta.y, -delta.z, -delta.w);
  const along = delta.x * axis.x + delta.y * axis.y + delta.z * axis.z, twist = new Quaternion(axis.x * along, axis.y * along, axis.z * along, delta.w).normalize(), bent = delta.clone().multiply(twist.clone().invert());
  const a = 2 * Math.acos(Math.min(1, Math.abs(bent.w)));
  if (swing && a > EASY) bent.copy(new Quaternion().slerp(bent, (EASY + (a - EASY) * 0.35) / a));
  const half = new Quaternion().slerp(twist, 0.55);
  hand.copy(half.clone().invert().multiply(bent).multiply(twist).multiply(t.s.bones[w]!.rot));
  t.lq[e]!.multiply(half);
  t.solve(e);
}

/** Braços de quem anda armado: `clip` é a pose de porte e `l`/`r` dizem quanto cada braço fica nela em vez de balançar solto. */
export interface Carry { clip: AnimationClip; l: number; r: number }

/** Onde a mão esquerda apoia a besta, no espaço da mão direita. */
const FOREND = new Vector3(0.3, 0.045, 0);

/** O que as mãos levam fora do golpe, quando não é uma espada: muda só a pose de braço e pulso. */
export type Load = 'cajado' | 'adagas' | 'escudo' | 'foice' | 'besta';
export function retarget(clip: AnimationClip, src: Skeletal, dst: Skeletal, carry?: Carry, grip?: number, load?: Load): AnimationClip {
  const pole = load === 'cajado' || load === 'foice', S = new Pose(src), T = new Pose(dst), n = Math.max(2, Math.round(clip.duration * FPS) + 1);
  const rot = src.bones.map(() => null as null | { evaluate(t: number): ArrayLike<number> }), mov = src.bones.map(() => null as null | { evaluate(t: number): ArrayLike<number> });
  for (const k of clip.tracks as (KeyframeTrack & { createInterpolant(): { evaluate(t: number): ArrayLike<number> } })[]) {
    const dot = k.name.lastIndexOf('.'), i = src.at[k.name.slice(0, dot)];
    if (i === undefined) continue;
    if (k.name.endsWith('quaternion')) rot[i] = k.createInterpolant(); else if (k.name.endsWith('position')) mov[i] = k.createInterpolant();
  }
  const times = new Float32Array(n), out = dst.bones.map(() => new Float32Array(n * 4)), hips = new Float32Array(n * 3);
  const sh = src.at.hips!, th = dst.at.hips!, restS = src.rest[sh]!, restT = dst.rest[th]!;
  const ankS = src.rest[src.at.footl!]!.y, ankT = dst.rest[dst.at.footl!]!.y, k = (restT.y - ankT) / (restS.y - ankS);
  // Deitado, o quadril desce à espessura do corpo; em pé, fica na altura da perna.
  const LOW = 0.17, lowT = restT.y * 0.13;
  // Saltos do pacote ficam baixos: um adulto pesado não sai um metro do chão.
  const lift = (up: number) => 0.22 * (1 - Math.exp(-up / 0.34));
  // Perto de em pé a descida é menor, para a base não virar agachamento.
  const height = (y: number, low: number) => (y >= restS.y ? restT.y + lift((y - restS.y) * k) : restT.y - (restT.y - low) * Math.min(1, (restS.y - y) / (restS.y - LOW)) ** 1.6);
  // Nestes clipes o esqueleto do pacote se desmonta: pernas e tronco vão cada um para um lado. O adulto cai inteiro.
  const apart = /^(Death|Skeletons_Awaken).*(Skeletons|Floor)/.test(clip.name);
  const calm = /^(Idle|Walking|Running|Interact|Use_Item)/.test(clip.name), shR = dst.at.handslotr!;
  // Andando, o boneco marcha de joelho alto; o adulto só tira o pé do chão.
  const step = clip.name.startsWith('Walking') ? 0.62 : 1;
  // Fora da luta os braços pendem ao lado do corpo. Parado, quase não se mexem; correndo, só fecham os cotovelos.
  const gait = /^Idle/.test(clip.name) ? 'idle' : /^Walking/.test(clip.name) ? 'walk' : /^Running/.test(clip.name) ? 'run' : '', stance = gait === 'idle' ? 1.02 : STRIDE;
  const twoHands = clip.name.startsWith('2H_Melee') || load === 'besta' || !!carry && carry.l > 0.5;
  const arms = SIDES.flatMap((s) => ['upperarm', 'lowerarm', 'wrist', 'hand', 'handslot'].flatMap((b) => {
    const i = src.at[b + s], k = carry?.clip.tracks.find((x) => x.name === `${b}${s}.quaternion`);
    return i !== undefined && k ? [{ i, q: new Quaternion().fromArray(k.values, 0), w: carry![s] }] : [];
  }));
  for (let f = 0; f < n; f++) {
    const t = (times[f] = Math.min(clip.duration, f / FPS));
    for (let i = 0; i < src.bones.length; i++) {
      const r = rot[i]?.evaluate(t), m = mov[i]?.evaluate(t);
      if (r) S.lq[i]!.set(r[0]!, r[1]!, r[2]!, r[3]!).normalize();
      if (m) S.lp[i]!.set(m[0]!, m[1]!, m[2]!);
    }
    for (const b of arms) S.lq[b.i]!.slerp(b.q, b.w);
    S.solve();
    dst.bones.forEach((b, i) => T.lq[i]!.copy(S.lq[src.at[b.name]!]!));
    const H = S.p[sh]!, up = Math.max(0, (H.y - restS.y) * k), extra = up - lift(up);
    // De tronco em pé, o ponto mais baixo é um agachamento; só deitado o quadril encosta no chão.
    const upright = Math.min(1, Math.max(0, (new Vector3(0, 1, 0).applyQuaternion(S.q[sh]!).y - 0.35) / 0.4)), low = lowT + (restT.y * 0.42 - lowT) * upright;
    // O nó raiz não se move no corpo novo: o deslocamento todo fica no quadril.
    T.lq[dst.at.root!]!.identity();
    const neck = v2.subVectors(S.p[src.at.head!]!, S.p[src.at.chest!]!).normalize(), flat = apart ? Math.min(1, Math.max(0, (0.55 - neck.y) / 0.4)) : 0;
    const travel = apart ? 1 : STRIDE, hipWorld = v1.set(H.x * travel, height(H.y, low), H.z * travel + restT.z);
    hipWorld.y += (lowT - hipWorld.y) * flat;
    T.lp[th]!.copy(hipWorld);
    T.lq[th]!.copy(S.q[sh]!);
    T.solve();
    if (flat) {
      // O quadril acompanha a linha do tronco deitado; o peito e a cabeça ficam como no original.
      const belly = dst.at.spine!, waist = T.q[belly]!.clone(), up = new Vector3(0, 1, 0).applyQuaternion(S.q[sh]!);
      const tilt = new Quaternion().slerp(new Quaternion().setFromUnitVectors(up, neck.setY(neck.y * 0.4).normalize()), flat);
      T.setWorld(th, tilt.clone().multiply(S.q[sh]!));
      T.setWorld(belly, waist.slerp(S.q[src.at.chest!]!, flat));
      T.setWorld(dst.at.chest!, S.q[src.at.chest!]!.clone());
    }
    // Os braços do pacote abrem para contornar um tronco largo; quando pendem, voltam para junto do corpo.
    for (const s of SIDES) {
      const u = dst.at[`upperarm${s}`]!, chest = T.q[dst.at.chest!]!, d = new Vector3().subVectors(T.p[dst.at[`lowerarm${s}`]!]!, T.p[u]!).normalize(), local = d.clone().applyQuaternion(q1.copy(chest).invert());
      const w = Math.min(1, Math.max(0, (-local.y - 0.25) / 0.45));
      if (w <= 0) continue;
      local.x *= 1 - 0.8 * w;
      T.setWorld(u, new Quaternion().setFromUnitVectors(d, local.normalize().applyQuaternion(chest)).multiply(T.q[u]!));
      const e = dst.at[`lowerarm${s}`]!, fore = new Vector3().subVectors(T.p[dst.at[`wrist${s}`]!]!, T.p[e]!).normalize(), lf = fore.clone().applyQuaternion(q1.copy(chest).invert());
      if (lf.x * (s === 'l' ? 1 : -1) <= 0) continue;
      lf.x *= 1 - 0.6 * w;
      T.setWorld(e, new Quaternion().setFromUnitVectors(fore, lf.normalize().applyQuaternion(chest)).multiply(T.q[e]!));
    }
    if (gait && !twoHands) for (const s of SIDES) {
      const sign = s === 'l' ? 1 : -1, u = dst.at[`upperarm${s}`]!, e = dst.at[`lowerarm${s}`]!, w = dst.at[`wrist${s}`]!, torso = T.q[dst.at.chest!]!.clone(), back = torso.clone().invert();
      const turn = (i: number, child: number, x: number, z: number, y: number, k: number) => {
        const d = new Vector3().subVectors(T.p[child]!, T.p[i]!).normalize(), local = d.clone().applyQuaternion(back);
        const want = new Vector3(sign * x, y + (local.y - y) * k, z + (local.z - z) * k).normalize().applyQuaternion(torso);
        T.setWorld(i, new Quaternion().setFromUnitVectors(d, want).multiply(T.q[i]!));
      };
      if (pole && s === 'r') { turn(u, e, 0.3, 0.02, -1, 0.15); turn(e, w, 0.42, 0.9, -0.45, 0.15); }
      else if (load === 'escudo' && s === 'l') { turn(u, e, 0.34, 0.04, -1, 0.15); turn(e, w, 0.16, 0.72, -0.8, 0.15); }
      else if (gait === 'idle') { turn(u, e, 0.17, -0.04, -1, 0.12); turn(e, w, 0.07, 0.24, -1, 0.12); }
      else if (gait === 'walk') { turn(u, e, 0.15, 0, -1, 0.55); turn(e, w, 0.04, 0.28, -1, 0.4); }
      else { turn(u, e, 0.2, 0, -0.9, 0.8); turn(e, w, -0.05, 0.6, -0.5, 0.7); }
    }
    if (calm && !twoHands) {
      // Fora do golpe, a ponta da arma desce.
      const lower = (wr: number, slot: number, to: Vector3, k: number) => {
        const tip = new Vector3(0, 1, 0).applyQuaternion(T.q[slot]!);
        T.setWorld(wr, new Quaternion().setFromUnitVectors(tip, tip.clone().lerp(to, k).normalize()).multiply(T.q[wr]!));
      };
      // O cajado e a foice são apoio: ficam em pé. Nas adagas, as duas pontas descem.
      if (pole && gait) lower(dst.at.wristr!, shR, new Vector3(0.05, 1, gait === 'run' ? 0.4 : -0.03).normalize(), 0.94);
      else lower(dst.at.wristr!, shR, new Vector3(0, -1, 0), gait === 'idle' ? 0.5 : 0.36);
      if (load === 'adagas') lower(dst.at.wristl!, dst.at.handslotl!, new Vector3(0.1, -1, 0.35).normalize(), 0.72);
      if (load === 'escudo' && gait) {
        // O escudo cobre o lado esquerdo, com a frente para fora e um pouco adiante.
        const wl = dst.at.wristl!, sl = dst.at.handslotl!, torso = T.q[dst.at.chest!]!, out = new Vector3(0.72, 0.06, 0.7).normalize().applyQuaternion(torso), front = new Vector3(0, 0, 1).applyQuaternion(T.q[sl]!);
        T.setWorld(wl, new Quaternion().setFromUnitVectors(front, out).multiply(T.q[wl]!));
      }
    }
    wrist(T, 'r'); if (!twoHands) wrist(T, 'l');
    for (const s of SIDES) {
      const [sa, sb, sc] = [src.at[`upperleg${s}`]!, src.at[`lowerleg${s}`]!, src.at[`foot${s}`]!], [ta, tb, tc] = [dst.at[`upperleg${s}`]!, dst.at[`lowerleg${s}`]!, dst.at[`foot${s}`]!];
      const foot = S.p[sc]!, A = S.p[sa]!;
      const goal = new Vector3((foot.x - A.x) * stance + T.p[ta]!.x, 0, (foot.z - A.z) * STRIDE + T.p[ta]!.z);
      goal.y = Math.max(ankT * 0.9, ankT + (foot.y - ankS) * k * step - extra);
      if (flat) {
        // A perna que ficou para trás no boneco continua presa ao corpo: estendida, uma mais dobrada que a outra.
        const away = new Vector3(0, -1, 0).applyQuaternion(T.q[th]!).setY(0).normalize().multiplyScalar(restT.y * (s === 'l' ? 0.72 : 0.88));
        goal.lerp(away.add(T.p[ta]!).setY(ankT).add(v3.set(s === 'l' ? 0.1 : -0.05, 0, 0)), flat);
      }
      // Joelho: para onde ele aponta no original; com a perna reta, para a frente do pé.
      const line = new Vector3().subVectors(foot, A).normalize(), knee = new Vector3().subVectors(S.p[sb]!, A);
      knee.addScaledVector(line, -knee.dot(line));
      const ahead = new Vector3().subVectors(S.p[src.at[`toes${s}`]!]!, foot).setLength(0.02);
      if (flat) knee.lerp(v3.set(s === 'l' ? 0.35 : -0.5, 1, 0), flat);
      bend(T, ta, tb, tc, goal, knee.add(ahead));
      T.setWorld(tc, S.q[sc]!);
    }
    if (load === 'besta') {
      // O boneco abre o braço para o lado; o adulto traz a coronha ao ombro. A altura da mão continua a do clipe.
      const reach = (side: string, slot: number, want: Vector3, elbow: Vector3) => {
        const w = dst.at[`wrist${side}`]!, keep = T.q[w]!.clone();
        bend(T, dst.at[`upperarm${side}`]!, dst.at[`lowerarm${side}`]!, w, want.sub(T.p[slot]!).add(T.p[w]!), elbow);
        T.setWorld(w, keep);
        // O pulso direito não cede: é ele que mantém a besta apontada para o alvo.
        if (side === 'l') wrist(T, side);
      };
      const tr = dst.at.handslotr!, drop = S.p[src.at.handslotr!]!.y - S.p[src.at.upperarmr!]!.y;
      reach('r', tr, T.p[dst.at.upperarmr!]!.clone().add(new Vector3(0.05, drop, 0.3)), new Vector3(-0.35, -1, -0.3));
      // A mão esquerda apoia por baixo, à frente do punho.
      reach('l', dst.at.handslotl!, FOREND.clone().applyQuaternion(T.q[tr]!).add(T.p[tr]!), new Vector3(0.35, -1, -0.15));
    } else if (twoHands) {
      const sl = src.at.handslotl!, sr = src.at.handslotr!, tl = dst.at.handslotl!, tr = dst.at.handslotr!;
      const rel = v2.subVectors(S.p[sl]!, S.p[sr]!).applyQuaternion(q1.copy(S.q[sr]!).invert()).clone(), off = Math.hypot(rel.x, rel.z), w = 1 - Math.min(1, Math.max(0, (off - 0.16) / 0.2));
      if (w > 0) {
        const want = new Vector3(0, grip ?? Math.sign(rel.y || 1) * Math.min(0.46, Math.max(0.2, Math.abs(rel.y) * 1.3)), 0).applyQuaternion(T.q[tr]!).add(T.p[tr]!);
        const wl = dst.at.wristl!, slot = q1.copy(T.q[wl]!).invert().clone().multiply(T.q[tl]!), arm = T.p[tl]!.clone().sub(T.p[wl]!).applyQuaternion(q1), at = T.p[tl]!.clone().lerp(want, w);
        const line = new Vector3().subVectors(S.p[src.at.wristl!]!, S.p[src.at.upperarml!]!).normalize(), elbow = new Vector3().subVectors(S.p[src.at.lowerarml!]!, S.p[src.at.upperarml!]!);
        elbow.addScaledVector(line, -elbow.dot(line)); if (elbow.lengthSq() < 1e-6) elbow.set(0.4, -1, -0.3);
        // A palma encosta no cabo: o eixo da mão acompanha o da arma e o pulso gira em volta dele até seguir o antebraço.
        const axis = new Vector3(0, 1, 0).applyQuaternion(T.q[tr]!), y = new Vector3(0, 1, 0).applyQuaternion(T.q[tl]!);
        if (y.dot(axis) < 0) axis.negate();
        const hand = new Quaternion().slerp(new Quaternion().setFromUnitVectors(y, axis), w).multiply(T.q[wl]!);
        for (let pass = 0; pass < 3; pass++) {
          bend(T, dst.at.upperarml!, dst.at.lowerarml!, wl, at.clone().sub(arm.clone().applyQuaternion(hand)), elbow);
          if (pass === 2) break;
          const fore = new Vector3().subVectors(T.p[wl]!, T.p[dst.at.lowerarml!]!).projectOnPlane(axis), ahead = new Vector3(-1, 0, 0).applyQuaternion(slot).applyQuaternion(hand).projectOnPlane(axis);
          const roll = Math.atan2(v3.crossVectors(ahead, fore).dot(axis), ahead.dot(fore));
          hand.premultiply(new Quaternion().setFromAxisAngle(axis, roll * 0.8 * w));
        }
        T.setWorld(wl, hand);
      }
      wrist(T, 'l', w <= 0);
    }
    T.lp[th]!.toArray(hips, f * 3);
    dst.bones.forEach((_, i) => {
      const q = T.lq[i]!, a = out[i]!;
      if (f && q.x * a[f * 4 - 4]! + q.y * a[f * 4 - 3]! + q.z * a[f * 4 - 2]! + q.w * a[f * 4 - 1]! < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      q.toArray(a, f * 4);
    });
  }
  const tracks: KeyframeTrack[] = dst.bones.map((b, i) => new QuaternionKeyframeTrack(`${b.name}.quaternion`, times, out[i]!));
  tracks.push(new VectorKeyframeTrack('hips.position', times, hips));
  return new Clip(clip.name, clip.duration, tracks);
}
