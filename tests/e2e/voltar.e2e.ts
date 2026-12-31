// O voltar do navegador e o Sorteio guardado. Os dois já quebraram de um jeito que só aparecia no Chrome de verdade:
// ele ignora marcações no histórico criadas sem um toque, e os testes comuns não imitam isso.
import { expect, test } from './app';

const AVALIADO = { id: 77, t: 'Coraline', y: '2009', s: 4, d: '2026-01-10', note: 'Gostei muito.' };
const FILA = [
  { id: 1, t: 'Bacurau', y: '2019', st: 'want' as const },
  { id: 2, t: 'Aquarius', y: '2016', st: 'want' as const },
];

test('o app abre no Início, recarregar volta para ele, e o Avaliar só abre pelo botão', async ({ app, page }) => {
  await app.abrir([AVALIADO]);
  const inicio = page.locator('.tab[data-v=home]');
  const busca = page.getByLabel('Buscar o filme que você viu');
  await expect(inicio).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('tab', { name: 'Pra você' })).toHaveAttribute('aria-selected', 'true');
  await expect(busca).toHaveCount(0);

  await app.aba('rate');
  await expect(busca).toBeVisible();
  await page.goBack();
  await expect(inicio).toHaveAttribute('aria-current', 'page');

  await app.aba('rate');
  await page.reload();
  await expect(inicio).toHaveAttribute('aria-current', 'page');
  await expect(busca).toHaveCount(0);
});

test('voltar do navegador desfaz um passo por vez', async ({ app, page }) => {
  await app.abrir([AVALIADO]);
  await app.aba('prof');
  await page.getByRole('button', { name: /^Coraline/ }).first().click();
  await expect(page.locator('#arate')).toBeVisible();
  await page.locator('#medit').click();
  await expect(page.locator('#feok')).toBeVisible();

  await page.goBack();
  await expect(page.locator('#feok')).toBeHidden();
  await expect(page.locator('#arate')).toBeVisible();
  await page.goBack();
  await expect(page.locator('#arate')).toBeHidden();
  await expect(page.locator('.tab[data-v=prof]')).toHaveAttribute('aria-current', 'page');
});

test('voltar depois da nota desfaz a nota nova e devolve a de antes', async ({ app, page }) => {
  await app.abrir([AVALIADO]);
  await app.aba('prof');
  await page.getByRole('button', { name: /^Coraline/ }).first().click();
  await page.locator('#arate').click();
  await app.nota(5);
  await page.locator('#dok').click();
  await expect(page.locator('#rv2')).toBeVisible();

  await page.goBack(); // detalhes → estrelas
  await expect(page.locator('#dok')).toBeVisible();
  await page.goBack(); // estrelas → página do filme, sem a nota nova
  await expect(page.locator('#arate')).toBeVisible();
  const f = await app.salvo('Coraline');
  expect(f).toMatchObject({ s: 4, note: 'Gostei muito.' });
  expect(f?.old).toBeUndefined();
});

test('sorteio: ver o filme sorteado e voltar encontra o mesmo resultado', async ({ app, page }) => {
  await app.abrir(FILA);
  await app.aba('home');
  await page.locator('#tonight').click();
  await page.locator('#tnspin').click();
  const card = page.locator('#tnpick');
  await expect(card).toBeVisible();
  const filme = (await card.locator('.v2tntitle').textContent())!;

  await page.locator('#tngo').click();
  await expect(page.locator('#arate')).toBeVisible();
  await expect(card).toBeHidden();
  await page.goBack();
  await expect(card.locator('.v2tntitle')).toHaveText(filme);
});
