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
});
