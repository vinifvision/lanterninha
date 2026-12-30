// Dar a nota: as estrelas aparecem primeiro e a nota sai em um toque.
// "Me ajuda a decidir" abre as perguntas e a comparação com um filme parecido; no fim a nota volta para as estrelas.
// Embaixo das estrelas fica o dia em que você viu: dá para registrar uma sessão antiga sem passar por outra tela.
// "Continuar" salva a nota e vai para Review e detalhes.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Button } from '../components/ui/Button';
import { ChipRow, Chip } from '../components/ui/Chip';
import { AgainIcon } from '../components/icons';
import { Poster } from '../components/Poster';
import { useWide } from '../components/hooks';
import { StarPicker } from '../components/StarPicker';
import { WhenRow } from '../components/WhenRow';
import { lastCinema } from '../components/TicketEditor';
import { movieDetails } from '../lib/api';
import { cloud } from '../lib/cloud';
import { drafts } from '../lib/draft';
import { draftKey, films, fkey, isRated, pastOf, pushPast } from '../lib/films';
import { clamp, fd, fmt, LABELS, monthYear, notOutYet, today } from '../lib/format';
import { buildQuestions, computeStars } from '../lib/quiz';
import type { Film, FilmInfo, RatedFilm, Where } from '../lib/types';
import { nav } from '../nav';

interface Props {
  info: FilmInfo;
  classic: boolean;
  rewatch: RatedFilm | null;
  answers?: number[];
  /** Mudar nota: as estrelas já começam na nota atual */
  direct?: boolean;
  /** Abrir direto nas perguntas */
  help?: boolean;
  /** Voltou de Review e detalhes, com a nota já salva: o X desfaz e devolve o que havia antes */
  undo?: { replaced: Film | null };
}

/** "Da outra vez: ★ 4, em março de 2024": só um lembrete, a nota nova é outra. */
const lastTime = (f: RatedFilm) =>
  `Da outra vez: ★ ${fmt(f.s)}${f.d ? `, em ${monthYear(f.d)}` : ''}`;

export function Quiz({ info, classic, rewatch, answers: initial, direct: editing, help, undo }: Props) {
  const prev = films.find(info);
  const prevRated = isRated(prev) ? prev : null;
  // Revi: é uma sessão nova, e a anterior fica guardada inteira. Começa desligado (só corrige a nota, sem mexer na data e no ingresso), menos no "Vi de novo".
  const [rw, setRw] = useState<RatedFilm | null>(rewatch);
  // Onde viu é perguntado só em Review e detalhes. Aqui só se decide: corrigir a nota mantém o lugar; rever começa sem lugar.
  const where: Where | undefined = rw ? undefined : prev?.w;
  // Sessão nova começa em hoje. Corrigindo a nota (ou dando nota a um "Já vi"), vale a data que o filme já tem, mesmo vazia.
  const dayFor = (again: boolean) => (again || !prev || prev.st === 'want' ? today() : prev.d);
  const [day, setDay] = useState(() => dayFor(!!rewatch));
  const questions = useMemo(() => buildQuestions(!!rw, classic), [rw, classic]);
  const [direct, setDirect] = useState(!help && !initial);
  const [step, setStep] = useState(initial ? Math.max(0, initial.length - 1) : 0);
  const [answers, setAnswers] = useState<number[]>(initial || []);
  const [picked, setPicked] = useState<number | null>(null);
  // Comparação final: filmes parecidos, do mais parecido para o menos; "Trocar filme" passa para o próximo
  const [rivals, setRivals] = useState<RatedFilm[]>([]);
  const [ri, setRi] = useState(0);
  const rival = rivals.length ? rivals[ri % rivals.length] : null;
  const [note, setNote] = useState(() => (editing && prevRated ? prevRated.s : 0));
  // No computador, passar o mouse nas estrelas já mostra a nota e acende a luz, antes do clique
  const wide = useWide();
  const [hover, setHover] = useState(0);
  const shown = hover || note;
  const [fromHelp, setFromHelp] = useState(false);
  const [dir, setDir] = useState('');
  // Data de estreia, quando o filme ainda não estreou: no lugar das estrelas aparece o aviso
  const [soon, setSoon] = useState('');
  const saving = useRef(false);
  const stars = useRef(3);
  const finalAnswers = useRef<number[]>(initial || []);
  const locked = useRef(false);
  const leaving = useRef(false);

  // Enquanto a pessoa avalia, a sincronização não mexe nos dados
  useEffect(() => { cloud.setPaused(true); return () => cloud.setPaused(false); }, []);
  useEffect(() => { nav.setProgress(soon || direct ? null : rival ? 1 : step / questions.length); }, [soon, direct, step, rival, questions.length]);
  // A luz da sala acende junto com a nota
  useEffect(() => {
    const b = document.body.style;
    b.setProperty('--glow', `rgba(242, 201, 127, ${(0.08 + shown * 0.05).toFixed(3)})`);
    return () => { b.removeProperty('--glow'); };
  }, [shown]);
  // Diretor (para o cabeçalho) e gêneros já carregando, para a comparação não demorar no fim.
  // A mesma busca confere a estreia: filme que ainda não estreou não pode ser avaliado.
  useEffect(() => {
    if (info.id) void movieDetails(info.id).then((d) => { setDir(d.director); if (notOutYet(d.release)) setSoon(d.release); }).catch(() => null);
  }, [info.id]);
  // Voltar: da comparação para a última pergunta, de uma pergunta para a anterior, da primeira para as estrelas.
  // Nas estrelas com a nota já salva (voltou de Review e detalhes), voltar é o mesmo que o X: desfaz a nota.
  useEffect(() => {
    nav.setBackHandler(() => {
      if (leaving.current) return false;
      if (undo && (direct || soon)) { cancel(); return true; }
      if (direct || soon) return false;
      if (rival) { setRivals([]); setRi(0); return true; }
      if (step > 0) { setStep(step - 1); return true; }
      if (!help) { setDirect(true); return true; }
      return false;
    });
    return () => nav.setBackHandler(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [direct, rival, step, help, soon, undo]);

  /** O X cancela tudo de uma vez. Se a nota já tinha sido salva, desfaz; a review escrita vira rascunho, para não se perder. */
  const cancel = () => {
    leaving.current = true;
    if (undo) {
      const cur = films.find(info);
      // Desistiu de um Revi: o texto era da sessão nova e não pode aparecer na review antiga
      const isNew = !undo.replaced || (!!cur && pastOf(cur).length > pastOf(undo.replaced).length);
      if (cur?.note) drafts.keep(draftKey(fkey(info), cur), cur.note, !!cur.sp, isNew ? {} : undo.replaced!);
      films.undoRated(info, undo.replaced);
      if (!undo.replaced) void cloud.dropInvites([fkey(info)]);
      cloud.syncTags();
    }
    nav.back();
  };
  /** Liga ou desliga o Revi. Rever é outra sessão: o lugar da sessão antiga não vale para ela. */
  const toggleRewatch = () => {
    setRw(rw ? null : prevRated);
    setDay(dayFor(!rw));
    setAnswers([]); setStep(0);
  };

  /** A nota calculada pelas perguntas volta para as estrelas. */
  const land = (v: number) => { setNote(v); setFromHelp(true); setRivals([]); setRi(0); setDirect(true); };

  /**
   * Grava a avaliação e vai para Review e detalhes.
   * Antes, confere a estreia de novo: a pessoa pode tocar em Continuar antes de os detalhes chegarem.
   * Sem internet a conferência falha e a nota é salva (não dá para saber a data).
   */
  const finish = async () => {
    if (!note || saving.current) return;
    saving.current = true;
    const release = info.id ? await movieDetails(info.id).then((d) => d.release).catch(() => '') : '';
    saving.current = false;
    if (notOutYet(release)) { setSoon(release); return; }
    const old = films.find(info);
    // Só corrigindo a nota: a hora da avaliação continua a mesma. Ela decide o lugar no diário e o anel dos amigos.
    const ts = (!rw && isRated(old) && old.ts) || Date.now();
    const entry: RatedFilm = { t: info.t, s: note, c: classic, ts, d: day };
    // Rever começa com a review vazia: a antiga continua na sessão antiga
    if (!rw && old?.note) { entry.note = old.note; if (old.sp) entry.sp = true; if (old.nts) entry.nts = old.nts; }
    if (info.id) { entry.id = info.id; if (info.y) entry.y = info.y; if (info.o) entry.o = info.o; if (info.img) entry.img = info.img; }
    if (rw) { entry.p = rw.s; entry.n = (rw.n || 1) + 1; entry.old = pushPast(rw); }
    else if (old) {
      if (old.n) { entry.p = old.p; entry.n = old.n; }
      if (old.old) entry.old = old.old;
    }
    if (where) entry.w = where;
    // Corrigindo a nota: continua marcado com quem você viu. Reassistir é outra sessão, então começa sem ninguém.
    if (!rw && old?.com) entry.com = old.com;
    if (where === 'cine') {
      // Corrigindo a nota de quem já tinha ingresso: mantém o ingresso. Senão, já começa com o último cinema usado.
      if (!rw && old?.w === 'cine' && old.tk) entry.tk = old.tk;
      else { const c = lastCinema(); if (c) entry.tk = { cine: c }; }
    }
    const before = films.putRated(entry);
    const replaced = undo ? undo.replaced : before; // segunda passada: o que vale é o que havia antes da primeira
    leaving.current = true;
    nav.replace({ k: 'details', info, key: fkey(entry), base: note, classic, rewatch: rw, replaced, answers: fromHelp ? finalAnswers.current : [] });
  };

  const choose = (i: number, after: () => void) => {
    if (locked.current) return;
    locked.current = true;
    setPicked(i);
    setTimeout(() => { locked.current = false; setPicked(null); after(); }, 260);
  };

  const answer = (i: number) => choose(i, () => {
    const next = [...answers]; next[step] = i;
    setAnswers(next);
    if (step + 1 < questions.length) { setStep(step + 1); return; }
    finalAnswers.current = next;
    const value = computeStars(questions, next);
    stars.current = value;
    void findRivals(value).then((list) => { if (list.length) { setRivals(list); setRi(0); } else land(value); });
  });

  /**
   * Filmes já avaliados com nota parecida (até meia estrela de diferença), do mais parecido para o menos:
   * mesmo gênero, mesma época e mesmo tipo (clássico ou não). Os gêneros vêm do TMDB; se demorar, segue sem eles.
   */
  const findRivals = async (value: number): Promise<RatedFilm[]> => {
    const year = (f: { y?: string }) => (f.y ? +f.y : 0);
    const base = (h: RatedFilm) =>
      (!!h.c === classic ? 2 : 0) +
      (year(info) && year(h) ? Math.max(0, 3 - Math.abs(year(info) - year(h)) / 5) : 0) +
      (0.5 - Math.abs(h.s - value));
    const near = films.all.filter(isRated)
      .filter((h) => fkey(h) !== fkey(info) && Math.abs(h.s - value) <= 0.5)
      .sort((a, b) => base(b) - base(a));
    if (near.length < 2 || !info.id) return near;
    locked.current = true; // enquanto busca os gêneros, ignora toques repetidos
    const genres = (id?: number | null) => (id ? movieDetails(id).then((d) => d.genres).catch(() => [] as string[]) : Promise.resolve([] as string[]));
    const top = near.slice(0, 6);
    const timeout = new Promise<null>((r) => setTimeout(() => r(null), 700));
    const got = await Promise.race([Promise.all([genres(info.id), ...top.map((h) => genres(h.id))]), timeout]);
    locked.current = false;
    if (!got) return near;
    const [mine, ...theirs] = got;
    const shared = (i: number) => theirs[i].filter((g) => mine.includes(g)).length;
    const ranked = top.map((h, i) => ({ h, sc: base(h) + shared(i) * 3 })).sort((a, b) => b.sc - a.sc).map((x) => x.h);
    return ranked.concat(near.slice(6));
  };

  const compare = (i: number) => choose(i, () => {
    if (!rival) return;
    let v = stars.current;
    if (i === 0 && v <= rival.s) v = clamp(rival.s + 0.5);
    if (i === 1) v = rival.s;
    if (i === 2 && v >= rival.s) v = clamp(rival.s - 0.5);
    land(v);
  });

  const openHelp = () => { setDirect(false); setStep(0); setAnswers([]); };

  if (soon) {
    return (
      <div key="soon" className="screen nota2 nsoon">
        <div className="nhead">
          <span className="nposter"><Poster img={info.img} title={info.t} size="w92" /></span>
          <div className="ntit"><b>{info.t}</b>{info.y && <small>{info.y}</small>}</div>
          <button type="button" className="x2" aria-label="Fechar" onClick={cancel}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <div className="nbig" role="status">
          <span className="nsoonic" aria-hidden="true">
            <svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>
          </span>
          <div className="nword">Ainda não estreou</div>
          <p className="nhint" id="soondate">Estreia em {fd(soon)}. Depois de assistir, é só voltar aqui para dar sua nota.</p>
        </div>
        <div className="grow" />
        <Button block id="soonok" onClick={cancel}>Voltar</Button>
      </div>
    );
  }

  if (direct) {
    const sub = [info.y, dir].filter(Boolean).join(', ');
    return (
      <div key="direct" className={`screen nota2${wide ? ' nwide' : ''}`} style={wide ? ({ '--lit': shown / 5 } as CSSProperties) : undefined}>
        {wide && <span className="nbeam" aria-hidden="true" />}
        {wide && <div className="nbigp"><Poster img={info.img} title={info.t} size="w500" /></div>}
        <div className="nhead">
          <span className="nposter"><Poster img={info.img} title={info.t} size="w92" /></span>
          <div className="ntit"><b>{info.t}</b>{sub && <small>{sub}</small>}</div>
          <button type="button" className="x2" aria-label="Cancelar e fechar" onClick={cancel}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <div className="nbig" aria-live="polite">
          <div className={`nnum${shown ? '' : ' none'}`} id="dnum">{shown ? fmt(shown) : '–'}</div>
          <div className="nword">{shown ? LABELS[shown] : wide ? 'Clique nas estrelas' : 'Toque nas estrelas'}</div>
        </div>
        <StarPicker value={note} onChange={(v) => { setNote(v); setFromHelp(false); }} onHover={setHover} />
        <p className="nhint">{wide ? 'Clique' : 'Toque'} na metade da estrela para meia nota</p>
        {prevRated && !editing && (
          <ChipRow label="Sobre esta sessão" kind="group" className="nchips">
            <Chip kind="toggle" on={!!rw} onClick={toggleRewatch}>
              <AgainIcon />Revi
            </Chip>
          </ChipRow>
        )}
        {rw && <p className="nhint nlast">{lastTime(rw)}</p>}
        <WhenRow value={{ d: day }} onChange={(p) => setDay(p.d)} />
        <div className="grow" />
        <Button block id="dok" disabled={!note} onClick={() => void finish()}>Continuar</Button>
        <button type="button" className="nhelp" id="helpme" onClick={openHelp}>Na dúvida? <span>Me ajuda a decidir</span></button>
      </div>
    );
  }

  if (rival) {
    const card = (f: FilmInfo, i: number, id: string, tag: string, side: 'l' | 'r') => (
      <button type="button" className={`duelc ${side}${picked === i ? ' on' : ''}`} id={id} aria-label={`${f.t} me marcou mais`} onClick={() => compare(i)}>
        <span className="duelp"><Poster img={f.img} title={f.t} size="w342" /></span>
        <span className="dueltag">{tag}</span>
      </button>
    );
    return (
      <div key="cmp" className="screen ask2">
        <div className="qlbl">Última pergunta</div>
        <h1 className="q2">Qual te marcou mais?</h1>
        <div className="duel" key={fkey(rival)}>
          {card(info, 0, 'cmpme', 'Hoje', 'l')}
          <span className="duelor" aria-hidden="true">ou</span>
          {card(rival, 2, 'cmpthem', `Sua nota ★ ${fmt(rival.s)}`, 'r')}
        </div>
        <p className="duelhint">Toque no pôster. A nota sai sozinha no final.</p>
        <div className="duelb">
          <Button variant="secondary" className={picked === 1 ? 'on' : ''} id="cmptie" onClick={() => compare(1)}>Empate</Button>
          <Button variant="secondary" className={picked === 3 ? 'on' : ''} id="cmpskip" onClick={() => compare(3)}>Não dá pra comparar</Button>
        </div>
        {rivals.length > 1 && <button type="button" className="nknow" id="cmpswap" onClick={() => setRi(ri + 1)}>Trocar filme</button>}
        <button type="button" className="nknow" onClick={() => { setRivals([]); setDirect(true); }}>Já sei minha nota</button>
      </div>
    );
  }

  const Q = questions[step];
  return (
    <div key={step} className="screen ask2">
      <div className="qlbl">Pergunta {step + 1} de {questions.length}</div>
      <h1 className="q2">{Q.q}</h1>
      {Q.s && <p className="sub">{Q.s}</p>}
      <div className="opts">
        {Q.o.map((o, i) => (
          <button type="button" key={o} className={`opt${(picked ?? answers[step]) === i ? ' on' : ''}`} onClick={() => answer(i)}>{o}</button>
        ))}
      </div>
      <button type="button" className="nknow" id="know" onClick={() => setDirect(true)}>Já sei minha nota</button>
    </div>
  );
}
