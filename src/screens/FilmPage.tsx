// Página do filme (redesign v2): Avaliar em destaque, três atalhos com ícones, sinopse, aviso de streaming,
// a nota da galera em gráfico (com o rosto de cada amigo), trechos das reviews e o cartão de Elenco e equipe.
// Serve para qualquer filme, esteja ou não na lista de quem está olhando.
import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Avatar } from "../components/ui/Avatar";
import { Card } from "../components/ui/Card";
import { PersonLink, TapCard } from "../components/ui/Links";
import { DiscoverRow } from "../components/DiscoverRow";
import { useArmed, useWide } from "../components/hooks";
import { AgainIcon, BellIcon, BookmarkIcon, CheckIcon, PlayIcon, SendIcon, ShareIcon, StarIcon } from "../components/icons";
import { MyRating } from "../components/MyRating";
import { Poster } from "../components/Poster";
import { useSeen } from "../components/Spoiler";
import { WhenRow } from "../components/WhenRow";
import { movieCredits, movieDetails, movieRatings, posterUrl } from "../lib/api";
import { keys } from "../lib/keys";
import { refresh } from "../lib/refresh";
import { saveSession } from "../lib/session";
import { preloadCard } from "../lib/share";
import { markSeen } from "../lib/seen";
import { sfx } from "../lib/sfx";
import { cloud, useCloud } from "../lib/cloud";
import { posterColor, setTint } from "../lib/color";
import { films, fkey, isRated, toInfo, useFilms } from "../lib/films";
import { compact, duration, fd, fmt, nFriends, notOutYet, nVotes, pname } from "../lib/format";
import { looksClassic } from "../lib/quiz";
import { seenToast } from "../lib/seenToast";
import type { Film, FilmInfo, FriendRating, MovieDetails } from "../lib/types";
import { nav } from "../nav";
import "../styles/v2-filme.css";

/** Nota pequena: uma estrela e o número, "★ 4,5". */
const star = (s: number) => "★ " + fmt(s);

export function FilmPage({ info: raw }: { info: FilmInfo }) {
  const info = toInfo(raw);
  const key = fkey(info);
  const all = useFilms();
  const account = useCloud();
  const film = all.find((h) => fkey(h) === key) || null;
  const rated = isRated(film) ? film : null;
  // Sem conexão: a página mostra o que já tem e avisa. "Tentar de novo" e puxar para baixo recarregam tudo.
  const det = useQuery<MovieDetails | null>({
    queryKey: keys.details(info.id),
    queryFn: () => (info.id ? movieDetails(info.id) : Promise.resolve(null)),
    staleTime: 60 * 60_000, // detalhes do filme mudam pouco
  });
  const details = det.data;
  const detailsFailed = det.isError;
  const hasFriends = !!account.user && account.friends.list.length > 0;
  const friendIds = account.friends.list.map((p) => p.id).join(',');
  const crowdQ = useQuery({
    queryKey: keys.filmRatings(key, friendIds),
    queryFn: () => cloud.filmRatings(key),
    enabled: hasFriends,
  });
  const crowd: FriendRating[] | undefined = hasFriends ? crowdQ.data : [];
  // Amigo que só deu a nota: ela já aparece inteira aqui, então o anel dele apaga. Com review, apaga ao abrir o texto.
  const uid = account.user?.id ?? "";
  useEffect(() => { crowdQ.data?.forEach((r) => { if (!r.f.note) void markSeen(uid, r); }); }, [crowdQ.data, uid]);
  // No computador, a cena ocupa a janela toda: pede uma imagem maior
  const wide = useWide();
  const sceneSize = wide ? "w1280" : "w780";
  const [backdropReady, setBackdropReady] = useState(false);
  const [moreText, setMoreText] = useState(false);
  const [armed, press] = useArmed();
  // Filme já visto: "Já vi" e "Quero ver" apagariam a data e o ingresso, então pedem um segundo toque
  const [seenArmed, pressSeen] = useArmed();
  const [wantArmed, pressWant] = useArmed();

  // Fundo da página na cor do pôster; volta ao normal ao sair
  useEffect(() => {
    let alive = true;
    void posterColor(info.img || "", film).then((c) => {
      if (alive) setTint(c);
    });
    return () => {
      alive = false;
      setTint(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info.img]);

  // Se já tenho nota, o pôster da imagem de compartilhar começa a baixar agora (Compartilhar abre mais rápido)
  useEffect(() => {
    if (rated) preloadCard(rated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!rated, info.img]);

  // O banner entra suave depois de carregado
  useEffect(() => {
    setBackdropReady(false);
    if (!details?.backdrop) return;
    const img = new Image();
    img.onload = () => setBackdropReady(true);
    img.src = posterUrl(details.backdrop, sceneSize);
  }, [details?.backdrop, sceneSize]);

  const meta = [
    info.y,
    details?.runtime ? duration(details.runtime) : "",
    details?.genres[0] || "",
  ]
    .filter(Boolean)
    .join(", ");
  const canRec = hasFriends && !!film && film.st !== "want";
  const classic = looksClassic(info.y);
  // Filme que ainda não estreou não pode ser avaliado: o botão vira a data de estreia.
  const soon = details && notOutYet(details.release) ? details.release : "";
  const startQuiz = () => nav.startQuiz(info, { classic });
  // Vi de novo: outra sessão, com o "Revi" já ligado. Para só corrigir a nota, é tocar nas estrelas de "Minha nota".
  const seenAgain = () => rated && nav.startQuiz(info, { classic: rated.c, rewatch: rated });
  const toggle = (st: "seen" | "want") => {
    sfx.tap();
    if (film?.st === "seen" && !(st === "seen" ? pressSeen() : pressWant())) return;
    if (film && film.st === st) films.remove(film);
    else {
      films.setStatus(info, st, undefined, true);
      if (st === "seen") seenToast.show(info);
    }
  };
  const remove = () => {
    if (press() && film) {
      films.remove(film);
      nav.back();
    }
  };

  const trailer = details?.trailer ? (
    <a
      className="play"
      id="trl"
      href={`https://www.youtube.com/watch?v=${details.trailer}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      <PlayIcon />
      Trailer
    </a>
  ) : (
    <button className="play" id="trl" disabled>
      <PlayIcon />
      Trailer
    </button>
  );

  const stream = details?.providers.stream || [];
  const providers: [string, MovieDetails["providers"]["stream"]][] = details
    ? [
        ["Streaming", details.providers.stream],
        ["Alugar", details.providers.rent],
        ["Comprar", details.providers.buy],
      ]
    : [];
  const anyProvider = providers.some(([, list]) => list.length > 0);
  const friendRatings = crowd || [];

  // Os blocos da página. No celular, um embaixo do outro; no computador, em colunas (as duas ordens estão no fim)
  const hero = (
    <>
      <div className={`hero${info.img ? "" : " noimg"}`}>
        {info.img && (
          <div
            className="hbg blur"
            style={{ backgroundImage: `url(${posterUrl(info.img, "w342")})` }}
          />
        )}
        {details?.backdrop && (
          <div
            className={`hbg${backdropReady ? " in" : ""}`}
            style={{
              backgroundImage: `url(${posterUrl(details.backdrop, sceneSize)})`,
            }}
          />
        )}
      </div>
    </>
  );
  const titles = (
    <div className="ft">
      <h1>{info.t}</h1>
      {info.o && info.o !== info.t && <p className="orig">{info.o}</p>}
      {meta && <p>{meta}</p>}
      {details?.director && (
        <p className="dir">
          Dirigido por{" "}
          {details.directors.length ? (
            details.directors.map((d, i) => (
              <span key={d.id}>
                {i > 0 && ", "}
                <button onClick={() => nav.openPerson("person", d.id, d.name)}>{d.name}</button>
              </span>
            ))
          ) : (
            <b>{details.director}</b>
          )}
        </p>
      )}
    </div>
  );
  const actions = (
    <>
      <div className="fact2">
        <button className={`avaliar${rated ? " again" : ""}`} id="arate" disabled={!!soon} onClick={rated ? seenAgain : startQuiz}>
          {soon ? `Estreia em ${fd(soon)}` : rated ? <><AgainIcon />Vi de novo</> : <><StarIcon />Avaliar</>}
        </button>
        <div className={`tri${rated && !canRec ? " duo" : ""}`}>
          {rated ? (
            <>
              {canRec && (
                <button id="arec" onClick={() => nav.open({ k: "recommend", info })}>
                  <SendIcon />
                  Indicar
                </button>
              )}
              <button id="shr" onClick={() => nav.open({ k: "share", key })}>
                <ShareIcon />
                Compartilhar
              </button>
            </>
          ) : (
            <>
              <button id="awant" aria-pressed={film?.st === "want"} onClick={() => toggle("want")}>
                <BookmarkIcon />
                {wantArmed ? "Trocar mesmo?" : "Quero ver"}
              </button>
              <button id="aseen" aria-pressed={film?.st === "seen"} disabled={!!soon && film?.st !== "seen"} onClick={() => toggle("seen")}>
                <CheckIcon />
                {seenArmed ? "Tirar mesmo?" : "Já vi"}
              </button>
            </>
          )}
          {trailer}
        </div>
        {film?.st === "want" && film.by && <p className="byline2">Indicado por <PersonLink id={account.friends.list.find((p) => pname(p) === film.by)?.id}>{film.by}</PersonLink></p>}
      </div>
    </>
  );
  const myReview = (
    <>
      {rated && <MyRating film={rated} />}
      {!rated && film?.st === "seen" && (
        <div className="mybox mine2">
          <WhenRow value={film} onChange={(patch) => saveSession(film, patch)} />
          {canRec && (
            <div className="rowb">
              <button id="arec" onClick={() => nav.open({ k: "recommend", info })}>
                <SendIcon />
                Indicar para um amigo
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
  const synopsis = (
    <>
      {details?.overview && (
        <p className={`sinopse${moreText ? "" : " cut"}`} onClick={() => setMoreText(true)}>
          {details.overview}
        </p>
      )}
      {details?.overview && !moreText && details.overview.length > 160 && (
        <button className="mais" onClick={() => setMoreText(true)}>
          Mais
        </button>
      )}
    </>
  );
  const offline = (
    <>
      {detailsFailed && (
        <div className="offline" id="fpoff" role="status">
          <span>Sem conexão: alguns dados do filme não carregaram.</span>
          <button onClick={() => { sfx.tap(); void refresh.run(); }}>Tentar de novo</button>
        </div>
      )}
    </>
  );
  const where = (
    <>
      {details && anyProvider && (
        <div className="about">
          <h3 className="sec">Onde assistir</h3>
          <div className="prov">
            {providers
              .filter(([, list]) => list.length > 0)
              .map(([label, list]) => (
                <div key={label} style={{ display: "block" }}>
                  <em>{label}</em>
                  <div>
                    {list.map((x) =>
                      x.logo ? (
                        <img
                          key={x.name}
                          src={posterUrl(x.logo, "w92")}
                          alt={x.name}
                          title={x.name}
                          loading="lazy"
                        />
                      ) : (
                        <span key={x.name}>{x.name}</span>
                      ),
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </>
  );
  const streamAlert = details && stream.length === 0 && <StreamAlert />;
  const crowdChart = (!hasFriends || crowd) && <Galera crowd={friendRatings} info={info} filmKey={key} mine={rated?.s} />;
  const friendReviews = hasFriends && crowd && <Disse crowd={friendRatings} info={info} />;
  const cast = info.id ? <CastCard info={info} /> : null;
  const footer = (
    <>
      {info.id ? <Parecidos id={info.id} film={info} all={all} /> : null}

      {/* Créditos de onde vêm os dados de streaming: ficam no fim, depois dos Parecidos */}
      {details && anyProvider && (
        <small className="fpsrc">Disponibilidade no Brasil (dados da JustWatch)</small>
      )}

      {film && !rated && (
        <div className="acts">
          <button className="del" id="adel" onClick={remove}>
            {armed ? "Tirar mesmo?" : "Tirar da lista"}
          </button>
        </div>
      )}
    </>
  );

  if (wide)
    return (
      <div className="screen fp2 fpwide">
        {hero}
        <div className="fpgrid">
          <div className="fpside">
            <Poster img={info.img} title="" size="w500" fallback={false} className="fposter2" />
            {actions}
          </div>
          <div className="fpbody">
            <header className="fphead">
              {titles}
              <Scores id={info.id ?? undefined} />
            </header>
            <div className="fpmain">
              {offline}
              {myReview}
              {synopsis}
              {friendReviews}
            </div>
            <aside className="fpaside">
              {crowdChart}
              {cast}
              {streamAlert}
              {where}
            </aside>
          </div>
        </div>
        {footer}
      </div>
    );

  return (
    <div className="screen fp2">
      {hero}
      <div className="fhead2">
        {titles}
        <Poster img={info.img} title="" size="w342" fallback={false} className="fposter2" />
      </div>
      <Scores id={info.id ?? undefined} />
      {actions}
      {myReview}
      {synopsis}
      {streamAlert}
      {offline}
      {crowdChart}
      {friendReviews}
      {cast}
      {where}
      {footer}
    </div>
  );
}

/** Aviso de streaming: quando o filme ainda não está em nenhum streaming no Brasil. Só informa (ainda não há notificação). */
function StreamAlert() {
  return (
    <div className="aviso" id="aviso" role="note">
      <BellIcon />
      <span className="tx">Ainda não chegou no streaming.</span>
    </div>
  );
}

/** Quem viu, numa frase só: "5 amigos viram", "5 amigos e mais 1 pessoa viram", "6 pessoas viram". */
function seenText(friends: number, others: number): string {
  const people = (n: number) => `${n} ${n === 1 ? "pessoa" : "pessoas"}`;
  if (!friends) return `${people(others)} ${others === 1 ? "viu" : "viram"}`;
  if (!others) return `${nFriends(friends)} ${friends === 1 ? "viu" : "viram"}`;
  return `${nFriends(friends)} e mais ${people(others)} viram`;
}

/** Nota no Lanterninha: média e gráfico de todo mundo (sem dizer quem é);
 *  os amigos aparecem com o rosto em cima da nota que deram. */
function Galera({ crowd, info, filmKey, mine }: { crowd: FriendRating[]; info: FilmInfo; filmKey: string; mine?: number }) {
  const { data: st } = useQuery({
    queryKey: keys.filmStats(filmKey, mine),
    queryFn: () => cloud.filmStats(filmKey),
    placeholderData: keepPreviousData, // mudou a sua nota: a média antiga fica até chegar a nova
  });
  const cols: FriendRating[][] = Array.from({ length: 10 }, () => []);
  crowd.forEach((r) => {
    const i = Math.min(9, Math.max(0, Math.round(r.f.s * 2) - 1));
    cols[i].push(r);
  });
  // Quantas pessoas deram cada nota: todo mundo (do banco) ou, sem isso, só os amigos
  const counts = cols.map((c, i) => Math.max(c.length, st?.dist?.[i] ?? 0));
  const total = Math.max(st?.n ?? 0, crowd.length);
  const max = Math.max(1, ...counts);
  const friendsAvg = crowd.length ? Math.round((crowd.reduce((a, r) => a + r.f.s, 0) / crowd.length) * 10) / 10 : 0;
  const avg = st ? st.avg : friendsAvg;
  if (!total) return null;
  const label = counts
    .map((c, i) => (c ? `${c} de ${fmt((i + 1) / 2)}` : ""))
    .filter(Boolean)
    .join(", ");
  const bars = cols.map((c, i) => (
    <span className="gcol" key={i}>
      {c.length > 3 && <span className="gmore">+{c.length - 2}</span>}
      {(c.length > 3 ? c.slice(0, 2) : c).map((r) => (
        <Avatar key={r.p.id} p={r.p} />
      ))}
      <span
        className={`gbar${counts[i] ? " on" : ""}`}
        style={{
          height: counts[i] ? 22 + (counts[i] / max) * 48 : 6,
          animationDelay: `${i * 35}ms`,
        }}
      />
    </span>
  ));
  return (
    <section className="galera" id="crowd" aria-label="Nota da galera">
      <div className="gh">
        <div>
          <h2>Nota da galera</h2>
          <small>
            {seenText(crowd.length, total - crowd.length)}
          </small>
        </div>
        <b>{fmt(avg)}</b>
      </div>
      {crowd.length > 0 ? (
        <button
          className="gchart"
          aria-label={`Notas: ${label}. Ver reviews dos amigos`}
          onClick={() => nav.open({ k: "reviews", info })}
        >
          {bars}
        </button>
      ) : (
        <div className="gchart" role="img" aria-label={`Notas: ${label}`}>
          {bars}
        </div>
      )}
      <div className="gaxis" aria-hidden="true">
        <span>★ 0,5</span>
        <span>★ 5</span>
      </div>
    </section>
  );
}

/** Reviews dos amigos: até dois trechos de review, com o nome do amigo, e o atalho para ver todas quando há mais. */
function Disse({ crowd, info }: { crowd: FriendRating[]; info: FilmInfo }) {
  const withText = crowd.filter((r) => r.f.note);
  const seen = useSeen(fkey(info));
  if (!withText.length) return null;
  return (
    <section className="disse" aria-label="Reviews dos amigos">
      <div className="dh">
        <h2>Reviews</h2>
        {withText.length > 2 && (
          <button id="crall" onClick={() => nav.open({ k: "reviews", info })}>
            Ver todas ({withText.length})<span aria-hidden="true"> ›</span>
          </button>
        )}
      </div>
      {withText.slice(0, 2).map((r) => (
        <TapCard
          className="dsay"
          key={r.p.id}
          label={`Ler a review de ${pname(r.p)}`}
          onClick={() => nav.open({ k: "reviews", info, focusId: r.p.id, known: r })}
        >
          <span className="who">
            <PersonLink id={r.p.id} label={`Perfil de ${pname(r.p)}`} className="lnpic"><Avatar p={r.p} /></PersonLink>
            <b><PersonLink id={r.p.id}>{pname(r.p)}</PersonLink></b>
            <span>{star(r.f.s)}</span>
          </span>
          {r.f.sp && !seen ? <p className="spq">Review com spoiler. Toque para ler</p> : <p>{r.f.note}</p>}
        </TapCard>
      ))}
    </section>
  );
}

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/** Cartão de Elenco e equipe: rostos sobrepostos de quem está no filme, levando para os créditos. */
function CastCard({ info }: { info: FilmInfo }) {
  const { data: cast } = useQuery({
    queryKey: keys.cast(info.id),
    queryFn: () => (info.id ? movieCredits(info.id).then((c) => c.cast.slice(0, 4)).catch(() => []) : Promise.resolve([])),
    staleTime: 60 * 60_000,
  });
  return (
    <Card className="ecard" onClick={() => nav.push({ k: "credits", info })}>
      {cast && cast.length > 0 && (
        <span className="faces" aria-hidden="true">
          {cast.map((p) =>
            p.photo ? (
              <img key={p.name} src={posterUrl(p.photo, "w185")} alt="" loading="lazy" />
            ) : (
              <span key={p.name}>{initials(p.name)}</span>
            ),
          )}
        </span>
      )}
      <span className="tx">
        <b>Elenco e equipe</b>
        <small>Quem fez esse filme acontecer</small>
      </span>
      <span className="go" aria-hidden="true">›</span>
    </Card>
  );
}

/** "Parecidos": fileira de filmes recomendados pelo TMDB a partir deste. Última seção da página; some se não houver nenhum. No "Ver todos", o título leva o nome do filme. */
function Parecidos({ id, film, all }: { id: number; film: FilmInfo; all: Film[] }) {
  const mine = new Map(all.map((h) => [fkey(h), h] as const));
  return (
    <div className="fpsim">
      <DiscoverRow title="Parecidos" list="similar" id={id} mine={mine} film={film} full={{ title: "Parecidos com", em: film.t }} />
    </div>
  );
}

/**
 * Uma nota de fora: logo, nota e, embaixo, quantas avaliações ela tem ("168 mil notas").
 * A palavra "notas"/"críticas" só aparece quando a pílula tem espaço (ver .sc-w no CSS).
 * O texto completo também fica no title e no aria-label.
 * Com link, abre o filme no site da nota.
 */
function ScoreChip({ href, logo, site, hint, value, votes, kind }: {
  href?: string;
  logo: JSX.Element;
  site: string;
  hint?: string;
  value: string;
  votes: number | null;
  kind: "notas" | "críticas";
}) {
  const full = `${site}${hint ? ` (${hint})` : ""}: ${value}${votes ? `, ${nVotes(votes, kind)}` : ""}`;
  const body = (
    <>
      {logo}
      <span className="sc-v">
        <b>{value}</b>
        {votes ? (
          <span className="sc-n">
            {compact(votes)}
            <span className="sc-w"> {votes === 1 ? kind.slice(0, -1) : kind}</span>
          </span>
        ) : null}
      </span>
    </>
  );
  return href ? (
    <a className="sc" href={href} target="_blank" rel="noopener noreferrer" title={full} aria-label={full}>
      {body}
    </a>
  ) : (
    <span className="sc" title={full} aria-label={full}>
      {body}
    </span>
  );
}

/**
 * Notas de fora numa linha só: IMDb (público), Letterboxd (quem gosta de cinema) e Rotten Tomatoes (críticos).
 * Só aparece o que existir: sem Rotten Tomatoes, ficam as duas primeiras.
 */
function Scores({ id }: { id?: number }) {
  const { data: ext } = useQuery({
    queryKey: keys.extRatings(id),
    queryFn: () => (id ? movieRatings(id).catch(() => null) : Promise.resolve(null)),
    staleTime: 60 * 60_000,
  });
  const one = (n: number) => fmt(Math.round(n * 10) / 10);
  const items: JSX.Element[] = [];
  if (ext?.imdb != null) {
    items.push(
      <ScoreChip
        key="imdb"
        href={ext.imdbId ? `https://www.imdb.com/title/${ext.imdbId}/` : undefined}
        logo={<img className="brand-imdb" src="/brands/imdb.png" alt="" />}
        site="IMDb"
        value={one(ext.imdb)}
        votes={ext.imdbVotes}
        kind="notas"
      />,
    );
  }
  if (ext?.lb != null) {
    items.push(
      <ScoreChip
        key="lb"
        href={ext.lbUrl ? `https://letterboxd.com${ext.lbUrl}` : undefined}
        logo={<img className="brand-lb" src="/brands/letterboxd.png" alt="" />}
        site="Letterboxd"
        value={ext.lb.toFixed(1).replace(".", ",")}
        votes={ext.lbVotes}
        kind="notas"
      />,
    );
  }
  // Rotten Tomatoes: tomate para 60% ou mais (fresco), mancha verde abaixo disso (podre), como no site deles
  if (ext?.rt != null) {
    const fresh = ext.rt >= 60;
    items.push(
      <ScoreChip
        key="rt"
        href={ext.rtUrl ? `https://www.rottentomatoes.com${ext.rtUrl}` : undefined}
        logo={<img className="brand-rt" src={fresh ? "/brands/rt-fresh.png" : "/brands/rt-rotten.png"} alt="" />}
        site="Rotten Tomatoes"
        hint={fresh ? "fresco" : "podre"}
        value={`${ext.rt}%`}
        votes={ext.rtVotes}
        kind="críticas"
      />,
    );
  }
  if (!items.length) return null;
  return (
    <div className="scores" id="scores">
      {items}
    </div>
  );
}

