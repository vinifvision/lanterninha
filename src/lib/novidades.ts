// Tela "Novidades": aparece uma única vez para quem já tinha conta quando sai uma versão nova
// (no app e no site). Quem cria conta nova não vê: vê as boas-vindas e a primeira nota guiada.
//
// Na próxima versão, mude só o NOVIDADES abaixo: um id novo e a lista de itens.
// O id fica guardado na conta (e no aparelho), então cada pessoa vê cada versão uma vez só.
// Para não mostrar nada numa versão, deixe "itens" vazio.
import { cloud } from "./cloud";
import { isNativeApp, onPublishedSite } from "./config";

/** Desenhos disponíveis para os itens (ficam em src/overlays/Novidades.tsx). */
export type NovIcone =
  | "visual"
  | "baralho"
  | "porque"
  | "diario"
  | "meia"
  | "tempo"
  | "semfim"
  | "estrela"
  | "curtir"
  | "spoiler"
  | "pessoas"
  | "javi"
  | "sino"
  | "dado"
  | "grafico"
  | "sofa";

export interface Novidade {
  icone: NovIcone;
  titulo: string;
  texto: string;
}

export const NOVIDADES: {
  id: string;
  titulo: string;
  subtitulo?: string;
  botao: string;
  itens: Novidade[];
} = {
  id: "2.6.0", // só um nome para saber quem já viu; não aparece na tela
  titulo: "Agora na tela grande",
  subtitulo: "O Lanterninha no computador, de cara nova",
  botao: "Bora",
  itens: [
    {
      icone: "visual",
      titulo: "Feito para o computador",
      texto: "Entre em lanterninha.com pelo navegador: todas as telas ganharam espaço.",
    },
    {
      icone: "estrela",
      titulo: "Tudo no pôster",
      texto: "Passe o mouse num filme para avaliar, guardar no Quero ver ou marcar que já viu.",
    },
    {
      icone: "baralho",
      titulo: "Quero ver lado a lado",
      texto: "O próximo filme na frente e a sua fila inteira ao lado.",
    },
    {
      icone: "tempo",
      titulo: "O destaque passa sozinho",
      texto: "No celular também: os filmes que seus amigos amaram vão se revezando no Início.",
    },
  ],
};

const KEY = "lantNovidades";
/** No app ou no site publicado. No computador (npm run dev) e no preview da Vercel, não. */
const published = () => isNativeApp || onPublishedSite();
const local = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

export const novidades = {
  /** Tem novidade que esta conta ainda não viu */
  due(): boolean {
    if (!NOVIDADES.itens.length) return false;
    if (local() === NOVIDADES.id) return false;
    return cloud.accountData().novidades !== NOVIDADES.id;
  },
  /** Marca como vista no aparelho e na conta (vale para o app e para o site).
   *  Testando fora do site publicado, marca só no aparelho: a conta ainda vê a tela no lançamento. */
  seen() {
    try {
      localStorage.setItem(KEY, NOVIDADES.id);
    } catch {
      /* modo privado */
    }
    if (published()) cloud.saveAccountData({ novidades: NOVIDADES.id });
  },
  /** Conta nova: já nasce com a versão atual vista */
  forNewAccount(): Record<string, string> {
    try {
      localStorage.setItem(KEY, NOVIDADES.id);
    } catch {
      /* ok */
    }
    return { novidades: NOVIDADES.id };
  },
};
