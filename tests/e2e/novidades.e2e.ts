// A tela de Novidades aparece uma vez para quem vem da versão anterior, e não volta.
import { expect, test } from './app';

test('novidades: aparece uma vez só', async ({ app, page }) => {
  await app.abrir([], { vistas: '0.0.0' });
  await page.locator('#nvgo').click();
  await expect(page.locator('#nvgo')).toBeHidden();
  await page.reload();
  await expect(page.locator('.tabs')).toBeVisible();
  await page.waitForTimeout(1200); // a tela abre 0,6 s depois do app: dá tempo de aparecer se fosse aparecer
  await expect(page.locator('#nvgo')).toHaveCount(0);
});
