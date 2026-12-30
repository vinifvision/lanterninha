// "Seus amigos amaram" no computador: a cena do filme de ponta a ponta, e os outros filmes como pôsteres pequenos no canto.
// No celular, os mesmos filmes aparecem no cartão que desliza (HeroDeck, em screens/Home.tsx).
import { useQueries } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { movieDetails, posterUrl } from '../lib/api';
import { fkey, toInfo } from '../lib/films';
import { fmt, pname } from '../lib/format';
import { keys } from '../lib/keys';
import { canQuick, inQueue, quickWant } from '../lib/quick';
import { sfx } from '../lib/sfx';
import type { FriendRating } from '../lib/types';
import { nav } from '../nav';
import { AutoBar, useOnStage } from './AutoPlay';
import { BookmarkIcon } from './icons';
import { Poster } from './Poster';
import { Avatar } from './ui/Avatar';
import { Button } from './ui/Button';
import { PersonLink } from './ui/Links';

export function HeroStage({ picks }: { picks: FriendRating[][] }) {
  const [chosen, setChosen] = useState('');
  const at = Math.max(0, picks.findIndex((rs) => fkey(rs[0].f) === chosen));
  // As cenas carregam uma vez cada: a do filme aberto, e as outras quando o mouse chega no pôster delas
  const [asked, setAsked] = useState<Set<string>>(() => new Set());
  const film = picks[at][0].f;
  const key = fkey(film);
  const ask = (k: string) => setAsked((s) => (s.has(k) ? s : new Set(s).add(k)));
  // A próxima cena já vai carregando, para a troca sozinha não mostrar um fundo vazio
  const next = fkey(picks[(at + 1) % picks.length][0].f);
  useEffect(() => { ask(key); ask(next); }, [key, next]);
  // Passa sozinho, mas espera quando o mouse ou o teclado está no texto, nos botões ou nos pôsteres pequenos
  const box = useRef<HTMLElement>(null);
  const onStage = useOnStage(box);
  const [hold, setHold] = useState(false);
  const [paused, setPaused] = useState(false);
  const holding = {
    onMouseEnter: () => setHold(true), onMouseLeave: () => setHold(false),
    onFocus: () => setHold(true), onBlur: () => setHold(false),
  };
  // A amiga ou o amigo só guarda o pôster. A cena vem dos detalhes do filme, os mesmos da página dele (já ficam guardados)
  const scenes = useQueries({
    queries: picks.map(([{ f }]) => ({
      queryKey: keys.details(f.id), queryFn: () => (f.id ? movieDetails(f.id) : Promise.resolve(null)),
      staleTime: 60 * 60_000, enabled: asked.has(fkey(f)),
    })),
    combine: (rs) => rs.map((r) => ({ path: r.data?.backdrop || '', ready: r.isFetched })),
  });
  const info = toInfo(film);
  const who = picks[at];
  const queued = inQueue(info);

  return (
    <section className="v2stage" aria-label="Seus amigos amaram" ref={box}>
      <div className="v2scenes" aria-hidden="true">
        {picks.map(([{ f }], i) => {
          if (!asked.has(fkey(f))) return null;
          const on = i === at ? ' on' : i < at ? ' past' : ''; // as cenas passam de lado: a que sai vai para a esquerda
          if (scenes[i].path) return <img key={fkey(f)} className={`v2scene${on}`} src={posterUrl(scenes[i].path, 'w1280')} alt="" />;
          // Filme sem cena no TMDB: o pôster desfocado faz o fundo
          return scenes[i].ready && <span key={fkey(f)} className={`v2scene soft${on}`}><Poster img={f.img} title="" size="w342" fallback={false} /></span>;
        })}
      </div>
      <div className="v2stagein">
        <div className="v2staget" key={key} {...holding}>
          <p>{who.length > 1 ? 'Seus amigos amaram' : <><PersonLink id={who[0].p.id}>{pname(who[0].p)}</PersonLink> amou</>}</p>
          <h1>{film.t}</h1>
          <div className="v2stagew">
            {who.slice(0, 3).map((r) => (
              <PersonLink key={r.p.id} id={r.p.id} label={`Perfil de ${pname(r.p)}`}><Avatar p={r.p} />{pname(r.p)}<em>★ {fmt(r.f.s)}</em></PersonLink>
            ))}
          </div>
          <div className="v2stageb">
            <Button variant="secondary" className="cream" onClick={() => nav.openFilm(film)}>Ver o filme</Button>
            {canQuick(info) && (
              <Button variant="secondary" className={queued ? 'on' : ''} aria-pressed={queued} onClick={() => quickWant(info)}><BookmarkIcon />{queued ? 'Na sua fila' : 'Quero ver'}</Button>
            )}
          </div>
        </div>
        {picks.length > 1 && (
          <div className="v2stagep" role="group" aria-label="Trocar de filme" {...holding}>
            <button type="button" className="v2stageh" aria-label={paused ? 'Voltar a passar sozinho' : 'Parar de passar sozinho'} title={paused ? 'Continuar' : 'Pausar'} onClick={() => setPaused(!paused)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={paused ? 'M8 5v14l11-7z' : 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z'} /></svg>
            </button>
            {picks.map(([{ f }], i) => (
              <button
                type="button" className="v2stagef" key={fkey(f)} aria-label={`Mostrar ${f.t}`} aria-current={i === at}
                onMouseEnter={() => ask(fkey(f))} onFocus={() => ask(fkey(f))}
                onClick={() => { if (i !== at) { sfx.tap(); setChosen(fkey(f)); } }}
              >
                <span><Poster img={f.img} title={f.t} /></span>
                <i aria-hidden="true">{i === at && <AutoBar run={onStage && !hold && !paused} onEnd={() => setChosen(next)} />}</i>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
