import { useEffect, useRef, useState } from 'preact/hooks';
import { CLASSES } from '../data/classes';
import { WEAPONS } from '../data/weapons';
import { SKILLS } from '../data/skills';
import { game } from '../game/game';
import { setSetting, settings } from '../platform/settings';
import type { Action } from '../sim/types';
import { Icon } from './icons';
import { cool } from './hud';
import { close, open, rev } from './state';
import { Button } from './widgets';

const RADIUS = 52;
/** Atualização por quadro, chamada pelo HUD; os botões de toque somem quando um menu abre. */
export const touchFrame = { run: (_hp: number) => {} };
/**
 * Centro (a partir da direita e de baixo) e diâmetro de cada botão. O ataque fica no canto; esquiva, guarda e mira
 * no anel de dentro (raio 92); cantil e técnicas no de fora (raio 160), com 24 graus entre um e outro.
 */
const PLACE: Record<string, [number, number, number]> = {
  light: [58, 58, 88], dodge: [150, 58, 64], guard: [121, 125, 62], lock: [55, 150, 50],
  flask: [216, 30, 52], item: [281, 28, 48], skill1: [213, 97, 54], skill2: [184, 157, 54], skill3: [133, 199, 54], skill4: [69, 218, 54], interact: [284, 106, 58],
};
/** Altura que o leque ocupa: em tela baixa ele encolhe para não bater na pausa. */
const TALL = 245;
const fit = () => Math.min(settings.value.touchScale, (innerHeight - 90 - settings.value.touchLift) / TALL);
const place = (a: string) => { const [x, y, d] = PLACE[a]!, [mx, my] = settings.value.touchMoved[a] ?? [0, 0]; return { width: `${d}px`, height: `${d}px`, right: `${x - d / 2}px`, bottom: `${y - d / 2}px`, '--mx': mx, '--my': my }; };
function useFit() {
  const [, again] = useState(0);
  useEffect(() => { const f = () => again((n) => n + 1); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  return fit();
}
const turn = (dx: number, dy: number) => game.input.look(dx * 0.0062 * settings.value.touch, dy * 0.0046 * settings.value.touch);
/** Sem isto o Chrome trata o arrasto rápido como rolagem e engole o toque seguinte, na pausa por exemplo. */
const still = (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); };
/** Metade esquerda anda, metade direita gira a câmera, botões no arco do polegar. */
export function Touch() {
  const zone = useRef<HTMLDivElement>(null), knob = useRef<HTMLDivElement>(null);
  void rev.value;
  const s = settings.value, hero = game.save?.hero, scale = useFit(), family = WEAPONS[game.save?.equipped.weapon ?? '']?.family ?? 'espada';
  useEffect(() => {
    const root = zone.current!.parentElement!, q = (a: string) => root.querySelector<HTMLElement>(`.t-${a}`)!;
    const flask = q('flask'), item = q('item'), lock = q('lock'), use = q('interact');
    const count = (e: HTMLElement, n: number) => { const v = String(n); if (e.dataset.n !== v) e.dataset.n = v; e.classList.toggle('off', n < 1); };
    touchFrame.run = (hp) => {
      const w = game.world;
      if (!w) return;
      const p = w.player;
      count(flask, p.flasks); count(item, w.save.items.consumables.faca ?? 0);
      flask.classList.toggle('urge', hp > 0 && hp < 0.35 && p.flasks > 0);
      lock.classList.toggle('locked', p.lock !== null);
      w.save.hero.skills.forEach((id, i) => {
        const e = id && root.querySelector<HTMLElement>(`.t-skill${i + 1}`), k = id && SKILLS[id];
        if (!e || !k) return;
        const cd = p.cooldowns[id] ?? 0;
        e.classList.toggle('off', cd > 0 || p.energy < k.energy); e.classList.toggle('dry', p.energy < k.energy); cool(e, cd, k.cooldown);
      });
      const near = p.hp > 0 && !game.view.cinematic ? w.nearest : null;
      if (use.hidden === !!near) use.hidden = !near;
      if (near && use.lastElementChild!.textContent !== near.label) use.lastElementChild!.textContent = near.label;
    };
    return () => { touchFrame.run = () => {}; };
  }, []);
  useEffect(() => {
    const el = zone.current!, k = knob.current!, input = game.input;
    let stick: { id: number; x: number; y: number } | null = null, look: { id: number; x: number; y: number } | null = null, swipe = 0, swiped = false;
    const down = (e: PointerEvent) => {
      e.preventDefault(); el.setPointerCapture(e.pointerId);
      if (e.clientX < innerWidth * 0.42 && !stick) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; k.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;bottom:auto`; k.classList.add('live'); }
      else if (!look) { swipe = 0; swiped = false; look = { id: e.pointerId, x: e.clientX, y: e.clientY }; }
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
        swipe += e.clientX - look.x;
        turn(e.clientX - look.x, e.clientY - look.y);
        look.x = e.clientX; look.y = e.clientY;
        // Com a mira travada a câmera segue o alvo: arrastar para o lado troca de inimigo, uma vez por gesto.
        if (input.lockedOn && !swiped && Math.abs(swipe) > 55) { swiped = true; input.press(swipe > 0 ? 'lockNext' : 'lockPrev'); }
      }
    };
    const up = (e: PointerEvent) => {
      if (stick?.id === e.pointerId) { stick = null; input.touch.x = input.touch.y = 0; input.touch.sprint = false; k.style.cssText = ''; k.classList.remove('live', 'run'); }
      if (look?.id === e.pointerId) look = null;
    };
    el.addEventListener('touchstart', still, { passive: false });
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(t, up as EventListener);
    return () => { input.touch.x = input.touch.y = 0; input.touch.sprint = false; };
  }, []);
  return (
    <div class="touch" style={{ '--class': CLASSES[hero?.classId ?? 'mago'].color, '--ts': scale, '--to': s.touchOpacity, '--tl': `${s.touchLift}px` }}>
      <div class="zone" ref={zone} />
      <div class="stick" ref={knob}><i /><b>Correr</b></div>
      <div class="arc">
        <Attack icon={`arma_${family}`} />
        <Hold a="dodge" /><Hold a="guard" /><Tap a="flask" /><Tap a="lock" /><Tap a="item" />
        {hero?.skills.map((id, i) => id && <Tap key={id} a={`skill${i + 1}` as Action} icon={id} label={SKILLS[id]!.name} cost={SKILLS[id]!.energy} />)}
        <Use />
      </div>
      <button type="button" class="tbtn t-menu" aria-label="Personagem" onClick={() => open('character')} />
      <button type="button" class="tbtn t-pause" aria-label="Pausar" onClick={() => open('pause')}><Icon id="pause" /></button>
    </div>
  );
}
const NAMES: Partial<Record<Action, string>> = { dodge: 'Esquiva', guard: 'Guarda', flask: 'Cantil', lock: 'Mira', item: 'Faca' };
const press = (e: PointerEvent) => { e.preventDefault(); const b = e.currentTarget as HTMLElement; b.setPointerCapture(e.pointerId); b.classList.add('on'); };
const lift = (e: PointerEvent) => (e.currentTarget as HTMLElement).classList.remove('on');
function Tap({ a, icon, label, cost }: { a: Action; icon?: string; label?: string; cost?: number }) {
  return <button type="button" class={`tbtn t-${a}`} style={place(a)} aria-label={label ?? NAMES[a]} onPointerDown={(e) => { press(e); game.input.press(a); }} onPointerUp={lift} onPointerCancel={lift}><Icon id={icon ?? a} />{cost !== undefined && <><b>{cost}</b><em class="cd" /></>}</button>;
}
function Hold({ a }: { a: Action }) {
  const end = (e: PointerEvent) => { lift(e); game.input.touch.held.delete(a); game.input.up(a); };
  return <button type="button" class={`tbtn t-${a}`} style={place(a)} aria-label={NAMES[a]} onPointerDown={(e) => { press(e); game.input.down(a); }} onPointerUp={end} onPointerCancel={end}><Icon id={a} /></button>;
}
/** Toque curto: leve. Segurar: pesado, e continuar segurando carrega. Arrastar com o dedo no botão gira a câmera. */
function Attack({ icon }: { icon: string }) {
  const timer = useRef(0), at = useRef({ x: 0, y: 0 });
  const end = (e: PointerEvent) => { lift(e); if (timer.current) { clearTimeout(timer.current); timer.current = 0; game.input.press('light'); } game.input.up('heavy'); };
  return (
    <button type="button" class="tbtn t-light" style={place('light')} aria-label="Atacar" onTouchStart={still} onPointerMove={(e) => { if (!e.currentTarget.hasPointerCapture(e.pointerId)) return; turn(e.clientX - at.current.x, e.clientY - at.current.y); at.current = { x: e.clientX, y: e.clientY }; }} onPointerDown={(e) => { press(e); at.current = { x: e.clientX, y: e.clientY }; timer.current = window.setTimeout(() => { timer.current = 0; game.input.down('heavy'); }, 190); }}
      onPointerUp={end} onPointerCancel={end}><Icon id={icon} /></button>
  );
}
/** Aparece só perto de algo com que dá para interagir. */
const Use = () => <button type="button" hidden class="tbtn t-interact" style={place('interact')} onPointerDown={(e) => { press(e); game.input.press('interact'); }} onPointerUp={lift} onPointerCancel={lift}><Icon id="interact" /><span /></button>;

/** Tela de arrumar os botões: arrasta cada um para onde o dedo alcança. */
export function Arrange() {
  const s = settings.value, scale = useFit(), hero = game.save?.hero, drag = useRef<{ id: number; x: number; y: number; from: [number, number]; box: DOMRect } | null>(null);
  const names: Record<string, string> = { light: 'Atacar', ...NAMES, interact: 'Interagir', skill1: 'Técnica 1', skill2: 'Técnica 2', skill3: 'Técnica 3', skill4: 'Técnica 4' };
  const icon = (a: string) => (a === 'light' ? `arma_${WEAPONS[game.save?.equipped.weapon ?? '']?.family ?? 'espada'}` : a.startsWith('skill') ? hero?.skills[Number(a[5]) - 1] : a);
  const grab = (a: string) => (e: PointerEvent) => { const b = e.currentTarget as HTMLElement; e.preventDefault(); b.setPointerCapture(e.pointerId); drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: s.touchMoved[a] ?? [0, 0], box: b.getBoundingClientRect() }; };
  const move = (a: string) => (e: PointerEvent) => {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    // Nunca sai da tela, para sempre dar para pegar de novo.
    const dx = Math.max(4 - d.box.left, Math.min(innerWidth - 4 - d.box.right, e.clientX - d.x)), dy = Math.max(4 - d.box.top, Math.min(innerHeight - 4 - d.box.bottom, e.clientY - d.y));
    setSetting('touchMoved', { ...settings.value.touchMoved, [a]: [Math.round(d.from[0] + dx), Math.round(d.from[1] + dy)] });
  };
  const drop = () => { drag.current = null; };
  return (
    <div class="layer solid arrange" data-layer style={{ '--class': CLASSES[hero?.classId ?? 'mago'].color, '--ts': scale, '--tl': `${s.touchLift}px` }}>
      <div class="how"><h2>Arraste os botões</h2><p>Deixe cada um onde o seu dedo alcança.</p>
        <div class="row"><Button kind="main" first back onClick={() => close('arrange')}>Pronto</Button><Button onClick={() => setSetting('touchMoved', {})}>Voltar ao padrão</Button></div></div>
      <div class="arc">{Object.keys(PLACE).map((a) => <button type="button" key={a} class={`tbtn t-${a}`} style={place(a)} aria-label={names[a]} onTouchStart={still} onPointerDown={grab(a)} onPointerMove={move(a)} onPointerUp={drop} onPointerCancel={drop}>{icon(a) ? <Icon id={icon(a)!} /> : <strong>{a[5]}</strong>}</button>)}</div>
    </div>
  );
}
