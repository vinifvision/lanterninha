// Lê a resposta do MDBList (mdblist.com) e separa as notas que o app mostra:
// IMDb, Letterboxd, Rotten Tomatoes e Metacritic, cada uma com quantas avaliações tem.
// Fica num arquivo à parte para dar para testar. O "_" no nome faz a Vercel não criar um endereço para ele.

const PATH = /^\/[\w\-./]*$/;

/** Número dentro do limite da nota, ou null (o MDBList manda null quando não tem a nota). */
function num(v, max) {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) && n >= 0 && n <= max ? n : null;
}

/** Caminho da página do filme no site da nota (ex.: /film/nome-do-filme/), ou null. */
function path(v) {
  return typeof v === 'string' && v.length < 200 && PATH.test(v) ? v : null;
}

/** Nota, quantidade e link de uma fonte. Sem nota, a quantidade e o link também somem. */
function pick(list, source, max) {
  const r = list.find((x) => x && x.source === source) || {};
  const value = num(r.value, max);
  if (value == null) return { value: null, votes: null, url: null };
  const votes = num(r.votes, 1e10);
  return { value, votes: votes == null ? null : Math.round(votes), url: path(r.url) };
}

/** Recebe o JSON do MDBList e devolve as notas no formato do /api/ratings. */
export function fromMdblist(data) {
  const list = Array.isArray(data?.ratings) ? data.ratings : [];
  const imdb = pick(list, 'imdb', 10);
  const rt = pick(list, 'tomatoes', 100);
  const lb = pick(list, 'letterboxd', 5);
  const mc = pick(list, 'metacritic', 100);
  const id = data?.ids?.imdb;
  return {
    imdbId: typeof id === 'string' && /^tt\d{5,10}$/.test(id) ? id : '',
    imdb: imdb.value, imdbVotes: imdb.votes,
    rt: rt.value, rtVotes: rt.votes, rtUrl: rt.url,
    lb: lb.value, lbVotes: lb.votes, lbUrl: lb.url,
    mc: mc.value, mcVotes: mc.votes, mcUrl: mc.url,
  };
}
