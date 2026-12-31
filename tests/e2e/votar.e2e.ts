// Lanterninha de Ouro: vota do começo ao fim, como uma pessoa faria.
import type { Page } from '@playwright/test';
import { expect, test, type SavedFilm } from './app';

// Dois de 2026 (um brasileiro), um que estreou aqui em 2026 mas é de 2025 lá fora, e antigos para completar os 5 vistos
const VISTOS: SavedFilm[] = [
  { id: 1, t: 'Maré Baixa', y: '2026', s: 5 }, { id: 2, t: 'Noite em Kiruna', y: '2025', s: 4 }, { id: 3, t: 'Linha 9', y: '2026', st: 'seen' },
  { id: 4, t: 'Antigo A', y: '2001', s: 3 }, { id: 5, t: 'De 2025 mesmo', y: '2025', s: 5 },
];
const pessoa = (id: number, name: string, gender = '') => ({ id, name, photo: '', gender, character: '' });
const TMDB: Record<string, { filme: object; creditos: object }> = Object.fromEntries([
  [1, '2026-03-05', '2026-03-05', true], [2, '2025-09-01', '2026-01-22', false], [3, '2026-06-01', '2026-06-11', false], [5, '2025-05-01', '2025-06-01', false], [8, '2026-08-20', '2026-08-20', true],
].map(([id, release, releaseBR, brazilian]) => [String(id), {
  filme: { release, releaseBR, brazilian, genres: [], cast: [], providers: {} },
  creditos: { cast: [pessoa(Number(id) * 10, `Atriz ${id}`, 'f'), pessoa(Number(id) * 10 + 1, `Ator ${id}`, 'm')], heads: { dir: [pessoa(Number(id) * 10 + 2, `Diretora ${id}`)], foto: [pessoa(99, 'Clara Dias')], roteiro: [], trilha: [], design: [] } },
}]));

// A lista fixa de verdade muda; nos testes ela tem só dois filmes, e um deles ninguém viu ainda
const LISTA = [1, 7].map((id) => ({
  film: { id, t: id === 1 ? 'Maré Baixa' : 'Farol Aceso', y: '2026', img: `/a${id}.jpg` }, brazilian: id === 1,
  cast: [pessoa(id * 10, `Atriz ${id}`, 'f'), pessoa(id * 10 + 1, `Ator ${id}`, 'm')],
  heads: { dir: [pessoa(id * 10 + 2, `Diretora ${id}`)], foto: [pessoa(99, 'Clara Dias')], roteiro: [], trilha: [], design: [] },
  ...(id === 7 ? { cats: ['roubado'], cinema: 'Ficou 15 dias no cinema' } : {}),
}));
async function tmdb(page: Page) {
  await page.route('**/ouro-2026.json', (r) => r.fulfill({ json: LISTA }));
  await page.route('**/api/movie?*', (r) => r.fulfill({ json: TMDB[new URL(r.request().url()).searchParams.get('id')!]?.filme ?? {} }));
  await page.route('**/api/credits?*', (r) => r.fulfill({ json: TMDB[new URL(r.request().url()).searchParams.get('id')!]?.creditos ?? {} }));
  await page.route('**/api/search?*', (r) => r.fulfill({ json: { results: new URL(r.request().url()).searchParams.has('type') ? [] : [{ id: 8, title: 'Sal e Cinza', original: '', year: '2026', poster: '' }] } }));
}
const tela = (page: Page) => page.getByRole('dialog', { name: 'Votação do Lanterninha de Ouro' });
const guardados = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('__db')!).ouro || []) as { category: string; film_id: number; place: number; person_id: number | null }[]);
const proxima = (page: Page) => tela(page).getByRole('button', { name: 'Próxima' }).click();
const pular = (page: Page) => tela(page).getByRole('button', { name: 'Pular esta categoria' }).click();
async function entrar(page: Page) {
  await page.getByRole('button', { name: 'Votar', exact: true }).click();
  await tela(page).getByRole('button', { name: 'Votar', exact: true }).click();
  await tela(page).getByRole('button', { name: 'Entendi, vamos lá' }).click();
}

test('vota, sai no meio sem perder, envia e muda depois', async ({ app, page }) => {
  test.slow(); // passa pelas cenas de verdade
  await tmdb(page);
  await app.abrir(VISTOS);
  await app.aba('home');
  await entrar(page);

  // Fotografia: só o que estreou aqui em 2026. Primeiro os vistos, da maior nota para a menor, e no fim o resto da lista fixa
  await expect(tela(page).getByRole('heading', { name: 'Melhor fotografia' })).toBeVisible();
  const filmes = tela(page).getByRole('group', { name: 'Filmes' }).locator('[aria-pressed=false]');
  await expect(filmes).toHaveCount(4);
  await expect(filmes.first()).toHaveAccessibleName('Maré Baixa, sua nota 5');
  await expect(tela(page).getByRole('heading', { name: 'Você viu' })).toBeVisible();
  await expect(tela(page).getByRole('heading', { name: 'Outros de 2026' })).toBeVisible();
  await filmes.first().click();
  await expect(tela(page).getByText('Fotografia de Clara Dias')).toBeVisible();
  await proxima(page);

  // Roteiro: "Vi outro" acha um filme que não estava na lista, e ele entra nos vistos
  await tela(page).getByRole('button', { name: 'Procurar outro filme que você viu' }).click();
  await page.getByRole('textbox', { name: 'Nome do filme' }).fill('sal e');
  await page.getByRole('button', { name: /Sal e Cinza/ }).click();
  await tela(page).getByRole('button', { name: 'Já vi', exact: true }).click();
  await expect(tela(page).locator('.vtname')).toContainText('Sal e Cinza');
  expect((await app.salvo('Sal e Cinza'))?.st).toBe('seen');

  // Fechou o app no meio: o que escolheu continua lá
  await page.reload();
  await app.aba('home');
  await entrar(page);
  await expect(tela(page).locator('.vtname')).toContainText('Maré Baixa');

  for (let i = 0; i < 7; i++) await (i < 2 ? proxima(page) : pular(page)); // até melhor atriz
  await expect(tela(page).getByRole('heading', { name: 'Melhor atriz' })).toBeVisible();
  await tela(page).getByRole('button', { name: 'Atriz 2, Noite em Kiruna' }).click();
  await proxima(page);
  for (let i = 0; i < 4; i++) await pular(page); // ator, animação, direção e roubado do cinema

  // Nacional: só os brasileiros
  await expect(tela(page).getByRole('group', { name: 'Filmes' }).locator('[aria-pressed=false]')).toHaveCount(2);
  await pular(page);
  await pular(page);

  await expect(tela(page).getByRole('heading', { name: 'Seus votos' })).toBeVisible();
  expect(await guardados(page)).toHaveLength(0); // nada vale antes de enviar
  await tela(page).getByRole('button', { name: 'Enviar meus votos' }).click();
  await expect(tela(page).getByRole('heading', { name: /você votou/ })).toBeVisible();
  await expect(tela(page).getByText('Dá para mudar seus votos até 15/01.')).toBeVisible();
  expect((await guardados(page)).map((v) => [v.category, v.film_id, v.person_id])).toEqual([['foto', 1, null], ['roteiro', 8, null], ['atriz', 2, 20]]);

  // As cenas já passaram inteiras uma vez: daqui em diante, sem movimento, para o teste não demorar
  await page.emulateMedia({ reducedMotion: 'reduce' });

  // O cartão muda, e dá para trocar um voto só
  await tela(page).getByRole('button', { name: 'Voltar ao início' }).click();
  await page.getByRole('button', { name: 'Ver ou mudar meus votos' }).click();
  await expect(tela(page).getByRole('button', { name: 'Ver meus favoritos' })).toBeVisible();
  await tela(page).getByRole('button', { name: /Melhor fotografia/ }).click();
  await tela(page).getByRole('button', { name: /^Linha 9/ }).click(); // entra em 2º
  await tela(page).getByRole('button', { name: '2º lugar: Linha 9' }).click(); // e vira o 1º
  await tela(page).getByRole('button', { name: 'Pronto' }).click();
  await expect(tela(page).getByRole('button', { name: /Melhor fotografia/ })).toContainText('2º Maré Baixa');
  await expect(tela(page).getByText('ainda não enviou as mudanças')).toBeVisible();
  await tela(page).getByRole('button', { name: 'Salvar mudanças' }).click();
  await expect(tela(page).getByRole('heading', { name: /você votou/ })).toBeVisible();
  expect((await guardados(page)).filter((v) => v.category === 'foto').map((v) => [v.place, v.film_id])).toEqual([[1, 3], [2, 1]]);

  // Refazer do zero: começa sem nenhum voto, mas os enviados valem até enviar de novo
  await tela(page).getByRole('button', { name: 'Mudar meus votos' }).click();
  await tela(page).getByRole('button', { name: 'Votar tudo de novo' }).click();
  await expect(tela(page).getByRole('heading', { name: 'Melhor fotografia' })).toBeVisible();
  await expect(tela(page).locator('[aria-pressed=true]')).toHaveCount(0);
  expect(await guardados(page)).toHaveLength(4);
  await tela(page).getByRole('button', { name: 'Voltar', exact: true }).click();
  await expect(tela(page).getByText('Sem voto')).toHaveCount(14);
  await tela(page).getByRole('button', { name: 'Descartar mudanças' }).click();
  await expect(tela(page).getByText('Sem voto')).toHaveCount(11);

  // E até o fim: o que vale passa a ser só o voto novo
  await tela(page).getByRole('button', { name: 'Votar tudo de novo' }).click();
  await tela(page).getByRole('button', { name: /^Linha 9/ }).click();
  await tela(page).getByRole('button', { name: 'Próxima' }).click();
  for (let i = 0; i < 13; i++) await tela(page).getByRole('button', { name: 'Pular esta categoria' }).click();
  await tela(page).getByRole('button', { name: 'Salvar mudanças' }).click();
  await expect(tela(page).getByRole('heading', { name: /você votou/ })).toBeVisible();
  expect((await guardados(page)).map((v) => [v.category, v.film_id])).toEqual([['foto', 3]]);
});

test('filme que você não marcou como visto pergunta antes de votar', async ({ app, page }) => {
  await tmdb(page);
  await app.abrir(VISTOS);
  await app.aba('home');
  await entrar(page);
  const farol = tela(page).getByRole('button', { name: /^Farol Aceso/ });
  const aviso = tela(page).getByRole('alertdialog', { name: 'Você já viu esse filme?' });
  const vistos = () => page.evaluate(() => JSON.stringify(localStorage).includes('Farol Aceso'));

  // "Ainda não" e o voltar fecham sem votar e sem marcar nada
  await farol.click();
  await expect(aviso).toContainText('Farol Aceso');
  await aviso.getByRole('button', { name: 'Ainda não' }).click();
  await expect(aviso).toHaveCount(0);
  await farol.click();
  await page.goBack();
  await expect(aviso).toHaveCount(0);
  await expect(farol).toHaveAttribute('aria-pressed', 'false');
  expect(await vistos()).toBe(false);

  // "Já vi" marca e vota, e o filme continua no mesmo lugar da lista
  await farol.click();
  await aviso.getByRole('button', { name: 'Já vi' }).click();
  await expect(farol).toHaveAttribute('aria-pressed', 'true');
  expect(await vistos()).toBe(true);
  await expect(tela(page).getByRole('group', { name: 'Filmes' }).locator('[aria-pressed]').last()).toHaveAccessibleName(/^Farol Aceso/);

  // Agora já é visto: tirar e pôr o voto não pergunta mais
  await farol.click();
  await farol.click();
  await expect(aviso).toHaveCount(0);
  await expect(farol).toHaveAttribute('aria-pressed', 'true');

  // No diário ele fica em "Sem data", e não como visto hoje
  const voltar = tela(page).getByRole('button', { name: 'Voltar', exact: true });
  await voltar.click();
  await voltar.click();
  await app.aba('prof');
  await page.locator('.v2links').getByRole('button', { name: /Diário/ }).click();
  await expect(page.getByText('Sem data')).toBeVisible();
  await expect(page.getByText('Farol Aceso').first()).toBeVisible();
});

test('top 3: a ordem dos toques é a ordem dos lugares, a quarta escolha avisa, e a decepção é uma só', async ({ app, page }) => {
  await tmdb(page);
  await app.abrir([...VISTOS, { id: 7, t: 'Farol Aceso', y: '2026', s: 2 }]);
  await app.aba('home');
  await page.getByRole('button', { name: 'Votar', exact: true }).click();
  await tela(page).getByRole('button', { name: 'Votar', exact: true }).click();
  await expect(tela(page).getByText('5pontos')).toBeVisible();
  await page.goBack(); // o voltar sai da explicação para a abertura, sem fechar a votação
  await expect(tela(page).getByRole('heading', { name: /melhor filme de/ })).toBeVisible();
  await tela(page).getByRole('button', { name: 'Votar', exact: true }).click();
  await tela(page).getByRole('button', { name: 'Entendi, vamos lá' }).click();

  const lista = tela(page).getByRole('group', { name: 'Filmes' });
  for (const nome of [/^Linha 9/, /^Maré Baixa/, /^Noite em Kiruna/]) await lista.getByRole('button', { name: nome }).click();
  await expect(tela(page).locator('.vtslot.p1')).toContainText('Linha 9');
  await expect(tela(page).locator('.vtslot.p2')).toContainText('Maré Baixa');
  await expect(tela(page).locator('.vtslot.p3')).toContainText('Noite em Kiruna');

  // Em cima do botão, nenhuma frase: só o aviso, quando tenta um quarto
  await expect(tela(page).locator('.vtvote footer')).toHaveText('Próxima');
  await lista.getByRole('button', { name: /^Farol Aceso/ }).click();
  const aviso = tela(page).getByRole('alert');
  await expect(aviso).toContainText('Você já escolheu 3');
  await expect(aviso).toBeInViewport({ ratio: 1 });
  await expect(lista.locator('[aria-pressed=true]')).toHaveCount(3);
  await tela(page).getByRole('button', { name: /Procurar outro filme/ }).click();
  await expect(page.getByRole('textbox', { name: 'Nome do filme' })).toHaveCount(0);

  await tela(page).getByRole('button', { name: '3º lugar: Noite em Kiruna' }).click();
  await expect(tela(page).locator('.vtslot.p1')).toContainText('Noite em Kiruna');
  await lista.getByRole('button', { name: /^Linha 9/ }).click(); // tirou o do meio: o último sobe
  await expect(tela(page).locator('.vtslot.p2')).toContainText('Maré Baixa');
  await proxima(page);
  await expect(tela(page).getByRole('heading', { name: 'Melhor roteiro' })).toBeVisible();
  await expect(tela(page).locator('.vtpaper')).toHaveCount(1); // três escolhas, um ingresso

  for (let i = 0; i < 4; i++) await pular(page);
  await lista.getByRole('button', { name: /^Linha 9/ }).click();
  await lista.getByRole('button', { name: /^Maré Baixa/ }).click();
  await expect(lista.locator('[aria-pressed=true]')).toHaveCount(1);
  await expect(tela(page).locator('.vtslot')).toHaveCount(1);
});

test('roubado do cinema: só os filmes da lista, e diz quanto passou no cinema', async ({ app, page }) => {
  await tmdb(page);
  await app.abrir(VISTOS);
  await app.aba('home');
  await entrar(page);
  for (let i = 0; i < 6; i++) await pular(page);
  await expect(tela(page).getByRole('heading', { name: 'Melhor terror' })).toBeVisible();
  await expect(tela(page).getByText('Você ainda não marcou um terror de 2026')).toBeVisible();
  await expect(tela(page).getByRole('button', { name: /Procurar outro filme/ })).toBeVisible();
  for (let i = 0; i < 5; i++) await pular(page);
  await expect(tela(page).getByRole('heading', { name: 'Roubado do cinema' })).toBeVisible();
  await expect(tela(page).getByRole('button', { name: /Procurar outro filme/ })).toHaveCount(0);
  await expect(tela(page).getByRole('group', { name: 'Filmes' }).locator('[aria-pressed]')).toHaveCount(1);
  await tela(page).getByRole('button', { name: /^Farol Aceso/ }).click();
  await tela(page).getByRole('button', { name: 'Já vi', exact: true }).click();
  await expect(tela(page).getByText('Ficou 15 dias no cinema')).toBeVisible();
});

test('o voltar anda um passo de cada vez e sai da votação no fim', async ({ app, page }) => {
  await tmdb(page);
  await app.abrir(VISTOS);
  await app.aba('home');
  await entrar(page);
  await pular(page);
  await tela(page).getByRole('button', { name: 'Procurar outro filme que você viu' }).click();
  await tela(page).getByRole('button', { name: 'Fechar a busca' }).click();
  await expect(tela(page).getByRole('heading', { name: 'Melhor roteiro' })).toBeVisible();
  const voltar = tela(page).getByRole('button', { name: 'Voltar', exact: true });
  await voltar.click();
  await expect(tela(page).getByRole('heading', { name: 'Melhor fotografia' })).toBeVisible();
  await voltar.click();
  await expect(tela(page).getByRole('heading', { name: /melhor filme de/ })).toBeVisible();
  await voltar.click();
  await expect(tela(page)).toHaveCount(0);
});

test('com menos de 5 filmes vistos, a abertura explica e não deixa votar', async ({ app, page }) => {
  await tmdb(page);
  await app.abrir(VISTOS.slice(0, 3));
  await app.aba('home');
  await page.getByRole('button', { name: 'Votar', exact: true }).click();
  await expect(tela(page).getByText('Faltam 2.')).toBeVisible();
  await expect(tela(page).getByRole('button', { name: 'Votar', exact: true })).toHaveCount(0);
});

test('sem conta, a abertura leva para criar conta ou para entrar', async ({ app, page }) => {
  await tmdb(page);
  await app.abrir(VISTOS);
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('__db')!); d.session = null; localStorage.setItem('__db', JSON.stringify(d)); });
  await page.reload();
  await app.aba('home');
  await page.getByRole('button', { name: 'Votar', exact: true }).click();
  await expect(tela(page).getByRole('button', { name: 'Já tenho conta' })).toBeInViewport({ ratio: 1 });
  await tela(page).getByRole('button', { name: 'Criar conta para votar' }).click();
  await expect(tela(page)).toHaveCount(0);
  await expect(page.locator('#suform')).toBeVisible();
});

test('o voto entra no envelope antes da próxima categoria, e nada se perde no caminho', async ({ app, page }) => {
  await tmdb(page);
  await app.abrir(VISTOS);
  await app.aba('home');
  await entrar(page);
  await tela(page).getByRole('button', { name: /^Maré Baixa/ }).click();
  await expect(tela(page).locator('.vtslot.p1')).toHaveAttribute('data-fly', 'true');
  await proxima(page);
  await expect(tela(page).locator('.vtslip')).toContainText('Melhor fotografia');
  await page.goBack(); // voltar no meio da cena não atrapalha
  await expect(tela(page).getByRole('heading', { name: 'Melhor roteiro' })).toBeVisible();
  await expect(tela(page).locator('.vtslip')).toHaveCount(0);
  await expect(tela(page).locator('.vtpaper')).toHaveCount(1);

  // Maior decepção é só da pessoa: não vira ingresso nem entra no envelope
  for (let i = 0; i < 4; i++) await pular(page);
  await expect(tela(page).getByRole('heading', { name: 'Maior decepção' })).toBeVisible();
  await tela(page).getByRole('button', { name: /^Linha 9/ }).click();
  await proxima(page);
  await expect(tela(page).getByRole('heading', { name: 'Melhor terror' })).toBeVisible();
  await expect(tela(page).locator('.vtpaper')).toHaveCount(1);
});

test('música e efeitos desligam separados, e o aparelho lembra', async ({ app, page }) => {
  const sons: string[] = [];
  page.on('request', (r) => { if (r.url().endsWith('.mp3')) sons.push(r.url()); });
  const musicas = () => sons.filter((s) => s.includes('/fundo')).length;
  await tmdb(page);
  await app.abrir(VISTOS);
  await app.aba('home');
  expect(sons).toHaveLength(0); // só baixa quem abre a votação
  await entrar(page);
  await expect.poll(musicas).toBe(3);
  const botao = (name: string) => tela(page).getByRole('button', { name });
  const deNovo = async () => { await page.reload(); await app.aba('home'); sons.length = 0; await entrar(page); };

  // Só a música: os efeitos continuam
  await botao('Desligar a música').click();
  await expect(botao('Ligar a música')).toBeVisible();
  await expect(botao('Desligar os efeitos')).toBeVisible();
  await deNovo();
  await expect.poll(() => sons.length).toBeGreaterThan(15);
  expect(musicas()).toBe(0);

  // Só os efeitos
  await botao('Ligar a música').click();
  await botao('Desligar os efeitos').click();
  await deNovo();
  await expect.poll(musicas).toBe(3);
  expect(sons).toHaveLength(3);

  // Nenhum dos dois: silêncio, e nada é baixado
  await botao('Desligar a música').click();
  await deNovo();
  await expect(botao('Ligar a música')).toBeVisible();
  await expect(botao('Ligar os efeitos')).toBeVisible();
  expect(sons).toHaveLength(0);
});

test('quem já votou ouve a música assim que abre os votos', async ({ app, page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { camadas: number }, start = AudioBufferSourceNode.prototype.start;
    w.camadas = 0;
    AudioBufferSourceNode.prototype.start = function (...a) { if (this.loop) w.camadas++; return start.apply(this, a); };
  });
  const camadas = () => page.evaluate(() => (window as unknown as { camadas: number }).camadas);
  await tmdb(page);
  await app.abrir(VISTOS);
  await app.aba('home');
  await entrar(page);
  await tela(page).getByRole('button', { name: /^Maré Baixa/ }).click();
  await proxima(page);
  for (let i = 0; i < 13; i++) await pular(page);
  await tela(page).getByRole('button', { name: 'Enviar meus votos' }).click();
  await tela(page).getByRole('button', { name: 'Voltar ao início' }).click();
  await page.reload();
  await app.aba('home');
  expect(await camadas()).toBe(0);
  await page.getByRole('button', { name: 'Ver ou mudar meus votos' }).click();
  await expect.poll(camadas).toBe(3);
});

test('o envio salva primeiro: se falhar, avisa e o envelope não sai', async ({ app, page }) => {
  await tmdb(page);
  await app.abrir(VISTOS);
  await app.aba('home');
  await entrar(page);
  await tela(page).getByRole('button', { name: /^Maré Baixa/ }).click();
  await proxima(page);
  for (let i = 0; i < 13; i++) await pular(page);
  await page.evaluate(() => {
    const c = (window as unknown as { __LANTERNINHA_TEST_CLIENT__: { rpc: unknown; certo?: unknown } }).__LANTERNINHA_TEST_CLIENT__;
    c.certo = c.rpc; c.rpc = async () => ({ data: null, error: { message: 'Failed to fetch' } });
  });
  const enviar = tela(page).getByRole('button', { name: 'Enviar meus votos' });
  await enviar.click();
  await expect(tela(page).getByRole('alert')).toBeVisible();
  await expect(enviar).toBeEnabled();
  await expect(tela(page).locator('.vtenv')).toHaveAttribute('data-place', 'down');
  expect(await guardados(page)).toHaveLength(0);

  // Voltou a internet: salva antes de o lacre bater, e voltar no meio não atrapalha
  await page.evaluate(() => { const c = (window as unknown as { __LANTERNINHA_TEST_CLIENT__: { rpc: unknown; certo?: unknown } }).__LANTERNINHA_TEST_CLIENT__; c.rpc = c.certo; });
  await enviar.click();
  await expect(tela(page).locator('.vtenv')).toHaveAttribute('data-place', 'center');
  expect(await guardados(page)).toHaveLength(1);
  await page.goBack();
  await expect(tela(page).locator('.vtseal')).toBeVisible();
  await expect(tela(page).getByRole('heading', { name: /você votou/ })).toBeVisible();
  await tela(page).getByRole('button', { name: 'Mudar meus votos' }).click();
  await expect(tela(page).getByRole('button', { name: 'Ver meus favoritos' })).toBeVisible();
});

test('mudou o voto em outro aparelho: abrir a votação traz o de agora, e salvar não volta o antigo', async ({ app, page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await tmdb(page);
  await app.abrir(VISTOS);
  // Grava direto no banco de mentira, como se fosse o outro aparelho
  const outroAparelho = (film: number, t: string) => page.evaluate(([film_id, t]) => {
    const d = JSON.parse(localStorage.getItem('__db')!);
    d.ouro = [{ user_id: d.session.user.id, edition: '2026', category: 'foto', place: 1, film_id, person_id: null, info: { t, y: '2026', img: '' } }];
    localStorage.setItem('__db', JSON.stringify(d));
  }, [film, t] as const);
  await outroAparelho(1, 'Maré Baixa');
  await page.reload();
  await app.aba('home');
  const abrir = page.getByRole('button', { name: 'Ver ou mudar meus votos' });
  await expect(abrir).toBeVisible();
  await outroAparelho(3, 'Linha 9');
  await abrir.click();
  await expect(tela(page).getByRole('button', { name: /Melhor fotografia/ })).toContainText('Linha 9');
  await tela(page).getByRole('button', { name: /Melhor roteiro/ }).click();
  await tela(page).getByRole('button', { name: /^Maré Baixa/ }).click();
  await tela(page).getByRole('button', { name: 'Pronto' }).click();
  await tela(page).getByRole('button', { name: 'Salvar mudanças' }).click();
  await expect(tela(page).getByRole('heading', { name: /você votou/ })).toBeVisible();
  expect((await guardados(page)).map((v) => [v.category, v.film_id])).toEqual([['foto', 3], ['roteiro', 1]]);

  // Sem internet, não mostra votos que podem ser antigos: avisa. Quando ela volta, segue sozinho
  await tela(page).getByRole('button', { name: 'Voltar ao início' }).click();
  await context.setOffline(true);
  await abrir.click();
  await expect(tela(page).getByText('Não consegui carregar seus votos')).toBeVisible();
  await context.setOffline(false);
  await expect(tela(page).getByRole('heading', { name: 'Seus votos' })).toBeVisible();
});

test('aparelho novo: espera os filmes da conta chegarem antes de dizer quantos faltam', async ({ app, page }) => {
  await tmdb(page);
  await app.abrir(VISTOS);
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('__db')!), filmes = JSON.parse(localStorage.getItem('notaFilmeV2')!) as { id: number }[];
    d.films = filmes.map((f) => ({ user_id: d.session.user.id, key: `m${f.id}`, data: f }));
    localStorage.clear();
    localStorage.setItem('__db', JSON.stringify(d));
  });
  // Os filmes demoram a vir da nuvem
  await page.addInitScript(() => {
    type Q = { then: (a: unknown, b: unknown) => Promise<unknown> };
    const c = (window as unknown as { __LANTERNINHA_TEST_CLIENT__: { from: (t: string) => Q } }).__LANTERNINHA_TEST_CLIENT__, from = c.from;
    c.from = (t) => {
      const q = from(t), then = q.then;
      if (t === 'films') q.then = (a, b) => new Promise((ok) => { setTimeout(ok, 3000); }).then(() => then(a, b));
      return q;
    };
  });
  await page.reload();
  await page.getByRole('button', { name: 'Votar', exact: true }).click();
  await expect(tela(page)).toBeVisible();
  await expect(tela(page).getByText(/Falta/)).toHaveCount(0);
  await expect(tela(page).getByRole('button', { name: 'Votar', exact: true })).toBeVisible();
});

test('a cena não rola: nada corta o alto da tela', async ({ app, page }) => {
  await tmdb(page);
  await app.abrir(VISTOS);
  await app.aba('home');
  await entrar(page);
  expect(await page.evaluate(() => { const el = document.querySelector('.vt')!; el.scrollTop = 200; return el.scrollTop; })).toBe(0);
});

test('com "reduzir movimento", vota sem nenhuma cena', async ({ app, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await tmdb(page);
  await app.abrir(VISTOS);
  await app.aba('home');
  await entrar(page);
  await tela(page).getByRole('button', { name: /^Maré Baixa/ }).click();
  await proxima(page);
  expect(await tela(page).locator('.vtslip').count()).toBe(0);
  await expect(tela(page).getByRole('heading', { name: 'Melhor roteiro' })).toBeVisible({ timeout: 500 });
});

test('se a parte da votação não baixar, avisa e deixa voltar', async ({ app, page }) => {
  await page.route('**/assets/Votar-*.js', (r) => r.abort());
  await app.abrir(VISTOS);
  await app.aba('home');
  await page.getByRole('button', { name: 'Votar', exact: true }).click();
  await expect(page.getByText('Não consegui abrir agora')).toBeVisible();
  await page.getByRole('button', { name: 'Voltar', exact: true }).last().click();
  await expect(page.getByRole('button', { name: 'Votar', exact: true })).toBeVisible();
});

for (const [nome, width, height] of [['pequeno', 360, 640], ['comum', 390, 844], ['alto', 412, 915], ['deitado', 740, 360]] as const) {
  test(`cabe na tela: celular ${nome}`, async ({ app, page }) => {
    await page.setViewportSize({ width, height });
    await tmdb(page);
    await app.abrir(VISTOS);
    await app.aba('home');
    await page.getByRole('button', { name: 'Votar', exact: true }).click();
    const dentro = async (botao: string) => {
      const b = (await tela(page).getByRole('button', { name: botao, exact: true }).boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(0); expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(width); expect(b.y + b.height).toBeLessThanOrEqual(height);
    };
    await dentro('Votar');
    await tela(page).getByRole('button', { name: 'Votar', exact: true }).click();
    await dentro('Entendi, vamos lá');
    await tela(page).getByRole('button', { name: 'Entendi, vamos lá' }).click();
    await dentro('Pular esta categoria');
  });
}

test.describe('no computador', () => {
  test.use({ viewport: { width: 1366, height: 650 }, isMobile: false, hasTouch: false });

  test('tudo à vista junto, e o teclado vota do começo ao fim', async ({ app, page }) => {
    await tmdb(page);
    await app.abrir(VISTOS);
    await app.aba('home');
    await page.getByRole('button', { name: 'Votar', exact: true }).click();
    await expect(tela(page).getByRole('button', { name: 'Votar', exact: true })).toBeInViewport({ ratio: 0.99 });
    await page.keyboard.press('Enter');
    await expect(tela(page).getByRole('heading', { name: 'Como funciona' })).toBeVisible();
    await page.waitForTimeout(500); // a abertura termina de sair
    await page.keyboard.press('Enter');
    await expect(tela(page).getByRole('heading', { name: 'Melhor fotografia' })).toBeInViewport({ ratio: 0.99 });
    await expect(tela(page).getByText('Escolha um filme aqui ao lado')).toBeInViewport({ ratio: 0.99 });

    // Sem escolha, o Enter não pula a categoria sem querer
    await page.keyboard.press('Enter');
    await expect(tela(page).getByRole('heading', { name: 'Melhor fotografia' })).toBeVisible();

    // Clicou no filme e apertou Enter: vai para a próxima, em vez de tirar o voto
    await tela(page).getByRole('button', { name: /^Maré Baixa/ }).click();
    await expect(tela(page).locator('.vtposter')).toBeInViewport({ ratio: 0.99 });
    await expect(tela(page).getByText('Fotografia de Clara Dias')).toBeInViewport({ ratio: 0.99 });
    await expect(tela(page).getByRole('button', { name: 'Próxima' })).toBeInViewport({ ratio: 0.99 });
    await page.keyboard.press('Enter');
    await expect(tela(page).getByRole('heading', { name: 'Melhor roteiro' })).toBeVisible();

    // A busca é uma janela por cima, e o Esc fecha só ela
    await tela(page).getByRole('button', { name: 'Procurar outro filme que você viu' }).click();
    await expect(page.getByRole('dialog', { name: 'Nome do filme' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Nome do filme' })).toHaveCount(0);
    await expect(tela(page).getByRole('heading', { name: 'Melhor roteiro' })).toBeVisible();

    // O mesmo no aviso de filme não visto
    await tela(page).getByRole('button', { name: /^Farol Aceso/ }).click();
    await page.keyboard.press('Escape');
    await expect(tela(page).getByRole('alertdialog')).toHaveCount(0);

    for (let i = 0; i < 13; i++) await pular(page);
    for (const nome of [/Melhor fotografia/, /Melhor terror/, /Filme do ano/, 'Enviar meus votos']) await expect(tela(page).getByRole('button', { name: nome })).toBeInViewport({ ratio: 0.99 });
    await page.keyboard.press('Enter');
    await expect(tela(page).getByRole('heading', { name: /você votou/ })).toBeVisible();
    expect((await guardados(page)).map((v) => [v.category, v.film_id])).toEqual([['foto', 1]]);
  });

  test('as janelas ficam por cima do pôster escolhido', async ({ app, page }) => {
    await tmdb(page);
    await app.abrir(VISTOS);
    await app.aba('home');
    await entrar(page);
    await tela(page).getByRole('button', { name: /^Maré Baixa/ }).click();
    // O que está na frente no pedaço em que a janela cobre o pôster ou o nome (o inert esconderia o de trás da conta)
    const naFrente = (janela: string) => page.evaluate((j) => {
      document.querySelector('.vtcol')!.removeAttribute('inert');
      const a = document.querySelector(j)!.getBoundingClientRect(), b = document.querySelector('.vtposter')!.getBoundingClientRect();
      const x = (Math.max(a.left, b.left) + Math.min(a.right, b.right)) / 2, y = (Math.max(a.top, b.top) + Math.min(a.bottom, b.bottom)) / 2;
      return !!document.elementFromPoint(x, y)?.closest(j);
    }, janela);
    await tela(page).getByRole('button', { name: /^Farol Aceso/ }).click();
    expect(await naFrente('.vtask > div')).toBe(true);
    await page.keyboard.press('Escape');
    await tela(page).getByRole('button', { name: 'Procurar outro filme que você viu' }).click();
    expect(await naFrente('.vtsbox')).toBe(true);
  });

  test('mudar o tamanho da janela troca o desenho sem perder o voto nem a categoria', async ({ app, page }) => {
    await tmdb(page);
    await app.abrir(VISTOS);
    await app.aba('home');
    await entrar(page);
    await pular(page);
    await tela(page).getByRole('button', { name: /^Maré Baixa/ }).click();
    for (const [width, height] of [[500, 800], [2560, 1080], [900, 600]] as const) {
      await page.setViewportSize({ width, height });
      await expect(tela(page).getByRole('heading', { name: 'Melhor roteiro' })).toBeInViewport({ ratio: 0.99 });
      await expect(tela(page).locator('.vtname')).toContainText('Maré Baixa');
      await expect(tela(page).getByRole('button', { name: 'Próxima' })).toBeInViewport({ ratio: 0.99 });
    }
  });
});
