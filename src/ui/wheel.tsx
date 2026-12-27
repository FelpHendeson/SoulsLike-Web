import { useEffect, useRef, useState } from 'preact/hooks';
import { audio } from '../audio/audio';
import { CLASSES } from '../data/classes';
import { SKILLS } from '../data/skills';
import type { Rank } from '../data/types';
import { WEAPONS } from '../data/weapons';
import { CLASS_ODDS, DUPLICATE_THREADS, GIFTS, PITY, RANK_COLORS, RANK_NAMES, RANK_ODDS, RANKS } from '../data/wheel';
import { game } from '../game/game';
import { settings } from '../platform/settings';
import { chooseCard, firstHand, rerollHand, spinGift, type SpinResult } from '../sim/wheel';
import { Icon } from './icons';
import { close, rev, touched } from './state';
import { Button, Window } from './widgets';

const pct = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;

/** Primeiro sorteio: três cartas de classe com um Dom cada, e uma única troca. */
export function Draw() {
  const save = game.save!;
  const [odds, setOdds] = useState(false);
  const [picked, setPicked] = useState(-1);
  const had = useRef(!!save.wheel.hand);
  void rev.value;
  const hand = firstHand(save);
  useEffect(() => { if (!had.current) void game.persist(); }, []);
  const choose = (i: number) => {
    setPicked(i); audio.reveal(CLASSES[hand[i]!.classId].rank === 'único' ? 3 : 1);
    setTimeout(() => { chooseCard(save, i); game.classChosen(); }, settings.value.reduceMotion ? 200 : 900);
  };
  return (
    <div class="layer solid" data-layer inert={picked >= 0}>
      <div class={`draw ${picked >= 0 ? 'picked' : ''}`}>
        <header><h1>Escolha uma carta</h1><p>Cada carta traz uma classe, que é o seu jeito de lutar, e um Dom, que é um poder extra. Os Dons podem ser trocados depois. A classe fica com você nesta história.</p></header>
        <div class="cards" key={save.wheel.rerolled ? 'b' : 'a'}>
          {hand.map((c, i) => {
            const k = CLASSES[c.classId], g = GIFTS[c.gift]!;
            return (
              <button type="button" class={`card ${picked === i ? 'chosen' : ''}`} key={c.classId} data-first={i === 0 || undefined} style={{ '--c': k.color, '--r': RANK_COLORS[g.rank], '--i': i }} onClick={() => choose(i)}>
                <span class="rank">{k.rank === 'único' ? 'Classe única' : 'Classe'} · {k.energy === 'aura' ? 'Aura' : 'Mana'}</span>
                <strong>{k.name}</strong><em>{k.tagline}. {WEAPONS[k.weapon]!.name}.</em>
                <span class="skillrow">{k.skills.map((s) => <span key={s}><Icon id={s} />{SKILLS[s]!.name}</span>)}</span>
                <span class="pass"><b>{k.passive.name}</b> {k.passive.text}</span>
                <span class="gift"><b>Dom: {g.name}</b> <i>({RANK_NAMES[g.rank].toLowerCase()})</i> {g.text}</span>
              </button>
            );
          })}
        </div>
        <footer>
          <Button onClick={() => { rerollHand(save); void game.persist(); touched(); }} disabled={save.wheel.rerolled}>{save.wheel.rerolled ? 'Troca já usada' : 'Trocar as três cartas (1 vez, grátis)'}</Button>
          <Button kind="quiet" onClick={() => setOdds(!odds)}>{odds ? 'Esconder chances' : 'Ver chances'}</Button>
        </footer>
        {odds && <p class="odds">Primeira carta: {Object.entries(CLASS_ODDS).map(([id, v]) => `${CLASSES[id as keyof typeof CLASSES].name} ${pct(v)}`).join(', ')}. As cartas seguintes refazem a proporção sem repetir classe. Dom: {RANKS.map((r) => `${RANK_NAMES[r]} ${pct(RANK_ODDS[r])}`).join(', ')}.</p>}
      </div>
    </div>
  );
}

const SECTORS: Rank[] = ['C', 'B', 'C', 'A', 'C', 'B', 'S', 'C', 'B', 'C', 'A', 'C', 'B', 'SSS', 'C'];
const arc = (i: number) => {
  const p = (r: number, a: number) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`, a0 = (i / 15) * 6.2832, a1 = ((i + 1) / 15) * 6.2832;
  return `M${p(96, a0)}A96 96 0 0 1 ${p(96, a1)}L${p(36, a1)}A36 36 0 0 0 ${p(36, a0)}Z`;
};
export function Wheel() {
  const save = game.save!;
  void rev.value;
  const [results, setResults] = useState<SpinResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [odds, setOdds] = useState(false);
  const wheel = useRef<SVGGElement>(null), angle = useRef(0), frame = useRef(0), end = useRef<(() => void) | null>(null);
  const seen = useRef(!!save.world.flags.spun);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const spin = (n: number) => {
    const got: SpinResult[] = [];
    for (let i = 0; i < n; i++) { const r = spinGift(save); if (r) got.push(r); }
    if (!got.length) return;
    save.world.flags.spun = true;
    // Grava antes de animar: recarregar a página não refaz o giro.
    void game.persist();
    setResults([]); setBusy(true);
    const best = got.reduce((a, b) => (RANKS.indexOf(b.rank) > RANKS.indexOf(a.rank) ? b : a)).rank;
    const spots = SECTORS.map((r, i) => (r === best ? i : -1)).filter((i) => i >= 0), sector = spots[Math.floor(Math.random() * spots.length)]!;
    const target = -((sector + 0.25 + Math.random() * 0.5) / 15) * 360, from = angle.current;
    const turns = settings.value.reduceMotion ? 0 : 4 + RANKS.indexOf(best) * 0.5;
    const to = from - 360 * Math.ceil(turns) + (((target - from) % 360) - 360) % 360, ms = settings.value.reduceMotion ? 200 : 1600 + RANKS.indexOf(best) * 300;
    const t0 = performance.now();
    let lastTick = Math.floor((from / 360) * 15);
    const finish = () => {
      cancelAnimationFrame(frame.current); end.current = null; seen.current = true;
      angle.current = to; wheel.current?.setAttribute('transform', `rotate(${to})`);
      audio.reveal(RANKS.indexOf(best)); setResults(got); setBusy(false);
      game.changed(); game.input.rumble(0.8, 160);
    };
    end.current = finish;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms), a = from + (to - from) * (1 - (1 - k) ** 3.2);
      wheel.current?.setAttribute('transform', `rotate(${a})`);
      const tk = Math.floor((a / 360) * 15);
      if (tk !== lastTick) { lastTick = tk; audio.tick(k); }
      if (k < 1) frame.current = requestAnimationFrame(step); else finish();
    };
    frame.current = requestAnimationFrame(step);
  };
  const top = results.length ? results.reduce((a, b) => (RANKS.indexOf(b.rank) > RANKS.indexOf(a.rank) ? b : a)).rank : null;
  return (
    <div class="layer solid" data-layer onClick={() => { if (busy && seen.current) end.current?.(); }}>
      <div class={`wheel ${top === 'SSS' ? 'sss' : ''}`} style={{ '--r': top ? RANK_COLORS[top] : 'transparent' }}>
        <svg viewBox="-110 -118 220 228" role="img" aria-label="Roda das Almas">
          <circle r="104" fill="none" stroke="#5a4034" stroke-width="9" /><g ref={wheel}>{SECTORS.map((r, i) => <path key={i} d={arc(i)} fill={RANK_COLORS[r]} stroke="#17131F" stroke-width="2.5" />)}<circle r="35" fill="#7b5a44" stroke="#17131F" stroke-width="3" /><path d="M-22 0H22M0-22V22" stroke="#17131F" stroke-width="4" /></g>
          <circle r="11" fill="#F7E3A1" stroke="#17131F" stroke-width="3" /><path d="M-10-117H10L0-88Z" fill="#F3EBDD" stroke="#17131F" stroke-width="3" />
        </svg>
        <Window title="Roda da Nona Zita" onClose={() => close('wheel')} aside={<span class="count">{save.tickets} {save.tickets === 1 ? 'Ficha' : 'Fichas'}</span>}>
          {results.length === 0 && <p class="lead">{busy ? 'A Roda gira…' : save.tickets ? 'Cada Ficha do Destino vale um giro, e cada giro dá um Dom. Se o Dom vier repetido, ele fica mais forte.' : 'Você não tem Fichas do Destino. Elas ficam em baús e com os chefes.'}</p>}
          {results.length > 0 && <ul class="results">{results.map((r, i) => <li key={i} style={{ '--r': RANK_COLORS[r.rank], '--i': i }}><i>{RANK_NAMES[r.rank]}</i><b>{GIFTS[r.gift]!.name}{r.duplicate && r.level > 0 ? ` +${r.level}` : ''}</b><span>{r.threads ? `Já está no máximo: virou ${r.threads} Fios.` : r.duplicate ? 'Repetido: ficou mais forte.' : GIFTS[r.gift]!.text}</span></li>)}</ul>}
          <div class="row"><Button kind="main" first disabled={busy || save.tickets < 1} onClick={() => spin(1)}>Girar</Button><Button disabled={busy || save.tickets < 3} onClick={() => spin(3)}>Girar 3</Button><Button kind="quiet" onClick={() => setOdds(!odds)}>Chances</Button></div>
          <p class="small">Garantia: um Dom Épico ou melhor em até {PITY.a - save.wheel.sinceA} giros, e um Lendário ou melhor em até {PITY.s - save.wheel.sinceS}.</p>
          {odds && <p class="small">{RANKS.map((r) => `${RANK_NAMES[r]} ${pct(RANK_ODDS[r])}`).join(' · ')}. O tamanho das cores na Roda não mostra as chances reais. Um Dom que já está no máximo vira {DUPLICATE_THREADS} Fios. Não há compra com dinheiro.</p>}
          <p class="small">Para usar um Dom, abra Personagem e depois Dons.</p>
        </Window>
      </div>
    </div>
  );
}
