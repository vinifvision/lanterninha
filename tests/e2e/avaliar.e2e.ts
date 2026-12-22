// O caminho principal: achar um filme, dar a nota e chegar na Nota pronta. E rever sem perder a primeira vez.
import { expect, test } from './app';

test('avaliar: busca, nota, detalhes e nota pronta', async ({ app, page }) => {
  await app.abrir();
  await app.aba('rate');
  await page.getByLabel('Buscar o filme que você viu').fill('coraline');
  await page.getByRole('button', { name: /Coraline/ }).click();

  await app.nota(5);
  await page.locator('#dok').click();
  // A nota já fica salva aqui, antes dos detalhes
  await expect(page.locator('#rv2')).toBeVisible();
  expect((await app.salvo('Coraline'))?.s).toBe(5);

  await page.locator('#rv2').fill('O outro mundo é lindo e assustador.');
  await page.locator('#detsave').click();
  await expect(page.getByRole('img', { name: 'Nota 5' })).toBeVisible();
  await page.locator('#done').click();
  await expect(page.locator('.mrtxt')).toContainText('O outro mundo é lindo');

  // Continua lá depois de fechar e abrir o app
  await page.reload();
  expect((await app.salvo('Coraline'))?.note).toBe('O outro mundo é lindo e assustador.');
});

test('vi de novo: guarda a vez anterior inteira', async ({ app, page }) => {
  await app.abrir([{ id: 77, t: 'Coraline', y: '2009', s: 3, d: '2026-01-10', w: 'casa', note: 'Achei parado.' }]);
  await app.aba('prof');
  await page.getByRole('button', { name: /^Coraline/ }).first().click();
  await page.locator('#arate').click();
  await app.nota(5);
  await page.locator('#dok').click();
  await page.locator('#detsave').click();
  await page.locator('#done').click();

  const f = await app.salvo('Coraline');
  expect(f?.s).toBe(5);
  expect(f?.note).toBeFalsy();
  expect(f?.old).toEqual([expect.objectContaining({ s: 3, d: '2026-01-10', note: 'Achei parado.' })]);
  await expect(page.getByText('Da outra vez')).toBeVisible();
});

test('vi de novo com data antiga: a sessão mais nova continua valendo', async ({ app, page }) => {
  await app.abrir([{ id: 77, t: 'Coraline', y: '2009', s: 5, d: '2026-01-10', note: 'A mais nova.' }]);
  await app.aba('prof');
  await page.getByRole('button', { name: /^Coraline/ }).first().click();
  await page.locator('#arate').click();
  await app.nota(2);
  await page.getByLabel('Quando você viu').fill('2020-05-02');
  await page.locator('#dok').click();
  await page.locator('#detsave').click();
  // A Nota pronta é da sessão que acabou de entrar
  await expect(page.getByText('2 de maio de 2020')).toBeVisible();
  await page.locator('#done').click();

  await expect(page.locator('.mrtxt')).toContainText('A mais nova.');
  await expect(page.locator('.rvoldh')).toContainText('★ 2');
  const f = await app.salvo('Coraline');
  expect(f).toMatchObject({ s: 5, d: '2026-01-10', old: [{ s: 2, d: '2020-05-02' }] });
});
