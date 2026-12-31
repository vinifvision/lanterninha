// As telas da votação do Lanterninha de Ouro. Tudo na frente da cortina fechada: palco e estatueta são a surpresa do resultado.
// Portado de lanterninha-ouro/desenho/Main.dc.html. As medidas moram no votar.css.
import { useEffect, useRef } from 'react';
import { useWide } from '../components/hooks';
import { Poster } from '../components/Poster';
import { fmt } from '../lib/format';
import { OURO_CATS, OURO_INFO, OURO_MIN_SEEN, OURO_POINTS } from '../lib/ouro';
import type { OuroOption } from '../lib/ouro-filmes';
import { nav } from '../nav';
import { BackIcon, Faces, FindIcon, GoIcon, SoundButtons } from './pecas';
import { Podium } from './podio';
import { sealing, type Votacao } from './useCenas';
import { END, FAVS, LIST, type Choice } from './useVotar';

/** A cortina, a sombra e a luz: procura enquanto ninguém foi escolhido e para em cima do escolhido. */
export function Curtain({ v }: { v: Votacao }) {
  // Com o envelope ainda descendo, a luz espera para voltar a procurar
  const light = !v.voting ? (v.step === FAVS || (v.step === LIST && sealing(v.scene) < 0) ? 'off' : 'wide') : !v.vote ? (v.scene ? 'off' : 'seek') : v.cat === 'decepcao' ? 'dim' : 'on';
  return (
    <div className="vtcurtain" data-light={light} data-scene={v.scene ?? undefined} data-front={v.step === 0 || v.step === END || sealing(v.scene) > 0 || undefined} data-end={v.step === END || undefined} data-favs={v.step === FAVS || undefined} aria-hidden="true">
      <i className="vtslit" />
      <i className="vtc l" /><i className="vtc r" />
      <i className="vtgap" /><i className="vtshade" /><i className="vtshade2" />
      <i className="vtseek" /><i className="vtlight" /><i className="vtglare" />
      <i className="vttop" />
    </div>
  );
}

const Back = ({ v }: { v: Votacao }) => <button className="vtback" aria-label="Voltar" onClick={v.back}><BackIcon /></button>;

export function Intro({ v }: { v: Votacao }) {
  const leave = (to: () => void) => { nav.close(); to(); };
  return (
    <>
      <div className="vtbar"><Back v={v} /></div>
      <div className="vtintro" data-out={v.scene === 'i1' || undefined}>
        <b>Lanterninha de Ouro 2026</b>
        <h1>Qual foi o melhor filme de&nbsp;2026?</h1>
        {!v.loggedIn ? (
          <>
            <p>Vote até 15 de janeiro.</p><span />
            <button className="vtgo" onClick={() => leave(() => nav.open({ k: 'signup' }))}>Criar conta para votar</button>
            <button className="vtalt" onClick={() => leave(() => nav.tab('prof'))}>Já tenho conta</button>
          </>
        ) : v.toGo > 0 ? (
          <>
            <p className="tall">Para votar, marque pelo menos {OURO_MIN_SEEN} filmes que você já viu. {v.toGo === 1 ? 'Falta 1.' : `Faltam ${v.toGo}.`}</p><span />
            <button className="vtgo" onClick={() => leave(() => nav.tab('search'))}>Procurar filmes</button>
          </>
        ) : (
          <><p>Vote no que você viu, até 15 de janeiro.</p><span /><button className="vtgo" onClick={v.next}>Votar</button></>
        )}
      </div>
    </>
  );
}

/** Antes da primeira categoria: o que a pessoa vai fazer e quanto vale cada lugar. */
export function Rules({ v }: { v: Votacao }) {
  return (
    <div className="vtrules" data-out={v.scene === 'i1' || undefined}>
      <div className="vtbar"><Back v={v} /></div>
      <h1>Como funciona</h1>
      <p>Em cada categoria, monte o seu top 3 com o que você viu. Se quiser, escolha só o 1º.</p>
      <ul>{[2, 1, 3].map((n) => <li key={n} className={`p${n}`}><b>{n}º</b><span><strong>{OURO_POINTS[n - 1]}</strong>{OURO_POINTS[n - 1] === 1 ? 'ponto' : 'pontos'}</span></li>)}</ul>
      <dl>
        <dt>Quem ganha?</dt><dd>Quem somar mais pontos, levando em conta quantos votantes viram o filme. Assim, filme pouco visto também tem chance.</dd>
        <dt>E a Maior decepção?</dt><dd>Não vale pontos nem entra no resultado. Só aparece na sua imagem, se você quiser.</dd>
      </dl>
      <footer><button className="vtgo" onClick={v.next}>Entendi, vamos lá</button></footer>
    </div>
  );
}

const label = (o: OuroOption, seen: boolean) => (o.person ? `${o.person.name}, ${o.film.t}` : o.film.t + (o.s ? `, sua nota ${fmt(o.s)}` : '')) + (seen ? '' : ', você ainda não marcou como visto');
export function Voting({ v }: { v: Votacao }) {
  const { name, hint } = OURO_INFO[v.cat];
  const wide = useWide(); // no computador as fotos são maiores: pede arquivos maiores
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => { grid.current?.scrollTo?.({ top: 0 }); }, [v.cat]);
  const empty = !v.loading && !v.choices.length;
  const invite = empty
    ? { nac: 'Você ainda não marcou um filme brasileiro de 2026', terror: 'Você ainda não marcou um terror de 2026', animacao: 'Você ainda não marcou uma animação de 2026', roubado: 'A lista não carregou' }[v.cat as string] ?? 'Você ainda não marcou um filme de 2026'
    : v.person ? <><span className="cel">Escolha alguém aqui embaixo</span><span className="pc">Escolha alguém aqui ao lado</span></>
      : <><span className="cel">Escolha um filme aqui embaixo</span><span className="pc">Escolha um filme aqui ao lado</span></>;
  const last = v.step === OURO_CATS.length;
  // Dois grupos com nome: o que a pessoa viu e o resto da lista. "Vi outro" fica no fim do primeiro, sem precisar rolar tudo
  const mine = v.choices.filter((c) => !c.option.listed), rest = v.choices.filter((c) => c.option.listed);
  const card = (c: Choice) => {
    const { key, option: o, on, seen } = c;
    const badge = c.place > 0 && v.max > 1 && <i className="vtbadge">{c.place}º</i>;
    return (
      <button key={key} aria-label={label(o, seen) + (c.place && v.max > 1 ? `, seu ${c.place}º` : '')} aria-pressed={on} onClick={(e) => v.pick(c, e.currentTarget.querySelector('.vtf, .f') ?? e.currentTarget)}>
        {o.person ? (
          <>
            <span className="vtp"><span className="f"><Faces who={o.person} /></span><span className="m"><Poster img={o.film.img} title={o.film.t} size={wide ? 'w185' : 'w92'} /></span>{badge}</span>
            <b>{o.person.name}</b><small>{o.film.t}</small>
          </>
        ) : (
          <>
            <span className="vtw"><span className="vtf"><Poster img={o.film.img} title={o.film.t} size={wide ? 'w342' : 'w185'} /></span>{badge}</span>
            <small>{o.film.t}</small>{o.s ? <b><i>★</i> {fmt(o.s)}</b> : null}
          </>
        )}
      </button>
    );
  };
  // "Roubado do cinema" só tem os filmes da lista: não há como conferir a janela de cinema de outro
  const other = v.cat !== 'roubado' && !v.loading && (
    <button className="vtother" onClick={v.search.start} aria-label={v.person ? 'Procurar outra pessoa' : 'Procurar outro filme que você viu'}>
      {v.person ? <><span><FindIcon /></span>Outra pessoa</> : <span><FindIcon />Vi outro</span>}
    </button>
  );
  // Uma frase só, que muda conforme o momento
  const guide = v.max === 1 ? ''
    : !v.picks.length ? 'Escolha até 3, em ordem. O 1º vale mais.'
      : v.picks.length === 1 ? 'Quer um 2º e um 3º? É opcional.' : `${wide ? 'Clique' : 'Toque'} no ${v.picks.length > 2 ? '2º ou no 3º' : '2º'} para ele virar o 1º.`;
  return (
    <div className="vtvote">
      <div className="vtbar">
        <Back v={v} />
        <div className="vtsteps" role="img" aria-label={`Categoria ${v.step} de ${OURO_CATS.length}`}>
          {OURO_CATS.map((c, i) => <i key={c} className={i < v.step ? 'on' : ''} />)}
        </div>
        <span className="vtcount" aria-hidden="true">{v.step} de {OURO_CATS.length}</span>
        <SoundButtons />
      </div>
      <div className="vtmain" data-scene={v.scene ?? undefined} data-out={v.out || undefined}>
        <header><h1 className={name.length > 22 ? 'long' : ''}>{name}</h1><p>{hint}</p></header>
        <div className="vtstage" aria-live="polite">
          <Podium v={v} invite={invite} />
        </div>
        <div className={`vtgrid${v.person ? ' people' : ''}${v.picks.length >= v.max ? ' chosen' : ''}`} ref={grid} role="group" aria-label={v.person ? 'Pessoas' : 'Filmes'}>
          {v.loading && !v.choices.length && Array.from({ length: v.person ? 6 : 8 }, (_, i) => <span key={i} className="vtwait" aria-hidden="true" />)}
          {mine.length > 0 && <h2>{v.person ? 'Dos filmes que você viu' : 'Você viu'}</h2>}
          {mine.map(card)}
          {other}
          {rest.length > 0 && <h2>{mine.length > 0 ? 'Outros de 2026' : 'Filmes de 2026'}</h2>}
          {rest.map(card)}
          {v.noList && <p className="vtmiss">Não consegui carregar a lista de filmes de 2026. <button onClick={v.reload}>Tentar de novo</button></p>}
          {v.missing > 0 && <p className="vtmiss">Não consegui conferir {v.missing === 1 ? '1 filme' : `${v.missing} filmes`}. <button onClick={v.reload}>Tentar de novo</button></p>}
        </div>
        <footer>
          {guide && (
            <div className="vtguide">
              <p role="status">{guide}</p>
              {/* a chave muda a cada tentativa: o aviso treme de novo */}
              {v.full > 0 && <p className="vtfull" key={v.full} role="alert"><b>Você já escolheu 3</b>Para trocar, toque em um deles na lista e ele sai.</p>}
            </div>
          )}
          <button className={`vtgo${v.vote || v.editing ? '' : ' skip'}`} onClick={v.next}>{v.editing ? 'Pronto' : !v.vote ? 'Pular esta categoria' : last ? 'Conferir meus votos' : 'Próxima'}</button>
        </footer>
      </div>
    </div>
  );
}

export function SearchView({ v }: { v: Votacao }) {
  const s = v.search;
  const hint = v.person ? 'Nome da pessoa ou do filme' : 'Nome do filme';
  return (
    <div className="vtsearch" role="dialog" aria-label={hint} onClick={(e) => { if (e.target === e.currentTarget) s.close(); }}>
      <div className="vtsbox">
        <div className="vtshead">
          <button className="vtback" aria-label="Fechar a busca" onClick={s.close}><BackIcon /></button>
          <label><FindIcon /><input autoFocus value={s.text} onChange={(e) => s.type(e.target.value)} aria-label={hint} placeholder={hint} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search" /></label>
        </div>
        <p role="status">
          {s.failed ? 'Não consegui buscar agora. Confira a internet e tente de novo.'
            : s.none ? `Não achei ${v.cat === 'terror' ? 'nenhum terror' : v.cat === 'animacao' ? 'nenhuma animação' : v.cat === 'nac' ? 'nenhum filme brasileiro' : 'nenhum lançamento'} de 2026 com esse nome.`
              : s.busy ? 'Procurando…'
                : s.idle && s.results.length ? 'O resto do elenco dos filmes que você viu. Ou procure pelo nome.'
                  : s.results.length ? '' : 'Valem os filmes que estrearam no Brasil em 2026.'}
        </p>
        <div className="vtfound">
          {!s.busy && s.results.map((o) => (
            <button key={`${o.person?.id}|${o.film.id}`} onClick={() => s.pick({ option: o, on: v.chosen(o), seen: v.isSeen(o) })}>
              {o.person ? <span className="vtthumb who"><Faces who={o.person} /></span>
                : <span className="vtthumb"><Poster img={o.film.img} title={o.film.t} size="w92" /></span>}
              <span><b>{o.person?.name ?? o.film.t}</b><small>{o.person ? o.film.t : o.film.y}</small></span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Escolheu um filme que não está nos vistos: pergunta antes de votar. */
export function AskSeen({ v }: { v: Votacao }) {
  const a = v.ask!;
  return (
    <div className="vtask" onClick={(e) => { if (e.target === e.currentTarget) a.no(); }}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="vtaskt" aria-describedby="vtaskp">
        <span className="vtthumb"><Poster img={a.film.img} title={a.film.t} /></span>
        <h2 id="vtaskt">Você já viu esse filme?</h2>
        <p id="vtaskp"><b>{a.film.t}</b> ainda não está nos seus vistos. Só dá para votar no que você viu.</p>
        <button className="vtgo" autoFocus onClick={a.yes}>Já vi</button>
        <button className="vtalt" onClick={a.no}>Ainda não</button>
      </div>
    </div>
  );
}

export function List({ v }: { v: Votacao }) {
  // Enviando, o texto fica como estava: ele não pode mudar enquanto a lista sai da tela
  const text = useRef(v);
  if (!v.sending) text.current = v;
  const { changed, sent } = text.current;
  return (
    <div className="vtlist" data-out={v.scene === 'f0' || undefined}>
      <div className="vtbar"><Back v={v} /><SoundButtons /></div>
      <h1>Seus votos</h1>
      <p>{changed ? 'Você ainda não enviou as mudanças. Até lá, valem os votos de antes.' : <>{sent && 'Já enviados. '}<span className="cel">Toque</span><span className="pc">Clique</span> em um para mudar.</>}</p>
      <div className="vtrows">
        {OURO_CATS.map((c, i) => {
          const [x, ...more] = v.votes.filter((y) => y.cat === c);
          return (
            <button key={c} style={{ animationDelay: `${i * 0.035}s` }} onClick={() => v.open(i)}>
              <span className="vtthumb">{x && <Poster img={x.film.img} title={x.film.t} size="w92" />}</span>
              <span><small>{OURO_INFO[c].name}{c === 'decepcao' ? ', não vale pontos' : ''}</small><b className={x ? '' : 'no'}>{x ? x.person?.name ?? x.film.t : 'Sem voto'}</b>{more.length > 0 && <em>{more.map((m, n) => `${n + 2}º ${m.person?.name ?? m.film.t}`).join(', ')}</em>}</span>
              <GoIcon />
            </button>
          );
        })}
      </div>
      <footer>
        {v.error && <p role="alert">{v.error}</p>}
        {/* Tudo enviado e nada para salvar: o botão grande leva para a imagem */}
        {v.sent && !v.changed && !v.sending ? <button className="vtgo" onClick={v.showFavs}>Ver meus favoritos</button> : (
          <button className="vtgo" disabled={!v.canSave} onClick={() => void v.send()}>
            {!v.canSend ? 'Escolha pelo menos um' : v.sending ? 'Enviando…' : v.sent ? 'Salvar mudanças' : 'Enviar meus votos'}
          </button>
        )}
        {v.sent && !v.sending && (v.changed
          ? <button className="vtalt" onClick={v.discard}>Descartar mudanças</button>
          : <button className="vtalt" onClick={v.restart}>Votar tudo de novo</button>)}
      </footer>
    </div>
  );
}

export function End({ v }: { v: Votacao }) {
  return (
    <div className="vtend">
      <h1>Pronto, <br />você votou!</h1>
      <p>A cortina abre no dia 16, às 19h.<br />Dá para mudar seus votos até o dia 15.</p>
      <span />
      <button className="vtgo" onClick={v.showFavs}>Ver meus favoritos</button>
      <button className="vtalt" onClick={v.review}>Mudar meus votos</button>
      <button className="vtalt last" onClick={() => { nav.close(); nav.tab('home'); }}>Voltar ao início</button>
    </div>
  );
}
