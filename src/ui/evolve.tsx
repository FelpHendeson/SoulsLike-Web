import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { audio } from '../audio/audio';
import { CLASSES } from '../data/classes';
import { pathOf, PATHS, REDO_COST } from '../data/evolution';
import { KEYS } from '../data/items';
import { SKILLS } from '../data/skills';
import type { PathDef } from '../data/types';
import { WEAPONS } from '../data/weapons';
import { dress, type Worn } from '../data/wardrobe';
import { game } from '../game/game';
import { canRedo, evolve, nextStep, redo } from '../sim/evolve';
import { FORGE_MAX, forge, forgeStep, moveCost, movePlus, scrapOf } from '../sim/forge';
import { computeStats, stageOf } from '../sim/rules';
import { arrived, isLoaded, loadLate } from '../render/assets';
import { makeHero, wornBy } from '../render/character';
import { focusLayer } from './focus';
import { Icon } from './icons';
import { Mannequin } from './mannequin';
import { ask, close, open, rev, toast } from './state';
import { Button, num, Window } from './widgets';

/** A roupa de antes, guardada para a cena de mudança. */
const before = signal<{ worn: Worn; name: string } | null>(null);

function Path({ p, stage, color, action }: { p: PathDef; stage: 2 | 3; color: string; action?: preact.ComponentChildren }) {
  const now = stage === 2 ? p.second : p.third, k = SKILLS[now.skill]!;
  return (
    <article class="path" style={{ '--c': color }}>
      <strong>{now.name}</strong>
      <p class="said">{now.text}</p>
      <p><Icon id={now.skill} /><span><b>{k.name}</b> {k.text}</span></p>
      <p><Icon id="passive" /><span><b>{now.passive.name}</b> {now.passive.text}</span></p>
      {action}
    </article>
  );
}
/** Aba da Roca: o que falta, os caminhos e a escolha. */
export function Evolution() {
  void rev.value;
  const s = game.save!, id = s.hero.classId!, c = CLASSES[id], { stage, branch } = stageOf(s), step = nextStep(s), only = PATHS[id].length === 1;
  // A roupa do próximo estágio começa a baixar já nesta aba, para estar pronta na hora da cena.
  useEffect(() => { if (step?.ready || canRedo(s)) for (const p of PATHS[id]) void loadLate(dress({ ...wornBy(s), stage: step?.ready ? step.stage : stage, branch: p.id }).model); }, []);
  const start = (act: () => boolean) => {
    const was = { worn: wornBy(s), name: nameNow() };
    if (!act()) { audio.click('no'); return; }
    before.value = was;
    game.changed();
    open('evolve');
  };
  const nameNow = () => { const p = stage > 1 ? pathOf(id, branch) : null; return stage === 1 ? c.name : stage === 2 ? p!.second.name : p!.third.name; };
  const choose = (p: PathDef) => ask(`${stage === 1 ? (only ? 'Seguir como' : 'Escolher o caminho') : 'Tornar-se'} ${stage === 1 ? p.second.name : p.third.name}?${stage === 1 && !only ? ` Na Roca do Patamar dá para trocar depois, por ${num(REDO_COST)} Fios.` : ''}`, 'Mudar', () => start(() => evolve(s, p.id)));
  const list = stage === 1 ? PATHS[id] : [pathOf(id, branch)];
  return (
    <div class="evo">
      <p class="lead">Você é <b style={{ color: c.color }}>{nameNow()}</b>, estágio {'I'.repeat(stage)} de III.</p>
      {step ? <ul class="needs">
        <li data-ok={step.hasLevel || undefined}><i aria-hidden="true">{step.hasLevel ? '✓' : '○'}</i>Nível {step.level}<span>{step.hasLevel ? 'Pronto' : `Você está no ${s.hero.level}`}</span></li>
        <li data-ok={step.hasKey || undefined}><i aria-hidden="true">{step.hasKey ? '✓' : '○'}</i>{KEYS[step.key]!.name}<span>{step.hasKey ? 'Com você' : step.key === 'fuso_rachado' ? 'Está com o Porta-Osso, no Ossuário' : 'Está na Fundição, na próxima versão'}</span></li>
      </ul> : <p>Sua classe já chegou ao último estágio.</p>}
      {step && <div class="paths">{list.map((p, i) => <Path key={p.id} p={p} stage={step.stage} color={c.color} action={<Button first={i === 0} kind={step.ready ? 'main' : undefined} disabled={!step.ready} onClick={() => choose(p)}>{step.ready ? (list.length > 1 ? 'Seguir este caminho' : 'Mudar de estágio') : 'Ainda não'}</Button>} />)}</div>}
      {canRedo(s) && (() => {
        const other = PATHS[id].find((p) => p.id !== branch)!, here = s.world.checkpoint === 'patamar:H1';
        return <div class="redo"><h3>Trocar de caminho</h3><p class="small">Troca {nameNow()} por {other.second.name}. Custa {num(REDO_COST)} Fios{here ? '' : ', e só na Roca do Patamar'}.</p><Button disabled={!here || s.hero.threads < REDO_COST} onClick={() => ask(`Trocar para ${other.second.name} por ${num(REDO_COST)} Fios?`, 'Trocar', () => start(() => redo(s)))}>{`Virar ${other.second.name}`}</Button></div>;
      })()}
    </div>
  );
}

/** A cena de mudança em três quadros: quem você era, o clarão e quem ficou. */
export function EvolveScene() {
  const s = game.save!, id = s.hero.classId!, c = CLASSES[id], { stage, branch } = stageOf(s), p = pathOf(id, branch), now = stage === 2 ? p.second : p.third, k = SKILLS[now.skill]!;
  const [at, setAt] = useState(0), was = before.value;
  useEffect(() => {
    if (at === 0) { audio.tick(0.5); const t = setTimeout(() => setAt(1), 2600); return () => clearTimeout(t); }
    if (at === 1) {
      // O clarão espera a roupa nova chegar, até o limite de oito segundos.
      audio.reveal(3); game.input.rumble(0.9, 400);
      const model = dress(wornBy(s)).model, t0 = performance.now(); void loadLate(model);
      const t = setInterval(() => { const ms = performance.now() - t0; if (ms > 1500 && (isLoaded(model) || ms > 8000)) setAt(2); }, 100);
      return () => clearInterval(t);
    }
    // O botão de pular saiu: o foco passa para o novo, senão o controle precisaria apertar duas vezes.
    audio.full(); requestAnimationFrame(focusLayer); return undefined;
  }, [at]);
  const done = () => { close('evolve'); before.value = null; game.changed(true); if (!s.hero.skills.includes(now.skill)) toast(`Nova técnica: ${k.name}`, { text: 'Para dar um botão a ela, abra Personagem e depois Técnicas.', color: c.color, ms: 6000 }); };
  const worn = at === 0 && was ? was.worn : wornBy(s), family = WEAPONS[s.equipped.weapon]?.family ?? null;
  return (
    <div class="layer solid evolve" data-layer data-at={at} style={{ '--c': c.color }} onClick={() => at < 2 && setAt(at + 1)}>
      <div class="frames">
        <Mannequin make={() => makeHero(worn, family, s.hero.look)} on={`${at > 0}|${arrived.value}`} />
        <div class="words" aria-live="polite">
          {at === 0 && <><small>{was?.name}</small><p>A Roca para de girar. Depois gira ao contrário.</p></>}
          {at === 1 && <p class="big">{now.text}</p>}
          {at === 2 && <>
            <small>Estágio {'I'.repeat(stage)}</small><h1>{now.name}</h1>
            <p><Icon id={now.skill} /><span><b>{k.name}</b> {k.text}</span></p>
            <p><Icon id="passive" /><span><b>{now.passive.name}</b> {now.passive.text}</span></p>
            <Button kind="main" first back onClick={done}>Levantar</Button>
          </>}
          {at < 2 && <Button kind="quiet" first onClick={() => setAt(2)}>Pular</Button>}
        </div>
      </div>
    </div>
  );
}

/** A bigorna do Bento: Fios e Limalha viram ataque. */
export function Forge() {
  void rev.value;
  const s = game.save!, attack = (id: string, plus: number) => computeStats({ ...s, equipped: { ...s.equipped, weapon: id }, items: { ...s.items, weapons: s.items.weapons.map((w) => (w.id === id ? { ...w, plus } : w)) } }).attack;
  const hit = (id: string) => { if (!forge(s, id)) { audio.click('no'); return; } audio.snap(); game.input.rumble(0.7, 140); game.changed(id === s.equipped.weapon); toast(`${WEAPONS[id]!.name} +${s.items.weapons.find((w) => w.id === id)!.plus}`, { text: 'Bento quase sorriu.', color: '#E0A15A' }); };
  // A melhoria que dá para passar adiante é a da arma em uso.
  const donor = s.items.weapons.find((w) => w.id === s.equipped.weapon && w.plus > 0);
  const move = (from: string, to: string) => ask(`Passar a melhoria de ${WEAPONS[from]!.name} para ${WEAPONS[to]!.name}? As duas armas trocam de nível.`, 'Passar', () => { if (!movePlus(s, from, to)) { audio.click('no'); return; } audio.snap(); s.equipped.weapon = to; game.changed(true); toast(`${WEAPONS[to]!.name} +${s.items.weapons.find((w) => w.id === to)!.plus}`, { text: 'Já está na sua mão.', color: '#E0A15A' }); });
  return (
    <div class="layer" data-layer data-screen="forge">
      <Window wide title="Bigorna do Bento" onClose={() => close('forge')} aside={<span class="count">{num(s.hero.threads)} Fios, {scrapOf(s)} Limalha{scrapOf(s) === 1 ? '' : 's'}</span>}>
        <p class="small">Cada melhoria aumenta o ataque da arma em 8%, até +{FORGE_MAX}. Limalha Fosca fica espalhada pelo Poço e pelo Ossuário.</p>
        <div class="list">{s.items.weapons.map((w, i) => {
          const d = WEAPONS[w.id]!, step = forgeStep(s, w.id), now = attack(w.id, w.plus);
          return (
            <div class="item forge" key={w.id}>
              <b>{d.name}{w.plus ? ` +${w.plus}` : ''}</b><i>Ataque {num(now)}{step && <span class="up"> {num(attack(w.id, step.to))}</span>}{s.equipped.weapon === w.id ? ' · em uso' : ''}</i>
              {donor && s.equipped.weapon !== w.id && moveCost(s, donor.id, w.id) !== null && <Button kind="quiet" disabled={s.hero.threads < moveCost(s, donor.id, w.id)!} onClick={() => move(donor.id, w.id)}>{`Receber o +${donor.plus} de ${WEAPONS[donor.id]!.name}: ${num(moveCost(s, donor.id, w.id)!)} Fios`}</Button>}
              {step ? <Button first={i === 0} kind={step.ready ? 'main' : undefined} disabled={!step.ready} onClick={() => hit(w.id)}>{step.ready ? `Forjar +${step.to}: ${num(step.threads)} Fios e ${step.scrap} Limalhas` : !step.hasScrap ? `Faltam Limalhas (${scrapOf(s)} de ${step.scrap})` : `Faltam Fios (${num(step.threads)})`}</Button> : <em>No limite</em>}
            </div>
          );
        })}</div>
        <Button kind="quiet" onClick={() => { close('forge'); game.chat('bento'); }}>Conversar com o Bento</Button>
      </Window>
    </div>
  );
}

/** O Elevador Velho: escolhe onde parar. */
export function Lift() {
  const s = game.save!, places: [string, string, string][] = [['ossuario:O1', 'Ossuário das Fichas', s.world.bossesDown.includes('catraca') ? 'Para cima. Sóror Catraca já não conta mais.' : 'Para cima. É lá que está a próxima peça do elevador.'], ['poco:P12', 'Poço dos Descartados', 'Para baixo, até a sala onde Cravo guardava a porta.']];
  return (
    <div class="layer" data-layer>
      <Window title="Elevador Velho" onClose={() => close('lift')}>
        <div class="list">{places.map(([to, name, text], i) => <button type="button" key={to} class="item" data-first={i === 0 || undefined} onClick={() => { audio.click('ok'); game.travel(to); }}><b>{name}</b><span>{text}</span></button>)}</div>
      </Window>
    </div>
  );
}
