// Nota pronta: o filme entrou no diário. O ingresso mostra a sessão, quem foi junto e a nota grande.
// Embaixo do ingresso fica a sua review (tocar abre o editor); sem review, a linha "Escrever review".
// O primeiro filme do ano abre a bandinha (src/bandinha) antes, uma vez por ano, e deixa quatro músicos em cima do ingresso:
// tocar neles mostra a festa de novo.
// Som só aqui (o rolo). "Pronto" vai para a página do filme (ou volta para ela, se a avaliação começou lá).
import { useEffect, useLayoutEffect, useRef } from 'react';
import copo from '../bandinha/img/mini-copo.webp';
import ingresso from '../bandinha/img/mini-ingresso.webp';
import pipoca from '../bandinha/img/mini-pipoca.webp';
import rolo from '../bandinha/img/mini-rolo.webp';
import { Button } from '../components/ui/Button';
import { ShareIcon } from '../components/icons';
import { MyReview } from '../components/MyReview';
import { Poster } from '../components/Poster';
import { Stars } from '../components/Stars';
import { bandinha, opensYear, testBandinha, thisYear } from '../lib/bandinha';
import { useCloud } from '../lib/cloud';
import { fkey, isRated, taggedBy, toInfo, useFilms } from '../lib/films';
import { fmt, LABELS, MONTHS, pname } from '../lib/format';
import { preloadCard } from '../lib/share';
import { filmsOfYear } from '../lib/stats';
import { sfx } from '../lib/sfx';
import type { Film, FilmInfo, RatedFilm } from '../lib/types';
import { nav } from '../nav';
import { clearRateDraft } from './RateHome';

interface Props { info: FilmInfo; filmKey: string; base: number; classic: boolean; rewatch: RatedFilm | null; replaced: Film | null; answers: number[] }

/** AAAA-MM-DD → "19 de novembro" (com o ano, se não for este). */
const longDate = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${+d} de ${MONTHS[+m - 1].toLowerCase()}${+y !== new Date().getFullYear() ? ` de ${y}` : ''}`;
};

export function Result({ info, filmKey, rewatch }: Props) {
  const all = useFilms();
  const { friends, sent, withMe } = useCloud();
  const found = all.find((h) => fkey(h) === filmKey);
  const film = isRated(found) ? found : null;

  const year = thisYear();
  const first = !!film && (opensYear(all, filmKey, year) || testBandinha());
  const played = useRef(false);
  // Antes de a tela aparecer, para a Nota pronta não piscar por baixo
  useLayoutEffect(() => {
    if (!film || !first || played.current || !bandinha.due(year)) return;
    played.current = true; // quem marca como vista é a cena, quando a porta abre
    nav.open({ k: 'bandinha', info: toInfo(film), nota: film.s, year });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    preloadCard(info); // a imagem de compartilhar fica pronta mais rápido
    clearRateDraft();
    sfx.reelLand(0.25);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Voltar sai do resultado; a nota fica guardada
  useEffect(() => {
    nav.setBackHandler(() => false);
    return () => nav.setBackHandler(null);
  }, []);

  if (!film) return null;
  // Conta igual ao Perfil: todos os vistos no ano, com ou sem nota
  const nYear = filmsOfYear(all, year).length;
  // Quem foi junto: quem eu marquei (menos quem disse que não foi) e quem me marcou
  const ids = [...new Set([...(film.tk?.with || []).filter((id) => sent[filmKey]?.[id] !== 'declined'), ...taggedBy(film, withMe[filmKey])])];
  const names = ids.map((id) => friends.list.find((p) => p.id === id)).filter(Boolean).map((p) => pname(p!));
  // Registrou uma sessão mais antiga que a outra: "cresceu na revisão" não vale, a revisão foi a outra
  const older = !!film.d && !!rewatch?.d && film.d < rewatch.d;
  const diff = rewatch ? film.s - rewatch.s : 0;

  const done = () => {
    const below = nav.state.stack[nav.state.stack.length - 2];
    if (below?.k === 'film' && fkey(below.info) === filmKey) nav.back();
    else nav.replace({ k: 'film', info: film });
  };

  return (
    <div className="screen pronto">
      <div className="prbeam" aria-hidden="true" />
      <div className="prhead">
        <small>Entrou no seu diário</small>
        <h1 className="serif">{first ? `Seu primeiro filme de ${year}` : film.d?.startsWith(year) ? `Seu ${nYear}º filme do ano` : LABELS[film.s]}</h1>
      </div>

      <div className={`ptk${first ? ' first' : ''}`}>
        {first && (
          <button type="button" className="ptkband" aria-label="Ver a bandinha de novo" onClick={() => nav.open({ k: 'bandinha', info: toInfo(film), nota: film.s, year })}>
            {[pipoca, ingresso, copo, rolo].map((src) => <img key={src} src={src} alt="" />)}
          </button>
        )}
        <span className="ptkp"><Poster img={info.img} title={info.t} size="w342" /></span>
        <div className="ptkb">
          <small>{first ? `1ª sessão de ${year}` : film.w === 'cine' ? 'Ingresso — Sessão' : 'Diário — Sessão'}</small>
          <b>{film.d ? longDate(film.d) : 'Sem data'}</b>
          {film.w === 'cine' && film.tk?.cine && <span className="ptkc">{film.tk.cine}</span>}
          {names.length > 0 && <span className="ptkc">Você e {names.join(', ')}</span>}
          <div className="grow" />
          <div className="ptkn" role="img" aria-label={`Nota ${fmt(film.s)}`}>
            <Stars value={film.s} anim base={500} gap={110} />
            <span>{fmt(film.s)}</span>
          </div>
        </div>
      </div>

      <div className="prrev"><MyReview film={film} filmKey={filmKey} /></div>
      {rewatch && !older && <p className="prseal">{diff > 0 ? 'Cresceu na revisão' : diff < 0 ? 'Caiu na revisão' : 'Continua igual'} (antes ★ {fmt(rewatch.s)})</p>}
      {friends.list.length > 0 && (
        <button type="button" className="prrec" onClick={() => nav.open({ k: 'recommend', info })}>
          <span>Algum amigo precisa ver esse?</span><b>Indicar</b>
        </button>
      )}

      <div className="grow" />
      <Button block id="shr" onClick={() => nav.open({ k: 'share', key: filmKey })}><ShareIcon />Compartilhar</Button>
      <button type="button" className="prdone" id="done" onClick={done}>Pronto</button>
    </div>
  );
}
