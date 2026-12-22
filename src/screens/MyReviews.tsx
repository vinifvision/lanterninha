// Reviews: tudo o que você escreveu, do mais recente para o mais antigo. Filme revisto aparece uma vez para cada review.
// Tocar abre a review; pôster e nome abrem o filme (o mesmo cartão das reviews dos amigos).
// Abre pelo perfil (todas) ou pelas estatísticas do ano (só as daquele ano).
import { ReviewCard } from "../components/ReviewCard";
import { entriesOf, fkey, isRated, useFilms } from "../lib/films";
import type { Entry, Film } from "../lib/types";
import { nav } from "../nav";
import { byDiary } from "./Diary";

/** Filmes vistos (ou sessões, com entriesOf) que têm review escrita. */
export const withReview = <T extends Film>(films: T[]) => films.filter((h) => h.st !== "want" && (h.note || "").trim());

/** Abre a sua review. De uma sessão antiga, ela já vem aberta em "Da outra vez". Sem nota não há review: abre o filme. */
const openMine = (h: Entry) =>
  isRated(h.film || h) ? nav.open({ k: "reviews", info: h, no: h.past ? h.no : undefined }) : nav.openFilm(h);

export function MyReviews({ year }: { year?: string }) {
  const list = withReview(entriesOf(useFilms())).filter((h) => !year || (h.d || "").startsWith(year)).sort(byDiary);
  return (
    <div className="screen v2diary">
      <h1 className="v2dh">Reviews{year && <> de <em>{year}</em></>}</h1>
      {list.length === 0 && (
        <p className="empty">Quando você escrever algo sobre um filme na hora de avaliar, a review aparece aqui.</p>
      )}
      <div className="v2revs">
        {list.map((h) => <ReviewCard key={`${fkey(h)}|${h.no ?? 0}`} h={h} onOpen={() => openMine(h)} />)}
      </div>
    </div>
  );
}
