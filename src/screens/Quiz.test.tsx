// @vitest-environment jsdom
// Fluxo de avaliar: a tela de nota não deixa salvar nota de filme que ainda não estreou.
// Roda num navegador de mentira (jsdom). Internet, banco e navegação são trocados por versões falsas (mocks).
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MovieDetails } from '../lib/types';
import { Quiz } from './Quiz';

const m = vi.hoisted(() => ({
  movieDetails: vi.fn(),
  putRated: vi.fn(),
  back: vi.fn(),
  replace: vi.fn(),
}));

vi.mock('../lib/api', () => ({ movieDetails: m.movieDetails, posterUrl: () => '' }));
vi.mock('../lib/cloud', () => ({ cloud: { setPaused: vi.fn() } }));
vi.mock('../lib/sfx', () => ({ sfx: { tick: vi.fn() } }));
vi.mock('../components/TicketEditor', () => ({ lastCinema: () => null }));
vi.mock('../lib/films', () => ({
  films: { find: () => undefined, all: [], putRated: m.putRated },
  fkey: (f: { id?: number | null; t: string }) => String(f.id ?? f.t),
  isRated: () => false,
}));
vi.mock('../nav', () => ({
  nav: { setProgress: vi.fn(), setBackHandler: vi.fn(), back: m.back, replace: m.replace },
}));

const FILME = { id: 42, t: 'Filme de Teste', y: '2999' };
const detalhes = (release: string) => ({ director: 'Alguém', release }) as MovieDetails;

/** Abre a tela de nota, como quem tocou em Avaliar. */
const abrir = () => render(<Quiz info={FILME} classic={false} rewatch={null} />);
/** Dá meia estrela pelo teclado (a seta faz o mesmo que tocar nas estrelas). */
const darNota = () => fireEvent.keyDown(screen.getByRole('slider', { name: 'Sua nota' }), { key: 'ArrowRight' });
const continuar = () => fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('Avaliar filme que ainda não estreou', () => {
  it('mostra o aviso com a data no lugar das estrelas', async () => {
    m.movieDetails.mockResolvedValue(detalhes('2999-01-01'));
    abrir();
    expect(await screen.findByText('Ainda não estreou')).toBeTruthy();
    expect(screen.getByText(/Estreia em 01\/01\/2999/)).toBeTruthy();
    expect(screen.queryByRole('slider')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Continuar' })).toBeNull();
  });

  it('Voltar sai da tela sem salvar nada', async () => {
    m.movieDetails.mockResolvedValue(detalhes('2999-01-01'));
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: 'Voltar' }));
    expect(m.back).toHaveBeenCalled();
    expect(m.putRated).not.toHaveBeenCalled();
  });

  it('não salva quem tocou em Continuar antes de a data chegar', async () => {
    // Os detalhes ainda estão a caminho quando a pessoa dá a nota
    let chegar: (d: MovieDetails) => void = () => {};
    m.movieDetails.mockReturnValue(new Promise<MovieDetails>((r) => { chegar = r; }));
    abrir();
    darNota();
    continuar();
    chegar(detalhes('2999-01-01'));
    expect(await screen.findByText('Ainda não estreou')).toBeTruthy();
    expect(m.putRated).not.toHaveBeenCalled();
    expect(m.replace).not.toHaveBeenCalled();
  });
});

describe('Avaliar filme que já estreou', () => {
  it('salva a nota e segue para a review', async () => {
    m.movieDetails.mockResolvedValue(detalhes('1994-10-14'));
    abrir();
    darNota();
    continuar();
    await waitFor(() => expect(m.putRated).toHaveBeenCalledTimes(1));
    expect(m.putRated.mock.calls[0][0]).toMatchObject({ id: 42, s: 0.5 });
    expect(m.replace).toHaveBeenCalledWith(expect.objectContaining({ k: 'details', base: 0.5 }));
    expect(screen.queryByText('Ainda não estreou')).toBeNull();
  });

  it('sem internet não dá para conferir a data, então salva', async () => {
    m.movieDetails.mockRejectedValue(new Error('sem conexão'));
    abrir();
    darNota();
    continuar();
    await waitFor(() => expect(m.putRated).toHaveBeenCalledTimes(1));
  });
});
