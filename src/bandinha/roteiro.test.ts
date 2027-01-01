// O roteiro da bandinha: cada músico na hora certa e as estrelas no tempo da música.
import { describe, expect, it } from 'vitest';
import { CHEGADA, COMPASSO, humor, INICIO, MUSICOS, onde, partitura, TEMPO } from './roteiro';

describe('entrada dos músicos', () => {
  it('a pipoca abre a marcha e a lanterna, com o pôster, é a última', () => {
    const gente = (b: number) => MUSICOS.filter((k) => onde(k, INICIO + b * COMPASSO, false));
    expect(gente(0)).toEqual(['pipoca']);
    expect(gente(3)).toEqual(['pipoca', 'rolo', 'megafone', 'ingresso', 'copo']);
    expect(gente(7)).toHaveLength(6);
  });

  it('no fim, todos cabem na tela e ficam parados, no celular e no computador', () => {
    for (const pc of [false, true]) for (const k of MUSICOS) {
      const fim = onde(k, CHEGADA, pc)!;
      expect(fim).toEqual(onde(k, CHEGADA + 30, pc));
      expect(fim.x).toBeGreaterThan(0);
      expect(fim.x).toBeLessThan(pc ? 1440 : 390);
    }
  });
});

describe('a nota na música', () => {
  it('uma batida por estrela, uma por tempo, e a meia estrela com som próprio', () => {
    const { estrelas, sons } = partitura(3.5);
    expect(estrelas.map((e) => e.v)).toEqual([1, 1, 1, 0.5]);
    expect(estrelas[1].t - estrelas[0].t).toBeCloseTo(TEMPO);
    expect(sons.map((s) => s.name)).toEqual(['porta', 'banda', 'est0', 'est1', 'est2', 'meia', 'fim_media']);
  });

  it('a reação muda com a nota: triste até 2, mais ou menos até 3,5 e festa de 4 em diante', () => {
    expect([0.5, 2, 2.5, 3.5, 4, 5].map(humor)).toEqual(['baixa', 'baixa', 'media', 'media', 'alta', 'alta']);
    expect(humor()).toBe('alta'); // só "Já vi": festa, sem julgar o filme
    expect(partitura(1).sons.pop()?.name).toBe('fim_baixa');
    expect(partitura(5).sons.pop()?.name).toBe('fim');
  });

  it('nota 0,5 tem só a meia; sem nota, vai direto ao acorde final', () => {
    expect(partitura(0.5).estrelas).toMatchObject([{ i: 0, v: 0.5 }]);
    expect(partitura().sons.map((s) => s.name)).toEqual(['porta', 'banda', 'fim']);
    expect(partitura().fim).toBeGreaterThan(CHEGADA);
  });
});
