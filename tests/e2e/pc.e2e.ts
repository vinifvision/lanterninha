// O app no computador: a barra de cima no lugar da flutuante, tudo com a mesma largura e as folhas em janelas.
import { expect, test } from './app';

const FILMES = [
  // Sempre no ano de hoje: com data fixa, o cartão "Seu ano" some na virada do ano
  { id: 77, t: 'Coraline', y: '2009', s: 4, d: `${new Date().getFullYear()}-01-01`, note: 'Gostei muito.' },
  { id: 1, t: 'Bacurau', y: '2019', st: 'want' as const },
];
const LISTA = Array.from({ length: 20 }, (_, i) => ({ id: 500 + i, title: `Filme ${i + 1}`, original: '', year: '2020', poster: `/f${i}.jpg` }));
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

test('página do filme: pôster na esquerda, a sua nota no meio e a galera na direita', async ({ app, page }) => {
  await app.abrir(FILMES);
  await app.aba('prof');
  await page.getByRole('button', { name: /^Coraline/ }).first().click();
  const x = async (sel: string) => (await page.locator(sel).first().boundingBox())!.x;
  await expect(page.locator('.fpside .fposter2')).toBeVisible();
  await expect(page.locator('.ecard')).toBeVisible();
  // O nome do diretor é um botão, mas tem que parecer texto (sem o fundo padrão do navegador)
  await expect(page.locator('.ft .dir button')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  expect(await x('.fpside')).toBeLessThan(await x('.fpmain .mr'));
  expect(await x('.fpmain .mr')).toBeLessThan(await x('.fpaside .ecard'));
});

test('dar a nota: o mouse mostra a nota antes do clique, e só o clique vale', async ({ app, page }) => {
  await app.abrir(FILMES);
  await app.aba('lib');
  await page.getByRole('button', { name: 'Ver hoje' }).click();
  await page.locator('#arate').click();
  const estrelas = page.getByRole('slider', { name: 'Sua nota' });
  const { width, height } = (await estrelas.boundingBox())!;
  await estrelas.hover({ position: { x: (width * 4.5) / 5 - 4, y: height / 2 } });
  await expect(page.locator('#dnum')).toHaveText('4,5');
  await expect(page.locator('#dok')).toBeDisabled();
  await page.locator('.ntit').hover();
  await expect(page.locator('.nword')).toHaveText('Clique nas estrelas');
  await app.nota(3);
  await page.locator('.ntit').hover();
  await expect(page.locator('#dnum')).toHaveText('3');
  await expect(page.locator('#dok')).toBeEnabled();
  await expect(page.locator('#dok')).toBeInViewport();
});

test('fileira de filmes: uma linha só, e as setas passam os pôsteres', async ({ app, page }) => {
  await app.abrir(FILMES);
  await page.route('**/api/**', (r) => (r.request().url().includes('trending') ? r.fulfill({ json: { results: LISTA } }) : r.fallback()));
  await page.reload();
  await app.aba('home');
  const fila = page.locator('.shelf', { hasText: 'Em alta na semana' });
  await expect(fila.locator('.hp')).toHaveCount(21); // 20 filmes e o "Ver todos"
  const tops = await fila.locator('.hp').evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size);
  expect(tops, 'todos na mesma linha').toBe(1);

  const volta = fila.getByRole('button', { name: /^Voltar a fileira/ });
  const avanca = fila.getByRole('button', { name: /^Avançar a fileira/ });
  await expect(volta).toBeDisabled();
  await avanca.click();
  await expect(volta).toBeEnabled();
  await expect(fila.getByRole('button', { name: 'Filme 1', exact: true })).not.toBeInViewport();
  // Cliques seguidos, sem esperar a fileira parar: cada um tem que contar (21 pôsteres, 4 ou mais por vez)
  for (let i = 0; i < 5 && (await avanca.isEnabled()); i++) await avanca.click({ timeout: 1000 }).catch(() => null);
  await expect(avanca).toBeDisabled();
});


test('botões no pôster: Quero ver guarda, tocar de novo tira, e Já vi marca', async ({ app, page }) => {
  await page.route('**/api/**', (r) => (r.request().url().includes('trending') ? r.fulfill({ json: { results: LISTA } }) : r.fallback()));
  await app.abrir(FILMES);
  await app.aba('home');
  const fila = page.locator('.shelf', { hasText: 'Em alta na semana' });
  const poster = fila.locator('.pa').first();
  await poster.hover();
  await poster.getByRole('button', { name: 'Pôr no Quero ver: Filme 1' }).click();
  expect(await app.salvo('Filme 1')).toMatchObject({ st: 'want' });
  await poster.getByRole('button', { name: 'Tirar do Quero ver: Filme 1' }).click();
  expect(await app.salvo('Filme 1')).toBeUndefined();
  await poster.getByRole('button', { name: 'Já vi Filme 1' }).click();
  await expect(page.getByText('Marcado como visto')).toBeVisible();
  expect(await app.salvo('Filme 1')).toMatchObject({ st: 'seen' });
  // Já visto: os atalhos saem, porque marcar de novo apagaria a data
  await expect(poster.locator('.pabar')).toHaveCount(0);
});

test('botões no pôster: filme que ainda não estreou não pode ser marcado como visto', async ({ app, page }) => {
  await page.route('**/api/**', async (r) => {
    const url = r.request().url();
    if (url.includes('trending')) return r.fulfill({ json: { results: LISTA } });
    if (url.includes('/api/movie')) return r.fulfill({ json: { overview: '', runtime: 0, release: '2999-01-01', genres: [], director: '', directors: [], backdrop: '', cast: [], trailer: '', providers: { stream: [], rent: [], buy: [] } } });
    return r.fallback();
  });
  await app.abrir(FILMES);
  await app.aba('home');
  const poster = page.locator('.shelf', { hasText: 'Em alta na semana' }).locator('.pa').first();
  await poster.hover();
  await poster.getByRole('button', { name: 'Já vi Filme 1' }).click();
  await expect(poster.getByText('Ainda não estreou')).toBeVisible();
  expect(await app.salvo('Filme 1')).toBeUndefined();
});

test('Início: o destaque troca de filme, e os amigos ficam ao lado das fileiras', async ({ app, page }) => {
  const nota = (id: number, t: string, s: number) => ({ id, t, y: '2020', s });
  await app.abrir(FILMES, { amigos: { Bia: [nota(901, 'Farol', 5), nota(902, 'Trem', 4.5), nota(903, 'Rede', 4)], Caio: [nota(901, 'Farol', 4.5), nota(902, 'Trem', 4)] } });
  await app.aba('home');
  const destaque = page.getByRole('region', { name: 'Seus amigos amaram' });
  const titulo = destaque.getByRole('heading', { level: 1 });
  await expect(titulo).toBeVisible();
  const antes = await titulo.textContent();
  await destaque.locator('.v2stagef:not([aria-current=true])').first().click();
  await expect(titulo).not.toHaveText(antes!);
  expect((await destaque.boundingBox())!.y).toBe(0); // começa no topo da janela, por trás da barra
  await expect(page.locator('.hmposts .v2post').first()).toBeVisible();
});

test('Ver todos: a grade usa a largura toda, com pôsteres do tamanho certo', async ({ app, page }) => {
  await page.route('**/api/**', (r) => (r.request().url().includes('trending') ? r.fulfill({ json: { results: LISTA } }) : r.fallback()));
  await app.abrir(FILMES);
  await app.aba('home');
  await page.getByRole('button', { name: 'Ver todos: Em alta na semana' }).first().click();
  const capa = page.locator('.ui-pgrid .ui-poster').first();
  await expect(capa).toBeVisible();
  const { width } = (await capa.boundingBox())!;
  expect(width).toBeGreaterThanOrEqual(150);
  expect(width).toBeLessThan(200);
});

test('Início: o destaque passa sozinho quando a barrinha enche, e espera com o mouse em cima', async ({ app, page }) => {
  const nota = (id: number, t: string, s: number) => ({ id, t, y: '2020', s });
  await app.abrir(FILMES, { amigos: { Bia: [nota(901, 'Farol', 5), nota(902, 'Trem', 4.5), nota(903, 'Rede', 4)], Caio: [nota(901, 'Farol', 4.5), nota(902, 'Trem', 4)] } });
  await page.addStyleTag({ content: '.autobar { animation-duration: 1.5s !important }' }); // sem esperar os 8 segundos de verdade
  await app.aba('home');
  const titulo = page.getByRole('region', { name: 'Seus amigos amaram' }).getByRole('heading', { level: 1 });
  const primeiro = (await titulo.textContent())!;
  await expect(titulo).not.toHaveText(primeiro, { timeout: 4000 });

  await titulo.hover();
  const parado = (await titulo.textContent())!;
  await page.waitForTimeout(2500);
  await expect(titulo).toHaveText(parado);
  await page.mouse.move(5, 300);
  await expect(titulo).not.toHaveText(parado, { timeout: 4000 });
});

test('Quero ver: clicar num pôster da grade traz o filme para a frente, e clicar de novo abre', async ({ app, page }) => {
  await app.abrir([
    { id: 1, t: 'Bacurau', y: '2019', st: 'want' },
    { id: 2, t: 'Aquarius', y: '2016', st: 'want' },
    { id: 3, t: 'Duna', y: '2021', st: 'want' },
  ]);
  await app.aba('lib');
  const grade = page.locator('.qvmain .ui-pcell');
  await expect(grade).toHaveCount(3);
  const outro = page.locator('.qvmain .ui-pcell:not(.cur)').last();
  const nome = (await outro.locator('img').getAttribute('alt'))!;
  await outro.click();
  const atual = page.locator('.qvmain .ui-pcell.cur');
  await expect(atual.locator('img')).toHaveAttribute('alt', nome);
  await expect(page.locator('.v2card.top')).toContainText(nome);
  await atual.click();
  await expect(page.locator('.ft')).toContainText(nome);
});

test('Você: a engrenagem fica no perfil (e só ali), com Top 4 e Seu ano lado a lado', async ({ app, page }) => {
  await app.abrir(FILMES);
  await app.aba('prof');
  await expect(page.locator('#cfg')).toHaveCount(1);
  await expect(page.locator('.pfhead #cfg')).toBeVisible();
  const top4 = (await page.locator('.pfcols > :first-child').boundingBox())!;
  const ano = (await page.locator('.v2year').boundingBox())!;
  expect(ano.x).toBeGreaterThanOrEqual(top4.x + top4.width);
  await page.locator('#cfg').click();
  await expect(page.locator('.ov')).toBeVisible();
});

test('Diário: mês na esquerda, e na linha o trecho da review e as estrelas', async ({ app, page }) => {
  await app.abrir(FILMES);
  await app.aba('prof');
  await page.locator('.v2links').getByRole('button', { name: /Diário/ }).click();
  const linha = page.locator('.dlist .ui-frow').first();
  await expect(linha.locator('q')).toHaveText('Gostei muito.');
  await expect(linha.locator('.stars')).toBeVisible();
  const mes = (await page.locator('.v2mh').first().boundingBox())!;
  expect((await linha.boundingBox())!.x).toBeGreaterThan(mes.x + mes.width);
});

test('Buscar: os resultados viram cartões lado a lado', async ({ app, page }) => {
  await page.route('**/api/search**', (r) => r.fulfill({ json: { results: LISTA } }));
  await app.abrir(FILMES);
  await app.aba('search');
  await page.locator('.v2find input').fill('filme');
  const linhas = page.locator('.v2slist .ui-frow');
  await expect(linhas.nth(1)).toBeVisible();
  const [a, b] = [(await linhas.nth(0).boundingBox())!, (await linhas.nth(1).boundingBox())!];
  expect(b.y).toBe(a.y);
  expect(b.x).toBeGreaterThan(a.x);
});

test('Seu ano: no Do contra, o pôster é pequeno e as notas ficam ao lado dele', async ({ app, page }) => {
  await page.route('**/api/movie**', (r) => r.fulfill({ json: {
    overview: '', runtime: 100, release: '2009-02-06', genres: [], director: '', directors: [], backdrop: '', cast: [], trailer: '', vote: 2, providers: { stream: [], rent: [], buy: [] },
  } }));
  await app.abrir([{ id: 77, t: 'Coraline', y: '2009', s: 5, d: `${new Date().getFullYear()}-01-10` }]);
  await app.aba('prof');
  await page.locator('.v2year').click();
  await page.locator('.v2yvs').scrollIntoViewIfNeeded();
  const poster = (await page.locator('.v2yvsp').boundingBox())!;
  const notas = (await page.locator('.v2yvsn').boundingBox())!;
  expect(poster.width).toBeLessThanOrEqual(180);
  expect(notas.x).toBeGreaterThanOrEqual(poster.x + poster.width);
});
