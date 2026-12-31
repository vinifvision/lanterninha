// @vitest-environment jsdom
// Enviar e ler os votos do Lanterninha de Ouro. O Supabase é falso; o resto é de verdade.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OuroVote } from './ouro';

const ID = '00000000-0000-4000-8000-000000000001';
const voto: OuroVote = { cat: 'ano', film: { id: 1, t: 'Bacurau', y: '2026', img: '/b.jpg' } };
const m = { linhas: [] as unknown[], erro: null as { message: string } | null, rpc: vi.fn(), filtros: [] as unknown[][] };

/** Consulta de mentira: guarda os filtros e devolve as linhas do teste. */
const consulta = () => {
  const q: Record<string, unknown> = {};
  for (const k of ['select', 'in', 'or', 'order', 'limit', 'range']) q[k] = () => q;
  q.eq = (...a: unknown[]) => { m.filtros.push(a); return q; };
  q.maybeSingle = () => Promise.resolve({ data: m.linhas[0] ?? null, error: m.erro });
  q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: m.linhas, error: m.erro }).then(ok);
  return q;
};

async function abrir(logado = true) {
  vi.resetModules();
  (window as unknown as Record<string, unknown>).__LANTERNINHA_TEST_CLIENT__ = {
    from: consulta, rpc: m.rpc,
    auth: { onAuthStateChange: (f: (e: string, s: unknown) => void) => f('X', logado ? { user: { id: ID, email: 'a@b.c' } } : null) },
  };
  const { cloud } = await import('./cloud');
  cloud.init();
  await vi.waitFor(() => expect(cloud.state.checked).toBe(true));
  await new Promise((r) => setTimeout(r, 0));
  m.filtros = [];
  return cloud;
}
beforeEach(() => { Object.assign(m, { linhas: [], erro: null, filtros: [] }); m.rpc.mockReset().mockResolvedValue({ error: null }); });
afterEach(() => { delete (window as unknown as Record<string, unknown>).__LANTERNINHA_TEST_CLIENT__; });

describe('Lanterninha de Ouro na nuvem', () => {
  it('manda todos os votos juntos, para a edição pedida', async () => {
    const cloud = await abrir();
    expect(await cloud.sendOuro('teste', [voto])).toBe('');
    expect(m.rpc).toHaveBeenCalledWith('ouro_send', {
      ed: 'teste', votes: [{ category: 'ano', place: 1, film_id: 1, person_id: null, info: { t: 'Bacurau', y: '2026', img: '/b.jpg' } }],
    });
  });
  it('explica quando a votação está fechada', async () => {
    const cloud = await abrir();
    m.rpc.mockResolvedValue({ error: { message: 'votacao_fechada' } });
    expect(await cloud.sendOuro('2026', [voto])).toBe('A votação não está aberta agora.');
  });
  it('explica as regras de quem pode votar', async () => {
    const cloud = await abrir();
    m.rpc.mockResolvedValue({ error: { message: 'poucos_filmes' } });
    expect(await cloud.sendOuro('2026', [voto])).toContain('pelo menos 5 filmes');
    m.rpc.mockResolvedValue({ error: { message: 'filme_nao_visto' } });
    expect(await cloud.sendOuro('2026', [voto])).toContain('entre os seus vistos');
  });
  it('sem internet, avisa em vez de quebrar', async () => {
    const cloud = await abrir();
    m.rpc.mockRejectedValue(new Error('rede'));
    expect(await cloud.sendOuro('2026', [voto])).toMatch(/tente de novo/);
  });
  it('sem conta, não envia', async () => {
    const cloud = await abrir(false);
    expect(await cloud.sendOuro('2026', [voto])).toBe('Entre na sua conta para votar.');
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it('lê só os votos da pessoa naquela edição e pula linha estragada', async () => {
    const cloud = await abrir();
    m.linhas = [{ category: 'ano', film_id: 1, person_id: null, info: { t: 'Bacurau', y: '2026', img: '/b.jpg' } }, { category: 'xyz' }];
    expect(await cloud.myOuro('2026')).toEqual([voto]);
    expect(m.filtros).toEqual([['user_id', ID], ['edition', '2026']]);
  });
  it('devolve as escolhas na ordem dos lugares, venham como vierem', async () => {
    const cloud = await abrir();
    m.linhas = [3, 1, 2].map((place) => ({ category: 'ano', place, film_id: place * 10, person_id: null, info: { t: 'F' + place } }));
    expect((await cloud.myOuro('2026')).map((v) => v.film.id)).toEqual([10, 20, 30]);
  });
  it('erro ao ler não parece "não votou"', async () => {
    const cloud = await abrir();
    m.erro = { message: 'falhou' };
    await expect(cloud.myOuro('2026')).rejects.toBeTruthy();
  });
  it('lê as datas da edição e recusa data quebrada', async () => {
    const cloud = await abrir(false);
    m.linhas = [{ opens_at: '2027-01-08T03:00:00Z', closes_at: '2027-01-16T03:00:00Z', result_at: '2027-01-16T22:00:00Z' }];
    expect((await cloud.ouroDates('2026')).opens).toBe(Date.parse('2027-01-08T00:00-03:00'));
    m.linhas = [{ opens_at: 'x' }];
    await expect(cloud.ouroDates('2026')).rejects.toBeTruthy();
  });
});
