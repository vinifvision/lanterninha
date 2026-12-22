// Reviews de um filme (redesign v2): primeiro a minha, depois as dos amigos, numa tela só.
// Abriu a review de um amigo (focusId)? A dele vem primeiro, depois a minha e as dos outros.
// Quem reviu o filme mostra a review mais nova; as antigas ficam recolhidas em "Da outra vez" (OtherTimes).
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Avatar } from '../components/ui/Avatar';
import { useArmed } from '../components/hooks';
import { Overlay, OverlayHeader } from '../components/Overlay';
import { Poster } from '../components/Poster';
import { SpoilerText } from '../components/Spoiler';
import { AgainIcon } from '../components/icons';
import { LikeButton, LikedBy } from '../components/LikeButton';
import { OtherTimes } from '../components/OtherTimes';
import { FilmLink, PersonLink } from '../components/ui/Links';
import { movieDetails } from '../lib/api';
import { cloud, useCloud } from '../lib/cloud';
import { films, fkey, isRated, pastOf, timesSeen, toInfo, useFilms } from '../lib/films';
import { fd, fmt, notOutYet, pname, STATE } from '../lib/format';
import { keys } from '../lib/keys';
import { looksClassic } from '../lib/quiz';
import { markLikesSeen, markSeen } from '../lib/seen';
import { seenToast } from '../lib/seenToast';
import { sfx } from '../lib/sfx';
import type { Film, FilmInfo, FriendRating, MovieDetails } from '../lib/types';
import { nav, useNav } from '../nav';

interface Props {
  info: FilmInfo;
  /** Amigo de quem a pessoa abriu a review */
  focusId?: string;
  /** A review dele, para aparecer na hora, antes de as outras chegarem */
  known?: FriendRating;
  /** Sessão antiga que já vem aberta: do amigo em foco ou, sem ele, a sua */
  no?: number;
}

/** Escreveu alguma coisa, na última vez ou numa anterior? */
const hasText = (f: Film) => !!f.note || pastOf(f).some((x) => x.note);

/** "viu no cinema, 12/11/2026" */
const when = (f: Film) => [f.w === 'cine' ? 'viu no cinema' : '', f.d ? fd(f.d) : ''].filter(Boolean).join(', ');
/** Nota pequena com o "quando" ao lado. */
const Meta = ({ f }: { f: Film & { s: number } }) => {
  const w = when(f);
  return <small><i>★ {fmt(f.s)}</i>{w && ' — ' + w}{timesSeen(f) > 1 && <span className="rvagain"><AgainIcon />reviu</span>}{f.note && f.sp && <em className="sptag">spoiler</em>}</small>;
};

/** Review longa aparece cortada (~7 linhas, com fade), abre suave no "Ler mais" e fecha no "Ler menos".
 *  `extra` fica na mesma linha do "Ler mais", à direita (ex.: Compartilhar). */
function Clamp({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [long, setLong] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || open !== null) return;
    const check = () => setLong(el.scrollHeight > el.clientHeight + 2);
    check();
    // O spoiler troca o conteúdo ao abrir; a fonte pode carregar depois: mede de novo.
    const mo = new MutationObserver(check);
    mo.observe(el, { childList: true, subtree: true });
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => { mo.disconnect(); ro.disconnect(); };
  }, [open]);
  const expand = () => { sfx.tap(); setOpen(box.current?.scrollHeight || 9999); };
  /** Fecha de novo e, se o começo do card ficou atrás do cabeçalho, rola de volta até ele. */
  const collapse = () => {
    sfx.tap();
    setOpen(null);
    const card = box.current?.closest('article');
    if (card && card.getBoundingClientRect().top < 76) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  return (
    <>
      <div ref={box} className={`rvclamp${open !== null ? ' open' : long ? ' cut' : ''}`} style={open !== null ? { maxHeight: open } : undefined}>{children}</div>
      {long || extra ? (
        <div className="rvbar">
          {long && (open === null
            ? <button type="button" className="rvmore" onClick={expand}>Ler mais</button>
            : <button type="button" className="rvmore" onClick={collapse}>Ler menos</button>)}
          {extra}
        </div>
      ) : null}
    </>
  );
}

export function ReviewsPage({ info: raw, focusId, known, no }: Props) {
  const info = toInfo(raw);
  const key = fkey(info);
  const account = useCloud();
  const { stack } = useNav();
  const mine = useFilms().find((e) => fkey(e) === key) || null;
  const rated = isRated(mine) ? mine : null;
  // Mesma consulta da página do filme (fica em cache): filme que ainda não estreou não pode ser avaliado nem marcado como visto
  const det = useQuery<MovieDetails | null>({
    queryKey: keys.details(info.id),
    queryFn: () => (info.id ? movieDetails(info.id) : Promise.resolve(null)),
    staleTime: 60 * 60_000,
  });
  const soon = det.data && notOutYet(det.data.release) ? det.data.release : '';
  /** Quem já viu o filme lê as reviews com spoiler direto; quem não viu, vê borrado. */
  const seen = !!mine && mine.st !== 'want';
  const [friends, setFriends] = useState<FriendRating[]>(known ? [known] : []);
  /** Curtidas: autor → quem curtiu (null enquanto carrega ou se o banco não tiver a tabela) */
  const [likes, setLikes] = useState<Record<string, string[]> | null>(null);
  const me = account.user?.id || '';
  // Filme já visto voltando para "Quero ver" perde a data e o ingresso: pede um segundo toque
  const [wantArmed, pressWant] = useArmed();

  useEffect(() => {
    if (!account.user) return;
    let alive = true;
    void cloud.filmRatings(key).then((rs) => { if (alive && rs.length) setFriends(rs); });
    void cloud.reviewLikes(key).then((l) => { if (alive) setLikes(l); });
    return () => { alive = false; };
  }, [key, account.user]);

  // Ler aqui apaga o anel dos amigos que estão na tela e o aviso de curtida da sua review, venha de onde vier
  useEffect(() => { friends.forEach((r) => void markSeen(me, r)); }, [friends, me]);
  const mineText = !!rated?.note;
  useEffect(() => { if (mineText) void markLikesSeen(me, key); }, [mineText, me, key]);

  /** Curte ou descurte na hora; se o banco recusar, recarrega do jeito que está lá. */
  const toggleLike = (author: string) => {
    if (!likes || !me) return;
    const has = (likes[author] || []).includes(me);
    setLikes({ ...likes, [author]: has ? likes[author].filter((x) => x !== me) : [...(likes[author] || []), me] });
    void cloud.likeReview(author, key, !has).then((ok) => { if (!ok) void cloud.reviewLikes(key).then(setLikes); });
  };
  const myLikes = likes?.[me] || [];

  const top = stack[stack.length - 1];
  const onFilmPage = top?.k === 'film' && fkey(top.info) === key;
  const focused = focusId ? friends.find((r) => r.p.id === focusId) : undefined;
  const list = friends.filter((r) => r !== focused).sort((a, b) => (+hasText(b.f) - +hasText(a.f)) || (b.f.ts || 0) - (a.f.ts || 0));
  /** Quem escreveu vira card; quem só deu nota fica numa lista compacta no fim (o amigo em foco sempre vira card, no topo). */
  const cards = list.filter((r) => hasText(r.f));
  const onlyRate = list.filter((r) => !hasText(r.f));

  const friendCard = (r: FriendRating, i = 0) => (
    <article className={`rv2${r === focused ? ' foco' : ''}`} key={r.p.id} style={{ animationDelay: `${i * 50}ms` }}>
      <div className="who">
        <PersonLink id={r.p.id} label={`Perfil de ${pname(r.p)}`} className="lnpic"><Avatar p={r.p} /></PersonLink>
        <div><b><PersonLink id={r.p.id}>{pname(r.p)}</PersonLink></b><Meta f={r.f} /></div>
      </div>
      {r.f.note ? <Clamp><SpoilerText text={r.f.note} hide={!!r.f.sp && !seen} /></Clamp> : <p className="hint">{pastOf(r.f).length ? 'Dessa vez, só deu a nota.' : 'Só deu a nota.'}</p>}
      {r.f.note && likes && r.p.id && (
        <div className="rvfoot">
          <LikeButton n={(likes[r.p.id] || []).length} on={(likes[r.p.id] || []).includes(me)} onClick={() => toggleLike(r.p.id!)} />
        </div>
      )}
      <OtherTimes film={r.f} hide={!seen} openNo={r === focused ? no : undefined} />
    </article>
  );

  return (
    <Overlay>
      <OverlayHeader
        left={<button id="vx" onClick={() => nav.close()}>Fechar</button>} title="Reviews"
        right={onFilmPage ? undefined : <button className="ok" id="vfilm" onClick={() => nav.openFilm(info)}>Filme</button>}
      />
      <div className="rv2head">
        <FilmLink film={info} className="lnpic"><Poster img={info.img} title={info.t} size="w92" className="rv2p" /></FilmLink>
        <div><small>Reviews de</small><h2><FilmLink film={info}>{info.t}</FilmLink></h2></div>
      </div>

      {focused && friendCard(focused)}

      <article className={`rv2${focused ? '' : ' me'}`} id="rvme">
        {rated ? (
          <>
            <div className="who">
              <Avatar p={account.profile} />
              <div><b>Você</b><Meta f={rated} /></div>
              <button className={`pill${rated.note ? '' : ' gold'}`} id="rved" onClick={() => nav.open({ k: 'editor', key })}>
                {rated.note ? 'Editar' : 'Escrever'}
              </button>
            </div>
            {rated.note
              ? (
                <Clamp extra={<button className="rvlnk" id="rvsh" onClick={() => nav.open({ k: 'share', key })}>Compartilhar</button>}>
                  <p className="txt">{rated.note}</p>
                </Clamp>
              )
              : <p className="hint">Você deu a nota, mas ainda não escreveu nada. Uma frase já basta.</p>}
            {rated.note && myLikes.length > 0 && <p className="rvlikes"><b>♥</b> Curtida por <LikedBy ids={myLikes} friends={account.friends.list} /></p>}
            <OtherTimes film={rated} hide={false} openNo={focusId ? undefined : no} />
          </>
        ) : (
          <>
            <div className="who">
              <Avatar p={account.profile} />
              <div><b>Você</b><small>{mine?.st ? STATE[mine.st] + ', sem nota' : 'ainda não avaliou'}</small></div>
              <button className="pill gold" id="rvgo" disabled={!!soon} onClick={() => nav.startQuiz(info, { classic: looksClassic(info.y) })}>{soon ? `Estreia em ${fd(soon)}` : 'Avaliar'}</button>
            </div>
            <div className="acts2">
              <button className="pill" id="rvseen" aria-pressed={mine?.st === 'seen'} disabled={!!soon && mine?.st !== 'seen'} onClick={() => { if (mine?.st === 'seen') return; films.setStatus(info, 'seen'); seenToast.show(info); }}>Já vi</button>
              <button className="pill" id="rvwant" aria-pressed={mine?.st === 'want'} onClick={() => { if (!seen || pressWant()) films.setStatus(info, 'want', focused ? pname(focused.p) : '', true); }}>{wantArmed ? 'Trocar mesmo?' : 'Quero ver'}</button>
            </div>
          </>
        )}
      </article>

      {list.length > 0 && (
        <div className="rv2sec">
          <h3>{focused ? 'Outros amigos' : 'Amigos'}</h3>
          <span>{[cards.length ? (cards.length === 1 ? '1 review' : `${cards.length} reviews`) : '', onlyRate.length ? (onlyRate.length === 1 ? '1 só nota' : `${onlyRate.length} só nota`) : ''].filter(Boolean).join(', ')}</span>
        </div>
      )}
      <div id="rvl">
        {cards.map(friendCard)}
        {onlyRate.length > 0 && (
          <div className="rv2only" style={{ animationDelay: `${cards.length * 50}ms` }}>
            <h4>Só deram a nota</h4>
            {onlyRate.map((r) => (
              <PersonLink className="rvo" key={r.p.id} id={r.p.id}>
                <Avatar p={r.p} />
                <b>{pname(r.p)}</b>
                <i>★ {fmt(r.f.s)}</i>
              </PersonLink>
            ))}
          </div>
        )}
        {!friends.length && account.user && account.friends.list.length > 0 && <p className="empty" style={{ padding: '26px 10px' }}>Nenhum amigo avaliou esse filme ainda.</p>}
      </div>
    </Overlay>
  );
}
