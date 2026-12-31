// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { OURO_CATS, type OuroVote } from '../lib/ouro';
import { antes, camadas, entra } from './som';

describe('sons da votação', () => {
  it('cada voto toca uma nota mais alta, até a última', () => {
    expect([1, 2, 13].map(entra)).toEqual(['entra0', 'entra1', 'entra12']);
    expect(entra(99)).toBe('entra12');
  });
  it('com todos os votos já no rascunho, as notas e a música crescem do mesmo jeito', () => {
    const todos = OURO_CATS.map((cat) => ({ cat, film: { id: 1, t: 'A', y: '2026', img: '' } })) as OuroVote[];
    const semDecepcao = (step: number) => antes(todos, step).filter((v) => v.cat !== 'decepcao').length + 1;
    expect([1, 2, 5, 7, 14].map((step) => entra(semDecepcao(step)))).toEqual(['entra0', 'entra1', 'entra4', 'entra5', 'entra12']);
    expect([1, 3, 4, 7, 8].map((step) => camadas(antes(todos, step).length).filter(Boolean).length)).toEqual([1, 1, 2, 2, 3]);
  });
  it('o top 3 de uma categoria é um ingresso só', () => {
    const voto = (cat: string, id: number) => ({ cat, film: { id, t: 'A' } }) as OuroVote;
    expect(antes([voto('foto', 1), voto('foto', 2), voto('foto', 3), voto('roteiro', 1)], 3).map((v) => [v.cat, v.film.id])).toEqual([['foto', 1], ['roteiro', 1]]);
  });
  it('a música ganha camadas com 3 e com 7 votos', () => {
    expect([0, 2, 3, 6, 7].map((n) => camadas(n).filter(Boolean).length)).toEqual([1, 1, 2, 2, 3]);
  });
});
