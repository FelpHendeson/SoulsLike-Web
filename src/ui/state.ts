import { signal } from '@preact/signals';
import type { Line } from '../data/dialogues';
import type { Rank } from '../data/types';

export type Screen = 'loading' | 'title' | 'create' | 'prologue' | 'game' | 'studio';
export type Layer = 'pause' | 'character' | 'roca' | 'wheel' | 'options' | 'credits' | 'end' | 'dialog' | 'draw' | 'confirm' | 'text' | 'evolve' | 'forge' | 'lift' | 'arrange';
export interface Toast { id: number; title: string; text?: string; rank?: Rank; color?: string }

export const screen = signal<Screen>('loading');
export const progress = signal(0);
/** Camadas abertas por cima do jogo. A última recebe os comandos; com qualquer uma aberta, o mundo para. */
export const layers = signal<Layer[]>([]);
export const open = (l: Layer) => { if (!layers.value.includes(l)) layers.value = [...layers.value, l]; };
export const close = (l?: Layer) => { layers.value = l ? layers.value.filter((x) => x !== l) : layers.value.slice(0, -1); };

export const toasts = signal<Toast[]>([]);
let next = 1;
export function toast(title: string, o: Omit<Toast, 'id' | 'title'> & { ms?: number } = {}) {
  const { ms = 3600, ...rest } = o, id = next++;
  toasts.value = [...toasts.value.slice(-3), { id, title, ...rest }];
  setTimeout(() => { toasts.value = toasts.value.filter((t) => t.id !== id); }, ms);
}
export const hint = signal<string | null>(null);
let hintTimer = 0;
export function showHint(text: string | null, ms = 9000) { hint.value = text; clearTimeout(hintTimer); if (text) hintTimer = window.setTimeout(() => { hint.value = null; }, ms); }

/** Falas que não param o jogo. */
export const subtitle = signal<Line | null>(null);
let subTimer = 0;
export function say(lines: Line[], ms = 3800) {
  clearTimeout(subTimer);
  const [first, ...rest] = lines;
  subtitle.value = first ?? null;
  if (first) subTimer = window.setTimeout(() => say(rest, ms), ms);
}
export const banner = signal<{ title: string; sub?: string; tone: 'zona' | 'morte' | 'vitoria' | 'chefe' } | null>(null);
let bannerTimer = 0;
export function showBanner(b: NonNullable<typeof banner.value>, ms: number) { banner.value = b; clearTimeout(bannerTimer); bannerTimer = window.setTimeout(() => { banner.value = null; }, ms); }

/** Conversa que para o jogo. Uma linha sem `who` aparece como Janela do Sistema. */
export const dialog = signal<{ lines: Line[]; done?: () => void } | null>(null);
export function talk(lines: Line[], done?: () => void) { dialog.value = { lines, done }; open('dialog'); }
export const confirm = signal<{ text: string; yes: string; no?: string; act: () => void } | null>(null);
export function ask(text: string, yes: string, act: () => void, no = 'Voltar') { confirm.value = { text, yes, no, act }; open('confirm'); }
/** Caixa de texto para copiar ou colar um save. */
export const textBox = signal<{ title: string; value: string; load?: (v: string) => Promise<string | null> } | null>(null);
/** Muda a cada alteração do save feita por um menu, para redesenhar. */
export const rev = signal(0);
export const touched = () => { rev.value++; };
export const fatal = signal<string | null>(null);
