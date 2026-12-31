// Enviar, salvar e copiar uma imagem feita no app. Um lugar só para o Compartilhar do filme e para os favoritos do Lanterninha de Ouro.
// No app de celular: abre a tela de compartilhar do Android (WhatsApp, Status, Instagram…) e salva na galeria.
// No site: usa o compartilhar do navegador e o download.
import { useState } from 'react';
import { isNativeApp } from '../lib/config';
import { canNativeSave, canNativeShare, isCancel, saveNative, shareNative } from '../lib/nativeShare';

const OLD_APP = 'Atualize o app para a versão 1.2 para enviar e salvar a imagem.';

/** A área de transferência só aceita PNG. */
async function toPng(blob: Blob): Promise<Blob> {
  const img = await createImageBitmap(blob);
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  cv.getContext('2d')?.drawImage(img, 0, 0);
  return new Promise((ok, bad) => cv.toBlob((b) => (b ? ok(b) : bad(new Error('vazio'))), 'image/png'));
}

/** `current`: a imagem de agora (null enquanto não fica pronta). `onDone`: foi enviada ou salva. */
export function useSendImage(name: string, current: () => Blob | null, onDone?: () => void, firstMsg = '') {
  const [msg, setMsg] = useState(firstMsg);
  const [busy, setBusy] = useState(false);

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
    if (!isNativeApp) { download(blob); onDone?.(); setMsg('Imagem baixada.'); return; }
    if (!canNativeSave()) { setMsg(OLD_APP); return; }
    setBusy(true); setMsg('Salvando…');
    try {
      await saveNative(blob, name);
      onDone?.();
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
      try { await shareNative(blob, name); onDone?.(); setMsg(''); }
      catch (e) { if (!isCancel(e)) setMsg('Não consegui abrir o compartilhar. Tente de novo.'); }
      finally { setBusy(false); }
      return;
    }
    // Site: compartilhar do navegador; se não existir, baixa a imagem
    try {
      const f = new File([blob], name, { type: blob.type || 'image/jpeg' });
      if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); onDone?.(); return; }
    } catch (e) { if ((e as Error)?.name === 'AbortError') return; }
    download(blob); onDone?.();
    setMsg('Este navegador não abre o compartilhar. A imagem foi baixada.');
  };

  /** Para colar numa conversa, no computador. */
  const copy = async () => {
    const blob = current();
    if (!blob || busy) return;
    try {
      // A conversão vai dentro do ClipboardItem: esperar antes faria o navegador esquecer o clique e recusar
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': toPng(blob) })]);
      onDone?.();
      setMsg('Imagem copiada. É só colar.');
    } catch { setMsg('Este navegador não deixa copiar. Use Baixar imagem.'); }
  };

  return { msg, setMsg, busy, save, send, copy };
}
