import { signal } from '@preact/signals';
import type { Choice, Line } from '../data/dialogues';
import type { Rank } from '../data/types';

export type Screen = 'loading' | 'title' | 'create' | 'prologue' | 'game' | 'studio';
export type Layer = 'pause' | 'character' | 'roca' | 'wheel' | 'options' | 'credits' | 'end' | 'dialog' | 'draw' | 'confirm' | 'text' | 'evolve' | 'forge' | 'lift' | 'guide' | 'arrange' | 'lab';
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
/** Tempo de leitura confortável de uma fala. */
export const readTime = (l: Line) => Math.max(3000, 1300 + l.text.length * 55);
export function say(lines: Line[]) {
  clearTimeout(subTimer);
  const [first, ...rest] = lines;
  subtitle.value = first ?? null;
  if (first) subTimer = window.setTimeout(() => say(rest), readTime(first));
}
export const banner = signal<{ title: string; sub?: string; tone: 'zona' | 'morte' | 'vitoria' | 'chefe' } | null>(null);
let bannerTimer = 0;
export function showBanner(b: NonNullable<typeof banner.value>, ms: number) { banner.value = b; clearTimeout(bannerTimer); bannerTimer = window.setTimeout(() => { banner.value = null; }, ms); }

/** Conversa que para o jogo. Uma linha sem `who` aparece como Janela do Sistema. */
export const dialog = signal<{ lines: Line[]; done?: () => void } | null>(null);
export function talk(lines: Line[], done?: () => void) { clearTimeout(subTimer); subtitle.value = null; showHint(null); dialog.value = { lines, done }; open('dialog'); }
/** Passa para a fala seguinte; sem mais falas, fecha a conversa. */
export function advance() {
  const d = dialog.value;
  if (!d) return;
  if (d.lines.length > 1) { dialog.value = { ...d, lines: d.lines.slice(1) }; return; }
  dialog.value = null; close('dialog'); d.done?.();
}
/** Escolher uma resposta mostra as falas dela. Com `stay`, a pergunta volta depois, sem a resposta já dada. */
export function answer(c: Choice) {
  const d = dialog.value, [at, ...rest] = d?.lines ?? [];
  if (!d || !at) return;
  const back = c.stay ? [{ ...at, choices: at.choices!.filter((x) => x !== c) }] : [];
  dialog.value = { ...d, lines: [at, ...(c.then ?? []), ...back, ...rest] };
  advance();
}
export const confirm = signal<{ text: string; yes: string; no?: string; act: () => void } | null>(null);
export function ask(text: string, yes: string, act: () => void, no = 'Voltar') { confirm.value = { text, yes, no, act }; open('confirm'); }
/** Caixa de texto para copiar ou colar um save. */
export const textBox = signal<{ title: string; value: string; load?: (v: string) => Promise<string | null> } | null>(null);
/** Muda a cada alteração do save feita por um menu, para redesenhar. */
export const rev = signal(0);
export const touched = () => { rev.value++; };
export const fatal = signal<string | null>(null);
