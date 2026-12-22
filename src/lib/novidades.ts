// Tela "Novidades": aparece uma única vez para quem já tinha conta quando sai uma versão nova
// (no app e no site). Quem cria conta nova não vê: vê as boas-vindas e a primeira nota guiada.
//
// Na próxima versão, mude só o NOVIDADES abaixo: um id novo e a lista de itens.
// O id fica guardado na conta (e no aparelho), então cada pessoa vê cada versão uma vez só.
// Para não mostrar nada numa versão, deixe "itens" vazio.
import { cloud } from "./cloud";
import { isNativeApp, SITE_URL } from "./config";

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
  id: "2.5.0", // só um nome para saber quem já viu; não aparece na tela
  titulo: "Novidades da 2.5",
  subtitulo: "Avaliar e lembrar ficou mais fácil",
  botao: "Bora",
  itens: [
    {
      icone: "diario",
      titulo: "Cada vez conta",
      texto: "Reviu um filme? A nota e a review da outra vez continuam guardadas.",
    },
    {
      icone: "sino",
      titulo: "Avisos no sininho",
      texto: "Curtidas, convites e pedidos de amizade num lugar só, no Início.",
    },
    {
      icone: "estrela",
      titulo: "Mude a nota num toque",
      texto: "Na página do filme, toque nas suas estrelas. A data e a review continuam.",
    },
    {
      icone: "javi",
      titulo: "Já vi, com ✓",
      texto: "Marcou que viu? Dá para dar a nota ali mesmo, sem procurar o filme de novo.",
    },
  ],
};

const KEY = "lantNovidades";
/** No app ou no site publicado. No computador (npm run dev) e no preview da Vercel, não. */
const published = () => isNativeApp || location.origin + "/" === SITE_URL;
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
