// Aba Início (v2): "Pra você" diz o porquê de cada sugestão; "Amigos" é o diário dos amigos, com o Palpite.
// Os dados dos amigos vêm da central (lib/query.ts): voltar ao Início mostra na hora e atualiza por trás.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query';
import { Avatar } from '../components/ui/Avatar';
import { heroMotion } from '../lib/gesture';
import { keys } from '../lib/keys';
import { pickGuess } from '../lib/palpite';
import { newestByFriend, newsAt, unseenFriends, wroteLater } from '../lib/avisos';
import { queryClient } from '../lib/query';
import { markSeen } from '../lib/seen';
import { Poster } from '../components/Poster';
import { Stars } from '../components/Stars';
import { StarPicker } from '../components/StarPicker';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { FilmLink, PersonLink, TapCard } from '../components/ui/Links';
import { ChipRow, Chip as ChipButton } from '../components/ui/Chip';
import { cloud, useCloud } from '../lib/cloud';
import { fkey, isRated, toInfo, useFilms } from '../lib/films';
import { fmt, pname } from '../lib/format';
import type { Film, FriendRating, Profile } from '../lib/types';
import { nav, useKept } from '../nav';
import { StarIcon } from '../components/icons';
import { useWide } from '../components/hooks';
import { AutoBar, useOnStage } from '../components/AutoPlay';
import { HeroStage } from '../components/HeroStage';
import { PosterActions } from '../components/PosterActions';
import { DiscoverRow } from '../components/DiscoverRow';
import { OuroCard } from '../components/OuroCard';
import { Shelf } from '../components/Shelf';
import { useSeen } from '../components/Spoiler';
import { DiscoverGrid } from './FullList';
import { sfx } from '../lib/sfx';
import { pointsFor, VERDICT } from '../overlays/GuessGame';

/** "há 2 dias", "ontem", "hoje" a partir da última novidade (nota ou review) ou de quando o filme foi visto. */
function ago(f: Film): string {
  const when = newsAt(f) || (f.d ? Date.parse(f.d) : 0);
  if (!when) return '';
  const days = Math.floor((Date.now() - when) / 86400000);
  if (days <= 0) return 'hoje';
  if (days === 1) return 'ontem';
  if (days < 7) return `há ${days} dias`;
  if (days < 30) return `há ${Math.floor(days / 7)} sem.`;
  return `há ${Math.floor(days / 30)} mês${days >= 60 ? 'es' : ''}`;
}

type Chip = 'pra' | 'amigos' | 'now' | 'classics';
const CHIPS: { k: Chip; t: string }[] = [
  { k: 'pra', t: 'Pra você' },
  { k: 'amigos', t: 'Amigos' },
  { k: 'now', t: 'No cinema' },
  { k: 'classics', t: 'Clássicos' },
];

/** O filme do Palpite (regra em lib/palpite.ts) e o diário de onde ele saiu. undefined enquanto escolhe.
 *  Enquanto você não chuta, a nota do amigo nesse filme não aparece em lugar nenhum do Início. */
function useGuess(activity: FriendRating[] | null) {
  const actKey = activity?.map((r) => `${r.p.id}:${fkey(r.f)}:${r.f.s}`).join(',') ?? '';
  return useQuery({
    queryKey: keys.guessPick(actKey),
    queryFn: async () => ({
      activity: activity!,
      pick: await pickGuess(activity!, (id) =>
        queryClient.fetchQuery({ queryKey: keys.guessed(id), queryFn: () => cloud.guessedKeys(id) })),
    }),
    enabled: !!activity?.length,
    placeholderData: keepPreviousData,
  }).data;
}

/** A mesma avaliação: o mesmo amigo e o mesmo filme. */
const same = (a: FriendRating, b: FriendRating | null | undefined) => !!b && a.p.id === b.p.id && fkey(a.f) === fkey(b.f);

export function Home() {
  const all = useFilms();
  const account = useCloud();
  const hasFriends = !!account.user && account.friends.list.length > 0;
  const wide = useWide();
  const [chip, setChip] = useKept<Chip>('chip', 'pra');
  const ids = account.friends.list.map((p) => p.id).join(',');
  const act = useQuery({
    queryKey: keys.activity(ids),
    queryFn: () => cloud.friendsActivity(40),
    enabled: hasFriends,
    placeholderData: keepPreviousData, // mudou a lista de amigos: o diário antigo fica até chegar o novo
  });
  const activity: FriendRating[] | null = hasFriends ? (act.data ?? null) : [];

  const guess = useGuess(activity);

  const byTs = (a: Film, b: Film) => (b.ts || 0) - (a.ts || 0);
  const queue = all.filter((h) => h.st === 'want').sort(byTs).slice(0, 12);
  // "Porque você amou…": o filme mais recente com nota 4 ou mais
  const liked = all.filter(isRated).filter((h) => h.s >= 4 && h.id).sort(byTs)[0];
  // Meus filmes por chave, para o selo dos pôsteres: nota, "Já vi" ou "Quero ver"
  const mine = new Map(all.map((h) => [fkey(h), h] as const));
  // Anel dos rostos e bolinha do chip Amigos: nota ou review nova que você ainda não abriu (regra em lib/avisos.ts)
  const uid = account.user?.id ?? '';
  const seen = useQuery({ queryKey: keys.friendSeen(uid), queryFn: () => cloud.friendSeen(), enabled: hasFriends });
  const unseen = activity && seen.data ? unseenFriends(activity, seen.data) : new Set<string>();
  const fresh = unseen.size > 0;
  const pick = (k: Chip) => { if (k !== chip) { sfx.tap(); setChip(k); } };

  // Os blocos do "Pra você". No celular, um embaixo do outro; no computador, fileiras de um lado e amigos do outro (as duas ordens estão no fim)
  const hero = guess && <Hero activity={guess.activity.filter((r) => !same(r, guess.pick))} mine={mine} />;
  const twin = hasFriends && <Twin mine={all} />;
  const because = liked && <DiscoverRow title="Porque você amou" em={liked.t} film={toInfo(liked)} list="similar" id={liked.id} mine={mine} />;
  const trending = <DiscoverRow title="Em alta na semana" list="trending" mine={mine} />;
  const tonight = (
    <button className="tncard" id="tonight" onClick={() => nav.open({ k: 'tonight' })}>
      <span className="tnstrip" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} />)}</span>
      <b>Não sei o que ver hoje</b>
      <small>Gire a película e deixe o Lanterninha escolher</small>
    </button>
  );
  const recs = account.recs.length > 0 && (
    <Card className="hcard" onClick={() => nav.tab('lib', 'home')}>
      <b>{account.recs.length === 1 ? '1 indicação para você' : `${account.recs.length} indicações para você`}</b>
      <small>de {[...new Set(account.recs.map((r) => pname(r.p)))].join(', ')}</small>
      <i>›</i>
    </Card>
  );
  const wanted = queue.length > 0 && (
    <Shelf title="Na sua fila" onAll={() => nav.tab('lib', 'home')}>
      {queue.map((h) => (
        <PosterActions key={fkey(h)} film={toInfo(h)}>
          <button className="hp" onClick={() => nav.openFilm(h)}>
            <span className="ph"><Poster img={h.img} title={h.t} /></span>
            {h.by && <small>de {h.by}</small>}
          </button>
        </PosterActions>
      ))}
    </Shelf>
  );
  const invite = !account.user && (
    <Card className="hcard hcard-gap" onClick={() => nav.tab('prof')}>
      <b>Veja o que seus amigos estão assistindo</b>
      <small>Crie uma conta para adicionar amigos</small>
      <i>›</i>
    </Card>
  );

  return (
    <div className="screen v2home">
      <ChipRow label="Seções do início">
        {CHIPS.map((c) => (
          <ChipButton key={c.k} on={chip === c.k} onClick={() => pick(c.k)} dot={c.k === 'amigos' && fresh && chip !== 'amigos'}>
            {c.t}
          </ChipButton>
        ))}
      </ChipRow>

      {chip === 'pra' && (wide ? (
        <div className="v2pane" key="pra">
          {hero ?? (hasFriends && !act.isError && activity?.length !== 0 && <div className="v2stage" aria-hidden="true" />)}
          <OuroCard />
          <div className="homegrid">
            <div>{because}{wanted}{trending}</div>
            <aside>
              {guess && guess.activity.length > 0 && (
                <section className="hmposts" aria-label="O que seus amigos viram">
                  <div className="v2h"><h2>Amigos</h2><button onClick={() => pick('amigos')}>Ver tudo</button></div>
                  {guess.activity.filter((r) => !same(r, guess.pick)).slice(0, 3).map((r) => <DiaryCard key={r.p.id + fkey(r.f)} r={r} />)}
                </section>
              )}
              {recs}{twin}{invite}{tonight}
            </aside>
          </div>
        </div>
      ) : (
        <div className="v2pane" key="pra">
          <OuroCard />
          {hero}{twin}{because}{tonight}{recs}{wanted}{trending}{invite}
        </div>
      ))}

      {chip === 'amigos' && <FriendsPane activity={activity} friends={account.friends.list} loggedIn={!!account.user} unseen={unseen} pick={guess?.pick} />}
      {chip === 'now' && <div className="v2pane" key="now"><DiscoverGrid title="Em cartaz agora" list="now" mine={mine} /></div>}
      {chip === 'classics' && <div className="v2pane" key="classics"><DiscoverGrid title="Clássicos para conhecer" list="classics" mine={mine} /></div>}

      <p className="credit">Listas de filmes: <a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer">TMDB</a></p>
    </div>
  );
}

/** "Seus amigos amaram": até 5 filmes que seus amigos deram 4 ou mais e você ainda não avaliou. O do Palpite não vem na lista. */
function Hero({ activity, mine }: { activity: FriendRating[]; mine: Map<string, Film> }) {
  const by = new Map<string, FriendRating[]>();
  activity.forEach((r) => {
    const k = fkey(r.f);
    if (r.f.s < 4 || isRated(mine.get(k))) return;
    by.set(k, [...(by.get(k) || []), r]);
  });
  const avg = (rs: FriendRating[]) => rs.reduce((a, r) => a + r.f.s, 0) / rs.length;
  const picks = [...by.values()]
    .map((rs) => rs.sort((a, b) => b.f.s - a.f.s))
    .sort((a, b) => b.length - a.length || avg(b) - avg(a))
    .slice(0, 5);
  const wide = useWide();
  if (!picks.length) return null;
  return wide ? <HeroStage picks={picks} /> : <HeroDeck picks={picks} />;
}

/** O cartão fica parado (sticky) dentro de uma trilha que rola de verdade, com ímã. A rolagem só diz em que ponto
 *  da troca estamos, e paint() ajusta fundo, pôster e textos (contas em lib/gesture.ts). Por isso tudo segue o dedo. */
function HeroDeck({ picks }: { picks: FriendRating[][] }) {
  const [at, setAt] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const calm = useRef(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches).current;
  const n = picks.length;
  const touching = useRef(false);
  const lift = useRef(0); // espera depois de soltar o dedo
  const jump = useRef(-1); // filme para onde uma bolinha está levando (-1 = nenhum)
  useEffect(() => () => clearTimeout(lift.current), []);

  /** Um filme por vez: só o filme da frente e os vizinhos têm ímã, então nem o deslize mais forte passa do próximo.
   *  (O scroll-snap-stop do CSS deveria bastar, mas no celular um deslize forte pulava vários.) */
  const magnets = (on: (i: number) => boolean) => {
    track.current?.querySelectorAll<HTMLElement>('.v2herosnap').forEach((m, i) => {
      const v = on(i) ? '' : 'none';
      if (m.style.scrollSnapAlign !== v) m.style.scrollSnapAlign = v;
    });
  };

  const paint = () => {
    const el = track.current;
    if (!el) return;
    const w = el.clientWidth;
    const max = el.scrollWidth - w;
    const pos = max > 0 ? Math.min(1, Math.max(0, el.scrollLeft / max)) * (n - 1) : 0;
    const bgs = el.querySelectorAll<HTMLElement>('.v2herobg');
    el.querySelectorAll<HTMLElement>('.v2heroc').forEach((card, i) => {
      const { poster, text, bg } = heroMotion(i - pos, calm);
      const p = card.querySelector<HTMLElement>('.v2herop')!;
      const t = card.querySelector<HTMLElement>('.v2herot')!;
      p.style.transform = `translate3d(${poster.x * w}px, 0, 0) scale(${poster.s})`;
      p.style.opacity = String(poster.o);
      t.style.transform = `translate3d(${text.x * w}px, 0, 0)`;
      t.style.opacity = String(text.o);
      // Quem não aparece sai do desenho (e do teclado e do leitor de tela)
      card.style.visibility = poster.o || text.o ? '' : 'hidden';
      const covered = i < n - 1 && heroMotion(i + 1 - pos).bg === 1;
      bgs[i].style.opacity = String(bg);
      bgs[i].style.visibility = bg && !covered ? '' : 'hidden';
    });
    const near = Math.round(pos);
    setAt(near);
    // Os ímãs só mudam quando o cartão chega num filme, sem dedo na tela
    if (!touching.current && Math.abs(pos - near) < 0.03 && (jump.current < 0 || jump.current === near)) {
      jump.current = -1;
      magnets((i) => Math.abs(i - near) <= 1);
    }
  };
  useLayoutEffect(paint); // a lista de filmes pode mudar com a tela aberta

  // Passa sozinho; com o dedo no cartão, espera
  const box = useRef<HTMLElement>(null);
  const onStage = useOnStage(box);
  const [hold, setHold] = useState(false);

  const touch = () => { clearTimeout(lift.current); touching.current = true; jump.current = -1; setHold(true); };
  const release = (e: React.TouchEvent) => {
    if (e.touches.length) return;
    clearTimeout(lift.current);
    // Um instante a mais: o navegador escolhe onde parar com os ímãs de antes do deslize
    lift.current = window.setTimeout(() => { touching.current = false; setHold(false); paint(); }, 120);
  };

  const go = (i: number) => {
    if (i === at) return;
    jump.current = i;
    magnets(() => true); // a bolinha pode ir longe: liga todos e espera o navegador perceber
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const el = track.current;
      if (!el || jump.current !== i) return;
      el.scrollTo({ left: ((el.scrollWidth - el.clientWidth) * i) / (n - 1), behavior: calm ? 'auto' : 'smooth' });
    }));
  };

  /** A barrinha encheu: vai para o próximo. Do último para o primeiro, apaga e acende, em vez de voltar correndo por todos. */
  const forward = () => {
    if (at < n - 1) return go(at + 1);
    const el = track.current;
    if (!el) return;
    el.style.opacity = '0';
    lift.current = window.setTimeout(() => {
      magnets(() => true);
      el.scrollLeft = 0;
      paint();
      el.style.opacity = '';
    }, 240);
  };

  return (
    <section className="v2hero" aria-label="Seus amigos amaram" ref={box}>
      <div className="v2herotrack" ref={track} onScroll={paint} onTouchStart={touch} onTouchEnd={release} onTouchCancel={release}>
        <div className="v2herorail" style={{ width: `${n * 100}%` }}>
          <div className="v2herostage" style={{ width: `${100 / n}%` }}>
            {picks.map(([{ f }]) => (
              <span className="v2herobg" key={fkey(f)} aria-hidden="true"><Poster img={f.img} title="" size="w92" fallback={false} /></span>
            ))}
            <span className="v2heroshade" aria-hidden="true" />
            {picks.map((rs, i) => {
              const f = rs[0].f;
              return (
                <TapCard className={i === at ? 'v2heroc on' : 'v2heroc'} key={fkey(f)} label={f.t} onClick={() => nav.openFilm(f)}>
                  <span className="v2herop"><Poster img={f.img} title={f.t} size="w342" /></span>
                  <span className="v2herot">
                    <span className="v2badge"><StarIcon />{rs.length > 1 ? 'Seus amigos amaram' : <PersonLink id={rs[0].p.id}>{pname(rs[0].p)} amou</PersonLink>}</span>
                    <b>{f.t}</b>
                    {f.y && <small>{f.y}</small>}
                    <span className="v2herow">
                      {rs.slice(0, 3).map((r) => (
                        <PersonLink key={r.p.id} id={r.p.id} label={`Perfil de ${pname(r.p)}`}><Avatar p={r.p} /><span className="n">{pname(r.p)}</span><em>★ {fmt(r.f.s)}</em></PersonLink>
                      ))}
                    </span>
                  </span>
                </TapCard>
              );
            })}
          </div>
          {/* Os pontos onde o ímã para: um por filme */}
          {picks.map((_, i) => <i className="v2herosnap" key={i} aria-hidden="true" style={{ left: `${(i * 100) / n}%`, width: `${100 / n}%` }} />)}
        </div>
      </div>
      {n > 1 && (
        <div className="v2dots">
          {picks.map(([{ f }], i) => (
            <button type="button" key={fkey(f)} className={i === at ? 'on' : ''} aria-current={i === at} aria-label={`Mostrar ${f.t}`} onClick={() => { sfx.tap(); go(i); }}><i>{i === at && <AutoBar run={onStage && !hold} onEnd={forward} />}</i></button>
          ))}
        </div>
      )}
    </section>
  );
}

/** Gêmeo de gosto: o amigo que mais dá notas parecidas com as suas (até meia estrela de diferença, com 3 filmes em comum ou mais). */
function Twin({ mine }: { mine: Film[] }) {
  const { friends } = useCloud();
  // Os mesmos dados da página de cada amigo: quem abrir um depois do outro já encontra carregado
  const lists = useQueries({
    queries: friends.list.map((p) => ({ queryKey: keys.friendWatched(p.id!), queryFn: () => cloud.friendWatched(p.id!) })),
    combine: (rs) => (rs.every((r) => r.data !== undefined) ? rs.map((r) => (r.data || []).filter(isRated)) : undefined),
  });
  if (!lists) return null;

  const myS = new Map(mine.filter(isRated).map((h) => [fkey(h), h.s] as const));
  let best: { p: Profile; pct: number; n: number } | null = null;
  for (let i = 0; i < friends.list.length; i++) {
    const both = (lists[i] || []).filter((h) => myS.has(fkey(h)));
    if (both.length < 3) continue;
    const ok = both.filter((h) => Math.abs(h.s - (myS.get(fkey(h)) ?? 0)) <= 0.5).length;
    const pct = Math.round((ok / both.length) * 100);
    if (!best || pct > best.pct || (pct === best.pct && both.length > best.n)) best = { p: friends.list[i], pct, n: both.length };
  }
  if (!best) return null;
  const t = best;
  const name = pname(t.p);
  return (
    <section className="v2twin" aria-label="Gêmeo de gosto">
      <PersonLink id={t.p.id} label={`Perfil de ${name}`} className="v2ring">
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="29" className="bg" />
          <circle cx="32" cy="32" r="29" className="fg" strokeDasharray={`${(t.pct / 100) * 182} 182`} transform="rotate(-90 32 32)" />
        </svg>
        <Avatar p={t.p} />
      </PersonLink>
      <div>
        <small className="v2kick">Seu gêmeo de gosto</small>
        <p>Você e <PersonLink id={t.p.id}><b>{name}</b></PersonLink> concordam em <b className="g">{t.pct}%</b> das notas.</p>
        <button onClick={() => nav.push({ k: 'friend', id: t.p.id! })}>Ver os filmes de {name}</button>
      </div>
    </section>
  );
}

interface PaneProps {
  activity: FriendRating[] | null;
  friends: Profile[];
  loggedIn: boolean;
  unseen: Set<string>;
  /** O filme do Palpite: null = nenhum, undefined = ainda escolhendo. Ele some do diário para não entregar a nota antes do chute. */
  pick: FriendRating | null | undefined;
}

/** Aba Amigos: rostos de quem tem algo novo, o diário dos amigos e o Palpite. */
function FriendsPane({ activity, friends, loggedIn, unseen, pick }: PaneProps) {
  const { user } = useCloud();
  if (!loggedIn) {
    return (
      <div className="v2pane" key="amigos">
        <Card className="hcard" onClick={() => nav.tab('prof')}>
          <b>Veja o que seus amigos estão assistindo</b>
          <small>Crie uma conta para adicionar amigos</small>
          <i>›</i>
        </Card>
      </div>
    );
  }
  const has = (id?: string) => !!id && unseen.has(id);
  const faces = [...friends].sort((a, b) => Number(has(b.id)) - Number(has(a.id)));
  const pkey = pick ? pick.p.id + fkey(pick.f) : '';
  const diary = (activity || []).filter((r) => !same(r, pick)).slice(0, 16);
  const [first, ...rest] = diary;
  const loading = activity === null || (activity.length > 0 && pick === undefined);

  // Toque no rosto, como no Stories: com anel, abre a review mais nova e o anel apaga; sem anel, a página do amigo.
  const openFace = (p: Profile) => {
    const r = has(p.id) ? newestByFriend(activity || []).get(p.id!) : undefined;
    if (r) void markSeen(user?.id ?? '', r);
    // Sem review nova, ou a review nova é o filme do Palpite (não entregar a nota antes do chute)
    if (!r || same(r, pick)) nav.push({ k: 'friend', id: p.id! });
    else nav.open({ k: 'reviews', info: r.f, focusId: r.p.id, known: r });
  };

  return (
    <div className="v2pane v2frpane" key="amigos">
      <section className="v2faces" aria-label="Seus amigos">
        {faces.map((p) => (
          <button key={p.id} className={has(p.id) ? 'new' : ''} onClick={() => openFace(p)}>
            <Avatar p={p} ring={has(p.id)} />
            <small>{pname(p)}</small>
          </button>
        ))}
        <button className="v2add" onClick={() => nav.open({ k: 'addFriend' })}>
          <span className="av" aria-hidden="true">+</span>
          <small>Convidar</small>
        </button>
      </section>

      {!friends.length && <p className="hnote">Adicione amigos para ver o que eles andam vendo.</p>}
      {friends.length > 0 && loading && <div className="v2post sk" />}
      {friends.length > 0 && activity?.length === 0 && <p className="hnote">Quando seus amigos avaliarem filmes, eles aparecem aqui.</p>}
      {!loading && (
        <>
          {first && <DiaryCard r={first} />}
          {pick && <GuessCard key={pkey} r={pick} />}
          {rest.map((r) => <DiaryCard key={r.p.id + fkey(r.f)} r={r} />)}
        </>
      )}
    </div>
  );
}

/** Uma entrada do diário dos amigos: quem viu, a nota e o começo da review. */
function DiaryCard({ r }: { r: FriendRating }) {
  const { user } = useCloud();
  const when = ago(r.f);
  const seen = useSeen(fkey(r.f));
  const mark = () => void markSeen(user?.id ?? '', r);
  // Pôster e nome abrem o filme; o resto do cartão abre a review. Sem texto escrito, não há review para abrir.
  const open = () => {
    mark();
    if (r.f.note) nav.open({ k: 'reviews', info: r.f, focusId: r.p.id, known: r });
    else nav.openFilm(r.f);
  };
  return (
    <article className="v2post">
      <div className="v2posth">
        <PersonLink id={r.p.id} label={`Perfil de ${pname(r.p)}`} className="lnpic"><Avatar p={r.p} /></PersonLink>
        <span><PersonLink id={r.p.id}><b>{pname(r.p)}</b></PersonLink> {wroteLater(r.f) ? 'escreveu uma review' : r.f.w === 'cine' ? 'viu no cinema' : 'avaliou'}</span>
        {when && <small>{when}</small>}
      </div>
      <TapCard className="v2postb" label={r.f.note ? `Ler a review de ${pname(r.p)}` : r.f.t} onClick={open}>
        <FilmLink film={r.f} before={mark} className="v2postp"><Poster img={r.f.img} title={r.f.t} /></FilmLink>
        <span className="v2postt">
          <b><FilmLink film={r.f} before={mark}>{r.f.t}</FilmLink></b>
          <em>★ {fmt(r.f.s)}</em>
          {r.f.note && (r.f.sp && !seen ? <span className="spq">Review com spoiler. Toque para ler</span> : <q>{r.f.note.split('\n')[0]}</q>)}
        </span>
      </TapCard>
    </article>
  );
}

/** Palpite rápido: tocar nas estrelas escolhe a nota (metade esquerda = meia; dá para trocar), e só "Chutar" envia. */
function GuessCard({ r }: { r: FriendRating }) {
  const [pick, setPick] = useState(0);
  const [sent, setSent] = useState(false);
  const [res, setRes] = useState<{ pts: number; saved: boolean } | null>(null);
  const name = pname(r.p);
  // Chutou e saiu daqui: o Início escolhe outro filme. Só na saída, para dar tempo de ver o resultado.
  const answered = useRef(false);
  useEffect(() => () => { if (answered.current) void queryClient.invalidateQueries({ queryKey: keys.guessPicks }); }, []);
  const send = async () => {
    if (!pick || sent) return;
    setSent(true);
    sfx.tap();
    const saved = await cloud.sendGuess(r.p.id!, fkey(r.f), pick);
    setRes({ pts: pointsFor(pick, r.f.s), saved });
    // Os palpites desse amigo mudaram: na próxima vez que precisar, a central busca de novo
    if (saved) { answered.current = true; void queryClient.invalidateQueries({ queryKey: keys.guessed(r.p.id!), refetchType: 'none' }); }
  };
  return (
    <article className="v2guess">
      <div className="v2posth">
        <PersonLink id={r.p.id} label={`Perfil de ${name}`} className="lnpic"><Avatar p={r.p} /></PersonLink>
        {/* O nome do filme só vira link depois do chute: a página mostra a nota do amigo */}
        <span><PersonLink id={r.p.id}><b>{name}</b></PersonLink> acabou de ver <em>{res ? <FilmLink film={r.f}>{r.f.t}</FilmLink> : r.f.t}</em></span>
      </div>
      <small className="v2kick">Palpite</small>
      <p>{res ? `${VERDICT[res.pts]} A nota foi ★ ${fmt(r.f.s)}` : <>Quanto você acha que <PersonLink id={r.p.id}>{name}</PersonLink> deu?</>}</p>
      <div className={`v2gstars${sent ? ' done' : ''}`}>
        {sent ? <Stars value={pick} /> : <StarPicker value={pick} onChange={setPick} />}
        {res ? (
          <small className="v2gpts">{res.saved ? `+${res.pts} ${res.pts === 1 ? 'ponto' : 'pontos'}` : 'Não consegui salvar'}</small>
        ) : pick ? (
          <b className="v2gnum">{fmt(pick)}</b>
        ) : (
          <small className="v2ghint">Metade da estrela vale meia</small>
        )}
      </div>
      {!sent && (
        <Button block className="v2gok" disabled={!pick} onClick={() => void send()}>Chutar</Button>
      )}
    </article>
  );
}
