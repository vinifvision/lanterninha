// Aviso de versão nova do app de celular. Como o app instalado abre o site, o aviso chega até em APKs antigos
// (e tudo nele, texto e visual, muda só com um deploy, sem APK novo).
// Espera as outras telas fecharem (ex.: Novidades) para não aparecer por cima delas.
// Quem está num APK assinado com a chave de debug (até LAST_DEBUG_APK) não consegue instalar por cima:
// para essas pessoas o aviso vira um passo a passo (baixar, desinstalar, instalar, entrar na conta).
// Quem está num APK que abre o endereço antigo (até LAST_OLD_SITE_APK) instala por cima, mas entra na conta de novo:
// o que fica só no aparelho (login, rascunhos) é guardado por endereço. Também ganha um passo a passo.
import { useEffect, useState } from 'react';
import { cloud, useCloud } from '../lib/cloud';
import { APK_URL, LAST_DEBUG_APK, LAST_OLD_SITE_APK, LATEST_APK } from '../lib/config';
import { hasDrafts } from '../lib/draft';
import { sfx } from '../lib/sfx';
import { appBuild, appVersion, devApkBuild } from '../native';
import { useNav } from '../nav';

const SNOOZE = 'lantUpd';
const snoozed = () => { if (devApkBuild() !== null) return false; try { return Date.now() < Number(localStorage.getItem(SNOOZE) || 0); } catch { return false; } };
const snooze = (hours: number) => { try { localStorage.setItem(SNOOZE, String(Date.now() + hours * 3600000)); } catch { /* ok */ } };

export function UpdateSheet() {
  const { overlays } = useNav();
  const [due, setDue] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);
  const [state, setState] = useState<'off' | 'in' | 'out'>('off');
  /** normal: só baixar e instalar por cima. moved: mudou o endereço. reinstall: mudou a assinatura (e o endereço) */
  const [mode, setMode] = useState<'normal' | 'moved' | 'reinstall'>('normal');
  const [downloaded, setDownloaded] = useState(false);
  const { user, sync } = useCloud();
  const reinstall = mode === 'reinstall';

  useEffect(() => {
    void appBuild().then((b) => {
      if (b !== null && b < LATEST_APK.build && !snoozed()) setDue(true);
      if (b !== null && b <= LAST_OLD_SITE_APK) setMode(b <= LAST_DEBUG_APK ? 'reinstall' : 'moved');
    });
    void appVersion().then(setCurrent);
  }, []);

  // Só aparece com a tela livre, um pouco depois de a pessoa chegar
  useEffect(() => {
    if (!due || state !== 'off' || overlays.length) return;
    const t = setTimeout(() => setState('in'), 1200);
    return () => clearTimeout(t);
  }, [due, state, overlays.length]);

  // No passo a passo, garante que os filmes estão salvos na conta antes de a pessoa trocar de app
  useEffect(() => {
    if (state === 'in' && mode !== 'normal' && user) void cloud.syncNow();
  }, [state, mode, user]);

  if (state === 'off') return null;
  const close = (hours: number) => {
    snooze(hours);
    setDue(false);
    setState('out');
    setTimeout(() => setState('off'), 350);
  };

  return (
    <div className={`updwrap ${state}`} onClick={(e) => { if (e.target === e.currentTarget) close(24); }}>
      <div className="upd" role="dialog" aria-labelledby="updt">
        <div className="upd-beam" aria-hidden="true" />
        <img className="updicon" src="/icon-192.png" alt="" />
        <div className="upd-vs" aria-label={`Versão ${LATEST_APK.name}`}>
          {current && current !== LATEST_APK.name && (
            <>
              <span className="old">{current}</span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </>
          )}
          <span className="new">Versão {LATEST_APK.name}</span>
        </div>
        {mode !== 'normal' ? (
          <>
            <b id="updt">{reinstall ? 'Reinstale o Lanterninha' : 'O Lanterninha mudou de endereço'}</b>
            <p>
              {reinstall
                ? 'O app ganhou assinatura própria. Por isso, só desta vez, é preciso trocar o app.'
                : 'Agora ele mora no lanterninha.com. Por isso, só desta vez, é preciso entrar na conta de novo.'}
            </p>
            <ol className="upd-steps">
              <li className={!user || sync === 'err' ? 'warn' : sync === 'ok' ? 'ok' : ''}>
                {!user
                  ? <>Entre na sua conta ou crie uma antes de trocar. Sem isso, seus filmes não aparecem no app novo</>
                  : sync === 'ok'
                    ? <>Seus filmes estão salvos na conta <em>{user.email}</em></>
                    : sync === 'err'
                      ? <>Não consegui salvar seus filmes na conta. Confira a internet e abra o app de novo antes de trocar</>
                      : <>Salvando seus filmes na conta…</>}
              </li>
              {hasDrafts() && (
                <li className="warn">Você tem uma review ou edição sem salvar. Termine antes de trocar: ela fica só neste app</li>
              )}
              <li className={downloaded ? 'ok' : ''}>
                <a className="updgo" id="updgo" href={APK_URL} onClick={() => { sfx.tap(); setDownloaded(true); }}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
                  {downloaded ? 'Baixando… baixar de novo' : `Baixar a versão ${LATEST_APK.name}`}
                </a>
              </li>
              {reinstall && <li>Desinstale este app: segure o ícone do Lanterninha e toque em <em>Desinstalar</em></li>}
              <li>Abra o arquivo baixado (na notificação ou em Downloads) e instale{!reinstall && ' por cima, sem desinstalar'}</li>
              <li>Abra o app novo e entre na sua conta. Se não lembrar a senha, toque em <em>Esqueci minha senha</em></li>
            </ol>
          </>
        ) : (
          <>
            <b id="updt">Baixe o Lanterninha {LATEST_APK.name}</b>
            <p>{LATEST_APK.news}. Instale por cima: seus filmes continuam aqui.</p>
            <a className="updgo" id="updgo" href={APK_URL} onClick={() => { sfx.tap(); close(6); }}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
              Baixar a versão {LATEST_APK.name}
            </a>
          </>
        )}
        <button type="button" className="updno" id="updno" onClick={() => close(24)}>Agora não</button>
      </div>
    </div>
  );
}
