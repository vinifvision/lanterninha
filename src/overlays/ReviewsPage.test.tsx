// @vitest-environment jsdom
// Reviews de um filme revisto: a mais nova aparece, e as antigas ficam recolhidas em "Da outra vez".
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { films } from '../lib/films';
import type { FriendRating } from '../lib/types';
import { ReviewsPage } from './ReviewsPage';

const ANA = { id: '00000000-0000-4000-8000-000000000002', username: 'ana', display_name: 'Ana', top4: [] };
vi.mock('../lib/api', () => ({ movieDetails: () => Promise.resolve({ release: '2016-09-01' }), posterUrl: () => '' }));
vi.mock('../lib/sfx', () => ({ sfx: { tap: vi.fn() } }));
vi.mock('../lib/cloud', () => ({
  cloud: { filmRatings: () => Promise.resolve([]), reviewLikes: () => Promise.resolve(null) },
  useCloud: () => ({ user: null, profile: null, friends: { list: [] } }),
}));

const INFO = { id: 1, t: 'Aquarius' };
const daAna = (extra: object): FriendRating => ({ p: ANA, f: { ...INFO, c: false, s: 5, n: 2, p: 4, note: 'Agora sim', ...extra } }) as unknown as FriendRating;
const abrir = (known?: FriendRating, no?: number) => render(
  <QueryClientProvider client={new QueryClient()}><ReviewsPage info={INFO} known={known} focusId={known?.p.id} no={no} /></QueryClientProvider>,
);

beforeEach(() => {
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
