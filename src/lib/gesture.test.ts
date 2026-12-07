import { describe, expect, it } from 'vitest';
import { heroMotion, swipeDir } from './gesture';

describe('swipeDir', () => {
  it('espera o dedo andar um pouco antes de decidir', () => {
    expect(swipeDir(0, 0)).toBe('wait');
    expect(swipeDir(3, 5)).toBe('wait');
  });
  it('para baixo é puxar para recarregar', () => {
    expect(swipeDir(0, 12)).toBe('pull');
    expect(swipeDir(-8, 15)).toBe('pull');
  });
  it('para o lado é da fileira, mesmo descendo um pouco (o bug do arrasto duro)', () => {
    expect(swipeDir(20, 6)).toBe('other');
    expect(swipeDir(-20, 12)).toBe('other');
  });
  it('para cima é a rolagem normal da tela', () => {
    expect(swipeDir(0, -12)).toBe('other');
  });
});

describe('heroMotion', () => {
  it('na frente: tudo no lugar e aceso', () => {
    expect(heroMotion(0)).toEqual({ poster: { x: 0, s: 1, o: 1 }, text: { x: 0, o: 1 }, bg: 1 });
  });
  it('o filme anterior e o próximo somem por completo', () => {
    for (const d of [-2, -1, 1, 2]) {
      expect(heroMotion(d).poster.o).toBe(0);
      expect(heroMotion(d).text.o).toBe(0);
    }
  });
  it('o próximo entra pela direita e o atual sai pela esquerda', () => {
    expect(heroMotion(0.5).poster.x).toBeGreaterThan(0);
    expect(heroMotion(-0.5).poster.x).toBeLessThan(0);
  });
  it('no meio do caminho não aparecem dois títulos embolados', () => {
    expect(heroMotion(0.5).text.o + heroMotion(-0.5).text.o).toBeLessThan(0.2);
  });
  it('o fundo do próximo aparece por cima do atual, que continua aceso', () => {
    expect(heroMotion(1).bg).toBe(0);
    expect(heroMotion(0.5).bg).toBeCloseTo(0.5);
    expect(heroMotion(-0.5).bg).toBe(1);
  });
  it('com "reduzir movimento", nada anda nem muda de tamanho', () => {
    const m = heroMotion(0.5, true);
    expect([m.poster.x, m.poster.s, m.text.x]).toEqual([0, 1, 0]);
  });
});
