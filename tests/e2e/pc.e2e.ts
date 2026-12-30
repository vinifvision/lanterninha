// O app no computador: a barra de cima no lugar da flutuante, tudo com a mesma largura e as folhas em janelas.
import { expect, test } from './app';

const FILMES = [
  { id: 77, t: 'Coraline', y: '2009', s: 4, d: '2026-01-10', note: 'Gostei muito.' },
  { id: 1, t: 'Bacurau', y: '2019', st: 'want' as const },
];
const LARGURA = 1366;
test.use({ viewport: { width: LARGURA, height: 768 }, isMobile: false, hasTouch: false });

test('barra de cima: nomes das abas, sininho em todas as telas e o logo volta ao Início', async ({ app, page }) => {
  await app.abrir(FILMES);
  const barra = page.locator('#tabs');
  expect((await barra.boundingBox())!.y).toBe(0);
  for (const nome of ['Início', 'Buscar', 'Quero ver', 'Você']) {
    await barra.getByRole('button', { name: nome, exact: true }).click();
    await expect(barra.getByRole('button', { name: nome, exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(barra.getByText(nome, { exact: true })).toBeVisible();
    await expect(page.locator('#bell')).toHaveCount(1);
  }
  await barra.getByRole('button', { name: /^Lanterninha/ }).click();
  await expect(barra.getByRole('button', { name: 'Início', exact: true })).toHaveAttribute('aria-current', 'page');
});

test('nada passa da largura da janela, e o conteúdo começa alinhado com o logo', async ({ app, page }) => {
  await app.abrir(FILMES);
  const logo = (await page.locator('.tblogo').boundingBox())!.x;
  for (const aba of ['home', 'search', 'lib', 'prof'] as const) {
    await app.aba(aba);
    await expect(page.locator('.stage .screen')).toBeVisible();
    const m = await page.evaluate(() => {
      const s = document.querySelector('.stage .screen')!.getBoundingClientRect();
      const area = document.getElementById('scroller')!;
      return { x: s.x, sobra: area.scrollWidth - area.clientWidth };
    });
    expect(Math.abs(m.x - logo), `${aba} alinhada com o logo`).toBeLessThanOrEqual(1);
    if (aba !== 'prof') expect(m.sobra, `${aba} cabe na largura`).toBeLessThanOrEqual(0);
  }
});

test('Editar abre numa janela no centro', async ({ app, page }) => {
  await app.abrir(FILMES);
  await app.aba('prof');
  await page.getByRole('button', { name: /^Coraline/ }).first().click();
  await page.locator('#medit').click();
  await expect(page.locator('#feok')).toBeVisible();
  const janela = (await page.locator('.ov > div').boundingBox())!;
  expect(janela.width).toBeLessThanOrEqual(560);
  expect(Math.abs(janela.x + janela.width / 2 - LARGURA / 2)).toBeLessThan(10);
});
