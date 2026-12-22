// "Já vi": marca, avisa, e o aviso leva direto para a nota.
import { expect, test } from './app';

const FILA = [{ id: 1, t: 'Bacurau', y: '2019', st: 'want' as const }];

test('marcar como visto avisa, some sozinho e vira ✓ nas listas', async ({ app, page }) => {
  await app.abrir(FILA);
  await app.aba('lib');
  await page.getByRole('button', { name: 'Já vi esse' }).click();
  const aviso = page.getByText('Marcado como visto');
  await expect(aviso).toBeVisible();
  expect((await app.salvo('Bacurau'))?.st).toBe('seen');
  await expect(aviso).toBeHidden();

  await app.aba('prof');
  await expect(page.getByRole('img', { name: 'Já vi' }).first()).toBeVisible();
});

test('"Dar nota" no aviso abre as estrelas do filme', async ({ app, page }) => {
  await app.abrir(FILA);
  await app.aba('lib');
  await page.getByRole('button', { name: 'Já vi esse' }).click();
  await page.locator('#seenrate').click();
  await expect(page.getByText('Marcado como visto')).toBeHidden();
  await app.nota(5);
  await page.locator('#dok').click();
  await expect(page.locator('#rv2')).toBeVisible();
  expect(await app.salvo('Bacurau')).toMatchObject({ s: 5 });
});
