// Compartilhar: prévia da imagem em três estilos (Pôster, Ingresso, Só a review).
// O Pôster nunca leva a review. Nos outros dois, o texto é a sua review do filme (a da última sessão).
// Sem review, "Escrever review" abre o mesmo editor do app; com review, tocar no texto da prévia também abre.
// Ao voltar, a prévia se refaz sozinha. Os botões ficam por cima da prévia, nunca na imagem.
// Mexeu na review aqui e saiu sem compartilhar nem salvar a imagem: pergunta se guarda ou descarta.
// No app de celular: "Compartilhar imagem" abre a tela de compartilhar do Android (WhatsApp, Status, Instagram…) e "Salvar na galeria" grava na galeria.
// No site: usa o compartilhar do navegador e o download.
import { useEffect, useRef, useState } from 'react';
import { ReviewIcon } from '../components/icons';
import { KeepReview } from '../components/KeepReview';
import { MyReview } from '../components/MyReview';
import { Overlay, OverlayHeader } from '../components/Overlay';
import { Button } from '../components/ui/Button';
import { Chip, ChipRow } from '../components/ui/Chip';
import { films, fkey, isRated, useFilms } from '../lib/films';
import { isNativeApp } from '../lib/config';
import { canNativeSave, canNativeShare, isCancel, saveNative, shareNative } from '../lib/nativeShare';
import { cardFileName, makeCard, slotStyle, type CardStyle } from '../lib/share';
import { nav } from '../nav';

const OLD_APP = 'Atualize o app para a versão 1.2 para enviar e salvar a imagem.';
const STYLES: [CardStyle, string][] = [['poster', 'Pôster'], ['ticket', 'Ingresso'], ['review', 'Só a review']];

export function ShareSheet({ filmKey }: { filmKey: string }) {
  const found = useFilms().find((h) => fkey(h) === filmKey);
  const film = isRated(found) ? found : null;
  const [picked, setPicked] = useState<CardStyle>('poster');
  const [url, setUrl] = useState('');
  const [msg, setMsg] = useState('Gerando…');
  const [busy, setBusy] = useState(false);
  const hasNote = !!film?.note?.trim();
  // A review sumiu (ex.: apagada em outro aparelho): "Só a review" volta para o Pôster
  const style = picked === 'review' && !hasNote ? 'poster' : picked;
  // As imagens ficam guardadas: voltar para um estilo já visto é na hora.
  // A chave leva tudo o que aparece na imagem: mudou a review (ou a nota), ela é feita de novo.
  const key = film ? JSON.stringify([style, film.t, film.y, film.img, film.s, film.d, film.w, film.tk?.cine, style !== 'poster' && film.note]) : '';
  const made = useRef(new Map<string, { blob: Blob; url: string }>());
  const urls = useRef<string[]>([]);

  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  useEffect(() => {
    if (!film) return;
    let alive = true;
    const have = made.current.get(key);
    if (have) { setUrl(have.url); setMsg(''); return; }
    setMsg('Gerando…');
    makeCard(film, style)
      .then((blob) => {
        if (!blob) throw new Error('vazio');
        const u = URL.createObjectURL(blob);
        urls.current.push(u);
        made.current.set(key, { blob, url: u });
        if (alive) { setUrl(u); setMsg(''); }
      })
      .catch(() => { if (alive) setMsg('Não consegui gerar a imagem.'); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // A review de quando a tela abriu (ou da última vez que a imagem foi compartilhada): é para ela que o Descartar volta
  const kept = useRef({ note: film?.note, sp: film?.sp, nts: film?.nts });
  const [asking, setAsking] = useState(false);
  const settle = () => { kept.current = { note: film?.note, sp: film?.sp, nts: film?.nts }; };
  const leave = () => {
    if (film && (film.note !== kept.current.note || film.sp !== kept.current.sp)) setAsking(true);
    else nav.close();
  };
  // O voltar do celular faz o mesmo que o Fechar. Com o editor aberto por cima, quem cuida do voltar é ele.
  useEffect(() => {
    const { overlays } = nav.state;
    if (overlays[overlays.length - 1]?.k !== 'share') return;
    nav.setOverlayBackHandler(() => { if (asking) setAsking(false); else leave(); return true; });
    return () => nav.setOverlayBackHandler(null);
  });

  if (!film) return null;
  const discard = () => {
    film.note = kept.current.note;
    film.sp = kept.current.sp;
    film.nts = kept.current.nts;
    films.save();
    nav.close();
  };
  const name = cardFileName(film.t);
  const current = () => made.current.get(key)?.blob || null;

  const download = (blob: Blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };

  const save = async () => {
    const blob = current();
    if (!blob || busy) return;
    if (!isNativeApp) { download(blob); settle(); setMsg('Imagem baixada.'); return; }
    if (!canNativeSave()) { setMsg(OLD_APP); return; }
    setBusy(true); setMsg('Salvando…');
    try {
      await saveNative(blob, name);
      settle();
      setMsg('Salva na galeria, no álbum Lanterninha.');
    } catch {
      setMsg('Não consegui salvar na galeria. Tente de novo.');
    } finally { setBusy(false); }
  };

  const send = async () => {
    const blob = current();
    if (!blob || busy) return;
    if (isNativeApp) {
      if (!canNativeShare()) { setMsg(OLD_APP); return; }
      setBusy(true);
      try { await shareNative(blob, name); settle(); setMsg(''); }
      catch (e) { if (!isCancel(e)) setMsg('Não consegui abrir o compartilhar. Tente de novo.'); }
      finally { setBusy(false); }
      return;
    }
    // Site: compartilhar do navegador; se não existir, baixa a imagem
    try {
      const f = new File([blob], name, { type: blob.type || 'image/jpeg' });
      if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); settle(); return; }
    } catch (e) { if ((e as Error)?.name === 'AbortError') return; }
    download(blob); settle();
    setMsg('Este navegador não abre o compartilhar. A imagem foi baixada.');
  };

  const ready = !!url && msg !== 'Gerando…';
  return (
    <Overlay className="shrov">
      <OverlayHeader left={<button onClick={leave}>Fechar</button>} title="Compartilhar" />

      <ChipRow label="Estilo da imagem" kind="radiogroup" className="shrst">
        {STYLES.map(([k, label]) => (
          <Chip key={k} kind="radio" on={style === k} disabled={k === 'review' && !hasNote} onClick={() => setPicked(k)}>{label}</Chip>
        ))}
      </ChipRow>

      <div className={`shrpv${ready ? '' : ' wait'}`}>
        {url && <img src={url} alt={`Prévia da imagem de ${film.t}`} />}
        {url && style !== 'poster' && (
          <button type="button" key={style} className={`shrslot${hasNote ? '' : ' empty'}`} id="shrw" style={slotStyle(style)}
            aria-label={hasNote ? 'Editar sua review' : undefined} onClick={() => nav.open({ k: 'editor', key: filmKey })}>
            {!hasNote && <><ReviewIcon /><b>Escrever review</b></>}
          </button>
        )}
      </div>
      {style !== 'poster' && hasNote && film.sp && <p className="shrsp" role="note"><b>Sua review tem spoiler</b>Ela aparece na imagem, sem borrão</p>}
      {style === 'poster'
        ? !hasNote && <div className="shrrev"><MyReview film={film} filmKey={filmKey} /></div>
        : <p className="shrhint">{hasNote ? 'Toque no texto para editar' : 'O texto é a sua review do filme. Escreveu aqui, ela aparece no app também.'}</p>}

      <div className="shrgo">
        <small role="status">{msg}</small>
        <Button block disabled={!ready || busy} onClick={() => void send()}>Compartilhar imagem</Button>
        <Button block variant="secondary" disabled={!ready || busy} onClick={() => void save()}>{isNativeApp ? 'Salvar na galeria' : 'Baixar imagem'}</Button>
      </div>
      {asking && <KeepReview title={film.t} edited={!!kept.current.note} onKeep={() => nav.close()} onDiscard={discard} onClose={() => setAsking(false)} />}
    </Overlay>
  );
}
