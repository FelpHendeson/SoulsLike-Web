import { useEffect, useRef, useState } from 'preact/hooks';
import { CLOTHS, HAIRS, SKINS } from '../data/look';
import { ENEMIES } from '../data/enemies';
import { WARDROBE } from '../data/wardrobe';
import { game } from '../game/game';
import { settings } from '../platform/settings';
import { setFinish } from '../render/materials';
import { type Cast, type Setup, Studio, type Take, TAKES, troupe } from '../render/studio';
import { screen } from './state';
import { Button, num, Window } from './widgets';

const CASTS: [Cast, string][] = [['heroi', 'Herói'], ['evolucao', 'Evolução'], ['armaduras', 'Armaduras'], ['classes', 'Classes I'], ['segundo', 'Classes II'], ['terceiro', 'Classes III'], ['cravo', 'Cravo'], ['colono', 'Colono'], ['besteiro', 'Besteiro'], ['guarda', 'Guarda'], ['ossario', 'Ossário'], ['lanceiro', 'Lanceiro'], ['acolita', 'Acólita'], ['porta-osso', 'Porta-Osso'], ['catraca', 'Sóror Catraca'], ['moradores', 'Moradores'], ['prologo', 'Prólogo'], ['duelo', 'Duelo']];
const START: Setup = { cast: 'heroi', wear: 0, take: 'parado', compare: false, soft: false, masked: true, camera: 'estudio', light: false, look: { skin: 2, hair: 0, cloth: 0 } };

/** Tela de avaliação dos modelos: visual novo e antigo lado a lado. */
export function StudioView() {
  const [s, set] = useState<Setup>({ ...START, soft: settings.value.visual === 'suave' }), [zoom, setZoom] = useState(1), [slow, setSlow] = useState(false), [info, setInfo] = useState('');
  const studio = useRef<Studio | null>(null), drag = useRef<{ id: number; x: number } | null>(null);
  useEffect(() => {
    const v = studio.current = new Studio(game.view.renderer, s);
    if (__DEBUG__) (window as unknown as { __studio: Studio }).__studio = v;
    const timer = setInterval(() => setInfo(`${num(v.calls)} chamadas de desenho, ${num(v.tris)} triângulos`), 700);
    return () => { clearInterval(timer); v.dispose(); setFinish(settings.value.visual === 'suave'); game.view.renderer.clear(); game.view.resize(); };
  }, []);
  useEffect(() => { studio.current!.setup = s; }, [s]);
  useEffect(() => { studio.current!.zoom = zoom; studio.current!.slow = slow ? 0.25 : 1; }, [zoom, slow]);
  const grab = (e: PointerEvent) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); drag.current = { id: e.pointerId, x: e.clientX }; };
  const spin = (e: PointerEvent) => { const d = drag.current; if (d?.id !== e.pointerId) return; studio.current!.turn((e.clientX - d.x) * 0.01); d.x = e.clientX; };
  const drop = () => { drag.current = null; };
  const takes = s.cast === 'duelo' ? [] : TAKES[troupe(s.cast)];
  const comparable = !['evolucao', 'armaduras', 'classes', 'segundo', 'terceiro', 'duelo'].includes(s.cast);
  function Seg<T extends string | number>(p: { label: string; items: readonly (readonly [T, string])[]; value: T; pick: (v: T) => void }) { return <div class="pick"><h3>{p.label}</h3><div class="chips">{p.items.map(([v, n]) => <button type="button" key={v} aria-pressed={v === p.value} onClick={() => p.pick(v)}>{n}</button>)}</div></div>; }
  const Colors = ({ k, label, colors }: { k: keyof Setup['look']; label: string; colors: string[] }) => <fieldset><legend>{label}</legend>{colors.map((c, i) => <button type="button" key={c} class="swatch" aria-label={`${label} ${i + 1}`} aria-pressed={s.look[k] === i} style={{ background: c }} onClick={() => set({ ...s, look: { ...s.look, [k]: i } })} />)}</fieldset>;
  return (
    <main class="studio" data-layer>
      <div class="stage" role="img" aria-label="Modelos do jogo. Arraste para girar." onPointerDown={grab} onPointerMove={spin} onPointerUp={drop} onPointerCancel={drop}>
        {s.compare && comparable && <p class="tags"><b>Novo</b><b>Antigo</b></p>}
      </div>
      <Window title="Estúdio de arte" onClose={() => { screen.value = 'title'; }}>
        <Seg label="Quem" items={CASTS} value={s.cast} pick={(cast) => { const list = TAKES[troupe(cast)]; set({ ...s, cast, take: list.some(([t]) => t === s.take) ? s.take : 'parado', camera: cast === 'duelo' ? 'jogo' : s.camera }); }} />
        {(s.cast === 'heroi' || s.cast === 'duelo') && <Seg label="Roupa e evolução" items={WARDROBE.map((w, i) => [i, w.name] as const)} value={s.wear} pick={(wear) => set({ ...s, wear })} />}
        {takes.length > 0 && <Seg<Take> label="Movimento" items={takes} value={s.take} pick={(take) => set({ ...s, take, masked: take === 'provoca' ? false : s.masked })} />}
        <Seg label="Acabamento do modelo novo" items={[[0, 'A: manhwa'], [1, 'B: suave']]} value={s.soft ? 1 : 0} pick={(v) => set({ ...s, soft: !!v })} />
        <Seg label="Câmera" items={[['estudio', 'De perto'], ['jogo', 'Do jogo']]} value={s.camera} pick={(camera) => set({ ...s, camera })} />
        <div class="pick"><div class="chips">
          {comparable && <button type="button" aria-pressed={s.compare} onClick={() => set({ ...s, compare: !s.compare })}>Lado a lado</button>}
          {(s.cast === 'cravo' || s.cast === 'duelo') && <button type="button" aria-pressed={!s.masked} onClick={() => set({ ...s, masked: !s.masked })}>Sem máscara</button>}
          <button type="button" aria-pressed={slow} onClick={() => setSlow(!slow)}>Câmera lenta</button>
          {s.camera === 'estudio' && <button type="button" aria-pressed={zoom > 1} onClick={() => setZoom(zoom > 1 ? 1 : 2.6)}>Rosto</button>}
          <button type="button" aria-pressed={s.light} onClick={() => set({ ...s, light: !s.light })}>Malha leve</button>
          <button type="button" onClick={() => studio.current!.turn(Math.PI)}>Virar</button>
        </div></div>
        {!['cravo', 'moradores', 'prologo'].includes(s.cast) && !(s.cast in ENEMIES) && <><Colors k="skin" label="Pele" colors={SKINS} /><Colors k="hair" label="Cabelo" colors={HAIRS} /><Colors k="cloth" label="Roupa" colors={CLOTHS} /></>}
        <p class="small">{info}</p>
        <Button kind="quiet" back onClick={() => { screen.value = 'title'; }}>Voltar</Button>
      </Window>
    </main>
  );
}
declare const __DEBUG__: boolean;
