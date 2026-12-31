// "Seus favoritos": quem já votou abre a imagem, troca o estilo, tira a decepção e baixa.
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, test, type SavedFilm } from './app';

const VISTOS: SavedFilm[] = [1, 2, 3, 4, 5].map((id) => ({ id, t: `Filme ${id}`, y: '2026', s: 4 }));
const LISTA = [1, 2, 3].map((id) => ({
  film: { id, t: `Filme ${id}`, y: '2026', img: `/a${id}.jpg` }, brazilian: id === 1, cast: [],
  heads: { dir: [{ id: 90, name: 'Ana Lima', photo: '/d1.jpg' }, { id: 91, name: 'Beto Reis', photo: '/d2.jpg' }], foto: [], roteiro: [], trilha: [], design: [] },
}));
const tela = (page: Page) => page.getByRole('dialog', { name: 'Votação do Lanterninha de Ouro' });
const botao = (page: Page, name: string) => tela(page).getByRole('button', { name, exact: true });
const naTela = (page: Page) => tela(page).locator('.vtfavcard[data-on] img');

/** Vota em fotografia e, se pedir, na decepção, e envia. */
async function votar(page: Page, app: { abrir(f: SavedFilm[]): Promise<void>; aba(n: 'home'): Promise<void> }, decepcao = true) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/ouro-2026.json', (r) => r.fulfill({ json: LISTA }));
  await app.abrir(VISTOS);
  await app.aba('home');
  await botaoVotar(page);
  await tela(page).getByRole('button', { name: /^Filme 1/ }).click();
  await botao(page, 'Próxima').click();
  for (let i = 0; i < 4; i++) await botao(page, 'Pular esta categoria').click();
  if (decepcao) { await tela(page).getByRole('button', { name: /^Filme 2/ }).click(); await botao(page, 'Próxima').click(); } else await botao(page, 'Pular esta categoria').click();
  for (let i = 0; i < 8; i++) await botao(page, 'Pular esta categoria').click();
  await botao(page, 'Enviar meus votos').click();
}
async function botaoVotar(page: Page) {
  await page.getByRole('button', { name: 'Votar', exact: true }).click();
  await botao(page, 'Votar').click();
  await botao(page, 'Entendi, vamos lá').click();
}
const medida = (page: Page) => naTela(page).evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight]);

test('no celular: os três estilos, a decepção liga e desliga, e baixa a imagem certa', async ({ app, page }) => {
  
  await votar(page, app);
  await botao(page, 'Ver meus favoritos').click();
  await expect(tela(page).getByRole('heading', { name: 'Seus favoritos' })).toBeVisible();
  await expect(naTela(page)).toBeVisible();
  expect(await medida(page)).toEqual([1080, 1920]); // o tamanho dos stories e do status
  const comDecepcao = await naTela(page).getAttribute('src');
  await expect(tela(page).locator('.vtfavcard img')).toHaveCount(3);

  const troca = tela(page).getByRole('switch', { name: 'Mostrar a decepção' });
  await expect(troca).toHaveAttribute('aria-checked', 'true');
  await troca.click();
  await expect(troca).toHaveAttribute('aria-checked', 'false');
  await expect(naTela(page)).not.toHaveAttribute('src', comDecepcao!);
  await troca.click();
  await expect(naTela(page)).toHaveAttribute('src', comDecepcao!); // a de antes, sem fazer de novo

  for (const [nome, arquivo] of [['Envelope', 'envelope'], ['Lanterna', 'lanterna']]) {
    await tela(page).getByRole('radio', { name: nome }).click();
    await expect(tela(page).getByRole('radio', { name: nome })).toHaveAttribute('aria-checked', 'true');
    await expect(naTela(page)).toBeInViewport({ ratio: 0.99 });
    const baixou = page.waitForEvent('download');
    await botao(page, 'Baixar imagem').click();
    const f = await baixou;
    expect(f.suggestedFilename()).toBe(`lanterninha-favoritos-2026-${arquivo}.jpg`);
    expect(readFileSync(await f.path()).length).toBeGreaterThan(20_000);
  }
  await expect(botao(page, 'Compartilhar')).toBeInViewport({ ratio: 0.99 });

  // O voltar sai da imagem para o fim, e não da votação
  await page.goBack();
  await expect(tela(page).getByRole('heading', { name: /você votou/ })).toBeVisible();
});

test('os Créditos usam uma cena do filme; sem nenhuma, a imagem sai com o pôster', async ({ app, page }) => {
  let cenas: string[] = ['/cena.jpg'];
  const pedidas: string[] = [];
  await page.route('**/api/images?*', (r) => r.fulfill({ json: { backdrops: cenas } }));
  page.on('request', (r) => { if (r.url().includes('/w1280/cena.jpg')) pedidas.push(r.url()); });
  await votar(page, app);
  await botao(page, 'Ver meus favoritos').click();
  await expect(naTela(page)).toBeVisible();
  expect(pedidas).toHaveLength(1);

  cenas = [];
  await page.reload();
  await app.aba('home');
  await page.getByRole('button', { name: 'Ver ou mudar meus votos' }).click();
  await botao(page, 'Ver meus favoritos').click();
  await expect(naTela(page)).toBeVisible();
  expect(pedidas).toHaveLength(1);
});

test('quem já votou abre pelos votos; sem voto na decepção, não há o que desligar', async ({ app, page }) => {
  await votar(page, app, false);
  await botao(page, 'Voltar ao início').click();
  await page.getByRole('button', { name: 'Ver ou mudar meus votos' }).click();
  await botao(page, 'Ver meus favoritos').click();
  await expect(naTela(page)).toBeVisible();
  await expect(tela(page).getByRole('switch')).toHaveCount(0);
  await botao(page, 'Voltar').click();
  await expect(tela(page).getByRole('heading', { name: 'Seus votos' })).toBeVisible();
});

test('mudou o voto: a imagem só muda depois de salvar', async ({ app, page }) => {
  await votar(page, app);
  await botao(page, 'Ver meus favoritos').click();
  await expect(naTela(page)).toBeVisible();
  await botao(page, 'Voltar').click();
  await botao(page, 'Mudar meus votos').click();
  await tela(page).getByRole('button', { name: /Melhor fotografia/ }).click();
  await tela(page).getByRole('button', { name: /^Filme 3/ }).click();
  await tela(page).getByRole('button', { name: '2º lugar: Filme 3' }).click();
  await botao(page, 'Pronto').click();
  await expect(botao(page, 'Ver meus favoritos')).toHaveCount(0);
  await botao(page, 'Salvar mudanças').click();
  await botao(page, 'Ver meus favoritos').click();
  await expect(naTela(page)).toBeVisible();
});

for (const [nome, width, height] of [['pequeno', 360, 640], ['alto', 412, 915]] as const) {
  test(`cabe na tela: celular ${nome}`, async ({ app, page }) => {
    await page.setViewportSize({ width, height });
    await votar(page, app);
    await expect(botao(page, 'Voltar ao início')).toBeInViewport({ ratio: 0.99 });
    await botao(page, 'Ver meus favoritos').click();
    await expect(naTela(page)).toBeInViewport({ ratio: 0.99 });
    for (const b of ['Compartilhar', 'Baixar imagem']) await expect(botao(page, b)).toBeInViewport({ ratio: 0.99 });
  });
}

test.describe('no computador', () => {
  test.use({ viewport: { width: 1366, height: 650 }, isMobile: false, hasTouch: false, permissions: ['clipboard-read', 'clipboard-write'] });
  test('baixa e copia', async ({ app, page }) => {
    await votar(page, app);
    await botao(page, 'Ver meus favoritos').click();
    await expect(naTela(page)).toBeInViewport({ ratio: 0.99 });
    await expect(botao(page, 'Baixar imagem')).toBeInViewport({ ratio: 0.99 });
    await tela(page).getByRole('radio', { name: 'Envelope' }).click();
    await expect(naTela(page)).toBeInViewport({ ratio: 0.99 });
    await botao(page, 'Copiar imagem').click();
    await expect(tela(page).getByText('Imagem copiada')).toBeVisible();
    expect(await page.evaluate(async () => (await navigator.clipboard.read())[0].types)).toContain('image/png');
  });
});
