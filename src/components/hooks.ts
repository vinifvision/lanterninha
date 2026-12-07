import { useEffect, useRef, useState } from 'react';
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
