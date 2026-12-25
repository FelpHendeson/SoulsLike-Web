import { AdditiveBlending, BackSide, CanvasTexture, Color, DoubleSide, type IUniform, MeshBasicMaterial, MeshLambertMaterial, MeshToonMaterial, ShaderMaterial, SRGBColorSpace, type Texture } from 'three';
import { inkRamp, softRamp, toonRamp } from './assets';

export const INK = '#17131F';
export interface CharacterUniforms { flash: IUniform<number>; rim: IUniform<Color>; rimPower: IUniform<number>; glow: IUniform<Color>; tint: IUniform<Color>; gray: IUniform<number>; fade: IUniform<number> }
export type CharacterMaterial = MeshToonMaterial & { u: CharacterUniforms };

/** Toon de três faixas com luz de recorte, clarão de impacto, brilho dos olhos e dissolução na morte. */
export function characterMaterial(map: Texture): CharacterMaterial {
  const m = new MeshToonMaterial({ map, gradientMap: toonRamp, vertexColors: true }) as CharacterMaterial;
  m.u = { flash: { value: 0 }, rim: { value: new Color('#9fb4ff') }, rimPower: { value: 0.55 }, glow: { value: new Color('#ff7a2f') }, tint: { value: new Color('#ffffff') }, gray: { value: 0 }, fade: { value: 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow; varying vec3 vPos0;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow; vPos0 = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow; varying vec3 vPos0; uniform float flash, rimPower, gray, fade; uniform vec3 rim, glow, tint;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (fade > 0.0) { float n = fract(sin(dot(floor(vPos0 * 14.0), vec3(12.9, 78.2, 37.7))) * 43758.5); if (n < fade) discard; }
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), gray) * tint;`)
      .replace('#include <opaque_fragment>', `
        float edge = 1.0 - max(0.0, dot(normalize(vNormal), normalize(vViewPosition)));
        outgoingLight += rim * smoothstep(0.62, 0.7, edge) * rimPower * (0.45 + 0.55 * max(0.0, normalize(vNormal).y));
        outgoingLight = mix(outgoingLight, glow * 2.2, vGlow);
        outgoingLight = mix(outgoingLight, vec3(1.0), flash);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'personagem';
  return m;
}

/** Acabamento dos modelos novos: manhwa (sombra em planos, tingida de violeta) ou suave (transição contínua). */
const finish: { value: number } = { value: 0 };
const sculptedAlive = new Set<CharacterMaterial>();
export function setFinish(soft: boolean) {
  finish.value = soft ? 1 : 0;
  for (const m of sculptedAlive) m.gradientMap = soft ? softRamp : inkRamp;
}
/** Material dos modelos novos. O alfa da textura não é transparência: diz quanto a cor escolhida pelo jogador tinge o ponto. */
export function sculptedMaterial(map: Texture): CharacterMaterial {
  const m = characterMaterial(map), base = m.onBeforeCompile.bind(m);
  m.gradientMap = finish.value ? softRamp : inkRamp;
  m.onBeforeCompile = (s, r) => {
    base(s, r);
    s.uniforms.finish = finish;
    s.fragmentShader = s.fragmentShader
      .replace('uniform vec3 rim, glow, tint;', 'uniform vec3 rim, glow, tint; uniform float finish;')
      .replace('#include <map_fragment>', 'vec4 paint = texture2D(map, vMapUv); diffuseColor.rgb *= paint.rgb; float dye = clamp(paint.a * 2.0 - 1.0, 0.0, 1.0);')
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= mix(vec3(1.0), vColor.rgb, dye);')
      .replace('outgoingLight += rim * smoothstep(0.62, 0.7, edge) * rimPower * (0.45 + 0.55 * max(0.0, normalize(vNormal).y));', `
        float lit = dot(outgoingLight, vec3(0.3, 0.6, 0.1)) / max(0.02, dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)));
        float shade = 1.0 - smoothstep(0.10, 0.55, lit);
        outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.92, 0.84, 1.22) + diffuseColor.rgb * vec3(0.030, 0.022, 0.065), shade * mix(1.0, 0.4, finish));
        outgoingLight *= mix(1.34, 0.9, smoothstep(0.35, 1.0, dot(outgoingLight, vec3(0.3, 0.6, 0.1))));
        outgoingLight += diffuseColor.rgb * (vec3(0.120, 0.116, 0.138) + shade * vec3(0.21, 0.20, 0.25));
        float band = mix(smoothstep(0.74, 0.80, edge), smoothstep(0.55, 1.0, edge) * 0.7, finish);
        band *= step(-0.05, dot(normalize(vNormal), normalize(vViewPosition))); // o avesso do pano não recebe recorte
        outgoingLight += rim * band * rimPower * 0.36 * (0.25 + 0.75 * max(0.0, normalize(vNormal).y));`);
  };
  m.customProgramCacheKey = () => 'esculpido';
  sculptedAlive.add(m);
  m.addEventListener('dispose', () => sculptedAlive.delete(m));
  return m;
}

/** Casco invertido: a malha de novo, inflada e de dentro para fora. */
export const outlineMaterial = new MeshBasicMaterial({ color: INK, side: BackSide });
outlineMaterial.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSmooth;')
    .replace('#include <begin_vertex>', 'vec3 transformed = position + aSmooth * 0.022;');
};

/** Traço dos modelos novos: fino, mais fino ainda no rosto (a espessura vem na malha) e estável com a distância. */
export const inkMaterial = new MeshBasicMaterial({ color: INK, side: BackSide });
inkMaterial.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSmooth;')
    .replace('#include <begin_vertex>', 'float far = clamp(length((modelViewMatrix * vec4(position, 1.0)).xyz) / 5.0, 0.45, 2.2); vec3 transformed = position + aSmooth * 0.0075 * far;')
    // O casco recua um pouco na linha do olhar: o contorno fica igual e as dobras da pele não viram risco preto.
    .replace('#include <project_vertex>', '#include <project_vertex>\nmvPosition.xyz += normalize(mvPosition.xyz) * 0.014; gl_Position = projectionMatrix * mvPosition;');
};
inkMaterial.customProgramCacheKey = () => 'traco-fino';

/** Cenário: luz das tochas assada por vértice, somada à luz da cena. */
export function dungeonMaterial(map: Texture, tint: string) {
  const m = new MeshLambertMaterial({ map, color: tint });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aBaked; varying vec3 vBaked;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBaked = aBaked;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBaked;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vBaked;');
  };
  return m;
}

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  return t;
}
export const glowTexture = canvasTexture(64, 64, (c) => {
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.65)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
});
export const flameTexture = canvasTexture(64, 96, (c) => {
  const g = c.createRadialGradient(32, 66, 2, 32, 60, 40);
  g.addColorStop(0, 'rgba(255,255,235,1)'); g.addColorStop(0.3, 'rgba(255,214,120,.95)'); g.addColorStop(0.65, 'rgba(255,130,50,.6)'); g.addColorStop(1, 'rgba(255,80,20,0)');
  c.fillStyle = g; c.beginPath(); c.moveTo(32, 2); c.bezierCurveTo(44, 34, 58, 46, 56, 68); c.bezierCurveTo(54, 90, 10, 90, 8, 68); c.bezierCurveTo(6, 46, 24, 36, 32, 2); c.fill();
});

/** Lâmina de luz com cara de pincel: varre o arco e some pela borda de trás. */
export function slashMaterial() {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    uniforms: { color: { value: new Color('#fff') }, sweep: { value: 0 }, alpha: { value: 1 }, seed: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; uniform vec3 color; uniform float sweep, alpha, seed;
      float h(float x){ return fract(sin(x * 91.7 + seed) * 4375.5); }
      void main(){
        float behind = sweep - vUv.x;
        if (behind < 0.0) discard;
        float tail = 1.0 - smoothstep(0.0, 0.75, behind);
        float fiber = floor(vUv.y * 22.0);
        float brush = smoothstep(0.0, 0.25, tail - h(fiber) * 0.55 * (1.0 - vUv.y * 0.6));
        float edge = smoothstep(0.0, 0.5, vUv.y) * (1.0 - smoothstep(0.93, 1.0, vUv.y));
        float core = smoothstep(0.72, 0.95, vUv.y) * tail;
        gl_FragColor = vec4(mix(color, vec3(1.0), core * 0.8), edge * tail * brush * alpha);
      }`,
  });
}
/** Área de perigo no chão: enche com o tempo do aviso. */
export function dangerMaterial() {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: { color: { value: new Color('#FF3B4E') }, fill: { value: 0 }, alpha: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; uniform vec3 color; uniform float fill, alpha;
      void main(){
        vec2 d = min(vUv, 1.0 - vUv);
        float border = 1.0 - smoothstep(0.02, 0.05, min(d.x, d.y * 0.4));
        float hatch = step(0.5, fract((vUv.x * 2.0 + vUv.y * 9.0)));
        float inside = vUv.y < fill ? 0.34 + hatch * 0.14 : 0.08;
        gl_FragColor = vec4(color, max(border * 0.8, inside) * alpha);
      }`,
  });
}
export function fogWallMaterial() {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: { time: { value: 0 }, alpha: { value: 0.9 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; uniform float time, alpha;
      float n(vec2 p){ return sin(p.x * 3.1 + time) * sin(p.y * 2.3 - time * 0.7) + sin(p.x * 7.0 - time * 1.3 + p.y * 4.0) * 0.5; }
      void main(){
        float f = 0.5 + 0.3 * n(vUv * 3.0 + n(vUv * 2.0) * 0.4);
        float e = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x) * smoothstep(1.0, 0.75, vUv.y);
        gl_FragColor = vec4(mix(vec3(0.42, 0.40, 0.62), vec3(0.97, 0.9, 0.7), f), (0.35 + 0.5 * f) * e * alpha);
      }`,
  });
}
