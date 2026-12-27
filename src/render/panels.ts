import { AmbientLight, BackSide, BoxGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, FogExp2, Mesh, MeshBasicMaterial, NoToneMapping, PerspectiveCamera, PlaneGeometry, PointLight, Scene, Quaternion, SphereGeometry, TorusGeometry, Vector3, type WebGLRenderer } from 'three';
import { HAIRS, CLOTHS, SKINS } from '../data/look';
import { settings } from '../platform/settings';
import { isLoaded } from './assets';
import { Character, makeHero } from './character';
import { type Folk, loadFolk, makeFolk } from './people';
import { glow, inked, makeWheel, toon } from './procedural';

export interface PanelText { kind: 'voz' | 'fala' | 'janela'; who?: string; text: string; top?: boolean }
export const PANELS: { art: number; text: PanelText[]; sound?: 'snap' | 'fall' | 'cry' }[] = [
  { art: 1, text: [{ kind: 'voz', text: 'Trinta e dois andares. O chamado dizia: barulho estranho.' }] },
  { art: 2, sound: 'snap', text: [{ kind: 'voz', text: 'Barulho estranho era pouco.' }] },
  { art: 3, sound: 'fall', text: [{ kind: 'voz', text: 'Engraçado. Passei a vida garantindo que ninguém caísse.' }] },
  { art: 4, sound: 'cry', text: [{ kind: 'voz', text: '...Esse choro é meu?' }] },
  { art: 5, text: [{ kind: 'fala', who: 'Marga', text: 'Achei no barro, veio do barro. Vai ficar comigo.' }] },
  { art: 6, text: [{ kind: 'fala', who: 'Aurel', text: 'Quando a Roda escolher a gente, vamos subir juntos. Promete?' }] },
  { art: 7, text: [{ kind: 'janela', text: 'AUREL · CLASSE: SANTO DA ESPADA · RANQUE SSS' }] },
  { art: 8, text: [{ kind: 'janela', text: 'ERRO. ALMA SEM REGISTRO.', top: true }, { kind: 'fala', who: 'Othon', text: 'Descartado. O próximo.' }] },
  { art: 9, sound: 'fall', text: [{ kind: 'voz', text: 'Cair de novo. Na segunda vez dói igual.' }] },
];

interface Shot { scene: Scene; cam: PerspectiveCamera; lines?: 'fall' | 'focus'; tone: string; dispose: () => void }
type Look = { skin: number; hair: number; cloth: number };
/** Quem entra em cada quadro, além do herói: a tela espera estes modelos antes de desenhar. */
const CAST: Record<number, Folk[]> = { 5: ['marga'], 6: ['crianca'], 7: ['aurel'], 8: ['othon'], 9: ['aurel'] };
export const loadPanel = (art: number) => loadFolk(settings.value.visual === 'antigo' ? [] : CAST[art] ?? []);
const still = (c: Character, clip: string, f: number) => { c.pose(clip, f, 'painel', 0); c.update(0.001); return c; };

/** Um ponto do corpo em repouso, levado pelo osso até a pose de agora. */
function spot(c: Character, bone: string, x: number, y: number, z: number) {
  c.root.updateMatrixWorld(true);
  const k = c.rig.mesh.skeleton, i = k.bones.findIndex((b) => b.name === bone);
  return new Vector3(x, y, z).applyMatrix4(k.boneInverses[i]!).applyMatrix4(k.bones[i]!.matrixWorld);
}
/** Leva o pulso até um ponto do mundo, dobrando o cotovelo para o lado de `pole`. */
function reach(c: Character, side: 'l' | 'r', to: Vector3, pole: Vector3) {
  c.root.updateMatrixWorld(true);
  const up = c.bone(`upperarm${side}`), low = c.bone(`lowerarm${side}`), at = (n: string) => c.bone(n + side).getWorldPosition(new Vector3());
  const a = at('upperarm'), b = at('lowerarm'), w = at('wrist'), l1 = a.distanceTo(b), l2 = b.distanceTo(w), way = to.clone().sub(a), d = Math.min(way.length(), (l1 + l2) * 0.995);
  way.normalize();
  const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), side_ = pole.clone().addScaledVector(way, -pole.dot(way)).normalize(), elbow = a.clone().addScaledVector(way, k).addScaledVector(side_, Math.sqrt(Math.max(0, l1 * l1 - k * k)));
  const aim = (bone: typeof up, from: Vector3, goal: Vector3) => {
    const turn = new Quaternion().setFromUnitVectors(from.normalize(), goal.normalize()), parent = bone.parent!.getWorldQuaternion(new Quaternion());
    bone.quaternion.copy(parent.clone().invert().multiply(turn).multiply(bone.getWorldQuaternion(new Quaternion()))); c.root.updateMatrixWorld(true);
  };
  aim(up, b.clone().sub(a), elbow.clone().sub(a));
  aim(low, at('wrist').sub(at('lowerarm')), a.clone().addScaledVector(way, d).sub(at('lowerarm')));
}

function build(i: number, look: Look): Shot {
  const scene = new Scene(), cam = new PerspectiveCamera(45, 3 / 4, 0.1, 200), cast: Character[] = [];
  const bg = (c: string) => { scene.background = new Color(c); };
  const sun = (c: string, k: number, x: number, y: number, z: number) => { const l = new DirectionalLight(c, k); l.position.set(x, y, z); scene.add(l); };
  const box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number) => { const m = inked(new BoxGeometry(w, h, d), toon(c)); m.position.set(x, y, z); scene.add(m); return m; };
  const put = (c: Character, x: number, y: number, z: number, yaw: number) => { c.root.position.set(x, y, z); c.root.rotation.y = yaw; scene.add(c.root); cast.push(c); return c; };
  const standing = (who: Folk) => (settings.value.visual !== 'antigo' && isLoaded(who as 'marga') ? 'Idle' : 'Blocking');
  const you = (scale = 1) => { const c = makeHero({ classId: null, armor: 'arm_trapos' }, null, look); c.root.scale.setScalar(scale); return c; };
  let lines: Shot['lines'], tone = '#17131F';
  switch (i) {
    case 1: {
      bg('#131a2b'); scene.add(new AmbientLight('#5a6ea8', 1)); sun('#7f9de0', 1.2, -4, 5, -3);
      box(9, 0.3, 9, '#39415c', 0, -0.15, 0); box(9, 7, 0.3, '#2c3350', 0, 3.4, 3.4);
      const pulley = inked(new TorusGeometry(1.15, 0.2, 8, 28), toon('#98a4c4')); pulley.position.set(0.5, 2.7, 2.2); scene.add(pulley);
      for (let k = 0; k < 6; k++) { const s = inked(new BoxGeometry(0.1, 2.2, 0.1), toon('#7f8ab0')); s.position.copy(pulley.position); s.rotation.z = (k * Math.PI) / 6; scene.add(s); }
      for (const x of [-0.65, 1.65]) { const c = inked(new CylinderGeometry(0.05, 0.05, 6, 6), toon('#c8cfe2')); c.position.set(x, -0.2, 2.2); scene.add(c); }
      box(1.2, 1.7, 0.9, '#5d3f4c', -2.4, 0.85, 2.2); box(0.5, 0.2, 0.1, '#ffd36b', -2.4, 1.35, 1.72);
      const beam = new Mesh(new ConeGeometry(1.2, 3, 20, 1, true), new MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.18, side: 2, depthWrite: false })); beam.position.set(0.35, 1.9, 0.9); beam.rotation.x = -1.95; scene.add(beam);
      const pl = new PointLight('#ffe2a0', 30, 8); pl.position.set(0.5, 2.6, 1.2); scene.add(pl);
      still(put(you(), -0.4, 0, -0.6, 0.35), 'Interact', 0.42);
      cam.position.set(-1.5, 2.1, -5); cam.lookAt(0.2, 1.75, 1.5); break;
    }
    case 2: {
      bg('#2a1424'); scene.add(new AmbientLight('#a88', 1.4)); sun('#ffd0a0', 2.4, 3, 2, 4);
      for (const s of [1, -1]) for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.28, c = inked(new CylinderGeometry(0.1, 0.1, 3, 6), toon(k % 2 ? '#aeb6cc' : '#8891ad')); c.position.set(Math.cos(a) * 0.24 * (k === 3 && s < 0 ? 2.4 : 1), s * 2.05, Math.sin(a) * 0.24); c.rotation.z = s * (Math.cos(a) * 0.22); c.rotation.x = s * -Math.sin(a) * 0.22; scene.add(c); }
      const f = glow('#ffcf7a', 3.4, 1); scene.add(f); scene.add(glow('#ffffff', 1.2, 1));
      cam.position.set(1.2, 0.4, 4.2); cam.lookAt(0, 0, 0); lines = 'focus'; break;
    }
    case 3: {
      bg('#0d0f1c'); scene.fog = new FogExp2('#0d0f1c', 0.035); scene.add(new AmbientLight('#7f8fd0', 1.1)); sun('#cfe0ff', 2, 1, 8, 1);
      for (let y = 0; y < 16; y++) for (let s = 0; s < 4; s++) { const m = box(6, 0.35, 0.3, y % 4 ? '#3a4468' : '#6a5a48', 0, -y * 3, 0); m.position.x = s < 2 ? 0 : s === 2 ? 3 : -3; m.position.z = s === 0 ? 3 : s === 1 ? -3 : 0; if (s > 1) m.rotation.y = Math.PI / 2; }
      const c = still(put(you(), 0.2, -5.6, 0, 0.6), 'Hit_B', 0.4); c.root.rotation.set(-1.25, 0.4, 0.5);
      cam.position.set(0.7, 0.4, 0.9); cam.up.set(0, 0, 1); cam.lookAt(0, -9, 0); lines = 'fall'; break;
    }
    case 4: { bg('#0b0910'); const g = glow('#F7E3A1', 0.7, 0.9); scene.add(g); scene.add(glow('#F7E3A1', 2.6, 0.18)); cam.position.set(0, -0.3, 5); cam.lookAt(0, 0.3, 0); break; }
    case 5: {
      bg('#4a2a22'); scene.add(new AmbientLight('#d8a088', 1)); sun('#ffc27a', 2.6, 3, 3, 4);
      box(8, 0.2, 8, '#7a4a36', 0, -0.1, 0); box(8, 6, 0.3, '#6a3b30', 0, 3, -2.6);
      const oven = inked(new SphereGeometry(1.4, 16, 10), toon('#a5603f')); oven.position.set(1.7, 0.6, -1.7); scene.add(oven);
      const fire = glow('#ffb04a', 2, 1); fire.position.set(1.45, 0.7, -0.3); scene.add(fire);
      for (let k = 0; k < 4; k++) { const p = inked(new CylinderGeometry(0.2, 0.13, 0.42, 9), toon(['#c97a4f', '#b56a48', '#d79a6a', '#9c5a40'][k]!)); p.position.set(-2.2 + k * 0.55, 2.3, -2.2); scene.add(p); } box(2.6, 0.1, 0.5, '#54301f', -1.4, 2.05, -2.2);
      const m = still(put(makeFolk('marga'), -0.1, 0, 0, 0.25), standing('marga'), 0.4);
      if (m.life) {
        // O bebê já vem no colo dela; os braços é que sobem para segurar.
        reach(m, 'l', spot(m, 'chest', -0.02, 1.07, 0.27), new Vector3(0.8, -1, 0)); reach(m, 'r', spot(m, 'chest', -0.2, 1.06, 0.24), new Vector3(-0.9, -1, 0));
        // De olho no bebê.
        m.bone('head').rotateX(0.18);
      } else {
        const baby = inked(new SphereGeometry(0.3, 12, 9).scale(1.45, 0.85, 0.9), toon('#F3EBDD')); baby.position.set(0.15, 1.02, 0.62); baby.rotation.z = 0.25; scene.add(baby);
        const face = inked(new SphereGeometry(0.17, 10, 8), toon('#f0bb95')); face.position.set(0.5, 1.19, 0.68); scene.add(face);
      }
      if (m.life) { cam.position.set(0.3, 1.5, 2.25); cam.lookAt(-0.06, 1.27, 0); } else { cam.position.set(0.9, 1.75, 4); cam.lookAt(0.05, 1.3, 0); } break;
    }
    case 6: {
      bg('#ff9d5c'); scene.fog = new FogExp2('#ffab6b', 0.012); scene.add(new AmbientLight('#b07aa8', 1.3)); sun('#ffe0a0', 2.6, 2, 3, 8);
      const s = new Mesh(new SphereGeometry(4.6, 24, 16), new MeshBasicMaterial({ color: '#ffe7a8', fog: false })); s.position.set(3, 4, 42); scene.add(s);
      const wall = '#f7ead8';
      for (let k = 0; k < 16; k++) box(2 + (k % 3), 3 + ((k * 7) % 5), 2, wall, -16 + k * 2.2, -3, 24 + (k % 4) * 2);
      box(3.6, 11, 3, '#fff6e6', 2, 2, 32); for (const x of [-0.6, 4.6]) { box(1.2, 13, 1.2, '#fff6e6', x, 3, 31); const t = inked(new ConeGeometry(1, 3, 6), toon('#d9a441')); t.position.set(x, 11, 31); scene.add(t); }
      const w = makeWheel(1.7, true); w.group.position.set(2, 9.2, 30.4); scene.add(w.group);
      const roof = box(7, 0.4, 4, '#a14e3a', 0, -0.2, 0); roof.rotation.x = 0.16;
      const fresh = settings.value.visual !== 'antigo' && isLoaded('crianca');
      const me = fresh ? new Character('crianca', 0.66, { skin: SKINS[look.skin]!, hair: HAIRS[look.hair]!, cloth: CLOTHS[look.cloth]! }) : you(0.62);
      still(put(me, fresh ? -0.42 : -0.75, fresh ? -0.04 : 0.1, 0.2, 0.1), 'Sit_Floor_Idle', 0.2); const pal = still(put(makeFolk('crianca'), fresh ? 0.42 : 0.65, fresh ? -0.04 : 0.1, 0.2, -0.35), 'Sit_Floor_Idle', 0.7);
      if (fresh) pal.bone('head').rotateY(-0.75);
      if (fresh) { box(7, 0.34, 0.3, '#8a3f30', 0, 0.06, -0.22); cam.position.set(-0.1, 1.0, -2.3); cam.lookAt(0.2, 1.6, 4); } else { cam.position.set(-0.3, 1.5, -3.6); cam.lookAt(0.35, 1.45, 4); } break;
    }
    case 7: case 8: {
      const bad = i === 8;
      bg(bad ? '#3a1420' : '#fff0c9'); scene.add(new AmbientLight(bad ? '#c06a80' : '#ffe9c4', bad ? 1.1 : 1.6)); sun(bad ? '#ff8a8a' : '#ffffff', 2.4, -3, 6, -4);
      const w = makeWheel(3.4, true); w.group.position.set(0, 4.4, 5); w.group.rotation.y = Math.PI; w.spin.rotation.z = bad ? 0.35 : 1.2; scene.add(w.group);
      if (!bad) { const g = glow('#fff3c4', 15, 0.75); g.position.set(0, 4.4, 6.5); scene.add(g); }
      for (const x of [-3.6, 3.6]) for (const z of [2, 6]) { const c = inked(new CylinderGeometry(0.45, 0.55, 12, 10), toon(bad ? '#8d5a68' : '#fff8ea')); c.position.set(x, 5, z); scene.add(c); }
      box(14, 0.3, 16, bad ? '#6a2f40' : '#f1dfc0', 0, -0.15, 3);
      if (bad) { still(put(you(), -0.35, 0, -0.4, 0), 'Hit_A', 0.45); const o = still(put(makeFolk('othon'), 1.0, 0, 0.75, Math.PI + 0.7), standing('othon'), 0.42); if (o.life) reach(o, 'r', new Vector3(-0.1, 1.42, 0.1), new Vector3(0, -1, 0)); lines = 'focus'; }
      else { const a = put(makeFolk('aurel'), 0, 0, 0.2, 0); a.hold('r', a.life ? 'arma_recruta' : 'sword_2handed', 1.1); still(a, 'Cheer', 0.35); }
      cam.position.set(bad ? -1.1 : 0.5, bad ? 1.6 : 0.9, -4.4); cam.lookAt(0.2, bad ? 2.3 : 2.7, 3); break;
    }
    default: {
      bg('#07060c'); scene.fog = new FogExp2('#07060c', 0.045); scene.add(new AmbientLight('#54609a', 1)); sun('#fff0cc', 3, 0, 10, 0.5);
      const well = new Mesh(new CylinderGeometry(3.6, 3.6, 30, 12, 8, true), toon('#33405a')); (well.material as { side: number }).side = BackSide; well.position.y = 6; scene.add(well);
      const hole = new Mesh(new PlaneGeometry(3.4, 3.4), new MeshBasicMaterial({ color: '#fff2cc', fog: false, side: 2 })); hole.position.y = 13; hole.rotation.x = Math.PI / 2; scene.add(hole); const g = glow('#ffe9b0', 11, 0.7); g.position.y = 12.8; scene.add(g);
      const a = put(makeFolk('aurel', 1.1), 1.2, 8.6, -0.3, 0); still(a, '1H_Melee_Attack_Stab', 0.42); a.root.rotation.set(1.95, 0, 0.35); if (a.life) reach(a, 'r', new Vector3(-0.1, 6.9, 0.5), new Vector3(0.3, -1, 0));
      const c = still(put(you(), -0.7, 5.4, 0.1, 0), 'Hit_B', 0.35); c.root.rotation.set(1.2, 0.4, 0); if (c.life) reach(c, 'l', new Vector3(0.05, 6.5, 0.2), new Vector3(1, 0, 0));
      cam.position.set(-0.6, 1.6, -0.7); cam.up.set(0, 0, 1); cam.lookAt(0.1, 10, 0.2); lines = 'fall'; tone = '#0d0a18';
    }
  }
  return { scene, cam, lines, tone, dispose: () => cast.forEach((c) => c.dispose()) };
}

/** Renderiza a cena no motor do jogo e passa por cima a trama de pontos, as linhas de ação e a borda de tinta. */
export function drawPanel(renderer: WebGLRenderer, art: number, look: Look, w = 600, h = 800): HTMLCanvasElement {
  const shot = build(art, look), out = document.createElement('canvas');
  out.width = w; out.height = h;
  const c = out.getContext('2d')!;
  const ratio = renderer.getPixelRatio(), tm = renderer.toneMapping;
  renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.toneMapping = NoToneMapping;
  shot.cam.aspect = w / h; shot.cam.updateProjectionMatrix();
  renderer.render(shot.scene, shot.cam);
  c.drawImage(renderer.domElement, 0, 0, w, h);
  renderer.toneMapping = tm; renderer.setPixelRatio(ratio);
  shot.dispose();
  // Retícula: pontos que engordam para baixo, só onde a imagem já é escura.
  const px = c.getImageData(0, 0, w, h).data;
  c.fillStyle = shot.tone;
  for (let y = 4, row = 0; y < h; y += 7, row++) for (let x = row % 2 ? 7.5 : 4; x < w; x += 7) {
    const o = (Math.floor(y) * w + Math.floor(x)) * 4, l = (px[o]! * 0.3 + px[o + 1]! * 0.6 + px[o + 2]! * 0.1) / 255;
    const r = Math.max(0, 0.42 - l) * 6 * (0.45 + (y / h) * 0.55);
    if (r > 0.4) { c.globalAlpha = 0.5; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  }
  c.globalAlpha = 1;
  if (shot.lines) {
    const cx = w * 0.5, cy = h * (shot.lines === 'fall' ? 0.5 : 0.48);
    let seed = art * 97;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 90; k++) {
      const a = rnd() * 6.283, r0 = w * (0.52 + rnd() * 0.3), r1 = w * 1.2, t = 0.002 + rnd() * 0.012;
      c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.75)' : shot.tone;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); c.lineTo(cx + Math.cos(a - t) * r1, cy + Math.sin(a - t) * r1); c.lineTo(cx + Math.cos(a + t) * r1, cy + Math.sin(a + t) * r1); c.fill();
    }
  }
  return out;
}
