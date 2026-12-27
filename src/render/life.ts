import { MathUtils, type Object3D, Quaternion, Vector3 } from 'three';

/**
 * A camada de vida dos modelos novos, sobre os clipes. Segue os princípios clássicos da animação:
 * sobreposição (cada parte do corpo chega um pouco depois da outra e passa do ponto), exagero do gesto,
 * antecipação e esticada nos golpes, e ação secundária (respirar, piscar, olhar, pano e cabelo com atraso).
 * É só imagem: nada aqui muda alcance, tempo ou colisão.
 */
const DOWN = new Vector3(0, -1, 0), X = new Vector3(1, 0, 0);
const q1 = new Quaternion(), q2 = new Quaternion(), v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3();
const EULER = Math.PI * 2;

/** Mola amortecida: `hz` é a pressa e `zeta` abaixo de 1 deixa passar do ponto e voltar. */
class Spring {
  v = 0;
  constructor(public x: number, readonly hz: number, readonly zeta: number) {}
  step(goal: number, h: number) { const w = this.hz * EULER; this.v += (w * w * (goal - this.x) - 2 * this.zeta * w * this.v) * h; this.x += this.v * h; return this.x; }
}
/** A mesma mola para a rotação de um osso. */
class Lag {
  private q = new Quaternion(); private w = new Vector3(); private fresh = true;
  constructor(readonly bone: Object3D, readonly hz: number, readonly zeta: number) {}
  step(steps: number, h: number) {
    const goal = this.bone.quaternion, k = (this.hz * EULER) ** 2, c = 2 * this.zeta * this.hz * EULER;
    if (this.fresh) { this.q.copy(goal); this.w.set(0, 0, 0); this.fresh = false; return; }
    for (let i = 0; i < steps; i++) {
      turn(v1, q1.copy(goal).multiply(q2.copy(this.q).invert()));
      this.w.addScaledVector(v1, k * h).multiplyScalar(1 / (1 + c * h));
      const a = this.w.length() * h;
      if (a > 1e-7) this.q.premultiply(q1.setFromAxisAngle(v2.copy(this.w).normalize(), a));
    }
    this.bone.quaternion.copy(this.q);
  }
  reset() { this.fresh = true; }
}
/** Rotação como eixo vezes ângulo, pelo caminho curto. */
function turn(out: Vector3, q: Quaternion) {
  const s = q.w < 0 ? -1 : 1, n = Math.hypot(q.x, q.y, q.z);
  return n < 1e-8 ? out.set(0, 0, 0) : out.set(q.x, q.y, q.z).multiplyScalar((s * 2 * Math.atan2(n, Math.abs(q.w))) / n);
}
/** Pano, mecha ou corrente: um pêndulo com mola que tenta seguir o corpo. */
interface Sway {
  bone: Object3D; parent: Object3D; from: Sway | null; leg: Object3D | null; front: number;
  dir: Vector3; len: number; rest: Quaternion; hz: number; zeta: number; hang: number; max: number;
  tip: Vector3; vel: Vector3; world: Quaternion; pivot: Vector3;
}
const ARM = /^(upperarm|lowerarm|wrist)/;
const LAGS: [string, number, number, boolean][] = [
  // osso, pressa, amortecimento, e se vale para quem segura a arma com as duas mãos
  ['spine', 6.5, 0.6, true], ['chest', 5, 0.52, true], ['head', 4, 0.48, true],
  ['upperarml', 5.5, 0.55, false], ['lowerarml', 4.5, 0.5, false], ['wristl', 4, 0.45, false],
  ['upperarmr', 12, 0.65, false], ['lowerarmr', 11, 0.6, false], ['wristr', 9, 0.5, false],
];

export class Life {
  /** Ponto do mundo para onde olhar; sem ele, o olhar passeia. */
  look: Vector3 | null = null;
  /** De -1 (armando) a 1 (soltando o golpe). */
  strain = 0;
  dead = false;
  /** As duas mãos no cabo: os braços não podem ter sobra, ou a esquerda larga a haste. */
  firm = false;
  /** Vento contra o corpo, em m/s: no estúdio a personagem corre sem sair do lugar. */
  drift = 0;
  private raw = new Map<Object3D, Quaternion>();
  private bind = new Map<Object3D, Quaternion>();
  private lags: Lag[]; private sways: Sway[] = [];
  private stretch = new Spring(1, 4.2, 0.4); private gain = new Spring(1, 6, 0.8);
  private yaw = new Spring(0, 2.6, 0.75); private pitch = new Spring(0, 2.6, 0.75);
  private lean = new Spring(0, 2.4, 0.5); private bank = new Spring(0, 2.4, 0.5);
  private breath = 0; private effort = 0; private clock: number; private glance = 0; private gaze = 0; private lid = 0; private nextBlink: number; private nextGlance = 2;
  private last = new Vector3(); private speed = new Vector3(); private face = 0; private first = true;
  private seed: number;

  constructor(private root: Object3D, private body: Object3D, private bones: Record<string, Object3D>, private idle: Record<string, Quaternion>, private scale: number, private heavy: boolean) {
    this.seed = heavy ? 7 : 3; this.clock = this.seed; this.nextBlink = 1.2 + this.rand();
    this.lags = LAGS.filter(([n, , , both]) => bones[n] && (both || !heavy)).map(([n, hz, z]) => new Lag(bones[n]!, heavy ? hz * 0.78 : hz, z));
    for (const l of this.lags) this.raw.set(l.bone, l.bone.quaternion.clone());
    root.updateMatrixWorld(true);
    for (const n of ['hips', 'chest', 'head', 'upperlegl', 'upperlegr', 'lowerarml', 'lowerarmr']) if (bones[n]) this.bind.set(bones[n]!, bones[n]!.getWorldQuaternion(new Quaternion()));
    const add = (name: string, parent: string, dir: Vector3, len: number, o: Partial<Sway>) => {
      const bone = bones[name]; if (!bone) return null;
      const s: Sway = { bone, parent: bones[parent]!, from: null, leg: null, front: 0, dir: dir.normalize(), len: len * scale, rest: bone.quaternion.clone(), hz: 2, zeta: 0.35, hang: 0.3, max: 0.7, tip: new Vector3(), vel: new Vector3(), world: new Quaternion(), pivot: new Vector3(), ...o };
      this.sways.push(s); return s;
    };
    for (const [n, x, z] of [['mechaf', 0, 0.5], ['mechat', 0, -0.4], ['mechal', 0.4, 0], ['mechar', -0.4, 0]] as const) add(n, 'head', new Vector3(x, -1, z), 0.16, { hz: 3.4, zeta: 0.28, hang: 0.12, max: n === 'mechaf' ? 0.22 : 0.42 });
    for (let i = 0; i < 6; i++) {
      const b = bones[`aba${i}b`]; if (!b) continue;
      const g = ([30, 90, 150, -150, -90, -30][i]! * Math.PI) / 180, out = b.position.clone(), leg = bones[Math.sin(g) > 0 ? 'upperlegl' : 'upperlegr']!, front = Math.abs(g) < 1 ? 1 : Math.abs(g) > 2 ? -1 : 0;
      const a = add(`aba${i}a`, 'hips', out.clone(), out.length(), { leg, front, hz: 2.3, zeta: 0.34, hang: 0.3, max: 0.75 });
      add(`aba${i}b`, `aba${i}a`, new Vector3(out.x * 0.6, -0.26, out.z * 0.6), 0.27, { from: a, hz: 1.7, zeta: 0.26, hang: 0.35, max: 0.7 });
    }
    // Cachecol: três elos, cada um mais mole que o anterior; o peito faz o papel da coxa e segura o pano do lado de fora.
    if (bones.lenco1 && bones.lenco1.position.length() > 0.215) {
      const down = bones.lenco1.position.clone().normalize(); let from: Sway | null = null;
      for (let i = 0; i < 3; i++) from = add(`lenco${i}`, i ? `lenco${i - 1}` : 'chest', down.clone(), 0.22, { from, leg: bones.chest!, front: -1, hz: [2.0, 1.5, 1.25][i]!, zeta: [0.34, 0.26, 0.2][i]!, hang: [0.35, 0.4, 0.42][i]!, max: [1.0, 0.85, 0.8][i]! });
    }
    add('chaves', 'hips', DOWN.clone(), 0.17, { hz: 1.9, zeta: 0.14, hang: 0.85, max: 0.9 });
    for (const s of ['l', 'r']) add(`pingo${s}`, `lowerarm${s}`, DOWN.clone(), 0.13, { hz: 2.2, zeta: 0.12, hang: 0.97, max: 3 });
  }
  /** Sorteio próprio, para a mesma cena sair sempre igual. */
  private rand() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  /** Um tranco: positivo estica o corpo, negativo amassa. */
  punch(k: number) { this.stretch.v += k * this.stretch.hz * EULER; this.effort = Math.min(1, this.effort + Math.abs(k) * 4); }
  /** Devolve os ossos ao que o clipe deixou, porque o mixer só escreve quando o valor muda. */
  restore() { for (const [b, q] of this.raw) b.quaternion.copy(q); }

  update(dt: number, moving: boolean) {
    for (const [b, q] of this.raw) q.copy(b.quaternion);
    const snap = this.first, t = Math.min(dt, 0.1), steps = Math.max(1, Math.ceil(t / (1 / 90))), h = t / steps, B = this.bones;
    this.root.getWorldPosition(v1);
    if (snap) { this.last.copy(v1); this.face = this.root.rotation.y; }
    const jump = v1.distanceTo(this.last) > 1.2;
    if (t > 0.004) {
      // Peso: o tronco inclina na arrancada, na freada e na curva.
      const turned = MathUtils.euclideanModulo(this.root.rotation.y - this.face + Math.PI, EULER) - Math.PI; this.face = this.root.rotation.y;
      v2.copy(v1).sub(this.last).divideScalar(t).setY(0); if (jump) v2.copy(this.speed);
      const push = v3.copy(v2).sub(this.speed).divideScalar(Math.max(t, 1 / 60)); this.speed.lerp(v2, 1 - Math.exp(-t * 12));
      const s = Math.sin(this.face), c = Math.cos(this.face), pace = this.speed.length();
      const fore = MathUtils.clamp((push.x * s + push.z * c) * 0.011, -0.24, 0.24), side = MathUtils.clamp((turned / t) * pace * -0.012, -0.2, 0.2);
      for (let i = 0; i < steps; i++) { this.lean.step(fore, h); this.bank.step(side, h); }
      this.last.copy(v1);
    }
    this.clock += t;
    this.effort = Math.max(0, this.effort - t * 0.22); if (moving) this.effort = Math.min(0.7, this.effort + t * 0.35);
    this.breath += t * EULER * ((this.heavy ? 0.2 : 0.27) + this.effort * 0.45);
    for (let i = 0; i < steps; i++) { this.stretch.step(this.strain < 0 ? 1 - 0.035 * -this.strain : 1, h); this.gain.step(1 + Math.abs(this.strain) * (this.strain < 0 ? 0.16 : 0.1), h); }

    // Exagero: a pose do golpe se afasta mais da pose de descanso, sempre na direção que o clipe já ia.
    const extra = this.gain.x - 1;
    if (Math.abs(extra) > 0.004) for (const n of ['spine', 'chest', 'head']) {
      const b = B[n]!, base = this.idle[n]; if (!base) continue;
      turn(v1, q1.copy(base).invert().multiply(b.quaternion)); const a = Math.min(v1.length() * extra, 0.3);
      if (a > 1e-5) b.quaternion.multiply(q1.setFromAxisAngle(v1.normalize(), a));
    }
    const calm = this.dead ? 0 : 1 - Math.min(1, Math.abs(this.strain));
    this.eyes(t, steps, h, calm);
    if (!this.dead) {
      const amp = 0.6 + this.effort, air = Math.sin(this.breath), c = this.clock;
      this.tilt(B.spine!, 0, -0.010 * amp * air + this.lean.x * 0.6 + 0.007 * Math.sin(c * 0.71) * calm, this.bank.x * 0.6 + 0.012 * Math.sin(c * 0.53) * calm);
      this.tilt(B.chest!, this.yaw.x * 0.3 + 0.010 * Math.sin(c * 0.39 + 1) * calm, -0.022 * amp * air + this.lean.x * 0.4 + this.pitch.x * 0.2, this.bank.x * 0.4);
      this.tilt(B.head!, this.yaw.x * 0.7, this.pitch.x * 0.8 + 0.014 * amp * air - this.lean.x * 0.5, -this.bank.x * 0.6 + 0.02 * Math.sin(c * 0.47 + 2) * calm);
      B.chest!.scale.setScalar(1 + 0.011 * amp * air);
    } else B.chest!.scale.setScalar(1);
    if (jump) this.lags.forEach((l) => l.reset());
    for (const l of this.lags) { if (this.firm && ARM.test(l.bone.name)) l.reset(); else l.step(steps, h); }
    const y = MathUtils.clamp(this.stretch.x, 0.86, 1.14), side = 1 / Math.sqrt(y);
    this.body.scale.set(this.scale * side, this.scale * y, this.scale * side);
    this.cloth(steps, h, snap || jump);
    this.first = false;
  }
  /** Gira um osso em volta dos eixos da personagem: guinada, inclinação para a frente e para o lado. */
  private tilt(b: Object3D, yaw: number, pitch: number, roll: number) {
    b.parent!.getWorldQuaternion(q1); this.root.getWorldQuaternion(q2).invert(); q2.multiply(q1);
    const a = Math.hypot(yaw, pitch, roll); if (a < 1e-5) return;
    v1.set(pitch / a, yaw / a, roll / a).applyQuaternion(q2.invert()); b.quaternion.premultiply(q1.setFromAxisAngle(v1, a));
  }
  private eyes(t: number, steps: number, h: number, calm: number) {
    let yaw = 0, pitch = 0;
    if (this.look) {
      this.bones.head!.getWorldPosition(v1); v2.copy(this.look).sub(v1).applyQuaternion(this.root.getWorldQuaternion(q1).invert());
      const a = Math.atan2(v2.x, v2.z), reach = 1 - MathUtils.smoothstep(Math.abs(a), 1.5, 2.3);
      yaw = MathUtils.clamp(a, -0.95, 0.95) * reach; pitch = MathUtils.clamp(-Math.atan2(v2.y, Math.hypot(v2.x, v2.z)), -0.4, 0.45) * reach;
    } else {
      if ((this.nextGlance -= t) < 0) { this.nextGlance = 1.6 + this.rand() * 3.4; this.glance = this.rand() < 0.4 ? 0 : (this.rand() - 0.5) * 0.9; this.gaze = (this.rand() - 0.5) * 0.16; if (this.rand() < 0.6) this.nextBlink = 0.05; }
      yaw = this.glance; pitch = this.gaze;
    }
    for (let i = 0; i < steps; i++) { this.yaw.step(yaw * (0.35 + 0.65 * calm), h); this.pitch.step(pitch * (0.35 + 0.65 * calm), h); }
    // Piscar: fecha depressa, abre devagar.
    if ((this.nextBlink -= t) < -0.2) this.nextBlink = this.rand() < 0.18 ? 0.12 : 1.4 + this.rand() * 3.6;
    const k = -this.nextBlink, shut = this.dead ? 1 : k <= 0 ? 0 : k < 0.06 ? k / 0.06 : Math.max(0, 1 - (k - 0.08) / 0.11);
    this.lid = Math.min(1, shut); this.close(Math.max(this.lid, this.strain > 0.5 ? 0.25 : 0));
  }
  private close(k: number) {
    for (const s of ['l', 'r']) { const b = this.bones[`palpebra${s}`]; if (!b) continue; const rest = (b.userData.rest ??= b.quaternion.clone()) as Quaternion; b.quaternion.copy(rest).multiply(q1.setFromAxisAngle(X, k * LID)); }
  }
  private cloth(steps: number, h: number, snap: boolean) {
    this.root.updateMatrixWorld(true);
    const floor = this.root.position.y + 0.03;
    const D = new Quaternion(), L = new Quaternion(), goal = new Vector3(), aim = new Vector3(), thigh = new Vector3(), fwd = new Vector3(Math.sin(this.root.rotation.y), 0, Math.cos(this.root.rotation.y));
    for (const s of this.sways) {
      s.bone.getWorldPosition(s.pivot);
      if (s.leg) s.leg.getWorldQuaternion(L).multiply(q1.copy(this.bind.get(s.leg)!).invert());
      if (s.from) { D.copy(s.from.world); s.pivot.copy(s.bone.position).multiplyScalar(this.scale).applyQuaternion(D).add(s.from.pivot); }
      else {
        s.parent.getWorldQuaternion(D).multiply(q1.copy(this.bind.get(s.parent)!).invert());
        if (s.leg) D.slerp(L, 0.55);
      }
      aim.copy(s.dir).applyQuaternion(D);
      goal.copy(aim).multiplyScalar(1 - s.hang).addScaledVector(DOWN, s.hang).normalize();
      if (snap) { s.tip.copy(s.pivot).addScaledVector(goal, s.len); s.vel.set(0, 0, 0); }
      const w = s.hz * EULER, k = w * w, c = 2 * s.zeta * w;
      for (let i = 0; i < steps; i++) {
        v1.copy(goal).multiplyScalar(s.len).add(s.pivot).sub(s.tip);
        s.vel.addScaledVector(v1, k * h).multiplyScalar(1 / (1 + c * h)); s.tip.addScaledVector(s.vel, h).addScaledVector(fwd, -this.drift * h);
      }
      v2.copy(s.tip).sub(s.pivot); if (v2.lengthSq() < 1e-8) v2.copy(goal); v2.normalize();
      const off = v2.angleTo(aim); if (off > s.max) v2.lerp(aim, 1 - s.max / off).normalize();
      if (s.leg && s.front) { thigh.copy(s.dir).applyQuaternion(L); const inside = (v2.dot(fwd) - thigh.dot(fwd)) * s.front; if (inside < 0) v2.addScaledVector(fwd, -inside * s.front).normalize(); }
      if (s.pivot.y + v2.y * s.len < floor) { v2.y = Math.max(-1, (floor - s.pivot.y) / s.len); v2.normalize(); }
      // A ponta volta para o comprimento do pano; a velocidade que esticaria some.
      goal.copy(s.pivot).addScaledVector(v2, s.len); s.vel.addScaledVector(v1.copy(goal).sub(s.tip), Math.min(20, 0.2 / Math.max(h, 1e-3))); s.tip.copy(goal);
      if (s.vel.lengthSq() > 144) s.vel.setLength(12);
      s.world.setFromUnitVectors(aim, v2).multiply(D);
      if (s.from) q1.copy(s.from.world).invert(); else s.parent.getWorldQuaternion(q1).invert();
      s.bone.quaternion.copy(q1).multiply(s.world);
    }
  }
}
/** Quanto a pálpebra gira para cobrir o olho. */
const LID = 0.62;
