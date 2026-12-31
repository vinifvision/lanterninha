// @vitest-environment jsdom
// Início: o Palpite não entrega a nota no "Pra você", e o cartão do Lanterninha de Ouro respeita o prazo.
// Usa a lista de filmes, a central e as regras de verdade. Só a nuvem é falsa.
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { films } from '../lib/films';
import { queryClient } from '../lib/query';
import { nav } from '../nav';
import { Home } from './Home';

const amigo = (n: number, nome: string) => ({ id: `00000000-0000-4000-8000-00000000000${n}`, username: nome.toLowerCase(), display_name: nome });
const TETEUS = amigo(2, 'Teteus'), VANESSA = amigo(3, 'Vanessa');
const m = vi.hoisted(() => ({
  conta: { user: { id: 'eu' } as { id: string } | null, friends: { list: [] as unknown[] }, recs: [] },
  datas: () => Promise.reject(new Error('rede')) as Promise<unknown>, votos: [] as unknown[],
  diario: [] as unknown[], chutes: {} as Record<string, string[]>,
}));
vi.mock('../lib/api', () => ({ posterUrl: () => '' }));
vi.mock('../lib/sfx', () => ({ sfx: { tap: vi.fn(), tick: vi.fn() } }));
vi.mock('../components/DiscoverRow', () => ({ DiscoverRow: () => null }));
vi.mock('./FullList', () => ({ DiscoverGrid: () => null }));
vi.mock('../lib/cloud', () => ({
  cloud: {
    ouroDates: () => m.datas(), myOuro: () => Promise.resolve(m.votos),
    friendsActivity: () => Promise.resolve(m.diario), friendSeen: () => Promise.resolve({}), friendWatched: () => Promise.resolve([]),
    guessedKeys: (id: string) => Promise.resolve(new Set(m.chutes[id] || [])),
    sendGuess: (id: string, key: string) => { m.chutes[id] = [key]; return Promise.resolve(true); },
  },
  useCloud: () => m.conta,
}));

const nota = (p: object, id: number, t: string, s = 5) => ({ p, f: { id, t, s, c: false, ts: Date.now() - id * 1000 } });
const abrir = () => render(<QueryClientProvider client={queryClient}><Home /></QueryClientProvider>);
const aba = (name: RegExp) => fireEvent.click(screen.getByRole('tab', { name }));
const estrelas = () => fireEvent.keyDown(screen.getByRole('slider', { name: 'Sua nota' }), { key: 'ArrowRight' });

beforeEach(() => {
  queryClient.clear(); films.replaceAll([]); nav.tab('home');
  Object.assign(m, { diario: [], chutes: {}, votos: [], datas: () => Promise.reject(new Error('rede')) });
  m.conta.user = { id: 'eu' };
  m.conta.friends.list = [TETEUS, VANESSA];
});
afterEach(() => { cleanup(); nav.home(); vi.restoreAllMocks(); });

describe('Lanterninha de Ouro', () => {
  const cartao = () => screen.queryByRole('region', { name: 'Lanterninha de Ouro' });
  const em = (dia: string) => vi.spyOn(Date, 'now').mockReturnValue(Date.parse(dia));

  it('o "Vem aí" aparece no "Pra você" e não nas outras abas', () => {
    em('2026-12-30T12:00:00-03:00');
    abrir();
    expect(cartao()).toBeTruthy();
    aba(/Amigos/);
    expect(cartao()).toBeNull();
  });

  it('com a votação aberta, o botão abre a votação', async () => {
    em('2027-01-10T12:00:00-03:00');
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: 'Votar' }));
    expect(nav.state.overlays).toEqual([{ k: 'votar' }]);
  });

  it('quem já votou abre direto nos votos', async () => {
    em('2027-01-10T12:00:00-03:00');
    m.votos = [{ cat: 'ano', film: { id: 1, t: 'Bacurau' } }];
    abrir();
    await screen.findByText('Você já votou');
    fireEvent.click(screen.getByRole('button', { name: 'Ver ou mudar meus votos' }));
    expect(nav.state.overlays).toEqual([{ k: 'votar', start: 'lista' }]);
  });

  it('sem conta, o cartão de votar também aparece', () => {
    em('2027-01-10T12:00:00-03:00');
    m.conta.user = null;
    abrir();
    expect(screen.getByRole('button', { name: 'Votar' })).toBeTruthy();
  });

  it('vale a data do banco: dá para adiar a abertura sem publicar versão nova', async () => {
    em('2027-01-05T12:00:00-03:00');
    m.datas = () => Promise.resolve({ opens: Date.parse('2027-01-08T00:00-03:00'), closes: Date.parse('2027-01-16T00:00-03:00'), result: Date.parse('2027-01-16T19:00-03:00') });
    abrir();
    expect(await screen.findByText(/Vem aí/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Votar' })).toBeNull();
  });

  it('no dia 16 anuncia o resultado, e às 19h sai (a tela do resultado ainda não existe)', () => {
    em('2027-01-16T12:00:00-03:00');
    abrir();
    expect(screen.getByText(/É hoje/)).toBeTruthy();
    cleanup();
    em('2027-01-16T19:00:00-03:00');
    abrir();
    expect(cartao()).toBeNull();
  });
});

describe('Palpite', () => {
  const heroi = () => within(screen.getByRole('region', { name: 'Seus amigos amaram' }));

  it('a nota do Palpite aberto não aparece no "Pra você"', async () => {
    m.diario = [nota(TETEUS, 1, 'Aquarius'), nota(TETEUS, 2, 'Bacurau')];
    abrir();
    await screen.findByRole('region', { name: 'Seus amigos amaram' });
    expect(heroi().queryByText('Aquarius')).toBeNull();
    expect(heroi().getAllByText('Bacurau').length).toBeGreaterThan(0);
  });

  it('outro amigo que amou o mesmo filme continua aparecendo', async () => {
    m.diario = [nota(TETEUS, 1, 'Aquarius', 4.5), nota(VANESSA, 1, 'Aquarius')];
    abrir();
    await screen.findByRole('region', { name: 'Seus amigos amaram' });
    expect(heroi().getByText('Vanessa amou')).toBeTruthy();
    expect(heroi().queryByText(/Teteus/)).toBeNull();
  });

  it('depois do chute, a nota volta a aparecer', async () => {
    m.diario = [nota(TETEUS, 1, 'Aquarius')];
    abrir();
    aba(/Amigos/);
    await screen.findByRole('button', { name: 'Chutar' });
    estrelas();
    fireEvent.click(screen.getByRole('button', { name: 'Chutar' }));
    await screen.findByText(/A nota foi ★ 5/);
    aba(/Pra você/);
    await screen.findByRole('region', { name: 'Seus amigos amaram' });
    expect(heroi().getByText('Teteus amou')).toBeTruthy();
  });
});
