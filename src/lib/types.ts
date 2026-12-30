// Tipos centrais do Lanterninha.

/** Estados de um filme sem nota: na fila ou já visto. Filme avaliado não tem `st`. */
export type FilmState = 'want' | 'seen';

/** Um filme na lista de alguém. Os nomes curtos são os mesmos gravados no aparelho e na nuvem. */
export interface Film {
  /** Título */
  t: string;
  /** Nota, de 0.5 a 5 (só em filmes avaliados) */
  s?: number;
  /** Estado quando não há nota */
  st?: FilmState;
  /** Avaliado no modo clássico */
  c: boolean;
  /** Id do filme no TMDB */
  id?: number;
  /** Ano */
  y?: string;
  /** Título original */
  o?: string;
  /** Caminho do pôster no TMDB */
  img?: string;
  /** Nota anterior (quando reassistido) */
  p?: number;
  /** Quantas vezes foi visto */
  n?: number;
  /** Data em que foi visto (AAAA-MM-DD) */
  d?: string;
  /** Cor viva tirada do pôster */
  col?: string;
  /** Momento do registro, para ordenar */
  ts?: number;
  /** Review */
  note?: string;
  /** A review tem spoiler */
  sp?: boolean;
  /** Quando a review foi escrita (só a da última sessão). É o que acende o anel dos amigos se o texto veio depois da nota */
  nts?: number;
  /** Quem indicou (só na fila) */
  by?: string;
  /** Onde viu: cinema, em casa ou outro lugar */
  w?: Where;
  /** Ingresso (só quando viu no cinema) */
  tk?: Ticket;
  /** Amigos com quem viu fora do cinema (ids). É só uma anotação sua: o amigo não recebe aviso. */
  com?: string[];
  /** As vezes anteriores em que você viu este filme, da mais nova para a mais antiga. Os campos acima são os da última vez. */
  old?: PastSession[];
}

/** Uma vez anterior em que o filme foi visto, com a nota, a data, o lugar e a review daquela vez. */
export type PastSession = Pick<Film, 'ts' | 'd' | 'w' | 'tk' | 'com' | 'note' | 'sp'> & { s: number };

/** Uma sessão no formato de um filme, para listas e contas (entriesOf, em lib/films). */
export type Entry = Film & {
  /** Número da sessão (sessionAt). Só em filme revisto */
  no?: number;
  /** Não foi a primeira vez */
  again?: boolean;
  /** É uma vez anterior, e não a última */
  past?: boolean;
  /** O filme inteiro, com todas as sessões. Só em filme revisto */
  film?: Film;
};

export type Where = 'cine' | 'casa' | 'outro';

export interface Ticket {
  /** Nome do cinema */
  cine?: string;
  /** Amigos que foram junto (ids) */
  with?: string[];
}

export type RatedFilm = Film & { s: number };

/** O mínimo para identificar e mostrar um filme, esteja ou não na lista. */
export interface FilmInfo {
  id?: number | null;
  t: string;
  y?: string;
  o?: string;
  img?: string;
}

export interface TopItem {
  id: number | null;
  t: string;
  img: string;
  y: string;
}

export interface Profile {
  id?: string;
  username: string;
  display_name: string;
  bio: string;
  avatar: string;
  /** Imagem de fundo do perfil: caminho de uma cena de filme no TMDB */
  banner: string;
  top4: (TopItem | null)[];
  /** Quando a conta foi criada (data ISO de profiles.created_at); vazio se não veio */
  since: string;
}

export interface Friends {
  list: Profile[];
  incoming: Profile[];
  outgoing: Profile[];
}

/** Aviso de ingresso: um amigo disse que vocês viram um filme juntos no cinema. */
export interface CineTag { id: number; p: Profile; film: FilmInfo; cine: string; seen: string }
export type TagStatus = 'pending' | 'accepted' | 'declined';

export interface Rec {
  id: number;
  p: Profile;
  film: Film;
  note: string;
}

/** A nota (e a review) de um amigo para um filme. */
export interface FriendRating {
  p: Profile;
  f: RatedFilm;
}

export interface MovieDetails {
  overview: string;
  runtime: number;
  /** Nota do público no TMDB (0 a 10); null com poucos votos; undefined se o servidor ainda não manda */
  vote?: number | null;
  /** Data de lançamento (AAAA-MM-DD), vazia se o TMDB não souber */
  release: string;
  /** Estreia no Brasil (AAAA-MM-DD), sem contar festival; vazia se o TMDB não souber */
  releaseBR: string;
  /** É um filme brasileiro */
  brazilian: boolean;
  genres: string[];
  /** Ids de todos os gêneros no TMDB (para o "No meu estilo") */
  genreIds: number[];
  director: string;
  /** Diretores com o id do TMDB, para abrir a página de cada um */
  directors: { id: number; name: string }[];
  /** Produtoras (ex.: Marvel Studios, Neon) */
  companies: { id: number; name: string; logo: string }[];
  backdrop: string;
  cast: string[];
  trailer: string;
  providers: Record<'stream' | 'rent' | 'buy', { name: string; logo: string }[]>;
  /** Série de filmes a que ele pertence, em ordem de lançamento (null se for avulso) */
  collection: { name: string; parts: FilmInfo[] } | null;
}

export interface SearchResult {
  id: number;
  title: string;
  original: string;
  year: string;
  poster: string;
  /** Nota média no TMDB (0 a 10), quando a lista traz */
  rating?: number;
  /** Quantos votos essa nota tem no TMDB */
  votes?: number;
  /** Ids dos gêneros no TMDB */
  genres?: number[];
}
