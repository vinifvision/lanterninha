import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cineSessions, cleanFilm, draftKey, entriesOf, fhash, films, isRated, nthTime, pastOf, pushPast, sessionAt, taggedBy } from './films';
import { drafts, editDrafts } from './draft';
import { today } from './format';
import type { Film, RatedFilm } from './types';

const AMIGO = '123e4567-e89b-12d3-a456-426614174000';
const CAMPOS = ['t', 's', 'st', 'c', 'id', 'y', 'o', 'img', 'p', 'n', 'd', 'col', 'ts', 'note', 'sp', 'by', 'w', 'tk', 'com'];

// Cada teste começa com a lista vazia, para um não interferir no outro.
beforeEach(() => films.replaceAll([]));

describe('cleanFilm: o que não entra', () => {
  it('recusa o que nem é um filme', () => {
    for (const lixo of [null, undefined, 'Bacurau', 42, true, [], {}]) expect(cleanFilm(lixo)).toBeNull();
  });

  it('recusa filme sem título ou com título só de espaços', () => {
    expect(cleanFilm({ s: 4 })).toBeNull();
    expect(cleanFilm({ t: '   ', s: 4 })).toBeNull();
    expect(cleanFilm({ t: 123, s: 4 })).toBeNull();
  });

  it('recusa nota fora de 0,5 a 5 ou que não é número', () => {
    for (const s of [0, -1, 6, 5.5, NaN, Infinity, 'abc', true, [4], { v: 4 }, null]) {
      expect(cleanFilm({ t: 'Bacurau', s })).toBeNull();
    }
  });

  it('recusa estado inventado quando não tem nota', () => {
    expect(cleanFilm({ t: 'Bacurau', st: 'admin' })).toBeNull();
  });
});

describe('cleanFilm: o que entra', () => {
  it('aceita um filme avaliado e tira os espaços do título', () => {
    expect(cleanFilm({ t: '  Bacurau ', s: 4.5, c: true, id: 1, y: '2019' }))
      .toEqual({ t: 'Bacurau', s: 4.5, c: true, id: 1, y: '2019' });
  });

  it('arredonda a nota para meia estrela', () => {
    expect(cleanFilm({ t: 'A', s: 3.7 })?.s).toBe(3.5);
    expect(cleanFilm({ t: 'A', s: 4.8 })?.s).toBe(5);
  });

  it('aceita nota escrita como texto', () => {
    expect(cleanFilm({ t: 'A', s: '4.5' })?.s).toBe(4.5);
  });

  it('filme com estado não leva nota junto', () => {
    const f = cleanFilm({ t: 'A', st: 'want', s: 5 });
    expect(f?.st).toBe('want');
    expect(f?.s).toBeUndefined();
  });
});

describe('cleanFilm: limites de tamanho', () => {
  it('corta título, review, cinema e "indicado por"', () => {
    expect(cleanFilm({ t: 'a'.repeat(300), s: 4 })?.t).toHaveLength(120);
    expect(cleanFilm({ t: 'A', s: 4, note: 'b'.repeat(6000) })?.note).toHaveLength(5000);
    expect(cleanFilm({ t: 'A', st: 'want', by: 'c'.repeat(100) })?.by).toHaveLength(44);
    expect(cleanFilm({ t: 'A', s: 4, w: 'cine', tk: { cine: 'd'.repeat(100) } })?.tk?.cine).toHaveLength(60);
  });

  it('guarda no máximo 12 amigos', () => {
    const muitos = Array(30).fill(AMIGO);
    expect(cleanFilm({ t: 'A', s: 4, com: muitos })?.com).toHaveLength(12);
    expect(cleanFilm({ t: 'A', s: 4, w: 'cine', tk: { with: muitos } })?.tk?.with).toHaveLength(12);
  });
});

describe('cleanFilm: dado malicioso ou no formato errado', () => {
  it('descarta pôster que não é um caminho do TMDB', () => {
    expect(cleanFilm({ t: 'A', s: 4, img: '/abc123.jpg' })?.img).toBe('/abc123.jpg');
    for (const img of ['https://site-estranho.com/x.jpg', 'javascript:alert(1)', '/../../x', '//x.com/a.jpg']) {
      expect(cleanFilm({ t: 'A', s: 4, img })?.img).toBeUndefined();
    }
  });

  it('descarta cor, data, ano e id no formato errado', () => {
    const f = cleanFilm({ t: 'A', s: 4, col: 'red', d: '26/11/2026', y: 2019, id: '12' });
    expect(f).toEqual({ t: 'A', s: 4, c: false });
    expect(cleanFilm({ t: 'A', s: 4, id: 1.5 })?.id).toBeUndefined();
    expect(cleanFilm({ t: 'A', s: 4, y: '20199' })?.y).toBeUndefined();
  });

  it('descarta amigos com id que não é UUID', () => {
    const f = cleanFilm({ t: 'A', s: 4, com: [AMIGO, 'robert); drop table', 7, null] });
    expect(f?.com).toEqual([AMIGO]);
    expect(cleanFilm({ t: 'A', s: 4, com: ['x'] })?.com).toBeUndefined();
  });

  it('descarta momento infinito, negativo ou no futuro', () => {
    for (const ts of [Infinity, -5, 0, Date.now() + 10 * 86_400_000, '123']) {
      expect(cleanFilm({ t: 'A', s: 4, ts })?.ts).toBeUndefined();
    }
    expect(cleanFilm({ t: 'A', s: 4, ts: 1_700_000_000_000.4 })?.ts).toBe(1_700_000_000_000);
  });

  it('descarta nota anterior e contagem fora do limite', () => {
    expect(cleanFilm({ t: 'A', s: 4, p: 7, n: 1 })).toEqual({ t: 'A', s: 4, c: false });
    expect(cleanFilm({ t: 'A', s: 4, n: 3 })?.n).toBe(3);
  });

  it('ignora campos que não são do app', () => {
    const veneno = JSON.parse('{"t":"A","s":4,"admin":true,"user_id":"outra-pessoa","__proto__":{"hack":1}}');
    const f = cleanFilm(veneno)!;
    expect(Object.keys(f).every((k) => CAMPOS.includes(k))).toBe(true);
    expect((f as unknown as Record<string, unknown>).hack).toBeUndefined();
    expect(({} as Record<string, unknown>).hack).toBeUndefined();
  });

  it('só marca spoiler quando tem review', () => {
    expect(cleanFilm({ t: 'A', s: 4, sp: true })?.sp).toBeUndefined();
    expect(cleanFilm({ t: 'A', s: 4, note: 'ótimo', sp: true })?.sp).toBe(true);
    expect(cleanFilm({ t: 'A', s: 4, note: 'ótimo', sp: 'true' })?.sp).toBeUndefined();
  });

  it('só guarda ingresso quando viu no cinema', () => {
    expect(cleanFilm({ t: 'A', s: 4, w: 'casa', tk: { cine: 'Cinema da Fundação' } })?.tk).toBeUndefined();
    expect(cleanFilm({ t: 'A', s: 4, w: 'cine', tk: { cine: 'Cinema da Fundação' } })?.tk).toEqual({ cine: 'Cinema da Fundação' });
    expect(cleanFilm({ t: 'A', s: 4, w: 'praia' })?.w).toBeUndefined();
  });

  it('"indicado por" só vale para filme sem nota', () => {
    expect(cleanFilm({ t: 'A', s: 4, by: 'Teteus' })?.by).toBeUndefined();
  });
});

const avaliado = (s: number, extra: Partial<Film> = {}): RatedFilm => ({ t: 'Bacurau', id: 1, s, c: false, ...extra });

describe('films.putRated', () => {
  it('coloca o filme novo no topo', () => {
    films.setStatus({ id: 2, t: 'Aquarius' }, 'want');
    expect(films.putRated(avaliado(4.5))).toBeNull();
    expect(films.all[0].t).toBe('Bacurau');
    expect(films.all).toHaveLength(2);
  });

  it('substitui o registro anterior do mesmo filme e devolve o antigo', () => {
    const antigo = films.setStatus({ id: 1, t: 'Bacurau' }, 'want');
    expect(films.putRated(avaliado(4))).toBe(antigo);
    expect(films.all).toHaveLength(1);
    expect(films.all[0].s).toBe(4);
  });

  it('undoRated volta a lista ao que era', () => {
    const antigo = films.setStatus({ id: 1, t: 'Bacurau' }, 'want');
    const nota = avaliado(4);
    films.undoRated(nota, films.putRated(nota));
    expect(films.all).toEqual([antigo]);
  });
});

describe('films.setStatus', () => {
  it('filme já visto não perde a data e o ingresso', () => {
    const visto = films.fromTag({ id: 1, t: 'Bacurau' }, 'Cinema São Luiz', '2025-01-10');
    expect(films.setStatus({ id: 1, t: 'Bacurau' }, 'seen')).toBe(visto);
    expect(films.setStatus({ id: 1, t: 'Bacurau' }, 'want')).toBe(visto);
    expect(visto).toMatchObject({ st: 'seen', d: '2025-01-10', tk: { cine: 'Cinema São Luiz' } });
  });

  it('com confirmação, o filme visto volta para Quero ver', () => {
    films.setStatus({ id: 1, t: 'Bacurau' }, 'seen');
    expect(films.setStatus({ id: 1, t: 'Bacurau' }, 'want', undefined, true).st).toBe('want');
  });

  it('nunca rebaixa um filme avaliado', () => {
    const nota = avaliado(4.5);
    films.putRated(nota);
    expect(films.setStatus({ id: 1, t: 'Bacurau' }, 'want')).toBe(nota);
    expect(films.setStatus({ id: 1, t: 'Bacurau' }, 'seen')).toBe(nota);
    expect(films.all).toEqual([nota]);
    expect(isRated(films.all[0])).toBe(true);
  });

  it('pode marcar como visto sem data, e não apaga a que já existe', () => {
    expect(films.setStatus({ id: 1, t: 'Bacurau' }, 'seen', undefined, false, '')).not.toHaveProperty('d');
    films.setStatus({ id: 2, t: 'Aquarius' }, 'seen');
    expect(films.setStatus({ id: 2, t: 'Aquarius' }, 'seen', undefined, false, '').d).toBe(today());
  });

  it('marca como visto com a data de hoje', () => {
    expect(films.setStatus({ id: 1, t: 'Bacurau' }, 'seen').d).toBe(today());
  });

  it('mantém a data de visto que já existia', () => {
    films.replaceAll([{ t: 'Bacurau', id: 1, st: 'seen', c: false, d: '2025-01-10' }]);
    expect(films.setStatus({ id: 1, t: 'Bacurau' }, 'seen').d).toBe('2025-01-10');
  });

  it('mantém o "indicado por" ao salvar de novo no Quero ver', () => {
    films.setStatus({ id: 1, t: 'Bacurau' }, 'want', 'Teteus');
    expect(films.setStatus({ id: 1, t: 'Bacurau' }, 'want').by).toBe('Teteus');
    expect(films.all).toHaveLength(1);
  });
});

describe('films.merge', () => {
  it('conta os filmes novos e os atualizados', () => {
    films.setStatus({ id: 1, t: 'Bacurau' }, 'want');
    const r = films.merge([avaliado(4), { t: 'Aquarius', id: 2, s: 5, c: false }]);
    expect(r).toEqual({ added: 1, updated: 1 });
    expect(films.all).toHaveLength(2);
  });

  it('mantém a ordem do backup, com o primeiro no topo', () => {
    films.merge([{ t: 'A', s: 4, c: false }, { t: 'B', s: 3, c: false }]);
    expect(films.all.map((f) => f.t)).toEqual(['A', 'B']);
  });

  it('nunca rebaixa um filme avaliado', () => {
    films.putRated(avaliado(4.5));
    const r = films.merge([
      { t: 'Bacurau', id: 1, st: 'want', c: false },
      { t: 'Bacurau', id: 1, st: 'seen', c: false },
    ]);
    expect(r).toEqual({ added: 0, updated: 0 });
    expect(films.all).toHaveLength(1);
    expect(films.all[0].s).toBe(4.5);
  });

  it('backup de antes de rever não apaga as vezes anteriores', () => {
    films.putRated({ ...avaliado(5), n: 2, p: 3, old: [{ s: 3, note: 'Primeira vez' }] });
    expect(films.merge([avaliado(3)])).toEqual({ added: 0, updated: 0 });
    expect(films.all[0].old).toEqual([{ s: 3, note: 'Primeira vez' }]);
  });

  it('troca a nota quando o backup também tem nota', () => {
    films.putRated(avaliado(3));
    films.merge([avaliado(5)]);
    expect(films.all[0].s).toBe(5);
  });

  it('dá um momento ao filme que chega sem', () => {
    films.merge([{ t: 'A', s: 4, c: false }]);
    expect(films.all[0].ts).toBeGreaterThan(0);
  });
});

describe('cleanFilm: datas e números', () => {
  afterEach(() => vi.useRealTimers());

  it('data de quando viu no futuro vira hoje', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 4, 12) });
    expect(cleanFilm({ t: 'A', s: 4, d: '2027-01-10' })?.d).toBe('2026-12-04');
    expect(cleanFilm({ t: 'A', s: 4, d: '2026-11-20' })?.d).toBe('2026-11-20');
  });

  it('recusa data que não existe', () => {
    expect(cleanFilm({ t: 'A', s: 4, d: '2026-02-31' })?.d).toBeUndefined();
  });

  it('recusa id do TMDB zero ou negativo', () => {
    expect(cleanFilm({ t: 'A', s: 4, id: 0 })?.id).toBeUndefined();
    expect(cleanFilm({ t: 'A', s: 4, id: -5 })?.id).toBeUndefined();
  });

  it('arredonda a nota anterior para meia estrela e limita as vezes vistas', () => {
    expect(cleanFilm({ t: 'A', s: 4, p: 3.7 })?.p).toBe(3.5);
    expect(cleanFilm({ t: 'A', s: 4, n: 1_000_000 })?.n).toBe(999);
  });
});

describe('films.fromTag', () => {
  afterEach(() => vi.useRealTimers());

  it('data do amigo no futuro vira hoje', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 4, 12) });
    expect(films.fromTag({ t: 'Bacurau', id: 1 }, 'Cinema São Luiz', '2027-03-01').d).toBe('2026-12-04');
  });
});

describe('Vezes anteriores (Revi)', () => {
  const primeira = { s: 4, ts: 10, d: '2024-03-14', w: 'cine' as const, tk: { cine: 'São Luiz', with: [AMIGO] }, note: 'Chorei', sp: true };

  it('guarda tudo da vez anterior, sem repetir os dados do filme', () => {
    expect(pushPast({ t: 'Bacurau', id: 1, c: false, img: '/a.jpg', ...primeira })).toEqual([primeira]);
  });

  it('a mais nova fica na frente', () => {
    expect(pushPast({ t: 'A', c: false, s: 5, old: [{ s: 4 }, { s: 3 }] })).toEqual([{ s: 5 }, { s: 4 }, { s: 3 }]);
  });

  it('o Revi antigo só tinha a nota anterior: ela não se perde', () => {
    expect(pastOf({ t: 'A', c: false, s: 5, p: 3, n: 2 })).toEqual([{ s: 3 }]);
    expect(pushPast({ t: 'A', c: false, s: 5, p: 3, n: 2 })).toEqual([{ s: 5 }, { s: 3 }]);
  });

  it('cleanFilm confere cada vez com as regras de um filme avaliado', () => {
    const f = cleanFilm({ t: 'A', s: 5, old: [primeira, { s: 9 }, null, 'x', { s: 3, d: '2024-02-31', w: 'lua', invasor: 1, note: 'b'.repeat(6000) }] });
    expect(f?.old).toHaveLength(2);
    expect(f?.old?.[0]).toEqual(primeira);
    expect(f?.old?.[1]).toEqual({ s: 3, note: 'b'.repeat(5000) });
    expect(cleanFilm({ t: 'A', s: 5, old: Array(50).fill({ s: 3 }) })?.old).toHaveLength(30);
  });

  it('mudar uma vez anterior conta como mudança para a sincronização', () => {
    const f: Film = { t: 'A', s: 5, c: false, old: [{ s: 3 }] };
    expect(fhash(f)).not.toBe(fhash({ ...f, old: [{ s: 3, note: 'Agora com texto' }] }));
  });

  it('filme sem vezes anteriores continua com a mesma impressão digital', () => {
    expect(fhash({ t: 'A', s: 5, c: false })).toBe(fhash({ t: 'A', s: 5, c: false, old: [] }));
  });

  it('cada vez tem o seu rascunho', () => {
    const f: Film = { t: 'A', s: 5, c: false };
    expect(draftKey('m1', f)).toBe('m1');
    expect(draftKey('m1', { ...f, old: [{ s: 4 }] })).toBe('m1#1');
    expect(draftKey('m1', { ...f, old: [{ s: 4 }] }, 0)).toBe('m1');
  });

  it('o ingresso da vez anterior continua valendo quando revi em casa', () => {
    const f: Film = { t: 'A', s: 5, c: false, w: 'casa', old: [primeira] };
    expect(cineSessions(f).flatMap((x) => x.tk!.with!)).toEqual([AMIGO]);
  });

  it('quem marcou você na vez anterior não aparece na nova', () => {
    const f: Film = { t: 'A', s: 5, c: false };
    expect(taggedBy(f, [AMIGO])).toEqual([AMIGO]);
    expect(taggedBy({ ...f, old: [{ s: 4, w: 'cine' }] }, [AMIGO])).toEqual([]);
    expect(taggedBy({ ...f, old: [{ s: 4, w: 'casa' }] }, [AMIGO])).toEqual([AMIGO]);
    expect(taggedBy({ ...f, old: [{ s: 4, w: 'cine' }] }, [AMIGO], 0)).toEqual([AMIGO]);
  });

  it('acha cada sessão pelo número, e a última é o próprio filme', () => {
    const f: RatedFilm = { t: 'A', s: 5, c: false, n: 3, old: [{ s: 4 }, { s: 3 }] };
    expect(sessionAt(f, 0)).toBe(f.old![1]);
    expect(sessionAt(f, 1)).toBe(f.old![0]);
    expect(sessionAt(f, 2)).toBe(f);
    expect([0, 1, 2].map((n) => nthTime(f, n))).toEqual(['Primeira vez', 'Segunda vez', 'Terceira vez']);
  });

  it('entriesOf abre cada sessão no formato de um filme', () => {
    const f: Film = { t: 'A', id: 1, img: '/a.jpg', s: 5, c: false, n: 2, p: 4, d: '2026-12-20', note: 'Nova', old: [{ s: 4, d: '2024-03-14', w: 'cine' }] };
    const [nova, velha] = entriesOf([f, { t: 'Fila', st: 'want', c: false }]);
    expect(nova).toMatchObject({ s: 5, d: '2026-12-20', no: 1, again: true });
    expect(velha).toMatchObject({ t: 'A', id: 1, img: '/a.jpg', s: 4, d: '2024-03-14', w: 'cine', no: 0, again: false });
    expect(velha.note).toBeUndefined(); // não herda a review da outra
    const uma: Film = { t: 'B', s: 3, c: false };
    expect(entriesOf([uma])[0]).toBe(uma);
  });

  it('a sessão do Revi antigo passa a existir quando é aberta', () => {
    const f: RatedFilm = { t: 'A', s: 5, c: false, n: 3, p: 4 };
    expect(nthTime(f, 0)).toBe('Segunda vez');
    sessionAt(f, 0).note = 'Lembrei';
    expect(f.old).toEqual([{ s: 4, note: 'Lembrei' }]);
  });

  it('apagar a última devolve a anterior inteira', () => {
    films.putRated({ t: 'Bacurau', id: 1, c: false, s: 5, d: '2026-12-20', w: 'casa', note: 'Nova', n: 2, p: 4, old: [primeira] });
    films.removeSession(films.all[0] as RatedFilm, 1);
    expect(cleanFilm(films.all[0])).toEqual({ t: 'Bacurau', id: 1, c: false, ...primeira });
  });

  it('apagar uma antiga não mexe na última', () => {
    films.putRated({ t: 'Bacurau', id: 1, c: false, s: 5, note: 'Nova', n: 3, p: 4, old: [{ s: 4 }, { s: 3 }] });
    films.removeSession(films.all[0] as RatedFilm, 0);
    expect(cleanFilm(films.all[0])).toMatchObject({ s: 5, note: 'Nova', n: 2, p: 4, old: [{ s: 4 }] });
  });
});

describe('Ordem das sessões: manda a data em que você viu', () => {
  const nova = { s: 5, ts: 10, d: '2026-12-01', w: 'casa' as const, note: 'Nova' };
  const velha = { s: 1, ts: 20, d: '2025-11-06', note: 'Velha', sp: true };
  /** Registrou hoje uma sessão do ano passado: ela entra na frente até a pessoa terminar */
  const trocado = (): RatedFilm => ({ t: 'O Agente Secreto', id: 1, c: false, n: 2, p: 5, ...velha, old: [{ ...nova }] });
  const certo = { t: 'O Agente Secreto', id: 1, c: false, n: 2, p: 1, ...nova, old: [velha] };

  it('sessão antiga registrada depois vai para "Da outra vez", inteira', () => {
    films.putRated(trocado());
    films.settle();
    expect(cleanFilm(films.all[0])).toEqual(certo);
  });

  it('o que já estava salvo trocado se arruma ao entrar no app', () => {
    expect(cleanFilm(trocado())).toEqual(certo);
  });

  it('já na ordem, não mexe nem agenda envio', () => {
    films.putRated(cleanFilm(trocado()) as RatedFilm);
    const mudou = vi.fn();
    films.setLocalChangeHandler(mudou);
    films.settle();
    films.setLocalChangeHandler(() => {});
    expect(mudou).not.toHaveBeenCalled();
  });

  it('a impressão digital é a mesma antes e depois de arrumar', () => {
    expect(fhash(trocado())).toBe(fhash(cleanFilm(trocado())!));
  });

  it('no meio de três, entra no lugar certo', () => {
    const f = cleanFilm({ t: 'A', s: 2, d: '2025-06-01', n: 3, old: [{ s: 5, d: '2026-01-01' }, { s: 3, d: '2024-01-01' }] })!;
    expect([f.s, ...pastOf(f).map((x) => x.s)]).toEqual([5, 2, 3]);
  });

  it('sessão sem data não sai do lugar', () => {
    const f = cleanFilm({ t: 'A', s: 2, d: '2025-06-01', n: 3, old: [{ s: 4 }, { s: 5, d: '2026-01-01' }] })!;
    expect([f.s, ...pastOf(f).map((x) => x.s)]).toEqual([5, 4, 2]);
    const semData: Film = { t: 'A', c: false, s: 2, n: 2, p: 5, old: [{ s: 5, d: '2026-01-01' }] };
    expect(cleanFilm(semData)?.s).toBe(2);
    expect(cleanFilm({ t: 'A', s: 2, d: '2020-01-01', p: 5, n: 2 })?.s).toBe(2); // Revi antigo, só com a nota
  });

  it('no mesmo dia, vale a registrada por último', () => {
    const f = cleanFilm({ t: 'A', s: 2, ts: 5, d: '2026-01-01', n: 2, old: [{ s: 4, ts: 9, d: '2026-01-01' }] })!;
    expect(f.s).toBe(4);
  });

  it('o Diário marca "Revi" na sessão mais nova', () => {
    const [a, b] = entriesOf([cleanFilm(trocado())!]);
    expect([a.d, a.again, b.d, b.again]).toEqual(['2026-12-01', true, '2025-11-06', false]);
  });

  it('o rascunho acompanha a sessão dele', () => {
    const guardado = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => guardado.set(k, v), removeItem: (k: string) => guardado.delete(k) });
    drafts.keep('m1', 'rascunho da nova', false, {}); // antes de rever, a nova era a sessão 0
    editDrafts.keep('m1#1', { w: 'cine' });
    drafts.keep('m2', 'outro filme', false, {});
    films.putRated(trocado());
    films.settle();
    expect(drafts.get('m1#1')?.note).toBe('rascunho da nova');
    expect(drafts.get('m1')).toBeNull();
    expect(editDrafts.get('m1')).toEqual({ w: 'cine' });
    expect(drafts.get('m2')?.note).toBe('outro filme');
    vi.unstubAllGlobals();
  });
});

describe('hora da review e nota pelo convite', () => {
  it('guarda a hora da review só quando há texto e a hora é real', () => {
    const f = { t: 'Aquarius', id: 1, s: 4, c: false, note: 'Oi', nts: 1000 };
    expect(cleanFilm(f)?.nts).toBe(1000);
    expect(cleanFilm({ ...f, note: '' })?.nts).toBeUndefined();
    expect(cleanFilm({ ...f, nts: Date.now() * 2 })?.nts).toBeUndefined();
  });

  it('rateSeen dá a nota e mantém data, lugar e ingresso', () => {
    films.replaceAll([{ t: 'Bacurau', id: 2, st: 'seen', c: false, ts: 1, d: '2026-12-01', w: 'cine', tk: { cine: 'São Luiz' } }]);
    films.rateSeen(films.all[0], 4.5, false);
    expect(films.all).toHaveLength(1);
    expect(films.all[0]).toMatchObject({ s: 4.5, d: '2026-12-01', w: 'cine', tk: { cine: 'São Luiz' } });
    expect(films.all[0].st).toBeUndefined();
    expect(films.all[0].ts).toBeGreaterThan(1);
  });

  it('rateSeen não mexe em filme que já tem nota', () => {
    films.replaceAll([{ t: 'Bacurau', id: 2, s: 3, c: false }]);
    films.rateSeen(films.all[0], 5, false);
    expect(films.all[0].s).toBe(3);
  });
});
