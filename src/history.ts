// Voltar do navegador (só no site). O app não troca de endereço: ele usa marcações no histórico.
// Cada passo para dentro do app (abrir tela, overlay, outra aba) ganha UMA marcação (pushState), criada no toque.
// O voltar do navegador gasta uma marcação, o navegador avisa (popstate) e o app faz o próprio voltar (nav.back).
// Quando o app volta pelo botão dele, tiramos as marcações que sobraram (history.go). Sem marcação, o voltar sai do site.
//
// Por que nunca recolocar marcação dentro do popstate: o Chrome ignora marcações criadas sem um toque da pessoa
// (proteção contra sites que prendem você no voltar). Por isso só criamos marcação quando algo muda por um toque.
import { isNativeApp } from './lib/config';
import { HOME_TAB, nav, type NavState } from './nav';

type Hist = Pick<History, 'state' | 'pushState' | 'go'>;

/** Número da marcação em que o navegador está (0 = a página do site, sem marcação nossa). */
const posOf = (s: unknown) => {
  const n = s && typeof s === 'object' ? (s as { lanterninha?: unknown }).lanterninha : undefined;
  return typeof n === 'number' ? n : 0;
};

/** Quantos "voltar" cabem no app agora: telas da pilha, overlays (também os guardados) e o caminho até a casa. */
export function backSteps(s: NavState = nav.state): number {
  const root = s.from ? (s.from === HOME_TAB ? 1 : 2) : s.tab !== HOME_TAB ? 1 : 0;
  return s.stack.length + s.overlays.length + s.parked.reduce((n, g) => n + g.list.length, 0) + root;
}

/** Liga as marcações. No app de celular quem cuida é o botão físico (native.ts). Devolve uma função que desliga (para os testes). */
export function setupHistory(enabled = !isNativeApp, h: Hist = window.history): () => void {
  if (!enabled) return () => {};
  let at = posOf(h.state);
  /** Pedimos um history.go e esperamos o aviso dele. */
  let pending = false;
  /** Estamos tratando um voltar do navegador: não cria marcação (não houve toque). */
  let popping = false;

  const sync = () => {
    if (pending || popping) return;
    const want = backSteps();
    // Uma marcação por vez: o Chrome também ignora a segunda criada no mesmo toque
    if (want > at) h.pushState({ lanterninha: ++at }, '');
    else if (want < at) { pending = true; const n = want - at; at = want; h.go(n); }
  };

  const onPop = () => {
    const now = posOf(h.state);
    if (pending) { pending = false; at = now; sync(); return; }
    // Quantas vezes a pessoa voltou (segurar o botão voltar pode pular várias de uma vez)
    const presses = at - now;
    at = now;
    popping = true;
    try { for (let i = 0; i < presses; i++) if (!nav.back()) break; } finally { popping = false; }
    // Sobrou marcação (ex.: avançar do navegador)? Tira. Faltou (ex.: o voltar só fechou um aviso)? O próximo toque repõe.
    if (backSteps() < at) sync();
  };

  window.addEventListener('popstate', onPop);
  const off = nav.subscribe(sync);
  sync(); // recarregou com marcações antigas: tira as que sobram
  return () => { window.removeEventListener('popstate', onPop); off(); };
}
