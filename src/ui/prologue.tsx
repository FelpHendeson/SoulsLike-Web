import { useEffect, useRef, useState } from 'preact/hooks';
import { audio } from '../audio/audio';
import { game } from '../game/game';
import { device, padButton } from '../input/input';
import { drawPanel, loadPanel, PANELS } from '../render/panels';
import type { Save } from '../sim/save';

/** Nove painéis desenhados pelo próprio motor. Tocar avança; segurar um segundo pula. */
export function Prologue({ save, done }: { save: Save; done: () => void }) {
  const [at, setAt] = useState(0);
  const [ready, setReady] = useState(0);
  const boxes = useRef<(HTMLDivElement | null)[]>([]), hold = useRef(0), finished = useRef(false), ring = useRef<HTMLButtonElement>(null);
  const finish = () => { if (finished.current) return; finished.current = true; clearTimeout(hold.current); game.view.resize(); done(); };
  // Desenha um painel por quadro, para a tela não travar.
  useEffect(() => {
    if (ready >= PANELS.length || finished.current) return;
    let off = false, t = 0;
    // O quadro espera por quem aparece nele. Sem rede, ou depois de 8 segundos, sai com o que houver.
    void Promise.race([loadPanel(PANELS[ready]!.art), new Promise<void>((r) => setTimeout(r, 8000))]).then(() => { if (!off && !finished.current) t = window.setTimeout(() => {
      const cv = drawPanel(game.view.renderer, PANELS[ready]!.art, save.hero.look);
      boxes.current[ready]?.prepend(cv);
      setReady(ready + 1);
    }, 30); });
    return () => { off = true; clearTimeout(t); };
  }, [ready]);
  useEffect(() => { const s = PANELS[at]?.sound; if (s) audio[s](); }, [at]);
  const next = () => { if (at + 1 >= PANELS.length) finish(); else setAt(at + 1); };
  const down = () => { ring.current?.classList.add('hold'); clearTimeout(hold.current); hold.current = window.setTimeout(finish, 1000); };
  const up = () => { ring.current?.classList.remove('hold'); clearTimeout(hold.current); };
  return (
    <main class="prologue" data-layer onPointerDown={down} onPointerUp={up} onPointerCancel={up} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { if (!e.repeat) down(); } }} onKeyUp={up} onClick={(e) => { if (!(e.target as HTMLElement).closest('.skip')) next(); }}>
      <div class="strip" style={{ '--at': at }}>
        {PANELS.map((p, i) => (
          <div key={i} class={`panel ${i === at ? 'now' : ''} ${i > at ? 'later' : ''}`} ref={(e) => { boxes.current[i] = e; }} aria-hidden={i !== at}>
            {i <= at && p.text.map((t) => <p key={t.text} class={`${t.kind} ${t.top ? 'top' : ''}`}>{t.who && <b>{t.who}</b>}{t.text}</p>)}
          </div>
        ))}
      </div>
      <button type="button" class="skip" ref={ring} data-back onClick={(e) => { e.stopPropagation(); if (device.value === 'pad' || e.detail === 0) finish(); }}>{device.value === 'touch' ? 'Toque para avançar. Segure para pular.' : device.value === 'pad' ? `${padButton(0)} avança. ${padButton(1)} pula.` : 'Clique para avançar. Segure ou Esc para pular.'}</button>
      <button type="button" class="ghost" data-first aria-label="Avançar" onClick={(e) => { e.stopPropagation(); next(); }} />
    </main>
  );
}
