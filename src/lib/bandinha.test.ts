// @vitest-environment jsdom
// O primeiro filme do ano: qual é, quando vira festa e a garantia de que aparece uma vez só por ano.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bandinha, firstOfYear, opensYear, testBandinha, thisYear } from './bandinha';
import type { Film } from './types';

const m = vi.hoisted(() => ({ conta: {} as Record<string, unknown>, salva: vi.fn() }));
vi.mock('./cloud', () => ({ cloud: { accountData: () => m.conta, saveAccountData: m.salva } }));

const filme = (id: number, d?: string, extra: Partial<Film> = {}): Film => ({ id, t: `Filme ${id}`, c: false, s: 4, d, ts: id, ...extra });
beforeEach(() => { localStorage.clear(); m.conta = {}; m.salva.mockClear(); });

describe('primeiro filme do ano', () => {
  it('o ano vem da data, sem número fixo', () => {
    expect(thisYear(new Date(2027, 0, 1))).toBe('2027');
    expect(thisYear(new Date(2031, 11, 31))).toBe('2031');
  });

  it('é o de data mais antiga no ano; no mesmo dia, o registrado antes', () => {
    const lista = [filme(3, '2027-01-05'), filme(2, '2027-01-02'), filme(1, '2027-01-02'), filme(9, '2026-12-31'), filme(8)];
    expect(firstOfYear(lista, '2027')?.id).toBe(1);
    expect(firstOfYear(lista, '2028')).toBeNull();
  });

  it('só marcado como visto também conta', () => {
    expect(firstOfYear([filme(1, '2027-01-02', { s: undefined })], '2027')?.id).toBe(1);
  });

  it('vira festa só quando é o único do ano', () => {
    expect(opensYear([filme(1, '2027-01-02'), filme(2, '2026-05-05')], 'm1', '2027')).toBe(true);
    expect(opensYear([filme(1, '2027-01-02'), filme(2, '2026-05-05')], 'm2', '2027')).toBe(false);
    expect(opensYear([filme(1, '2027-01-02'), filme(2, '2027-01-03')], 'm2', '2027')).toBe(false);
  });
});

describe('uma vez por ano', () => {
  it('depois de vista não volta, mas no ano seguinte sim', () => {
    expect(bandinha.due('2027')).toBe(true);
    bandinha.seen('2027');
    expect(bandinha.due('2027')).toBe(false);
    expect(bandinha.due('2028')).toBe(true);
  });

  it('vista em outro aparelho: a conta lembra', () => {
    m.conta = { bandinha: '2027' };
    expect(bandinha.due('2027')).toBe(false);
  });

  it('testando fora do site publicado, não gasta a estreia da conta', () => {
    bandinha.seen('2027');
    expect(m.salva).not.toHaveBeenCalled();
  });

  it('o modo de teste não existe no site publicado', () => {
    expect(testBandinha(true, { hostname: 'localhost', search: '?bandinha' })).toBe(true);
    expect(testBandinha(false, { hostname: 'x-git-fix.vercel.app', search: '?bandinha' })).toBe(true);
    expect(testBandinha(false, { hostname: 'lanterninha.com', search: '?bandinha' })).toBe(false);
    expect(testBandinha(true, { hostname: 'localhost', search: '' })).toBe(false);
  });
});
