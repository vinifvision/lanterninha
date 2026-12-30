// O destaque do Início no celular: passa sozinho, dá a volta e a bolinha leva para o filme escolhido.
import { expect, test } from './app';

const nota = (id: number, t: string, s: number) => ({ id, t, y: '2020', s });
const AMIGOS = { Bia: [nota(901, 'Farol', 5), nota(902, 'Trem', 4.5)], Caio: [nota(901, 'Farol', 4.5), nota(902, 'Trem', 4), nota(904, 'Escondido no Palpite', 3)] };

test('destaque no celular passa sozinho e volta ao primeiro', async ({ app, page }) => {
  await app.abrir([], { amigos: AMIGOS });
  await page.addStyleTag({ content: '.autobar { animation-duration: 1.5s !important }' });
  await app.aba('home');
  const frente = page.locator('.v2heroc.on .v2herot > b');
  await expect(frente).toBeVisible();
  const bolinhas = page.locator('.v2dots button');
  const n = await bolinhas.count();
  expect(n).toBeGreaterThan(1);
  await expect(bolinhas.nth(1)).toHaveAttribute('aria-current', 'true', { timeout: 5000 });
  await expect(bolinhas.first()).toHaveAttribute('aria-current', 'true', { timeout: 5000 * n }); // deu a volta
});
