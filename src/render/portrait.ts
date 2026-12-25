import { AmbientLight, Color, DirectionalLight, NoToneMapping, PerspectiveCamera, Scene, type WebGLRenderer } from 'three';
import type { Character } from './character';

/** Prévia da criação: a personagem de frente, em três quartos, que gira com o dedo, o mouse ou os botões. */
export class Portrait {
  private scene = new Scene();
  private cam: PerspectiveCamera;
  private out: CanvasRenderingContext2D;
  private who: Character | null = null;
  private yaw = 0.45; private goal = 0.45;
  private last = 0; private raf = 0;

  /** Desenha com o mesmo WebGL do jogo e copia para `canvas`, para não abrir um segundo contexto no celular. */
  constructor(private renderer: WebGLRenderer, private canvas: HTMLCanvasElement) {
    this.cam = new PerspectiveCamera(30, canvas.width / canvas.height, 0.1, 50);
    this.cam.position.set(0, 1.5, 5.2); this.cam.lookAt(0, 1.05, 0);
    this.scene.background = new Color('#2b2740');
    const key = new DirectionalLight('#ffe9c8', 2.6); key.position.set(3, 5, 4);
    this.scene.add(new AmbientLight('#8e93c8', 1.2), key);
    this.out = canvas.getContext('2d')!;
    this.raf = requestAnimationFrame(this.frame);
  }
  show(c: Character) {
    this.who?.dispose();
    this.who = c;
    if (c.life) c.life.look = this.cam.position;
    this.scene.add(c.root);
    this.draw(0);
  }
  turn(angle: number) { this.goal += angle; }
  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    // 30 quadros por segundo bastam aqui e poupam bateria.
    if (now - this.last < 30) return;
    this.draw(Math.min(0.1, (now - this.last) / 1000));
    this.last = now;
  };
  private draw(dt: number) {
    if (!this.who) return;
    this.yaw += (this.goal - this.yaw) * Math.min(1, dt * 14);
    this.who.root.rotation.y = this.yaw;
    this.who.update(dt || 0.001);
    const r = this.renderer, { width: w, height: h } = this.canvas, tone = r.toneMapping;
    if (r.domElement.width !== w || r.domElement.height !== h) { r.setPixelRatio(1); r.setSize(w, h, false); }
    r.toneMapping = NoToneMapping;
    r.render(this.scene, this.cam);
    r.toneMapping = tone;
    this.out.drawImage(r.domElement, 0, 0);
  }
  dispose() { cancelAnimationFrame(this.raf); this.who?.dispose(); this.who = null; }
}
