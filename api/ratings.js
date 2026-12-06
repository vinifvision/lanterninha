// Função do servidor (Vercel). Recebe ?id=123 (TMDB) e devolve as notas do filme em outras plataformas.
// Fonte principal: MDBList (chave MDBLIST_KEY no painel da Vercel), com IMDb, Letterboxd, Rotten Tomatoes
// e Metacritic, cada uma com quantas avaliações tem.
// Plano B: se o MDBList falhar, a OMDb (chave OMDB_KEY) dá só a nota do IMDb. O Rotten Tomatoes da OMDb
// não é usado porque às vezes vem de outro filme (ex.: o Pinóquio do del Toro mostrava o da Disney).
// A nota do TMDB vai sempre junto, para quando nenhuma das duas tiver o filme.
import { fromMdblist } from './_mdblist.js';

export default {
  async fetch(request) {
    const id = new URL(request.url).searchParams.get('id') || '';
    if (!/^\d{1,9}$/.test(id)) return Response.json({ error: 'id inválido' }, { status: 400 });

    const key = process.env.TMDB_KEY;
    if (!key) return Response.json({ error: 'TMDB_KEY não configurada' }, { status: 500 });

    const r = await fetch('https://api.themoviedb.org/3/movie/' + id + '?api_key=' + encodeURIComponent(key));
    if (!r.ok) return Response.json({ error: 'Falha ao consultar o TMDB' }, { status: r.status === 404 ? 404 : 502 });
    const m = await r.json();

    const out = {
      imdbId: /^tt\d{5,10}$/.test(m.imdb_id || '') ? m.imdb_id : '',
      tmdb: m.vote_count >= 20 ? Math.round(m.vote_average * 10) / 10 : null,
      imdb: null, imdbVotes: null,
      rt: null, rtVotes: null, rtUrl: null,
      lb: null, lbVotes: null, lbUrl: null,
      mc: null, mcVotes: null, mcUrl: null,
    };

    // 1. MDBList, pelo mesmo código do TMDB
    let complete = false;
    const mdb = process.env.MDBLIST_KEY;
    if (mdb) {
      try {
        const res = await fetch('https://api.mdblist.com/tmdb/movie/' + id + '?apikey=' + encodeURIComponent(mdb));
        if (res.ok) {
          const n = fromMdblist(await res.json());
          for (const k of Object.keys(n)) if (n[k] != null && n[k] !== '') out[k] = n[k];
          complete = true;
        }
      } catch { /* segue para o plano B */ }
    }

    // 2. Plano B: só o IMDb, pela OMDb
    const omdb = process.env.OMDB_KEY;
    if (out.imdb == null && omdb && out.imdbId) {
      try {
        const o = await (await fetch('https://www.omdbapi.com/?i=' + out.imdbId + '&apikey=' + encodeURIComponent(omdb))).json();
        if (o.Response === 'True') {
          const n = parseFloat(String(o.imdbRating).replace(',', '.'));
          const v = parseInt(String(o.imdbVotes).replace(/[^\d]/g, ''), 10);
          if (Number.isFinite(n) && n >= 0 && n <= 10) {
            out.imdb = n;
            out.imdbVotes = Number.isFinite(v) ? v : null;
          }
        }
      } catch { /* segue só com o TMDB */ }
    }

    // As notas mudam pouco: guardadas por um dia, o que poupa o limite diário do MDBList (1.000 pedidos).
    // Se o MDBList falhou, guarda só por uma hora, para tentar de novo logo.
    const age = complete ? 86400 : 3600;
    return Response.json(out, { headers: { 'Cache-Control': 'public, s-maxage=' + age } });
  },
};
