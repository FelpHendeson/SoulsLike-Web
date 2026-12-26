import { useEffect, useRef } from 'preact/hooks';
import { game } from '../game/game';
import type { Character } from '../render/character';
import { Portrait } from '../render/portrait';
import { Button } from './widgets';

/** O boneco que gira. `make` roda de novo quando `on` muda. */
export function Mannequin({ make, on }: { make: () => Character; on: string }) {
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<Portrait | null>(null), drag = useRef<{ id: number; x: number } | null>(null);
  useEffect(() => {
    const p = stage.current = new Portrait(game.view.renderer, canvas.current!);
    game.covered = true;
    return () => { p.dispose(); game.covered = false; game.view.resize(); };
  }, []);
  useEffect(() => stage.current!.show(make()), [on]);
  const grab = (e: PointerEvent) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); drag.current = { id: e.pointerId, x: e.clientX }; };
  const spin = (e: PointerEvent) => { const d = drag.current; if (d?.id !== e.pointerId) return; stage.current!.turn((e.clientX - d.x) * 0.012); d.x = e.clientX; };
  const drop = (e: PointerEvent) => { if (drag.current?.id === e.pointerId) drag.current = null; };
  return (
    <div class="pic">
      <canvas ref={canvas} width={480} height={640} role="img" aria-label="Prévia da personagem. Arraste para girar." onPointerDown={grab} onPointerMove={spin} onPointerUp={drop} onPointerCancel={drop} />
      <div class="spin"><Button kind="quiet" class="x" label="Girar para a esquerda" onClick={() => stage.current!.turn(-Math.PI / 4)}>↺</Button><Button kind="quiet" class="x" label="Girar para a direita" onClick={() => stage.current!.turn(Math.PI / 4)}>↻</Button></div>
    </div>
  );
}
