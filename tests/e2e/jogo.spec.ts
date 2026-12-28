import { expect, test, type Page } from '@playwright/test';

// Atalhos de src/debug/api.ts; só existem fora da versão publicada.
declare const __game: any;

async function boot(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.waitForFunction(() => '__game' in window && document.querySelector('.slotrow'));
  await page.evaluate(() => { __game.game.auto = false; });
  return errors;
}
const snapshot = (page: Page) => page.evaluate(() => { const s = __game.game.save; return { classId: s.hero.classId, hand: s.wheel.hand, threads: s.hero.threads, level: s.hero.level, deaths: s.stats.deaths, stain: s.world.bloodstain?.threads ?? 0, checkpoint: s.world.checkpoint }; });
/** Sai e entra de novo pelo título, como quem recarrega a página. */
async function reload(page: Page) {
  await page.evaluate(() => __game.game.persist());
  await boot(page);
  await page.locator('.slotrow .btn').first().click();
  await page.waitForSelector('.hud');
}

/** Passa por uma conversa inteira, escolhendo sempre a última resposta. */
async function talkThrough(page: Page, tap = false) {
  const step = page.locator('.answers button:last-child, button.speech');
  for (let i = 0; i < 20 && await page.locator('.talk').count(); i++) { if (tap) await step.first().tap(); else await step.first().click(); }
  await expect(page.locator('.talk')).toHaveCount(0);
}

test('do prólogo ao sorteio, sem refazer cartas ao recarregar', async ({ page }) => {
  const errors = await boot(page);
  await page.getByText('Nova história').first().click();
  await page.getByLabel('Nome').fill('Zé');
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.waitForSelector('.prologue');
  await page.keyboard.press('Escape');
  await expect(page.locator('.speech')).toContainText('NÃO CONSTA NO CADASTRO');
  await talkThrough(page);
  await expect(page.locator('.card')).toHaveCount(3);
  const before = await snapshot(page);
  expect(new Set(before.hand.map((c: { classId: string }) => c.classId)).size).toBe(3);
  await reload(page);
  await talkThrough(page);
  expect((await snapshot(page)).hand).toEqual(before.hand);
  await page.getByRole('button', { name: /Trocar as três/ }).click();
  await expect(page.getByRole('button', { name: 'Troca já usada' })).toBeDisabled();
  await page.locator('.card').first().click();
  await expect(page.locator('.draw')).toHaveCount(0);
  expect((await snapshot(page)).classId).not.toBeNull();
  expect(errors).toEqual([]);
});

test('morrer, recuperar a Meada, descansar, subir de nível e recarregar', async ({ page }) => {
  const errors = await boot(page);
  await page.evaluate(() => __game.quick('guardiao'));
  await page.evaluate(() => { const w = __game.game.world; w.save.hero.threads = 500; __game.teleport('P3', 0.3, 0.5, 90); __game.step(100); w.hurtPlayer(9999); __game.step(100); });
  expect(await snapshot(page)).toMatchObject({ deaths: 1, threads: 0, stain: 500 });
  const said = await page.evaluate(() => { const old = __game.game.world; for (let i = 0; i < 60 && __game.game.world === old; i++) __game.game.tick(0.1); return __game.state.subtitle.value?.text; });
  expect(said).toContain('Devolvido');
  await page.evaluate(() => { __game.game.world.enemies.length = 0; const [x, , z] = __game.game.save.world.bloodstain.pos; const p = __game.game.world.player; p.pos.x = x; p.pos.z = z; __game.step(100); __game.step(600, { press: ['interact'] }); });
  expect(await snapshot(page)).toMatchObject({ threads: 500, stain: 0 });
  await page.evaluate(() => { __game.teleport('P4', 0.55, 0.5, 90); __game.step(100); __game.step(200, { press: ['interact'] }); });
  await expect(page.locator('.speech')).toContainText('Isto é uma Roca'); await talkThrough(page);
  await expect(page.getByRole('dialog', { name: 'Roca das Grades' })).toBeVisible();
  await page.getByRole('button', { name: 'Pôr 1 em Vigor' }).click();
  await page.getByRole('button', { name: /Subir para o nível 2/ }).click();
  await page.getByRole('button', { name: 'Levantar' }).click();
  const before = await snapshot(page);
  expect(before).toMatchObject({ level: 2, checkpoint: 'poco:P4' });
  await reload(page);
  expect(await snapshot(page)).toEqual(before);
  expect(errors).toEqual([]);
});

/** Encosta em um morador do Patamar e fala com ele. */
const talkTo = (page: Page, id: string) => page.evaluate((id) => { const b = __game.game.world.level.points.find((p: { id: string }) => p.id === id).pos; const p = __game.game.world.player; p.pos = { x: b.x - 1.4, y: b.y, z: b.z }; __game.step(100); __game.step(100, { press: ['interact'] }); }, id);

test('vencer Cravo, subir ao Patamar, girar a Roda e pegar o elevador para o Ossuário', async ({ page }) => {
  const errors = await boot(page);
  await page.evaluate(() => __game.quick('espadachim'));
  await page.evaluate(() => { __game.teleport('P12', 0.5, 0.25, 0); __game.step(200); const w = __game.game.world; w.hurtEnemy(w.bossActive, 99999, false, false, 0); __game.step(300); });
  await page.evaluate(() => { __game.teleport('P12', 0.5, 0.86, 0); __game.step(200); __game.step(100, { press: ['interact'] }); });
  expect(await page.evaluate(() => __game.game.world.level.id)).toBe('patamar');
  await page.evaluate(() => { __game.teleport('H3', 0.4, 0.5, -90); __game.step(100); __game.step(100, { press: ['interact'] }); });
  await page.getByRole('button', { name: 'Girar 3' }).click();
  const tickets = await page.evaluate(() => __game.game.save.tickets);
  expect(tickets).toBe(0);
  await expect(page.locator('.results li')).toHaveCount(3, { timeout: 20000 });
  await page.getByRole('button', { name: 'Fechar' }).click();
  // Sem o Bento, o elevador só desce. Depois dele, sobe.
  await talkTo(page, 'elev_h4');
  await talkThrough(page);
  await expect(page.getByRole('button', { name: 'Descer' })).toBeVisible();
  await page.getByRole('button', { name: 'Voltar' }).click();
  await talkTo(page, 'npc_bento');
  await talkThrough(page);
  await talkTo(page, 'elev_h4');
  await page.getByRole('button', { name: 'Ossuário das Fichas' }).click();
  expect(await page.evaluate(() => { __game.step(100); return [__game.game.world.level.id, __game.game.save.world.checkpoint]; })).toEqual(['ossuario', 'ossuario:O1']);
  expect(errors).toEqual([]);
});

test('Porta-Osso entrega o Fuso, a classe evolui na Roca e o save guarda', async ({ page }) => {
  const errors = await boot(page);
  await page.evaluate(() => __game.quick('mago', 'mao_leve', 'ossuario:O1'));
  await page.evaluate(() => { __game.teleport('O9', 0.8, 0.5, -90); __game.step(200); const w = __game.game.world, e = w.enemies.find((x: { def: { elite?: boolean } }) => x.def.elite); w.hurtEnemy(e, 99999, false, false, 0); __game.step(300); __game.game.save.hero.level = 15; });
  expect(await page.evaluate(() => __game.game.save.items.keys)).toContain('fuso_rachado');
  await page.evaluate(() => { __game.teleport('O1', 0.66, 0.5, -90); __game.step(100); __game.step(200, { press: ['interact'] }); });
  await expect(page.locator('.speech')).toBeVisible(); await talkThrough(page);
  await page.getByRole('tab', { name: /Evoluir/ }).click();
  await expect(page.locator('.path')).toHaveCount(2);
  await page.locator('.path', { hasText: 'Criomante' }).getByRole('button').click();
  await page.getByRole('button', { name: 'Mudar', exact: true }).click();
  await expect(page.locator('.words h1')).toHaveText('Criomante', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Levantar' }).click();
  const now = () => page.evaluate(() => ({ at: __game.game.save.hero.stages.mago, skills: __game.game.save.hero.skills, model: __game.game.view.hero.model }));
  await expect.poll(now).toEqual({ at: { stage: 2, branch: 'criomante' }, skills: ['lanca_arcana', 'pulso_repulsor', 'jardim_gelo', null], model: 'mago2' });
  await expect(page.getByText('Arquimago')).toHaveCount(0); await expect(page.locator('.path strong')).toHaveText('Soberano do Inverno');
  await reload(page);
  expect((await now()).at).toEqual({ stage: 2, branch: 'criomante' });
  expect(errors).toEqual([]);
});

test('Sóror Catraca muda de fase, perde as rodas e abre o fim da versão com o Bento', async ({ page }) => {
  const errors = await boot(page);
  await page.evaluate(() => __game.quick('espadachim', 'mao_leve', 'ossuario:O1'));
  await page.evaluate(() => { const s = __game.game.save; s.world.bossesDown.push('cravo'); s.world.flags.bento = s.world.flags.bento_forja = true; __game.game.world.player.invulnerable = 1e9; __game.teleport('O11', 0.75, 0.5, -90); __game.step(300); });
  // Os modelos chegam em segundo plano, com a luta já andando.
  await expect.poll(() => page.evaluate(() => { const v = __game.game.view, e = __game.game.world.bossActive; __game.draw(16); return v.enemies.get(e?.id)?.c?.model; }), { timeout: 40_000 }).toBe('catraca');
  const boss = (hp: number) => page.evaluate((hp) => { const w = __game.game.world, e = w.bossActive; e.state = 'chase'; w.hurtEnemy(e, Math.max(0, e.hp - e.def.hp * hp), false, false, 0); __game.step(1700); const shown = __game.game.view.enemies.get(e.id).wheels.g.children.filter((x: { visible: boolean }) => x.visible).length; return { phase: e.phase, wheels: e.wheels, shown }; }, hp);
  expect(await boss(0.55)).toEqual({ phase: 2, wheels: 3, shown: 3 });
  expect(await boss(0.2)).toEqual({ phase: 3, wheels: 0, shown: 0 });
  await page.evaluate(() => { const w = __game.game.world; w.hurtEnemy(w.bossActive, 99999, false, false, 0); __game.step(1500); });
  expect(await page.evaluate(() => ({ down: __game.game.save.world.bossesDown, keys: __game.game.save.items.keys, near: __game.game.view.drawCalls }))).toMatchObject({ down: ['cravo', 'catraca'], keys: ['contrapeso'] });
  await page.evaluate(() => __game.game.travel('patamar:H1'));
  await talkTo(page, 'npc_bento');
  await talkThrough(page);
  await expect(page.getByRole('dialog', { name: 'Fim desta versão' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Bento forja no celular: gasta Limalha e Fios, e o ataque sobe', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const errors = await boot(page);
  await page.evaluate(() => { __game.quick('espadachim', 'mao_leve', 'patamar:H1'); const s = __game.game.save; s.world.flags.bento = s.world.flags.bento_forja = true; s.hero.threads = 500; s.items.consumables.limalha_fosca = 3; });
  const attack = () => page.evaluate(() => __game.game.world.stats.attack), before = await attack();
  await talkTo(page, 'npc_bento');
  await page.getByRole('button', { name: /Forjar \+1/ }).tap();
  expect(await attack()).toBeCloseTo(before * 1.08, 3);
  expect(await page.evaluate(() => { const s = __game.game.save; return [s.items.weapons[0].plus, s.items.consumables.limalha_fosca, s.hero.threads]; })).toEqual([1, 1, 420]);
  await expect(page.getByRole('button', { name: /Faltam Limalhas/ })).toBeDisabled();
  expect(errors).toEqual([]);
  await page.close();
});

test('o gamepad escolhe a evolução e o elevador', async ({ page }) => {
  await page.addInitScript(() => {
    const pad = { id: 'Teste', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    Object.assign(window, { __pad: pad }); navigator.getGamepads = () => [pad] as never;
  });
  const errors = await boot(page);
  await page.evaluate(() => { __game.quick('assassino', 'mao_leve', 'ossuario:O1'); const s = __game.game.save; s.hero.level = 15; s.items.keys.push('fuso_rachado'); s.world.flags.bento = true; __game.state.open('roca'); });
  const tap = (i: number) => page.evaluate((i) => new Promise<void>((ok) => { const g = __game.game, pad = (window as never as { __pad: { buttons: { pressed: boolean }[] } }).__pad; requestAnimationFrame(() => requestAnimationFrame(() => { pad.buttons[i]!.pressed = true; g.tick(1 / 60); pad.buttons[i]!.pressed = false; g.tick(1 / 60); ok(); })); }), i);
  await tap(5); await expect(page.locator('.path')).toHaveCount(2);
  await tap(13); await tap(15); await tap(0); // para baixo, segundo caminho, confirma
  await expect(page.getByText('Escolher o caminho Venéfico?')).toBeVisible();
  await tap(15); await tap(0);
  await expect(page.locator('.words h1')).toHaveText('Venéfico', { timeout: 20_000 });
  await tap(0); await tap(1);
  await expect(page.locator('[data-layer]')).toHaveCount(0);
  await page.evaluate(() => __game.state.open('lift'));
  await tap(13); await tap(0);
  expect(await page.evaluate(() => __game.game.world.level.id)).toBe('poco');
  expect(errors).toEqual([]);
});

test('gamepad simulado anda, ataca, pausa e navega nos menus', async ({ page }) => {
  await page.addInitScript(() => {
    const pad = { id: 'Teste', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    Object.assign(window, { __pad: pad }); navigator.getGamepads = () => [pad] as never;
  });
  const errors = await boot(page);
  await page.evaluate(() => __game.quick('espadachim'));
  const r = await page.evaluate(() => {
    const g = __game.game, pad = (window as never as { __pad: { axes: number[]; buttons: { pressed: boolean }[] } }).__pad, p = g.world.player, x0 = p.pos.x;
    pad.axes[1] = -1; for (let i = 0; i < 30; i++) g.tick(1 / 60);
    const moved = p.pos.x - x0; pad.axes[1] = 0;
    pad.buttons[5]!.pressed = true; g.tick(1 / 60); g.tick(1 / 60);
    const act = p.act?.type; pad.buttons[5]!.pressed = false; for (let i = 0; i < 60; i++) g.tick(1 / 60);
    pad.buttons[9]!.pressed = true; g.tick(1 / 60); pad.buttons[9]!.pressed = false; g.tick(1 / 60);
    return { moved, act };
  });
  expect(r.moved).toBeGreaterThan(1.2); expect(r.act).toBe('attack');
  await expect(page.getByRole('dialog', { name: 'Pausa' })).toBeVisible();
  const tap = (i: number) => page.evaluate((i) => new Promise<void>((ok) => { const g = __game.game, pad = (window as never as { __pad: { buttons: { pressed: boolean }[] } }).__pad; requestAnimationFrame(() => requestAnimationFrame(() => { pad.buttons[i]!.pressed = true; g.tick(1 / 60); pad.buttons[i]!.pressed = false; g.tick(1 / 60); ok(); })); }), i);
  await tap(13); await tap(0);
  await expect(page.locator('[data-screen=character]')).toBeVisible();
  await tap(5); await expect(page.getByRole('tab', { name: 'Equipamento' })).toHaveAttribute('aria-selected', 'true');
  await tap(1); await expect(page.locator('[data-screen=character]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test.describe('celular', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  test('toque anda, gira a câmera, ataca e os botões cabem na tela', async ({ page }) => {
    const errors = await boot(page);
    await page.evaluate(() => __game.quick('mago', 'faisca'));
    const boxes = await page.locator('.tbtn:visible').evaluateAll((l) => l.map((e) => { const b = e.getBoundingClientRect(); return { n: e.getAttribute('aria-label'), x: b.x, y: b.y, r: b.right, b: b.bottom, w: b.width }; }));
    expect(boxes.length).toBeGreaterThanOrEqual(9);
    for (const a of boxes) {
      expect(a.w, a.n!).toBeGreaterThanOrEqual(48);
      expect(a.x >= 0 && a.y >= 0 && a.r <= 844 && a.b <= 390, a.n!).toBe(true);
      for (const o of boxes) if (o !== a) expect(Math.hypot((a.x + a.r - o.x - o.r) / 2, (a.y + a.b - o.y - o.b) / 2), `${a.n} e ${o.n}`).toBeGreaterThan((a.w + o.w) / 2 - 3);
    }
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', pts: [number, number, number][]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([id, x, y]) => ({ id, x, y })) });
    const ticks = (n: number) => page.evaluate((n) => { for (let i = 0; i < n; i++) __game.game.tick(1 / 60); return { x: __game.game.world.player.pos.x, yaw: __game.game.view.yaw, act: __game.game.world.player.act?.type }; }, n);
    const a = await ticks(1);
    await touch('touchStart', [[1, 150, 280]]); await touch('touchMove', [[1, 150, 220]]);
    const b = await ticks(30);
    expect(b.x - a.x).toBeGreaterThan(1.2);
    await touch('touchStart', [[1, 150, 220], [2, 500, 150]]); for (const x of [530, 560, 590]) { await touch('touchMove', [[1, 150, 220], [2, x, 150]]); await page.waitForTimeout(60); }
    const c = await ticks(2);
    expect(c.yaw).toBeLessThan(b.yaw - 0.2);
    await touch('touchEnd', []);
    await ticks(30);
    await page.locator('.t-light').tap();
    expect((await ticks(2)).act).toBe('attack');
    expect(errors).toEqual([]);
  });
  test('os botões mostram recarga, falta de energia e mira, e o chefe não cobre as barras', async ({ page }) => {
    const errors = await boot(page);
    await page.evaluate(() => { __game.quick('mago', 'faisca'); const w = __game.game.world; w.player.cooldowns.lanca_arcana = 1500; w.player.energy = 25; });
    await page.locator('.t-skill1').waitFor();
    await page.evaluate(() => __game.draw(16));
    await expect(page.locator('.t-skill1 .cd')).toHaveText('2');
    await expect(page.locator('.t-skill2')).toHaveClass(/dry/); // Pulso custa 28
    await expect(page.locator('.t-skill1')).not.toHaveClass(/dry/);
    await page.evaluate(() => { __game.game.save.world.flags.intro_cravo = true; __game.teleport('P12', 0.5, 0.35, 0); __game.step(400); const w = __game.game.world; w.player.lock = w.bossActive.id; __game.draw(16); });
    await expect(page.locator('.t-lock')).toHaveClass(/locked/);
    const box = async (q: string) => (await page.locator(q).boundingBox())!;
    const [hp, boss, coins] = [await box('.vitals .hp'), await box('.boss'), await box('.hud > .threads')];
    expect(hp.x + hp.width).toBeLessThan(boss.x); expect(boss.x + boss.width).toBeLessThan(coins.x);
    // Segurar o ataque e arrastar gira a câmera; com a mira travada, arrastar o lado direito pede outro alvo.
    const cdp = await page.context().newCDPSession(page), touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const swipe = async (x: number, y: number) => { await touch('touchStart', x, y); for (let i = 1; i <= 6; i++) { await touch('touchMove', x - i * 15, y); await page.waitForTimeout(16); } await touch('touchEnd'); };
    await page.evaluate(() => { const i = __game.game.input; i.takeLook(); i.lockedOn = false; });
    const fire = await box('.t-light'); await swipe(fire.x + 40, fire.y + 40);
    expect(Math.abs(await page.evaluate(() => __game.game.input.takeLook().x))).toBeGreaterThan(0.3);
    await page.evaluate(() => { const i = __game.game.input; i.release(); i.lockedOn = true; });
    await swipe(500, 150);
    expect(await page.evaluate(() => [...__game.game.input.intent(0, true).pressed])).toEqual(['lockPrev']);
    await page.locator('.t-menu').tap();
    await expect(page.locator('[data-screen=character]')).toBeVisible();
    expect(errors).toEqual([]);
  });
  test('arrumar os botões: arrasta, não sai da tela, guarda e volta ao padrão', async ({ page }) => {
    const errors = await boot(page);
    await page.evaluate(() => { __game.quick('mago', 'faisca'); __game.settings.value = { ...__game.settings.value, touchScale: 1.2 }; __game.state.open('arrange'); });
    const at = async (q: string) => { const b = (await page.locator(q).boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const; };
    const cdp = await page.context().newCDPSession(page), touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const drag = async (q: string, dx: number, dy: number) => { const [x, y] = await at(q); await touch('touchStart', x, y); for (let i = 1; i <= 8; i++) { await touch('touchMove', x + (dx * i) / 8, y + (dy * i) / 8); await page.waitForTimeout(16); } await touch('touchEnd'); };
    const [x, y] = await at('.arrange .t-flask');
    await drag('.arrange .t-flask', -120, -60);
    const moved = await at('.arrange .t-flask');
    expect(Math.abs(moved[0] - x + 120)).toBeLessThan(2); expect(Math.abs(moved[1] - y + 60)).toBeLessThan(2);
    await drag('.arrange .t-dodge', 0, 900);
    const low = (await page.locator('.arrange .t-dodge').boundingBox())!; expect(low.y + low.height).toBeLessThanOrEqual(390);
    await page.getByRole('button', { name: 'Pronto' }).tap();
    const inGame = await at('.touch .t-flask'); expect(Math.abs(inGame[0] - moved[0])).toBeLessThan(2); expect(Math.abs(inGame[1] - moved[1])).toBeLessThan(2);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('soulslike-torres-lab:opcoes')!).touchMoved.flask)).toEqual([-120, -60]);
    await page.evaluate(() => __game.state.open('arrange'));
    await page.getByRole('button', { name: 'Voltar ao padrão' }).tap();
    expect(Math.abs((await at('.arrange .t-flask'))[0] - x)).toBeLessThan(2);
    expect(errors).toEqual([]);
  });
  test('criar a personagem no celular mantém os botões de toque e a câmera parada', async ({ page }) => {
    const errors = await boot(page);
    await page.getByText('Nova história').first().tap();
    const pic = page.locator('.pic canvas');
    const shot = () => pic.evaluate((c: HTMLCanvasElement) => { const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let warm = 0; for (let y = 140; y < 205; y++) for (let x = 200; x < 280; x++) { const i = (y * c.width + x) * 4; if (d[i]! > d[i + 2]! + 40) warm++; } return warm; });
    await page.waitForTimeout(300);
    const front = await shot();
    const b = (await pic.boundingBox())!, cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    await touch('touchStart', cx, cy); for (let i = 1; i <= 13; i++) { await touch('touchMove', cx + i * 20, cy); await page.waitForTimeout(20); } await touch('touchEnd');
    await page.waitForTimeout(900);
    // De frente aparece o rosto; meia-volta depois, só o cabelo.
    expect(front).toBeGreaterThan((await shot()) * 1.5);
    await page.getByLabel('Nome').tap();
    await page.keyboard.type('Lipe');
    await page.getByRole('button', { name: 'Começar' }).tap();
    await page.waitForSelector('.prologue');
    // O voltar do Android chega assim ao jogo.
    await page.evaluate(() => { for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code: 'Escape', key: 'Escape' })); });
    await talkThrough(page, true);
    await page.locator('.card').first().tap();
    await expect(page.locator('.draw')).toHaveCount(0);
    await expect(page.locator('.touch')).toBeVisible();
    // Uma tecla de verdade esconde os botões; o dedo na tela, mesmo na borda, traz de volta sem atacar nem girar.
    await page.keyboard.press('KeyT');
    await expect(page.locator('.touch')).toHaveCount(0);
    await page.touchscreen.tap(835, 200);
    await expect(page.locator('.touch')).toBeVisible();
    const r = await page.evaluate(() => { const g = __game.game, y = g.view.yaw; for (let i = 0; i < 60; i++) g.tick(1 / 60); return { turn: Math.abs(g.view.yaw - y), act: g.world.player.act?.type ?? null }; });
    expect(r.turn).toBeLessThan(0.05); expect(r.act).toBeNull();
    expect(errors).toEqual([]);
  });
});

test('estúdio de arte mostra cada modelo e volta ao título', async ({ page }) => {
  test.setTimeout(180_000); // abre quase todos os modelos, um por um
  const errors = await boot(page);
  await page.getByRole('button', { name: 'Estúdio de arte' }).click();
  for (const who of ['Evolução', 'Classes II', 'Classes III', 'Armaduras', 'Cravo', 'Guarda', 'Colono', 'Besteiro', 'Moradores', 'Duelo', 'Herói', 'Couro de Guarda', 'III, traje completo', 'II, Piromante', 'II, Colhedor', 'III, Arquimago do Sol Morto', 'III, Fim da Linha', 'Manto de Cinzas', 'Treino, Assassino I']) { await page.getByRole('button', { name: who, exact: true }).click(); await expect(page.locator('.studio .small')).toContainText(/[1-9]\d* chamadas/); }
  await page.getByRole('button', { name: 'B: suave' }).click();
  await page.getByRole('button', { name: 'Voltar' }).click();
  await page.waitForSelector('.slotrow');
  expect(errors).toEqual([]);
});

test('o traje do estágio II chega em segundo plano, pelo que o save guarda', async ({ page }) => {
  const errors = await boot(page);
  await page.evaluate(async () => { await __game.quick('assassino'); const { world: w, view } = __game.game; w.save.equipped.armor = 'arm_guarda'; w.save.hero.stages.assassino = { stage: 2, branch: 'sombra' }; view.rebuildHero(); });
  const hero = () => page.evaluate(() => { const h = __game.game.view.hero; return { model: h.model, hood: h.pieces.includes('touca'), hair: h.pieces.includes('cabelo') }; });
  await expect.poll(hero, { timeout: 20000 }).toEqual({ model: 'assassino2', hood: true, hair: false });
  // Evoluir de novo: o traje do III também chega sozinho, e até lá o herói segue com o do II.
  await page.evaluate(() => { const { world: w, view } = __game.game; w.save.hero.stages.assassino = { stage: 3, branch: 'sombra' }; view.rebuildHero(); });
  expect((await hero()).model).toMatch(/^assassino[23]$/); await expect.poll(async () => (await hero()).model, { timeout: 20000 }).toBe('assassino3');
  await page.evaluate(() => { const { world: w, view } = __game.game; w.save.hero.stages.assassino = { stage: 2, branch: 'sombra' }; view.rebuildHero(); });
  await page.evaluate(() => { __game.settings.value = { ...__game.settings.value, coverFace: false }; __game.step(50); });
  expect(await hero()).toEqual({ model: 'assassino2', hood: false, hair: true });
  expect(errors).toEqual([]);
});

test('a máscara de Cravo cai na fase 2 e o visual troca durante a luta', async ({ page }) => {
  const errors = await boot(page);
  const seen = await page.evaluate(async () => {
    await __game.quick('espadachim'); __game.teleport('P12', 0.5, 0.35, 90); __game.step(400);
    const w = __game.game.world, view = __game.game.view, e = w.enemies.find((x: any) => x.def.boss), set = (v: string) => { __game.settings.value = { ...__game.settings.value, visual: v }; __game.step(100); };
    const state = () => { const c = [...view.enemies.values()].find((x: any) => x.e === e).c; return { hero: view.hero.model, boss: c.model, mask: c.masked }; };
    const before = state();
    // Os bonecos antigos só são baixados agora, a pedido.
    set('antigo'); for (let i = 0; i < 200 && state().hero !== 'rogue'; i++) await new Promise((r) => setTimeout(r, 100));
    const old = state(); set('manhwa');
    e.hp = e.def.hp * 0.5; e.state = 'chase'; __game.step(600);
    return { before, old, after: state(), phase: e.phase };
  });
  expect(seen.before).toMatchObject({ hero: 'descartado', boss: 'cravo', mask: true });
  expect(seen.old).toMatchObject({ hero: 'rogue', boss: 'barbarian' });
  expect(seen.phase).toBe(2);
  expect(seen.after).toMatchObject({ boss: 'cravo', mask: false });
  expect(errors).toEqual([]);
});

test('o Guarda e os moradores usam o modelo novo e voltam ao antigo pela opção', async ({ page }) => {
  const errors = await boot(page);
  const set = (visual: string) => page.evaluate((v) => { __game.settings.value = { ...__game.settings.value, visual: v }; __game.step(100); }, visual);
  const guard = () => page.evaluate(() => { const v = __game.game.view, w = __game.game.world, e = w.enemies.find((x: any) => x.def.id === 'guarda'); return ([...v.enemies.values()] as any[]).find((x) => x.e === e)?.c.model; });
  const town = () => page.evaluate(() => ['npc_bento', 'npc_zita', 'npc_tome'].map((id) => __game.game.view.npcs.get(id)?.c.model));
  await page.evaluate(async () => { await __game.quick('espadachim'); __game.teleport('P5', 0.5, 0.5, 0); __game.step(200); });
  // Os modelos chegam em segundo plano; até lá aparecem vultos.
  await expect.poll(guard).toBe('esquecido');
  await set('antigo'); await expect.poll(guard, { timeout: 30_000 }).toBe('knight');
  await set('manhwa'); expect(await guard()).toBe('esquecido');
  await page.evaluate(() => { __game.game.travel('patamar:H1'); __game.step(200); });
  await expect.poll(town, { timeout: 30_000 }).toEqual(['bento', 'zita', 'tome']);
  await set('antigo'); await expect.poll(town, { timeout: 30_000 }).toEqual(['barbarian', 'mage', 'rogue']);
  expect(errors).toEqual([]);
});

test('os esqueletos do Poço usam o modelo novo, a besta aponta para o alvo e o visual antigo continua', async ({ page }) => {
  const errors = await boot(page);
  const set = (visual: string) => page.evaluate((v) => { __game.settings.value = { ...__game.settings.value, visual: v }; __game.step(100); }, visual);
  const pit = () => page.evaluate(() => { const all = [...__game.game.view.enemies.values()] as any[]; return ['colono', 'besteiro'].map((id) => [...new Set(all.filter((x) => x.c && x.e.def.id === id).map((x) => x.c.model))].join()); });
  await page.evaluate(async () => { await __game.quick('espadachim'); __game.teleport('P7', 0.5, 0.5, 0); __game.step(200); });
  await expect.poll(pit).toEqual(['colono', 'besteiro']);
  // Quanto a ponta da besta segue a frente do corpo, na pose de mira.
  const aim = await page.evaluate(() => {
    const v = ([...__game.game.view.enemies.values()] as any[]).find((x) => x.e.def.id === 'besteiro'), c = v.c;
    c.clearPose(); c.life.look = null; c.play('2H_Ranged_Aiming', 0); for (let i = 0; i < 40; i++) c.update(1 / 30); c.root.updateMatrixWorld(true);
    const m = c.held.find((h: any) => /besta/.test(h.name)).mesh.matrixWorld.elements, y = c.root.rotation.y;
    return (m[8] * Math.sin(y) + m[10] * Math.cos(y)) / Math.hypot(m[8], m[9], m[10]);
  });
  expect(aim).toBeGreaterThan(0.9);
  await set('antigo'); await expect.poll(pit, { timeout: 30_000 }).toEqual(['skeleton_minion', 'skeleton_rogue']);
  await set('manhwa'); expect(await pit()).toEqual(['colono', 'besteiro']);
  expect(errors).toEqual([]);
});

test('o cenário novo é o padrão, o antigo só é baixado por opção e a troca não mexe na luta', async ({ page }) => {
  const asked: string[] = []; page.on('request', (r) => { if (/dungeon|cenario/.test(r.url())) asked.push(r.url().replace(/.*\//, '')); });
  const errors = await boot(page);
  const set = (visual: string) => page.evaluate((v) => { __game.settings.value = { ...__game.settings.value, visual: v }; __game.step(100); }, visual);
  // Peças do cenário que levam a sombra assada: só existem no jogo de peças novo.
  const fresh = () => page.evaluate(() => { let n = 0; __game.game.view.scene.traverse((o: any) => { if (o.isMesh && o.geometry.getAttribute('aAO')) n++; }); return n; });
  const solid = () => page.evaluate(() => { const w = __game.game.world; return JSON.stringify([w.level.walls, w.level.rooms, w.player.hp, w.enemies.length]); });
  await page.evaluate(async () => { await __game.quick('espadachim'); __game.teleport('P3', 0.3, 0.5, 90); __game.step(100); });
  const before = await solid(), many = await fresh();
  expect(many).toBeGreaterThan(5); expect(asked).toEqual(['cenario.glb']);
  await set('antigo'); await expect.poll(fresh, { timeout: 30_000 }).toBe(0); expect(asked).toContain('dungeon.glb'); expect(await solid()).toBe(before);
  await set('manhwa'); expect(await fresh()).toBe(many);
  expect(errors).toEqual([]);
});

test('o Patamar ganha as peças próprias quando elas chegam e volta ao antigo pela opção', async ({ page }) => {
  const errors = await boot(page);
  const set = (visual: string) => page.evaluate((v) => { __game.settings.value = { ...__game.settings.value, visual: v }; __game.step(100); }, visual);
  const kit = () => page.evaluate(() => { const k = __game.game.view.level.kit; return k.town ? 'patamar' : k.fresh ? 'poco' : 'antigo'; });
  await page.evaluate(async () => { await __game.quick('espadachim'); __game.step(100); });
  expect(await kit()).toBe('poco');
  await page.evaluate(() => { __game.game.travel('patamar:H1'); __game.step(200); });
  await expect.poll(kit, { timeout: 30_000 }).toBe('patamar');
  // Bento, Zita, a Roda, a Roca e o elevador continuam ao alcance.
  const near = await page.evaluate(() => { const w = __game.game.world; return w.level.points.filter((p: any) => { const g = w.level.rooms[p.room]; return p.pos.x > g.x0 && p.pos.x < g.x1 && p.pos.z > g.z0 && p.pos.z < g.z1; }).length; });
  expect(near).toBe(6);
  await set('antigo'); await expect.poll(kit).toBe('antigo');
  await set('manhwa'); expect(await kit()).toBe('patamar');
  expect(errors).toEqual([]);
});

test('trocar de armadura muda a roupa do boneco e o save guarda', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const errors = await boot(page);
  await page.evaluate(async () => { await __game.quick('espadachim'); __game.step(100); __game.game.world.grant([{ type: 'armor', id: 'arm_guarda' }], false, __game.game.world.player.pos); __game.state.open('character'); });
  const look = () => page.evaluate(() => { const g = __game.game; return { model: g.view.hero.model, pieces: g.view.hero.pieces, armor: g.save.equipped.armor, def: g.world.stats.def, covered: g.covered }; });
  const before = await look();
  expect(before).toMatchObject({ model: 'descartado', pieces: ['faixa', 'bainha1'], armor: 'arm_trapos' });
  await page.getByRole('tab', { name: 'Equipamento' }).click();
  await expect(page.locator('.wear canvas')).toBeVisible();
  await expect.poll(async () => (await look()).covered).toBe(true);
  await page.getByRole('button', { name: /Couro de Guarda/ }).click();
  // A roupa chega em segundo plano; até lá o boneco segue com a anterior.
  await expect.poll(async () => (await look()).model).toBe('guarda');
  const after = await look();
  expect(after).toMatchObject({ model: 'guarda', pieces: ['faixa', 'bainha1'], armor: 'arm_guarda' });
  expect(after.def).toBe(before.def + 10);
  await page.getByRole('tab', { name: 'Atributos' }).click();
  await expect.poll(async () => (await look()).covered).toBe(false);
  expect(errors).toEqual([]);
});

test('as outras classes começam com a roupa e a arma da classe', async ({ page }) => {
  const errors = await boot(page);
  for (const [id, piece, right, left] of [['mago', 'capuz', 'arma_cajado', ''], ['assassino', 'lenco', 'arma_adaga', 'arma_adaga'], ['guardiao', 'ombreira', 'arma_machado', 'arma_escudo'], ['lamina', 'runas', 'arma_vidro', ''], ['ceifador', 'fusos', 'arma_foice', '']] as const) {
    const seen = await page.evaluate(async (id) => {
      await __game.quick(id); __game.step(200); __game.step(300, { press: ['light'] });
      const h = __game.game.view.hero; return { model: h.model, pieces: h.pieces, held: h.held.map((x: { name: string }) => x.name) };
    }, id);
    expect(seen.model).toBe('descartado'); expect(seen.pieces).toContain(piece); expect(seen.held).toEqual([right, left].filter(Boolean));
  }
  expect(errors).toEqual([]);
});

test('a versão publicada não tem atalhos de teste', async ({ page }) => {
  await page.goto('http://localhost:4198/');
  await page.waitForSelector('.slotrow');
  expect(await page.evaluate(() => '__game' in window)).toBe(false);
});

test.describe('rede', () => {
  // O pedido que passa pelo service worker escaparia da falha simulada.
  test.use({ serviceWorkers: 'block' });
  test('sem rede no primeiro pedido, o modelo tenta de novo, e os bonecos antigos não são baixados', async ({ page }) => {
    const asked: string[] = []; let fail = 2;
    await page.route(/assets\/colono\.glb/, (r) => (fail-- > 0 ? r.abort() : r.continue()));
    page.on('request', (r) => { const m = /assets\/(\w+)\.glb/.exec(r.url()); if (m) asked.push(m[1]!); });
    await boot(page);
    await page.evaluate(async () => { await __game.quick('espadachim'); __game.teleport('P3', 0.5, 0.5, 0); __game.step(100); });
    const colono = () => page.evaluate(() => ([...__game.game.view.enemies.values()] as any[]).find((x) => x.e.def.id === 'colono')?.c.model);
    expect(await colono()).toBe('descartado');
    await expect.poll(colono, { timeout: 40_000 }).toBe('colono');
    expect(asked.filter((n) => n === 'colono')).toHaveLength(3);
    expect(asked).not.toContain('knight');
  });
});
