import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import discover from './discover.js';

const pedir = (q) => discover.fetch(new Request('https://x.com/api/discover?' + q));
let pedidos;
beforeEach(() => {
  pedidos = [];
  vi.stubEnv('TMDB_KEY', 'k');
  vi.stubGlobal('fetch', async (url) => {
    pedidos.push(new URL(url));
    return Response.json({ total_pages: 3, results: [{ id: 1, title: 'A', release_date: '2026-02-01', poster_path: '/a.jpg' }, { id: 2, title: 'Sem pôster', poster_path: null }] });
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('lista do Lanterninha de Ouro', () => {
  it('pede só o que estreou no Brasil em 2026, sem pré-estreia nem clássico relançado', async () => {
    const r = await (await pedir('list=ouro&page=2')).json();
    const q = pedidos[0].searchParams;
    expect(pedidos[0].pathname).toBe('/3/discover/movie');
    expect([q.get('region'), q.get('release_date.gte'), q.get('release_date.lte')]).toEqual(['BR', '2026-01-01', '2026-12-31']);
    expect(q.get('with_release_type')).toBe('2|3|4|5|6');
    expect(q.get('primary_release_date.gte')).toBe('2024-01-01');
    expect(q.get('page')).toBe('2');
    expect(q.has('with_origin_country')).toBe(false);
    expect(r).toMatchObject({ page: 2, totalPages: 3 });
    expect(r.results.map((x) => x.id)).toEqual([1]);
  });
  it('m=br deixa só os brasileiros', async () => {
    await pedir('list=ouro&m=br');
    expect(pedidos[0].searchParams.get('with_origin_country')).toBe('BR');
  });
  it('lista que não existe é recusada sem consultar o TMDB', async () => {
    expect((await pedir('list=oscar')).status).toBe(400);
    expect(pedidos).toHaveLength(0);
  });
});
