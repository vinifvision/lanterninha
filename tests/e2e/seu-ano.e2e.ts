// Seu ano: a barra de cima acompanha o ano escolhido, também depois de abrir uma lista e voltar.
import { expect, test } from './app';

const ANO = new Date().getFullYear();
const filmes = [
  ...Array.from({ length: 6 }, (_, i) => ({ id: 10 + i, t: `Novo ${i}`, y: '2020', s: 4, d: `${ANO}-01-01` })),
  ...Array.from({ length: 6 }, (_, i) => ({ id: 20 + i, t: `Velho ${i}`, y: '2020', s: 3, d: `${ANO - 1}-05-0${i + 1}` })),
];

test('trocar de ano troca o título da barra de cima', async ({ app, page }) => {
  await app.abrir(filmes);
  await app.aba('prof');
  await page.getByRole('button', { name: `Seu ${ANO}: ver as estatísticas do ano` }).click();
  await page.getByRole('button', { name: `Ano: ${ANO}` }).click();
  await page.getByRole('option', { name: String(ANO - 1) }).getByRole('button').click();
  await expect(page.getByRole('button', { name: `6 filmes em ${ANO - 1}. Ver todos` })).toBeVisible();

  const barra = page.locator('.top.solid .ttl');
  await page.getByRole('heading', { name: 'Onde você viu' }).or(page.getByRole('region', { name: 'De que época' })).first().scrollIntoViewIfNeeded();
  await expect(barra).toHaveText(`${ANO - 1} em filmes`);

  await page.getByRole('button', { name: 'Nota 3: 6 filmes' }).click();
  await expect(page.getByRole('heading', { name: `3 ★ em ${ANO - 1}` })).toBeVisible();
  await page.locator('#back').click();
  await expect(barra).toHaveText(`${ANO - 1} em filmes`);
});
