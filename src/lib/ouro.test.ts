import { afterEach, describe, expect, it, vi } from 'vitest';
import { ouroVemAi } from './ouro';

const em = (quando: string) => vi.spyOn(Date, 'now').mockReturnValue(Date.parse(quando));
afterEach(() => vi.restoreAllMocks());

describe('Vem aí o Lanterninha de Ouro', () => {
  it('vale até o último minuto de 15 de janeiro, no horário de Recife', () => {
    em('2027-01-15T23:59:00-03:00');
    expect(ouroVemAi()).toBe(true);
  });
  it('some quando o prazo passa', () => {
    em('2027-01-16T00:00:00-03:00');
    expect(ouroVemAi()).toBe(false);
  });
});
