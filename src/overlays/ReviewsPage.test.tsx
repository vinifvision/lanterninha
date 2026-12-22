// @vitest-environment jsdom
// Reviews de um filme: a ordem dos cartões e o filme revisto (a mais nova aparece, as antigas ficam em "Da outra vez").
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { films } from '../lib/films';
import type { FriendRating } from '../lib/types';
import { ReviewsPage } from './ReviewsPage';

const ANA = { id: '00000000-0000-4000-8000-000000000002', username: 'ana', display_name: 'Ana', top4: [] };
const BIA = { ...ANA, id: '00000000-0000-4000-8000-000000000003', username: 'bia', display_name: 'Bia' };
const m = vi.hoisted(() => ({ notas: [] as unknown[], conta: { user: { id: 'eu' }, profile: null, friends: { list: [] } } }));
vi.mock('../lib/api', () => ({ movieDetails: () => Promise.resolve({ release: '2016-09-01' }), posterUrl: () => '' }));
vi.mock('../lib/sfx', () => ({ sfx: { tap: vi.fn() } }));
vi.mock('../lib/cloud', () => ({
  cloud: { filmRatings: () => Promise.resolve(m.notas), reviewLikes: () => Promise.resolve(null) },
  useCloud: () => m.conta,
}));
const visto = vi.hoisted(() => ({ markSeen: vi.fn(), markLikesSeen: vi.fn() }));
vi.mock('../lib/seen', () => visto);

const INFO = { id: 1, t: 'Aquarius' };
const daAna = (extra: object): FriendRating => ({ p: ANA, f: { ...INFO, c: false, s: 5, n: 2, p: 4, note: 'Agora sim', ...extra } }) as unknown as FriendRating;
const abrir = (known?: FriendRating, no?: number) => render(
  <QueryClientProvider client={new QueryClient()}><ReviewsPage info={INFO} known={known} focusId={known?.p.id} no={no} /></QueryClientProvider>,
);

beforeEach(() => {
  m.notas = [];
  vi.clearAllMocks();
  films.replaceAll([]);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('Da outra vez', () => {
  it('a sua review antiga começa recolhida e abre no toque', () => {
    films.replaceAll([{ ...INFO, s: 4.5, c: false, n: 2, note: 'Segunda', old: [{ s: 4, d: '2024-03-14', note: 'Primeira' }] }]);
    abrir();
    expect(screen.getByText('Segunda')).toBeTruthy();
    const b = screen.getByRole('button', { name: /Da outra vez, em março de 2024/ });
    expect(b.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(b);
    expect(b.getAttribute('aria-expanded')).toBe('true');
  });

  it('a do amigo já vem aberta quando a pessoa tocou nela', () => {
    abrir(daAna({ old: [{ s: 4, note: 'Achei comprido' }] }), 0);
    expect(screen.getByRole('button', { name: /Da outra vez/ }).getAttribute('aria-expanded')).toBe('true');
  });

  it('com spoiler, fica escondida para quem não viu o filme', () => {
    abrir(daAna({ old: [{ s: 4, note: 'O prédio cai', sp: true }] }), 0);
    expect(screen.getByText('Contém spoiler')).toBeTruthy();
  });

  it('sem texto na sessão antiga, mostra só a nota, sem toque', () => {
    abrir(daAna({ old: [{ s: 4 }] }));
    expect(screen.getByText('Da outra vez')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Da outra vez/ })).toBeNull();
  });

  it('quem viu uma vez só não mostra nada', () => {
    abrir(daAna({ n: undefined, p: undefined }));
    expect(screen.queryByText(/outra vez/)).toBeNull();
    expect(screen.queryByText('reviu')).toBeNull();
  });
});

describe('Quem vem primeiro', () => {
  const minha = { ...INFO, s: 4.5, c: false, note: 'A minha' };
  /** Os nomes dos cartões, de cima para baixo */
  const ordem = () => [...document.querySelectorAll('article .who b')].map((b) => b.textContent);

  it('abrindo a review de um amigo, a dele vem antes da minha', () => {
    films.replaceAll([minha]);
    abrir(daAna({ n: undefined, p: undefined }));
    expect(ordem()).toEqual(['Ana', 'Você']);
    expect(screen.queryByText('Outros amigos')).toBeNull();
  });

  it('com mais amigos, os outros ficam depois da minha', async () => {
    films.replaceAll([minha]);
    m.notas = [{ p: BIA, f: { ...INFO, c: false, s: 3, ts: 9, note: 'A da Bia' } }, daAna({ ts: 1 })];
    abrir(daAna({ ts: 1 }));
    await screen.findByText('A da Bia');
    expect(ordem()).toEqual(['Ana', 'Você', 'Bia']);
    expect(screen.getByText('Outros amigos')).toBeTruthy();
  });

  it('sem abrir a de ninguém, a minha continua primeiro', async () => {
    films.replaceAll([minha]);
    m.notas = [daAna({})];
    abrir();
    await screen.findByText('Agora sim');
    expect(ordem()).toEqual(['Você', 'Ana']);
  });

  it('a minha sessão antiga já vem aberta quando toquei nela', () => {
    films.replaceAll([{ ...minha, n: 2, old: [{ s: 4, note: 'Primeira' }] }]);
    abrir(undefined, 0);
    expect(screen.getByRole('button', { name: /Da outra vez/ }).getAttribute('aria-expanded')).toBe('true');
  });
});

describe('O que ler aqui apaga', () => {
  it('o anel do amigo, de qualquer tela que tenha aberto a review', () => {
    const r = daAna({ ts: 5 });
    abrir(r);
    expect(visto.markSeen).toHaveBeenCalledWith('eu', r);
  });

  it('o aviso de curtida, só se há review minha', () => {
    abrir();
    expect(visto.markLikesSeen).not.toHaveBeenCalled();
    cleanup();
    films.replaceAll([{ ...INFO, s: 4, c: false, note: 'A minha' }]);
    abrir();
    expect(visto.markLikesSeen).toHaveBeenCalledWith('eu', 'm1');
  });
});
