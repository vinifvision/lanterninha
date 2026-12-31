// A lógica da votação do Lanterninha de Ouro: em que tela a pessoa está, o que escolheu, a busca e o envio.
// É uma só para celular e computador: as telas (cenas.tsx) só mostram o que vem daqui.
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { cloud, useCloud } from '../lib/cloud';
import { films, useFilms } from '../lib/films';
import { keys } from '../lib/keys';
import { canSend, isPersonCat, OURO_CATS, OURO_MIN_SEEN, ouroEdition, maxOf, promote, sameVote, sameVotes, toggleVote, type OuroVote } from '../lib/ouro';
import { candidates, joinList, loadOuroFilms, madeBy, makerOf, moreFor, optionsFor, searchOuro, type OuroOption } from '../lib/ouro-filmes';
import { ouroDraft } from '../lib/ouro-rascunho';
import { queryClient } from '../lib/query';
import { nav } from '../nav';
import type { Fav } from './favoritos-imagem';

/** 0 é a abertura, 1 a 14 as categorias, depois "Seus votos" e "Pronto, você votou!". */
export const LIST = OURO_CATS.length + 1, END = LIST + 1;
/** "Seus favoritos", a imagem para compartilhar: abre pelo fim ou por "Seus votos". */
export const FAVS = END + 1;

/** Uma opção pronta para mostrar. */
export interface Choice { key: string; option: OuroOption; on: boolean; /** 1 a 3; 0 = não escolhido */ place: number; seen: boolean }

/** O nome de uma opção: a pessoa (se houver) e o filme. */
export const optionKey = (o: Pick<OuroOption, 'film' | 'person'>) => `${o.person?.id ?? ''}|${o.film.id}`;

/** `busy`: tem uma cena no meio (useCenas.ts). O voltar do celular espera ela acabar. */
export function useVotar(start?: 'lista', busy?: RefObject<boolean>) {
  const edition = useRef(ouroEdition()).current;
  const account = useCloud();
  const uid = account.user?.id ?? '';
  const all = useFilms();

  // O que já foi enviado. Sem conseguir ler, não dá para seguir: enviar trocaria os votos antigos sem a pessoa saber.
  // Lê de novo toda vez que a votação abre: ela pode ter mudado o voto em outro aparelho
  const sentQuery = useQuery({ queryKey: keys.myOuro(edition, uid), queryFn: () => cloud.myOuro(edition), enabled: !!uid, staleTime: Infinity, refetchOnMount: 'always' });
  const sentReady = sentQuery.isSuccess && sentQuery.isFetchedAfterMount;
  const sentVotes = sentQuery.data ?? [];
  const sent = sentVotes.length > 0;

  // Quem já votou cai direto em "Seus votos", para mudar só o que quiser, e não recomeça do zero
  const [at, setStep] = useState<number | null>(start === 'lista' ? LIST : null);
  const step = at ?? (sent ? LIST : 0);
  const [draft, setDraft] = useState<OuroVote[] | null>(null);
  const favsFrom = useRef(LIST); // de onde "Seus favoritos" abriu, para o voltar
  const [rules, setRules] = useState(false); // "Como funciona", entre a abertura e a primeira categoria
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState<string | null>(null); // null = busca fechada
  const [asked, setAsked] = useState('');
  const [ask, setAsk] = useState<OuroOption | null>(null); // "Já viu?": escolheu um filme que não está nos vistos
  const late = useRef(new Set<number>()).current; // marcados como vistos aqui dentro
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const votes = draft ?? (uid ? ouroDraft.get(edition, uid) : null) ?? sentVotes;

  const cat = OURO_CATS[Math.min(Math.max(step, 1), OURO_CATS.length) - 1];
  const person = isPersonCat(cat);
  const picks = votes.filter((v) => v.cat === cat);
  const vote = picks[0], max = maxOf(cat);
  const [full, setFull] = useState(0); // quantas vezes tentou uma quarta escolha. 0 = sem aviso

  // Os filmes da pessoa que valem. O nome muda quando ela marca um filme ou muda uma nota
  const signature = candidates(all).map((f) => `${f.id}:${f.s ?? ''}`).join();
  const mine = useQuery({
    queryKey: keys.ouroFilms(signature), queryFn: () => loadOuroFilms(all), enabled: !!uid,
    staleTime: Infinity, placeholderData: keepPreviousData,
  });
  const seenIds = new Set(all.filter((f) => f.st !== 'want').map((f) => f.id));
  const isSeen = (o: OuroOption) => seenIds.has(o.film.id);
  const loaded = mine.data ? joinList(mine.data.films, mine.data.list, late) : [];
  const chosen = (o: OuroOption) => picks.some((p) => sameVote({ cat, ...o }, p));
  const options = optionsFor(cat, loaded);
  // Quem veio da busca pode não estar na lista (ex.: um papel menor): entra na frente, para continuar à vista
  picks.forEach((p) => { if (!options.some((o) => sameVote({ cat, ...o }, p))) options.unshift({ film: p.film, person: p.person }); });
  const choices: Choice[] = options.map((o) => ({ key: optionKey(o), option: o, on: chosen(o), place: picks.findIndex((p) => sameVote({ cat, ...o }, p)) + 1, seen: isSeen(o) }));
  const voteFilm = vote && loaded.find((f) => f.film.id === vote.film.id);

  // A busca espera a pessoa parar de digitar
  const typed = (text ?? '').trim();
  useEffect(() => {
    const t = setTimeout(() => setAsked(typed), 350);
    return () => clearTimeout(t);
  }, [typed]);
  const searching = text !== null && typed.length >= 2;
  const search = useQuery({ queryKey: keys.ouroSearch(cat, asked), queryFn: () => searchOuro(asked, cat), enabled: searching && asked.length >= 2 });

  const seen = all.filter((f) => f.st !== 'want').length;
  const change = (next: OuroVote[]) => { setDraft(next); setError(''); if (uid) ouroDraft.keep(edition, uid, next); };
  const go = (to: number) => { setAsk(null); setText(null); setError(''); setFull(0); setRules(false); setEditing(false); setStep(to); };
  const closeSearch = () => setText(null);
  const cast = (o: OuroOption) => { change(toggleVote(votes, { cat, film: o.film, ...(o.person ? { person: o.person } : {}) })); };
  /** Os três lugares estão ocupados: precisa tirar um antes. A decepção, que é uma só, troca direto */
  const blocked = (o?: OuroOption) => max > 1 && picks.length >= max && !(o && chosen(o));
  /** Só vale votar no que a pessoa viu: filme fora dos vistos pergunta antes. Tirar o voto nunca pergunta. */
  const choose = (o: OuroOption) => { if (blocked(o)) return setFull((n) => n + 1); setFull(0); if (chosen(o) || isSeen(o)) cast(o); else setAsk(o); };

  /** Volta um passo. Devolve false quando não há mais para onde: aí a votação fecha. */
  const back = (): boolean => {
    if (sending || busy?.current) return true;
    if (ask) setAsk(null);
    else if (text !== null) closeSearch();
    else if (rules) setRules(false);
    else if (step === FAVS) go(favsFrom.current);
    else if (editing) go(LIST);
    else if (step === END || step === 0 || (step === LIST && sent)) return false;
    else if (step === 1 && sent) go(LIST); // refazendo do zero: a abertura já passou
    else go(step - 1);
    return true;
  };
  useEffect(() => {
    nav.setOverlayBackHandler(back);
    return () => nav.setOverlayBackHandler(null);
  });

  /** Envia e diz se deu certo. Continua "enviando" até o `finish`: no meio passa a cena do envelope (useCenas.ts). */
  const send = async (): Promise<boolean> => {
    if (sending || !canSend(votes)) return false;
    // Desmarcou o filme depois de votar nele: o banco recusaria. Melhor dizer qual é
    const gone = votes.find((v) => { const f = films.find(v.film); return !f || f.st === 'want'; });
    if (gone) { setError(`"${gone.film.t}" não está mais entre os seus filmes vistos. Marque de novo ou troque o voto.`); return false; }
    setSending(true); setError('');
    const problem = await cloud.sendOuro(edition, votes);
    if (problem) { setSending(false); setError(problem); return false; }
    queryClient.setQueryData(keys.myOuro(edition, uid), votes);
    ouroDraft.clear();
    return true;
  };
  const finish = () => { setSending(false); setDraft(null); go(END); };

  const toGo = Math.max(0, OURO_MIN_SEEN - seen);
  /** Aparelho novo: os filmes da conta ainda estão chegando, então não dá para dizer que faltam filmes */
  const arriving = toGo > 0 && (account.sync === 'off' || account.sync === 'busy');
  const canSave = canSend(votes) && !sending && !(sent && sameVotes(votes, sentVotes));
  const next = () => step === 0 && !rules ? setRules(true) : go(editing ? LIST : step + 1);
  /** O que o Enter faz: o botão principal da tela. Sem escolha feita, nada, para ninguém pular uma categoria sem querer */
  const enter = !uid || !sentReady || toGo ? null
    : step === 0 ? next : step === LIST ? (canSave ? send : null) : step >= END ? null : vote || editing ? next : null;

  return {
    rules, step, cat, person, votes, vote, picks, full, choices, max, blocked,
    /** O 2º ou o 3º vira o 1º */
    first: (p: OuroVote) => { setFull(0); change(promote(votes, p)); },
    /** Quem fez, nas categorias técnicas: a foto redondinha do pôster */
    makerOf: (p: OuroVote) => { const f = loaded.find((x) => x.film.id === p.film.id); return f && makerOf(cat, f); },
    editing, sending, error, sent,
    loggedIn: !!uid,
    /** Já se sabe quem está na conta, o que ela viu e o que enviou */
    ready: account.checked && (!uid || (sentReady && !arriving)),
    /** Deu erro ou está sem internet ("paused": a leitura espera ela voltar) */
    failed: sentQuery.isError || (!sentReady && sentQuery.fetchStatus === 'paused'), retry: () => void sentQuery.refetch(),
    /** Quantos filmes vistos ainda faltam para poder votar */
    toGo,
    /** Mudou algo depois de enviar e ainda não salvou */
    changed: sent && !sameVotes(votes, sentVotes),
    canSend: canSend(votes),
    /** Dá para enviar agora: tem voto, não está enviando e mudou alguma coisa */
    canSave, enter,
    madeBy: voteFilm ? madeBy(cat, voteFilm) : '',
    loading: mine.isPending, missing: mine.data?.missing ?? 0, noList: !!mine.data && !mine.data.list.length, reload: () => void mine.refetch(),
    pick: choose, chosen, isSeen,
    ask: ask && {
      film: ask.film,
      /** "Já vi": o filme entra nos vistos e recebe o voto. Sem data: marcar vários aqui não pode virar "viu tudo hoje" no diário */
      yes: () => { late.add(ask.film.id); films.setStatus(ask.film, 'seen', undefined, false, ''); cast(ask); setAsk(null); closeSearch(); },
      no: () => setAsk(null),
    },
    next,
    open: (i: number) => { go(i + 1); setEditing(true); },
    back: () => { if (!back()) nav.close(); },
    review: () => go(LIST),
    showFavs: () => { favsFrom.current = step; go(FAVS); },
    /** O que vai na imagem: só o que já foi enviado. Na direção em dupla, a lista traz a foto da segunda pessoa */
    favs: sentVotes.map((p): Fav => {
      const second = p.cat === 'dir' && loaded.find((f) => f.film.id === p.film.id)?.heads.dir[1];
      return second ? { ...p, photo2: second.photo } : p;
    }),
    /** Refazer do zero. Os votos enviados continuam valendo até ela enviar os novos */
    restart: () => { change([]); go(1); },
    /** Desiste das mudanças: volta para o que já foi enviado */
    discard: () => { ouroDraft.clear(); setDraft(null); setError(''); },
    send, finish,
    search: {
      open: text !== null, text: text ?? '', results: searching ? search.data ?? [] : typed ? [] : moreFor(cat, loaded.filter((f) => seenIds.has(f.film.id))),
      /** Ainda não digitou: o que aparece é o resto do elenco do que a pessoa viu */
      idle: !typed,
      busy: searching && (asked !== typed || search.isPending), failed: searching && search.isError,
      none: searching && asked === typed && !!search.data && !search.data.length,
      start: () => { if (blocked()) return setFull((n) => n + 1); setText(''); setAsked(''); }, close: closeSearch, type: setText,
      pick(o: OuroOption) {
        if (chosen(o)) return closeSearch(); // já é o voto: escolher de novo não tira
        choose(o);
        if (isSeen(o)) closeSearch();
      },
    },
  };
}
export type Votar = ReturnType<typeof useVotar>;
