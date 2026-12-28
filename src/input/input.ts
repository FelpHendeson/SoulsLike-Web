import { signal } from '@preact/signals';
import { settings } from '../platform/settings';
import type { Action, Intent } from '../sim/types';

export type Device = 'kbm' | 'pad' | 'touch';
export const device = signal<Device>(matchMedia('(pointer: coarse)').matches ? 'touch' : 'kbm');
export const padName = signal<'xbox' | 'ps'>('xbox');
export type Nav = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'tabL' | 'tabR' | 'start';

const ACTIONS: Action[] = ['light', 'heavy', 'guard', 'dodge', 'lock', 'skill1', 'skill2', 'skill3', 'skill4', 'flask', 'interact', 'item', 'menu', 'pause'];
const DEAD = 0.15;

/** Junta teclado, mouse, gamepad e toque na mesma intenção. */
export class Input {
  private keys = new Set<string>();
  private pressed = new Set<Action>();
  private held = new Set<Action>();
  private lookX = 0; private lookY = 0;
  private padPrev: boolean[] = []; private axesPrev: readonly number[] = [];
  private padMove = { x: 0, y: 0 };
  private navRepeat = 0; private navDir: Nav | null = null;
  private padConnected = false;
  private flick = false;
  private guardOn = false;
  /** Estado escrito pelos controles de toque. */
  readonly touch = { x: 0, y: 0, sprint: false, held: new Set<Action>() };
  playing = false;
  onNav: (n: Nav) => void = () => {};
  onPause: () => void = () => {};
  onMenu: () => void = () => {};
  /** Próxima tecla ou botão vai para o remapeamento. */
  capture: ((code: string | number) => void) | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    // O dedo na tela sempre traz os botões de volta, mesmo que uma tecla ou um controle tenha trocado o modo antes.
    for (const t of ['pointerdown', 'pointerup', 'pointercancel'] as const) addEventListener(t, (e) => { if (e.pointerType !== 'mouse') this.touched(); }, { capture: true });
    addEventListener('keydown', (e) => this.key(e, true));
    addEventListener('keyup', (e) => this.key(e, false));
    addEventListener('mousedown', (e) => this.mouse(e, true));
    addEventListener('mouseup', (e) => this.mouse(e, false));
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (!this.playing || device.value === 'touch' || this.fromTouch()) return;
      if (document.pointerLockElement === canvas || this.freeLook) { this.lookX += e.movementX * 0.0024 * settings.value.mouse; this.lookY += e.movementY * 0.0021 * settings.value.mouse; }
      this.edge = this.freeLook ? (e.clientX < 40 ? -1 : e.clientX > innerWidth - 40 ? 1 : 0) : 0;
    });
    addEventListener('wheel', (e) => { if (this.playing) this.pressed.add(e.deltaY > 0 ? 'lockNext' : 'lockPrev'); }, { passive: true });
    addEventListener('blur', () => { this.release(); this.onPause(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.release(); this.onPause(); } });
    document.addEventListener('pointerlockchange', () => {
      // A trava é assíncrona: se um menu abriu enquanto ela era pedida, solta de novo.
      if (document.pointerLockElement && !this.playing) { document.exitPointerLock(); return; }
      if (!document.pointerLockElement && this.playing && !this.freeLook && this.hadLock) { this.hadLock = false; this.onPause(); } else if (document.pointerLockElement) this.hadLock = true;
    });
    addEventListener('gamepaddisconnected', () => { this.padConnected = false; if (device.value === 'pad') { this.release(); this.onPause(); } });
  }
  private hadLock = false;
  private lastTouch = -Infinity;
  private touched() {
    this.lastTouch = performance.now();
    if (device.value === 'touch') return;
    if (this.playing) this.release();
    this.edge = 0;
    device.value = 'touch';
  }
  /** O navegador repete cada toque como evento de mouse logo depois. */
  private fromTouch() { return performance.now() - this.lastTouch < 1000; }
  /** Alguns quadros embutidos proíbem travar o mouse; aí a câmera segue o ponteiro e as bordas giram. */
  private freeLook = false; private edge = 0;
  lockPointer() {
    if (device.value !== 'kbm' || document.pointerLockElement || this.freeLook) return;
    try { const r = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined; r?.catch?.((e: Error) => { if (e.name !== 'AbortError' && e.name !== 'InvalidStateError') this.freeLook = true; }); } catch { this.freeLook = true; }
  }
  unlockPointer() { this.hadLock = false; if (document.pointerLockElement) document.exitPointerLock(); }
  release() { this.keys.clear(); this.pressed.clear(); this.held.clear(); this.touch.held.clear(); this.touch.x = this.touch.y = 0; this.lookX = this.lookY = 0; this.edge = 0; this.guardOn = false; }

  private code(action: string, code: string) {
    const b = settings.value.keys[action];
    if (!b) return false;
    const shift = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    if (b.startsWith('Shift+')) return shift && b.slice(6) === code;
    return b === code && !(shift && Object.values(settings.value.keys).includes(`Shift+${code}`));
  }
  private key(e: KeyboardEvent, down: boolean) {
    const field = (e.target as HTMLElement)?.tagName === 'INPUT' && ['text', 'number'].includes((e.target as HTMLInputElement).type);
    const numberField = field && (e.target as HTMLInputElement).type === 'number';
    if (down && this.capture) { e.preventDefault(); const c = this.capture; this.capture = null; c(e.code); return; }
    // Teclado virtual não manda o código da tecla, e o voltar do Android chega como Esc simulado: nenhum dos dois é um teclado de verdade.
    if (down && !field && e.isTrusted && e.code && e.keyCode !== 229) device.value = 'kbm';
    if (!this.playing) {
      if (!down || (field && !['Escape', 'Enter', 'ArrowDown', 'ArrowUp'].includes(e.code)) || (numberField && e.code.startsWith('Arrow'))) return;
      const map: Record<string, Nav> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Escape: 'back', KeyQ: 'tabL', KeyE: 'tabR' };
      if (e.code === 'Tab' && !e.repeat && document.querySelector('[data-screen=character]')) { e.preventDefault(); this.onNav('back'); return; }
      const n = map[e.code];
      if (n) { e.preventDefault(); this.onNav(n); }
      return;
    }
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (down) this.keys.add(e.code); else this.keys.delete(e.code);
    if (e.code === 'Escape' && down) { this.onPause(); return; }
    this.apply(e.code, down);
  }
  private mouse(e: MouseEvent, down: boolean) {
    const code = `Mouse${e.button}`;
    if (this.fromTouch()) return;
    if (down && this.capture) { e.preventDefault(); const c = this.capture; this.capture = null; c(code); return; }
    if (!this.playing) return;
    device.value = 'kbm';
    if (down) { this.keys.add(code); if (!document.pointerLockElement && !this.freeLook) { this.lockPointer(); return; } } else this.keys.delete(code);
    if (code === 'Mouse1' && down) { this.pressed.add('lock'); return; }
    this.apply(code, down);
  }
  private apply(code: string, down: boolean) {
    for (const a of ACTIONS) {
      if (!down) { const b = settings.value.keys[a]; if (b === code || b === `Shift+${code}`) this.up(a); continue; }
      if (this.code(a, code)) this.down(a);
    }
  }
  down(a: Action) {
    if (a === 'menu') { this.onMenu(); return; }
    if (a === 'pause') { this.onPause(); return; }
    if (a === 'guard' && settings.value.guardToggle) { this.guardOn = !this.guardOn; return; }
    this.pressed.add(a); this.held.add(a);
  }
  up(a: Action) { this.held.delete(a); }
  look(x: number, y: number) { this.lookX += x; this.lookY += y; }
  press(a: Action) { this.pressed.add(a); }

  /** Lê o gamepad uma vez por quadro. */
  poll(dt: number) {
    const pad = [...(navigator.getGamepads?.() ?? [])].find((g) => g && g.connected && g.mapping === 'standard') ?? null;
    this.padMove.x = this.padMove.y = 0;
    if (this.edge && this.playing && device.value === 'kbm') this.lookX += this.edge * dt * 2.2;
    if (!pad) return;
    this.padConnected = true;
    const now = pad.buttons.map((b) => b.pressed || b.value > 0.4), was = this.padPrev;
    // Alguns celulares anunciam um controle que não existe, com um eixo preso fora do centro: só conta eixo que se mexe.
    const axes = pad.axes, old = this.axesPrev, any = now.some((v, i) => v && !was[i]) || axes.some((v, i) => Math.abs(v) > 0.5 && Math.abs(v - (old[i] ?? v)) > 0.02);
    this.axesPrev = [...axes];
    if (any && device.value !== 'pad') { device.value = 'pad'; padName.value = /054c|playstation|dualsense|dualshock/i.test(pad.id) ? 'ps' : 'xbox'; }
    const hit = (i: number) => now[i] && !was[i], gone = (i: number) => !now[i] && was[i];
    this.padPrev = now;
    if (device.value !== 'pad') return;
    const left = radial(axes[0] ?? 0, axes[1] ?? 0), right = radial(axes[2] ?? 0, axes[3] ?? 0);
    if (this.capture) { const i = now.findIndex((v, k) => v && !was[k]); if (i >= 0) { const c = this.capture; this.capture = null; c(i); } return; }
    if (!this.playing) {
      const dir: Nav | null = now[12] || left.y < -0.6 ? 'up' : now[13] || left.y > 0.6 ? 'down' : now[14] || left.x < -0.6 ? 'left' : now[15] || left.x > 0.6 ? 'right' : null;
      if (dir !== this.navDir) { this.navDir = dir; this.navRepeat = 0.38; if (dir) this.onNav(dir); } else if (dir && (this.navRepeat -= dt) <= 0) { this.navRepeat = 0.12; this.onNav(dir); }
      if (hit(0)) this.onNav('ok'); if (hit(1)) this.onNav('back'); if (hit(4)) this.onNav('tabL'); if (hit(5)) this.onNav('tabR'); if (hit(9)) this.onNav('start');
      return;
    }
    this.navDir = null;
    this.padMove = left;
    const lt = !!now[6];
    if (this.lockedOn) {
      const f = Math.abs(right.x) > 0.75;
      if (f && !this.flick) this.pressed.add(right.x > 0 ? 'lockNext' : 'lockPrev');
      this.flick = f;
    } else { this.lookX += right.x * Math.abs(right.x) * dt * 3.4 * settings.value.stick; }
    this.lookY += right.y * Math.abs(right.y) * dt * 2.2 * settings.value.stick;
    const face = [0, 1, 2, 3];
    if (lt) face.forEach((b, i) => { if (hit(b)) this.pressed.add(`skill${i + 1}` as Action); });
    for (const [a, i] of Object.entries(settings.value.pad)) {
      if (gone(i)) this.up(a as Action);
      if (hit(i) && !(lt && i < 4)) this.down(a as Action);
    }
  }
  /** Informado pelo jogo: com mira travada, o analógico direito troca de alvo. */
  lockedOn = false;

  takeLook() { const s = settings.value.invertY ? -1 : 1, l = { x: this.lookX, y: this.lookY * s }; this.lookX = this.lookY = 0; return l; }
  /** Intenção para o próximo passo. `first` consome os apertos; passos extras do mesmo quadro só repetem o que está mantido. */
  intent(camYaw: number, first: boolean): Intent {
    const k = settings.value.keys, on = (a: string) => this.keys.has(k[a]!);
    let x = (on('right') ? 1 : 0) - (on('left') ? 1 : 0), y = (on('up') ? 1 : 0) - (on('down') ? 1 : 0);
    x += this.padMove.x + this.touch.x; y += -this.padMove.y - this.touch.y;
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    const s = Math.sin(camYaw), c = Math.cos(camYaw);
    const held = new Set([...this.held, ...this.touch.held]);
    if (this.guardOn) held.add('guard');
    const pressed = first ? new Set(this.pressed) : new Set<Action>();
    if (first) this.pressed.clear();
    return { move: { x: s * y - c * x, z: c * y + s * x }, camYaw, pressed, held, sprint: this.touch.sprint, assist: device.value === 'touch' && settings.value.assist };
  }
  rumble(strong: number, ms: number) {
    if (device.value === 'touch') { try { navigator.vibrate?.(Math.min(60, ms * 0.6)); } catch { /* sem vibração */ } return; }
    if (device.value !== 'pad' || !this.padConnected) return;
    for (const g of navigator.getGamepads()) void g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.7 }).catch(() => {});
  }
}
/** Zona morta radial, reescalada para não perder a faixa fina. */
export function radial(x: number, y: number) {
  const m = Math.hypot(x, y);
  if (m < DEAD) return { x: 0, y: 0 };
  const k = Math.min(1, (m - DEAD) / (1 - DEAD)) / m;
  return { x: x * k, y: y * k };
}

const KEY_NAMES: Record<string, string> = { Mouse0: 'Clique', Mouse2: 'Clique direito', Mouse1: 'Botão do meio', 'Shift+Mouse0': 'Shift + clique', Space: 'Espaço', Tab: 'Tab', Escape: 'Esc', ShiftLeft: 'Shift', ControlLeft: 'Ctrl' };
export const keyName = (code: string) => KEY_NAMES[code] ?? code.replace(/^Key|^Digit/, '').replace('Arrow', 'Seta ');
const PAD_NAMES = { xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '↑', '↓', '←', '→'], ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', '↑', '↓', '←', '→'] };
export const padButton = (i: number) => PAD_NAMES[padName.value][i] ?? `B${i}`;
const TOUCH_NAMES: Record<string, string> = { light: 'botão de ataque', heavy: 'segure o botão de ataque', guard: 'botão do escudo', dodge: 'botão de esquiva', lock: 'botão da mira', flask: 'botão do cantil', skill1: 'primeiro botão colorido', skill2: 'segundo botão colorido', interact: 'botão da mão', item: 'botão da faca', move: 'lado esquerdo da tela', look: 'lado direito da tela' };
/** Nome do botão de uma ação no aparelho em uso agora. */
export function glyph(a: string): string {
  if (device.value === 'touch') return TOUCH_NAMES[a] ?? a;
  if (a === 'move') return device.value === 'pad' ? 'analógico esquerdo' : ['up', 'left', 'down', 'right'].map((k) => keyName(settings.value.keys[k]!)).join('');
  if (a === 'look') return device.value === 'pad' ? 'analógico direito' : 'mouse';
  if (device.value === 'pad') return a.startsWith('skill') ? `${padButton(6)}+${padButton(Number(a.slice(5)) - 1)}` : padButton(settings.value.pad[a] ?? 0);
  return keyName(settings.value.keys[a] ?? '');
}
