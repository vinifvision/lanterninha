// Endereço e chave pública do Supabase. A chave "publishable" é feita para ficar no código:
// quem protege os dados são as regras de acesso (RLS) no banco.
export const SUPABASE_URL = 'https://diyqoytezequhjzobxpi.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_2e2wmfwPRpExRQ_KMrqBfQ_V_VumbRg';

/** Rodando dentro do aplicativo (Capacitor), e não no navegador. */
export const isNativeApp = !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
/** Onde ficam as funções /api (busca de filmes, detalhes, pôster): no mesmo endereço da página.
 *  Vale também para o aplicativo, que abre o site publicado (server.url no capacitor.config.ts). */
export const API_BASE = '/';
/** Endereço do site publicado. Os links dos e-mails (ex.: senha nova) pedidos no aplicativo abrem aqui.
 *  O capacitor.config.ts, o vite.config.ts e o api/cinemas.js não conseguem importar este arquivo e
 *  repetem o endereço: o config.test.ts avisa se algum ficar diferente. */
export const SITE_URL = 'https://lanterninha.com/';
/** Endereço de antes do domínio próprio. Continua no ar, sem redirecionar, enquanto houver gente num APK
 *  que abre ele (até LAST_OLD_SITE_APK): com redirecionamento, o app abriria o navegador. */
export const OLD_SITE_URL = 'https://lanterninha.vercel.app/';
/** A página aberta é o site publicado (endereço novo ou antigo), e não o npm run dev nem uma prévia da Vercel. */
export const onPublishedSite = () => [SITE_URL, OLD_SITE_URL].includes(location.origin + '/');
export const IMG = 'https://image.tmdb.org/t/p/';

/** Versão do Lanterninha (aparece nas Configurações). Muda a cada funcionalidade nova:
 *  chega a todo mundo pela Vercel e NÃO pede APK novo. */
export const APP_VERSION = '2.7.2';

/** Versão mais nova do APK. É separada da APP_VERSION: só muda quando mexer na parte nativa
 *  (Capacitor, plugins, ícone, nome, assinatura). Quando gerar um APK novo:
 *  1) aumente o versionCode (e o versionName) no android/app/build.gradle;
 *  2) coloque o APK em public/lanterninha.apk;
 *  3) mude build e name para os mesmos, no MESMO deploy do APK.
 *  Quem estiver com um APK mais velho (build menor) vê o aviso para atualizar. */
export const LATEST_APK = {
  build: 6,
  name: '2.1.0',
  news: 'O Lanterninha agora mora no lanterninha.com',
};
/** Último APK assinado com a chave de debug (do PC). Quem está nele ou antes não consegue instalar
 *  por cima do APK novo (a assinatura mudou): o aviso mostra o passo a passo para reinstalar. */
export const LAST_DEBUG_APK = 4;
/** Último APK que abre o endereço antigo (OLD_SITE_URL). O login fica guardado por endereço, então quem sai
 *  dele instala por cima, mas precisa entrar na conta de novo: o aviso mostra o passo a passo. */
export const LAST_OLD_SITE_APK = 5;
/** "http" de propósito: um endereço diferente do app faz o celular abrir o navegador, que baixa o arquivo.
 *  (A Vercel passa sozinha para https.) */
export const APK_URL = SITE_URL.replace('https:', 'http:') + 'lanterninha.apk';
