import { describe, expect, it } from 'vitest';
import { cleanRow } from './related';
import type { SearchResult } from './types';

const f = (id: number): SearchResult => ({ id, title: 'Filme ' + id, original: 'Film ' + id, year: '2020', poster: '/p' + id + '.jpg' });

describe('cleanRow', () => {
  it('tira o próprio filme da lista de parecidos', () => {
    expect(cleanRow([f(1), f(2), f(3)], 2).map((m) => m.id)).toEqual([1, 3]);
  });

  it('tira os repetidos e mantém a ordem', () => {
    expect(cleanRow([f(5), f(4), f(5), f(6), f(4)]).map((m) => m.id)).toEqual([5, 4, 6]);
  });

  it('sem filme de origem, só tira os repetidos', () => {
    expect(cleanRow([f(1), f(1)]).map((m) => m.id)).toEqual([1]);
  });

  it('lista vazia continua vazia', () => {
    expect(cleanRow([], 1)).toEqual([]);
  });
});
