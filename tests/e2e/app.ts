// Preparo dos testes de ponta a ponta: o app abre com uma conta de mentira, filmes de mentira e sem internet de verdade.
// Nada aqui encosta no Supabase nem no TMDB.
import { readFileSync } from 'node:fs';
import { test as base, expect, type Page } from '@playwright/test';

/** Um filme como fica guardado no aparelho (só o que os testes usam). */
export type SavedFilm = { t: string; y: string; id: number; s?: number; st?: 'want' | 'seen'; [k: string]: unknown };

/** O id das Novidades de agora: a conta dos testes já viu, para a tela não abrir no meio */
const ATUAL = /\n {2}id: "([^"]+)"/.exec(readFileSync('src/lib/novidades.ts', 'utf8').replace(/\r/g, ''))![1];

const ID = '00000000-0000-4000-8000-000000000001';
const conta = (vistas: string, amigos: Record<string, SavedFilm[]>) => {
  const base = contaBase(vistas);
  Object.entries(amigos).forEach(([nome, filmes], i) => {
    const id = `00000000-0000-4000-8000-00000000001${i}`;
    Object.assign(base.users, { [nome]: { id, email: nome, username: nome.toLowerCase(), password: 'x', prof: { display_name: nome, top4: [] }, meta: {} } });
    base.friendships.push({ requester: ID, addressee: id, status: 'accepted' });
    filmes.forEach((f, n) => base.films.push({ user_id: id, key: `m${f.id}`, data: { c: false, img: `/a${f.id}.jpg`, ts: Date.now() - n * 1000, ...f } }));
  });
  return base;
};
const contaBase = (vistas: string) => ({
  users: { 'eu@teste': { id: ID, email: 'eu@teste', username: 'vini', password: 'x', prof: { display_name: 'Vinícius', top4: [] }, meta: { novidades: vistas } } },
  films: [] as unknown[], friendships: [] as unknown[], recs: [], guesses: [],
  session: { user: { id: ID, email: 'eu@teste', user_metadata: { novidades: vistas } } },
});

const CORALINE = { id: 77, title: 'Coraline', original: 'Coraline', year: '2009', poster: '/coraline.jpg' };
const DETALHES = {
  overview: 'Sinopse do filme.', runtime: 100, release: '2009-02-06', genres: ['Animação'], director: 'Henry Selick', directors: [{ id: 9, name: 'Henry Selick' }], backdrop: '/fundo.jpg',
  cast: [], trailer: '', providers: { stream: [], rent: [], buy: [] },
};

/** Respostas de mentira no lugar das funções de /api e das imagens. */
async function semInternet(page: Page) {
  await page.route((u) => u.hostname !== 'localhost', (r) =>
    r.request().resourceType() === 'image' ? r.fulfill({ path: 'tests/p5.jpg' }) : r.fulfill({ status: 404, body: '' }));
  await page.route('**/_vercel/**', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.route('**/api/**', (r) => {
    const url = new URL(r.request().url());
    const busca = url.pathname === '/api/search' && !url.searchParams.has('type');
    if (url.pathname === '/api/img') return r.fulfill({ path: 'tests/p5.jpg' });
    if (url.pathname === '/api/movie') return r.fulfill({ json: DETALHES });
    return r.fulfill({ json: { results: busca ? [CORALINE] : [] } });
  });
}

interface App {
  /** Abre o app já com a conta e estes filmes. `vistas`: a última versão das Novidades que a conta viu.
   *  `amigos`: nome de cada amigo e os filmes dele. `festa`: a conta ainda não viu a bandinha do primeiro filme do ano
   *  (nos outros testes ela já viu, para a cena não abrir no meio). */
  abrir(filmes?: SavedFilm[], opts?: { vistas?: string; amigos?: Record<string, SavedFilm[]>; festa?: boolean }): Promise<void>;
  /** Como o filme está guardado agora */
  salvo(titulo: string): Promise<SavedFilm | undefined>;
  aba(nome: 'home' | 'search' | 'rate' | 'lib' | 'prof'): Promise<void>;
  /** Toca nas estrelas, no ponto da nota */
  nota(n: number): Promise<void>;
}

export const test = base.extend<{ app: App }>({
  app: async ({ page }, use) => {
    const erros: string[] = [];
    page.on('pageerror', (e) => erros.push(e.message));
    await semInternet(page);
    await page.addInitScript({ path: 'tests/mock.js' });
    await page.addInitScript(() => {
      const w = window as unknown as Record<string, { createClient(): unknown }>;
      (w as Record<string, unknown>).__LANTERNINHA_TEST_CLIENT__ = w.supabase.createClient();
    });
    await use({
      async abrir(filmes = [], { vistas = ATUAL, amigos = {}, festa = false } = {}) {
        await page.addInitScript(([db, films, bandinha]) => {
          if (localStorage.getItem('__db')) return; // recarregou: continua de onde estava
          localStorage.setItem('__db', db);
          localStorage.setItem('notaFilmeV2', films);
          if (bandinha) localStorage.setItem('lantBandinha', bandinha);
        }, [JSON.stringify(conta(vistas, amigos)), JSON.stringify(filmes.map((f, i) => ({ c: false, img: '/p.jpg', ts: 1000 + i, ...f }))), festa ? '' : String(new Date().getFullYear())] as const);
        await page.goto('/');
        await expect(page.locator('.tabs')).toBeVisible();
      },
      salvo: (titulo) => page.evaluate((t) =>
        (JSON.parse(localStorage.getItem('notaFilmeV2') || '[]') as SavedFilm[]).find((f) => f.t === t), titulo),
      async aba(nome) { await page.locator(`.tab[data-v=${nome}]`).click(); },
      async nota(n) {
        const estrelas = page.getByRole('slider', { name: 'Sua nota' });
        const { width, height } = (await estrelas.boundingBox())!;
        await estrelas.click({ position: { x: (width * n) / 5 - 4, y: height / 2 } });
        await expect(estrelas).toHaveAttribute('aria-valuenow', String(n));
      },
    });
    // Nenhum teste passa se o app deu erro no caminho, mesmo que a tela pareça certa
    expect(erros, 'erros do app durante o teste').toEqual([]);
  },
});
export { expect };
