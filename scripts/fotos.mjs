// Fotografa o jogo por dentro, para revisar sem jogar a partida inteira. Usado pelos agentes de .claude.
//   npx vite build --mode e2e --outDir dist-e2e         (uma vez, e de novo quando o código mudar)
//   node scripts/fotos.mjs saida poco                   todas as salas de uma zona, na entrada de cada uma
//   node scripts/fotos.mjs saida lista.json [celular]   fotos escolhidas
// Cada item da lista: { nome, sala, em: [x, z], yaw, classe, zona, salva, antes, passos: [{ ms, x, z, press, hold }], quadros, cada }
//   `em` é a fração da sala; `yaw` em graus (0 olha para +z, 90 para +x); `antes` é JavaScript rodado na página, com `g` = __game;
//   `quadros` tira uma sequência, uma foto a cada `cada` ms.
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const [out = 'fotos', what = 'poco', screen] = process.argv.slice(2);
const FIRST = { poco: null, ossuario: 'ossuario:O1', patamar: 'patamar:H1' };

/** Da porta por onde se entra em cada sala, olhando para o centro dela. */
function rooms(zone) {
  const raw = JSON.parse(readFileSync(new URL(`../src/data/levels/${zone}.json`, import.meta.url), 'utf8'));
  return Object.entries(raw.rooms).map(([id, r]) => {
    const [x, z, w, d] = r.rect, door = raw.doors.find(([, b]) => b === id), from = door && raw.rooms[door[0]].rect;
    let em = [0.5, 0.5], yaw = 90;
    if (from) {
      const [fx, fz, fw, fd] = from, mid = (a, al, b, bl) => (Math.max(a, b) + Math.min(a + al, b + bl)) / 2;
      if (fx + fw === x || x + w === fx) { const left = fx + fw === x; em = [left ? 1.6 / (w * 4) : 1 - 1.6 / (w * 4), (mid(z, d, fz, fd) - z) / d]; yaw = left ? 90 : -90; }
      else { const top = fz + fd === z; em = [(mid(x, w, fx, fw) - x) / w, top ? 1.6 / (d * 4) : 1 - 1.6 / (d * 4)]; yaw = top ? 0 : 180; }
    }
    return { nome: id, sala: id, em, yaw, zona: zone };
  });
}
const shots = what.endsWith('.json') ? JSON.parse(readFileSync(what, 'utf8')) : rooms(what);
mkdirSync(out, { recursive: true });
const server = await preview({ build: { outDir: 'dist-e2e' }, preview: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const phone = screen === 'celular';
const page = await browser.newPage(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.error('erro na página:', e.message));
try {
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/`);
  await page.waitForFunction(() => '__game' in window && document.querySelector('.slotrow'));
  // Sem placa de vídeo cada quadro 3D custa segundos: só o da foto é desenhado, e vira uma imagem parada atrás do HUD.
  await page.evaluate(() => {
    const { game, settings } = __game, r = game.view.renderer, draw = r.render.bind(r), canvas = r.domElement, still = new Image();
    game.auto = false;
    settings.value = { ...settings.value, quality: 'média' };
    r.render = () => {};
    still.style.cssText = 'position:fixed;inset:0;width:100%;height:100%';
    canvas.before(still);
    window.__still = async () => {
      canvas.style.display = '';
      r.render = draw; __game.draw(16);
      still.src = canvas.toDataURL('image/jpeg', 0.92);
      r.render = () => {}; canvas.style.display = 'none';
      await still.decode();
    };
  });
  let now = '';
  for (const s of shots) {
    const zone = s.zona ?? 'poco', cls = s.classe ?? 'espadachim';
    if (`${zone}/${cls}` !== now || s.salva) {
      await page.evaluate(([c, at, save]) => { __game.quick(c, 'mao_leve', at); Object.assign(__game.game.save.hero, save ?? {}); }, [cls, FIRST[zone], s.salva]);
      now = `${zone}/${cls}`;
      // Os modelos da zona chegam em segundo plano.
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(800);
    }
    await page.evaluate(([s]) => {
      const g = __game, w = g.game.world;
      w.player.hp = w.stats.maxHp;
      if (s.sala) g.teleport(s.sala, s.em?.[0], s.em?.[1], s.yaw);
      if (s.antes) new Function('g', s.antes)(g);
      g.step(60);
      for (const p of s.passos ?? []) g.step(p.ms, p);
    }, [s]);
    for (let i = 0; i < (s.quadros ?? 1); i++) {
      if (i) await page.evaluate((ms) => __game.step(ms), s.cada ?? 100);
      await page.evaluate(() => window.__still());
      await page.screenshot({ path: `${out}/${s.nome}${s.quadros ? `-${String(i).padStart(2, '0')}` : ''}.jpg`, type: 'jpeg', quality: 82, timeout: 120_000 });
    }
    console.log(s.nome);
  }
} finally { await browser.close(); await server.close(); }
