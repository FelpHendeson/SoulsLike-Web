import type { Nav } from '../input/input';
import { audio } from '../audio/audio';

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), textarea, select, [tabindex="0"]';
const top = () => { const all = document.querySelectorAll<HTMLElement>('[data-layer]'); return all[all.length - 1] ?? null; };
const shown = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('[inert]'); };

/** Põe o foco no primeiro item útil de uma camada nova, para o controle e o teclado terem de onde partir. */
export function focusLayer() {
  const layer = top();
  if (!layer || layer.contains(document.activeElement)) return;
  const first = layer.querySelector<HTMLElement>('[data-first]') ?? [...layer.querySelectorAll<HTMLElement>(FOCUSABLE)].find(shown);
  first?.focus({ preventScroll: true });
}
/** Navegação por direção: escolhe o vizinho mais próximo, penalizando o desvio lateral. */
export function navigate(n: Nav) {
  const layer = top();
  if (!layer) return;
  const at = document.activeElement as HTMLElement | null, inside = at && layer.contains(at) ? at : null;
  if (n === 'back') { const b = layer.querySelector<HTMLElement>('[data-back]'); if (b) { audio.click('back'); b.click(); } return; }
  if (n === 'tabL' || n === 'tabR') {
    const tabs = [...layer.querySelectorAll<HTMLElement>('[role=tab]')], i = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
    if (tabs.length) { const t = tabs[(i + (n === 'tabR' ? 1 : tabs.length - 1)) % tabs.length]!; t.click(); t.focus(); }
    return;
  }
  if (n === 'start') { layer.querySelector<HTMLElement>('[data-start]')?.click(); return; }
  if (!inside) { focusLayer(); return; }
  if (n === 'ok') { inside.click(); return; }
  if (inside instanceof HTMLInputElement && inside.type === 'range' && (n === 'left' || n === 'right')) {
    if (n === 'left') inside.stepDown(); else inside.stepUp();
    inside.dispatchEvent(new Event('input', { bubbles: true }));
    audio.click();
    return;
  }
  const a = inside.getBoundingClientRect(), ax = a.x + a.width / 2, ay = a.y + a.height / 2;
  let best: HTMLElement | null = null, score = Infinity;
  for (const e of layer.querySelectorAll<HTMLElement>(FOCUSABLE)) {
    if (e === inside || !shown(e)) continue;
    const r = e.getBoundingClientRect(), dx = r.x + r.width / 2 - ax, dy = r.y + r.height / 2 - ay;
    const [ahead, gap, side] = n === 'left' ? [-dx, a.left - r.right, overlap(a.top, a.bottom, r.top, r.bottom)] : n === 'right' ? [dx, r.left - a.right, overlap(a.top, a.bottom, r.top, r.bottom)]
      : n === 'up' ? [-dy, a.top - r.bottom, overlap(a.left, a.right, r.left, r.right)] : [dy, r.top - a.bottom, overlap(a.left, a.right, r.left, r.right)];
    if (ahead <= 2 || gap < -6) continue;
    const s = Math.max(0, gap) + side * 2.2;
    if (s < score) { score = s; best = e; }
  }
  if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest' }); audio.click(); }
}
/** Distância entre dois intervalos; zero quando se sobrepõem. */
const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, b0 - a1, a0 - b1);
