import { signal } from '@preact/signals';
import type { Action } from '../sim/types';

export type KeyAction = Action | 'up' | 'down' | 'left' | 'right';
export interface Settings {
  volume: number; music: number; sfx: number; ui: number;
  mouse: number; stick: number; touch: number; invertY: boolean;
  shake: number; reduceFlash: boolean; reduceMotion: boolean; textScale: number; captions: boolean; numbers: boolean;
  guardToggle: boolean; touchScale: number; touchOpacity: number; touchLift: number; /** Quanto cada botão foi arrastado do lugar padrão, em px. */ touchMoved: Record<string, [number, number]>; assist: boolean;
  quality: 'auto' | 'baixa' | 'média' | 'alta';
  /** Modelos novos em dois acabamentos, ou os da KayKit. */
  visual: 'manhwa' | 'suave' | 'antigo';
  /** Lenço ou máscara da classe por cima do rosto do jogador. */
  coverFace: boolean;
  keys: Record<string, string>; pad: Record<string, number>;
}
export const DEFAULT_KEYS: Record<string, string> = {
  up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', light: 'Mouse0', heavy: 'Shift+Mouse0', guard: 'Mouse2', dodge: 'Space', lock: 'KeyQ',
  skill1: 'Digit1', skill2: 'Digit2', skill3: 'Digit3', skill4: 'Digit4', flask: 'KeyR', interact: 'KeyE', item: 'KeyG', menu: 'Tab',
};
/** Índices do mapeamento padrão da API Gamepad. Técnicas: gatilho esquerdo segurado + A, B, X, Y. */
export const DEFAULT_PAD: Record<string, number> = { light: 5, heavy: 7, guard: 4, dodge: 1, lock: 11, flask: 2, interact: 0, item: 12, menu: 8, pause: 9 };
const DEFAULTS: Settings = {
  volume: 0.8, music: 0.6, sfx: 0.9, ui: 0.7, mouse: 1, stick: 1, touch: 1, invertY: false, shake: 1, reduceFlash: false, reduceMotion: false, textScale: 1, captions: false, numbers: true,
  guardToggle: false, touchScale: 1, touchOpacity: 0.9, touchLift: 0, touchMoved: {}, assist: true, quality: 'auto', visual: 'manhwa', coverFace: true, keys: DEFAULT_KEYS, pad: DEFAULT_PAD,
};
const KEY = 'soulslike-torres-lab:opcoes';
function read(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    return { ...DEFAULTS, ...s, keys: { ...DEFAULT_KEYS, ...s.keys }, pad: { ...DEFAULT_PAD, ...s.pad } };
  } catch { return { ...DEFAULTS }; }
}
export const settings = signal<Settings>(read());
export function setSetting<K extends keyof Settings>(k: K, v: Settings[K]) {
  settings.value = { ...settings.value, [k]: v };
  try { localStorage.setItem(KEY, JSON.stringify(settings.value)); } catch { /* sem armazenamento: vale só nesta sessão */ }
}
