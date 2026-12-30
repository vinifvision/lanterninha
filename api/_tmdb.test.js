import { afterEach, describe, expect, it, vi } from 'vitest';
import { brRelease, genderOf, headsOf, isBrazilian } from './_tmdb.js';
import credits from './credits.js';
import movie from './movie.js';
import person from './person.js';

const datas = (iso, ...lista) => ({ results: [{ iso_3166_1: 'US', release_dates: [{ type: 3, release_date: '2025-10-01T00:00:00.000Z' }] }, { iso_3166_1: iso, release_dates: lista.map(([type, d]) => ({ type, release_date: d + 'T00:00:00.000Z' })) }] });

describe('estreia no Brasil', () => {
  it('filme de 2025 lá fora que chegou aqui em 2026', () => {
    expect(brRelease(datas('BR', [4, '2026-04-10'], [3, '2026-01-22']))).toBe('2026-01-22');
  });
  it('festival ou pré-estreia não conta', () => {
    expect(brRelease(datas('BR', [1, '2025-10-20'], [3, '2026-02-05']))).toBe('2026-02-05');
    expect(brRelease(datas('BR', [1, '2025-10-20']))).toBe('');
  });
  it('sem data no Brasil, fica vazio', () => {
    expect(brRelease(datas('PT', [3, '2026-02-05']))).toBe('');
    expect(brRelease(undefined)).toBe('');
  });
});

describe('filme brasileiro', () => {
  it('vale o país de origem; sem ele, o das produtoras', () => {
    expect(isBrazilian({ origin_country: ['BR', 'FR'] })).toBe(true);
    expect(isBrazilian({ origin_country: ['US'], production_countries: [{ iso_3166_1: 'BR' }] })).toBe(false);
    expect(isBrazilian({ production_countries: [{ iso_3166_1: 'BR' }] })).toBe(true);
    expect(isBrazilian({})).toBe(false);
  });
});

describe('pessoas', () => {
  it('gênero que o TMDB não informa fica vazio', () => {
    expect([1, 2, 3, 0, undefined].map((gender) => genderOf({ gender }))).toEqual(['f', 'm', '', '', '']);
  });
  it('quem assina cada área, sem repetir e no máximo 3', () => {
    const p = (id, job) => ({ id, job, name: 'P' + id });
    const h = headsOf([p(1, 'Writer'), p(2, 'Screenplay'), p(1, 'Screenplay'), p(1, 'Director'), ...[5, 6, 7, 8].map((i) => p(i, 'Music'))]);
    expect(h.roteiro.map((x) => x.id)).toEqual([2, 1]);
    expect(h.dir).toEqual([{ id: 1, name: 'P1', photo: '' }]);
    expect(h.trilha).toHaveLength(3);
    expect(h.design).toEqual([]);
  });
});

describe('as funções da /api', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  const chama = async (fn, resposta, busca = 'id=1') => {
    const pedido = vi.fn(async () => Response.json(resposta));
    vi.stubEnv('TMDB_KEY', 'x'); vi.stubGlobal('fetch', pedido);
    const r = await fn.fetch(new Request(`https://x.com/api?${busca}`));
    return { json: await r.json(), url: String(pedido.mock.calls[0][0]) };
  };
  it('movie pede as datas ao TMDB e devolve a estreia e a origem', async () => {
    const { json, url } = await chama(movie, { release_date: '2025-10-01', origin_country: ['BR'], release_dates: datas('BR', [3, '2026-01-22']) });
    expect(url).toContain('release_dates');
    expect(json).toMatchObject({ release: '2025-10-01', releaseBR: '2026-01-22', brazilian: true });
  });
  it('credits devolve o gênero do elenco e quem assina', async () => {
    const { json } = await chama(credits, { cast: [{ id: 9, name: 'Ana', gender: 1 }], crew: [{ id: 3, name: 'Bia', job: 'Director', department: 'Directing' }] });
    expect(json.cast[0]).toMatchObject({ id: 9, gender: 'f' });
    expect(json.heads.dir).toEqual([{ id: 3, name: 'Bia', photo: '' }]);
  });
  it.each(['Production Designer', 'Production Design'])('design de produção: vale o nome "%s" do TMDB', async (job) => {
    const { json } = await chama(credits, { cast: [], crew: [{ id: 4, name: 'Thales', job, department: 'Art' }] });
    expect(json.heads.design).toEqual([{ id: 4, name: 'Thales', photo: '' }]);
    expect(json.key).toEqual([{ id: 4, name: 'Thales', photo: '', role: 'Design de produção' }]);
    expect(json.depts[0].people[0].job).toBe('Design de produção');
    const pessoa = await chama(person, { name: 'Thales', movie_credits: { crew: [{ id: 1, title: 'Filme', release_date: '2025-01-01', job }] } }, 'type=person&id=4');
    expect(pessoa.json.films[0].roles).toEqual(['Design de produção']);
  });
});
