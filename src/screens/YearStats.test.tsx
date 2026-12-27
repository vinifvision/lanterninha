// @vitest-environment jsdom
// "2026 em filmes": o que cada toque abre e as frases que mudam com os dados (campeão, empate, meta, Do contra).
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { films } from '../lib/films';
import type { Film } from '../lib/types';
import { nav } from '../nav';
import { YearStats } from './YearStats';

const m = vi.hoisted(() => ({ votos: {} as Record<number, number>, saveGoal: vi.fn(() => Promise.resolve('')) }));
vi.mock('../lib/cloud', () => ({
  cloud: { goals: () => Promise.resolve(null), saveGoal: m.saveGoal },
  useCloud: () => ({ profile: { display_name: 'Vinícius' } }),
}));
vi.mock('../lib/api', () => ({
  posterUrl: () => '',
  movieDetails: (id: number) => Promise.resolve({ runtime: 120, genres: [], directors: [], vote: m.votos[id] ?? null }),
  movieCredits: () => Promise.resolve({ cast: [] }),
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
