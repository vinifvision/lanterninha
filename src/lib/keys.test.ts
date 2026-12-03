import { describe, expect, it } from 'vitest';
import { keys } from './keys';

describe('nomes dos dados na central', () => {
  it('os filmes de um amigo têm o mesmo nome em qualquer tela', () => {
    expect(keys.friendWatched('abc')).toEqual(keys.friendWatched('abc'));
    expect(keys.friendWatched('abc')).not.toEqual(keys.friendWatched('xyz'));
  });

  it('filmes e palpites do mesmo amigo não se misturam', () => {
    expect(keys.friendWatched('abc')).not.toEqual(keys.guessed('abc'));
  });

  it('"Em alta" e "Parecidos com X" são listas diferentes', () => {
    expect(keys.discover('trending')).not.toEqual(keys.discover('similar', 10));
    expect(keys.discover('similar', 10)).not.toEqual(keys.discover('similar', 11));
  });

  it('a média do filme é buscada de novo quando a sua nota muda', () => {
    expect(keys.filmStats('m10', 3.5)).not.toEqual(keys.filmStats('m10', 4));
    expect(keys.filmStats('m10', undefined)).toEqual(keys.filmStats('m10', undefined));
  });

  it('as notas dos amigos são buscadas de novo quando a lista de amigos muda', () => {
    expect(keys.filmRatings('m10', 'a,b')).not.toEqual(keys.filmRatings('m10', 'a,b,c'));
  });

  it('detalhes, elenco e notas de fora do mesmo filme não se misturam', () => {
    const nomes = [keys.details(10), keys.cast(10), keys.extRatings(10)].map((k) => JSON.stringify(k));
    expect(new Set(nomes).size).toBe(3);
  });
});
