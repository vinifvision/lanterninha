import { describe, expect, it } from 'vitest';
import { fromMdblist } from './_mdblist.js';

// Parte da resposta real do MDBList para "Pinóquio por Guillermo del Toro" (dezembro de 2026)
const PINOQUIO = {
  title: "Guillermo del Toro's Pinocchio",
  ids: { imdb: 'tt1488589', tmdb: 555604 },
  ratings: [
    { source: 'imdb', value: 7.5, score: 75, votes: 168473, url: 2492 },
    { source: 'metacritic', value: 79, score: 79, votes: 49, url: '/guillermo-del-toros-pinocchio' },
    { source: 'metacriticuser', value: 8.2, score: 82, votes: 331, url: null },
    { source: 'trakt', value: 79, score: 79, votes: 10145, url: null },
    { source: 'tomatoes', value: null, score: null, votes: null, url: null, fresh: 0 },
    { source: 'popcorn', value: null, score: null, votes: null, url: null },
    { source: 'tmdb', value: 79, score: 79, votes: 3551, url: null },
    { source: 'letterboxd', value: 4, score: 80, votes: 733180, url: '/film/guillermo-del-toros-pinocchio/' },
    { source: 'rogerebert', value: 4, score: null, votes: null, url: 'guillermo-del-toros-pinocchio-2022' },
  ],
};

describe('fromMdblist', () => {
  it('separa IMDb, Letterboxd e Metacritic com a quantidade de avaliações', () => {
    const r = fromMdblist(PINOQUIO);
    expect(r.imdbId).toBe('tt1488589');
    expect([r.imdb, r.imdbVotes]).toEqual([7.5, 168473]);
    expect([r.lb, r.lbVotes, r.lbUrl]).toEqual([4, 733180, '/film/guillermo-del-toros-pinocchio/']);
    expect([r.mc, r.mcVotes, r.mcUrl]).toEqual([79, 49, '/guillermo-del-toros-pinocchio']);
  });

  it('Rotten Tomatoes vazio fica vazio (nada de nota de outro filme)', () => {
    const r = fromMdblist(PINOQUIO);
    expect([r.rt, r.rtVotes, r.rtUrl]).toEqual([null, null, null]);
  });

  it('lê o Rotten Tomatoes quando ele vem', () => {
    const r = fromMdblist({ ratings: [{ source: 'tomatoes', value: 96, votes: 298, url: '/m/guillermo_del_toros_pinocchio' }] });
    expect([r.rt, r.rtVotes, r.rtUrl]).toEqual([96, 298, '/m/guillermo_del_toros_pinocchio']);
  });

  it('ignora nota fora da escala, link estranho e resposta quebrada', () => {
    const r = fromMdblist({ ids: { imdb: 'abc' }, ratings: [
      { source: 'letterboxd', value: 9, votes: 10 },
      { source: 'metacritic', value: 70, votes: 5, url: 'https://site-estranho.com' },
    ] });
    expect(r.imdbId).toBe('');
    expect(r.lb).toBeNull();
    expect([r.mc, r.mcUrl]).toEqual([70, null]);
    expect(fromMdblist(null).imdb).toBeNull();
    expect(fromMdblist({ ratings: 'x' }).lb).toBeNull();
  });
});
