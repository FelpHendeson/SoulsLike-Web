import { expect, test, type Page } from '@playwright/test';
declare const __game: any;

async function boot(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /Laboratório de combate/ }).waitFor();
  await page.evaluate(() => { __game.game.auto = false; });
  return errors;
}

// Lê diretamente o armazenamento de campanha para garantir que o laboratório não o altera.
const saved = (page: Page) => page.evaluate(async () => {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open('soulslike-torres-lab', 1);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  const result = await new Promise<unknown[]>((resolve, reject) => {
    const r = db.transaction('saves').objectStore('saves').getAll();
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  db.close();
  return result;
});

test('laboratório: arena, ataque, configuração e isolamento dos saves', async ({ page }, testInfo) => {
  const errors = await boot(page);
  await page.evaluate(async () => { await __game.quick('guardiao'); __game.game.quit(); await __game.game.persist(); });
  const before = await saved(page);
  expect(before.length).toBeGreaterThan(0);
  await page.getByRole('button', { name: /Laboratório de combate/ }).click();
  await expect(page.locator('.lab-hud')).toBeVisible();
  expect(await page.evaluate(() => ({ lab: __game.game.isLab, room: __game.game.world.level.id, enemies: __game.game.world.enemies.length }))).toEqual({ lab: true, room: 'laboratorio', enemies: 1 });
  await page.evaluate(() => __game.draw(150));
  await page.screenshot({ path: testInfo.outputPath('arena.png') });
  await page.evaluate(() => {
    __game.teleport('LAB', 14.7 / 32, 0.5, 90);
    __game.step(100);
    __game.step(1000, { press: ['light'] });
  });
  await expect.poll(() => page.evaluate(() => __game.game.labMetrics.hits)).toBeGreaterThan(0);
  await expect(page.locator('.lab-hud')).toContainText('Acertos: 1');
  await page.evaluate(() => __game.state.open('pause'));
  await page.getByRole('button', { name: 'Configurar laboratório' }).click();
  await expect(page.getByRole('dialog', { name: 'Configurar laboratório' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('configuracao.png') });
  await page.getByRole('button', { name: 'Próximo: Classe' }).click();
  await page.getByRole('button', { name: 'Próximo: Quantidade' }).click();
  await page.getByRole('button', { name: /Recursos ilimitados: desativados/ }).click();
  await page.getByRole('button', { name: 'Aplicar e reiniciar' }).click();
  expect(await page.evaluate(() => ({ cls: __game.game.save.hero.classId, n: __game.game.world.enemies.length, inf: __game.game.world.labRules.infiniteResources, hits: __game.game.labMetrics.hits }))).toEqual({ cls: 'mago', n: 2, inf: true, hits: 0 });
  await page.evaluate(async () => { __game.game.save.hero.threads = 100; await __game.game.persist(); __game.game.quit(); });
  expect(await saved(page)).toEqual(before);
  expect(errors).toEqual([]);
});

test('laboratório com controles de toque', async ({ browser }, testInfo) => {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const errors = await boot(page);
  await page.getByRole('button', { name: /Laboratório de combate/ }).tap();
  await page.evaluate(() => { __game.draw(150); __game.state.open('pause'); });
  await page.getByRole('button', { name: 'Configurar laboratório' }).tap();
  await expect(page.getByRole('dialog', { name: 'Configurar laboratório' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('configuracao-mobile.png') });
  await page.getByRole('button', { name: 'Anterior: Quantidade' }).tap();
  await page.getByRole('button', { name: 'Aplicar e reiniciar' }).tap();
  expect(await page.evaluate(() => __game.game.world.enemies.length)).toBe(0);
  await expect(page.locator('.lab-hud')).toBeVisible();
  expect(errors).toEqual([]);
  await page.close();
});
