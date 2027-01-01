// @vitest-environment jsdom
// "2026 em filmes": o que cada toque abre e as frases que mudam com os dados (campeão, empate, meta, Do contra).
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { films } from '../lib/films';
import type { Film } from '../lib/types';
import { nav } from '../nav';
import { FilmGrid } from './FilmGrid';
import { YearStats } from './YearStats';

const m = vi.hoisted(() => ({
  votos: {} as Record<number, number>, generos: {} as Record<number, string[]>, elenco: {} as Record<number, { id: number; name: string; photo: string }[]>,
  saveGoal: vi.fn(() => Promise.resolve('')),
}));
vi.mock('../lib/cloud', () => ({
  cloud: { goals: () => Promise.resolve(null), saveGoal: m.saveGoal },
  useCloud: () => ({ profile: { display_name: 'Vinícius' } }),
}));
vi.mock('../lib/api', () => ({
  posterUrl: () => '',
  movieDetails: (id: number) => Promise.resolve({ runtime: 120, genres: m.generos[id] ?? [], directors: [], vote: m.votos[id] ?? null }),
  movieCredits: (id: number) => Promise.resolve({ key: [], cast: m.elenco[id] ?? [] }),
  movieRatings: () => Promise.resolve({ tmdb: null }),
}));

let id = 0;
const filme = (t: string, d: string, s = 3, extra: Partial<Film> = {}): Film => ({ t, d, s, c: false, id: ++id, ...extra });
const abrir = (lista: Film[], hoje = '2026-07-02') => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${hoje}T12:00:00`) });
  films.replaceAll(lista);
  return render(<YearStats year="2026" />);
};
const meta = (n: number) => localStorage.setItem('lanterninha.meta.v1', JSON.stringify({ 2026: n }));
const topo = () => nav.state.stack[nav.state.stack.length - 1];
const titulo = (t: string) => screen.getByRole('heading', { name: t });

beforeEach(() => { id = 0; m.votos = {}; localStorage.clear(); vi.clearAllMocks(); });
afterEach(() => { cleanup(); nav.tab('rate'); vi.useRealTimers(); });

describe('Topo', () => {
  it('o total abre todos os filmes do ano, e cada pôster abre o seu', () => {
    abrir([filme('A', '2026-01-05', 5), filme('B', '2026-01-06', 4), filme('Velho', '2025-01-01', 5)]);
    fireEvent.click(screen.getByRole('button', { name: '2 filmes em 2026. Ver todos' }));
    expect(topo()).toMatchObject({ k: 'filmGrid', films: [{ t: 'B' }, { t: 'A' }] });
    fireEvent.click(screen.getByRole('button', { name: 'A' }));
    expect(topo()).toMatchObject({ k: 'film', info: { t: 'A' } });
  });
});

describe('Meses', () => {
  const lista = [filme('J', '2026-01-05'), filme('F1', '2026-02-05'), filme('F2', '2026-02-07')];

  it('abre no mês campeão; tocar em outro troca a frase e o que o botão abre', () => {
    abrir(lista);
    expect(titulo('Fevereiro foi seu auge')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Janeiro: 1 filme' }));
    expect(titulo('Janeiro teve 1 filme')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ver o filme' }));
    expect(topo()).toMatchObject({ k: 'filmGrid', title: 'Janeiro de 2026', films: [{ t: 'J' }] });
  });

  it('empate: os dois meses entram na frase e na lista', () => {
    abrir(lista.slice(0, 2));
    expect(titulo('Janeiro e fevereiro foram seu auge')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ver os 2 filmes' })).toBeTruthy();
  });
});

describe('Meta', () => {
  const lista = Array.from({ length: 3 }, (_, i) => filme(`F${i}`, `2026-01-0${i + 1}`));

  it.each([
    [2, '2026-07-02', 'Meta batida +1'],
    [4, '2026-07-02', '1 filme à frente'],
    [20, '2026-07-02', '7 filmes atrás'],
    [4, '2027-02-01', 'Faltou 1 filme'],
  ])('de %i filmes, em %s: "%s"', (n, hoje, frase) => {
    meta(n);
    abrir(lista, hoje);
    expect(screen.getByText((_, el) => el?.tagName === 'B' && el.textContent === frase)).toBeTruthy();
    // O risco "hoje" só faz sentido com a meta em andamento
    expect(!!screen.queryByText('hoje')).toBe(frase.includes('à frente') || frase.includes('atrás'));
  });

  it('o botão "Meta 70" abre a escolha, mostra o ritmo e salva', () => {
    meta(70);
    abrir(lista);
    fireEvent.click(screen.getByRole('button', { name: 'Meta de 70 filmes. Mudar a meta' }));
    expect(screen.getByText('cerca de 1 por semana')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '100' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(m.saveGoal).toHaveBeenCalledWith('2026', 100);
    expect(screen.getByRole('button', { name: 'Meta de 100 filmes. Mudar a meta' })).toBeTruthy();
  });

  it('sem meta, convida a definir', () => {
    abrir(lista);
    expect(screen.getByRole('button', { name: 'Definir meta de 2026' })).toBeTruthy();
  });
});

describe('Dias', () => {
  it('sequência de agora esperando hoje, com o recorde do lado', () => {
    abrir(['2026-03-01', '2026-03-02', '2026-03-03', '2026-06-30', '2026-07-01'].map((d) => filme(d, d)));
    fireEvent.click(screen.getByRole('button', { name: '2 dias seguidos' }));
    expect(topo()).toMatchObject({ films: [{ t: '2026-07-01' }, { t: '2026-06-30' }] });
    expect(screen.getByText('falta hoje')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Seu recorde: 3 dias, 1 a 3 de março' }));
    expect(topo()).toMatchObject({ title: '3 dias seguidos' });
  });

  it('empate no dia de cinema: os dois dias entram na frase', () => {
    // 03/03/2026 foi terça e 06/03 foi sexta
    abrir([filme('T', '2026-03-03'), filme('S', '2026-03-06')]);
    expect(titulo('Terça e sexta são seus dias de cinema')).toBeTruthy();
  });
});

describe('Do contra', () => {
  it('"Você odiou" só até nota 2; tocar no pôster pequeno troca o filme, e o grande abre', async () => {
    id = 500; // os dados do TMDB ficam guardados por id: estes não podem repetir os dos testes de cima
    const lista = [filme('Amei', '2026-01-01', 5), filme('Ruim', '2026-01-02', 1.5), filme('Mediano', '2026-01-03', 2.5)];
    m.votos = { 501: 7.2, 502: 6.6, 503: 8 }; // no TMDB a nota vai de 0 a 10
    abrir(lista);
    await waitFor(() => expect(titulo('Você gostou mais')).toBeTruthy());
    expect(titulo('Você odiou')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Sua nota: 1,5. Nota do público: 3,3' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Comparar Mediano' }));
    expect(titulo('Você gostou menos')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Você odiou' })).toBeNull();
    expect(screen.getByRole('img', { name: 'Sua nota: 2,5. Nota do público: 4' })).toBeTruthy();
    expect(screen.getByText('Notas do público: TMDB')).toBeTruthy();
    fireEvent.click(within(screen.getByRole('region', { name: 'Do contra' })).getByRole('button', { name: /^Mediano/ }));
    expect(topo()).toMatchObject({ k: 'film', info: { t: 'Mediano' } });
  });
});

describe('Marcos', () => {
  const lista = Array.from({ length: 12 }, (_, i) => filme(`F${i + 1}`, `2026-01-${String(i + 1).padStart(2, '0')}`));
  const nomes = () => within(screen.getByRole('region', { name: 'Seu ano em marcos' })).getAllByRole('button').map((b) => b.getAttribute('aria-label'));

  it('primeiro, os de número redondo e o mais recente', () => {
    abrir(lista);
    expect(nomes()).toEqual(['1º: F1, 1 de janeiro', '10º: F10, 10 de janeiro', 'agora: F12, 12 de janeiro']);
  });

  it('o mais recente não repete quando já é um marco; em ano que passou, vira "último"', () => {
    abrir(lista.slice(0, 10));
    expect(nomes()).toHaveLength(2);
    cleanup();
    abrir(lista, '2027-02-01');
    expect(nomes()[2]).toContain('último: F12');
  });
});

describe('O filme que abriu o ano', () => {
  it('mostra a bandinha com ele, mesmo com um filme só no ano', () => {
    abrir([filme('Bacurau', '2026-01-02', 4.5), filme('Velho', '2025-12-31')]);
    fireEvent.click(screen.getByRole('button', { name: 'Ver a bandinha de Bacurau, seu primeiro filme de 2026' }));
    expect(nav.state.overlays).toMatchObject([{ k: 'bandinha', info: { t: 'Bacurau' }, nota: 4.5, year: '2026' }]);
    nav.close();
  });
});

describe('Suas notas', () => {
  const lista = [filme('A', '2026-01-01', 4), filme('B', '2026-01-02', 4), filme('C', '2026-01-03', 3.5)];

  it('a frase e a coluna abrem só os filmes daquela nota', () => {
    abrir(lista);
    fireEvent.click(screen.getByRole('button', { name: /A nota que você mais deu foi 4/ }));
    expect(topo()).toMatchObject({ k: 'filmGrid', title: '4 ★ em 2026', only: 4, films: [{ t: 'B' }, { t: 'A' }] });
    fireEvent.click(screen.getByRole('button', { name: 'Nota 3,5: 1 filme' }));
    expect(topo()).toMatchObject({ title: '3,5 ★ em 2026', films: [{ t: 'C' }] });
  });

  it('empate: a frase cita as duas notas e abre a lista separada por nota', () => {
    abrir(lista.slice(1));
    fireEvent.click(screen.getByRole('button', { name: /As notas que você mais deu foram 3,5 e 4/ }));
    expect(topo()).toMatchObject({ group: 'nota', films: [{ t: 'C' }, { t: 'B' }] });
  });
});

describe('Gêneros, pessoas, décadas e lugares', () => {
  it('cada um abre o que mostra', async () => {
    id = 600;
    const lista = [
      filme('A', '2026-01-01', 5, { y: '2019', w: 'casa' }), filme('B', '2026-01-02', 4, { y: '2015', w: 'casa' }), filme('C', '2026-01-03', 5, { y: '1994', w: 'cine' }),
    ];
    m.generos = { 601: ['Drama'], 602: ['Drama', 'Crime'], 603: ['Crime', 'Drama'] };
    const wagner = { id: 9, name: 'Wagner Moura', photo: '/w.jpg' };
    m.elenco = { 601: [wagner], 602: [wagner], 603: [] };
    abrir(lista);

    fireEvent.click(await screen.findByRole('button', { name: 'Drama 3 filmes' }));
    expect(topo()).toMatchObject({ title: 'Drama em 2026' });
    fireEvent.click(screen.getByRole('button', { name: 'Wagner Moura, 2 filmes' }));
    expect(topo()).toMatchObject({ k: 'person', id: 9, name: 'Wagner Moura', photo: '/w.jpg' });
    fireEvent.click(within(screen.getByRole('region', { name: 'Atores' })).getByRole('tab', { name: 'Maior nota' }));
    expect(screen.getByRole('button', { name: 'Wagner Moura, média 4,5' })).toBeTruthy();

    expect(titulo('Anos 2010 dominaram')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Anos 90: 1 filme' }));
    expect(topo()).toMatchObject({ title: 'Anos 90', films: [{ t: 'C' }] });
    fireEvent.click(screen.getByRole('button', { name: 'Em casa: 2 filmes' }));
    expect(topo()).toMatchObject({ title: 'Em casa em 2026' });
    expect((screen.getByRole('button', { name: 'Outro lugar: 0 filmes' }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('Grade', () => {
  const lista = [filme('A', '2026-01-01', 5), filme('B', '2026-01-02', 4)];

  it('mostra quantos filmes, o ano e a média', () => {
    films.replaceAll(lista);
    render(<FilmGrid title="Janeiro de 2026" em="Janeiro" films={films.all} />);
    expect(titulo('Janeiro de 2026').textContent).toBe('Janeiro');
    expect(screen.getByText('2 filmes em 2026')).toBeTruthy();
    expect(screen.getByLabelText('Média 4,5')).toBeTruthy();
  });

  it('mudou a nota ou apagou o filme e voltou: a grade mostra o de agora', () => {
    films.replaceAll(lista);
    const antes = films.all.map((h) => ({ ...h }));
    films.replaceAll([{ ...lista[0], s: 2 }]);
    render(<FilmGrid title="Janeiro de 2026" em="Janeiro" films={antes} />);
    expect(screen.getByRole('button', { name: 'A, ★ 2' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^B/ })).toBeNull();
    cleanup();
    // Na grade da nota 5, quem virou 2 sai
    render(<FilmGrid title="5 ★ em 2026" em="5 ★" films={antes} only={5} />);
    expect(screen.getByText('Nenhum filme aqui agora.')).toBeTruthy();
  });
});
