import { AdditiveBlending, BackSide, CanvasTexture, Color, DoubleSide, type IUniform, MeshBasicMaterial, MeshLambertMaterial, MeshToonMaterial, ShaderMaterial, SRGBColorSpace, type Texture } from 'three';
import { inkRamp, softRamp, toonRamp } from './assets';

export const INK = '#17131F';
export interface CharacterUniforms { flash: IUniform<number>; rim: IUniform<Color>; rimPower: IUniform<number>; glow: IUniform<Color>; tint: IUniform<Color>; gray: IUniform<number>; fade: IUniform<number>; heat: IUniform<number> }
export type CharacterMaterial = MeshToonMaterial & { u: CharacterUniforms };

/** Toon de três faixas com luz de recorte, clarão de impacto, brilho dos olhos e dissolução na morte. */
export function characterMaterial(map: Texture): CharacterMaterial {
  const m = new MeshToonMaterial({ map, gradientMap: toonRamp, vertexColors: true }) as CharacterMaterial;
  m.u = { flash: { value: 0 }, rim: { value: new Color('#9fb4ff') }, rimPower: { value: 0.55 }, glow: { value: new Color('#ff7a2f') }, tint: { value: new Color('#ffffff') }, gray: { value: 0 }, fade: { value: 0 }, heat: { value: 1 } };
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
      .replace('uniform vec3 rim, glow, tint;', 'uniform vec3 rim, glow, tint; uniform float finish, heat;')
      .replace('#include <map_fragment>', 'vec4 paint = texture2D(map, vMapUv); diffuseColor.rgb *= paint.rgb; float dye = clamp(paint.a * 2.0 - 1.0, 0.0, 1.0), ember = clamp((0.5 - paint.a) * 2.3, 0.0, 1.0);')
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= mix(vec3(1.0), vColor.rgb, dye);')
      .replace('outgoingLight += rim * smoothstep(0.62, 0.7, edge) * rimPower * (0.45 + 0.55 * max(0.0, normalize(vNormal).y));', `
        float lit = dot(outgoingLight, vec3(0.3, 0.6, 0.1)) / max(0.02, dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)));
        float shade = 1.0 - smoothstep(0.10, 0.55, lit);
        outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.92, 0.84, 1.22) + diffuseColor.rgb * vec3(0.030, 0.022, 0.065), shade * mix(1.0, 0.4, finish));
        outgoingLight *= mix(1.34, 0.9, smoothstep(0.35, 1.0, dot(outgoingLight, vec3(0.3, 0.6, 0.1))));
        outgoingLight += diffuseColor.rgb * (vec3(0.120, 0.116, 0.138) + shade * vec3(0.21, 0.20, 0.25));
        float band = mix(smoothstep(0.74, 0.80, edge), smoothstep(0.55, 1.0, edge) * 0.7, finish);
        band *= step(-0.05, dot(normalize(vNormal), normalize(vViewPosition))); // o avesso do pano não recebe recorte
        outgoingLight += rim * band * rimPower * 0.36 * (0.25 + 0.75 * max(0.0, normalize(vNormal).y));
        // Brasa e runas: brilho próprio em dois tons, como tinta de manhwa. O calor sobe com o golpe.
        vec3 hot = mix(glow * 1.15, mix(glow, vec3(1.0, 0.86, 0.46), 0.6) * 1.6, smoothstep(0.42, 0.72, ember));
        outgoingLight = mix(outgoingLight, hot * heat, smoothstep(0.06, 0.34, ember));`);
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

/**
 * Cenário novo: além da luz assada, cada vértice traz a oclusão da peça e da sala.
 * Com `lit`, a parte da pintura com alfa baixo (chama, gema) brilha sozinha.
 * A luz cai em degraus macios e a sombra puxa para o violeta, como nos personagens.
 */
export function sceneryMaterial(map: Texture, tint: string, lit = false) {
  const m = new MeshLambertMaterial({ map, color: tint });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aBaked; attribute float aAO; varying vec4 vBaked;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBaked = vec4(aBaked, aAO);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vBaked;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vBaked.rgb;' + (lit ? ' if (diffuseColor.a < 0.5) totalEmissiveRadiance += diffuseColor.rgb * 2.2;' : ''))
      .replace('#include <opaque_fragment>', `
        outgoingLight *= mix(0.16, 1.0, vBaked.a);
        float body = max(0.02, dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), lit = dot(outgoingLight, vec3(0.3, 0.6, 0.1)) / body;
        // A borda do degrau acompanha a pintura, então fica com cara de pincel e não de curva de nível.
        float s0 = sqrt(max(lit, 0.0001)) * 4.0 + (body - 0.16) * 1.6, step0 = (floor(s0) + smoothstep(0.32, 0.68, fract(s0)) - (body - 0.16) * 1.6) / 4.0;
        outgoingLight /= 1.0 + max(0.0, lit - 0.9) * 0.75;
        outgoingLight *= mix(1.0, clamp(step0 * step0 / max(lit, 0.0001), 0.55, 1.5), 0.6);
        float shade = 1.0 - smoothstep(0.08, 0.8, lit);
        outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.88, 0.86, 1.24) + diffuseColor.rgb * vec3(0.020, 0.018, 0.050), shade);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => (lit ? 'cenario-aceso' : 'cenario');
  return m;
}
export type SceneryMaterial = ReturnType<typeof dungeonMaterial>;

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

/** Estouro de impacto em nanquim: estrela branca de pontas tortas, com borda preta. */
export const impactTexture = canvasTexture(256, 256, (c) => {
  const star = (k: number) => { c.beginPath(); for (let i = 0; i < 26; i++) { const long = i % 2 === 0, r = (long ? 74 + ((i * 53) % 46) : 26 + ((i * 29) % 12)) * k, a = (i / 26) * 6.283 + ((i * 17) % 7) * 0.012; c[i ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } c.closePath(); };
  c.lineJoin = 'miter'; star(1); c.lineWidth = 9; c.strokeStyle = '#17131F'; c.stroke(); c.fillStyle = '#ffffff'; c.fill();
});
/** Labareda de pincel: lâminas finas e tortas de fogo, com borda de nanquim e a raiz desfeita. */
export const blazeTexture = canvasTexture(192, 256, (c) => {
  const blades = [[-46, 104, 13, -20], [40, 118, 14, 22], [-22, 168, 17, -16], [20, 196, 18, 18], [-2, 238, 19, -6]] as const; // x, altura, meia largura, curva
  const layer = (k: number, wide: number, fill: string, line = 0) => {
    c.beginPath();
    for (const [x, h, w, bend] of blades) {
      const X = 96 + x, top = 250 - h * k, m = 250 - h * k * 0.45, r = w * wide;
      c.moveTo(X + bend, top);
      c.bezierCurveTo(X + bend * 0.2 + r * 0.3, top + h * k * 0.2, X + r * 1.7 - bend * 0.3, m - 14, X + r, m + 26 * k); c.quadraticCurveTo(X + r * 0.6, 236, X, 250);
      c.quadraticCurveTo(X - r * 0.9, 232, X - r, m + 18 * k); c.bezierCurveTo(X - r * 1.5 - bend * 0.3, m - 22, X + bend * 0.4 - r * 0.6, top + h * k * 0.3, X + bend, top);
    }
    if (line) { c.lineWidth = line; c.lineJoin = 'round'; c.strokeStyle = '#17131F'; c.stroke(); }
    c.fillStyle = fill; c.fill();
  };
  layer(1, 1, '#a3151c', 7); layer(1, 1, '#a3151c'); layer(0.86, 0.72, '#f0521a'); layer(0.62, 0.42, '#ffc24a');
  c.globalCompositeOperation = 'destination-out'; const g = c.createLinearGradient(0, 214, 0, 254); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); c.fillStyle = g; c.fillRect(0, 210, 192, 46);
});
/** Chão rachado e aceso em volta de um golpe pesado. */
export const crackTexture = canvasTexture(256, 256, (c) => {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lines: [number, number][][] = [];
  for (let i = 0; i < 11; i++) { let a = (i / 11) * 6.283 + rnd() * 0.4, x = 128, y = 128; const l: [number, number][] = [[x, y]], n = 4 + Math.floor(rnd() * 3); for (let k = 0; k < n; k++) { a += (rnd() - 0.5) * 1.1; const d = 14 + rnd() * 12; x += Math.cos(a) * d; y += Math.sin(a) * d; l.push([x, y]); } lines.push(l); }
  for (const [w, col] of [[13, 'rgba(255,90,20,.35)'], [6.5, '#ff7a22'], [2.6, '#fff0b8']] as const) for (const l of lines) for (let k = 1; k < l.length; k++) { c.strokeStyle = col; c.lineCap = 'round'; c.lineWidth = w * (1 - (k - 1) / l.length); c.beginPath(); c.moveTo(...l[k - 1]!); c.lineTo(...l[k]!); c.stroke(); }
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
        float tail = 1.0 - smoothstep(0.0, 0.85, behind);
        // Meia-lua: grossa no meio do rastro, some em ponta. As cerdas rasgam só a borda de dentro.
        float bristle = h(floor(vUv.y * 26.0)) * 0.5 + h(floor(vUv.y * 9.0) + 40.0) * 0.3;
        float inner = 1.0 - tail * (0.95 - bristle * 0.55);
        float body = smoothstep(inner, inner + 0.03, vUv.y) * (1.0 - smoothstep(0.975, 1.0, vUv.y));
        float core = smoothstep(0.88, 0.90, vUv.y + (tail - 1.0) * 0.12) * step(0.25, tail);
        float mid = smoothstep(0.58, 0.61, vUv.y) * step(0.12, tail);
        vec3 c = mix(color * 0.42, color, mid); c = mix(c, vec3(1.0), core * 0.8);
        gl_FragColor = vec4(c, body * alpha * 0.85 * step(0.03, tail));
      }`,
  });
}
/** Área de perigo no chão: enche com o tempo do aviso. */
export function dangerMaterial() {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: { color: { value: new Color('#FF3B4E') }, fill: { value: 0 }, alpha: { value: 1 }, round: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; uniform vec3 color; uniform float fill, alpha, round;
      void main(){
        if (round > 0.5) {
          // Área redonda: enche do centro para fora.
          float r = length(vUv - 0.5) * 2.0;
          if (r > 1.0) discard;
          float edge = smoothstep(0.955, 0.975, r), rays = step(0.5, fract(atan(vUv.y - 0.5, vUv.x - 0.5) * 3.82));
          gl_FragColor = vec4(color, max(edge * 0.8, r < fill ? 0.26 + rays * 0.1 : 0.07) * alpha);
          return;
        }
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
