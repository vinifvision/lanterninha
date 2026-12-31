// Lanterninha de Ouro: os votos enquanto a pessoa não toca em "Enviar meus votos". Ficam só no aparelho.
import { OURO_KEY } from './draft';
import { rowToVote, voteToRow, type OuroVote } from './ouro';

export const ouroDraft = {
  /** O rascunho é de uma pessoa e de uma edição: o de teste não se mistura com o de verdade.
   *  null = não há rascunho. [] = a pessoa mexeu e tirou todos os votos. */
  get(edition: string, user: string): OuroVote[] | null {
    try {
      const r = JSON.parse(localStorage.getItem(OURO_KEY) || 'null') as Record<string, unknown> | null;
      if (!r || r.edition !== edition || r.user !== user || !Array.isArray(r.rows)) return null;
      return r.rows.map(rowToVote).filter((v): v is OuroVote => !!v);
    } catch { return null; }
  },
  keep(edition: string, user: string, votes: OuroVote[]) {
    try { localStorage.setItem(OURO_KEY, JSON.stringify({ edition, user, rows: votes.map(voteToRow) })); } catch { /* sem espaço ou modo privado */ }
  },
  /** Votos enviados: o que vale agora está na conta. */
  clear() { try { localStorage.removeItem(OURO_KEY); } catch { /* ok */ } },
};
