import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-700.css';
import '@fontsource/chakra-petch/latin-600.css';
import '@fontsource/chakra-petch/latin-700.css';
import './ui/style.css';
import './ui/hud.css';
import { render } from 'preact';
import { game } from './game/game';
import { App } from './ui/app';
import { fatal } from './ui/state';

declare const __DEBUG__: boolean;

render(<App />, document.getElementById('ui')!);
game.boot(document.getElementById('game') as HTMLCanvasElement).catch((e: Error) => { console.error(e); fatal.value = 'Não deu para carregar o jogo. Confira a conexão e tente de novo.'; });
if (__DEBUG__) void import('./debug/api').then((m) => m.install());
