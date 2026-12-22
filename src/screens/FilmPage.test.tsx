// @vitest-environment jsdom
// Página do filme: a minha avaliação num cartão só e as reviews dos amigos com o nome.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { films } from '../lib/films';
import type { Film } from '../lib/types';
import { nav } from '../nav';
import { FilmPage } from './FilmPage';

const amigo = (n: number, nome: string) => ({ id: `00000000-0000-4000-8000-00000000000${n}`, username: nome.toLowerCase(), display_name: nome });
const m = vi.hoisted(() => ({ notas: [] as unknown[], curtidas: {} as Record<string, string[]>, amigos: [] as unknown[] }));
vi.mock('../lib/api', () => ({
  movieDetails: () => Promise.resolve(null), movieRatings: () => Promise.resolve(null), movieCredits: () => Promise.resolve({ cast: [] }), posterUrl: () => '',
}));
vi.mock('../lib/sfx', () => ({ sfx: { tap: vi.fn() } }));
vi.mock('../lib/share', () => ({ preloadCard: vi.fn() }));
vi.mock('../lib/color', () => ({ posterColor: () => Promise.resolve(''), setTint: vi.fn() }));
vi.mock('../components/DiscoverRow', () => ({ DiscoverRow: () => null }));
vi.mock('../lib/cloud', () => ({
  cloud: { filmRatings: () => Promise.resolve(m.notas), reviewLikes: () => Promise.resolve(m.curtidas), filmStats: () => Promise.resolve(null) },
  useCloud: () => ({ user: { id: 'eu' }, profile: null, friends: { list: m.amigos } }),
}));
const visto = vi.hoisted(() => ({ markSeen: vi.fn() }));
vi.mock('../lib/seen', () => visto);

const INFO = { id: 1, t: 'Aquarius' };
const TETEUS = amigo(2, 'Teteus'), VANESSA = amigo(3, 'Vanessa'), PEDRO = amigo(4, 'Pedro');
const minha: Film = { ...INFO, s: 4.5, c: false, d: '2026-12-10', w: 'cine', note: 'A Sônia segurando o prédio' };
const nota = (p: object, note?: string) => ({ p, f: { ...INFO, s: 5, c: false, note } });
const abrir = () => render(<QueryClientProvider client={new QueryClient()}><FilmPage info={INFO} /></QueryClientProvider>);

beforeEach(() => { m.notas = []; m.curtidas = {}; m.amigos = [TETEUS, VANESSA, PEDRO]; films.replaceAll([]); });
afterEach(() => { cleanup(); nav.home(); });

const cartao = () => within(screen.getByRole('region', { name: 'Minha nota' }));
const aberto = () => nav.state.overlays.slice(-1)[0];

describe('Minha nota', () => {
  it('junta nota, review, data e lugar, e cada toque abre o seu', () => {
    films.replaceAll([{ ...minha, w: 'casa' }]);
    abrir();
    const c = cartao();
    expect(c.getByText('Excelente')).toBeTruthy();
    expect(c.getByText('Em casa')).toBeTruthy();
    fireEvent.click(c.getByRole('button', { name: 'Editar sua review' }));
    expect(aberto()).toEqual({ k: 'editor', key: 'm1' });
    fireEvent.click(c.getByRole('button', { name: 'Editar' }));
    expect(aberto()).toEqual({ k: 'filmEdit', key: 'm1' });
    fireEvent.click(c.getByRole('button', { name: 'Corrigir a nota: 4,5' }));
    expect(screen.getByRole('dialog', { name: 'Corrigir a nota' })).toBeTruthy();
  });

  it('visto no cinema, a etiqueta abre o ingresso', () => {
    films.replaceAll([{ ...minha, tk: { cine: 'Cine São Luiz' } }]);
    abrir();
    fireEvent.click(cartao().getByRole('button', { name: 'Ver o ingresso: Cine São Luiz' }));
    expect(aberto()).toEqual({ k: 'ticket', key: 'm1' });
  });

  it('quem curtiu aparece com o rosto, que abre o perfil', async () => {
    films.replaceAll([{ ...minha }]);
    m.curtidas = { eu: [TETEUS.id, 'ex-amigo'] };
    abrir();
    const rosto = await cartao().findByRole('link', { name: 'Curtida por Teteus' });
    expect(cartao().getByText('+1')).toBeTruthy();
    fireEvent.click(rosto);
    expect(nav.state.stack.slice(-1)[0]).toEqual({ k: 'friend', id: TETEUS.id });
  });

  it('sem review, convida a escrever', () => {
    films.replaceAll([{ ...minha, note: undefined }]);
    abrir();
    fireEvent.click(cartao().getByRole('button', { name: 'Escreva o que achou' }));
    expect(aberto()).toEqual({ k: 'editor', key: 'm1' });
    expect(cartao().queryByText(/vez/)).toBeNull();
  });

  it('quem reviu tem a outra vez recolhida, com o Editar só dela', () => {
    films.replaceAll([{ ...minha, n: 2, old: [{ s: 4, d: '2024-03-14', w: 'cine', note: 'Primeira' }] }]);
    abrir();
    const linha = cartao().getByRole('button', { name: /Da outra vez/ });
    expect(linha.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(linha);
    expect(linha.getAttribute('aria-expanded')).toBe('true');
    expect(cartao().getByText('14 mar 2024, no cinema')).toBeTruthy();
    fireEvent.click(cartao().getAllByRole('button', { name: 'Editar' })[1]);
    expect(aberto()).toEqual({ k: 'filmEdit', key: 'm1', no: 0 });
  });

  it('várias vezes viram uma linha só', () => {
    films.replaceAll([{ ...minha, n: 3, old: [{ s: 4 }, { s: 3 }] }]);
    abrir();
    fireEvent.click(cartao().getByRole('button', { name: 'Outras 2 vezes' }));
    expect(cartao().getByRole('button', { name: /Primeira vez/ })).toBeTruthy();
  });

  it('sem amigos, não mostra o Indicar', () => {
    films.replaceAll([{ ...minha }]);
    abrir();
    expect(screen.getByRole('button', { name: 'Indicar' })).toBeTruthy();
    cleanup();
    m.amigos = [];
    abrir();
    expect(screen.queryByRole('button', { name: 'Indicar' })).toBeNull();
  });
});

describe('Reviews dos amigos', () => {
  it('mostra o nome do amigo, e tocar abre a review dele', async () => {
    m.notas = [nota(TETEUS, 'O Kleber filma Recife')];
    abrir();
    const c = within(await screen.findByRole('region', { name: 'Reviews dos amigos' }));
    expect(c.getByText('Teteus')).toBeTruthy();
    expect(c.queryByText(/Ver todas/)).toBeNull();
    fireEvent.click(c.getByRole('button', { name: 'Ler a review de Teteus' }));
    expect(nav.state.overlays.slice(-1)[0]).toMatchObject({ k: 'reviews', focusId: TETEUS.id, known: { p: TETEUS } });
  });

  it('só a nota do amigo já conta como vista; a review, só ao abrir', async () => {
    visto.markSeen.mockClear();
    m.notas = [nota(TETEUS, 'Um'), nota(VANESSA)];
    abrir();
    await screen.findByText('Teteus');
    expect(visto.markSeen).toHaveBeenCalledTimes(1);
    expect(visto.markSeen).toHaveBeenCalledWith('eu', m.notas[1]);
  });

  it('com mais de duas, mostra duas e o "Ver todas"', async () => {
    m.notas = [nota(TETEUS, 'Um'), nota(VANESSA, 'Dois'), nota(PEDRO, 'Três')];
    abrir();
    expect(await screen.findByText(/Ver todas \(3\)/)).toBeTruthy();
    expect(screen.queryByText('Três')).toBeNull();
  });
});
