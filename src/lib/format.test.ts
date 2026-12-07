import { afterEach, describe, expect, it, vi } from 'vitest';
import { clamp, compact, decade, decadeName, duration, fd, fmt, nFriends, notOutYet, nVotes, pastDate, pname, sinceText } from './format';

describe('fmt', () => {
  it('mostra a nota com vírgula', () => {
    expect(fmt(4.5)).toBe('4,5');
    expect(fmt(3)).toBe('3');
  });
});

describe('clamp', () => {
  it('mantém a nota entre 0,5 e 5', () => {
    expect(clamp(7)).toBe(5);
    expect(clamp(0)).toBe(0.5);
    expect(clamp(3.5)).toBe(3.5);
  });
});

describe('fd', () => {
  it('troca AAAA-MM-DD por DD/MM/AAAA', () => {
    expect(fd('2026-11-26')).toBe('26/11/2026');
  });

  it('devolve vazio sem data', () => {
    expect(fd(undefined)).toBe('');
  });
});

describe('nFriends', () => {
  it('usa singular e plural', () => {
    expect(nFriends(1)).toBe('1 amigo');
    expect(nFriends(3)).toBe('3 amigos');
  });
});

describe('duration', () => {
  it('mostra horas e minutos', () => {
    expect(duration(135)).toBe('2h15min');
    expect(duration(45)).toBe('45min');
  });

  it('devolve vazio sem duração', () => {
    expect(duration(0)).toBe('');
  });
});

describe('pname', () => {
  it('prefere o nome, depois o @usuário, depois "Alguém"', () => {
    expect(pname({ display_name: 'Vini', username: 'vini' })).toBe('Vini');
    expect(pname({ display_name: '', username: 'vini' })).toBe('@vini');
    expect(pname(null)).toBe('Alguém');
  });
});

describe('sinceText', () => {
  it('monta o texto com mês e ano', () => {
    expect(sinceText('2026-11-15T12:00:00Z')).toBe('No Lanterninha desde novembro de 2026');
  });

  it('devolve vazio com data inválida ou sem data', () => {
    expect(sinceText('não é data')).toBe('');
    expect(sinceText()).toBe('');
  });
});

describe('pastDate', () => {
  // Relógio parado em 4 de dezembro de 2026, ao meio-dia.
  afterEach(() => vi.useRealTimers());
  const hoje = () => vi.useFakeTimers({ now: new Date(2026, 11, 4, 12) });

  it('deixa passar um dia que já chegou', () => {
    hoje();
    expect(pastDate('2019-08-29')).toBe('2019-08-29');
    expect(pastDate('2026-12-04')).toBe('2026-12-04');
  });

  it('troca data no futuro pela de hoje', () => {
    hoje();
    expect(pastDate('2026-12-05')).toBe('2026-12-04');
    expect(pastDate('2030-01-01')).toBe('2026-12-04');
  });

  it('recusa o que não é um dia de verdade', () => {
    hoje();
    for (const x of ['2026-02-30', '2026-13-01', '04/12/2026', '2026-12-4', '', null, undefined, 20261204]) {
      expect(pastDate(x)).toBeUndefined();
    }
  });
});

describe('notOutYet', () => {
  // Hoje é 4 de dezembro de 2026, ao meio-dia
  afterEach(() => vi.useRealTimers());
  const hoje = () => vi.useFakeTimers({ now: new Date(2026, 11, 4, 12) });

  it('estreia depois de hoje: ainda não estreou', () => {
    hoje();
    expect(notOutYet('2026-12-05')).toBe(true);
    expect(notOutYet('2027-03-12')).toBe(true);
  });

  it('estreou hoje ou antes: pode avaliar', () => {
    hoje();
    expect(notOutYet('2026-12-04')).toBe(false);
    expect(notOutYet('1994-10-14')).toBe(false);
  });

  it('à noite ainda vale o dia de hoje', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 4, 23, 30) });
    expect(notOutYet('2026-12-05')).toBe(true);
  });

  it('sem data ou com data estranha: conta como lançado', () => {
    hoje();
    for (const x of [undefined, '', '2027', 'amanhã', '05/12/2027']) {
      expect(notOutYet(x)).toBe(false);
    }
  });
});

describe('compact', () => {
  it('encurta números grandes', () => {
    expect(compact(49)).toBe('49');
    expect(compact(1500)).toBe('1,5 mil');
    expect(compact(168473)).toBe('168 mil');
    expect(compact(733180)).toBe('733 mil');
    expect(compact(1234567)).toBe('1,2 mi');
  });
});

describe('nVotes', () => {
  it('escreve a quantidade com singular e plural', () => {
    expect(nVotes(168473, 'notas')).toBe('168 mil notas');
    expect(nVotes(49, 'críticas')).toBe('49 críticas');
    expect(nVotes(1, 'críticas')).toBe('1 crítica');
    expect(nVotes(1, 'notas')).toBe('1 nota');
  });
});

describe('década', () => {
  it('acha a década pelo ano do filme', () => {
    expect(decade('1994')).toBe('1990');
    expect(decade('2000')).toBe('2000');
    expect(decade('')).toBe('');
    expect(decade(undefined)).toBe('');
  });
  it('escreve o nome da década', () => {
    expect(decadeName('1990')).toBe('Anos 90');
    expect(decadeName('2010')).toBe('Anos 2010');
  });
});
