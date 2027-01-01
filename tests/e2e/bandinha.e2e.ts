// A bandinha do primeiro filme do ano, num navegador de verdade: a porta abre, a cena chega ao fim e não volta.
import type { Page } from '@playwright/test';
import { expect, test } from './app';

const ANO = new Date().getFullYear();
const cena = (page: Page) => page.getByRole('dialog', { name: `Seu primeiro filme de ${ANO}` });
/** Bate três vezes na porta e pula a música. */
async function assiste(page: Page) {
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Bater na porta' }).click();
  // O "Pular" só vale com a porta aberta: o letreiro começa a acender nessa hora
  await expect(cena(page).locator('.bdano .on').first()).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Pular' }).click();
  await page.getByRole('button', { name: 'Tocar a tuba do megafone' }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(cena(page)).toHaveCount(0);
}

test('bandinha: a primeira nota do ano abre a festa antes da Nota pronta', async ({ app, page }) => {
  await app.abrir([], { festa: true });
  await app.aba('rate');
  await page.getByLabel('Buscar o filme que você viu').fill('coraline');
  await page.getByRole('button', { name: /Coraline/ }).click();
  await app.nota(2);
  await page.locator('#dok').click();
  await page.locator('#detsave').click();
  await expect(cena(page)).toBeVisible();
  await assiste(page);
  await expect(page.getByText(`1ª sessão de ${ANO}`)).toBeVisible();
});

test('bandinha: quem já viu um filme no ano vê ao entrar, uma vez só', async ({ app, page }) => {
  await app.abrir([{ id: 77, t: 'Coraline', y: '2009', s: 5, d: `${ANO}-01-01` }], { festa: true });
  await expect(cena(page)).toBeVisible();
  await assiste(page);
  await page.reload();
  await expect(page.locator('.tabs')).toBeVisible();
  await page.waitForTimeout(2000); // a cena abre 0,9 s depois do app: dá tempo de aparecer se fosse aparecer
  await expect(cena(page)).toHaveCount(0);
});
