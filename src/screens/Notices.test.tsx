// @vitest-environment jsdom
// Avisos: a bolinha do sininho, o que espera resposta, a nota depois do convite e as curtidas.
// Usa a lista de filmes, a central e as regras de verdade. Só a nuvem é falsa.
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Bell } from '../components/Bell';
import type { MyLikes, SeenMap } from '../lib/avisos';
import { films } from '../lib/films';
import { queryClient } from '../lib/query';
import { refresh } from '../lib/refresh';
import type { CineTag, Film } from '../lib/types';
import { nav } from '../nav';
import { Notices } from './Notices';

const amigo = (n: number, nome: string) => ({ id: `00000000-0000-4000-8000-00000000000${n}`, username: nome.toLowerCase(), display_name: nome });
const TETEUS = amigo(2, 'Teteus'), BIA = amigo(5, 'Bia');
const m = vi.hoisted(() => ({
  conta: { user: { id: 'eu' }, friends: { list: [] as unknown[], incoming: [] as unknown[] }, tags: [] as unknown[] },
  curtidas: { likes: [], seen: {} } as MyLikes, meta: {} as Record<string, unknown>, accept: vi.fn(), remove: vi.fn(),
}));
vi.mock('../lib/api', () => ({ posterUrl: () => '' }));
vi.mock('../lib/sfx', () => ({ sfx: { tap: vi.fn(), tick: vi.fn(), rip: vi.fn() } }));
vi.mock('../lib/cloud', () => ({
  cloud: {
    state: { user: null },
    myLikes: () => Promise.resolve(m.curtidas), markLikesSeen: (s: SeenMap) => { m.curtidas = { ...m.curtidas, seen: { ...m.curtidas.seen, ...s } }; return Promise.resolve(); },
    accountData: () => m.meta, saveAccountData: (d: object) => { Object.assign(m.meta, d); }, loadFriends: () => Promise.resolve(),
    acceptFriend: m.accept, removeFriend: m.remove,
    answerTag: (t: CineTag, ok: boolean) => { if (ok) films.fromTag(t.film, t.cine, t.seen); return Promise.resolve(null); },
  },
  useCloud: () => m.conta,
}));

const CONVITE = { id: 7, p: TETEUS, film: { id: 2, t: 'Bacurau' }, cine: 'São Luiz', seen: '2026-12-01' } as unknown as CineTag;
const ver = (el: JSX.Element) => render(<QueryClientProvider client={queryClient}>{el}</QueryClientProvider>);
const estrelas = () => fireEvent.keyDown(screen.getByRole('slider', { name: 'Sua nota' }), { key: 'ArrowRight' });
const curtida = () => {
  films.replaceAll([{ id: 1, t: 'Aquarius', s: 5, c: false, note: 'Lindo' }]);
  m.curtidas = { likes: [{ key: 'm1', by: TETEUS.id, at: Date.now() }], seen: {} };
};

beforeEach(() => {
  queryClient.clear(); films.replaceAll([]); nav.tab('home'); vi.clearAllMocks();
  Object.assign(m, { curtidas: { likes: [], seen: {} }, meta: {} });
  Object.assign(m.conta, { friends: { list: [TETEUS], incoming: [] }, tags: [] });
});
afterEach(() => { cleanup(); nav.home(); vi.useRealTimers(); });

describe('A bolinha do sininho', () => {
  const acesa = () => screen.queryByRole('button', { name: 'Avisos, tem novidade' });

  it.each([
    ['curtida', curtida],
    ['convite', () => { m.conta.tags = [CONVITE]; }],
    ['pedido de amizade', () => { m.conta.friends.incoming = [BIA]; }],
  ])('acende com %s e apaga depois de abrir os Avisos', async (_nome, chegar) => {
    chegar();
    ver(<Bell />);
    await waitFor(() => expect(acesa()).toBeTruthy());
    cleanup();
    ver(<Notices />);
    await act(async () => { await Promise.resolve(); });
    await waitFor(() => expect(Object.keys(m.meta).length + Object.keys(m.curtidas.seen).length).toBe(1));
    cleanup();
    ver(<Bell />);
    await act(async () => { await Promise.resolve(); });
    expect(acesa()).toBeNull();
  });

  it('sem nada novo, fica apagada, e tocar abre os Avisos', () => {
    ver(<Bell />);
    fireEvent.click(screen.getByRole('button', { name: 'Avisos' }));
    expect(nav.state.stack).toEqual([{ k: 'notices' }]);
  });
});

describe('Curtidas', () => {
  it('a nova continua em "Novos" até eu tocar; tocar abre a minha review e ela desce para "Antes"', async () => {
    curtida();
    ver(<Notices />);
    await waitFor(() => expect(m.curtidas.seen.m1).toBeTruthy());
    const novos = within(screen.getByRole('region', { name: 'Novos' }));
    fireEvent.click(novos.getByRole('button', { name: /Teteus curtiu sua review de Aquarius/ }));
    expect(nav.state.overlays.slice(-1)[0]).toMatchObject({ k: 'reviews', info: { id: 1 } });
    expect(screen.queryByRole('region', { name: 'Novos' })).toBeNull();
    expect(within(screen.getByRole('region', { name: 'Antes' })).getByText('Teteus')).toBeTruthy();
  });

  it('puxar para recarregar também desce as que já foram vistas', async () => {
    curtida();
    ver(<Notices />);
    await waitFor(() => expect(m.curtidas.seen.m1).toBeTruthy());
    expect(screen.getByRole('region', { name: 'Novos' })).toBeTruthy();
    await act(async () => { await refresh.run(); });
    expect(screen.queryByRole('region', { name: 'Novos' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Antes' })).toBeTruthy();
  });

  it('já vista, aparece em "Antes"', async () => {
    curtida();
    m.curtidas.seen = { m1: Date.now() };
    ver(<Notices />);
    expect(await screen.findByRole('region', { name: 'Antes' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Novos' })).toBeNull();
  });

  it('sem nada, diz que está tudo em dia', async () => {
    ver(<Notices />);
    expect(await screen.findByText('Tudo em dia')).toBeTruthy();
  });
});

describe('Pedido de amizade', () => {
  it('aceita e recusa ali mesmo, e mostra o erro se não der', async () => {
    m.accept.mockResolvedValue('Não consegui aceitar agora.');
    m.remove.mockResolvedValue('');
    m.conta.friends.incoming = [BIA];
    ver(<Notices />);
    fireEvent.click(screen.getByRole('button', { name: 'Aceitar' }));
    expect(m.accept).toHaveBeenCalledWith(BIA.id);
    expect(await screen.findByText('Não consegui aceitar agora.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Recusar' }));
    await waitFor(() => expect(m.remove).toHaveBeenCalledWith(BIA.id));
  });
});

describe('Convite de ingresso', () => {
  const fui = () => {
    vi.useFakeTimers();
    m.conta.tags = [CONVITE];
    ver(<Notices />);
    fireEvent.click(screen.getByRole('button', { name: 'Sim, eu fui' }));
    m.conta.tags = [];
    act(() => { vi.advanceTimersByTime(600); });
  };

  it('oferece a nota ali mesmo, salva e convida a escrever', () => {
    fui();
    expect(screen.getByText('Qual nota você dá pro filme?')).toBeTruthy();
    expect(nav.state.overlays).toHaveLength(0);
    expect((screen.getByRole('button', { name: 'Salvar nota' }) as HTMLButtonElement).disabled).toBe(true);
    estrelas();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar nota 0,5' }));
    expect(films.find({ id: 2, t: '' })).toMatchObject({ s: 0.5, w: 'cine', d: '2026-12-01', tk: { cine: 'São Luiz' } });
    expect(screen.getByText('Nota salva. O que achou do filme?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Escrever review' }));
    expect(nav.state.overlays.slice(-1)[0]).toEqual({ k: 'editor', key: 'm2' });
  });

  it('"Depois" fecha e o filme continua só como visto', () => {
    fui();
    fireEvent.click(screen.getByRole('button', { name: 'Depois' }));
    expect(screen.queryByText(/Qual nota você dá/)).toBeNull();
    expect((films.find({ id: 2, t: '' }) as Film).st).toBe('seen');
  });

  it('filme que já tem nota não oferece: abre o ingresso', () => {
    films.replaceAll([{ id: 2, t: 'Bacurau', s: 4, c: false }]);
    fui();
    expect(screen.queryByText(/Qual nota você dá/)).toBeNull();
    expect(nav.state.overlays.slice(-1)[0]).toEqual({ k: 'ticket', key: 'm2' });
  });
});
