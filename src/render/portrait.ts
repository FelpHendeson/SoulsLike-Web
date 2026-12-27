import { AmbientLight, Color, DirectionalLight, NoToneMapping, PerspectiveCamera, Scene, SRGBColorSpace, Vector3, type WebGLRenderer, WebGLRenderTarget } from 'three';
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

/** Rosto da personagem para o retrato do HUD: um quadro só, no mesmo WebGL do jogo.  */
export async function headshot(renderer: WebGLRenderer, canvas: HTMLCanvasElement, who: Character) {
  const scene = new Scene(), cam = new PerspectiveCamera(24, 1, 0.1, 20), key = new DirectionalLight('#ffe9c8', 2.8), at = new Vector3(0, 1.5, 0);
  key.position.set(2, 3, 4);
  scene.add(new AmbientLight('#8e93c8', 1.4), key, who.root);
  scene.background = new Color('#2b2740');
  who.root.rotation.y = 0.45; who.update(0.001); who.root.updateMatrixWorld(true);
  who.root.getObjectByName('head')?.getWorldPosition(at);
  cam.position.set(at.x, at.y + 0.1, at.z + 1.35); cam.lookAt(at.x, at.y + 0.04, at.z);
  // Fora da tela: mexer no tamanho do quadro do jogo piscaria a cena.
  const n = canvas.width, target = new WebGLRenderTarget(n, n, { colorSpace: SRGBColorSpace, samples: 4 }), px = new Uint8Array(n * n * 4), out = canvas.getContext('2d')!, img = out.createImageData(n, n);
  renderer.setRenderTarget(target);
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
  who.dispose();
  // Sem esperar a placa de vídeo, que travaria um quadro.
  await renderer.readRenderTargetPixelsAsync(target, 0, 0, n, n, px);
  // O WebGL conta as linhas de baixo para cima.
  for (let y = 0; y < n; y++) img.data.set(px.subarray((n - 1 - y) * n * 4, (n - y) * n * 4), y * n * 4);
  out.putImageData(img, 0, 0);
  target.dispose();
  return img;
}
