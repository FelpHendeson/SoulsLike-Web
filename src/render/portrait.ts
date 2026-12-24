import { AmbientLight, Color, DirectionalLight, NoToneMapping, PerspectiveCamera, Scene, type WebGLRenderer } from 'three';
import type { Character } from './character';

/** Retrato de costas, em três quartos: o rosto de quem joga nunca aparece. */
export function portrait(renderer: WebGLRenderer, c: Character, w = 480, h = 640): string {
  const scene = new Scene(), cam = new PerspectiveCamera(30, w / h, 0.1, 50);
  scene.background = new Color('#2b2740');
  const key = new DirectionalLight('#ffe9c8', 2.6); key.position.set(-3, 5, -4);
  scene.add(new AmbientLight('#8e93c8', 1.2), key, c.root);
  c.root.rotation.y = 0.45;
  c.pose('Idle', 0.3, 'retrato', 0); c.update(0.001);
  cam.position.set(0, 1.5, -5.2); cam.lookAt(0, 1.05, 0);
  const tone = renderer.toneMapping, ratio = renderer.getPixelRatio();
  renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.toneMapping = NoToneMapping;
  renderer.render(scene, cam);
  const url = renderer.domElement.toDataURL('image/webp', 0.9);
  renderer.toneMapping = tone; renderer.setPixelRatio(ratio);
  return url;
}
