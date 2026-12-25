import type { ComponentChildren } from 'preact';
import { audio } from '../audio/audio';
import { device, padButton } from '../input/input';
import { close, type Layer } from './state';

export function Button(p: { children: ComponentChildren; onClick: () => void; kind?: 'main' | 'quiet' | 'danger'; first?: boolean; back?: boolean; disabled?: boolean; class?: string; label?: string }) {
  return (
    <button type="button" class={`btn ${p.kind ?? ''} ${p.class ?? ''}`} data-first={p.first || undefined} data-back={p.back || undefined} aria-label={p.label} disabled={p.disabled}
      onClick={() => { audio.click(p.back ? 'back' : 'ok'); p.onClick(); }}>{p.children}</button>
  );
}
/** Janela do Sistema: painel escuro de cantos cortados com o fio que se desenha ao abrir. */
export function Window(p: { layer?: Layer | 'screen'; title?: string; children: ComponentChildren; wide?: boolean; class?: string; onClose?: () => void; foot?: ComponentChildren; aside?: ComponentChildren }) {
  return (
    <section class={`window ${p.wide ? 'wide' : ''} ${p.class ?? ''}`} role="dialog" aria-label={p.title}>
      <svg class="thread" preserveAspectRatio="none" viewBox="0 0 100 100" aria-hidden="true"><path d="M0 0H100V100H0Z" pathLength="1" vector-effect="non-scaling-stroke" /></svg>
      {p.title && <header><h2>{p.title}</h2>{p.aside}{p.onClose && <Button kind="quiet" back class="x" label="Fechar" onClick={p.onClose}>{device.value === 'pad' ? padButton(1) : '✕'}</Button>}</header>}
      <div class="body">{p.children}</div>
      {p.foot && <footer>{p.foot}</footer>}
    </section>
  );
}
export const shut = (l: Layer) => () => close(l);
export function Tabs<T extends string>(p: { items: readonly (readonly [T, string])[]; value: T; set: (t: T) => void }) {
  return (
    <div class="tabs" role="tablist">
      {p.items.map(([id, name]) => <button type="button" role="tab" key={id} aria-selected={id === p.value} data-first={id === p.value || undefined} onClick={() => { audio.click(); p.set(id); }}>{name}</button>)}
    </div>
  );
}
export const num = (n: number) => Math.round(n).toLocaleString('pt-BR');
export const time = (ms: number) => { const m = Math.floor(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
