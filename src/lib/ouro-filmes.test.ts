// @vitest-environment jsdom
// Quem aparece para votar no Lanterninha de Ouro. Só as respostas da /api são falsas.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Film } from './types';

type D = { release: string; genreIds?: number[]; releaseBR?: string; brazilian?: boolean };
const m = vi.hoisted(() => ({
  filmes: {} as Record<number, D>, creditos: {} as Record<number, unknown>, paginas: {} as Record<number, unknown>,
  busca: [] as unknown[], nomes: [] as unknown[], pediu: [] as number[], lista: [] as OuroFilm[] | null,
}));
vi.mock('./ouro-lista', () => ({ ouroList: async () => { if (!m.lista) throw new Error('rede'); return m.lista; } }));
vi.mock('./api', () => ({
  movieDetails: async (id: number) => { m.pediu.push(id); if (!m.filmes[id]) throw new Error('rede'); return { releaseBR: m.filmes[id].release, brazilian: false, ...m.filmes[id] }; },
  movieCredits: async (id: number) => { if (!m.creditos[id]) throw new Error('rede'); return m.creditos[id]; },
  personPage: async (_: string, id: number) => m.paginas[id],
  searchPage: async () => ({ results: m.busca }),
  searchNames: async () => ({ results: m.nomes }),
}));
import { candidates, isEligible, joinList, loadOuroFilms, madeBy, makerOf, moreFor, optionsFor, searchOuro, type OuroFilm } from './ouro-filmes';

const visto = (id: number, y: string, s?: number, extra: Partial<Film> = {}): Film => ({ id, t: 'F' + id, y, c: false, ts: id, ...(s ? { s } : { st: 'seen' }), ...extra });
const p = (id: number, gender: string, name = 'P' + id) => ({ id, name, photo: '', gender, character: '' });
const cred = (cast: unknown[], heads: object = {}) => ({ cast, heads: { dir: [], roteiro: [], foto: [], trilha: [], design: [], ...heads } });
beforeEach(() => { Object.assign(m, { lista: [], filmes: {}, creditos: {}, paginas: {}, busca: [], nomes: [], pediu: [] }); });

describe('quais filmes valem', () => {
  it('conta a estreia no Brasil, e estrear só lá fora não basta', () => {
    expect(isEligible({ release: '2025-10-01', releaseBR: '2026-01-22' })).toBe(true);
    expect(isEligible({ release: '2026-12-01', releaseBR: '2027-01-14' })).toBe(false);
    // Primetime: estreou nos EUA em setembro de 2026 e não chegou aqui
    const nada = { stream: [], rent: [], buy: [] };
    expect(isEligible({ release: '2026-09-23', releaseBR: '', brazilian: false, providers: nada })).toBe(false);
    // Sem a data daqui no TMDB, mas já no streaming do Brasil, ou brasileiro
    expect(isEligible({ release: '2026-05-01', releaseBR: '', providers: { ...nada, stream: [{ name: 'X', logo: '' }] } })).toBe(true);
    expect(isEligible({ release: '2026-05-01', releaseBR: '', brazilian: true })).toBe(true);
    expect(isEligible({ release: '', releaseBR: '' })).toBe(false);
  });
  it('clássico que só voltou aos cinemas em 2026 não vale', () => {
    expect(isEligible({ release: '1977-05-25', releaseBR: '2026-03-01' })).toBe(false);
  });
  it('só vistos de anos possíveis, da maior nota para a menor, e os sem nota no fim', () => {
    const lista = [visto(1, '2026'), visto(2, '2025', 3), visto(3, '2026', 5), visto(4, '2019', 5), visto(5, '2026', undefined, { st: 'want' }), visto(6, '2026', 4, { id: undefined })];
    expect(candidates(lista).map((f) => f.id)).toEqual([3, 2, 1]);
  });
  it('sem conferir um filme, mostra os outros e diz quantos faltaram', async () => {
    m.filmes = { 1: { release: '2026-02-01' }, 3: { release: '2025-02-01' } };
    const r = await loadOuroFilms([visto(1, '2026', 4), visto(2, '2026', 5), visto(3, '2025', 5)]);
    expect(r.films.map((f) => f.film.id)).toEqual([1]);
    expect(r.missing).toBe(1);
  });
});

describe('opções de cada categoria', () => {
  const abrir = async () => {
    m.filmes = { 1: { release: '2026-02-01', brazilian: true }, 2: { release: '2026-03-01' } };
    m.creditos = {
      1: cred([p(10, 'f'), p(11, 'm'), p(12, 'f'), p(13, 'f')], { dir: [p(90, '')], foto: [p(80, '', 'Ana'), p(81, '', 'Bia'), p(82, '', 'Caio')] }),
      2: cred([p(20, 'm'), p(21, ''), p(22, 'f')], { dir: [p(91, '')] }),
    };
    return (await loadOuroFilms([visto(1, '2026', 5), visto(2, '2026', 2)])).films;
  };
  const ids = (o: { person?: { id: number } }[]) => o.map((x) => x.person!.id);

  it('atriz e ator: só a protagonista e o protagonista de cada filme', async () => {
    const f = await abrir();
    expect(ids(optionsFor('atriz', f))).toEqual([10, 21, 22]);
    expect(ids(optionsFor('ator', f))).toEqual([11, 20, 21]); // a pessoa 21 não tem gênero no TMDB e é o segundo nome do filme
    expect(ids(optionsFor('dir', f))).toEqual([90, 91]);
  });
  it('"Outra pessoa" já abre com o resto do elenco do que você viu', async () => {
    const f = await abrir();
    expect(ids(moreFor('atriz', f))).toEqual([12, 13]);
    expect(moreFor('ano', f)).toEqual([]);
  });
  it('papel pequeno e pessoa sem gênero lá embaixo no elenco não são protagonistas', async () => {
    m.filmes = { 1: { release: '2026-02-01' } };
    m.creditos = { 1: cred([p(1, 'm'), p(2, 'm'), p(3, 'm'), p(4, ''), p(5, 'f')]) };
    const { films } = await loadOuroFilms([visto(1, '2026', 5)]);
    expect(optionsFor('atriz', films)).toEqual([]);
    expect(ids(optionsFor('ator', films))).toEqual([1, 2]);
    expect(ids(moreFor('atriz', films))).toEqual([4, 5]);
  });
  it('filme com duas protagonistas mostra as duas, mas não a terceira', async () => {
    m.filmes = { 1: { release: '2026-02-01' } };
    m.creditos = { 1: cred([p(1, 'f'), p(2, 'f'), p(3, 'm'), p(4, 'f')]) };
    const { films } = await loadOuroFilms([visto(1, '2026', 5)]);
    expect(ids(optionsFor('atriz', films))).toEqual([1, 2]);
    expect(ids(optionsFor('ator', films))).toEqual([3]);
  });
  it('direção em dupla é uma opção só, com os nomes juntos, também na busca', async () => {
    const dupla = [p(50, 'm', 'Phil Lord'), p(51, 'm', 'Christopher Miller')];
    m.filmes = { 1: { release: '2026-02-01' } };
    m.creditos = { 1: cred([], { dir: dupla }) };
    const { films } = await loadOuroFilms([visto(1, '2026', 5)]);
    expect(optionsFor('dir', films).map((o) => [o.person!.id, o.person!.name])).toEqual([[50, 'Phil Lord e Christopher Miller']]);
    expect(moreFor('dir', films)).toEqual([]);
    // Procurar pelo segundo nome leva à mesma opção
    m.nomes = [{ id: 51, name: 'Christopher Miller', photo: '', sim: 1 }];
    m.paginas = { 51: { films: [{ id: 1, title: 'F1', year: '2026', poster: '', roles: ['Direção'] }] } };
    expect((await searchOuro('christopher', 'dir')).map((o) => o.person!.id)).toEqual([50]);
  });
  it('quem dirigiu dois filmes concorre pelos dois', async () => {
    m.filmes = { 1: { release: '2026-02-01' }, 2: { release: '2026-02-01' } };
    m.creditos = { 1: cred([], { dir: [p(60, 'm')] }), 2: cred([], { dir: [p(60, 'm')] }) };
    const { films } = await loadOuroFilms([visto(1, '2026', 5), visto(2, '2026', 4)]);
    expect(optionsFor('dir', films).map((o) => o.film.id)).toEqual([1, 2]);
  });
  it('a mesma atriz em dois filmes aparece uma vez, no que você mais gostou', async () => {
    m.filmes = { 1: { release: '2026-02-01' }, 2: { release: '2026-02-01' } };
    m.creditos = { 1: cred([p(7, 'f')]), 2: cred([p(7, 'f')]) };
    const { films } = await loadOuroFilms([visto(1, '2026', 2), visto(2, '2026', 5)]);
    expect(optionsFor('atriz', films).map((o) => [o.person!.id, o.film.id])).toEqual([[7, 2]]);
  });
  it('documentário e quem aparece como si mesmo não concorrem em atuação, mas a direção sim', async () => {
    m.filmes = { 1: { release: '2026-02-01', genreIds: [99] }, 2: { release: '2026-02-01' } };
    m.creditos = { 1: cred([p(1, 'f')], { dir: [p(90, 'm')] }), 2: cred([{ ...p(2, 'f'), character: 'Self - Host' }, { ...p(3, 'f'), character: 'Selfa' }]) };
    const { films } = await loadOuroFilms([visto(1, '2026', 5), visto(2, '2026', 4)]);
    expect(ids(optionsFor('atriz', films))).toEqual([3]);
    expect(ids(optionsFor('dir', films))).toEqual([90]);
    expect(moreFor('atriz', films)).toEqual([]);
  });
  it('nacional só tem filme brasileiro, e a decepção começa pela menor nota', async () => {
    const f = await abrir();
    expect(optionsFor('nac', f).map((o) => o.film.id)).toEqual([1]);
    expect(optionsFor('decepcao', f).map((o) => o.film.id)).toEqual([2, 1]);
    expect(optionsFor('ano', []).length + optionsFor('atriz', []).length).toBe(0);
  });
  it('diz quem fez, e fica vazio quando o TMDB não sabe', async () => {
    const [a, b] = await abrir();
    expect(madeBy('foto', a)).toBe('Fotografia de Ana, Bia e Caio');
    expect(madeBy('foto', b)).toBe('');
    expect(madeBy('ano', a)).toBe('');
  });
});

describe('foto de quem fez', () => {
  const filme = (foto: object[]) => ({ film: { id: 1, t: 'A', y: '2026', img: '' }, brazilian: false, cast: [], heads: { dir: [], roteiro: [], foto, trilha: [], design: [] } }) as unknown as OuroFilm;
  const com = (n: string) => ({ id: 1, name: n, photo: `/${n}.jpg` }), sem = { id: 2, name: 'Sem', photo: '' };
  it('uma pessoa, uma dupla, ou nada quando ninguém tem foto', () => {
    expect(makerOf('foto', filme([com('Ana')]))).toEqual({ name: 'Ana', photo: '/Ana.jpg' });
    expect(makerOf('foto', filme([com('Ana'), com('Bia'), com('Caio')]))).toEqual({ name: 'Ana e Bia', photo: '/Ana.jpg', photo2: '/Bia.jpg' });
    expect(makerOf('foto', filme([sem, com('Bia')]))).toEqual({ name: 'Bia', photo: '/Bia.jpg' });
    expect(makerOf('foto', filme([sem]))).toBeUndefined();
    expect(makerOf('ano', filme([com('Ana')]))).toBeUndefined();
  });
});

describe('busca', () => {
  it('filme: só o que estreou aqui em 2026, e no nacional só brasileiro', async () => {
    m.busca = [1, 2, 3].map((id) => ({ id, title: 'F' + id, year: id === 3 ? '1999' : '2026', poster: '' }));
    m.filmes = { 1: { release: '2026-01-10', brazilian: true }, 2: { release: '2026-01-10' } };
    m.creditos = { 1: cred([]), 2: cred([]) };
    expect((await searchOuro('f', 'ano'))).toEqual([]); // uma letra só
    expect((await searchOuro('filme', 'ano')).map((o) => o.film.id)).toEqual([1, 2]);
    expect((await searchOuro('filme', 'nac')).map((o) => o.film.id)).toEqual([1]);
    expect(m.pediu).not.toContain(3);
  });
  it('pessoa: acha pelo nome dela ou do filme, sem repetir e na função certa', async () => {
    m.nomes = [{ id: 10, name: 'P10', photo: '', sim: 1 }, { id: 11, name: 'P11', photo: '', sim: 1 }, { id: 99, name: 'Nada a ver', photo: '', sim: 0.2 }];
    const filme = (id: number, roles: string[]) => ({ id, title: 'F' + id, year: '2026', poster: '', roles });
    m.paginas = { 10: { films: [filme(1, ['Atuação']), filme(2, ['Direção'])] }, 11: { films: [filme(1, ['Atuação'])] } };
    m.busca = [{ id: 1, title: 'F1', year: '2026', poster: '' }];
    m.filmes = { 1: { release: '2026-01-10' }, 2: { release: '2026-01-10' } };
    m.creditos = { 1: cred([p(10, 'f'), p(11, 'm'), p(12, 'f')]), 2: cred([]) };
    expect((await searchOuro('p10', 'atriz')).map((o) => [o.person!.id, o.film.id])).toEqual([[10, 1], [12, 1]]);
    expect((await searchOuro('p10', 'dir')).map((o) => [o.person!.id, o.film.id])).toEqual([[10, 2]]);
  });
  it('sem internet é erro, e não "não achei"', async () => {
    m.busca = [{ id: 7, title: 'F7', year: '2026', poster: '' }];
    await expect(searchOuro('filme', 'ano')).rejects.toBeTruthy();
  });
});

describe('a lista fixa de 2026', () => {
  const fixo = (id: number, extra: Partial<OuroFilm> = {}): OuroFilm => ({ film: { id, t: 'Fixo ' + id, y: '2026', img: '/f.jpg' }, brazilian: false, cast: [{ id: id * 10, name: 'A' + id, photo: '', gender: 'f' }], heads: cred([]).heads, ...extra });
  const nomes = (l: { film: { id: number } }[]) => l.map((o) => o.film.id);
  it('o que está nela vale sem consultar o TMDB, mesmo com o ano mundial de 2025', async () => {
    m.lista = [fixo(1)];
    const r = await loadOuroFilms([visto(1, '2025', 4)]);
    expect(r.films[0]).toMatchObject({ film: { id: 1, t: 'F1', img: '/f.jpg' }, s: 4 });
    expect(m.pediu).toEqual([]);
  });
  it('mostra primeiro o que você viu e depois o resto, sem repetir', async () => {
    m.lista = [fixo(1), fixo(2), fixo(3)];
    m.filmes = { 9: { release: '2026-02-01' } };
    const r = await loadOuroFilms([visto(3, '2026', 2), visto(9, '2026', 5)]);
    const todos = joinList(r.films, r.list, new Set());
    expect(nomes(optionsFor('ano', todos))).toEqual([9, 3, 1, 2]);
    expect(nomes(optionsFor('decepcao', todos))).toEqual([3, 9, 1, 2]);
    expect(optionsFor('atriz', todos).map((o) => o.person!.id)).toEqual([30, 10, 20]);
  });
  it('destaca o brasileiro: um em cada quatro, e na frente quando a nota empata', async () => {
    const br = { brazilian: true };
    const lista = [1, 2, 3, 4, 5, 6, 7].map((id) => fixo(id)).concat(fixo(20, br), fixo(21, br));
    expect(nomes(joinList([], lista, new Set()))).toEqual([20, 1, 2, 3, 4, 5, 21, 6, 7]);
    const meus = [{ ...fixo(1), s: 5 }, { ...fixo(2), s: 4 }, { ...fixo(20, br), s: 4 }];
    expect(nomes(joinList(meus, [], new Set()))).toEqual([1, 20, 2]);
  });
  it('filme marcado como visto durante a votação não muda de lugar', async () => {
    m.lista = [fixo(1), fixo(2), fixo(3)];
    const r = await loadOuroFilms([visto(1, '2026', 5), visto(3, '2026')]);
    expect(nomes(joinList(r.films, r.list, new Set([3])))).toEqual([1, 2, 3]);
  });
  it('nacional usa a mesma lista, só com os brasileiros', () => {
    expect(nomes(optionsFor('nac', joinList([], [fixo(1), fixo(2, { brazilian: true })], new Set())))).toEqual([2]);
  });
  it('terror, animação e roubado mostram só os da categoria, e o mesmo filme pode estar em mais de uma', () => {
    const todos = joinList([], [fixo(1, { cats: ['terror'] }), fixo(2, { cats: ['animacao', 'roubado'], cinema: 'Ficou 15 dias no cinema' }), fixo(3)], new Set());
    expect(nomes(optionsFor('terror', todos))).toEqual([1]);
    expect(nomes(optionsFor('animacao', todos))).toEqual([2]);
    expect(nomes(optionsFor('roubado', todos))).toEqual([2]);
    expect(nomes(optionsFor('ano', todos))).toEqual([1, 2, 3]);
    expect(madeBy('roubado', todos[1])).toBe('Ficou 15 dias no cinema');
    expect(madeBy('ano', todos[1])).toBe('');
  });
  it('filme visto fora da lista entra em terror e animação pelo gênero do TMDB, mas nunca em roubado', async () => {
    m.filmes = { 8: { release: '2026-02-01', genreIds: [27, 16] }, 9: { release: '2026-02-01', genreIds: [18] } };
    const { films } = await loadOuroFilms([visto(8, '2026', 5), visto(9, '2026', 4)]);
    expect([nomes(optionsFor('terror', films)), nomes(optionsFor('animacao', films)), optionsFor('roubado', films)]).toEqual([[8], [8], []]);
  });
  it('sem a lista, quem viu ainda consegue votar no que viu', async () => {
    m.lista = null;
    m.filmes = { 1: { release: '2026-02-01' } };
    const r = await loadOuroFilms([visto(1, '2026', 4)]);
    expect([nomes(r.films), r.list]).toEqual([[1], []]);
  });
});
