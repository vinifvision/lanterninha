// @vitest-environment jsdom
// O que entra na imagem "Seus favoritos". O desenho em si é conferido no navegador (tests/e2e/favoritos.e2e.ts).
import { describe, expect, it } from 'vitest';
import type { OuroCat } from '../lib/ouro';
import { favPlan, shortName, type Fav } from './favoritos-imagem';

const voto = (cat: OuroCat, t: string): Fav => ({ cat, film: { id: t.length, t, y: '2026', img: '' } });
const nomes = (p: ReturnType<typeof favPlan>) => [p.hero?.film.t, p.rest.map((v) => v.film.t), p.bad?.film.t];

describe('o que vai na imagem', () => {
  it('só o 1º de cada categoria, com o Filme do ano em destaque', () => {
    expect(nomes(favPlan([voto('foto', 'A'), voto('foto', 'B'), voto('ano', 'C'), voto('ano', 'D'), voto('nac', 'E')], true))).toEqual(['C', ['E', 'A'], undefined]);
  });
  it('sem Filme do ano, a categoria seguinte vira o destaque', () => {
    expect(nomes(favPlan([voto('surpresa', 'A'), voto('terror', 'B')], true))).toEqual(['B', ['A'], undefined]);
  });
  it('a decepção fica à parte, nunca em destaque, e some quando a pessoa desliga', () => {
    const votos = [voto('decepcao', 'Ruim'), voto('trilha', 'A')];
    expect(nomes(favPlan(votos, true))).toEqual(['A', [], 'Ruim']);
    expect(nomes(favPlan(votos, false))).toEqual(['A', [], undefined]);
    expect(favPlan([voto('decepcao', 'Ruim')], true).hero).toBeUndefined();
  });
});

it('nome comprido vira o primeiro nome', () => {
  expect(shortName('Vinícius Fernandes')).toBe('Vinícius Fernandes'); // nome e sobrenome cabem
  expect(shortName('@usuario_com_20_letra')).toBe('@usuario_com_20_letra');
  expect(shortName('Maria Fernanda de Albuquerque Lins')).toBe('Maria');
});
