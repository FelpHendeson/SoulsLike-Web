import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Mesh, type Object3D, ShaderMaterial, Vector3 } from 'three';

/** Fita de luz presa à lâmina: liga as últimas posições da arma e acaba em ponta. É só imagem. */
const KEEP = 0.17, SUB = 5, MAX = 90;
interface Sample { a: Vector3; b: Vector3; t: number }
const p0 = new Vector3(), p1 = new Vector3();

export class Trail {
  readonly mesh: Mesh;
  private list: Sample[] = [];
  private pos = new Float32Array(MAX * 6); private uv = new Float32Array(MAX * 4);
  readonly color: { value: Color };
  /** `base` e `tip` são pontos da arma, no espaço da mão. */
  constructor(private slot: Object3D, private base: Vector3, private tip: Vector3, color: string) {
    const g = new BufferGeometry(), index: number[] = [];
    g.setAttribute('position', new BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage)); g.setAttribute('uv', new BufferAttribute(this.uv, 2).setUsage(DynamicDrawUsage));
    for (let i = 0; i < MAX - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(index);
    this.color = { value: new Color(color) };
    this.mesh = new Mesh(g, new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { color: this.color },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      // Três planos duros: branco no fio, cor no meio, cor escura na sobra.
      fragmentShader: `varying vec2 vUv; uniform vec3 color;
        void main(){
          float age = vUv.x, w = vUv.y;
          if (w < 0.30 + age * 0.68 + 0.05 * sin(age * 34.0)) discard;
          float core = step(0.84 + age * 0.12, w), mid = step(0.62 + age * 0.26, w);
          gl_FragColor = vec4(mix(mix(color * 0.45, color, mid), vec3(1.0), core * 0.9), 1.0 - age * age * 0.7);
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  update(dt: number, on: boolean) {
    for (const s of this.list) s.t += dt;
    while (this.list.length && this.list[0]!.t > KEEP) this.list.shift();
    if (on && dt > 0.002) {
      this.slot.updateWorldMatrix(true, false);
      this.list.push({ a: this.base.clone().applyMatrix4(this.slot.matrixWorld), b: this.tip.clone().applyMatrix4(this.slot.matrixWorld), t: 0 });
      if (this.list.length > MAX / SUB) this.list.shift();
    }
    const n = this.list.length; this.mesh.visible = n > 1;
    if (n < 2) return;
    let k = 0;
    const at = (i: number) => this.list[Math.min(n - 1, Math.max(0, i))]!;
    for (let i = 0; i < n - 1; i++) for (let s = 0; s < SUB; s++) {
      const u = s / SUB, c = [at(i - 1), at(i), at(i + 1), at(i + 2)] as const;
      curve(p0, c[0].a, c[1].a, c[2].a, c[3].a, u); curve(p1, c[0].b, c[1].b, c[2].b, c[3].b, u); k = this.put(k, Math.min(1, (c[1].t + (c[2].t - c[1].t) * u) / KEEP));
    }
    p0.copy(at(n - 1).a); p1.copy(at(n - 1).b); k = this.put(k, Math.min(1, at(n - 1).t / KEEP));
    this.mesh.geometry.setDrawRange(0, (k - 1) * 6);
    for (const a of ['position', 'uv']) this.mesh.geometry.getAttribute(a).needsUpdate = true;
  }
  private put(k: number, age: number) { this.pos.set([p0.x, p0.y, p0.z, p1.x, p1.y, p1.z], k * 6); this.uv.set([age, 0, age, 1], k * 4); return k + 1; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as ShaderMaterial).dispose(); }
}
/** Curva suave entre duas amostras, para o arco não ficar quadrado a 30 quadros por segundo. */
function curve(o: Vector3, a: Vector3, b: Vector3, c: Vector3, d: Vector3, t: number) {
  const t2 = t * t, t3 = t2 * t;
  return o.set(0, 0, 0).addScaledVector(a, -0.5 * t3 + t2 - 0.5 * t).addScaledVector(b, 1.5 * t3 - 2.5 * t2 + 1).addScaledVector(c, -1.5 * t3 + 2 * t2 + 0.5 * t).addScaledVector(d, 0.5 * t3 - 0.5 * t2);
}
