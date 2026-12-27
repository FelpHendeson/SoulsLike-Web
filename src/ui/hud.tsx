import { useEffect, useRef } from 'preact/hooks';
import { makeHero, wornBy } from '../render/character';
import { headshot } from '../render/portrait';
import { caption } from '../audio/audio';
import { CLASSES } from '../data/classes';
import { SKILLS } from '../data/skills';
import { game } from '../game/game';
import { device, glyph, padButton } from '../input/input';
import { settings } from '../platform/settings';
import { dist2d } from '../sim/math';
import type { Enemy } from '../sim/types';
import { Icon } from './icons';
import { banner, hint, layers, rev, subtitle, toasts } from './state';
import { touchFrame } from './touch';
import { num } from './widgets';

/** Efeitos com tempo que vale mostrar. */
const BUFF: Record<string, string> = { desperta: 'Espada Desperta', brado: 'Brado', montanha: 'Montanha', vento: 'Vento', firmamento: 'Céu Aberto' };
const MARKERS = 6, NUMBERS = 14;
const set = (e: HTMLElement | null | undefined, k: string, v: string) => { if (e && e.dataset[k] !== v) { e.dataset[k] = v; e.style.setProperty(`--${k}`, v); } };
const text = (e: HTMLElement | null | undefined, v: string) => { if (e && e.textContent !== v) e.textContent = v; };
const show = (e: HTMLElement | null | undefined, on: boolean) => { if (e && e.hidden === on) e.hidden = !on; };

/** O último retrato fica guardado: o HUD é montado de novo a cada partida, e desenhar custa um quadro. */
const portrait = { key: '', img: null as ImageData | null };
function face(canvas: HTMLCanvasElement) {
  const h = game.view.hero, s = game.save;
  if (!h || !s?.hero.classId) return;
  const key = `${h.model}|${h.pieces}|${s.hero.classId}|${JSON.stringify(s.hero.look)}`;
  if (portrait.key !== key) {
    portrait.key = key;
    void headshot(game.view.renderer, canvas, makeHero(wornBy(s), null, s.hero.look)).then((img) => { if (portrait.key === key) portrait.img = img; }).catch(() => {});
  } else if (portrait.img && canvas.dataset.k !== key) { canvas.getContext('2d')!.putImageData(portrait.img, 0, 0); canvas.dataset.k = key; }
}
/** Recarga de uma técnica: varredura no botão e os segundos que faltam. */
export const cool = (e: HTMLElement, ms: number, total = 0) => { set(e, 'cd', ms > 0 && total ? (ms / total).toFixed(2) : '0'); text(e.querySelector<HTMLElement>('.cd'), ms > 0 ? (ms < 1000 ? (ms / 1000).toFixed(1).replace('.', ',') : String(Math.ceil(ms / 1000))) : ''); };
/** O HUD muda a cada quadro: escreve direto nos elementos, sem passar pelo Preact. */
export function Hud() {
  const root = useRef<HTMLDivElement>(null);
  void rev.value;
  const w = game.world, s = game.save, quiet = layers.value.length > 0 && layers.value.at(-1) !== 'dialog';
  useEffect(() => {
    const q = <T extends HTMLElement>(sel: string) => root.current!.querySelector<T>(sel);
    const el = { hp: q('.hp'), st: q('.st'), en: q('.en'), hpText: q('.hp b'), enText: q('.en b'), quick: q('.quick .flask'), flask: q('.flask b'), knife: q('.knife b'), threads: q('.threads b'), gain: q('.threads i'), boss: q('.boss'), bossHp: q('.boss .bar'), bossPost: q('.boss .post'), prompt: q('.prompt'), promptText: q('.prompt span'), low: q('.low'), bossName: q('.boss b'), bossTitle: q('.boss small'), buffs: q('.buffs') };
    const skills = [...root.current!.querySelectorAll<HTMLElement>('.skill')], marks = [...root.current!.querySelectorAll<HTMLElement>('.mark')], nums = [...root.current!.querySelectorAll<HTMLElement>('.dmg')];
    const trail = { hp: 1, boss: 1, wait: 0, bossWait: 0 }, marked = new Map<number, number>();
    let faceIn = 0.1, shown = game.save?.hero.threads ?? 0, gain = 0, gainT = 0, n = 0;
    const live = nums.map(() => ({ t: 9, x: 0, y: 0, z: 0 }));
    game.onHit = (e) => {
      if (e.to !== 0) marked.set(e.to, 5);
      if (!settings.value.numbers || e.amount <= 0 || e.to === 0) return;
      const i = n++ % NUMBERS;
      live[i] = { t: 0, x: e.pos.x + (Math.random() - 0.5) * 0.5, y: e.pos.y + 0.5, z: e.pos.z };
      nums[i]!.textContent = num(e.amount);
      nums[i]!.className = `dmg ${e.crit ? 'crit' : e.heavy ? 'big' : e.blocked ? 'weak' : ''}`;
    };
    game.onFrame = (dt) => {
      const w = game.world;
      if (!w || !root.current) return;
      // A roupa pode chegar depois: confere de tempos em tempos se o rosto mudou.
      if ((faceIn -= dt) <= 0) { faceIn = 0.5; face(q('.medal canvas') as HTMLCanvasElement); }
      const p = w.player, st = w.stats, hp = Math.max(0, p.hp / st.maxHp);
      if (hp < trail.hp) { trail.wait += dt; if (trail.wait > 0.6) trail.hp = Math.max(hp, trail.hp - dt * 0.6); } else { trail.hp = hp; trail.wait = 0; }
      set(el.hp, 'v', hp.toFixed(3)); set(el.hp, 't', trail.hp.toFixed(3)); set(el.hp, 'w', Math.min(1.5, st.maxHp / 520).toFixed(2)); set(el.hp, 'seg', `${(10000 / st.maxHp).toFixed(2)}%`);
      set(el.st, 'v', (p.stamina / st.maxSt).toFixed(3)); set(el.st, 'w', (st.maxSt / 100).toFixed(2)); el.st!.classList.toggle('empty', p.stamina < 8);
      set(el.en, 'v', (p.energy / st.maxEn).toFixed(3)); set(el.en, 'w', (st.maxEn / 100).toFixed(2)); el.en!.classList.toggle('aura', st.energyKind === 'aura');
      text(el.hpText, `${Math.max(0, Math.ceil(p.hp))} / ${Math.round(st.maxHp)}`); text(el.enText, String(Math.floor(p.energy)));
      el.quick!.classList.toggle('urge', hp > 0 && hp < 0.35 && p.flasks > 0); el.quick!.classList.toggle('off', p.flasks < 1); touchFrame.run(hp);
      text(el.flask, String(p.flasks)); text(el.knife, String(w.save.items.consumables.faca ?? 0));
      set(el.low, 'v', hp > 0 && hp < 0.3 ? '1' : '0');
      const left = (ms: number) => ` ${Math.ceil(ms / 1000)} s`;
      const chips = [...Object.entries(p.buffs).filter(([id, ms]) => ms > 0 && BUFF[id]).map(([id, ms]) => BUFF[id] + left(ms)), ...(p.clones ? [`Sombras${left(p.clones.ms)}`] : []), ...(p.shell ? [`Runas ${Math.ceil(p.shell.hp)}`] : []), ...(p.stored > 0.02 ? [`Contragolpe +${Math.round(p.stored * 100)}%`] : [])];
      if (el.buffs!.dataset.t !== chips.join()) { el.buffs!.dataset.t = chips.join(); el.buffs!.replaceChildren(...chips.map((c) => Object.assign(document.createElement('span'), { textContent: c }))); }
      // Fios: o total corre até o valor novo.
      const total = w.save.hero.threads;
      if (total !== Math.round(shown) ) { if (total > shown && gainT <= 0) { gain = total - Math.round(shown); gainT = 2; } shown += (total - shown) * Math.min(1, dt * 7); if (Math.abs(total - shown) < 1) shown = total; }
      gainT -= dt; text(el.threads, num(shown)); text(el.gain, gainT > 0 && gain > 0 ? `+${num(gain)}` : '');
      w.save.hero.skills.forEach((id, i) => {
        const sk = id ? SKILLS[id] : null, e = skills[i];
        if (!e || !sk) return;
        const cd = p.cooldowns[id!] ?? 0;
        e.classList.toggle('off', p.energy < sk.energy || cd > 0); cool(e, cd, sk.cooldown);
      });
      // Chefe
      const b = w.bossActive;
      show(el.boss, !!b); root.current.classList.toggle('fighting', !!b);
      if (b) {
        text(el.bossName, b.def.name); text(el.bossTitle, b.def.title ?? '');
        const at = b.def.phases ?? []; set(el.bossHp, 'p1', `${(at[0]?.at ?? -1) * 100}%`); set(el.bossHp, 'p2', `${(at[1]?.at ?? -1) * 100}%`);
        const v = b.hp / b.def.hp;
        if (v < trail.boss) { trail.bossWait += dt; if (trail.bossWait > 0.8) trail.boss = Math.max(v, trail.boss - dt * 0.35); } else { trail.boss = v; trail.bossWait = 0; }
        set(el.bossHp, 'v', v.toFixed(3)); set(el.bossHp, 't', trail.boss.toFixed(3)); set(el.bossPost, 'v', (b.state === 'broken' ? 1 : b.posture / b.def.posture).toFixed(3)); el.bossPost!.classList.toggle('hot', b.posture > b.def.posture * 0.75 || b.state === 'broken');
      } else trail.boss = 1;
      // Barras sobre os inimigos
      for (const [id, t] of marked) if (t <= 0) marked.delete(id); else marked.set(id, t - dt);
      const list = w.enemies.filter((e: Enemy) => e.hp > 0 && !e.def.boss && e.def.id !== 'boneco' && (marked.has(e.id) || p.lock === e.id) && dist2d(e.pos, p.pos) < 18);
      marks.forEach((m, i) => {
        const e = list[i], at = e && game.view.project(e.pos, e.height + 0.1);
        show(m, !!at);
        if (!e || !at) return;
        m.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px)`;
        set(m, 'v', (e.hp / e.def.hp).toFixed(3)); set(m, 'p', (e.state === 'broken' ? 1 : e.posture / e.def.posture).toFixed(3));
        text(m.lastElementChild as HTMLElement, e.def.elite ? e.def.name : '');
        const cold = e.status.gelo, poison = e.status.veneno, fill = (x: typeof cold) => (x ? (x.activeMs > 0 ? 1 : x.value / x.limit) : 0);
        set(m, 'g', fill(cold).toFixed(2)); set(m, 'tox', fill(poison).toFixed(2)); set(m, 'nc', fill(poison) > fill(cold) ? '#a8ff5a' : '#9fe0ff');
        const corte = e.status.corte, fogo = e.status.queimadura;
        set(m, 'c', corte ? (corte.activeMs > 0 ? 1 : corte.value / corte.limit).toFixed(2) : '0'); set(m, 'q', fogo ? (fogo.activeMs > 0 ? 1 : fogo.value / fogo.limit).toFixed(2) : '0');
      });
      live.forEach((l, i) => {
        if (l.t > 0.9) { show(nums[i], false); return; }
        l.t += dt;
        const at = game.view.project({ x: l.x, y: l.y + l.t * 0.9, z: l.z });
        show(nums[i], !!at);
        if (at) { nums[i]!.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px) scale(${(1 + Math.max(0, 0.12 - l.t) * 5).toFixed(2)})`; nums[i]!.style.opacity = String(Math.min(1, (0.9 - l.t) * 3)); }
      });
      const near = p.hp > 0 && !game.view.cinematic ? w.nearest : null;
      show(el.prompt, !!near && device.value !== 'touch');
      if (near) text(el.promptText, near.label);
    };
    return () => { game.onFrame = () => {}; game.onHit = () => {}; };
  }, []);
  if (!w || !s) return null;
  const cls = s.hero.classId ? CLASSES[s.hero.classId] : null;
  return (
    <div class={`hud on-${device.value}`} ref={root} style={{ '--class': cls?.color ?? '#bcd6ff' }} inert={quiet} data-quiet={quiet || !cls || undefined}>
      <div class="low" />
      <div class="vitals">
        <div class="medal"><canvas width={128} height={128} /><b>{s.hero.level}</b></div>
        <div class="bars"><div class="bar hp"><i /><b /></div><div class="bar st" /><div class="bar en"><b /></div></div>
        <div class="buffs" />
      </div>
      <div class="threads"><i /><svg viewBox="0 0 24 24" width="18" aria-hidden="true"><path d="M4 7c8-6 14 1 9 5s-8-4-1-5 11 8 3 12" fill="none" stroke="#F7E3A1" stroke-width="2" stroke-linecap="round" /></svg><b /></div>
      <div class="deck"><div class="quick">
        <div class="slot flask"><Icon id="flask" /><b /><kbd>{glyph('flask')}</kbd></div>
        <div class="slot knife"><Icon id="item" /><b /><kbd>{glyph('item')}</kbd></div>
      </div>
      {device.value !== 'touch' && <div class="skills">{device.value === 'pad' && <kbd class="with">{padButton(6)} +</kbd>}{s.hero.skills.map((id, i) => <div class={`slot skill ${id ? '' : 'none'}`} key={i}>{id && <><Icon id={id} /><b>{SKILLS[id]!.energy}</b><em class="cd" /></>}<kbd data-b={device.value === 'pad' ? padButton(i) : undefined}>{device.value === 'pad' ? padButton(i) : glyph(`skill${i + 1}`)}</kbd></div>)}</div>}</div>
      <div class="boss" hidden><p><b /><small /></p><div class="bar"><i /></div><div class="post" /></div>
      {Array.from({ length: MARKERS }, (_, i) => <div class="mark" hidden key={i}><i /><u /><s /><em /><b class="who" /></div>)}
      {Array.from({ length: NUMBERS }, (_, i) => <div class="dmg" hidden key={i} />)}
      <div class="prompt" hidden><kbd>{glyph('interact')}</kbd><span /></div>
      <Messages />
    </div>
  );
}
function Messages() {
  const b = banner.value, l = subtitle.value;
  return (
    <>
      <div class="toasts" aria-live="polite">{toasts.value.map((t) => <div class="toast" key={t.id} style={{ '--c': t.color ?? '#F3EBDD' }}><b>{t.title}</b>{t.text && <span>{t.text}</span>}</div>)}</div>
      {hint.value && <div class="hint" key={hint.value}>{hint.value}</div>}
      {l && <div class="subtitle" key={l.text}><b>{l.who}</b>{l.text}</div>}
      {b && <div class={`banner ${b.tone}`} key={b.title}><b>{b.title}</b>{b.sub && <span>{b.sub}</span>}</div>}
      {caption.value && <div class="caption">{caption.value}</div>}
    </>
  );
}
