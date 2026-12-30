// Diário: os filmes vistos, mês a mês (o antigo "Meus filmes"). Abre pelo perfil.
// Filme revisto aparece no dia de cada sessão, com a nota daquela vez. Em "Maior nota", cada filme aparece uma vez só.
// Tem busca por nome, filtros (ano em que viu, nota, década do filme, só cinema), dá para ordenar por "Mais recentes" (mês a mês)
// ou "Maior nota" e ver em lista (padrão) ou em grade de pôsteres, que continua separada por mês.
// A tela "Só vi" do perfil é este mesmo diário, só com os filmes sem nota (seenOnly).
import { useWide } from '../components/hooks';
import { Stars } from '../components/Stars';
import { ChipMenu } from '../components/ChipMenu';
import { AgainIcon } from '../components/icons';
import { Chip, ChipRow } from '../components/ui/Chip';
import { FilmRow } from '../components/ui/FilmRow';
import { PosterCell, PosterGrid } from '../components/ui/PosterGrid';
import { useCloud } from '../lib/cloud';
import { entriesOf, fkey, isRated, useFilms } from '../lib/films';
import { decade, decadeName, fmt, MONTHS, pname } from '../lib/format';
import type { Entry, Film } from '../lib/types';
import { nav, useKept } from '../nav';

/** Ordem do diário: o visto mais recente primeiro. */
export const byDiary = (a: Film, b: Film) => (b.d || '').localeCompare(a.d || '') || (b.ts || 0) - (a.ts || 0);

/** Maior nota primeiro; quem não tem nota ("Já vi") vai para o fim. Empate: ordem do diário. */
const byScore = (a: Film, b: Film) => (isRated(b) ? b.s : -1) - (isRated(a) ? a.s : -1) || byDiary(a, b);

/** Texto sem acento e em minúsculas, para a busca achar "acao" em "Ação". */
const fold = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

type Sort = 'recent' | 'nota';
const WEEK = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MON = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

// Tudo com useKept: ao abrir um filme e voltar, o diário fica como estava (grade, filtros, busca).
// Saindo para outra aba e entrando de novo, volta ao padrão: lista, todos os anos, mais recentes.
export function Diary({ seenOnly = false }: { seenOnly?: boolean } = {}) {
  const all = useFilms();
  const { friends } = useCloud();
  // Sessão antiga sem data (do "Revi" antigo, que só guardava a nota) não tem dia no diário: fica só na página do filme
  const watched = entriesOf(all).filter((h) => (h.d || !h.past) && (!seenOnly || !isRated(h))).sort(byDiary);
  const years = [...new Set(watched.map((h) => (h.d || '').slice(0, 4)).filter(Boolean))];
  // Notas que existem no diário (da maior para a menor), para o filtro só mostrar o que tem
  const scores = [...new Set(watched.filter(isRated).map((h) => h.s))].sort((a, b) => b - a);
  const decades = [...new Set(watched.map((h) => decade(h.y)).filter(Boolean))].sort((a, b) => +b - +a);
  const hasSeen = watched.some((h) => !isRated(h));
  const [year, setYear] = useKept('year', '');
  const [nota, setNota] = useKept('nota', ''); // '' = todas, 'none' = "Já vi" (sem nota), '4.5' = só ★ 4,5
  const [dec, setDec] = useKept('dec', ''); // '' = todas, '1990' = anos 90
  const [cine, setCine] = useKept('cine', false);
  const [sort, setSort] = useKept<Sort>('sort', 'recent');
  const [q, setQ] = useKept('q', '');
  const [grid, setGrid] = useKept('grid', false);
  const wide = useWide();

  const term = fold(q.trim());
  let list = watched.filter((h) =>
    (!year || (h.d || '').startsWith(year)) &&
    (!nota || (nota === 'none' ? !isRated(h) : isRated(h) && String(h.s) === nota)) &&
    (!dec || decade(h.y) === dec) &&
    (!cine || h.w === 'cine') &&
    (!term || fold(h.t).includes(term) || fold(h.o || '').includes(term)));
  const byNote = sort === 'nota';
  // Em "Maior nota", vale a sessão mais nova de cada filme (a lista já vem da mais nova para a mais antiga)
  if (byNote) {
    const once = new Set<string>();
    list = list.filter((h) => !once.has(fkey(h)) && once.add(fkey(h))).sort(byScore);
  }
  // "Mais recentes": um bloco por mês. "Maior nota": um bloco só, sem os meses.
  const groups: { key: string; items: Entry[] }[] = [];
  if (byNote) { if (list.length) groups.push({ key: 'nota', items: list }); } else list.forEach((h) => {
    const k = h.d ? h.d.slice(0, 7) : '';
    const last = groups[groups.length - 1];
    if (last && last.key === k) last.items.push(h); else groups.push({ key: k, items: [h] });
  });
  const monthName = (k: string) => {
    if (k === 'nota') return 'Maior nota';
    if (!k) return 'Sem data';
    const m = MONTHS[+k.slice(5, 7) - 1];
    return year ? m : `${m} de ${k.slice(0, 4)}`;
  };
  /** Embaixo do dia: o dia da semana ou, em "Maior nota" (sem os meses), o mês (e o ano, se não houver filtro de ano). */
  const dayNote = (d: string) => byNote ? MON[+d.slice(5, 7) - 1] + (year ? '' : ` ${d.slice(2, 4)}`) : WEEK[new Date(d + 'T12:00:00').getDay()];
  // O que aparece ao lado da nota: cinema (com quem) ou com quem viu fora do cinema, revisto (a review é um símbolo)
  const firstNames = (ids: string[] = []) => ids
    .map((id) => friends.list.find((p) => p.id === id))
    .filter(Boolean)
    .map((p) => pname(p).split(' ')[0]);
  const extra = (h: Entry) => {
    const parts: string[] = [];
    if (h.w === 'cine') {
      const names = firstNames(h.tk?.with);
      parts.push(names.length ? `Cinema com ${names.join(', ')}` : 'Cinema');
    } else {
      const names = firstNames(h.com);
      if (names.length) parts.push(`Com ${names.join(', ')}`);
    }
    if (!h.again) return parts.join(' — ');
    return <><AgainIcon />{['Revi', ...parts].join(' — ')}</>;
  };
  const empty = !watched.length
    ? seenOnly
      ? 'Os filmes que você marcar como "Já vi", sem dar nota, aparecem aqui.'
      : 'Seu diário começa quando você avalia um filme ou marca "Já vi".'
    : term ? 'Nenhum filme com esse nome.' : 'Nenhum filme com esse filtro.';

  /** Chave de cada linha: o mesmo filme pode aparecer em mais de um dia. */
  const rowKey = (h: Entry) => fkey(h) + '|' + (h.no ?? 0);
  /** Quantos filmes diferentes há no mês. */
  const nFilms = (items: Entry[]) => new Set(items.map(fkey)).size;
  const row = (h: Entry) => {
    const x = extra(h);
    return (
      <FilmRow
        key={rowKey(h)} img={h.img} title={h.t} sub={x || undefined} onClick={() => nav.openFilm(h)}
        note={isRated(h) ? h.s : null} seen review={!!h.note}
        quote={wide ? h.note?.split('\n')[0] : undefined}
        trail={wide && isRated(h) ? <Stars value={h.s} /> : undefined}
        lead={
          <span className={`v2day${byNote ? ' wide' : ''}`}>
            <b>{h.d ? String(+h.d.slice(8, 10)) : '–'}</b>
            <small>{h.d ? dayNote(h.d) : ''}</small>
          </span>
        }
      />
    );
  };
  // Na grade, o dia fica num selinho em cima do pôster, para continuar com cara de diário.
  // Só os 16 primeiros da tela (contando todos os meses) entram com animação, para não pesar.
  let shown = 0;
  const cell = (h: Entry) => {
    const i = shown++;
    return (
    <PosterCell
      key={rowKey(h)} img={h.img} title={h.t} index={i} onClick={() => nav.openFilm(h)}
      note={isRated(h) ? h.s : null} seen review={!!h.note}
      badge={h.d && <i className="v2dcday"><b>{+h.d.slice(8, 10)}</b><small>{dayNote(h.d)}</small></i>}
      extra={(h.w === 'cine' || h.again) && (
        <>
          {h.w === 'cine' && <svg viewBox="0 0 24 24" aria-label="Cinema"><path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z" /></svg>}
          {h.again && <AgainIcon />}
        </>
      )}
    />
    );
  };

  return (
    <div className="screen v2diary dlist">
      <div className="v2dtop">
        <h1 className="v2dh">{seenOnly ? 'Só vi' : 'Diário'}</h1>
        {watched.length > 0 && (
          <button className="v2round" aria-label={grid ? 'Ver em lista' : 'Ver em grade'} onClick={() => setGrid(!grid)}>
            {grid
              ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
              : <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></svg>}
          </button>
        )}
      </div>
      {watched.length > 0 && (
        <div className="v2find">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input
            type="search" aria-label={seenOnly ? 'Buscar' : 'Buscar no diário'} maxLength={80} value={q} placeholder={seenOnly ? 'Buscar' : 'Buscar no diário'}
            autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search" onChange={(e) => setQ(e.target.value)}
          />
          {q && <button type="button" className="v2clr" aria-label="Apagar" onClick={() => setQ('')}>✕</button>}
        </div>
      )}
      {watched.length > 0 && (
        <ChipRow label="Filtros" kind="group">
          {years.length > 0 && (
            <ChipMenu
              label="Ano em que você viu" value={year} onChange={setYear} chip="Ano"
              options={[{ value: '', label: 'Todos' }, ...years.map((y) => ({ value: y, label: y }))]}
            />
          )}
          {scores.length > 0 && (
            <ChipMenu
              label="Nota" value={nota} onChange={setNota} chip="Nota"
              options={[
                { value: '', label: 'Todas as notas' },
                ...scores.map((s) => ({ value: String(s), label: `★ ${fmt(s)}` })),
                ...(hasSeen ? [{ value: 'none', label: 'Sem nota (Já vi)' }] : []),
              ]}
            />
          )}
          {decades.length > 1 && (
            <ChipMenu
              label="Década do filme" value={dec} onChange={setDec} chip="Década"
              options={[{ value: '', label: 'Todas as décadas' }, ...decades.map((d) => ({ value: d, label: decadeName(d) }))]}
            />
          )}
          {!seenOnly && (
            <ChipMenu<Sort>
              label="Ordenar" value={sort} onChange={setSort}
              options={[{ value: 'recent', label: 'Mais recentes' }, { value: 'nota', label: 'Maior nota' }]}
            />
          )}
          <Chip kind="toggle" on={cine} onClick={() => setCine(!cine)}>Só cinema</Chip>
        </ChipRow>
      )}
      {list.length === 0 && <p className="empty">{empty}</p>}
      {groups.map((g) => (
        <section key={g.key || 'sem-data'} className="v2month">
          <div className="v2mh">
            <h2>{monthName(g.key)}</h2>
            <span>{nFilms(g.items)} {nFilms(g.items) === 1 ? 'filme' : 'filmes'}</span>
          </div>
          {grid ? <PosterGrid cols={4}>{g.items.map(cell)}</PosterGrid> : g.items.map(row)}
        </section>
      ))}
    </div>
  );
}
