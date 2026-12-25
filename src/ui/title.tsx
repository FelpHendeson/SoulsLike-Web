import { useEffect, useRef, useState } from 'preact/hooks';
import { CLASSES } from '../data/classes';
import { game, ROCAS } from '../game/game';
import { eraseSlot, listSlots, persistent, type Slot, type SlotInfo, writeSave } from '../platform/saves';
import { CLOTHS, HAIRS, SKINS } from '../data/look';
import { newSave, parseSave, type Save } from '../sim/save';
import { ask, open, screen, textBox } from './state';
import { Button, time, Window } from './widgets';
import { canFullscreen, toggleFullscreen } from './menus';
import { makeHero } from '../render/character';
import { Portrait } from '../render/portrait';

export const draft: { slot: Slot; save: Save | null } = { slot: 0, save: null };
export function Title() {
  const [slots, setSlots] = useState<SlotInfo[] | null>(null);
  const refresh = () => void listSlots().then(setSlots);
  useEffect(refresh, []);
  // Os espaços chegam depois do primeiro desenho: só então há um botão principal para focar.
  const loaded = !!slots;
  useEffect(() => { if (loaded) document.querySelector<HTMLElement>('.title [data-first]')?.focus({ preventScroll: true }); }, [loaded]);
  const last = slots?.filter((s) => s.save).sort((a, b) => b.save!.updatedAt.localeCompare(a.save!.updatedAt))[0];
  const paste = (slot: Slot) => { textBox.value = { title: 'Colar um save', value: '', load: async (v) => { let data: unknown; try { data = JSON.parse(v); } catch { return 'Esse texto não é um save completo.'; } const s = parseSave(data); if (!s) return 'Esse save não é desta versão do jogo.'; await writeSave(slot, s); refresh(); return null; } }; open('text'); };
  return (
    <main class="title" data-layer>
      <svg class="emblem" viewBox="-60 -60 120 120" aria-hidden="true"><circle r="50" /><circle r="17" />{Array.from({ length: 12 }, (_, i) => <path key={i} d="M0-17V-50" transform={`rotate(${i * 30})`} />)}<path class="wire" d="M50 0C90 30 120-40 200-10" /></svg>
      <h1>Roda das Almas</h1>
      <p class="tag">A Roda não achou seu registro. O Poço achou você.</p>
      <div class="slots">
        {slots?.map((s) => (
          <div class="slotrow" key={s.slot}>
            {s.save ? <Button first={s === last} kind={s === last ? 'main' : undefined} onClick={() => game.start(s.slot, s.save!)}><b>{s.save.hero.name}</b><span>{s.save.hero.classId ? `${CLASSES[s.save.hero.classId].name}, nível ${s.save.hero.level}` : 'Sem classe'} · {s.save.world.checkpoint ? ROCAS[s.save.world.checkpoint]!.label.split(',')[0] : 'Início do Poço'} · {time(s.save.playtimeMs)}</span></Button>
              : s.broken ? <Button onClick={() => { if (s.backup) void writeSave(s.slot, s.backup).then(refresh); }} disabled={!s.backup}><b>Save danificado</b><span>{s.backup ? 'Recuperar a cópia de segurança' : 'Sem cópia de segurança'}</span></Button>
              : <Button first={!last && s.slot === 0} kind={!last && s.slot === 0 ? 'main' : undefined} onClick={() => { draft.slot = s.slot; screen.value = 'create'; }}><b>Nova história</b><span>Espaço {s.slot + 1}</span></Button>}
            {s.save || s.broken ? <Button kind="quiet" class="x" label={`Apagar espaço ${s.slot + 1}`} onClick={() => ask(`Apagar ${s.save ? `a história de ${s.save.hero.name}` : 'este espaço'}? Não dá para desfazer.`, 'Apagar', () => void eraseSlot(s.slot).then(refresh))}>Apagar</Button>
              : <Button kind="quiet" class="x" onClick={() => paste(s.slot)}>Colar save</Button>}
          </div>
        ))}
      </div>
      {!persistent && <p class="err">Este navegador não deixa guardar o progresso aqui. Copie o save na pausa antes de fechar.</p>}
      <nav><Button kind="quiet" onClick={() => open('options')}>Opções</Button>{canFullscreen() && <Button kind="quiet" onClick={toggleFullscreen}>Tela cheia</Button>}<Button kind="quiet" onClick={() => { screen.value = 'studio'; }}>Estúdio de arte</Button><Button kind="quiet" onClick={() => open('credits')}>Créditos</Button></nav>
      <p class="small">Sorteios só com itens achados no jogo. Nada aqui custa dinheiro.</p>
    </main>
  );
}

const PRESETS = ['Sem nome', 'Ciano', 'Bruma', 'Noa', 'Raio', 'Lume'];
export function Create() {
  const [name, setName] = useState(''), [look, setLook] = useState({ skin: 2, hair: 0, cloth: 0 });
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<Portrait | null>(null), drag = useRef<{ id: number; x: number } | null>(null);
  useEffect(() => {
    const p = stage.current = new Portrait(game.view.renderer, canvas.current!);
    return () => { p.dispose(); game.view.resize(); };
  }, []);
  useEffect(() => stage.current!.show(makeHero(null, null, look)), [look]);
  const grab = (e: PointerEvent) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); drag.current = { id: e.pointerId, x: e.clientX }; };
  const spin = (e: PointerEvent) => { const d = drag.current; if (d?.id !== e.pointerId) return; stage.current!.turn((e.clientX - d.x) * 0.012); d.x = e.clientX; };
  const drop = (e: PointerEvent) => { if (drag.current?.id === e.pointerId) drag.current = null; };
  const go = () => {
    const seed = crypto.getRandomValues(new Int32Array(1))[0]!;
    draft.save = newSave(crypto.randomUUID?.() ?? String(Date.now() + Math.random()), name.trim() || PRESETS[0]!, look, seed);
    screen.value = 'prologue';
  };
  const Row = ({ k, label, colors }: { k: keyof typeof look; label: string; colors: string[] }) => <fieldset><legend>{label}</legend>{colors.map((c, i) => <button type="button" key={c} class="swatch" aria-label={`${label} ${i + 1}`} aria-pressed={look[k] === i} style={{ background: c }} onClick={() => setLook({ ...look, [k]: i })} />)}</fieldset>;
  return (
    <main class="create" data-layer>
      <div class="pic">
        <canvas ref={canvas} width={480} height={640} role="img" aria-label="Prévia da personagem. Arraste para girar." onPointerDown={grab} onPointerMove={spin} onPointerUp={drop} onPointerCancel={drop} />
        <div class="spin"><Button kind="quiet" class="x" label="Girar para a esquerda" onClick={() => stage.current!.turn(-Math.PI / 4)}>↺</Button><Button kind="quiet" class="x" label="Girar para a direita" onClick={() => stage.current!.turn(Math.PI / 4)}>↻</Button></div>
      </div>
      <Window title="Quem vai cair" onClose={() => { screen.value = 'title'; }}>
        <label class="name"><span>Nome</span><input type="text" maxLength={16} value={name} placeholder={PRESETS[0]} autocomplete="off" enterkeyhint="done" onInput={(e) => setName(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></label>
        <div class="chips">{PRESETS.slice(1).map((n) => <button type="button" key={n} onClick={() => setName(n)}>{n}</button>)}</div>
        <Row k="skin" label="Pele" colors={SKINS} /><Row k="hair" label="Cabelo" colors={HAIRS} /><Row k="cloth" label="Roupa" colors={CLOTHS} />
        <Button kind="main" first onClick={go}>Começar</Button>
      </Window>
    </main>
  );
}
