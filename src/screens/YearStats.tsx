// "2026 em filmes": as estatísticas do ano, no estilo das do Letterboxd. Abre pelo cartão "Seu 2026" no perfil.
// Tudo é tocável: um mês, uma nota, um gênero ou uma década abrem os filmes; diretor e ator abrem a página da pessoa.
import { useState, type CSSProperties } from 'react';
import { ChipMenu } from '../components/ChipMenu';
import { ClockIcon, FlameIcon, PenIcon, PeopleIcon } from '../components/icons';
import { Poster } from '../components/Poster';
import { Reveal, useCount } from '../components/Reveal';
import { Stars } from '../components/Stars';
import { Avatar } from '../components/ui/Avatar';
import { useCloud } from '../lib/cloud';
import { isRated, useFilms } from '../lib/films';
import { fmt, MONTHS, STAR_PATH } from '../lib/format';
import { diaryYears, entriesOfYear, filmsOfYear, goalPace, marks, NOTES, topFilms, useFacts, useGoal, yearRhythm, yearStats, type Rank, type Ranks } from '../lib/stats';
import type { Film } from '../lib/types';
import { nav, useKept } from '../nav';
import { byDiary } from './Diary';
import { withReview } from './MyReviews';

const WHERE = { cine: 'No cinema', casa: 'Em casa', outro: 'Outro lugar' } as const;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function YearStats({ year }: { year: string }) {
  const all = useFilms();
  const years = diaryYears(all);
  const [y, setY] = useKept('ano', year);
  const films = filmsOfYear(all, y);
  // Rever no mesmo ano é outra sessão: conta nas sequências e nas reviews, mas não como um filme a mais
  const sessions = entriesOfYear(all, y);
  const reviews = withReview(sessions).length;
  const ids = films.filter((h) => h.id).map((h) => h.id!);
  const { facts, done, total, loading } = useFacts(ids);
  const st = yearStats(films, facts);

  /**
   * Abre a grade com os filmes escolhidos (do mais recente para o mais antigo).
   * `em` é o pedaço do título que fica dourado (ex.: "★ 3,5" em "★ 3,5 em 2026").
   */
  const show = (title: string, em: string, list: Film[], extra?: { sub?: string; group?: 'nota' }) => {
    if (list.length) nav.push({ k: 'filmGrid', title, em, films: [...list].sort(byDiary), ...extra });
  };
  const person = (r: Rank) => nav.push({ k: 'person', kind: 'person', id: r.key as number, name: r.label });

  if (!films.length) {
    return (
      <div className="screen v2yr">
        <h1 className="v2yrtitle">{y} <em>em filmes</em></h1>
        <p className="empty">Nenhum filme no diário em {y}.</p>
      </div>
    );
  }

  // Empate: todos os campeões ficam dourados e entram na frase
  const maxNote = Math.max(1, ...st.notes.map((l) => l.length));
  const bestNotes = NOTES.filter((_, i) => st.notes[i].length === maxNote).map((s) => '★ ' + fmt(s));
  const withWhere = st.where.reduce((t, w) => t + w.films.length, 0);
  const rated = films.filter(isRated);

  return (
    <div className="screen v2yr">
      {years.length > 1 && (
        <div className="v2yyear">
          <ChipMenu label="Ano" value={y} onChange={setY} options={years.map((a) => ({ value: a, label: a }))} />
        </div>
      )}
      <Hero key={`topo${y}`} year={y} films={films} onAll={() => show(`Seus filmes de ${y}`, y, films)} />
      <Goal key={y} year={y} count={st.count} />

      <Reveal className="v2ynums">
        <div aria-label={st.hours ? `${plural(st.hours, 'hora', 'horas')} de filme` : 'Horas de filme'}>
          <ClockIcon /><b>{st.hours || (loading ? '…' : '–')}</b><span>h</span>
        </div>
        <button type="button" disabled={!reviews} onClick={() => nav.push({ k: 'myReviews', year: y })}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h9" /></svg>
          <b>{reviews}</b><span>{reviews === 1 ? 'review' : 'reviews'}</span>
        </button>
        <button type="button" disabled={!rated.length} onClick={() => show(`Suas notas em ${y}`, y, rated, { group: 'nota' })}>
          <svg className="on" viewBox="0 0 24 24" aria-hidden="true"><path d={STAR_PATH} /></svg>
          <b>{st.avg ? fmt(Math.round(st.avg * 10) / 10) : '–'}</b><span>média</span>
        </button>
      </Reveal>

      {loading && (
        <div className="v2yload" role="status">
          <span>Buscando horas, gêneros e elenco… {done}/{total}</span>
          <i><b style={{ width: `${(done / Math.max(1, total)) * 100}%` }} /></i>
        </div>
      )}

      <Months key={`mes${y}`} year={y} months={st.months} show={show} />
      <Marks key={`marcos${y}`} films={sessions} year={y} show={show} />

      {rated.length > 0 && (
        <section className="v2yc" aria-label="Suas notas">
          <h2>Suas notas</h2>
          <p>
            {bestNotes.length === 1 ? 'A nota que você mais deu foi ' : 'As notas que você mais deu foram '}
            <b className="g">{join(bestNotes)}</b>, {plural(maxNote, 'vez', 'vezes')}{bestNotes.length > 1 ? ' cada' : ''}.
          </p>
          <div className="v2bars v2ytap v2ynotes">
            {st.notes.map((l, i) => (
              <button key={i} type="button" disabled={!l.length} aria-label={`★ ${fmt(NOTES[i])}: ${plural(l.length, 'filme', 'filmes')}`}
                onClick={() => show(`★ ${fmt(NOTES[i])} em ${y}`, `★ ${fmt(NOTES[i])}`, l)}>
                {l.length > 0 && <em>{l.length}</em>}
                <span className={l.length === maxNote ? 'on' : l.length ? '' : 'z'} style={{ height: l.length ? 8 + Math.round((l.length / maxNote) * 64) : 4 }} />
                <small>{NOTES[i] % 1 ? '' : NOTES[i]}</small>
              </button>
            ))}
          </div>
        </section>
      )}

      <Contra key={`contra${y}`} above={st.contra.above} below={st.contra.below} />

      <RankSection id="gen" title="Gêneros" data={st.genres} onPick={(r) => show(`${r.label} em ${y}`, r.label, r.films)} />
      <RankSection id="dir" title="Diretores" data={st.directors} onPick={person} />
      <RankSection id="atr" title="Atores" data={st.actors} onPick={person} />

      {st.decades.length > 0 && (
        <section className="v2yc" aria-label="Décadas">
          <h2>De que época</h2>
          <Rows items={st.decades} onPick={(r) => show(r.label, r.label, r.films, { sub: `${plural(r.n, 'filme visto', 'filmes vistos')} em ${y}` })} />
        </section>
      )}

      {withWhere > 0 && (
        <section className="v2yc" aria-label="Onde você viu">
          <h2>Onde você viu</h2>
          <div className="v2ywbar" aria-hidden="true">
            {st.where.map((w) => w.films.length > 0 && <i key={w.key} className={w.key} style={{ flex: w.films.length }} />)}
          </div>
          <div className="v2ywleg">
            {st.where.map((w) => w.films.length > 0 && (
              <button key={w.key} type="button" onClick={() => show(`${WHERE[w.key]} em ${y}`, WHERE[w.key], w.films)}>
                <i className={w.key} aria-hidden="true" />{WHERE[w.key]}<em>{w.films.length}</em>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="v2yc" aria-label="Destaques">
        <h2>Destaques</h2>
        <div className="v2yhl">
          {st.best && <Highlight label="Maior nota" h={st.best} note={'★ ' + fmt(st.best.s)} />}
          {st.first && <Highlight label="Primeiro do ano" h={st.first} />}
          {st.last && st.last !== st.first && <Highlight label="O mais recente" h={st.last} />}
        </div>
      </section>
    </div>
  );
}

/** "A, B e C" */
const join = (l: string[]) => (l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1] : l[0] || '');

/**
 * Um bloco com "Mais vistos" e "Maior nota" (a média das suas notas, com 2 notas ou mais).
 * A escolha fica guardada ao abrir um filme e voltar.
 */
function RankSection({ id, title, data, onPick }: { id: string; title: string; data: Ranks; onPick: (r: Rank) => void }) {
  const [mode, setMode] = useKept<'seen' | 'liked'>('rk-' + id, 'seen');
  const m = data.liked.length ? mode : 'seen';
  if (!data.seen.length && !data.liked.length) return null;
  const liked = m === 'liked';
  const items = liked ? data.liked : data.seen;
  return (
    <section className="v2yc" aria-label={title}>
      <div className="v2ych">
        <h2>{title}</h2>
        {data.liked.length > 0 && data.seen.length > 0 && (
          <div className="v2yseg" role="tablist" aria-label={`Ordem de ${title.toLowerCase()}`}>
            <button role="tab" aria-selected={!liked} className={!liked ? 'on' : ''} onClick={() => setMode('seen')}>Mais vistos</button>
            <button role="tab" aria-selected={liked} className={liked ? 'on' : ''} onClick={() => setMode('liked')}>Maior nota</button>
          </div>
        )}
      </div>
      {liked && <p>A média das suas notas, com pelo menos 2 filmes.</p>}
      {items.length ? (
        <Rows
          key={m} items={items} onPick={onPick}
          value={liked ? (r) => '★ ' + fmt(Math.round(r.avg * 10) / 10) : (r) => String(r.n)}
          size={liked ? (r) => r.avg : (r) => r.n}
        />
      ) : (
        <p>Ninguém aparece em 2 filmes ou mais ainda.</p>
      )}
    </section>
  );
}

/** Lista com barrinhas. Quem tem o maior valor (todos, se empatar) fica dourado. */
function Rows({ items, onPick, value = (r) => String(r.n), size = (r) => r.n }: {
  items: Rank[];
  onPick: (r: Rank) => void;
  value?: (r: Rank) => string;
  size?: (r: Rank) => number;
}) {
  const max = Math.max(0.0001, ...items.map(size));
  return (
    <div className="v2yrows">
      {items.map((r, i) => (
        <button key={String(r.key)} type="button" style={{ animationDelay: `${i * 40}ms` }} onClick={() => onPick(r)}>
          <span className="l">{r.label}</span>
          <em className={size(r) === max ? 'on' : ''}>{value(r)}</em>
          <span className="b"><i className={size(r) === max ? 'on' : ''} style={{ width: `${Math.max(6, (size(r) / max) * 100)}%` }} /></span>
        </button>
      ))}
    </div>
  );
}

const PRESETS = [52, 100, 150, 200, 365];

/** Âmbar mais forte quanto maior o número (t de 0 a 1). O campeão de cada parte é que fica dourado. */
const amber = (t: number) => {
  const from = [54, 44, 36], to = [146, 112, 62];
  return `rgb(${from.map((c, i) => Math.round(c + (to[i] - c) * t)).join(', ')})`;
};
/** Posição na fila, para a animação entrar em onda (lida no CSS como --i) */
const nth = (i: number, more: CSSProperties = {}) => ({ '--i': i, ...more }) as CSSProperties;

/** O topo: quantos filmes, contando do zero, e os três de maior nota abrindo como cartas. */
function Hero({ year, films, onAll }: { year: string; films: Film[]; onAll: () => void }) {
  const n = useCount(films.length);
  const cards = topFilms(films);
  return (
    <div className="v2yhero">
      <h1>
        <button type="button" aria-label={`${plural(films.length, 'filme', 'filmes')} em ${year}. Ver todos`} onClick={onAll}>
          <b aria-hidden="true">{n}</b>
          <span aria-hidden="true">{films.length === 1 ? 'filme' : 'filmes'} <em>em {year}</em></span>
        </button>
      </h1>
      <div className={`v2yfan n${cards.length}`}>
        {cards.map((h, i) => (
          <button key={h.id || h.t} type="button" aria-label={h.t} style={nth(i)} onClick={() => nav.openFilm(h)}>
            <Poster img={h.img} title={h.t} />
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Meta do ano: sem meta, um convite para definir; com meta, a barra, uma frase curta e o botão "Meta 70",
 * que abre a escolha (dá para digitar o número). O risco "hoje" mostra onde você deveria estar.
 */
function Goal({ year, count }: { year: string; count: number }) {
  const { goal, save, err } = useGoal(year);
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState('');
  const pace = goalPace(year, count, goal || 1);
  const past = pace.past;
  // Ano que já acabou e não tinha meta: não tem o que mostrar
  if (!goal && past && !edit) return null;

  const n = Math.min(9999, parseInt(draft, 10) || 0);
  const open = () => { setDraft(String(goal || 100)); setEdit(true); };
  const done = (v: number) => { void save(v); setEdit(false); };
  const step = (d: number) => setDraft(String(Math.max(1, Math.min(9999, n + d))));

  if (edit) {
    return (
      <section className="v2yc v2ygoal" aria-label={`Meta de ${year}`}>
        <h2>Quantos filmes em {year}?</h2>
        <div className="v2ystep">
          <button type="button" aria-label="Menos" onClick={() => step(-1)}>−</button>
          <input
            type="text" inputMode="numeric" pattern="[0-9]*" maxLength={4} aria-label="Meta de filmes"
            value={draft} onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
            onKeyDown={(e) => e.key === 'Enter' && n > 0 && done(n)}
          />
          <button type="button" aria-label="Mais" onClick={() => step(1)}>+</button>
        </div>
        <p className="v2yhint" aria-live="polite">{yearRhythm(n)}</p>
        <div className="v2ypre">
          {PRESETS.map((v) => (
            <button key={v} type="button" className={n === v ? 'on' : ''} onClick={() => setDraft(String(v))}>{v}</button>
          ))}
        </div>
        <div className="v2yact">
          {goal > 0 && <button type="button" className="bad" onClick={() => done(0)}>Tirar meta</button>}
          <button type="button" onClick={() => setEdit(false)}>Cancelar</button>
          <button type="button" className="ok" disabled={!n} onClick={() => done(n)}>Salvar</button>
        </div>
      </section>
    );
  }

  if (!goal) {
    return (
      <button type="button" className="v2ynew" onClick={open}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /></svg>
        Definir meta de {year}
      </button>
    );
  }

  const text = pace.done ? 'Meta batida'
    : past ? `${pace.left === 1 ? 'Faltou' : 'Faltaram'} ${plural(pace.left, 'filme', 'filmes')}`
    : pace.ahead > 0 ? `${plural(pace.ahead, 'filme', 'filmes')} à frente`
    : pace.ahead < 0 ? `${plural(-pace.ahead, 'filme', 'filmes')} atrás`
    : 'No ritmo';
  // Quem usa leitor de tela não vê a barra: ouve quanto falta e em que ritmo
  const spoken = pace.done || past ? '' : ` Faltam ${pace.left}: ${pace.need}.`;

  return (
    <div className="v2ymeta">
      <div className={`v2ybar${pace.done ? ' done' : ''}`} role="img" aria-label={`${count} de ${goal} filmes.${spoken}`}>
        <i style={{ width: `${Math.min(1, count / goal) * 100}%` }} />
        {!pace.done && !past && <span style={{ '--at': `${pace.part * 100}%` } as CSSProperties}><small>hoje</small></span>}
      </div>
      <div className="v2ygrow">
        <b>{text}{pace.done && count > goal && <em> +{count - goal}</em>}</b>
        <button type="button" aria-label={`Meta de ${goal} filmes. Mudar a meta`} onClick={open}>Meta {goal}<PenIcon /></button>
      </div>
      {err && <p className="fmsg bad">{err}</p>}
    </div>
  );
}

type Show = (title: string, em: string, list: Film[], extra?: { sub?: string }) => void;

/**
 * Filmes por mês. Abre no campeão ("Novembro foi seu auge"; em empate, todos ficam dourados).
 * Tocar num mês destaca ele, e o botão embaixo abre os filmes.
 */
function Months({ year, months, show }: { year: string; months: Film[][]; show: Show }) {
  const [sel, setSel] = useKept<number | null>(`mes${year}`, null);
  const max = Math.max(...months.map((m) => m.length));
  const best = months.flatMap((m, i) => (m.length === max ? [i] : []));
  const on = sel === null ? best : [sel];
  const films = on.flatMap((i) => months[i]);
  const names = join(on.map((i, k) => (k ? MONTHS[i].toLowerCase() : MONTHS[i])));
  const top = sel === null || (best.length === 1 && best[0] === sel);
  return (
    <Reveal as="section" className="v2yc" label="Filmes por mês">
      <h2 className="v2ywin" aria-live="polite">
        {top && on.length > 3 ? <><b>{on.length} meses</b> dividem o seu auge</>
          : top ? <><b>{names}</b> {on.length === 1 ? 'foi' : 'foram'} seu auge</>
          : <><b>{names}</b> teve {plural(films.length, 'filme', 'filmes')}</>}
      </h2>
      <div className="v2ymonths">
        {months.map((m, i) => (
          <button key={i} type="button" disabled={!m.length} className={on.includes(i) ? 'on' : ''} style={nth(i)}
            aria-pressed={on.includes(i)} aria-label={`${MONTHS[i]}: ${plural(m.length, 'filme', 'filmes')}`} onClick={() => setSel(i)}>
            <em>{on.includes(i) ? m.length : ''}</em>
            <span style={{ height: m.length ? Math.max(8, Math.round((m.length / max) * 120)) : 4, background: on.includes(i) ? undefined : amber(m.length / max) }} />
            <small>{MONTHS[i][0]}</small>
          </button>
        ))}
      </div>
      <button type="button" className="v2ysee" onClick={() => show(`${names} de ${year}`, names, films)}>
        {films.length === 1 ? 'Ver o filme' : `Ver os ${films.length} filmes`}
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
      </button>
    </Reveal>
  );
}

const WEEK = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
/** "3 de março" */
const dayText = (d: string) => `${+d.slice(8, 10)} de ${MONTHS[+d.slice(5, 7) - 1].toLowerCase()}`;
/** "3 a 8 de março" ou "28 de fevereiro a 2 de março" */
const rangeText = (a: string, b: string) =>
  a.slice(5, 7) === b.slice(5, 7) ? `${+a.slice(8, 10)} a ${dayText(b)}` : `${dayText(a)} a ${dayText(b)}`;

/** Até quantas bolinhas cabem em Dias seguidos. Acima disso, só os números. */
const MAX_DOTS = 10;

/** Dias seguidos, dia de cinema e os filmes de número redondo. */
function Marks({ films, year, show }: { films: Film[]; year: string; show: Show }) {
  const m = marks(films, year);
  const max = Math.max(...m.week.map((l) => l.length));
  const fav = m.week.flatMap((l, i) => (max && l.length === max ? [i] : []));
  const days = join(fav.map((i, k) => (k ? WEEK[i].toLowerCase() : WEEK[i])));
  return (
    <>
      <Streak current={m.current} record={m.streak} show={show} />

      {max > 0 && (
        <Reveal as="section" className="v2yc" label="Dia de cinema">
          <h2 className="v2ywin">
            {fav.length > 3 ? <>Todo dia é <b>dia de cinema</b></>
              : <><b>{days}</b> {fav.length === 1 ? 'é seu dia de cinema' : 'são seus dias de cinema'}</>}
          </h2>
          <div className="v2yweek">
            {m.week.map((l, i) => {
              const r = l.length / max;
              const size = l.length ? Math.round(16 + 28 * r * r) : 8;
              return (
                <button key={i} type="button" disabled={!l.length} className={fav.includes(i) ? 'on' : ''} style={nth(i)}
                  aria-label={`${WEEK[i]}: ${plural(l.length, 'filme', 'filmes')}`} onClick={() => show(`${WEEK[i]}s de ${year}`, `${WEEK[i]}s`, l)}>
                  <span><i style={{ width: size, height: size, background: fav.includes(i) ? undefined : amber(r) }}>{fav.includes(i) && l.length}</i></span>
                  <small>{WEEK[i].slice(0, 3).toLowerCase()}</small>
                </button>
              );
            })}
          </div>
        </Reveal>
      )}

      {m.milestones.length > 0 && (
        <section className="v2yc" aria-label="Marcos do ano">
          <h2>Marcos</h2>
          <div className="v2ymiles">
            {m.milestones.map(({ n, h }) => (
              <button key={n} type="button" onClick={() => nav.openFilm(h)}>
                <span className="v2dcpos"><Poster img={h.img} title={h.t} /><i>{n}º</i></span>
                <small>{h.d ? dayText(h.d) : ''}</small>
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

type YearMarks = ReturnType<typeof marks>;
/** A sequência de agora, com o recorde do lado. Sem sequência agora (ou em outro ano), só o recorde. */
function Streak({ current, record, show }: { current: YearMarks['current']; record: YearMarks['streak']; show: Show }) {
  const run = current || record;
  if (!run || !record) return null;
  const title = `${run.len} dias seguidos`;
  const isRecord = run.len >= record.len;
  const waiting = !!current && !current.seenToday;
  // As bolinhas vão até o recorde. Se hoje ainda falta, a de hoje fica só com a borda
  const dots = Math.max(record.len, run.len + (waiting ? 1 : 0));
  const range = rangeText(record.from, record.to);
  const openRecord = () => show(`${record.len} dias seguidos`, `${record.len} dias`, record.films, { sub: range });
  return (
    <Reveal as="section" className={`v2yc v2ystreak${current ? ' lit' : ''}`} label="Dias seguidos">
      <FlameIcon />
      <div>
        <h2><button type="button" onClick={current ? () => show(title, `${run.len} dias`, current.films) : openRecord}>{title}</button></h2>
        <div className="v2ydots">
          {dots <= MAX_DOTS && (
            <span aria-hidden="true">
              {Array.from({ length: dots }, (_, i) => (
                <i key={i} style={nth(i)} className={i < run.len ? 'on' : waiting && i === run.len ? 'now' : ''} />
              ))}
            </span>
          )}
          {waiting && <small>falta hoje</small>}
          {isRecord ? <small>seu recorde</small>
            : <button type="button" aria-label={`Seu recorde: ${record.len} dias, ${range}`} onClick={openRecord}>{waiting ? `recorde ${record.len}` : `seu recorde é ${record.len}`}</button>}
        </div>
      </div>
    </Reveal>
  );
}

type Versus = { h: Film; pub: number };
/** Do contra: onde a sua nota mais fugiu da nota do público. Um pôster grande de cada lado, com as duas notas em estrelas. */
function Contra({ above, below }: { above: Versus[]; below: Versus[] }) {
  if (!above.length && !below.length) return null;
  return (
    <Reveal as="section" className="v2yc" label="Do contra">
      <h2>Do contra</h2>
      <div className="v2yvs">
        {above.length > 0 && <Side id="mais" list={above} title={() => 'Você gostou mais'} />}
        {/* "Odiou" só para nota baixa de verdade: um 2,5 é só gostar menos que os outros */}
        {below.length > 0 && <Side id="menos" list={below} title={(s) => (s <= 2 ? 'Você odiou' : 'Você gostou menos')} />}
      </div>
      <p className="v2ysrc">Notas do público: TMDB</p>
    </Reveal>
  );
}

/** Um lado do "Do contra". O pôster grande abre o filme; os pequenos trocam o filme em destaque. */
function Side({ id, list, title }: { id: string; list: Versus[]; title: (mine: number) => string }) {
  const { profile } = useCloud();
  const [at, setAt] = useKept(`contra-${id}`, 0);
  // Trocou de filme pelo toque: as notas já entram, sem esperar o pôster da primeira vez
  const [tapped, setTapped] = useState(false);
  const { h, pub } = list[at] || list[0];
  const mine = h.s || 0;
  const crowd = Math.round(pub * 10) / 10;
  const key = h.id || h.t;
  const wait = tapped ? 120 : 350;
  return (
    <div>
      <h3>{title(mine)}</h3>
      <button type="button" className="v2yvsp" onClick={() => nav.openFilm(h)}>
        <span key={key} className={`v2dcpos${tapped ? ' flip' : ''}`}><Poster img={h.img} title={h.t} size="w342" /></span>
        <b>{h.t}</b>
      </button>
      <div key={`n${key}`} className="v2yvsn" role="img" aria-label={`Sua nota: ${fmt(mine)}. Nota do público: ${fmt(crowd)}`}>
        <div><Avatar p={profile} fallback="V" /><Stars value={mine} anim base={wait} gap={70} /><em>{fmt(mine)}</em></div>
        <div className="crowd"><PeopleIcon /><Stars value={crowd} tone="gray" anim base={wait + 400} gap={70} /><em>{fmt(crowd)}</em></div>
      </div>
      {list.length > 1 && (
        <div className="v2yvsm">
          {list.map((x, i) => (
            <button key={x.h.id || x.h.t} type="button" aria-pressed={x.h === h} aria-label={`Comparar ${x.h.t}`} className={x.h === h ? 'on' : ''}
              onClick={() => { setTapped(true); setAt(i); }}>
              <Poster img={x.h.img} title={x.h.t} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Highlight({ label, h, note }: { label: string; h: Film; note?: string }) {
  return (
    <button type="button" onClick={() => nav.openFilm(h)}>
      <span className="v2dcpos"><Poster img={h.img} title={h.t} /></span>
      <small>{label}</small>
      <b>{note || h.t}</b>
    </button>
  );
}
