// Contas em cima da resposta do TMDB que mais de uma parte do app usa. Não é uma função da Vercel (começa com "_").

/** Dia da estreia no Brasil (AAAA-MM-DD), ou '' se o TMDB não souber.
 *  É a primeira data brasileira, sem contar pré-estreia e festival (tipo 1): cinema, streaming, disco ou TV. */
export function brRelease(releaseDates) {
  const br = (releaseDates?.results || []).find((c) => c.iso_3166_1 === 'BR');
  return (br?.release_dates || [])
    .filter((r) => r.type !== 1 && /^\d{4}-\d{2}-\d{2}/.test(r.release_date || ''))
    .map((r) => r.release_date.slice(0, 10))
    .sort()[0] || '';
}

/** É um filme brasileiro? Vale o país de origem; sem ele, os países das produtoras. */
export const isBrazilian = (m) =>
  m.origin_country?.length ? m.origin_country.includes('BR') : (m.production_countries || []).some((c) => c.iso_3166_1 === 'BR');

/** Gênero da pessoa no TMDB: 'f', 'm' ou '' (não binário ou não informado). */
export const genderOf = (p) => ({ 1: 'f', 2: 'm' })[p.gender] || '';

const HEADS = {
  dir: ['Director'],
  roteiro: ['Screenplay', 'Writer'],
  foto: ['Director of Photography'],
  trilha: ['Original Music Composer', 'Music'],
  design: ['Production Designer', 'Production Design'], // o TMDB já usou os dois nomes
};

/** Quem assina cada parte do filme, até 3 pessoas por área, sem repetir. O primeiro cargo da lista vem antes. */
export function headsOf(crew) {
  return Object.fromEntries(Object.entries(HEADS).map(([area, jobs]) => {
    const people = new Map();
    for (const job of jobs) for (const p of crew) if (p.job === job && !people.has(p.id)) people.set(p.id, { id: p.id, name: p.name, photo: p.profile_path || '' });
    return [area, [...people.values()].slice(0, 3)];
  }));
}
