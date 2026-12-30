import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { nav } from '../nav';

/** Botão de dois toques: o primeiro "arma" (e desarma sozinho depois de um tempo), o segundo confirma. */
export function useArmed(ms = 3000): [boolean, () => boolean] {
  const [armed, setArmed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  /** Devolve true quando é o segundo toque (pode executar a ação). */
  const press = () => {
    if (armed) { clearTimeout(timer.current); setArmed(false); return true; }
    setArmed(true);
    timer.current = setTimeout(() => setArmed(false), ms);
    return false;
  };
  return [armed, press];
}

/** Botões que esperam a nuvem (aceitar, recusar...): qual está ocupado e a mensagem de erro, se der. `fn` devolve '' quando deu certo. */
export function useAct() {
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const act = async (fn: (id: string) => Promise<string>, id: string) => {
    setBusy(id);
    const e = await fn(id);
    setBusy('');
    setErr(e || '');
  };
  return { busy, err, setErr, act };
}

/**
 * Sair de uma tela sobreposta sem perder o que foi escrito. Vale para o Cancelar e para o voltar do celular:
 * com mudança, o primeiro toque avisa e o segundo descarta. `inner` trata o voltar antes (ex.: fechar um seletor aberto).
 */
export function useLeave(dirty: boolean, discard?: () => void, inner?: () => boolean): [boolean, () => void] {
  const [armed, press] = useArmed();
  const leave = () => {
    if (dirty && !press()) return;
    discard?.();
    nav.close();
  };
  useEffect(() => {
    nav.setOverlayBackHandler(() => { if (!inner?.()) leave(); return true; });
    return () => nav.setOverlayBackHandler(null);
  });
  return [armed, leave];
}

/**
 * Guarda o resultado de uma conta assíncrona; ignora a resposta se o componente sumir ou a chave mudar.
 * Use para contas feitas no aparelho. Dados da internet (Supabase, TMDB) vão pela central:
 * useQuery com um nome de lib/keys.ts, para ficarem guardados e o "puxar para recarregar" atualizar.
 * Com `keep`, o valor antigo continua na tela enquanto calcula de novo.
 */
export function useAsync<T>(load: () => Promise<T>, deps: unknown[], keep = false): T | undefined {
  const [value, setValue] = useState<T>();
  useEffect(() => {
    let alive = true;
    if (!keep) setValue(undefined);
    load().then((v) => { if (alive) setValue(v); }).catch(() => { /* fica sem dado */ });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return value;
}

/** Tela de computador: 900 px ou mais, o mesmo ponto do styles/desktop.css. Muda sozinho se a janela mudar de tamanho.
 *  Use só quando o CSS não resolve (ex.: uma peça que troca de lugar). */
const wideQuery = typeof matchMedia === 'function' ? matchMedia('(min-width: 900px)') : null; // um só para o app inteiro
const onWide = (changed: () => void) => {
  wideQuery?.addEventListener?.('change', changed);
  return () => wideQuery?.removeEventListener?.('change', changed);
};
const isWide = () => !!wideQuery?.matches;
export function useWide(): boolean {
  return useSyncExternalStore(onWide, isWide);
}
