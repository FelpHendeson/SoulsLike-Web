import { useEffect, useRef } from 'preact/hooks';
import { SKILLS } from '../data/skills';
import { game } from '../game/game';
import { settings } from '../platform/settings';
import type { Action } from '../sim/types';
import { Icon } from './icons';
import { open, rev } from './state';

const RADIUS = 52;
/** Metade esquerda anda, metade direita gira a câmera, botões no arco do polegar. */
export function Touch() {
  const zone = useRef<HTMLDivElement>(null), knob = useRef<HTMLDivElement>(null);
  void rev.value;
  const s = settings.value, hero = game.save?.hero;
  useEffect(() => {
    const el = zone.current!, k = knob.current!, input = game.input;
    let stick: { id: number; x: number; y: number } | null = null, look: { id: number; x: number; y: number } | null = null;
    const down = (e: PointerEvent) => {
      e.preventDefault(); el.setPointerCapture(e.pointerId);
      if (e.clientX < innerWidth * 0.42 && !stick) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; k.style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; }
      else if (!look) look = { id: e.pointerId, x: e.clientX, y: e.clientY };
    };
    const move = (e: PointerEvent) => {
      if (stick?.id === e.pointerId) {
        const dx = e.clientX - stick.x, dy = e.clientY - stick.y, m = Math.hypot(dx, dy), f = Math.min(1, m / RADIUS), live = m > 6 ? f / m : 0;
        input.touch.x = dx * live; input.touch.y = dy * live;
        // Empurrar bem além do anel corre.
        input.touch.sprint = m > RADIUS * 1.55;
        k.classList.toggle('run', input.touch.sprint);
        k.style.setProperty('--x', `${dx * live * RADIUS}px`); k.style.setProperty('--y', `${dy * live * RADIUS}px`);
      } else if (look?.id === e.pointerId) {
        input.look((e.clientX - look.x) * 0.0062 * settings.value.touch, (e.clientY - look.y) * 0.0046 * settings.value.touch);
        look.x = e.clientX; look.y = e.clientY;
      }
    };
    const up = (e: PointerEvent) => {
      if (stick?.id === e.pointerId) { stick = null; input.touch.x = input.touch.y = 0; input.touch.sprint = false; k.style.cssText = ''; }
      if (look?.id === e.pointerId) look = null;
    };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(t, up as EventListener);
    return () => { input.touch.x = input.touch.y = 0; input.touch.sprint = false; };
  }, []);
  return (
    <div class="touch" style={{ '--ts': s.touchScale, '--to': s.touchOpacity, '--tl': `${s.touchLift}px` }}>
      <div class="zone" ref={zone} />
      <div class="stick" ref={knob}><i /></div>
      <div class="arc">
        <Attack />
        <Hold a="dodge" /><Hold a="guard" /><Tap a="flask" /><Tap a="lock" /><Tap a="item" />
        {hero?.skills.map((id, i) => id && <Tap key={id} a={`skill${i + 1}` as Action} icon={id} label={SKILLS[id]!.name} />)}
      </div>
      <Use />
      <button type="button" class="tbtn t-menu" aria-label="Personagem" onClick={() => open('character')}><Icon id="menu" /></button>
      <button type="button" class="tbtn t-pause" aria-label="Pausar" onClick={() => open('pause')}><Icon id="pause" /></button>
    </div>
  );
}
const NAMES: Partial<Record<Action, string>> = { dodge: 'Esquiva', guard: 'Guarda', flask: 'Cantil', lock: 'Mira', item: 'Faca' };
const press = (e: PointerEvent) => { e.preventDefault(); const b = e.currentTarget as HTMLElement; b.setPointerCapture(e.pointerId); b.classList.add('on'); };
const lift = (e: PointerEvent) => (e.currentTarget as HTMLElement).classList.remove('on');
function Tap({ a, icon, label }: { a: Action; icon?: string; label?: string }) {
  return <button type="button" class={`tbtn t-${a}`} aria-label={label ?? NAMES[a]} onPointerDown={(e) => { press(e); game.input.press(a); }} onPointerUp={lift} onPointerCancel={lift}><Icon id={icon ?? a} /></button>;
}
function Hold({ a }: { a: Action }) {
  const end = (e: PointerEvent) => { lift(e); game.input.touch.held.delete(a); game.input.up(a); };
  return <button type="button" class={`tbtn t-${a}`} aria-label={NAMES[a]} onPointerDown={(e) => { press(e); game.input.down(a); }} onPointerUp={end} onPointerCancel={end}><Icon id={a} /></button>;
}
/** Toque curto: leve. Segurar: pesado, e continuar segurando carrega. */
function Attack() {
  const timer = useRef(0);
  const end = (e: PointerEvent) => { lift(e); if (timer.current) { clearTimeout(timer.current); timer.current = 0; game.input.press('light'); } game.input.up('heavy'); };
  return (
    <button type="button" class="tbtn t-light" aria-label="Atacar" onPointerDown={(e) => { press(e); timer.current = window.setTimeout(() => { timer.current = 0; game.input.down('heavy'); }, 190); }}
      onPointerUp={end} onPointerCancel={end}><Icon id="light" /></button>
  );
}
/** Aparece só perto de algo com que dá para interagir. */
function Use() {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const t = setInterval(() => {
      const b = ref.current, n = game.world?.nearest;
      for (const [q, v] of [['.t-flask', game.world?.player.flasks], ['.t-item', game.save?.items.consumables.faca ?? 0]] as const) { const e = document.querySelector<HTMLElement>(q); if (e) e.dataset.n = String(v ?? 0); }
      if (!b) return; b.hidden = !n; if (n) b.lastElementChild!.textContent = n.label; }, 100);
    return () => clearInterval(t);
  }, []);
  return <button type="button" ref={ref} hidden class="tbtn t-interact" onPointerDown={(e) => { press(e); game.input.press('interact'); }} onPointerUp={lift} onPointerCancel={lift}><Icon id="interact" /><span /></button>;
}
