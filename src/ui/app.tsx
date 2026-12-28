import { useEffect } from 'preact/hooks';
import { game } from '../game/game';
import { device } from '../input/input';
import { settings } from '../platform/settings';
import { EvolveScene, Forge, Lift } from './evolve';
import { Hud } from './hud';
import { LabHud, LabPanel } from './lab';
import { CharacterMenu, Confirm, Credits, Dialog, End, Guide, Options, Pause, Roca, TextBox } from './menus';
import { Prologue } from './prologue';
import { confirm, fatal, layers, progress, rev, screen, textBox } from './state';
import { Create, draft, Title } from './title';
import { StudioView } from './studio';
import { Arrange, Touch } from './touch';
import { Button, Window } from './widgets';
import { Draw, Wheel } from './wheel';
import type { Layer } from './state';

function View({ l }: { l: Layer }) {
  switch (l) {
    case 'pause': return <Pause />;
    case 'lab': return <LabPanel />;
    case 'character': return <CharacterMenu />;
    case 'roca': return <Roca />;
    case 'wheel': return <Wheel />;
    case 'options': return <Options />;
    case 'credits': return <Credits />;
    case 'end': return <End />;
    case 'evolve': return <EvolveScene />;
    case 'forge': return <Forge />;
    case 'lift': return <Lift />;
    case 'arrange': return <Arrange />;
    case 'guide': return <Guide />;
    case 'dialog': return <Dialog />;
    case 'draw': return <Draw />;
    case 'confirm': return confirm.value && <Confirm c={confirm.value} />;
    case 'text': return textBox.value && <TextBox b={textBox.value} />;
  }
}
export function App() {
  const s = settings.value, on = screen.value;
  void rev.value;
  useEffect(() => { document.documentElement.style.fontSize = `${s.textScale * 100}%`; document.documentElement.classList.toggle('calm', s.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches); }, [s.textScale, s.reduceMotion]);
  if (fatal.value) return <div class="layer solid" data-layer><Window title="O jogo parou"><p class="lead">{fatal.value}</p><Button kind="main" first onClick={() => location.reload()}>Recarregar</Button></Window></div>;
  return (
    <>
      {on === 'loading' && <main class="loading"><h1>Roda das Almas</h1><div class="load" role="progressbar" aria-valuenow={Math.round(progress.value * 100)} aria-label="Carregando"><i style={{ transform: `scaleX(${progress.value})` }} /></div></main>}
      {on === 'title' && <Title />}
      {on === 'create' && <Create />}
      {on === 'prologue' && draft.save && <Prologue save={draft.save} done={() => { const n = draft.save!; draft.save = null; void game.enter(draft.slot, n).then(() => game.persist()); }} />}
      {on === 'studio' && <StudioView />}
      {on === 'game' && <Hud />}
      {on === 'game' && game.isLab && <LabHud />}
      {on === 'game' && device.value === 'touch' && !layers.value.length && <Touch />}
      {layers.value.map((l) => <View l={l} key={l} />)}
      {on === 'game' && device.value === 'touch' && <div class="rotate"><p>Vire o aparelho para jogar.</p></div>}
    </>
  );
}
